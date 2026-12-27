import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildMoveRows,
  getBoardAt,
  getBranchChoices,
  getPositionKey,
  isUnderLine,
  isValidFen,
  makeBoard,
  parseMoves,
  uid,
} from "../lib/chessUtils.js";
import { MARK_COLOR_LABELS, MARK_COLORS } from "../lib/constants.js";
import { gameToPgn } from "../lib/pgnExport.js";
import { getMoveSoundKind, playChessSound } from "../lib/sound.js";
import BackButton from "./BackButton.jsx";
import Board from "./Board.jsx";
import { PlayerBar } from "./CapturedPieces.jsx";
import DangerButton from "./DangerButton.jsx";
import FenBuilderView from "./FenBuilderView.jsx";
import GameEditForm from "./GameEditForm.jsx";
import MoveList from "./MoveList.jsx";
import PromotionDialog from "./PromotionDialog.jsx";

const TABS = [
  ["practice", "Practise"],
  ["study", "Study"],
  ["record", "Edit"],
];

function computeSnap(form, comments, tree) {
  return JSON.stringify([
    form.name,
    form.vari,
    form.kind,
    form.side,
    form.fen,
    form.pgn,
    form.notes,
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

export default function PlayView({
  session,
  items,
  settings,
  onSaveGame,
  onUpdateMarks,
  onRecordReview,
  onExportPgn,
  onAnalyze,
  onBack,
  onDirtyChange,
  onNotify,
}) {
  const { game: initialGame, mode: initialMode, drill } = session;
  const initBoard = makeBoard(initialGame.fen || "");
  const initParsed = parseMoves(initialGame.moves || "", initialGame.fen || "");
  const initMoves = initParsed.moves || [];
  const initYou = initialGame.side || initBoard.turn();
  const initTree = [
    initMoves,
    ...(initialGame.branches || []).map((b) => b.split(" ").filter(Boolean)),
  ];
  const initForm = {
    name: initialGame.name || "",
    vari: initialGame.vari || "",
    kind: initialGame.kind || "Opening",
    side: initYou,
    fen: initialGame.fen || "",
    pgn: initialGame.moves || "",
    notes: initialGame.notes || "",
    white: initialGame.white || "",
    black: initialGame.black || "",
    whiteFlag: initialGame.whiteFlag || "",
    blackFlag: initialGame.blackFlag || "",
    place: initialGame.place || "",
    year: initialGame.year || "",
  };

  const [gameId, setGameId] = useState(initialGame.id || null);
  const [marksMap, setMarksMap] = useState(initialGame.marks || {});
  const [comments] = useState(initialGame.comments || {});
  const [mode, setMode] = useState(initialMode);
  const [side, setSide] = useState(initYou);
  const [form, setForm] = useState(initForm);
  const [tree, setTree] = useState(initTree);
  const [line, setLine] = useState(
    initialMode === "practice" && drill ? drill[0] : initMoves,
  );
  const [done, setDone] = useState(
    initialMode === "record" ? initMoves.length : 0,
  );
  const [view, setView] = useState(
    initialMode === "record" ? initMoves.length : 0,
  );
  const [flipped, setFlipped] = useState(initYou === "b");
  const [sel, setSel] = useState(null);
  const [bad, setBad] = useState(null);
  const [pen, setPen] = useState(null);
  const [ink, setInk] = useState(0);
  const [drawing, setDrawing] = useState(false);
  const [scratch, setScratch] = useState({});
  const [hint, setHint] = useState(0);
  const [misses, setMisses] = useState(0);
  const [msg, setMsg] = useState(() =>
    initialMode === "practice"
      ? (initialMode === "practice" && drill ? drill[0] : initMoves).length
        ? "Tap a piece, then where it goes."
        : "No moves yet. Choose Edit to record some."
      : initialMode === "study"
        ? "Tap two squares for an arrow, or one square twice to highlight it."
        : "No changes",
  );
  const [promo, setPromo] = useState(null);
  const [baseSnap, setBaseSnap] = useState(() =>
    computeSnap(initForm, initialGame.comments, initTree),
  );
  const [wasSaved, setWasSaved] = useState(false);
  const [leaveArmed, setLeaveArmed] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [fenEditorOpen, setFenEditorOpen] = useState(false);

  const autoTimerRef = useRef(null);
  const leaveTimerRef = useRef(null);
  const movesRef = useRef(null);
  const dragFromRef = useRef(null);

  const pool = drill || (tree.length > 1 ? tree : null);
  const dirty = !drill && computeSnap(form, comments, tree) !== baseSnap;

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(
    () => () => {
      clearTimeout(autoTimerRef.current);
      clearTimeout(leaveTimerRef.current);
    },
    [],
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
  const marksHere =
    mode === "record"
      ? []
      : (mode === "practice" ? scratch : marksMap)[posKey] || [];

  const canMove =
    mode === "record" || (mode === "practice" && view === done && myTurn);
  const targets =
    settings.dots && sel && canMove
      ? currentChess.moves({ square: sel, verbose: true }).map((m) => m.to)
      : [];

  const hintMove =
    mode === "practice" && view === done && done < line.length
      ? doneChess.move(line[done])
      : null;

  const playSoundIfEnabled = useCallback(
    (kind) => {
      if (+settings.sound) playChessSound(kind);
    },
    [settings.sound],
  );

  const reportLineComplete = useCallback(
    (chosenLine, curMisses) => {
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
    const fen = currentChess.fen();
    try {
      await navigator.clipboard.writeText(fen);
      onNotify?.("Current FEN copied.");
    } catch {
      onNotify?.("Could not copy FEN.");
    }
  }, [currentChess, onNotify]);

  const scheduleAuto = useCallback(
    (nextDone, nextLine, nextMode, nextSide, nextFen, nextMisses) => {
      clearTimeout(autoTimerRef.current);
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

  // Always scroll to the top of the page when entering the board view
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, []);

  // Trigger initial opponent move when entering practice mode as Black
  useEffect(() => {
    if (mode === "practice" && done === 0) {
      scheduleAuto(0, line, mode, side, form.fen, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Scroll active move into view
  useEffect(() => {
    const M = movesRef.current;
    if (!M) return;
    const on = M.querySelector(".mv-on");
    M.scrollTop = on ? on.offsetTop - M.clientHeight / 2 : 0;
  }, [view, line]);

  const go = useCallback(
    (n) => {
      const cap = mode === "practice" ? done : line.length;
      setView(Math.max(0, Math.min(n, cap)));
      setSel(null);
      setBad(null);
      setPen(null);
    },
    [mode, done, line.length],
  );

  // Keyboard shortcuts: Arrows, Home/End, f, h, r, n, c
  useEffect(() => {
    const onKey = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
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
      } else if (e.key === "n" && mode === "practice" && pool && pool.length > 1) {
        const nextLine =
          pool[(pool.indexOf(line) + 1) % pool.length] || pool[0];
        resetMode("practice", side, tree, nextLine);
      } else if (e.key === "c") {
        copyCurrentFen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function resetMode(
    nextMode,
    nextSide = side,
    nextTree = tree,
    nextLine = null,
  ) {
    clearTimeout(autoTimerRef.current);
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
    const startPos = nextMode === "record" ? activeLine.length : 0;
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
      const s = computeSnap(form, comments, nextTree);
      setMsg(
        s !== baseSnap
          ? "Changes not saved"
          : wasSaved
            ? "Changes saved"
            : "No changes",
      );
    }
  }

  function setMarks(list) {
    if (mode === "practice") {
      setScratch((prev) => ({ ...prev, [posKey]: list }));
      return;
    }
    const nextMarks = { ...marksMap };
    if (list.length) nextMarks[posKey] = list;
    else delete nextMarks[posKey];
    setMarksMap(nextMarks);
    if (gameId && !onUpdateMarks(gameId, nextMarks)) {
      setMsg("This browser couldn’t save the mark.");
    }
  }

  function addMark(a, b) {
    const rest = marksHere.filter((m) => m[0] !== a || m[1] !== b);
    const old = marksHere.find((m) => m[0] === a && m[1] === b);
    setMarks(old && old[2] === ink ? rest : rest.concat([[a, b, ink]]));
  }

  function tapMark(sq) {
    if (pen === null) {
      setPen(sq);
      return;
    }
    const from = pen;
    setPen(null);
    addMark(from, sq);
  }

  function finishLineCheck(nd, chosenLine, curMisses) {
    if (nd === chosenLine.length) {
      reportLineComplete(chosenLine, curMisses);
      return true;
    }
    return false;
  }

  function tryMove(from, to, promoPiece) {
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
      let nextTree = tree.slice();
      let found = nextTree.find(
        (l) => l.slice(0, nextSeq.length).join() === nextSeq.join(),
      );
      if (!found) {
        found = nextSeq;
        const idx = nextTree.indexOf(activeLine);
        if (view === activeLine.length && idx !== -1) {
          nextTree[idx] = nextSeq;
        } else {
          nextTree.push(nextSeq);
        }
      }
      const nextForm = { ...form, pgn: nextTree[0].join(" ") };
      setTree(nextTree);
      setLine(found);
      setDone(nextSeq.length);
      setView(nextSeq.length);
      setForm(nextForm);
      setMsg(
        computeSnap(nextForm, comments, nextTree) !== baseSnap
          ? "Changes not saved"
          : wasSaved
            ? "Changes saved"
            : "No changes",
      );
      return;
    }

    if (mv.san !== want.san) {
      const nm = misses + 1;
      playSoundIfEnabled("wrong");
      setMisses(nm);
      setBad(to);
      setMsg(
        `${mv.san} isn’t the move in this line. ${
          settings.wrong === "show" ? `Play ${want.san}.` : "Try again."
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

  function handleSquareClick(sq, pieceOnSq) {
    if (mode === "study" || drawing) {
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
      .filter(Boolean);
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

  function updateForm(patch) {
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

  function applyPgnOrFen(nextPgn, nextFen) {
    const f = nextFen.trim();
    if (!isValidFen(f)) {
      setMsg("That FEN isn’t valid.");
      return;
    }
    const r = parseMoves(nextPgn, f);
    if (r.error) {
      setMsg(`Can’t play “${r.error}”.`);
      return;
    }
    const nextTree = [
      r.moves,
      ...tree.slice(1).filter((l) => !parseMoves(l.join(" "), f).error),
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

  function handleSave(asNew) {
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
    if (r.error) {
      setMsg(`Can’t play “${r.error}”. Fix that move and save again.`);
      return;
    }
    const g = {
      id: asNew || !gameId ? uid() : gameId,
      name,
      vari: form.vari.trim() || "Main line",
      kind: form.kind,
      side: form.side,
      fen,
      moves: r.moves.join(" "),
      notes: form.notes,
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
    const savedLine = g.moves ? g.moves.split(" ") : [];
    const savedForm = { ...form, name: g.name, vari: g.vari, fen: g.fen };
    setForm(savedForm);
    setLine(savedLine);
    if (ok) {
      setBaseSnap(computeSnap(savedForm, comments, tree));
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
    clearTimeout(leaveTimerRef.current);
    clearTimeout(autoTimerRef.current);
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

  if (fenEditorOpen) {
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
          const nextMoves = r.error ? [] : r.moves;
          const nextTree = [
            nextMoves,
            ...tree.slice(1).filter((l) => !parseMoves(l.join(" "), f).error),
          ];
          const nextForm = {
            ...form,
            fen: f,
            pgn: r.error ? "" : form.pgn,
            side: turn,
          };
          setForm(nextForm);
          setTree(nextTree);
          setLine(nextMoves);
          setDone(nextMoves.length);
          setView(nextMoves.length);
          if (r.error) {
            setMsg("Start position updated. Previous moves didn’t fit this FEN and were cleared.");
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

  const topSide = flipped ? "w" : "b";
  const bottomSide = flipped ? "b" : "w";
  const playerName = (s) => {
    if (form.kind !== "Games") return s === "w" ? "White" : "Black";
    const raw = s === "w" ? form.white.trim() : form.black.trim();
    return raw || (s === "w" ? "White" : "Black");
  };
  const playerFlag = (s) =>
    form.kind === "Games" ? (s === "w" ? form.whiteFlag : form.blackFlag) : "";
  const eventMeta =
    form.kind === "Games"
      ? [form.place.trim(), form.year.trim()].filter(Boolean).join(" ")
      : "";

  return (
    <main className="play-root flex flex-wrap items-start justify-center gap-8 px-4 py-8">
      <div className="play-board-col min-w-0 max-w-full">
        <BackButton
          className="btn mb-4 inline-flex items-center gap-1.5 whitespace-nowrap"
          label={leaveArmed ? "Unsaved changes. Press again to leave" : "Back"}
          onClick={handleBackClick}
        />

        <PlayerBar
          chess={currentChess}
          side={topSide}
          name={playerName(topSide)}
          flag={playerFlag(topSide)}
          className="mb-2"
        />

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
          marks={marksHere}
          drawing={drawing}
          settings={settings}
          onSquareClick={handleSquareClick}
          onRightMark={(a, b) => {
            setPen(null);
            addMark(a, b);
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

        <PlayerBar
          chess={currentChess}
          side={bottomSide}
          name={playerName(bottomSide)}
          flag={playerFlag(bottomSide)}
          className="mt-2"
        />

        {eventMeta && (
          <div className="ml-[28px] mt-1.5 text-[0.85em] opacity-65">
            {eventMeta}
          </div>
        )}
      </div>

      <aside className="play-aside flex w-[min(92vw,320px)] flex-wrap content-start gap-2">
        <h2 className="m-0 w-full text-[1.1rem] font-bold md:text-[1.35rem]">
          {title}
        </h2>

        {!drill && (
          <div
            role="group"
            aria-label="Mode"
            className="flex w-full gap-1 rounded-[10px] border border-line p-1"
          >
            {TABS.map(([m, label]) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                className={`flex-1 cursor-pointer rounded-[7px] border-0 p-2 ${
                  mode === m ? "bg-ink text-bg" : "bg-transparent text-inherit"
                }`}
                onClick={() => {
                  if (mode !== m) resetMode(m);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {mode === "practice" && (
          <select
            className="field-select w-full"
            aria-label="Your side"
            value={side}
            onChange={(e) => resetMode("practice", e.target.value)}
          >
            <option value="w">I play White</option>
            <option value="b">I play Black</option>
            <option value="both">I play both sides</option>
          </select>
        )}

        {mode !== "record" && line.length > 0 && (
          <div className="w-full text-[13px] opacity-80">
            <span>
              Move {step} of {line.length}
            </span>
            <div className="mt-1 h-1 rounded-sm bg-line">
              <i
                className="block h-full rounded-sm bg-ink transition-[width] duration-200"
                style={{ width: `${(step / line.length) * 100}%` }}
              />
            </div>
          </div>
        )}

        <div
          aria-live="polite"
          className="min-h-[46px] w-full border-y border-line py-[10px]"
        >
          {msg}
        </div>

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
          onClick={() => go(view - 1)}
        >
          ◀
        </button>
        <button
          type="button"
          className="btn flex-1"
          aria-label="Next move"
          onClick={() => go(view + 1)}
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

        {mode === "practice" && (
          <button
            type="button"
            className="btn"
            onClick={() => resetMode("practice")}
          >
            Restart
          </button>
        )}
        {mode === "practice" && !!settings.hints && (
          <button
            type="button"
            className="btn"
            onClick={() => setHint((h) => Math.min(h + 1, 2))}
          >
            Show hint
          </button>
        )}
        <button
          type="button"
          className="btn"
          onClick={() => setFlipped((v) => !v)}
        >
          Flip board
        </button>
        <button
          type="button"
          className="btn"
          title="Copy current position FEN (c)"
          onClick={copyCurrentFen}
        >
          Copy FEN
        </button>
        {gameId && mode !== "practice" && (
          <button
            type="button"
            className="btn"
            onClick={() => onExportPgn?.([gameId])}
          >
            Export PGN
          </button>
        )}
        {mode !== "practice" && onAnalyze && (
          <button
            type="button"
            className="btn"
            title="Analyze with Stockfish"
            onClick={() => {
              const activeMoves = tree[0]?.length ? tree[0] : line;
              if (activeMoves.length) {
                const pgn = gameToPgn({
                  name: form.name || "Game",
                  vari: form.vari || "",
                  kind: form.kind,
                  fen: form.fen,
                  moves: activeMoves.join(" "),
                  white: form.white,
                  black: form.black,
                  place: form.place,
                  year: form.year,
                  branches: [],
                  comments: {},
                  marks: {},
                });
                onAnalyze({ tab: "pgn", pgn });
              } else {
                onAnalyze({ tab: "fen", fen: currentChess.fen() });
              }
            }}
          >
            Analyze
          </button>
        )}

        {(branchChoices.length > 1 || (mode === "record" && view > 0)) && (
          <div className="flex w-full flex-wrap items-center gap-1.5">
            {branchChoices.length > 1 && (
              <>
                <span>Choose a line:</span>
                {branchChoices.map((san) => (
                  <button
                    key={san}
                    type="button"
                    className={`btn${line[view] === san ? " btn-primary" : ""}`}
                    onClick={() => {
                      const nextL = tree.find(
                        (l) =>
                          l.length > view &&
                          isUnderLine(l, line, view) &&
                          l[view] === san,
                      );
                      if (nextL) {
                        setLine(nextL);
                        setView(view + 1);
                        setSel(null);
                        setBad(null);
                        setPen(null);
                      }
                    }}
                  >
                    {san}
                  </button>
                ))}
              </>
            )}
            {mode === "record" && view > 0 && (
              <>
                {line !== tree[0] && tree.includes(line) && (
                  <button type="button" className="btn" onClick={makeMainLine}>
                    Make main line
                  </button>
                )}
                <DangerButton
                  label={`Delete from ${line[view - 1]}`}
                  onConfirm={deleteFromHere}
                />
              </>
            )}
          </div>
        )}

        <MoveList
          moveRows={moveRows}
          movesRef={movesRef}
          view={view}
          mode={mode}
          tree={tree}
          line={line}
          onGo={go}
        />

        {mode !== "record" && (
          <div className="flex w-full items-center gap-2 border-t border-line pt-3">
            {MARK_COLORS.map((color, idx) => (
              <button
                key={color}
                type="button"
                aria-label={MARK_COLOR_LABELS[idx]}
                className={`h-[30px] w-[30px] cursor-pointer rounded-full border-2 ${
                  ink === idx
                    ? "border-ink shadow-[inset_0_0_0_3px_var(--bg)]"
                    : "border-transparent"
                }`}
                style={{ background: color }}
                onClick={() => setInk(idx)}
              />
            ))}
            {mode === "practice" && (
              <button
                type="button"
                aria-pressed={drawing}
                className={`btn ml-auto${drawing ? " btn-primary" : ""}`}
                onClick={() => {
                  setDrawing((v) => !v);
                  setPen(null);
                  setSel(null);
                }}
              >
                Draw
              </button>
            )}
            <button
              type="button"
              className={`btn${mode !== "practice" ? " ml-auto" : ""}`}
              onClick={() => {
                setPen(null);
                setMarks([]);
              }}
            >
              Clear marks
            </button>
          </div>
        )}

        {mode === "record" ? (
          <GameEditForm
            form={form}
            onUpdateForm={updateForm}
            onChangeSide={(s) => {
              setSide(s);
              setFlipped(s === "b");
              updateForm({ side: s });
            }}
            onApplyPgnOrFen={applyPgnOrFen}
            onOpenFenBuilder={() => setFenEditorOpen(true)}
            onSave={handleSave}
          />
        ) : (
          form.notes.trim() && (
            <div className="w-full border-t border-line pt-3">
              <button
                type="button"
                aria-expanded={notesOpen}
                className="flex w-full cursor-pointer items-center justify-between rounded-md border border-line bg-bg px-3 py-2 text-left text-ink transition-colors hover:border-ink"
                onClick={() => setNotesOpen((v) => !v)}
              >
                <span className="flex items-center gap-2 font-medium">
                  <span>{notesOpen ? "▾" : "▸"}</span>
                  <span>Notes</span>
                </span>
                <span className="text-[13px] opacity-60">
                  {notesOpen ? "Hide" : "Show"}
                </span>
              </button>
              {notesOpen && (
                <p className="m-0 mt-3 w-full whitespace-pre-wrap text-[0.95em] leading-relaxed">
                  {form.notes}
                </p>
              )}
            </div>
          )
        )}
      </aside>

      <PromotionDialog
        promo={promo}
        onChoose={(type) => {
          const { from, to } = promo;
          setPromo(null);
          tryMove(from, to, type);
        }}
        onCancel={() => setPromo(null)}
      />
    </main>
  );
}
