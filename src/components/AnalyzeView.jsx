import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Chess from "../lib/chess.js";
import { buildMoveRows, isValidFen, makeBoard } from "../lib/chessUtils.js";
import {
  classifyMove,
  computeAccuracy,
  formatEval,
  formatPvLine,
  getTerminalEval,
  MOVE_BADGES,
  StockfishEngine,
} from "../lib/engine.js";
import { STARTING_FEN } from "../lib/fenUtils.js";
import { parsePgn } from "../lib/pgnImport.js";
import BackButton from "./BackButton.jsx";
import Board from "./Board.jsx";
import { PlayerBar } from "./CapturedPieces.jsx";
import { EvalBar, EvalGraph } from "./EvalBar.jsx";
import PromotionDialog from "./PromotionDialog.jsx";

const MODE_TABS = [
  ["pgn", "Review PGN"],
  ["fen", "Analyze FEN"],
];

function uciToArrow(uci, colorIdx) {
  if (!uci || uci.length < 4) return null;
  const a = uci.slice(0, 2);
  const b = uci.slice(2, 4);
  if (!/^[a-h][1-8]$/.test(a) || !/^[a-h][1-8]$/.test(b) || a === b) return null;
  return [a, b, colorIdx];
}

function moveLabelAt(baseFen, moves, ply) {
  if (ply <= 0 || !moves[ply - 1]) return "Starting position";
  const b = makeBoard(baseFen);
  for (let i = 0; i < ply - 1; i++) b.move(moves[i]);
  const num = b.fen().split(" ")[5];
  const isBlack = b.turn() === "b";
  return `${num}${isBlack ? "..." : "."} ${moves[ply - 1]}`;
}

export default function AnalyzeView({
  initialData,
  settings,
  onSaveGame,
  onBack,
  onNotify,
}) {
  const [tab, setTab] = useState(initialData?.tab || "pgn");
  const [flipped, setFlipped] = useState(false);
  const [sel, setSel] = useState(null);
  const [promo, setPromo] = useState(null);
  const dragFromRef = useRef(null);
  const fileRef = useRef(null);
  const engineRef = useRef(null);
  const runIdRef = useRef(0);
  const movesRef = useRef(null);

  // --- Shared engine status ---
  const [engineError, setEngineError] = useState("");
  const [engineBusy, setEngineBusy] = useState(false);

  // --- PGN Review state ---
  const [pgnInput, setPgnInput] = useState(initialData?.pgn || "");
  const [pgnDepth, setPgnDepth] = useState(10);
  const [pgnError, setPgnError] = useState("");
  const [parsedGame, setParsedGame] = useState(null); // { game, moves, baseFen, fens, verboseMoves }
  const [pgnPly, setPgnPly] = useState(0);
  const [pgnEvals, setPgnEvals] = useState([]); // Array indexed by ply (0..moves.length)
  const [pgnProgress, setPgnProgress] = useState(null); // { done, total }
  const [pgnAnalyzing, setPgnAnalyzing] = useState(false);
  const [pgnDeepResult, setPgnDeepResult] = useState(null); // optional deeper eval for current ply
  const [pgnFilterBadOnly, setPgnFilterBadOnly] = useState(false);
  const [pgnSaved, setPgnSaved] = useState(false);

  // --- FEN Analysis state ---
  const [fenInput, setFenInput] = useState(initialData?.fen || STARTING_FEN);
  const [fenError, setFenError] = useState("");
  const [fenBase, setFenBase] = useState(() => {
    const f = (initialData?.fen || "").trim();
    return f && isValidFen(f) ? f : STARTING_FEN;
  });
  const [fenMoves, setFenMoves] = useState([]);
  const [fenPly, setFenPly] = useState(0);
  const [fenDepth, setFenDepth] = useState(15);
  const [fenMultiPv, setFenMultiPv] = useState(3);
  const [fenAuto, setFenAuto] = useState(true);
  const [fenResult, setFenResult] = useState(null);
  const [fenSearching, setFenSearching] = useState(false);

  // Lazily create & dispose the Stockfish Web Worker
  const getEngine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = new StockfishEngine();
    }
    return engineRef.current;
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    return () => {
      runIdRef.current++;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Build parsed PGN structure helper
  const loadPgnText = useCallback((text) => {
    setPgnError("");
    setPgnSaved(false);
    setPgnDeepResult(null);
    if (!text.trim()) {
      setParsedGame(null);
      setPgnEvals([]);
      setPgnPly(0);
      return null;
    }
    const res = parsePgn(text, {
      includeVariations: false,
      includeComments: true,
      includeMarks: false,
    });
    if (!res.games.length) {
      setParsedGame(null);
      setPgnEvals([]);
      setPgnPly(0);
      setPgnError(res.errors[0] || "Could not parse any valid game from that PGN.");
      return null;
    }
    const g = res.games[0];
    const baseFen = g.fen || STARTING_FEN;
    const moves = g.moves ? g.moves.split(" ").filter(Boolean) : [];
    const board = makeBoard(g.fen || "");
    const fens = [board.fen()];
    const verboseMoves = [];
    for (const san of moves) {
      const mv = board.move(san);
      if (!mv) break;
      verboseMoves.push(mv);
      fens.push(board.fen());
    }
    const validMoves = verboseMoves.map((m) => m.san);
    const data = { game: g, moves: validMoves, baseFen, fens, verboseMoves };
    setParsedGame(data);
    setPgnEvals(new Array(fens.length).fill(null));
    setPgnPly(0);
    setSel(null);
    return data;
  }, []);

  // Stop any running analysis
  const stopAllAnalysis = useCallback(() => {
    runIdRef.current++;
    engineRef.current?.stop();
    setPgnAnalyzing(false);
    setPgnProgress(null);
    setFenSearching(false);
    setEngineBusy(false);
  }, []);

  // Run full game review across every position in parsedGame
  const runPgnReview = useCallback(
    async (overrideData = null) => {
      const data = overrideData || loadPgnText(pgnInput);
      if (!data) return;
      stopAllAnalysis();
      setEngineError("");
      setPgnDeepResult(null);
      const myRun = ++runIdRef.current;
      const total = data.fens.length;
      setPgnAnalyzing(true);
      setEngineBusy(true);
      setPgnProgress({ done: 0, total });
      const results = new Array(total).fill(null);
      setPgnEvals(results.slice());

      try {
        const engine = getEngine();
        for (let i = 0; i < total; i++) {
          if (myRun !== runIdRef.current) return;
          const fen = data.fens[i];
          const res = await engine.analyze(fen, {
            depth: pgnDepth,
            multiPv: 1,
          });
          if (myRun !== runIdRef.current || res?.cancelled) return;
          results[i] = res;
          setPgnEvals(results.slice());
          setPgnProgress({ done: i + 1, total });
        }
      } catch (err) {
        if (myRun === runIdRef.current) {
          setEngineError(err?.message || "Stockfish failed to run.");
        }
      } finally {
        if (myRun === runIdRef.current) {
          setPgnAnalyzing(false);
          setPgnProgress(null);
          setEngineBusy(false);
        }
      }
    },
    [getEngine, loadPgnText, pgnDepth, pgnInput, stopAllAnalysis],
  );

  // Deeper analysis of the single currently selected PGN position
  const analyzeCurrentPgnPos = useCallback(async () => {
    if (!parsedGame) return;
    const fen = parsedGame.fens[pgnPly];
    if (!fen) return;
    stopAllAnalysis();
    setEngineError("");
    const myRun = ++runIdRef.current;
    setEngineBusy(true);
    setPgnDeepResult({ fen, depth: 0, lines: [], score: null });

    try {
      const engine = getEngine();
      const res = await engine.analyze(fen, {
        depth: Math.max(15, pgnDepth + 3),
        multiPv: 3,
        onUpdate: (partial) => {
          if (myRun === runIdRef.current) setPgnDeepResult(partial);
        },
      });
      if (myRun === runIdRef.current && !res?.cancelled) {
        setPgnDeepResult(res);
      }
    } catch (err) {
      if (myRun === runIdRef.current) {
        setEngineError(err?.message || "Stockfish failed to run.");
      }
    } finally {
      if (myRun === runIdRef.current) {
        setEngineBusy(false);
      }
    }
  }, [getEngine, parsedGame, pgnDepth, pgnPly, stopAllAnalysis]);

  // Compute current FEN chess state
  const fenChess = useMemo(() => {
    const c = makeBoard(fenBase === STARTING_FEN ? "" : fenBase);
    for (let i = 0; i < fenPly && i < fenMoves.length; i++) {
      c.move(fenMoves[i]);
    }
    return c;
  }, [fenBase, fenMoves, fenPly]);
  const activeFen = fenChess.fen();

  // Analyze the current FEN position
  const runFenAnalysis = useCallback(
    async (targetFen = activeFen, opts = {}) => {
      if (!isValidFen(targetFen)) return;
      const myRun = ++runIdRef.current;
      engineRef.current?.stop();
      setEngineError("");
      setPgnAnalyzing(false);
      setPgnProgress(null);

      const term = getTerminalEval(targetFen);
      if (term) {
        setFenResult(term);
        setFenSearching(false);
        setEngineBusy(false);
        return;
      }

      setFenSearching(true);
      setEngineBusy(true);
      setFenResult((prev) =>
        prev?.fen === targetFen
          ? prev
          : { fen: targetFen, depth: 0, lines: [], score: null },
      );

      try {
        const engine = getEngine();
        const res = await engine.analyze(targetFen, {
          depth: opts.depth ?? fenDepth,
          multiPv: opts.multiPv ?? fenMultiPv,
          onUpdate: (partial) => {
            if (myRun === runIdRef.current) setFenResult(partial);
          },
        });
        if (myRun === runIdRef.current && !res?.cancelled) {
          setFenResult(res);
        }
      } catch (err) {
        if (myRun === runIdRef.current) {
          setEngineError(err?.message || "Stockfish failed to run.");
        }
      } finally {
        if (myRun === runIdRef.current) {
          setFenSearching(false);
          setEngineBusy(false);
        }
      }
    },
    [activeFen, fenDepth, fenMultiPv, getEngine],
  );

  // Auto-analyze when switching to FEN mode or stepping positions in FEN mode
  useEffect(() => {
    if (tab !== "fen" || !fenAuto) return;
    const t = setTimeout(() => {
      runFenAnalysis(activeFen);
    }, 120);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, activeFen, fenAuto, fenDepth, fenMultiPv]);

  // If opened from PlayView with initial PGN or FEN, initialize it once
  useEffect(() => {
    if (initialData?.tab === "pgn" && initialData?.pgn) {
      loadPgnText(initialData.pgn);
    } else if (initialData?.tab === "fen" && initialData?.fen) {
      setFenInput(initialData.fen);
      if (isValidFen(initialData.fen)) {
        setFenBase(initialData.fen);
        setFenMoves([]);
        setFenPly(0);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Derive move-by-move classifications from PGN evals
  const moveReviews = useMemo(() => {
    if (!parsedGame) return [];
    return parsedGame.verboseMoves.map((mv, i) => {
      const prev = pgnEvals[i];
      const next = pgnEvals[i + 1];
      if (!prev?.score || !next?.score) return null;
      const bestLine = prev.lines?.[0];
      const playedUci = `${mv.from}${mv.to}${mv.promotion || ""}`;
      const cls = classifyMove(
        prev.score,
        next.score,
        mv.color,
        playedUci,
        bestLine?.bestMoveUci,
      );
      return {
        ply: i + 1,
        san: mv.san,
        color: mv.color,
        playedUci,
        prevEval: prev.score,
        nextEval: next.score,
        bestSan: bestLine?.bestMoveSan || null,
        bestUci: bestLine?.bestMoveUci || null,
        bestPvSan: bestLine?.pvSan || [],
        fenBefore: parsedGame.fens[i],
        ...cls,
      };
    });
  }, [parsedGame, pgnEvals]);

  const reviewSummary = useMemo(() => {
    const empty = {
      white: { winDrops: [], inaccuracy: 0, mistake: 0, blunder: 0 },
      black: { winDrops: [], inaccuracy: 0, mistake: 0, blunder: 0 },
      hasAny: false,
      badPlies: [],
    };
    for (const r of moveReviews) {
      if (!r) continue;
      empty.hasAny = true;
      const side = r.color === "w" ? empty.white : empty.black;
      side.winDrops.push(r.winDrop);
      if (r.kind === "inaccuracy") {
        side.inaccuracy++;
        empty.badPlies.push(r.ply);
      } else if (r.kind === "mistake") {
        side.mistake++;
        empty.badPlies.push(r.ply);
      } else if (r.kind === "blunder") {
        side.blunder++;
        empty.badPlies.push(r.ply);
      }
    }
    return {
      ...empty,
      whiteAcc: computeAccuracy(empty.white.winDrops),
      blackAcc: computeAccuracy(empty.black.winDrops),
    };
  }, [moveReviews]);

  // Clear deep single-position result when navigating PGN plies
  useEffect(() => {
    setPgnDeepResult(null);
  }, [pgnPly]);

  // Auto-scroll active move into view inside move list
  useEffect(() => {
    const M = movesRef.current;
    if (!M) return;
    const on = M.querySelector(".mv-on");
    if (on) M.scrollTop = on.offsetTop - M.clientHeight / 2;
  }, [pgnPly, parsedGame]);

  // Currently displayed board state
  const currentChess = useMemo(() => {
    if (tab === "fen") return fenChess;
    if (!parsedGame) return new Chess();
    const c = makeBoard(
      parsedGame.baseFen === STARTING_FEN ? "" : parsedGame.baseFen,
    );
    for (let i = 0; i < pgnPly && i < parsedGame.moves.length; i++) {
      c.move(parsedGame.moves[i]);
    }
    return c;
  }, [tab, fenChess, parsedGame, pgnPly]);

  const currentReview =
    tab === "pgn" && pgnPly > 0 ? moveReviews[pgnPly - 1] : null;
  const currentEval =
    tab === "fen"
      ? fenResult?.fen === activeFen
        ? fenResult?.score
        : null
      : pgnDeepResult?.fen === parsedGame?.fens[pgnPly] && pgnDeepResult?.score
        ? pgnDeepResult.score
        : pgnEvals[pgnPly]?.score || null;

  // Build arrows for the board
  const boardMarks = useMemo(() => {
    const arrows = [];
    if (tab === "fen") {
      if (fenResult?.fen === activeFen && fenResult.lines?.length) {
        const l1 = uciToArrow(fenResult.lines[0]?.bestMoveUci, 2);
        if (l1) arrows.push(l1);
        if (fenResult.lines[1]?.bestMoveUci) {
          const l2 = uciToArrow(fenResult.lines[1].bestMoveUci, 0);
          if (l2) arrows.push(l2);
        }
      }
      return arrows;
    }

    // PGN review mode
    if (
      pgnDeepResult?.fen === parsedGame?.fens[pgnPly] &&
      pgnDeepResult?.lines?.[0]?.bestMoveUci
    ) {
      const deepArrow = uciToArrow(pgnDeepResult.lines[0].bestMoveUci, 2);
      if (deepArrow) arrows.push(deepArrow);
      return arrows;
    }

    if (currentReview) {
      const isBad =
        currentReview.kind === "blunder" ||
        currentReview.kind === "mistake" ||
        currentReview.kind === "inaccuracy";
      if (isBad) {
        const playedArrow = uciToArrow(
          currentReview.playedUci,
          currentReview.kind === "inaccuracy" ? 0 : 1,
        );
        if (playedArrow) arrows.push(playedArrow);
        const bestArrow = uciToArrow(currentReview.bestUci, 2);
        if (bestArrow) arrows.push(bestArrow);
      } else if (pgnEvals[pgnPly]?.lines?.[0]?.bestMoveUci) {
        const nextBest = uciToArrow(pgnEvals[pgnPly].lines[0].bestMoveUci, 2);
        if (nextBest) arrows.push(nextBest);
      }
    } else if (pgnEvals[pgnPly]?.lines?.[0]?.bestMoveUci) {
      const nextBest = uciToArrow(pgnEvals[pgnPly].lines[0].bestMoveUci, 2);
      if (nextBest) arrows.push(nextBest);
    }
    return arrows;
  }, [tab, fenResult, activeFen, pgnDeepResult, parsedGame, pgnPly, currentReview, pgnEvals]);

  // Apply a FEN input string
  const applyFenInput = (raw) => {
    const trimmed = String(raw || "").trim() || STARTING_FEN;
    if (!isValidFen(trimmed)) {
      setFenError("That FEN isn’t valid. Check piece placement and turn.");
      return false;
    }
    setFenError("");
    setFenBase(trimmed);
    setFenMoves([]);
    setFenPly(0);
    setSel(null);
    setFlipped(trimmed.split(" ")[1] === "b");
    if (!fenAuto) {
      setFenResult(null);
    }
    return true;
  };

  // Interactive moves on board (FEN mode lets you explore what-if lines directly)
  const tryFenMove = (from, to, promoPiece) => {
    setSel(null);
    if (tab !== "fen" || !from || from === to) return;
    if (
      !promoPiece &&
      fenChess
        .moves({ square: from, verbose: true })
        .some((x) => x.to === to && x.promotion)
    ) {
      setPromo({ from, to, color: fenChess.turn() });
      return;
    }
    const copy = makeBoard(fenBase === STARTING_FEN ? "" : fenBase);
    for (let i = 0; i < fenPly; i++) copy.move(fenMoves[i]);
    const mv = copy.move({ from, to, promotion: promoPiece || "q" });
    if (!mv) return;
    const nextMoves = fenMoves.slice(0, fenPly).concat(mv.san);
    setFenMoves(nextMoves);
    setFenPly(nextMoves.length);
  };

  const playSuggestedUci = (uci) => {
    if (!uci || uci.length < 4) return;
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4].toLowerCase() : undefined;
    if (tab === "fen") {
      tryFenMove(from, to, promotion);
    } else if (parsedGame) {
      // Jump to FEN tab starting from the current position so the user can explore the engine line
      const currentFen = parsedGame.fens[pgnPly];
      const copy = new Chess(currentFen);
      const mv = copy.move({ from, to, promotion });
      setTab("fen");
      setFenInput(currentFen);
      setFenBase(currentFen);
      setFenMoves(mv ? [mv.san] : []);
      setFenPly(mv ? 1 : 0);
      setFenError("");
    }
  };

  const go = useCallback(
    (n) => {
      setSel(null);
      if (tab === "pgn") {
        const max = parsedGame?.moves.length || 0;
        setPgnPly(Math.max(0, Math.min(n, max)));
      } else {
        setFenPly(Math.max(0, Math.min(n, fenMoves.length)));
      }
    },
    [tab, parsedGame, fenMoves.length],
  );

  const jumpMistake = useCallback(
    (dir) => {
      const list = reviewSummary.badPlies;
      if (!list.length) return;
      if (dir > 0) {
        const next = list.find((p) => p > pgnPly) ?? list[0];
        go(next);
      } else {
        const prev = [...list].reverse().find((p) => p < pgnPly) ?? list[list.length - 1];
        go(prev);
      }
    },
    [go, pgnPly, reviewSummary.badPlies],
  );

  const copyFen = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(currentChess.fen());
      onNotify?.("Current FEN copied.");
    } catch {
      onNotify?.("Could not copy FEN.");
    }
  }, [currentChess, onNotify]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      const cur = tab === "pgn" ? pgnPly : fenPly;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(cur - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        go(cur + 1);
      } else if (e.key === "ArrowUp" || e.key === "Home") {
        e.preventDefault();
        go(0);
      } else if (e.key === "ArrowDown" || e.key === "End") {
        e.preventDefault();
        go(1e4);
      } else if (e.key === "f") {
        setFlipped((v) => !v);
      } else if (e.key === "c") {
        copyFen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [copyFen, fenPly, go, pgnPly, tab]);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      setPgnInput(text);
      loadPgnText(text);
    } catch {
      setPgnError("Could not read that file.");
    }
  };

  const handleSaveReviewedGame = () => {
    if (!parsedGame?.game || !onSaveGame) return;
    const ok = onSaveGame(parsedGame.game);
    if (ok) {
      setPgnSaved(true);
      onNotify?.(`Saved "${parsedGame.game.name}" to your notebook.`);
    } else {
      onNotify?.("Could not save game.");
    }
  };

  const topSide = flipped ? "w" : "b";
  const bottomSide = flipped ? "b" : "w";
  const playerName = (s) => {
    if (tab === "pgn" && parsedGame?.game) {
      const raw = s === "w" ? parsedGame.game.white : parsedGame.game.black;
      if (raw) return raw;
    }
    return s === "w" ? "White" : "Black";
  };

  const canMoveFen = tab === "fen";
  const targets =
    canMoveFen && settings.dots && sel
      ? fenChess.moves({ square: sel, verbose: true }).map((m) => m.to)
      : [];

  const moveRows = useMemo(
    () =>
      parsedGame
        ? buildMoveRows(
            parsedGame.moves,
            parsedGame.baseFen === STARTING_FEN ? "" : parsedGame.baseFen,
          )
        : [],
    [parsedGame],
  );

  const reviewByPly = useMemo(() => {
    const map = new Map();
    for (const r of moveReviews) {
      if (r) map.set(r.ply, r);
    }
    return map;
  }, [moveReviews]);

  const activeFenLines =
    fenResult?.fen === activeFen ? fenResult.lines || [] : [];

  return (
    <main className="play-root flex flex-wrap items-start justify-center gap-8 px-4 py-8">
      <div className="play-board-col min-w-0 max-w-full">
        <BackButton
          className="btn mb-4 inline-flex items-center gap-1.5 whitespace-nowrap"
          label="Back"
          onClick={() => {
            stopAllAnalysis();
            onBack();
          }}
        />

        <div className="flex items-stretch gap-2">
          <div className="flex flex-col pb-[22px] pt-[38px]">
            <div className="flex flex-1 items-stretch">
              <EvalBar score={currentEval} flipped={flipped} />
            </div>
          </div>

          <div className="min-w-0">
            <PlayerBar
              chess={currentChess}
              side={topSide}
              name={playerName(topSide)}
              className="mb-2"
            />

            <Board
              chess={currentChess}
              flipped={flipped}
              mode={canMoveFen ? "record" : "study"}
              view={tab === "pgn" ? pgnPly : fenPly}
              sel={sel}
              pen={null}
              bad={null}
              hint={0}
              hintMove={null}
              targets={targets}
              marks={boardMarks}
              drawing={false}
              settings={settings}
              onSquareClick={(sq, pieceOnSq) => {
                if (!canMoveFen) return;
                if (pieceOnSq && pieceOnSq.color === fenChess.turn()) {
                  setSel((prev) => (prev === sq ? null : sq));
                  return;
                }
                if (sel) tryFenMove(sel, sq);
              }}
              onRightMark={() => {}}
              onDragStartSq={(sq) => {
                if (!canMoveFen) return;
                dragFromRef.current = sq;
                setSel(sq);
              }}
              onDropSq={(sq) => {
                if (!canMoveFen) return;
                const from = dragFromRef.current || sel;
                dragFromRef.current = null;
                tryFenMove(from, sq);
              }}
              isPlayView
            />

            <PlayerBar
              chess={currentChess}
              side={bottomSide}
              name={playerName(bottomSide)}
              className="mt-2"
            />
          </div>
        </div>
      </div>

      <aside className="play-aside flex w-[min(92vw,320px)] flex-wrap content-start gap-2.5">
        <div className="flex w-full items-baseline justify-between gap-2">
          <h2 className="m-0 text-[1.15rem] font-bold md:text-[1.35rem]">
            Analyze
          </h2>
          <span className="text-[12px] opacity-60">
            Stockfish 19 · Offline WASM
          </span>
        </div>

        <div
          role="group"
          aria-label="Analysis mode"
          className="flex w-full gap-1 rounded-[10px] border border-line p-1"
        >
          {MODE_TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              className={`flex-1 cursor-pointer rounded-[7px] border-0 p-2 text-[14px] ${
                tab === id ? "bg-ink text-bg" : "bg-transparent text-inherit"
              }`}
              onClick={() => {
                if (tab === id) return;
                stopAllAnalysis();
                setSel(null);
                setTab(id);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {engineError && (
          <div className="w-full rounded-md border border-[#e0524d]/50 bg-[#e0524d]/10 px-3 py-2 text-[13px] text-[#e0524d]">
            {engineError}
          </div>
        )}

        {/* Quick board navigation & actions */}
        <div className="flex w-full flex-wrap gap-2">
          <button
            type="button"
            className="btn flex-1"
            aria-label="First move"
            onClick={() => go(0)}
          >
            ⏮
          </button>
          <button
            type="button"
            className="btn flex-1"
            aria-label="Previous move"
            onClick={() => go((tab === "pgn" ? pgnPly : fenPly) - 1)}
          >
            ◀
          </button>
          <button
            type="button"
            className="btn flex-1"
            aria-label="Next move"
            onClick={() => go((tab === "pgn" ? pgnPly : fenPly) + 1)}
          >
            ▶
          </button>
          <button
            type="button"
            className="btn flex-1"
            aria-label="Latest move"
            onClick={() => go(1e4)}
          >
            ⏭
          </button>
          <button
            type="button"
            className="btn text-[13px]"
            onClick={() => setFlipped((v) => !v)}
          >
            Flip
          </button>
          <button
            type="button"
            className="btn text-[13px]"
            onClick={copyFen}
          >
            Copy FEN
          </button>
        </div>

        {tab === "pgn" ? (
          <div className="grid w-full gap-2.5">
            <input
              ref={fileRef}
              type="file"
              accept=".pgn,.txt,application/x-chess-pgn,text/plain"
              hidden
              onChange={handleFileChange}
            />

            <textarea
              className="field-area w-full font-mono text-[12.5px]"
              rows={4}
              placeholder={'Paste PGN here, e.g.\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 ...'}
              aria-label="PGN to analyze"
              value={pgnInput}
              onChange={(e) => setPgnInput(e.target.value)}
            />

            {pgnError && (
              <p className="m-0 text-[13px] text-[#e0524d]">{pgnError}</p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <select
                className="field-select h-[38px] flex-1 text-[13px]"
                aria-label="Review depth"
                value={pgnDepth}
                onChange={(e) => setPgnDepth(+e.target.value)}
              >
                <option value={8}>Very fast (depth 8)</option>
                <option value={10}>Fast (depth 10)</option>
                <option value={12}>Balanced (depth 12)</option>
                <option value={14}>Deep (depth 14)</option>
              </select>
              <button
                type="button"
                className="btn text-[13px]"
                onClick={() => fileRef.current?.click()}
              >
                .pgn file
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {pgnAnalyzing ? (
                <button
                  type="button"
                  className="btn btn-primary flex-1 text-[14px]"
                  onClick={stopAllAnalysis}
                >
                  Stop ({pgnProgress?.done || 0}/{pgnProgress?.total || 0})
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary flex-1 text-[14px]"
                  disabled={!pgnInput.trim()}
                  onClick={() => runPgnReview()}
                >
                  Analyze game
                </button>
              )}
              {parsedGame && !pgnSaved && onSaveGame && (
                <button
                  type="button"
                  className="btn text-[13px]"
                  onClick={handleSaveReviewedGame}
                >
                  Save
                </button>
              )}
              {(pgnInput || parsedGame) && (
                <button
                  type="button"
                  className="btn text-[13px]"
                  onClick={() => {
                    stopAllAnalysis();
                    setPgnInput("");
                    setParsedGame(null);
                    setPgnEvals([]);
                    setPgnPly(0);
                    setPgnError("");
                    setPgnDeepResult(null);
                    setPgnSaved(false);
                  }}
                >
                  Clear
                </button>
              )}
            </div>

            {pgnProgress && (
              <div className="w-full text-[12.5px] opacity-80">
                <div className="mb-1 flex justify-between">
                  <span>Analyzing positions…</span>
                  <span>
                    {pgnProgress.done} / {pgnProgress.total}
                  </span>
                </div>
                <div className="h-1.5 rounded-sm bg-line">
                  <i
                    className="block h-full rounded-sm bg-ink transition-[width] duration-150"
                    style={{
                      width: `${(pgnProgress.done / Math.max(1, pgnProgress.total)) * 100}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {parsedGame && reviewSummary.hasAny && (
              <>
                <EvalGraph
                  evals={pgnEvals}
                  currentPly={pgnPly}
                  onSelectPly={go}
                />

                <div className="grid grid-cols-2 gap-2 rounded-md border border-line p-2.5 text-[12.5px]">
                  <div>
                    <div className="mb-1 flex items-baseline justify-between font-semibold">
                      <span className="truncate">{playerName("w")}</span>
                      <span>
                        {reviewSummary.whiteAcc !== null
                          ? `${reviewSummary.whiteAcc}%`
                          : "—"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 opacity-85">
                      <span style={{ color: MOVE_BADGES.inaccuracy.color }}>
                        ?! {reviewSummary.white.inaccuracy}
                      </span>
                      <span style={{ color: MOVE_BADGES.mistake.color }}>
                        ? {reviewSummary.white.mistake}
                      </span>
                      <span style={{ color: MOVE_BADGES.blunder.color }}>
                        ?? {reviewSummary.white.blunder}
                      </span>
                    </div>
                  </div>
                  <div className="border-l border-line pl-2.5">
                    <div className="mb-1 flex items-baseline justify-between font-semibold">
                      <span className="truncate">{playerName("b")}</span>
                      <span>
                        {reviewSummary.blackAcc !== null
                          ? `${reviewSummary.blackAcc}%`
                          : "—"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 opacity-85">
                      <span style={{ color: MOVE_BADGES.inaccuracy.color }}>
                        ?! {reviewSummary.black.inaccuracy}
                      </span>
                      <span style={{ color: MOVE_BADGES.mistake.color }}>
                        ? {reviewSummary.black.mistake}
                      </span>
                      <span style={{ color: MOVE_BADGES.blunder.color }}>
                        ?? {reviewSummary.black.blunder}
                      </span>
                    </div>
                  </div>
                </div>

                {reviewSummary.badPlies.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className="btn flex-1 text-[13px]"
                      onClick={() => jumpMistake(-1)}
                    >
                      ← Prev issue
                    </button>
                    <button
                      type="button"
                      className="btn flex-1 text-[13px]"
                      onClick={() => jumpMistake(1)}
                    >
                      Next issue →
                    </button>
                    <button
                      type="button"
                      aria-pressed={pgnFilterBadOnly}
                      className={`btn text-[12.5px]${pgnFilterBadOnly ? " btn-primary" : ""}`}
                      onClick={() => setPgnFilterBadOnly((v) => !v)}
                    >
                      Issues only
                    </button>
                  </div>
                )}
              </>
            )}

            {/* Current move verdict card */}
            {parsedGame && (
              <div className="rounded-md border border-line p-2.5 text-[13.5px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong>
                    {moveLabelAt(parsedGame.baseFen, parsedGame.moves, pgnPly)}
                  </strong>
                  <span className="font-mono text-[13px] opacity-80">
                    {currentEval ? formatEval(currentEval) : "—"}
                  </span>
                </div>

                {currentReview && (
                  <div className="mt-1.5 grid gap-1 text-[13px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="rounded px-1.5 py-0.5 text-[11.5px] font-semibold text-black"
                        style={{
                          background:
                            MOVE_BADGES[currentReview.kind]?.color || "#888",
                        }}
                      >
                        {MOVE_BADGES[currentReview.kind]?.label}
                        {MOVE_BADGES[currentReview.kind]?.symbol
                          ? ` ${MOVE_BADGES[currentReview.kind].symbol}`
                          : ""}
                      </span>
                      <span className="font-mono text-[12px] opacity-75">
                        {formatEval(currentReview.prevEval)} →{" "}
                        {formatEval(currentReview.nextEval)}
                      </span>
                      {currentReview.cpLoss > 0 && (
                        <span className="text-[12px] opacity-65">
                          (−{(currentReview.cpLoss / 100).toFixed(2)})
                        </span>
                      )}
                    </div>

                    {currentReview.kind !== "best" &&
                      currentReview.bestSan &&
                      currentReview.bestSan !== currentReview.san && (
                        <div className="mt-0.5 flex flex-wrap items-center justify-between gap-2 rounded bg-line/40 px-2 py-1.5 text-[12.5px]">
                          <span>
                            Best was{" "}
                            <strong className="text-[#3f9b4a]">
                              {currentReview.bestSan}
                            </strong>
                            {currentReview.bestPvSan.length > 1 && (
                              <span className="ml-1.5 opacity-70">
                                ({formatPvLine(
                                  currentReview.fenBefore,
                                  currentReview.bestPvSan,
                                  6,
                                )})
                              </span>
                            )}
                          </span>
                          <button
                            type="button"
                            className="cursor-pointer rounded border border-line bg-bg px-2 py-0.5 text-[12px] text-ink hover:border-ink"
                            onClick={() => {
                              setTab("fen");
                              setFenInput(currentReview.fenBefore);
                              setFenBase(currentReview.fenBefore);
                              setFenMoves([]);
                              setFenPly(0);
                              setFenError("");
                            }}
                          >
                            Explore
                          </button>
                        </div>
                      )}
                  </div>
                )}

                <div className="mt-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    className="btn min-h-[32px] px-2.5 py-1 text-[12.5px]"
                    disabled={engineBusy}
                    onClick={analyzeCurrentPgnPos}
                  >
                    Analyze this position (Multi-PV)
                  </button>
                </div>

                {pgnDeepResult?.fen === parsedGame.fens[pgnPly] &&
                  pgnDeepResult.lines?.length > 0 && (
                    <div className="mt-2 grid gap-1 border-t border-line pt-2 text-[12.5px]">
                      <div className="text-[11.5px] opacity-60">
                        Depth {pgnDeepResult.depth}
                      </div>
                      {pgnDeepResult.lines.map((ln) => (
                        <button
                          key={ln.rank}
                          type="button"
                          className="flex w-full cursor-pointer items-baseline gap-2 rounded border-0 bg-line/35 px-2 py-1 text-left text-ink hover:bg-line/70"
                          onClick={() => playSuggestedUci(ln.bestMoveUci)}
                        >
                          <span className="w-[46px] flex-none font-mono font-semibold">
                            {ln.scoreLabel}
                          </span>
                          <span className="min-w-0 flex-1 truncate opacity-90">
                            {formatPvLine(
                              parsedGame.fens[pgnPly],
                              ln.pvSan,
                              7,
                            )}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            )}

            {/* Interactive reviewed move list */}
            {parsedGame && (
              <div
                ref={movesRef}
                className="relative max-h-[260px] w-full overflow-auto rounded-md border border-line p-1.5 text-[13.5px]"
              >
                {pgnFilterBadOnly ? (
                  <div className="grid gap-1">
                    {moveReviews
                      .filter(
                        (r) =>
                          r &&
                          (r.kind === "blunder" ||
                            r.kind === "mistake" ||
                            r.kind === "inaccuracy"),
                      )
                      .map((r) => (
                        <button
                          key={r.ply}
                          type="button"
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded border-0 px-2 py-1 text-left ${
                            pgnPly === r.ply
                              ? "mv-on bg-ink text-bg"
                              : "bg-transparent text-ink hover:bg-line/50"
                          }`}
                          onClick={() => go(r.ply)}
                        >
                          <span>
                            {moveLabelAt(
                              parsedGame.baseFen,
                              parsedGame.moves,
                              r.ply,
                            )}{" "}
                            <span
                              style={{ color: MOVE_BADGES[r.kind].color }}
                              className="font-semibold"
                            >
                              {MOVE_BADGES[r.kind].symbol}
                            </span>
                          </span>
                          <span className="font-mono text-[12px] opacity-80">
                            best: {r.bestSan || "—"}
                          </span>
                        </button>
                      ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-[34px_1fr_1fr] content-start gap-y-0.5">
                    {moveRows.map((item) => {
                      if (item.type === "num") {
                        return (
                          <span key={item.key} className="py-0.5 opacity-60">
                            {item.label}
                          </span>
                        );
                      }
                      if (item.type === "ellipsis") {
                        return <span key={item.key}>…</span>;
                      }
                      const ply = item.index + 1;
                      const rv = reviewByPly.get(ply);
                      const badge =
                        rv &&
                        rv.kind !== "good" &&
                        rv.kind !== "best"
                          ? MOVE_BADGES[rv.kind]
                          : null;
                      const isActive = pgnPly === ply;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          className={`flex cursor-pointer items-center justify-between gap-1 rounded border-0 px-1.5 py-0.5 text-left ${
                            isActive
                              ? "mv-on bg-ink text-bg"
                              : "bg-transparent text-inherit hover:bg-line/50"
                          }`}
                          onClick={() => go(ply)}
                        >
                          <span>
                            {item.san}
                            {badge && (
                              <span
                                className="ml-1 font-bold"
                                style={{
                                  color: isActive ? "#fff" : badge.color,
                                }}
                              >
                                {badge.symbol}
                              </span>
                            )}
                          </span>
                          {pgnEvals[ply]?.score && (
                            <span className="font-mono text-[11px] opacity-55">
                              {formatEval(pgnEvals[ply].score).replace(/^\+/, "")}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {!parsedGame && (
              <p className="m-0 text-[13px] opacity-65">
                Paste any PGN from Lichess, Chess.com, or your notebook and
                press <strong>Analyze game</strong>. Stockfish runs locally in
                your browser (100% free, works offline after the first ~1.8 MB
                download).
              </p>
            )}
          </div>
        ) : (
          <div className="grid w-full gap-2.5">
            <textarea
              className="field-area w-full font-mono text-[12px]"
              rows={2}
              placeholder={STARTING_FEN}
              aria-label="FEN to analyze"
              value={fenInput}
              onChange={(e) => setFenInput(e.target.value)}
            />

            {fenError && (
              <p className="m-0 text-[13px] text-[#e0524d]">{fenError}</p>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-primary flex-1 text-[13.5px]"
                onClick={() => {
                  if (applyFenInput(fenInput)) {
                    const target = fenInput.trim() || STARTING_FEN;
                    runFenAnalysis(target);
                  }
                }}
              >
                Load &amp; analyze
              </button>
              <button
                type="button"
                className="btn text-[12.5px]"
                onClick={() => {
                  setFenInput(STARTING_FEN);
                  applyFenInput(STARTING_FEN);
                }}
              >
                Start
              </button>
              {fenMoves.length > 0 && (
                <button
                  type="button"
                  className="btn text-[12.5px]"
                  onClick={() => {
                    setFenMoves([]);
                    setFenPly(0);
                    setSel(null);
                  }}
                >
                  Reset line
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                className="field-select h-[38px] flex-1 text-[13px]"
                aria-label="Search depth"
                value={fenDepth}
                onChange={(e) => setFenDepth(+e.target.value)}
              >
                <option value={12}>Fast (depth 12)</option>
                <option value={15}>Balanced (depth 15)</option>
                <option value={18}>Deep (depth 18)</option>
                <option value={20}>Very deep (depth 20)</option>
              </select>
              <select
                className="field-select h-[38px] w-[108px] text-[13px]"
                aria-label="Number of lines"
                value={fenMultiPv}
                onChange={(e) => setFenMultiPv(+e.target.value)}
              >
                <option value={1}>Top 1</option>
                <option value={2}>Top 2</option>
                <option value={3}>Top 3</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-2 text-[13px]">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-ink"
                  checked={fenAuto}
                  onChange={(e) => setFenAuto(e.target.checked)}
                />
                <span>Auto-analyze moves</span>
              </label>
              {fenSearching ? (
                <button
                  type="button"
                  className="btn min-h-[32px] px-2.5 py-1 text-[12.5px]"
                  onClick={stopAllAnalysis}
                >
                  Stop
                </button>
              ) : (
                <button
                  type="button"
                  className="btn min-h-[32px] px-2.5 py-1 text-[12.5px]"
                  onClick={() => runFenAnalysis(activeFen)}
                >
                  Analyze now
                </button>
              )}
            </div>

            <div className="rounded-md border border-line p-2.5">
              <div className="mb-2 flex items-center justify-between text-[12.5px]">
                <span className="font-semibold">
                  {fenChess.in_checkmate()
                    ? `Checkmate — ${fenChess.turn() === "w" ? "Black" : "White"} wins`
                    : fenChess.in_stalemate()
                      ? "Stalemate — Draw"
                      : fenChess.in_draw()
                        ? "Draw"
                        : `${fenChess.turn() === "w" ? "White" : "Black"} to move`}
                </span>
                <span className="font-mono opacity-65">
                  {fenSearching
                    ? `Depth ${fenResult?.depth || 0}/${fenDepth}…`
                    : fenResult?.fen === activeFen && fenResult.depth > 0
                      ? `Depth ${fenResult.depth}`
                      : ""}
                </span>
              </div>

              {activeFenLines.length > 0 ? (
                <div className="grid gap-1.5">
                  {activeFenLines.map((ln) => (
                    <div
                      key={ln.rank}
                      className="flex items-start gap-2 rounded bg-line/35 px-2.5 py-2 text-[13px]"
                    >
                      <span
                        className="mt-0.5 w-[50px] flex-none rounded px-1 py-0.5 text-center font-mono text-[12px] font-bold"
                        style={{
                          background:
                            (ln.cp ?? 0) >= 0 && (ln.mate ?? 0) >= 0
                              ? "#f5f5f5"
                              : "#262626",
                          color:
                            (ln.cp ?? 0) >= 0 && (ln.mate ?? 0) >= 0
                              ? "#111"
                              : "#fff",
                        }}
                      >
                        {ln.scoreLabel}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-[13.5px]">
                            {ln.bestMoveSan || "—"}
                          </strong>
                          {ln.bestMoveUci && (
                            <button
                              type="button"
                              className="cursor-pointer rounded border border-line bg-bg px-2 py-0.5 text-[11.5px] text-ink hover:border-ink"
                              onClick={() => playSuggestedUci(ln.bestMoveUci)}
                            >
                              Play
                            </button>
                          )}
                        </div>
                        {ln.pvSan.length > 1 && (
                          <div className="mt-0.5 break-words font-mono text-[11.5px] opacity-70">
                            {formatPvLine(activeFen, ln.pvSan, 10)}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="m-0 text-[13px] opacity-65">
                  {fenSearching
                    ? "Thinking… (first run downloads ~1.8 MB Stockfish WASM)"
                    : "Press Load & analyze or move pieces on the board to see Stockfish suggestions."}
                </p>
              )}
            </div>

            {fenMoves.length > 0 && (
              <div className="rounded-md border border-line px-2.5 py-2 font-mono text-[12.5px]">
                <span className="mr-2 font-sans text-[11.5px] uppercase tracking-wide opacity-55">
                  Line:
                </span>
                {fenMoves.map((san, i) => (
                  <button
                    key={`${i}-${san}`}
                    type="button"
                    className={`mr-1 cursor-pointer rounded border-0 px-1 py-0.5 ${
                      fenPly === i + 1
                        ? "bg-ink text-bg"
                        : "bg-transparent text-ink hover:bg-line/60"
                    }`}
                    onClick={() => go(i + 1)}
                  >
                    {san}
                  </button>
                ))}
              </div>
            )}

            <p className="m-0 text-[12px] opacity-60">
              Tip: drag or click pieces on the board to test “what if” moves —
              Stockfish updates automatically.
            </p>
          </div>
        )}
      </aside>

      <PromotionDialog
        promo={promo}
        onChoose={(type) => {
          const { from, to } = promo;
          setPromo(null);
          tryFenMove(from, to, type);
        }}
        onCancel={() => setPromo(null)}
      />
    </main>
  );
}
