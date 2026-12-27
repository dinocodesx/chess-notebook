import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStockfish } from "../../hooks/useStockfish.js";
import { copyText, downloadFile } from "../../lib/browserUtils.js";
import Chess from "../../lib/chess/chess.js";
import { generateChess960Fen } from "../../lib/chess/chess960.js";
import { isValidFen, makeBoard } from "../../lib/chess/chessUtils.js";
import { computeAttackHeatmap } from "../../lib/chess/coachNotes.js";
import { STARTING_FEN } from "../../lib/chess/fenUtils.js";
import {
  buildNotebookIndex,
  lookupNotebookMoves,
} from "../../lib/chess/notebookExplorer.js";
import { detectOpening } from "../../lib/chess/openingDetector.js";
import { getTerminalEval } from "../../lib/engine/evaluation.js";
import { buildAnnotatedPgn } from "../../lib/pgn/annotatedPgn.js";
import Board from "../chess/Board.jsx";
import { PlayerBar } from "../chess/CapturedPieces.jsx";
import { EvalBar } from "../chess/EvalBar.jsx";
import PromotionDialog from "../chess/PromotionDialog.jsx";
import BackButton from "../ui/BackButton.jsx";
import SoundToggleButton from "../ui/SoundToggleButton.jsx";
import {
  buildAnalysisArrows,
  buildMoveReviews,
  buildPuzzleFromReview,
  parseGameForReview,
  shouldFlipForUser,
  summarizeReviews,
} from "./analyzeUtils.js";
import FenAnalyzePanel from "./FenAnalyzePanel.jsx";
import PgnReviewPanel from "./PgnReviewPanel.jsx";

const MODE_TABS = [
  ["pgn", "Review PGN"],
  ["fen", "Analyze FEN"],
];

export default function AnalyzeView({
  initialData,
  items = [],
  settings,
  onToggleSound,
  onPlayFromPosition,
  onSaveGame,
  onBack,
  onNotify,
}) {
  const [tab, setTab] = useState(initialData?.tab || "pgn");
  const [flipped, setFlipped] = useState(false);
  const [sel, setSel] = useState(null);
  const [promo, setPromo] = useState(null);
  const [autoPlaying, setAutoPlaying] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const dragFromRef = useRef(null);

  const engine = useStockfish();
  const notebookIndex = useMemo(() => buildNotebookIndex(items), [items]);

  // PGN Review state
  const [pgnInput, setPgnInput] = useState(initialData?.pgn || "");
  const [pgnDepth, setPgnDepth] = useState(16);
  const [pgnError, setPgnError] = useState("");
  const [parsedGame, setParsedGame] = useState(null);
  const [pgnPly, setPgnPly] = useState(0);
  const [pgnEvals, setPgnEvals] = useState([]);
  const [pgnProgress, setPgnProgress] = useState(null);
  const [pgnAnalyzing, setPgnAnalyzing] = useState(false);
  const [pgnDeepResult, setPgnDeepResult] = useState(null);
  const [pgnFilterBadOnly, setPgnFilterBadOnly] = useState(false);
  const [pgnSaved, setPgnSaved] = useState(false);

  // Alternate "what if" line explored inline on the Review PGN board
  const [altLine, setAltLine] = useState(null);
  const [altPly, setAltPly] = useState(0);
  const [altResult, setAltResult] = useState(null);
  const [altSearching, setAltSearching] = useState(false);

  // FEN Analysis state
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
    setAutoPlaying(false);
  }, [engine]);

  const loadPgnText = useCallback(
    (text, { autoFlip = false, source = "" } = {}) => {
      setPgnSaved(false);
      setPgnDeepResult(null);
      setAutoPlaying(false);
      setAltLine(null);
      setAltPly(0);
      setAltResult(null);
      setSel(null);
      const { data, error } = parseGameForReview(text);
      setPgnError(error);
      setParsedGame(data);
      setPgnEvals(data ? new Array(data.fens.length).fill(null) : []);
      setPgnPly(0);
      if (autoFlip && data?.game) {
        const flip = shouldFlipForUser(data.game, {
          lichessUsername: settings?.lichessUsername,
          chessComUsername: settings?.chessComUsername,
          source,
        });
        setFlipped(flip === true);
      }
      return data;
    },
    [settings?.chessComUsername, settings?.lichessUsername],
  );

  const runPgnReview = useCallback(async () => {
    const data = loadPgnText(pgnInput);
    if (!data) return;
    stopAllAnalysis();
    engine.setError("");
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
          multiPv: 2,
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

  const runSingleAnalysis = useCallback(
    async (fen, { depth, multiPv, onResult, onSearching }) => {
      const term = getTerminalEval(fen);
      if (term) {
        onResult(term);
        onSearching?.(false);
        return;
      }
      const myRun = engine.nextRunId();
      engine.setError("");
      onSearching?.(true);
      engine.setBusy(true);
      onResult((prev) =>
        prev?.fen === fen ? prev : { fen, depth: 0, lines: [], score: null },
      );
      try {
        const res = await engine.getEngine().analyze(fen, {
          depth,
          multiPv,
          onUpdate: (partial) => {
            if (engine.isCurrentRun(myRun)) onResult(partial);
          },
        });
        if (engine.isCurrentRun(myRun) && !res?.cancelled) onResult(res);
      } catch (err) {
        if (engine.isCurrentRun(myRun)) {
          engine.setError(err?.message || "Stockfish failed to run.");
        }
      } finally {
        if (engine.isCurrentRun(myRun)) {
          onSearching?.(false);
          engine.setBusy(false);
        }
      }
    },
    [engine],
  );

  const fenChess = useMemo(() => {
    const c = makeBoard(fenBase === STARTING_FEN ? "" : fenBase);
    for (let i = 0; i < fenPly && i < fenMoves.length; i++) c.move(fenMoves[i]);
    return c;
  }, [fenBase, fenMoves, fenPly]);
  const activeFen = fenChess.fen();

  const runFenAnalysis = useCallback(
    (targetFen = activeFen) => {
      if (!isValidFen(targetFen)) return;
      setPgnAnalyzing(false);
      setPgnProgress(null);
      runSingleAnalysis(targetFen, {
        depth: fenDepth,
        multiPv: fenMultiPv,
        onResult: setFenResult,
        onSearching: setFenSearching,
      });
    },
    [activeFen, fenDepth, fenMultiPv, runSingleAnalysis],
  );

  useEffect(() => {
    if (tab !== "fen" || !fenAuto) return;
    const t = setTimeout(() => runFenAnalysis(activeFen), 120);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, activeFen, fenAuto, fenDepth, fenMultiPv]);

  useEffect(() => {
    if (initialData?.tab === "pgn" && initialData?.pgn) {
      loadPgnText(initialData.pgn, { autoFlip: true });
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

  useEffect(() => {
    if (!autoPlaying || tab !== "pgn" || !parsedGame || altLine) return;
    if (pgnPly >= parsedGame.moves.length) {
      setAutoPlaying(false);
      return;
    }
    const timer = setTimeout(
      () => setPgnPly((p) => Math.min(p + 1, parsedGame.moves.length)),
      950,
    );
    return () => clearTimeout(timer);
  }, [autoPlaying, tab, parsedGame, altLine, pgnPly]);

  const moveReviews = useMemo(
    () => buildMoveReviews(parsedGame, pgnEvals),
    [parsedGame, pgnEvals],
  );
  const reviewSummary = useMemo(
    () => summarizeReviews(moveReviews),
    [moveReviews],
  );

  const altChess = useMemo(() => {
    if (!altLine) return null;
    const c = makeBoard(altLine.baseFen === STARTING_FEN ? "" : altLine.baseFen);
    for (let i = 0; i < altPly && i < altLine.moves.length; i++) {
      c.move(altLine.moves[i]);
    }
    return c;
  }, [altLine, altPly]);
  const altFen = altChess?.fen() || null;

  useEffect(() => {
    if (tab !== "pgn" || !altLine || !altFen || pgnAnalyzing) return;
    const timer = setTimeout(() => {
      runSingleAnalysis(altFen, {
        depth: Math.max(13, pgnDepth + 2),
        multiPv: 3,
        onResult: setAltResult,
        onSearching: setAltSearching,
      });
    }, 100);
    return () => clearTimeout(timer);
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

  const currentOpening = useMemo(() => {
    if (tab === "pgn" && parsedGame && !altLine) {
      return detectOpening(parsedGame.moves.slice(0, pgnPly));
    }
    if (tab === "fen" && fenBase === STARTING_FEN) {
      return detectOpening(fenMoves.slice(0, fenPly));
    }
    return null;
  }, [tab, parsedGame, altLine, pgnPly, fenBase, fenMoves, fenPly]);

  const heatmapData = useMemo(
    () => (showHeatmap ? computeAttackHeatmap(currentChess) : null),
    [showHeatmap, currentChess],
  );

  const notebookMoves = useMemo(() => {
    if (tab === "pgn" && parsedGame && parsedGame.baseFen === STARTING_FEN) {
      const prefix = altLine
        ? parsedGame.moves
            .slice(0, altLine.anchorPly)
            .concat(altLine.moves.slice(0, altPly))
        : parsedGame.moves.slice(0, pgnPly);
      return lookupNotebookMoves(notebookIndex, currentChess.fen(), prefix);
    }
    if (tab === "fen" && fenBase === STARTING_FEN) {
      return lookupNotebookMoves(
        notebookIndex,
        activeFen,
        fenMoves.slice(0, fenPly),
      );
    }
    return lookupNotebookMoves(notebookIndex, currentChess.fen(), null);
  }, [
    notebookIndex,
    tab,
    parsedGame,
    altLine,
    altPly,
    pgnPly,
    fenBase,
    fenMoves,
    fenPly,
    activeFen,
    currentChess,
  ]);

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

  const boardMarks = useMemo(
    () =>
      buildAnalysisArrows({
        tab,
        fenResult,
        activeFen,
        altLine,
        altResult,
        altFen,
        pgnDeepResult,
        parsedGame,
        pgnPly,
        currentReview,
        pgnEvals,
      }),
    [
      tab,
      fenResult,
      activeFen,
      altLine,
      altResult,
      altFen,
      pgnDeepResult,
      parsedGame,
      pgnPly,
      currentReview,
      pgnEvals,
    ],
  );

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

    const activeBoard = tab === "fen" ? fenChess : altChess || currentChess;
    if (tab === "pgn" && (!parsedGame || pgnAnalyzing)) return;

    if (
      !promoPiece &&
      activeBoard
        .moves({ square: from, verbose: true })
        .some((x) => x.to === to && x.promotion)
    ) {
      setPromo({ from, to, color: activeBoard.turn() });
      return;
    }

    const mv = new Chess(activeBoard.fen()).move({
      from,
      to,
      promotion: promoPiece || "q",
    });
    if (!mv) return;

    if (tab === "fen") {
      const next = fenMoves.slice(0, fenPly).concat(mv.san);
      setFenMoves(next);
      setFenPly(next.length);
      return;
    }

    setAutoPlaying(false);
    if (!altLine) {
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
    const next = altLine.moves.slice(0, altPly).concat(mv.san);
    setAltLine({ ...altLine, moves: next });
    setAltPly(next.length);
  };

  const playSuggestedSan = (san) => {
    if (!san || (tab === "pgn" && (!parsedGame || pgnAnalyzing))) return;
    const mv = new Chess((tab === "fen" ? fenChess : altChess || currentChess).fen()).move(san);
    if (mv) tryBoardMove(mv.from, mv.to, mv.promotion);
  };

  const playSuggestedUci = (uci) => {
    if (!uci || uci.length < 4) return;
    tryBoardMove(
      uci.slice(0, 2),
      uci.slice(2, 4),
      uci.length > 4 ? uci[4].toLowerCase() : undefined,
    );
  };

  const go = useCallback(
    (n) => {
      setSel(null);
      if (tab === "pgn") {
        if (altLine) exitAltLine();
        setAutoPlaying(false);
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
      if (n <= 0) exitAltLine();
      else setAltPly(Math.min(n, altLine.moves.length));
    },
    [altLine, exitAltLine],
  );

  const jumpMistake = useCallback(
    (dir) => {
      const list = reviewSummary.badPlies;
      if (!list.length) return;
      go(
        dir > 0
          ? (list.find((p) => p > pgnPly) ?? list[0])
          : ([...list].reverse().find((p) => p < pgnPly) ?? list[list.length - 1]),
      );
    },
    [go, pgnPly, reviewSummary.badPlies],
  );

  const copyFen = useCallback(async () => {
    const ok = await copyText(currentChess.fen());
    onNotify?.(ok ? "Current FEN copied." : "Could not copy FEN.");
  }, [currentChess, onNotify]);

  const copyShareLink = useCallback(async () => {
    const url = `${window.location.origin}${window.location.pathname}#fen=${encodeURIComponent(currentChess.fen())}`;
    const ok = await copyText(url);
    onNotify?.(ok ? "Shareable position link copied." : "Could not copy link.");
  }, [currentChess, onNotify]);

  const handleSaveSinglePuzzle = (rv) => {
    if (!onSaveGame || !rv?.bestPvSan?.length) return;
    const ok = onSaveGame(buildPuzzleFromReview(rv, parsedGame?.game?.name));
    if (ok) onNotify?.(`Saved move ${Math.ceil(rv.ply / 2)} puzzle to Puzzles.`);
  };

  const handleSaveMistakePuzzles = () => {
    if (!onSaveGame) return;
    const bad = moveReviews.filter(
      (r) =>
        r &&
        (r.kind === "blunder" || r.kind === "mistake") &&
        r.bestPvSan?.length,
    );
    if (!bad.length) {
      onNotify?.("No mistakes or blunders to save.");
      return;
    }
    const label = parsedGame?.game?.name;
    let count = 0;
    for (const rv of bad) {
      if (onSaveGame(buildPuzzleFromReview(rv, label))) count++;
    }
    onNotify?.(`Saved ${count} mistake puzzle(s) to Puzzles.`);
  };

  const handleExportAnnotatedPgn = () => {
    if (!parsedGame) return;
    const filename = `annotated-${(parsedGame.game?.name || "game").replace(/[^\w-]+/g, "-")}.pgn`;
    const ok = downloadFile(
      buildAnnotatedPgn(parsedGame, moveReviews),
      filename,
      "application/x-chess-pgn",
    );
    onNotify?.(
      ok ? "Exported annotated PGN." : "Could not export annotated PGN.",
    );
  };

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
        } else if (e.key === "Enter" && altResult?.lines?.[0]?.bestMoveUci) {
          e.preventDefault();
          playSuggestedUci(altResult.lines[0].bestMoveUci);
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
      } else if (e.key === "e" && tab === "pgn") {
        jumpMistake(1);
      } else if (e.key === "a" && tab === "pgn" && parsedGame) {
        setAutoPlaying((v) => !v);
      } else if (
        e.key === "Enter" &&
        tab === "fen" &&
        fenResult?.lines?.[0]?.bestMoveUci
      ) {
        e.preventDefault();
        playSuggestedUci(fenResult.lines[0].bestMoveUci);
      } else if (e.key === "f") {
        setFlipped((v) => !v);
      } else if (e.key === "c") {
        copyFen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const topSide = flipped ? "w" : "b";
  const bottomSide = flipped ? "b" : "w";
  const playerName = (s) => {
    if (tab === "pgn" && parsedGame?.game) {
      const raw = s === "w" ? parsedGame.game.white : parsedGame.game.black;
      if (raw) return raw;
    }
    return s === "w" ? "White" : "Black";
  };

  const canMoveBoard =
    tab === "fen" || (tab === "pgn" && !!parsedGame && !pgnAnalyzing);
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
              heatmap={heatmapData}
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
              mateMeta={{
                whiteName: playerName("w"),
                blackName: playerName("b"),
              }}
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
        <div className="flex w-full items-center justify-between gap-2">
          <div>
            <h2 className="m-0 text-[1.15rem] font-bold md:text-[1.35rem]">
              Analyze
            </h2>
            <span className="text-[11.5px] text-muted">
              Stockfish 19 · Offline WASM
            </span>
          </div>
          <SoundToggleButton
            soundOn={+settings.sound}
            onToggle={onToggleSound}
          />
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
              borderColor:
                "color-mix(in srgb, var(--blunder) 55%, transparent)",
              background: "color-mix(in srgb, var(--blunder) 12%, transparent)",
            }}
          >
            {engine.error}
          </div>
        )}

        <div className="flex w-full flex-wrap gap-1.5">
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
            className="btn text-[12.5px]"
            onClick={() => setFlipped((v) => !v)}
          >
            Flip
          </button>
          <button
            type="button"
            className="btn text-[12.5px]"
            onClick={copyFen}
          >
            FEN
          </button>
          <button
            type="button"
            className="btn text-[12.5px]"
            title="Copy shareable link for this position"
            onClick={copyShareLink}
          >
            Link
          </button>
          <button
            type="button"
            aria-pressed={showHeatmap}
            className={`btn text-[12.5px]${showHeatmap ? " btn-primary" : ""}`}
            title="Toggle attacked squares coverage heatmap"
            onClick={() => setShowHeatmap((v) => !v)}
          >
            Map
          </button>
          {onPlayFromPosition && (
            <button
              type="button"
              className="btn text-[12.5px]"
              title="Play vs Bot from this position"
              onClick={() =>
                onPlayFromPosition({
                  fen: currentChess.fen(),
                  side: currentChess.turn(),
                })
              }
            >
              vs Bot
            </button>
          )}
          {tab === "fen" && (
            <button
              type="button"
              className="btn text-[12.5px]"
              title="Generate random Chess960 starting position"
              onClick={() => {
                const f = generateChess960Fen();
                setFenInput(f);
                if (applyFenInput(f)) runFenAnalysis(f);
              }}
            >
              960
            </button>
          )}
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
            currentOpening={currentOpening}
            notebookMoves={notebookMoves}
            engineBusy={engine.busy}
            autoPlaying={autoPlaying}
            onToggleAutoPlay={() => setAutoPlaying((v) => !v)}
            playerName={playerName}
            lichessUsername={settings?.lichessUsername || ""}
            chessComUsername={settings?.chessComUsername || ""}
            defaultOnlinePlatform={settings?.defaultOnlinePlatform || "chess.com"}
            autoFetchOnline={
              !!+settings?.autoFetchOnlineGames && !pgnInput.trim()
            }
            canSave={!!onSaveGame}
            onLoadFile={async (file) => {
              try {
                const text = await file.text();
                setPgnInput(text);
                loadPgnText(text, { autoFlip: true });
              } catch {
                setPgnError("Could not read that file.");
              }
            }}
            onLoadOnlinePgn={(pgn, meta) => {
              setPgnInput(pgn);
              loadPgnText(pgn, { autoFlip: true, source: meta?.source || "" });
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
            onExportAnnotatedPgn={handleExportAnnotatedPgn}
            onSaveMistakePuzzles={handleSaveMistakePuzzles}
            onSaveSinglePuzzle={handleSaveSinglePuzzle}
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
            onAnalyzeCurrentPos={() => {
              if (!parsedGame) return;
              const fen = parsedGame.fens[pgnPly];
              if (!fen) return;
              stopAllAnalysis();
              runSingleAnalysis(fen, {
                depth: Math.max(15, pgnDepth + 3),
                multiPv: 3,
                onResult: setPgnDeepResult,
              });
            }}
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
            onPlaySuggestedSan={playSuggestedSan}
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
