import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AnalyzeInitialData,
  BlindfoldMode,
  BotInitialSetup,
  ChessColor,
  CommentsMap,
  GameItem,
  Mark,
  MarkColorIndex,
  MarksMap,
  PlayMode,
  PlaySession,
  PromoState,
  ReviewState,
  Settings,
  SidePreference,
} from "../../types";
import { useStockfish } from "../../hooks/useStockfish";
import { copyText, errorMessage, isEditableTarget } from "../../lib/browserUtils";
import {
  buildMoveRows,
  getBoardAt,
  getBranchChoices,
  getChessPositionKey,
  getPositionKey,
  isUnderLine,
  isValidFen,
  makeBoard,
  parseMoves,
  uid,
} from "../../lib/chess/chessUtils";
import { STARTING_FEN } from "../../lib/chess/fenUtils";
import { detectOpening } from "../../lib/chess/openingDetector";
import { classifyMove, formatEval } from "../../lib/engine/evaluation";
import type { RecordMoveAttemptInput } from "../../lib/storage/moveStats";
import {
  getMoveSoundKind,
  playChessSound,
  type ChessSoundKind,
} from "../../lib/sound";
import { moveLabelAt } from "../analyze/analyzeUtils";
import Board from "../chess/Board";
import { PlayerBar } from "../chess/CapturedPieces";
import PromotionDialog from "../chess/PromotionDialog";
import BackButton from "../ui/BackButton";
import FenBuilderView from "../views/FenBuilderView";
import type { GameFormState } from "./GameEditForm";
import PlayControls from "./PlayControls";

function computeSnap(
  form: GameFormState,
  comments: CommentsMap,
  tree: ReadonlyArray<readonly string[]>,
): string {
  return JSON.stringify([
    form.name,
    form.vari,
    form.kind,
    form.side,
    form.fen,
    form.pgn,
    form.notes,
    form.tags,
    form.white,
    form.black,
    form.whiteFlag,
    form.blackFlag,
    form.place,
    form.year,
    comments || {},
    tree.slice(1).map((l) => l.join(" ")),
  ]);
}

interface PlayViewProps {
  session: PlaySession;
  items: readonly GameItem[];
  settings: Settings;
  fenBuilderEnabled?: boolean;
  onSaveGame: (game: GameItem) => boolean;
  onUpdateMarks: (gameId: string, marks: MarksMap) => boolean;
  onUpdateComments?: (gameId: string, comments: CommentsMap) => boolean;
  onRecordReview?: (gameId: string, misses: number) => ReviewState | null;
  onRecordMoveAttempt?: (input: RecordMoveAttemptInput) => void;
  onExportPgn?: (target: string[]) => void;
  onAnalyze?: (data: AnalyzeInitialData) => void;
  onPlayFromPosition?: (setup: BotInitialSetup) => void;
  onToggleSound?: () => void;
  bookmarkedIds?: readonly string[];
  onToggleBookmark?: (id: string) => void;
  onBack: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onNotify?: (msg: string) => void;
}

export default function PlayView({
  session,
  items,
  settings,
  fenBuilderEnabled = true,
  onSaveGame,
  onUpdateMarks,
  onUpdateComments,
  onRecordReview,
  onRecordMoveAttempt,
  onExportPgn,
  onAnalyze,
  onPlayFromPosition,
  onToggleSound,
  bookmarkedIds = [],
  onToggleBookmark,
  onBack,
  onDirtyChange,
  onNotify,
}: PlayViewProps) {
  const { game: initialGame, mode: initialMode, drill } = session;
  const initBoard = makeBoard(initialGame.fen || "");
  const initParsed = parseMoves(initialGame.moves || "", initialGame.fen || "");
  const initMoves = initParsed.moves || [];
  const initYou: SidePreference =
    initialGame.side === "w" ||
    initialGame.side === "b" ||
    initialGame.side === "both"
      ? initialGame.side
      : initBoard.turn();
  const initTree: string[][] = [
    initMoves,
    ...(initialGame.branches || []).map((b) => b.split(" ").filter(Boolean)),
  ];
  const initialLine =
    initialMode === "practice" && drill ? drill[0] : initMoves;
  const initForm: GameFormState = {
    name: initialGame.name || "",
    vari: initialGame.vari || "",
    kind: initialGame.kind || "Opening",
    side: initYou,
    fen: initialGame.fen || "",
    pgn: initialGame.moves || "",
    notes: initialGame.notes || "",
    tags: (initialGame.tags || []).join(", "),
    white: initialGame.white || "",
    black: initialGame.black || "",
    whiteFlag: initialGame.whiteFlag || "",
    blackFlag: initialGame.blackFlag || "",
    place: initialGame.place || "",
    year: initialGame.year || "",
  };

  const [gameId, setGameId] = useState<string | null>(initialGame.id || null);
  const [marksMap, setMarksMap] = useState<MarksMap>(initialGame.marks || {});
  const [comments, setComments] = useState<CommentsMap>(
    initialGame.comments || {},
  );
  const [editingNotePly, setEditingNotePly] = useState<number | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [mode, setMode] = useState<PlayMode>(initialMode);
  const [side, setSide] = useState<SidePreference>(initYou);
  const [form, setForm] = useState<GameFormState>(initForm);
  const [tree, setTree] = useState<string[][]>(initTree);
  const [line, setLine] = useState<string[]>(initialLine);
  const [done, setDone] = useState(
    initialMode === "record" ? initMoves.length : 0,
  );
  const [view, setView] = useState(
    initialMode === "record" ? initMoves.length : 0,
  );
  const [flipped, setFlipped] = useState(initYou === "b");
  const [sel, setSel] = useState<string | null>(null);
  const [bad, setBad] = useState<string | null>(null);
  const [pen, setPen] = useState<string | null>(null);
  const [ink, setInk] = useState<MarkColorIndex>(0);
  const [drawing, setDrawing] = useState(false);
  const [scratch, setScratch] = useState<MarksMap>({});
  const [hint, setHint] = useState(0);
  const [misses, setMisses] = useState(0);
  const [msg, setMsg] = useState(() =>
    initialMode === "practice"
      ? initialLine.length
        ? "Tap a piece, then where it goes."
        : "No moves yet. Choose Edit to record some."
      : initialMode === "study"
        ? "Tap two squares for an arrow, or one square twice to highlight it."
        : "No changes",
  );
  const [promo, setPromo] = useState<PromoState | null>(null);
  const [baseSnap, setBaseSnap] = useState(() =>
    computeSnap(initForm, initialGame.comments || {}, initTree),
  );
  const [wasSaved, setWasSaved] = useState(false);
  const [leaveArmed, setLeaveArmed] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [fenEditorOpen, setFenEditorOpen] = useState(false);
  const [blindfold, setBlindfold] = useState<BlindfoldMode>("off");
  const [checkBusy, setCheckBusy] = useState(false);
  const engine = useStockfish();
  const { stop: stopEngine } = engine;

  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const movesRef = useRef<HTMLDivElement | null>(null);
  const dragFromRef = useRef<string | null>(null);

  const pool = drill || (tree.length > 1 ? tree : null);
  const dirty = !drill && computeSnap(form, comments, tree) !== baseSnap;

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(
    () => () => {
      stopEngine();
      if (autoTimerRef.current !== null) clearTimeout(autoTimerRef.current);
      if (leaveTimerRef.current !== null) clearTimeout(leaveTimerRef.current);
    },
    [stopEngine],
  );

  const currentChess = useMemo(
    () => getBoardAt(form.fen, line, view),
    [form.fen, line, view],
  );
  const doneChess = useMemo(
    () => getBoardAt(form.fen, line, done),
    [form.fen, line, done],
  );
  const myTurn =
    done < line.length && (side === "both" || side === doneChess.turn());
  const posKey = getPositionKey(form.fen, line, view);
  const movePosKeys = useMemo(() => {
    const board = makeBoard(form.fen || "");
    const keys: string[] = [];
    for (let i = 0; i < line.length; i++) {
      if (!board.move(line[i])) break;
      keys.push(getChessPositionKey(board));
    }
    return keys;
  }, [form.fen, line]);

  useEffect(() => {
    if (
      editingNotePly !== null &&
      (mode === "record" || view !== editingNotePly)
    ) {
      setEditingNotePly(null);
      setNoteDraft("");
    }
  }, [editingNotePly, mode, view]);

  const currentMoveComment =
    mode !== "record" && view > 0 ? String(comments[posKey] || "") : "";
  const currentMoveLabel =
    mode !== "record" && view > 0
      ? moveLabelAt(form.fen || STARTING_FEN, line, view)
      : "";
  const canEditMoveNotes = mode !== "record" && !drill;

  const studyNextArrow = useMemo<Mark | null>(() => {
    if (mode !== "study" || view >= line.length) return null;
    const mv = getBoardAt(form.fen, line, view).move(line[view]);
    if (!mv || !mv.from || !mv.to || mv.from === mv.to) return null;
    return [mv.from, mv.to, 2];
  }, [mode, form.fen, line, view]);

  const marksHere = useMemo<Mark[]>(() => {
    if (mode === "record") return [];
    return (mode === "practice" ? scratch : marksMap)[posKey] || [];
  }, [mode, scratch, marksMap, posKey]);

  const boardMarksHere = useMemo<Mark[]>(() => {
    if (!studyNextArrow) return marksHere;
    const [a, b] = studyNextArrow;
    if (marksHere.some((m) => m[0] === a && m[1] === b)) return marksHere;
    return [...marksHere, studyNextArrow];
  }, [marksHere, studyNextArrow]);

  const canMove =
    mode === "record" || (mode === "practice" && view === done && myTurn);
  const targets =
    settings.dots && sel && canMove
      ? currentChess.moves({ square: sel, verbose: true }).map((m) => m.to)
      : [];

  const hintMove = useMemo(
    () =>
      mode === "practice" && view === done && done < line.length
        ? getBoardAt(form.fen, line, done).move(line[done])
        : null,
    [mode, view, done, form.fen, line],
  );

  const playSoundIfEnabled = useCallback(
    (kind: ChessSoundKind) => {
      if (+settings.sound) playChessSound(kind);
    },
    [settings.sound],
  );

  const reportLineComplete = useCallback(
    (chosenLine: readonly string[], curMisses: number) => {
      const hit = drill
        ? items.find(
            (x) =>
              x.name === form.name &&
              [x.moves, ...(x.branches || [])].includes(chosenLine.join(" ")),
          )
        : null;
      const reviewTargetId = drill ? hit?.id : gameId;
      let reviewSuffix = "";
      if (+settings.reviewEnabled && reviewTargetId && onRecordReview) {
        const rev = onRecordReview(reviewTargetId, curMisses);
        if (rev?.interval) {
          reviewSuffix = ` Next review in ${rev.interval} day${rev.interval === 1 ? "" : "s"}.`;
        }
      }
      playSoundIfEnabled("complete");
      setMsg(
        `Line complete${drill ? ` (${hit ? hit.vari : ""})` : ""}. Wrong moves: ${curMisses}.${reviewSuffix}`,
      );
    },
    [
      drill,
      items,
      form.name,
      gameId,
      settings.reviewEnabled,
      onRecordReview,
      playSoundIfEnabled,
    ],
  );

  const copyCurrentFen = useCallback(async () => {
    const ok = await copyText(currentChess.fen());
    onNotify?.(ok ? "Current FEN copied." : "Could not copy FEN.");
  }, [currentChess, onNotify]);

  const scheduleAuto = useCallback(
    (
      nextDone: number,
      nextLine: string[],
      nextMode: PlayMode,
      nextSide: SidePreference,
      nextFen: string,
      nextMisses: number,
    ) => {
      if (autoTimerRef.current !== null) clearTimeout(autoTimerRef.current);
      if (nextMode !== "practice") return;

      let chosenLine = nextLine;
      const curDoneBoard = getBoardAt(nextFen, chosenLine, nextDone);
      if (pool && nextSide !== "both" && curDoneBoard.turn() !== nextSide) {
        const head = chosenLine.slice(0, nextDone).join();
        const cands = pool.filter(
          (l) => l.length > nextDone && l.slice(0, nextDone).join() === head,
        );
        if (cands.length) {
          chosenLine = cands[Math.floor(Math.random() * cands.length)];
          setLine(chosenLine);
        }
      }

      if (nextDone >= chosenLine.length) return;
      const boardAtDone = getBoardAt(nextFen, chosenLine, nextDone);
      if (nextSide === "both" || nextSide === boardAtDone.turn()) return;

      autoTimerRef.current = setTimeout(() => {
        const nd = nextDone + 1;
        setDone(nd);
        setView(nd);
        const played = chosenLine[nextDone];
        const boardAfter = getBoardAt(nextFen, chosenLine, nd);
        const lastVerbose = boardAfter.history({ verbose: true }).pop();
        if (nd === chosenLine.length) {
          playSoundIfEnabled(getMoveSoundKind(lastVerbose, boardAfter));
          reportLineComplete(chosenLine, nextMisses);
        } else {
          playSoundIfEnabled(getMoveSoundKind(lastVerbose, boardAfter));
          setMsg(`Opponent played ${played}.`);
        }
        scheduleAuto(nd, chosenLine, nextMode, nextSide, nextFen, nextMisses);
      }, +settings.speed);
    },
    [pool, settings.speed, playSoundIfEnabled, reportLineComplete],
  );

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, []);

  useEffect(() => {
    if (mode === "practice" && done === 0) {
      scheduleAuto(0, line, mode, side, form.fen, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const M = movesRef.current;
    if (!M) return;
    const on = M.querySelector<HTMLElement>(".mv-on");
    M.scrollTop = on ? on.offsetTop - M.clientHeight / 2 : 0;
  }, [view, line]);

  const go = useCallback(
    (n: number) => {
      const cap = mode === "practice" ? done : line.length;
      setView(Math.max(0, Math.min(n, cap)));
      setSel(null);
      setBad(null);
      setPen(null);
    },
    [mode, done, line.length],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (isEditableTarget(e.target)) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(view - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        go(view + 1);
      } else if (e.key === "ArrowUp" || e.key === "Home") {
        e.preventDefault();
        go(0);
      } else if (e.key === "ArrowDown" || e.key === "End") {
        e.preventDefault();
        go(mode === "practice" ? done : line.length);
      } else if (e.key === "f") {
        setFlipped((v) => !v);
      } else if (e.key === "h" && mode === "practice" && !!settings.hints) {
        setHint((h) => Math.min(h + 1, 2));
      } else if (e.key === "r" && mode === "practice") {
        resetMode("practice", side, tree, line);
      } else if (
        e.key === "n" &&
        mode === "practice" &&
        pool &&
        pool.length > 1
      ) {
        const nextLine =
          pool[(pool.indexOf(line) + 1) % pool.length] || pool[0];
        resetMode("practice", side, tree, nextLine);
      } else if (e.key === "c") {
        void copyCurrentFen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function resetMode(
    nextMode: PlayMode,
    nextSide: SidePreference = side,
    nextTree: string[][] = tree,
    nextLine: string[] | null = null,
  ) {
    if (autoTimerRef.current !== null) clearTimeout(autoTimerRef.current);
    setSel(null);
    setBad(null);
    setPen(null);
    setPromo(null);
    setDrawing(false);
    setScratch({});
    setHint(0);
    setMisses(0);

    const activeLine =
      nextMode === "practice"
        ? (drill || nextTree)[0]
        : nextLine || line || nextTree[0];

    setMode(nextMode);
    setSide(nextSide);
    setLine(activeLine);
    const startPos =
      nextMode === "record"
        ? mode === "study" || (mode === "practice" && view > 0)
          ? Math.min(view, activeLine.length)
          : activeLine.length
        : 0;
    setDone(startPos);
    setView(startPos);
    if (nextMode === "practice") {
      setFlipped(nextSide === "b");
    }

    if (nextMode === "practice") {
      setMsg(
        activeLine.length
          ? "Tap a piece, then where it goes."
          : "No moves yet. Choose Edit to record some.",
      );
      scheduleAuto(0, activeLine, nextMode, nextSide, form.fen, 0);
    } else if (nextMode === "study") {
      setMsg(
        "Tap two squares for an arrow, or one square twice to highlight it.",
      );
    } else {
      const boardAtStart = getBoardAt(form.fen, activeLine, startPos);
      const isTerminal =
        boardAtStart.in_checkmate() ||
        boardAtStart.in_stalemate() ||
        boardAtStart.in_draw();
      const s = computeSnap(form, comments, nextTree);
      setMsg(
        isTerminal
          ? "Game over at this move — press ◀ to step back and branch a variation."
          : s !== baseSnap
            ? "Changes not saved"
            : wasSaved
              ? "Changes saved"
              : "Tap or drag a piece to record moves or branch a variation.",
      );
    }
  }

  function setMarks(list: Mark[]) {
    if (mode === "practice") {
      setScratch((prev) => ({ ...prev, [posKey]: list }));
      return;
    }
    const nextMarks: MarksMap = { ...marksMap };
    if (list.length) nextMarks[posKey] = list;
    else delete nextMarks[posKey];
    setMarksMap(nextMarks);
    if (gameId && !onUpdateMarks(gameId, nextMarks)) {
      setMsg("This browser couldn’t save the mark.");
    }
  }

  function addMark(a: string, b: string, colorOverride?: MarkColorIndex) {
    const color = colorOverride ?? ink;
    const rest = marksHere.filter((m) => m[0] !== a || m[1] !== b);
    const old = marksHere.find((m) => m[0] === a && m[1] === b);
    setMarks(old && old[2] === color ? rest : rest.concat([[a, b, color]]));
  }

  async function handleCheckMove() {
    if (checkBusy) return;
    setCheckBusy(true);
    const myRun = engine.nextRunId();
    try {
      const worker = engine.getEngine();
      if (view > 0) {
        const prevBoard = getBoardAt(form.fen, line, view - 1);
        const curBoard = getBoardAt(form.fen, line, view);
        const prevMove = curBoard.history({ verbose: true }).pop();
        if (!prevMove) return;
        const prevRes = await worker.analyze(prevBoard.fen(), {
          depth: 12,
          multiPv: 1,
        });
        if (!engine.isCurrentRun(myRun) || prevRes?.cancelled) return;
        const curRes = await worker.analyze(curBoard.fen(), {
          depth: 12,
          multiPv: 1,
        });
        if (!engine.isCurrentRun(myRun) || curRes?.cancelled) return;
        const bestLine = prevRes.lines?.[0];
        const playedUci = `${prevMove.from}${prevMove.to}${prevMove.promotion || ""}`;
        const cls = classifyMove(
          prevRes.score,
          curRes.score,
          prevMove.color,
          playedUci,
          bestLine?.bestMoveUci,
        );
        const bestNote =
          bestLine?.bestMoveSan && bestLine.bestMoveSan !== prevMove.san
            ? ` Best was ${bestLine.bestMoveSan}.`
            : "";
        setMsg(
          `Stockfish (d12): ${prevMove.san} is ${cls.kind} (${formatEval(
            curRes.score,
          )}).${bestNote}`,
        );
      } else {
        const res = await worker.analyze(currentChess.fen(), {
          depth: 12,
          multiPv: 1,
        });
        if (!engine.isCurrentRun(myRun) || res?.cancelled) return;
        const best = res.lines?.[0]?.bestMoveSan || "—";
        setMsg(`Stockfish (d12): eval ${formatEval(res.score)} · best ${best}.`);
      }
    } catch (err) {
      if (engine.isCurrentRun(myRun)) {
        setMsg(errorMessage(err, "Stockfish check failed."));
      }
    } finally {
      if (engine.isCurrentRun(myRun)) setCheckBusy(false);
    }
  }

  function tapMark(sq: string) {
    if (pen === null) {
      setPen(sq);
      return;
    }
    const from = pen;
    setPen(null);
    addMark(from, sq);
  }

  function saveMoveComment(key: string, text: string) {
    if (!key) return;
    const trimmed = String(text || "").trim();
    const nextComments: CommentsMap = { ...comments };
    if (trimmed) nextComments[key] = trimmed;
    else delete nextComments[key];
    const wasClean = computeSnap(form, comments, tree) === baseSnap;
    setComments(nextComments);
    if (gameId && onUpdateComments) {
      if (!onUpdateComments(gameId, nextComments)) {
        setMsg("This browser couldn’t save the note.");
        return;
      }
      if (wasClean) {
        setBaseSnap(computeSnap(form, nextComments, tree));
      }
    }
  }

  function handleOpenMoveNote(ply: number) {
    if (!canEditMoveNotes || ply <= 0) return;
    const cap = mode === "practice" ? done : line.length;
    const clamped = Math.max(1, Math.min(ply, cap));
    const key = movePosKeys[clamped - 1];
    if (!key) return;
    setView(clamped);
    setSel(null);
    setBad(null);
    setPen(null);
    setEditingNotePly(clamped);
    setNoteDraft(comments[key] || "");
  }

  function handleSaveMoveNote() {
    if (editingNotePly === null) return;
    const key = movePosKeys[editingNotePly - 1];
    saveMoveComment(key, noteDraft);
    setEditingNotePly(null);
    setNoteDraft("");
  }

  function handleDeleteMoveNote() {
    if (editingNotePly === null) return;
    const key = movePosKeys[editingNotePly - 1];
    saveMoveComment(key, "");
    setEditingNotePly(null);
    setNoteDraft("");
  }

  function handleCancelMoveNote() {
    setEditingNotePly(null);
    setNoteDraft("");
  }

  function finishLineCheck(
    nd: number,
    chosenLine: readonly string[],
    curMisses: number,
  ) {
    if (nd === chosenLine.length) {
      reportLineComplete(chosenLine, curMisses);
      return true;
    }
    return false;
  }

  function tryMove(from: string | null, to: string, promoPiece?: string) {
    setSel(null);
    setBad(null);
    if (
      !from ||
      from === to ||
      mode === "study" ||
      (mode === "practice" && (view !== done || !myTurn))
    ) {
      if (mode === "practice" && view !== done) {
        setMsg("Press ⏭ to return to the current move.");
      }
      return;
    }

    let activeLine = line;
    if (mode === "practice" && pool) {
      const t = getBoardAt(form.fen, activeLine, done).move({
        from,
        to,
        promotion: "q",
      });
      if (t) {
        const head = activeLine.slice(0, done).join();
        const cands = pool.filter(
          (l) =>
            l.length > done &&
            l.slice(0, done).join() === head &&
            l[done] === t.san,
        );
        if (cands.length) {
          activeLine = cands[Math.floor(Math.random() * cands.length)];
          setLine(activeLine);
        }
      }
    }

    if (
      mode === "record" &&
      !promoPiece &&
      currentChess
        .moves({ square: from, verbose: true })
        .some((x) => x.to === to && x.promotion)
    ) {
      setPromo({ from, to, color: currentChess.turn() });
      return;
    }

    const c = getBoardAt(form.fen, activeLine, view);
    const want =
      mode === "practice"
        ? getBoardAt(form.fen, activeLine, done).move(activeLine[done])
        : null;
    const mv = c.move({
      from,
      to,
      promotion: promoPiece || want?.promotion || "q",
    });
    if (!mv) {
      setMsg("That piece can’t move there.");
      return;
    }

    if (mode === "record") {
      playSoundIfEnabled(getMoveSoundKind(mv, c));
      const nextSeq = activeLine.slice(0, view).concat(mv.san);
      const nextTree = tree.slice();
      let found = nextTree.find(
        (l) => l.slice(0, nextSeq.length).join() === nextSeq.join(),
      );
      let createdBranch = false;
      if (!found) {
        found = nextSeq;
        const idx = nextTree.findIndex(
          (l) => l === activeLine || l.join() === activeLine.join(),
        );
        if (view === activeLine.length && idx !== -1) {
          nextTree[idx] = nextSeq;
        } else {
          nextTree.push(nextSeq);
          createdBranch = true;
        }
      }
      const nextForm = { ...form, pgn: nextTree[0].join(" ") };
      setTree(nextTree);
      setLine(found);
      setDone(nextSeq.length);
      setView(nextSeq.length);
      setForm(nextForm);
      const changed = computeSnap(nextForm, comments, nextTree) !== baseSnap;
      setMsg(
        createdBranch
          ? `Added variation move ${mv.san} (not saved)`
          : changed
            ? "Changes not saved"
            : wasSaved
              ? "Changes saved"
              : "No changes",
      );
      return;
    }

    const fenBeforeMove = getBoardAt(form.fen, activeLine, done).fen();
    if (want && gameId && onRecordMoveAttempt) {
      onRecordMoveAttempt({
        fenKey: getChessPositionKey(getBoardAt(form.fen, activeLine, done)),
        expectedSan: want.san,
        correct: mv.san === want.san,
        gameId,
        gameName: form.name.trim(),
        vari: form.vari.trim(),
        fen: fenBeforeMove,
        side: want.color,
      });
    }

    if (!want || mv.san !== want.san) {
      const nm = misses + 1;
      playSoundIfEnabled("wrong");
      setMisses(nm);
      setBad(to);
      setMsg(
        `${mv.san} isn’t the move in this line. ${
          settings.wrong === "show" && want
            ? `Play ${want.san}.`
            : "Try again."
        }`,
      );
      if (settings.wrong === "show") setHint(2);
      return;
    }

    const nd = done + 1;
    setDone(nd);
    setView(nd);
    setHint(0);
    playSoundIfEnabled(getMoveSoundKind(mv, c));
    if (!finishLineCheck(nd, activeLine, misses)) {
      setMsg(`Correct: ${mv.san}`);
      scheduleAuto(nd, activeLine, mode, side, form.fen, misses);
    }
  }

  function handleSquareClick(
    sq: string,
    pieceOnSq: { type: string; color: ChessColor } | null,
  ) {
    if (mode === "study" || (mode === "practice" && drawing)) {
      tapMark(sq);
      return;
    }
    if (pieceOnSq && pieceOnSq.color === currentChess.turn()) {
      setSel((prev) => (prev === sq ? null : sq));
      setBad(null);
      return;
    }
    if (sel) {
      tryMove(sel, sq);
    }
  }

  function deleteFromHere() {
    const n = view;
    const parent = line.slice(0, n - 1);
    let nextTree = tree
      .map((l, i) => (isUnderLine(l, line, n) ? (i ? null : parent) : l))
      .filter((l): l is string[] => l !== null);
    nextTree = nextTree.filter(
      (l, i) =>
        !i ||
        !nextTree.some(
          (o, j) =>
            j !== i &&
            (o.length > l.length || j < i) &&
            o.slice(0, l.length).join() === l.join(),
        ),
    );
    let nextLine = nextTree.find(
      (l) => l.slice(0, n - 1).join() === parent.join(),
    );
    if (!nextLine) {
      nextLine = parent;
      nextTree.push(parent);
    }
    const nextForm = { ...form, pgn: nextTree[0].join(" ") };
    setTree(nextTree);
    setLine(nextLine);
    setDone(n - 1);
    setView(n - 1);
    setForm(nextForm);
    setMsg(
      computeSnap(nextForm, comments, nextTree) !== baseSnap
        ? "Changes not saved"
        : wasSaved
          ? "Changes saved"
          : "No changes",
    );
  }

  function makeMainLine() {
    const idx = tree.indexOf(line);
    if (idx <= 0) return;
    const nextTree = [line, ...tree.filter((_, i) => i !== idx)];
    const nextForm = { ...form, pgn: nextTree[0].join(" ") };
    setTree(nextTree);
    setForm(nextForm);
    setMsg(
      computeSnap(nextForm, comments, nextTree) !== baseSnap
        ? "Changes not saved"
        : wasSaved
          ? "Changes saved"
          : "No changes",
    );
  }

  function updateForm(patch: Partial<GameFormState>) {
    const nextForm = { ...form, ...patch };
    setForm(nextForm);
    setMsg(
      computeSnap(nextForm, comments, tree) !== baseSnap
        ? "Changes not saved"
        : wasSaved
          ? "Changes saved"
          : "No changes",
    );
  }

  function applyPgnOrFen(nextPgn: string, nextFen: string) {
    const f = nextFen.trim();
    if (!isValidFen(f)) {
      setMsg("That FEN isn’t valid.");
      return;
    }
    const r = parseMoves(nextPgn, f);
    if (r.error !== undefined) {
      setMsg(`Can’t play “${r.error}”.`);
      return;
    }
    const nextTree = [
      r.moves,
      ...tree.slice(1).filter((l) => parseMoves(l.join(" "), f).error === undefined),
    ];
    let nextSide = form.side;
    if (!initialGame.side && !form.side) {
      nextSide = makeBoard(f).turn();
      setSide(nextSide);
      setFlipped(nextSide === "b");
    }
    const nextForm = { ...form, fen: f, pgn: nextPgn, side: nextSide };
    setForm(nextForm);
    setTree(nextTree);
    setLine(r.moves);
    setDone(r.moves.length);
    setView(r.moves.length);
  }

  function handleSave(asNew: boolean) {
    const fen = form.fen.trim();
    const name = form.name.trim();
    if (!name) {
      setMsg("Add a game name first.");
      return;
    }
    if (!isValidFen(fen)) {
      setMsg("The start position isn’t a valid FEN. Check it and save again.");
      return;
    }
    const r = parseMoves(form.pgn, fen);
    if (r.error !== undefined) {
      setMsg(`Can’t play “${r.error}”. Fix that move and save again.`);
      return;
    }
    const parsedTags = [
      ...new Set(
        form.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      ),
    ].slice(0, 12);
    const g: GameItem = {
      id: asNew || !gameId ? uid() : gameId,
      name,
      vari: form.vari.trim() || "Main line",
      kind: form.kind,
      side: form.side,
      fen,
      moves: r.moves.join(" "),
      notes: form.notes,
      ...(parsedTags.length ? { tags: parsedTags } : {}),
      marks: marksMap,
      comments,
      white: form.white.trim(),
      black: form.black.trim(),
      whiteFlag: form.whiteFlag || "",
      blackFlag: form.blackFlag || "",
      place: form.place.trim(),
      year: form.year.trim(),
      ...(asNew || !initialGame.review ? {} : { review: initialGame.review }),
      branches: tree
        .slice(1)
        .filter((l) => l.length && !parseMoves(l.join(" "), fen).error)
        .map((l) => l.join(" ")),
    };
    const ok = onSaveGame(g);
    setGameId(g.id);
    const savedMain = g.moves ? g.moves.split(" ") : [];
    const savedBranches = (g.branches || []).map((b) =>
      b.split(" ").filter(Boolean),
    );
    const savedTree = [savedMain, ...savedBranches];
    const lineKey = line.join();
    const matchedLine =
      savedTree.find((l) => l.join() === lineKey) || savedMain;
    const savedForm = {
      ...form,
      name: g.name,
      vari: g.vari,
      pgn: g.moves,
      fen: g.fen,
    };
    setForm(savedForm);
    setTree(savedTree);
    setLine(matchedLine);
    if (ok) {
      setBaseSnap(computeSnap(savedForm, comments, savedTree));
      setWasSaved(true);
      setMsg("Changes saved");
    } else {
      setMsg("This browser couldn’t save it.");
    }
  }

  function handleBackClick() {
    if (dirty && !leaveArmed) {
      setLeaveArmed(true);
      leaveTimerRef.current = setTimeout(() => setLeaveArmed(false), 4000);
      return;
    }
    if (leaveTimerRef.current !== null) clearTimeout(leaveTimerRef.current);
    if (autoTimerRef.current !== null) clearTimeout(autoTimerRef.current);
    engine.stop();
    onBack();
  }

  const branchChoices =
    mode === "practice" ? [] : getBranchChoices(tree, line, view);
  const shownMoves = mode === "practice" ? line.slice(0, done) : line;
  const moveRows = buildMoveRows(shownMoves, form.fen);
  const step = mode === "practice" ? done : view;
  const title = form.name
    ? `${form.name}${form.vari ? `: ${form.vari}` : ""}`
    : "New game";

  if (fenEditorOpen && fenBuilderEnabled) {
    return (
      <FenBuilderView
        initialFen={form.fen}
        onNotify={onNotify}
        onClose={() => setFenEditorOpen(false)}
        onUseFen={(nextFen, turn) => {
          setFenEditorOpen(false);
          setSide(turn);
          setFlipped(turn === "b");
          const f = nextFen.trim();
          const r = parseMoves(form.pgn, f);
          const nextMoves = r.error !== undefined ? [] : r.moves;
          const nextTree = [
            nextMoves,
            ...tree.slice(1).filter((l) => parseMoves(l.join(" "), f).error === undefined),
          ];
          const nextForm: GameFormState = {
            ...form,
            fen: f,
            pgn: r.error !== undefined ? "" : form.pgn,
            side: turn,
          };
          setForm(nextForm);
          setTree(nextTree);
          setLine(nextMoves);
          setDone(nextMoves.length);
          setView(nextMoves.length);
          if (r.error !== undefined) {
            setMsg(
              "Start position updated. Previous moves didn’t fit this FEN and were cleared.",
            );
          } else {
            setMsg(
              computeSnap(nextForm, comments, nextTree) !== baseSnap
                ? "Changes not saved"
                : wasSaved
                  ? "Changes saved"
                  : "No changes",
            );
          }
        }}
      />
    );
  }

  const topSide: ChessColor = flipped ? "w" : "b";
  const bottomSide: ChessColor = flipped ? "b" : "w";
  const playerName = (s: ChessColor) => {
    if (form.kind !== "Games") return s === "w" ? "White" : "Black";
    const raw = s === "w" ? form.white.trim() : form.black.trim();
    return raw || (s === "w" ? "White" : "Black");
  };
  const playerFlag = (s: ChessColor) =>
    form.kind === "Games" ? (s === "w" ? form.whiteFlag : form.blackFlag) : "";
  const eventMeta =
    form.kind === "Games"
      ? [form.place.trim(), form.year.trim()].filter(Boolean).join(" ")
      : "";

  return (
    <main className="play-root flex flex-wrap items-start justify-center gap-8 px-4 py-8">
      <div className="play-board-col min-w-0 max-w-full">
        <BackButton
          className="btn mb-4 inline-flex items-center gap-1.5 whitespace-nowrap max-[899px]:mb-2 max-[899px]:min-h-[34px] max-[899px]:px-2.5 max-[899px]:py-1 max-[899px]:text-[13px]"
          label={leaveArmed ? "Unsaved changes. Press again to leave" : "Back"}
          onClick={handleBackClick}
        />

        <PlayerBar
          chess={currentChess}
          side={topSide}
          name={playerName(topSide)}
          flag={playerFlag(topSide)}
          className="mb-2 max-[899px]:mb-1"
        />

        <div
          className={
            blindfold === "fade"
              ? "board-fade"
              : blindfold === "hidden"
                ? "board-hidden"
                : ""
          }
        >
          <Board
            chess={currentChess}
            flipped={flipped}
            mode={mode}
            view={view}
            sel={sel}
            pen={pen}
            bad={bad}
            hint={hint}
            hintMove={hintMove}
            targets={targets}
            marks={boardMarksHere}
            drawing={drawing}
            settings={settings}
            onSquareClick={handleSquareClick}
            onRightMark={(a, b, colorOverride) => {
              setPen(null);
              addMark(a, b, colorOverride);
            }}
            onDragStartSq={(sq) => {
              dragFromRef.current = sq;
              setSel(sq);
            }}
            onDropSq={(sq) => {
              const from = dragFromRef.current || sel;
              dragFromRef.current = null;
              tryMove(from, sq);
            }}
            isPlayView
          />
        </div>

        <PlayerBar
          chess={currentChess}
          side={bottomSide}
          name={playerName(bottomSide)}
          flag={playerFlag(bottomSide)}
          className="mt-2 max-[899px]:mt-1"
        />

        {eventMeta && (
          <div className="ml-[28px] mt-1.5 text-[0.85em] opacity-65 max-[899px]:ml-[21px]">
            {eventMeta}
          </div>
        )}
      </div>

      <PlayControls
        title={title}
        drill={drill}
        mode={mode}
        side={side}
        line={line}
        tree={tree}
        step={step}
        view={view}
        msg={msg}
        ink={ink}
        drawing={drawing}
        settings={settings}
        onToggleSound={onToggleSound}
        isBookmarked={!!gameId && bookmarkedIds.includes(gameId)}
        onToggleBookmark={onToggleBookmark}
        opening={!form.fen ? detectOpening(line.slice(0, view)) : null}
        blindfold={blindfold}
        onBlindfoldChange={setBlindfold}
        onPlayFromPosition={onPlayFromPosition}
        gameId={gameId}
        form={form}
        currentChess={currentChess}
        branchChoices={branchChoices}
        moveRows={moveRows}
        movesRef={movesRef}
        movePosKeys={movePosKeys}
        comments={comments}
        currentMoveComment={currentMoveComment}
        currentMoveLabel={currentMoveLabel}
        isEditingMoveNote={editingNotePly !== null && editingNotePly === view}
        moveNoteDraft={noteDraft}
        onMoveNoteDraftChange={setNoteDraft}
        onEditMoveNote={canEditMoveNotes ? handleOpenMoveNote : null}
        onSaveMoveNote={handleSaveMoveNote}
        onDeleteMoveNote={handleDeleteMoveNote}
        onCancelMoveNote={handleCancelMoveNote}
        notesOpen={notesOpen}
        onToggleNotes={() => setNotesOpen((v) => !v)}
        onResetMode={resetMode}
        onGo={go}
        onSetHint={() => setHint((h) => Math.min(h + 1, 2))}
        onFlip={() => setFlipped((v) => !v)}
        onCopyFen={() => void copyCurrentFen()}
        onExportPgn={onExportPgn}
        onAnalyze={onAnalyze}
        onCheckMove={() => void handleCheckMove()}
        checkBusy={checkBusy}
        onChooseBranch={(nextL) => {
          setLine(nextL);
          setView(view + 1);
          setSel(null);
          setBad(null);
          setPen(null);
        }}
        onMakeMainLine={makeMainLine}
        onDeleteFromHere={deleteFromHere}
        onSetInk={setInk}
        onToggleDrawing={() => {
          setDrawing((v) => !v);
          setPen(null);
          setSel(null);
        }}
        onClearMarks={() => {
          setPen(null);
          setMarks([]);
        }}
        onUpdateForm={updateForm}
        onChangeSide={(s) => {
          setSide(s);
          setFlipped(s === "b");
          updateForm({ side: s });
        }}
        onApplyPgnOrFen={applyPgnOrFen}
        onOpenFenBuilder={
          fenBuilderEnabled ? () => setFenEditorOpen(true) : undefined
        }
        onSave={handleSave}
      />

      <PromotionDialog
        promo={promo}
        onChoose={(type) => {
          if (!promo) return;
          const { from, to } = promo;
          setPromo(null);
          tryMove(from, to, type);
        }}
        onCancel={() => setPromo(null)}
      />
    </main>
  );
}
