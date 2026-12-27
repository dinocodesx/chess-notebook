import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStockfish } from "../../hooks/useStockfish.js";
import Chess from "../../lib/chess.js";
import { isValidFen, makeBoard } from "../../lib/chessUtils.js";
import {
  classifyMove,
  computeAccuracy,
  getTerminalEval,
} from "../../lib/engine.js";
import { STARTING_FEN } from "../../lib/fenUtils.js";
import { parsePgn } from "../../lib/pgnImport.js";
import Board from "../chess/Board.jsx";
import { PlayerBar } from "../chess/CapturedPieces.jsx";
import { EvalBar } from "../chess/EvalBar.jsx";
import PromotionDialog from "../chess/PromotionDialog.jsx";
import BackButton from "../ui/BackButton.jsx";
import FenAnalyzePanel from "./FenAnalyzePanel.jsx";
import PgnReviewPanel from "./PgnReviewPanel.jsx";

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

  const engine = useStockfish();

  // --- PGN Review state ---
  const [pgnInput, setPgnInput] = useState(initialData?.pgn || "");
  const [pgnDepth, setPgnDepth] = useState(10);
  const [pgnError, setPgnError] = useState("");
  const [parsedGame, setParsedGame] = useState(null);
  const [pgnPly, setPgnPly] = useState(0);
  const [pgnEvals, setPgnEvals] = useState([]);
  const [pgnProgress, setPgnProgress] = useState(null);
  const [pgnAnalyzing, setPgnAnalyzing] = useState(false);
  const [pgnDeepResult, setPgnDeepResult] = useState(null);
  const [pgnFilterBadOnly, setPgnFilterBadOnly] = useState(false);
  const [pgnSaved, setPgnSaved] = useState(false);

  // Alternate "what if" line explored directly on the Review PGN board
  const [altLine, setAltLine] = useState(null); // { anchorPly, baseFen, moves }
  const [altPly, setAltPly] = useState(0);
  const [altResult, setAltResult] = useState(null);
  const [altSearching, setAltSearching] = useState(false);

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

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, []);

  const stopAllAnalysis = useCallback(() => {
    engine.stop();
    setPgnAnalyzing(false);
    setPgnProgress(null);
    setFenSearching(false);
    setAltSearching(false);
  }, [engine]);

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
      setPgnError(
        res.errors[0] || "Could not parse any valid game from that PGN.",
      );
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
    const data = {
      game: g,
      moves: verboseMoves.map((m) => m.san),
      baseFen,
      fens,
      verboseMoves,
    };
    setParsedGame(data);
    setPgnEvals(new Array(fens.length).fill(null));
    setPgnPly(0);
    setAltLine(null);
    setAltPly(0);
    setAltResult(null);
    setSel(null);
    return data;
  }, []);

  const runPgnReview = useCallback(async () => {
    const data = loadPgnText(pgnInput);
    if (!data) return;
    stopAllAnalysis();
    engine.setError("");
    setPgnDeepResult(null);
    const myRun = engine.nextRunId();
    const total = data.fens.length;
    setPgnAnalyzing(true);
    engine.setBusy(true);
    setPgnProgress({ done: 0, total });
    const results = new Array(total).fill(null);
    setPgnEvals(results.slice());

    try {
      const worker = engine.getEngine();
      for (let i = 0; i < total; i++) {
        if (!engine.isCurrentRun(myRun)) return;
        const res = await worker.analyze(data.fens[i], {
          depth: pgnDepth,
          multiPv: 1,
        });
        if (!engine.isCurrentRun(myRun) || res?.cancelled) return;
        results[i] = res;
        setPgnEvals(results.slice());
        setPgnProgress({ done: i + 1, total });
      }
    } catch (err) {
      if (engine.isCurrentRun(myRun)) {
        engine.setError(err?.message || "Stockfish failed to run.");
      }
    } finally {
      if (engine.isCurrentRun(myRun)) {
        setPgnAnalyzing(false);
        setPgnProgress(null);
        engine.setBusy(false);
      }
    }
  }, [engine, loadPgnText, pgnDepth, pgnInput, stopAllAnalysis]);

  const analyzeCurrentPgnPos = useCallback(async () => {
    if (!parsedGame) return;
    const fen = parsedGame.fens[pgnPly];
    if (!fen) return;
    stopAllAnalysis();
    engine.setError("");
    const myRun = engine.nextRunId();
    engine.setBusy(true);
    setPgnDeepResult({ fen, depth: 0, lines: [], score: null });

    try {
      const worker = engine.getEngine();
      const res = await worker.analyze(fen, {
        depth: Math.max(15, pgnDepth + 3),
        multiPv: 3,
        onUpdate: (partial) => {
          if (engine.isCurrentRun(myRun)) setPgnDeepResult(partial);
        },
      });
      if (engine.isCurrentRun(myRun) && !res?.cancelled) {
        setPgnDeepResult(res);
      }
    } catch (err) {
      if (engine.isCurrentRun(myRun)) {
        engine.setError(err?.message || "Stockfish failed to run.");
      }
    } finally {
      if (engine.isCurrentRun(myRun)) engine.setBusy(false);
    }
  }, [engine, parsedGame, pgnDepth, pgnPly, stopAllAnalysis]);

  const fenChess = useMemo(() => {
    const c = makeBoard(fenBase === STARTING_FEN ? "" : fenBase);
    for (let i = 0; i < fenPly && i < fenMoves.length; i++) {
      c.move(fenMoves[i]);
    }
    return c;
  }, [fenBase, fenMoves, fenPly]);
  const activeFen = fenChess.fen();

  const runFenAnalysis = useCallback(
    async (targetFen = activeFen) => {
      if (!isValidFen(targetFen)) return;
      const myRun = engine.nextRunId();
      engine.setError("");
      setPgnAnalyzing(false);
      setPgnProgress(null);

      const term = getTerminalEval(targetFen);
      if (term) {
        setFenResult(term);
        setFenSearching(false);
        engine.setBusy(false);
        return;
      }

      setFenSearching(true);
      engine.setBusy(true);
      setFenResult((prev) =>
        prev?.fen === targetFen
          ? prev
          : { fen: targetFen, depth: 0, lines: [], score: null },
      );

      try {
        const worker = engine.getEngine();
        const res = await worker.analyze(targetFen, {
          depth: fenDepth,
          multiPv: fenMultiPv,
          onUpdate: (partial) => {
            if (engine.isCurrentRun(myRun)) setFenResult(partial);
          },
        });
        if (engine.isCurrentRun(myRun) && !res?.cancelled) {
          setFenResult(res);
        }
      } catch (err) {
        if (engine.isCurrentRun(myRun)) {
          engine.setError(err?.message || "Stockfish failed to run.");
        }
      } finally {
        if (engine.isCurrentRun(myRun)) {
          setFenSearching(false);
          engine.setBusy(false);
        }
      }
    },
    [activeFen, engine, fenDepth, fenMultiPv],
  );

  useEffect(() => {
    if (tab !== "fen" || !fenAuto) return;
    const t = setTimeout(() => runFenAnalysis(activeFen), 120);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, activeFen, fenAuto, fenDepth, fenMultiPv]);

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

  useEffect(() => {
    setPgnDeepResult(null);
  }, [pgnPly]);

  const moveReviews = useMemo(() => {
    if (!parsedGame) return [];
    return parsedGame.verboseMoves.map((mv, i) => {
      const prev = pgnEvals[i];
      const next = pgnEvals[i + 1];
      if (!prev?.score || !next?.score) return null;
      const bestLine = prev.lines?.[0];
      const playedUci = `${mv.from}${mv.to}${mv.promotion || ""}`;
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
        ...classifyMove(
          prev.score,
          next.score,
          mv.color,
          playedUci,
          bestLine?.bestMoveUci,
        ),
      };
    });
  }, [parsedGame, pgnEvals]);

  const reviewSummary = useMemo(() => {
    const white = { winDrops: [], inaccuracy: 0, mistake: 0, blunder: 0 };
    const black = { winDrops: [], inaccuracy: 0, mistake: 0, blunder: 0 };
    const badPlies = [];
    let hasAny = false;

    for (const r of moveReviews) {
      if (!r) continue;
      hasAny = true;
      const bucket = r.color === "w" ? white : black;
      bucket.winDrops.push(r.winDrop);
      if (r.kind === "inaccuracy" || r.kind === "mistake" || r.kind === "blunder") {
        bucket[r.kind]++;
        badPlies.push(r.ply);
      }
    }
    return {
      white,
      black,
      badPlies,
      hasAny,
      whiteAcc: computeAccuracy(white.winDrops),
      blackAcc: computeAccuracy(black.winDrops),
    };
  }, [moveReviews]);

  const altChess = useMemo(() => {
    if (!altLine) return null;
    const c = makeBoard(
      altLine.baseFen === STARTING_FEN ? "" : altLine.baseFen,
    );
    for (let i = 0; i < altPly && i < altLine.moves.length; i++) {
      c.move(altLine.moves[i]);
    }
    return c;
  }, [altLine, altPly]);
  const altFen = altChess?.fen() || null;

  // Auto-analyze alternate line positions while exploring in Review PGN
  useEffect(() => {
    if (tab !== "pgn" || !altLine || !altFen || pgnAnalyzing) return;
    let active = true;
    const timer = setTimeout(async () => {
      const term = getTerminalEval(altFen);
      if (term) {
        if (active) {
          setAltResult(term);
          setAltSearching(false);
        }
        return;
      }
      const myRun = engine.nextRunId();
      setAltSearching(true);
      engine.setBusy(true);
      setAltResult((prev) =>
        prev?.fen === altFen
          ? prev
          : { fen: altFen, depth: 0, lines: [], score: null },
      );
      try {
        const worker = engine.getEngine();
        const res = await worker.analyze(altFen, {
          depth: Math.max(13, pgnDepth + 2),
          multiPv: 3,
          onUpdate: (partial) => {
            if (active && engine.isCurrentRun(myRun)) setAltResult(partial);
          },
        });
        if (active && engine.isCurrentRun(myRun) && !res?.cancelled) {
          setAltResult(res);
        }
      } catch (err) {
        if (active && engine.isCurrentRun(myRun)) {
          engine.setError(err?.message || "Stockfish failed to run.");
        }
      } finally {
        if (active && engine.isCurrentRun(myRun)) {
          setAltSearching(false);
          engine.setBusy(false);
        }
      }
    }, 100);
    return () => {
      active = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, altLine, altFen, pgnAnalyzing, pgnDepth]);

  const currentChess = useMemo(() => {
    if (tab === "fen") return fenChess;
    if (altChess) return altChess;
    if (!parsedGame) return new Chess();
    const c = makeBoard(
      parsedGame.baseFen === STARTING_FEN ? "" : parsedGame.baseFen,
    );
    for (let i = 0; i < pgnPly && i < parsedGame.moves.length; i++) {
      c.move(parsedGame.moves[i]);
    }
    return c;
  }, [tab, fenChess, altChess, parsedGame, pgnPly]);

  const currentReview =
    tab === "pgn" && !altLine && pgnPly > 0 ? moveReviews[pgnPly - 1] : null;
  const currentEval =
    tab === "fen"
      ? fenResult?.fen === activeFen
        ? fenResult?.score
        : null
      : altLine
        ? altResult?.fen === altFen
          ? altResult?.score
          : null
        : pgnDeepResult?.fen === parsedGame?.fens[pgnPly] && pgnDeepResult?.score
          ? pgnDeepResult.score
          : pgnEvals[pgnPly]?.score || null;

  const boardMarks = useMemo(() => {
    const arrows = [];
    if (tab === "fen") {
      if (fenResult?.fen === activeFen && fenResult.lines?.length) {
        const l1 = uciToArrow(fenResult.lines[0]?.bestMoveUci, 2);
        const l2 = uciToArrow(fenResult.lines[1]?.bestMoveUci, 0);
        if (l1) arrows.push(l1);
        if (l2) arrows.push(l2);
      }
      return arrows;
    }

    if (altLine) {
      if (altResult?.fen === altFen && altResult.lines?.length) {
        const l1 = uciToArrow(altResult.lines[0]?.bestMoveUci, 2);
        const l2 = uciToArrow(altResult.lines[1]?.bestMoveUci, 0);
        if (l1) arrows.push(l1);
        if (l2) arrows.push(l2);
      }
      return arrows;
    }

    if (
      pgnDeepResult?.fen === parsedGame?.fens[pgnPly] &&
      pgnDeepResult?.lines?.[0]?.bestMoveUci
    ) {
      const deep = uciToArrow(pgnDeepResult.lines[0].bestMoveUci, 2);
      if (deep) arrows.push(deep);
      return arrows;
    }

    if (
      currentReview &&
      (currentReview.kind === "blunder" ||
        currentReview.kind === "mistake" ||
        currentReview.kind === "inaccuracy")
    ) {
      const played = uciToArrow(
        currentReview.playedUci,
        currentReview.kind === "inaccuracy" ? 0 : 1,
      );
      const best = uciToArrow(currentReview.bestUci, 2);
      if (played) arrows.push(played);
      if (best) arrows.push(best);
    } else if (pgnEvals[pgnPly]?.lines?.[0]?.bestMoveUci) {
      const nextBest = uciToArrow(pgnEvals[pgnPly].lines[0].bestMoveUci, 2);
      if (nextBest) arrows.push(nextBest);
    }
    return arrows;
  }, [tab, fenResult, activeFen, altLine, altResult, altFen, pgnDeepResult, parsedGame, pgnPly, currentReview, pgnEvals]);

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
    if (!fenAuto) setFenResult(null);
    return true;
  };

  const exitAltLine = useCallback(() => {
    engine.stop();
    setAltLine(null);
    setAltPly(0);
    setAltResult(null);
    setAltSearching(false);
    setSel(null);
  }, [engine]);

  const tryBoardMove = (from, to, promoPiece) => {
    setSel(null);
    if (!from || from === to) return;

    if (tab === "fen") {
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
      return;
    }

    // Review PGN mode: allow making alternate moves right on the board!
    if (!parsedGame || pgnAnalyzing) return;
    const activeBoard = altChess || currentChess;
    if (
      !promoPiece &&
      activeBoard
        .moves({ square: from, verbose: true })
        .some((x) => x.to === to && x.promotion)
    ) {
      setPromo({ from, to, color: activeBoard.turn() });
      return;
    }

    const copy = new Chess(activeBoard.fen());
    const mv = copy.move({ from, to, promotion: promoPiece || "q" });
    if (!mv) return;

    if (!altLine) {
      // If user replayed the actual game move, just step forward normally
      if (parsedGame.moves[pgnPly] === mv.san) {
        setPgnPly(pgnPly + 1);
        return;
      }
      setAltLine({
        anchorPly: pgnPly,
        baseFen: parsedGame.fens[pgnPly],
        moves: [mv.san],
      });
      setAltPly(1);
      setAltResult(null);
      return;
    }

    const nextMoves = altLine.moves.slice(0, altPly).concat(mv.san);
    setAltLine({ ...altLine, moves: nextMoves });
    setAltPly(nextMoves.length);
  };

  const playSuggestedUci = (uci) => {
    if (!uci || uci.length < 4) return;
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4].toLowerCase() : undefined;
    tryBoardMove(from, to, promotion);
  };

  const go = useCallback(
    (n) => {
      setSel(null);
      if (tab === "pgn") {
        if (altLine) {
          exitAltLine();
        }
        setPgnPly(Math.max(0, Math.min(n, parsedGame?.moves.length || 0)));
      } else {
        setFenPly(Math.max(0, Math.min(n, fenMoves.length)));
      }
    },
    [tab, altLine, exitAltLine, parsedGame, fenMoves.length],
  );

  const stepAlt = useCallback(
    (n) => {
      if (!altLine) return;
      setSel(null);
      if (n <= 0) {
        exitAltLine();
        return;
      }
      setAltPly(Math.min(n, altLine.moves.length));
    },
    [altLine, exitAltLine],
  );

  const jumpMistake = useCallback(
    (dir) => {
      const list = reviewSummary.badPlies;
      if (!list.length) return;
      if (dir > 0) go(list.find((p) => p > pgnPly) ?? list[0]);
      else go([...list].reverse().find((p) => p < pgnPly) ?? list[list.length - 1]);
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

  useEffect(() => {
    const onKey = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (tab === "pgn" && altLine) {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          stepAlt(altPly - 1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          stepAlt(altPly + 1);
        } else if (e.key === "Escape") {
          exitAltLine();
        } else if (e.key === "f") {
          setFlipped((v) => !v);
        } else if (e.key === "c") {
          copyFen();
        }
        return;
      }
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
  }, [altLine, altPly, copyFen, exitAltLine, fenPly, go, pgnPly, stepAlt, tab]);

  const topSide = flipped ? "w" : "b";
  const bottomSide = flipped ? "b" : "w";
  const playerName = (s) => {
    if (tab === "pgn" && parsedGame?.game) {
      const raw = s === "w" ? parsedGame.game.white : parsedGame.game.black;
      if (raw) return raw;
    }
    return s === "w" ? "White" : "Black";
  };

  const canMoveBoard = tab === "fen" || (tab === "pgn" && !!parsedGame && !pgnAnalyzing);
  const targets =
    canMoveBoard && settings.dots && sel
      ? currentChess.moves({ square: sel, verbose: true }).map((m) => m.to)
      : [];

  return (
    <main className="play-root flex flex-wrap items-start justify-center gap-7 px-4 py-8">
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
              mode={canMoveBoard ? "record" : "study"}
              view={tab === "pgn" ? (altLine ? altPly : pgnPly) : fenPly}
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
                if (!canMoveBoard) return;
                if (pieceOnSq && pieceOnSq.color === currentChess.turn()) {
                  setSel((prev) => (prev === sq ? null : sq));
                  return;
                }
                if (sel) tryBoardMove(sel, sq);
              }}
              onRightMark={() => {}}
              onDragStartSq={(sq) => {
                if (!canMoveBoard) return;
                dragFromRef.current = sq;
                setSel(sq);
              }}
              onDropSq={(sq) => {
                if (!canMoveBoard) return;
                const from = dragFromRef.current || sel;
                dragFromRef.current = null;
                tryBoardMove(from, sq);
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

      <aside className="play-aside flex w-[min(92vw,340px)] flex-wrap content-start gap-2.5">
        <div className="flex w-full items-baseline justify-between gap-2">
          <h2 className="m-0 text-[1.15rem] font-bold md:text-[1.35rem]">
            Analyze
          </h2>
          <span className="text-[12px] text-muted">
            Stockfish 19 · Offline WASM
          </span>
        </div>

        <div role="group" aria-label="Analysis mode" className="tab-bar">
          {MODE_TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              className="tab-btn"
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

        {engine.error && (
          <div
            className="w-full rounded-md border px-3 py-2 text-[13px]"
            style={{
              color: "var(--blunder)",
              borderColor: "color-mix(in srgb, var(--blunder) 55%, transparent)",
              background: "color-mix(in srgb, var(--blunder) 12%, transparent)",
            }}
          >
            {engine.error}
          </div>
        )}

        <div className="flex w-full flex-wrap gap-2">
          <button type="button" className="btn flex-1" aria-label="First move" onClick={() => go(0)}>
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
          <button type="button" className="btn flex-1" aria-label="Latest move" onClick={() => go(1e4)}>
            ⏭
          </button>
          <button type="button" className="btn text-[13px]" onClick={() => setFlipped((v) => !v)}>
            Flip
          </button>
          <button type="button" className="btn text-[13px]" onClick={copyFen}>
            Copy FEN
          </button>
        </div>

        {tab === "pgn" ? (
          <PgnReviewPanel
            pgnInput={pgnInput}
            onPgnInputChange={setPgnInput}
            pgnDepth={pgnDepth}
            onPgnDepthChange={setPgnDepth}
            pgnError={pgnError}
            parsedGame={parsedGame}
            pgnPly={pgnPly}
            pgnEvals={pgnEvals}
            pgnProgress={pgnProgress}
            pgnAnalyzing={pgnAnalyzing}
            pgnDeepResult={pgnDeepResult}
            pgnFilterBadOnly={pgnFilterBadOnly}
            onToggleFilterBadOnly={() => setPgnFilterBadOnly((v) => !v)}
            pgnSaved={pgnSaved}
            moveReviews={moveReviews}
            reviewSummary={reviewSummary}
            currentReview={currentReview}
            currentEval={currentEval}
            engineBusy={engine.busy}
            playerName={playerName}
            canSave={!!onSaveGame}
            onLoadFile={async (file) => {
              try {
                const text = await file.text();
                setPgnInput(text);
                loadPgnText(text);
              } catch {
                setPgnError("Could not read that file.");
              }
            }}
            onAnalyzeGame={runPgnReview}
            onStop={stopAllAnalysis}
            onSaveGame={() => {
              if (!parsedGame?.game || !onSaveGame) return;
              if (onSaveGame(parsedGame.game)) {
                setPgnSaved(true);
                onNotify?.(`Saved "${parsedGame.game.name}" to your notebook.`);
              } else {
                onNotify?.("Could not save game.");
              }
            }}
            onClear={() => {
              stopAllAnalysis();
              setPgnInput("");
              setParsedGame(null);
              setPgnEvals([]);
              setPgnPly(0);
              setPgnError("");
              setPgnDeepResult(null);
              setPgnSaved(false);
              setAltLine(null);
              setAltPly(0);
              setAltResult(null);
            }}
            onGo={go}
            onJumpMistake={jumpMistake}
            onAnalyzeCurrentPos={analyzeCurrentPgnPos}
            onExploreFen={(fen) => {
              stopAllAnalysis();
              setAltLine(null);
              setAltPly(0);
              setAltResult(null);
              setTab("fen");
              setFenInput(fen);
              setFenBase(fen);
              setFenMoves([]);
              setFenPly(0);
              setFenError("");
            }}
            onPlaySuggestedUci={playSuggestedUci}
            altLine={altLine}
            altPly={altPly}
            altFen={altFen}
            altResult={altResult}
            altSearching={altSearching}
            onStepAlt={stepAlt}
            onExitAlt={exitAltLine}
          />
        ) : (
          <FenAnalyzePanel
            fenInput={fenInput}
            onFenInputChange={setFenInput}
            fenError={fenError}
            fenChess={fenChess}
            activeFen={activeFen}
            fenMoves={fenMoves}
            fenPly={fenPly}
            fenDepth={fenDepth}
            onFenDepthChange={setFenDepth}
            fenMultiPv={fenMultiPv}
            onFenMultiPvChange={setFenMultiPv}
            fenAuto={fenAuto}
            onToggleFenAuto={setFenAuto}
            fenResult={fenResult}
            fenSearching={fenSearching}
            onLoadAndAnalyze={() => {
              if (applyFenInput(fenInput)) {
                runFenAnalysis(fenInput.trim() || STARTING_FEN);
              }
            }}
            onLoadStart={() => {
              setFenInput(STARTING_FEN);
              applyFenInput(STARTING_FEN);
            }}
            onResetLine={() => {
              setFenMoves([]);
              setFenPly(0);
              setSel(null);
            }}
            onAnalyzeNow={() => runFenAnalysis(activeFen)}
            onStop={stopAllAnalysis}
            onPlaySuggestedUci={playSuggestedUci}
            onGo={go}
          />
        )}
      </aside>

      <PromotionDialog
        promo={promo}
        onChoose={(type) => {
          const { from, to } = promo;
          setPromo(null);
          tryBoardMove(from, to, type);
        }}
        onCancel={() => setPromo(null)}
      />
    </main>
  );
}
