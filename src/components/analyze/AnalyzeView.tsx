import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AnalyzeInitialData,
  BotInitialSetup,
  ChessColor,
  EngineResult,
  GameItem,
  MoveReview,
  PromoState,
  ScoutingGameRecord,
  Settings,
} from "../../types";
import { useStockfish } from "../../hooks/useStockfish";
import {
  copyText,
  downloadFile,
  errorMessage,
  isEditableTarget,
} from "../../lib/browserUtils";
import Chess from "../../lib/chess/chess.js";
import { generateChess960Fen } from "../../lib/chess/chess960";
import { isValidFen, makeBoard, uid } from "../../lib/chess/chessUtils";
import { computeAttackHeatmap } from "../../lib/chess/coachNotes";
import { STARTING_FEN } from "../../lib/chess/fenUtils";
import {
  buildNotebookIndex,
  lookupNotebookMoves,
} from "../../lib/chess/notebookExplorer";
import { detectOpening } from "../../lib/chess/openingDetector";
import { getTerminalEval } from "../../lib/engine/evaluation";
import {
  fetchLichessMastersExplorer,
  fetchSyzygyTablebase,
  type ExplorerDbResult,
  type TablebaseResult,
} from "../../lib/online/externalLookups";
import { buildAnnotatedPgn } from "../../lib/pgn/annotatedPgn";
import { parseResultForSide } from "../../lib/storage/scouting";
import Board from "../chess/Board";
import { PlayerBar } from "../chess/CapturedPieces";
import { EvalBar } from "../chess/EvalBar";
import PromotionDialog from "../chess/PromotionDialog";
import BackButton from "../ui/BackButton";
import SoundToggleButton from "../ui/SoundToggleButton";
import {
  buildAnalysisArrows,
  buildMoveReviews,
  buildPuzzleFromReview,
  countTimeTroubleBlunders,
  parseGameForReview,
  shouldFlipForUser,
  summarizeReviews,
  type AltLineState,
  type ParsedReviewGame,
} from "./analyzeUtils";
import FenAnalyzePanel from "./FenAnalyzePanel";
import PgnReviewPanel from "./PgnReviewPanel";

const MODE_TABS: ReadonlyArray<readonly ["pgn" | "fen", string]> = [
  ["pgn", "Review PGN"],
  ["fen", "Explore / FEN"],
];

interface AnalyzeViewProps {
  initialData: AnalyzeInitialData | null;
  items?: readonly GameItem[];
  settings: Settings;
  onToggleSound: () => void;
  onPlayFromPosition?: (setup: BotInitialSetup) => void;
  onSaveGame?: (game: GameItem) => boolean;
  onSaveReviewSummary?: (record: ScoutingGameRecord) => void;
  onBack: () => void;
  onNotify?: (msg: string) => void;
}

export default function AnalyzeView({
  initialData,
  items = [],
  settings,
  onToggleSound,
  onPlayFromPosition,
  onSaveGame,
  onSaveReviewSummary,
  onBack,
  onNotify,
}: AnalyzeViewProps) {
  const [tab, setTab] = useState<"pgn" | "fen">(initialData?.tab || "pgn");
  const [flipped, setFlipped] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [promo, setPromo] = useState<PromoState | null>(null);
  const [autoPlaying, setAutoPlaying] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const dragFromRef = useRef<string | null>(null);

  const engine = useStockfish();
  const notebookIndex = useMemo(() => buildNotebookIndex(items), [items]);

  // PGN Review state
  const [pgnInput, setPgnInput] = useState(initialData?.pgn || "");
  const [pgnDepth, setPgnDepth] = useState(16);
  const [pgnError, setPgnError] = useState("");
  const [parsedGame, setParsedGame] = useState<ParsedReviewGame | null>(null);
  const [pgnPly, setPgnPly] = useState(0);
  const [pgnEvals, setPgnEvals] = useState<Array<EngineResult | null>>([]);
  const [pgnProgress, setPgnProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [pgnAnalyzing, setPgnAnalyzing] = useState(false);
  const [pgnDeepResult, setPgnDeepResult] = useState<EngineResult | null>(null);
  const [pgnFilterBadOnly, setPgnFilterBadOnly] = useState(false);
  const [pgnSaved, setPgnSaved] = useState(false);

  // Alternate "what if" line explored inline on the Review PGN board
  const [altLine, setAltLine] = useState<AltLineState | null>(null);
  const [altPly, setAltPly] = useState(0);
  const [altResult, setAltResult] = useState<EngineResult | null>(null);
  const [altSearching, setAltSearching] = useState(false);

  // Retry mistakes inline trainer state
  const [retryQueue, setRetryQueue] = useState<MoveReview[] | null>(null);
  const [retryIdx, setRetryIdx] = useState(0);
  const [retrySolved, setRetrySolved] = useState(0);
  const [retryFeedback, setRetryFeedback] = useState("");
  const [retryResolved, setRetryResolved] = useState(false);
  const [retryShowHint, setRetryShowHint] = useState(false);

  // Opt-in online DB lookups (cached locally for offline reuse)
  const [onlineDbState, setOnlineDbState] = useState<{
    masters: ExplorerDbResult | null;
    tablebase: TablebaseResult | null;
    loading: "masters" | "tablebase" | null;
    error: string;
  }>({ masters: null, tablebase: null, loading: null, error: "" });

  // FEN Analysis state
  const [fenInput, setFenInput] = useState(initialData?.fen || STARTING_FEN);
  const [fenError, setFenError] = useState("");
  const [fenBase, setFenBase] = useState(() => {
    const f = (initialData?.fen || "").trim();
    return f && isValidFen(f) ? f : STARTING_FEN;
  });
  const [fenMoves, setFenMoves] = useState<string[]>([]);
  const [fenPly, setFenPly] = useState(0);
  const [fenDepth, setFenDepth] = useState(15);
  const [fenMultiPv, setFenMultiPv] = useState(3);
  const [fenAuto, setFenAuto] = useState(true);
  const [fenResult, setFenResult] = useState<EngineResult | null>(null);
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
    (
      text: string,
      { autoFlip = false, source = "" }: { autoFlip?: boolean; source?: string } = {},
    ) => {
      setPgnSaved(false);
      setPgnDeepResult(null);
      setAutoPlaying(false);
      setAltLine(null);
      setAltPly(0);
      setAltResult(null);
      setRetryQueue(null);
      setOnlineDbState({ masters: null, tablebase: null, loading: null, error: "" });
      setSel(null);
      const { data, error } = parseGameForReview(text);
      setPgnError(error);
      setParsedGame(data);
      setPgnEvals(data ? new Array<EngineResult | null>(data.fens.length).fill(null) : []);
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
    const results = new Array<EngineResult | null>(total).fill(null);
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

      if (engine.isCurrentRun(myRun) && onSaveReviewSummary) {
        const reviews = buildMoveReviews(data, results);
        const summary = summarizeReviews(reviews);
        const flip = shouldFlipForUser(data.game, {
          lichessUsername: settings?.lichessUsername,
          chessComUsername: settings?.chessComUsername,
        });
        const playerColor: ChessColor = flip === true ? "b" : "w";
        const sideSum = playerColor === "w" ? summary.white : summary.black;
        const opening = detectOpening(data.moves.slice(0, 18));
        const resMatch = pgnInput.match(/\[Result\s+"([^"]+)"\]/i);
        onSaveReviewSummary({
          id: `${data.game.id || data.game.name}:${data.moves.slice(0, 12).join(",")}`,
          date: new Date().toISOString().slice(0, 10),
          playerColor,
          result: parseResultForSide(resMatch?.[1], playerColor),
          eco: opening?.eco || "",
          openingName: opening?.name || data.game.name || "",
          accuracy: playerColor === "w" ? summary.whiteAcc : summary.blackAcc,
          openingAcc: sideSum.openingAcc,
          middlegameAcc: sideSum.middlegameAcc,
          endgameAcc: sideSum.endgameAcc,
          brilliant: sideSum.brilliant,
          great: sideSum.great,
          inaccuracies: sideSum.inaccuracy,
          mistakes: sideSum.mistake,
          blunders: sideSum.blunder,
          timeTroubleBlunders: data.hasClocks
            ? countTimeTroubleBlunders(
                reviews.filter((r) => !r || r.color === playerColor),
                data.clocks,
              )
            : 0,
          moveCount: Math.ceil(data.moves.length / 2),
        });
      }
    } catch (err) {
      if (engine.isCurrentRun(myRun)) {
        engine.setError(errorMessage(err, "Stockfish failed to run."));
      }
    } finally {
      if (engine.isCurrentRun(myRun)) {
        setPgnAnalyzing(false);
        setPgnProgress(null);
        engine.setBusy(false);
      }
    }
  }, [
    engine,
    loadPgnText,
    onSaveReviewSummary,
    pgnDepth,
    pgnInput,
    settings?.chessComUsername,
    settings?.lichessUsername,
    stopAllAnalysis,
  ]);

  const runSingleAnalysis = useCallback(
    async (
      fen: string,
      {
        depth,
        multiPv,
        onResult,
        onSearching,
      }: {
        depth: number;
        multiPv: number;
        onResult: (
          value:
            | EngineResult
            | null
            | ((prev: EngineResult | null) => EngineResult | null),
        ) => void;
        onSearching?: (searching: boolean) => void;
      },
    ) => {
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
          engine.setError(errorMessage(err, "Stockfish failed to run."));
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
      void runSingleAnalysis(targetFen, {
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
    setOnlineDbState({ masters: null, tablebase: null, loading: null, error: "" });
  }, [pgnPly]);

  useEffect(() => {
    if (tab !== "fen") return;
    setOnlineDbState({ masters: null, tablebase: null, loading: null, error: "" });
  }, [tab, activeFen]);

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
      void runSingleAnalysis(altFen, {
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
    tab === "pgn" && !altLine && pgnPly > 0
      ? moveReviews[pgnPly - 1] ?? null
      : null;
  const currentEval =
    tab === "fen"
      ? fenResult?.fen === activeFen
        ? fenResult.score
        : null
      : altLine
        ? altResult?.fen === altFen
          ? altResult.score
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

  const applyFenInput = (raw: string) => {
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

  const tryBoardMove = (
    from: string | null,
    to: string,
    promoPiece?: string,
  ) => {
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

    if (!parsedGame) return;
    setAutoPlaying(false);

    // Inline Retry Mistakes mode check
    if (retryQueue && retryQueue[retryIdx] && !retryResolved) {
      const targetRv = retryQueue[retryIdx];
      const playedUci = `${mv.from}${mv.to}${mv.promotion || ""}`;
      const isMatch =
        playedUci === targetRv.bestUci || mv.san === targetRv.bestSan;
      if (isMatch) {
        setRetrySolved((s) => s + 1);
        setRetryFeedback(`✓ Great find! ${mv.san} is the engine's top move.`);
        setRetryResolved(true);
        setRetryShowHint(false);
      } else {
        setRetryFeedback(
          `Not ${mv.san} — better was ${targetRv.bestSan || "another move"}. Try again or skip.`,
        );
      }
      return;
    }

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

  const playSuggestedSan = (san: string) => {
    if (!san || (tab === "pgn" && (!parsedGame || pgnAnalyzing))) return;
    const mv = new Chess(
      (tab === "fen" ? fenChess : altChess || currentChess).fen(),
    ).move(san);
    if (mv) tryBoardMove(mv.from, mv.to, mv.promotion);
  };

  const playSuggestedUci = (uci: string | null) => {
    if (!uci || uci.length < 4) return;
    tryBoardMove(
      uci.slice(0, 2),
      uci.slice(2, 4),
      uci.length > 4 ? uci[4].toLowerCase() : undefined,
    );
  };

  const go = useCallback(
    (n: number) => {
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
    (n: number) => {
      if (!altLine) return;
      setSel(null);
      if (n <= 0) exitAltLine();
      else setAltPly(Math.min(n, altLine.moves.length));
    },
    [altLine, exitAltLine],
  );

  const jumpMistake = useCallback(
    (dir: number) => {
      const list = reviewSummary.badPlies;
      if (!list.length) return;
      go(
        dir > 0
          ? (list.find((p) => p > pgnPly) ?? list[0])
          : ([...list].reverse().find((p) => p < pgnPly) ??
              list[list.length - 1]),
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

  const handleSaveSinglePuzzle = (rv: MoveReview) => {
    if (!onSaveGame || !rv?.bestPvSan?.length) return;
    const ok = onSaveGame(buildPuzzleFromReview(rv, parsedGame?.game?.name));
    if (ok) onNotify?.(`Saved move ${Math.ceil(rv.ply / 2)} puzzle to Puzzles.`);
  };

  const handleSaveMistakePuzzles = () => {
    if (!onSaveGame) return;
    const bad = moveReviews.filter(
      (r): r is MoveReview =>
        !!r &&
        (r.kind === "blunder" || r.kind === "mistake") &&
        r.bestPvSan?.length > 0,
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

  const handleSaveAltLine = () => {
    if (!parsedGame || !altLine || !onSaveGame) return;
    const fullLine = parsedGame.moves
      .slice(0, altLine.anchorPly)
      .concat(altLine.moves)
      .join(" ");
    const existingBranches = parsedGame.game.branches || [];
    if (fullLine === parsedGame.game.moves || existingBranches.includes(fullLine)) {
      onNotify?.("That line is already saved in this game.");
      return;
    }
    const nextGame: GameItem = {
      ...parsedGame.game,
      branches: [...existingBranches, fullLine],
    };
    if (onSaveGame(nextGame)) {
      setParsedGame({ ...parsedGame, game: nextGame });
      setPgnSaved(true);
      onNotify?.("Saved alternate line to game branches.");
    }
  };

  const handleStartRetryMistakes = () => {
    const itemsToRetry = moveReviews.filter(
      (r): r is MoveReview =>
        !!r &&
        (r.kind === "blunder" ||
          r.kind === "mistake" ||
          r.kind === "inaccuracy") &&
        !!r.bestSan,
    );
    if (!itemsToRetry.length) return;
    exitAltLine();
    setAutoPlaying(false);
    setRetryQueue(itemsToRetry);
    setRetryIdx(0);
    setRetrySolved(0);
    setRetryFeedback("Play a stronger move directly on the board.");
    setRetryResolved(false);
    setRetryShowHint(false);
    setPgnPly(itemsToRetry[0].ply - 1);
  };

  const handleRetrySkip = () => {
    if (!retryQueue) return;
    if (retryIdx + 1 >= retryQueue.length) {
      onNotify?.(`Retry complete: ${retrySolved}/${retryQueue.length} solved.`);
      setRetryQueue(null);
      return;
    }
    const nextIdx = retryIdx + 1;
    setRetryIdx(nextIdx);
    setRetryFeedback("Play a stronger move directly on the board.");
    setRetryResolved(false);
    setRetryShowHint(false);
    setPgnPly(retryQueue[nextIdx].ply - 1);
  };

  const startDefaultExplore = useCallback(() => {
    stopAllAnalysis();
    setSel(null);
    setTab("fen");
    setFenInput(STARTING_FEN);
    setFenError("");
    setFenBase(STARTING_FEN);
    setFenMoves([]);
    setFenPly(0);
    setFlipped(false);
    setFenAuto(true);
    setFenResult(null);
    setOnlineDbState({ masters: null, tablebase: null, loading: null, error: "" });
  }, [stopAllAnalysis]);

  const handleSaveExploredLine = useCallback(
    ({
      name,
      vari,
      side,
    }: {
      name: string;
      vari: string;
      side: ChessColor;
    }) => {
      if (!onSaveGame || !fenMoves.length) return false;
      const cleanName =
        name.trim() || currentOpening?.name || "Prepared Opening";
      const cleanVari = vari.trim() || "Main line";
      const item: GameItem = {
        id: uid(),
        name: cleanName,
        vari: cleanVari,
        kind: fenBase === STARTING_FEN ? "Opening" : "Middlegame",
        side,
        fen: fenBase === STARTING_FEN ? "" : fenBase,
        moves: fenMoves.join(" "),
        notes: "",
        white: "",
        black: "",
        whiteFlag: "",
        blackFlag: "",
        place: "",
        year: String(new Date().getFullYear()),
        branches: [],
        marks: {},
        comments: {},
      };
      const ok = onSaveGame(item);
      if (ok) {
        onNotify?.(`Saved "${cleanName} — ${cleanVari}" to your notebook.`);
      } else {
        onNotify?.("Could not save line.");
      }
      return ok;
    },
    [currentOpening?.name, fenBase, fenMoves, onNotify, onSaveGame],
  );

  const handleFetchMasters = async () => {
    const fen = tab === "fen" ? activeFen : parsedGame?.fens[pgnPly];
    if (!fen) return;
    setOnlineDbState((prev) => ({ ...prev, loading: "masters", error: "" }));
    try {
      const masters = await fetchLichessMastersExplorer(fen);
      setOnlineDbState((prev) => ({ ...prev, masters, loading: null }));
    } catch (err) {
      setOnlineDbState((prev) => ({
        ...prev,
        loading: null,
        error: errorMessage(err, "Masters DB lookup failed."),
      }));
    }
  };

  const handleFetchTablebase = async () => {
    const fen = tab === "fen" ? activeFen : parsedGame?.fens[pgnPly];
    if (!fen) return;
    setOnlineDbState((prev) => ({ ...prev, loading: "tablebase", error: "" }));
    try {
      const tablebase = await fetchSyzygyTablebase(fen);
      setOnlineDbState((prev) => ({ ...prev, tablebase, loading: null }));
    } catch (err) {
      setOnlineDbState((prev) => ({
        ...prev,
        loading: null,
        error: errorMessage(err, "Tablebase lookup failed."),
      }));
    }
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
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (isEditableTarget(e.target)) return;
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
          void copyFen();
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
        void copyFen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const topSide: ChessColor = flipped ? "w" : "b";
  const bottomSide: ChessColor = flipped ? "b" : "w";
  const playerName = (s: ChessColor) => {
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
              hint={retryQueue && retryShowHint ? 2 : 0}
              hintMove={
                retryQueue && retryShowHint && retryQueue[retryIdx]?.bestSan
                  ? makeBoard(retryQueue[retryIdx].fenBefore).move(
                      retryQueue[retryIdx].bestSan,
                      { sloppy: true },
                    )
                  : null
              }
              targets={targets}
              marks={retryQueue && !retryResolved ? [] : boardMarks}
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
            onClick={() => void copyFen()}
          >
            FEN
          </button>
          <button
            type="button"
            className="btn text-[12.5px]"
            title="Copy shareable link for this position"
            onClick={() => void copyShareLink()}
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
            onAnalyzeGame={() => void runPgnReview()}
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
            onStartDefault={startDefaultExplore}
            onGo={go}
            onJumpMistake={jumpMistake}
            onAnalyzeCurrentPos={() => {
              if (!parsedGame) return;
              const fen = parsedGame.fens[pgnPly];
              if (!fen) return;
              stopAllAnalysis();
              void runSingleAnalysis(fen, {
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
            onSaveAltLine={handleSaveAltLine}
            retryState={
              retryQueue && retryQueue[retryIdx]
                ? {
                    idx: retryIdx,
                    total: retryQueue.length,
                    solved: retrySolved,
                    badMoveSan: retryQueue[retryIdx].san,
                    feedback: retryFeedback,
                    resolved: retryResolved,
                  }
                : null
            }
            onStartRetryMistakes={handleStartRetryMistakes}
            onRetrySkip={handleRetrySkip}
            onRetryHint={() => setRetryShowHint(true)}
            onRetryExit={() => setRetryQueue(null)}
            onlineDbState={onlineDbState}
            onFetchMasters={() => void handleFetchMasters()}
            onFetchTablebase={() => void handleFetchTablebase()}
            currentFen={parsedGame?.fens[pgnPly] || ""}
          />
        ) : (
          <FenAnalyzePanel
            fenInput={fenInput}
            onFenInputChange={setFenInput}
            fenError={fenError}
            fenBase={fenBase}
            fenChess={fenChess}
            activeFen={activeFen}
            flipped={flipped}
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
            currentOpening={currentOpening}
            notebookMoves={notebookMoves}
            onlineDbState={onlineDbState}
            canSave={!!onSaveGame}
            onLoadAndAnalyze={() => {
              if (applyFenInput(fenInput)) {
                runFenAnalysis(fenInput.trim() || STARTING_FEN);
              }
            }}
            onLoadStart={startDefaultExplore}
            onResetLine={() => {
              setFenMoves([]);
              setFenPly(0);
              setSel(null);
            }}
            onAnalyzeNow={() => runFenAnalysis(activeFen)}
            onStop={stopAllAnalysis}
            onPlaySuggestedUci={playSuggestedUci}
            onPlaySuggestedSan={playSuggestedSan}
            onFetchMasters={() => void handleFetchMasters()}
            onFetchTablebase={() => void handleFetchTablebase()}
            onSaveLine={handleSaveExploredLine}
            onGo={go}
          />
        )}
      </aside>

      <PromotionDialog
        promo={promo}
        onChoose={(type) => {
          if (!promo) return;
          const { from, to } = promo;
          setPromo(null);
          tryBoardMove(from, to, type);
        }}
        onCancel={() => setPromo(null)}
      />
    </main>
  );
}
