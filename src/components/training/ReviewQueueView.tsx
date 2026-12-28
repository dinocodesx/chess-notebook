import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  ChessColor,
  GameItem,
  MovePositionStat,
  PromoState,
  ReviewQueueSession,
  Settings,
} from "../../types";
import {
  getChessPositionKey,
  makeBoard,
  normalizeFenKey,
} from "../../lib/chess/chessUtils";
import { isLeechPosition, type RecordMoveAttemptInput } from "../../lib/storage/moveStats";
import {
  getMoveSoundKind,
  playChessSound,
  type ChessSoundKind,
} from "../../lib/sound";
import Board from "../chess/Board";
import PromotionDialog from "../chess/PromotionDialog";
import BackButton from "../ui/BackButton";
import SoundToggleButton from "../ui/SoundToggleButton";

interface ReviewQueueViewProps {
  session: ReviewQueueSession;
  settings: Settings;
  onBack: () => void;
  onToggleSound: () => void;
  onRecordReview: (gameId: string, misses: number) => void;
  onRecordMoveAttempt: (input: RecordMoveAttemptInput) => void;
  onActivity?: (amount: number) => void;
}

export default function ReviewQueueView({
  session,
  settings,
  onBack,
  onToggleSound,
  onRecordReview,
  onRecordMoveAttempt,
  onActivity,
}: ReviewQueueViewProps) {
  const isProblemMode = session.mode === "problems";
  const problemList = useMemo<MovePositionStat[]>(
    () => session.problemPositions || [],
    [session.problemPositions],
  );
  const dueList = useMemo<GameItem[]>(() => session.items, [session.items]);
  const totalCount = isProblemMode ? problemList.length : dueList.length;

  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState(totalCount === 0);
  const [passedCount, setPassedCount] = useState(0);
  const [missedCount, setMissedCount] = useState(0);
  const [linePly, setLinePly] = useState(0);
  const [lineMisses, setLineMisses] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [bad, setBad] = useState<string | null>(null);
  const [hintLevel, setHintLevel] = useState(0);
  const [promo, setPromo] = useState<PromoState | null>(null);
  const [feedback, setFeedback] = useState("");
  const [resolvedCurrent, setResolvedCurrent] = useState(false);

  const dragFromRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    },
    [],
  );

  const activeProblem = isProblemMode ? problemList[idx] || null : null;
  const activeGame = !isProblemMode ? dueList[idx] || null : null;

  const gameMoves = useMemo(
    () => (activeGame?.moves ? activeGame.moves.split(/\s+/).filter(Boolean) : []),
    [activeGame],
  );

  const userSide: ChessColor = useMemo(() => {
    if (isProblemMode && activeProblem) return activeProblem.side;
    if (activeGame?.side === "b") return "b";
    if (activeGame?.side === "w") return "w";
    if (activeGame) return makeBoard(activeGame.fen || "").turn();
    return "w";
  }, [isProblemMode, activeProblem, activeGame]);

  useEffect(() => {
    setFlipped(userSide === "b");
    setLinePly(0);
    setLineMisses(0);
    setSel(null);
    setBad(null);
    setHintLevel(0);
    setPromo(null);
    setResolvedCurrent(false);
    setFeedback(
      isProblemMode
        ? "Find the repertoire move from memory."
        : "Play your lines!",
    );
  }, [idx, isProblemMode, userSide]);

  const currentChess = useMemo(() => {
    if (isProblemMode) {
      if (!activeProblem) return makeBoard("");
      const c = makeBoard(activeProblem.fen);
      if (resolvedCurrent && activeProblem.expectedSan) {
        c.move(activeProblem.expectedSan, { sloppy: true });
      }
      return c;
    }
    if (!activeGame) return makeBoard("");
    const c = makeBoard(activeGame.fen || "");
    for (let i = 0; i < linePly && i < gameMoves.length; i++) {
      c.move(gameMoves[i]);
    }
    return c;
  }, [isProblemMode, activeProblem, resolvedCurrent, activeGame, linePly, gameMoves]);

  const expectedSan = useMemo(() => {
    if (isProblemMode) return activeProblem?.expectedSan || "";
    return gameMoves[linePly] || "";
  }, [isProblemMode, activeProblem, gameMoves, linePly]);

  const hintMove = useMemo(() => {
    if (!expectedSan || hintLevel <= 0 || resolvedCurrent) return null;
    const probe = makeBoard(currentChess.fen());
    return probe.move(expectedSan, { sloppy: true });
  }, [expectedSan, hintLevel, resolvedCurrent, currentChess]);

  const playSound = useCallback(
    (kind: ChessSoundKind) => {
      if (+settings.sound) playChessSound(kind);
    },
    [settings.sound],
  );

  // Auto-play opponent moves during due-line drills
  useEffect(() => {
    if (done || isProblemMode || !activeGame || resolvedCurrent) return;
    if (linePly >= gameMoves.length) return;
    if (currentChess.turn() === userSide) return;

    timerRef.current = setTimeout(() => {
      const next = linePly + 1;
      playSound("move");
      setLinePly(next);
      if (next >= gameMoves.length) {
        setResolvedCurrent(true);
        onRecordReview(activeGame.id, lineMisses);
        onActivity?.(1);
        playSound("complete");
        if (lineMisses === 0) setPassedCount((p) => p + 1);
        else setMissedCount((m) => m + 1);
        setFeedback(
          lineMisses === 0
            ? "Line cleared cleanly!"
            : `Line done (${lineMisses} miss${lineMisses === 1 ? "" : "es"}).`,
        );
      }
    }, settings.speed || 350);

    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    };
  }, [
    done,
    isProblemMode,
    activeGame,
    resolvedCurrent,
    linePly,
    gameMoves.length,
    currentChess,
    userSide,
    playSound,
    onRecordReview,
    onActivity,
    lineMisses,
    settings.speed,
  ]);

  const goNext = () => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    if (idx + 1 >= totalCount) {
      setDone(true);
      return;
    }
    setIdx((prev) => prev + 1);
  };

  const tryMove = (from: string | null, to: string, promoPiece?: string) => {
    if (done || resolvedCurrent || !from || from === to) return;
    if (!expectedSan || currentChess.turn() !== userSide) return;
    setSel(null);

    if (
      !promoPiece &&
      currentChess
        .moves({ square: from, verbose: true })
        .some((m) => m.to === to && m.promotion)
    ) {
      setPromo({ from, to, color: currentChess.turn() });
      return;
    }

    const probe = makeBoard(currentChess.fen());
    const mv = probe.move({ from, to, promotion: promoPiece || "q" });
    if (!mv) return;

    const fenBefore = currentChess.fen();
    const isCorrect = mv.san === expectedSan;

    if (isProblemMode && activeProblem) {
      onRecordMoveAttempt({
        fenKey: normalizeFenKey(fenBefore),
        expectedSan,
        correct: isCorrect,
        gameId: activeProblem.gameId,
        gameName: activeProblem.gameName,
        vari: activeProblem.vari,
        fen: fenBefore,
        side: userSide,
      });
      if (isCorrect) {
        playSound(getMoveSoundKind(mv, probe));
        setBad(null);
        setResolvedCurrent(true);
        setPassedCount((p) => p + 1);
        onActivity?.(1);
        setFeedback(`Correct! ${expectedSan}`);
        timerRef.current = setTimeout(goNext, 650);
      } else {
        playSound("wrong");
        setBad(to);
        setMissedCount((m) => m + 1);
        setFeedback(`Not ${mv.san} — expected move is ${expectedSan}.`);
        setResolvedCurrent(true);
      }
      return;
    }

    if (!activeGame) return;
    onRecordMoveAttempt({
      fenKey: getChessPositionKey(currentChess),
      expectedSan,
      correct: isCorrect,
      gameId: activeGame.id,
      gameName: activeGame.name,
      vari: activeGame.vari,
      fen: fenBefore,
      side: userSide,
    });

    if (isCorrect) {
      playSound(getMoveSoundKind(mv, probe));
      setBad(null);
      setHintLevel(0);
      const nextPly = linePly + 1;
      setLinePly(nextPly);
      if (nextPly >= gameMoves.length) {
        setResolvedCurrent(true);
        onRecordReview(activeGame.id, lineMisses);
        onActivity?.(1);
        playSound("complete");
        if (lineMisses === 0) setPassedCount((p) => p + 1);
        else setMissedCount((m) => m + 1);
        setFeedback(
          lineMisses === 0
            ? "Line cleared cleanly!"
            : `Line done (${lineMisses} miss${lineMisses === 1 ? "" : "es"}).`,
        );
      } else {
        setFeedback("Correct!");
      }
    } else {
      playSound("wrong");
      setBad(to);
      setLineMisses((m) => m + 1);
      setFeedback(
        settings.wrong === "show"
          ? `Wrong (${mv.san}) — best is ${expectedSan}.`
          : `Try again — ${mv.san} isn't the line move.`,
      );
      if (settings.wrong === "show") setHintLevel(2);
    }
  };

  if (done || totalCount === 0) {
    return (
      <div className="mx-auto max-w-[680px] px-4 py-10">
        <div className="mb-5 flex items-center justify-between">
          <BackButton onClick={onBack} />
          <SoundToggleButton soundOn={+settings.sound} onToggle={onToggleSound} />
        </div>
        <div className="rounded-xl border border-line bg-surface p-8 text-center">
          <h1 className="m-0 text-[1.5rem] font-bold">
            {totalCount === 0
              ? isProblemMode
                ? "No problem positions right now"
                : "All caught up!"
              : "Review Queue Complete"}
          </h1>
          <p className="mt-2 text-[14.5px] text-muted">
            {totalCount === 0
              ? isProblemMode
                ? "Missed moves from practice sessions appear here automatically until you hit them twice in a row."
                : "Nothing is currently due for spaced repetition."
              : `Finished ${totalCount} ${isProblemMode ? "position(s)" : "line(s)"}.`}
          </p>
          {totalCount > 0 && (
            <div className="mt-5 flex justify-center gap-6 text-[14px]">
              <div>
                <span className="text-muted">Clean:</span>{" "}
                <strong className="text-good">{passedCount}</strong>
              </div>
              <div>
                <span className="text-muted">Missed:</span>{" "}
                <strong className="text-blunder">{missedCount}</strong>
              </div>
            </div>
          )}
          <button
            type="button"
            className="btn btn-primary mt-6 px-6"
            onClick={onBack}
          >
            Back to notebook
          </button>
        </div>
      </div>
    );
  }

  const targets =
    settings.dots && sel && !resolvedCurrent && currentChess.turn() === userSide
      ? currentChess.moves({ square: sel, verbose: true }).map((m) => m.to)
      : [];

  const title = isProblemMode
    ? activeProblem?.gameName || "Problem move"
    : activeGame?.name || "Due line";
  const subtitle = isProblemMode
    ? activeProblem?.vari || ""
    : activeGame?.vari || "";
  const pct = Math.round(((idx + (resolvedCurrent ? 1 : 0)) / totalCount) * 100);

  return (
    <main className="play-root flex flex-wrap items-start justify-center gap-7 px-4 py-8">
      <div className="play-board-col min-w-0 max-w-full">
        <div className="mb-3 flex items-center justify-between gap-2">
          <BackButton onClick={onBack} />
          <div className="text-[13px] font-semibold text-muted">
            {isProblemMode ? "Problem Moves" : "Due Review Queue"} ·{" "}
            <span className="text-ink">
              {idx + 1} / {totalCount}
            </span>
          </div>
          <SoundToggleButton soundOn={+settings.sound} onToggle={onToggleSound} />
        </div>

        <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-surface">
          <div
            className="h-full bg-accent transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        <Board
          chess={currentChess}
          flipped={flipped}
          mode="record"
          view={isProblemMode ? (resolvedCurrent ? 1 : 0) : linePly}
          sel={sel}
          pen={null}
          bad={bad}
          hint={hintLevel}
          hintMove={hintMove}
          targets={targets}
          marks={[]}
          drawing={false}
          settings={settings}
          onSquareClick={(sq, pieceOnSq) => {
            if (resolvedCurrent || currentChess.turn() !== userSide) return;
            if (pieceOnSq && pieceOnSq.color === userSide) {
              setSel((prev) => (prev === sq ? null : sq));
              return;
            }
            if (sel) tryMove(sel, sq);
          }}
          onRightMark={() => {}}
          onDragStartSq={(sq) => {
            if (resolvedCurrent || currentChess.turn() !== userSide) return;
            dragFromRef.current = sq;
            setSel(sq);
          }}
          onDropSq={(sq) => {
            const from = dragFromRef.current || sel;
            dragFromRef.current = null;
            tryMove(from, sq);
          }}
          isPlayView
          showMateOverlay={false}
        />
      </div>

      <aside className="play-aside flex w-[min(92vw,340px)] flex-wrap content-start gap-3">
        <div className="w-full rounded-xl border border-line bg-surface p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="m-0 text-[1.15rem] font-bold">{title}</h2>
              {subtitle && (
                <div className="mt-0.5 text-[13px] text-muted">{subtitle}</div>
              )}
            </div>
            {isProblemMode && activeProblem && isLeechPosition(activeProblem) && (
              <span className="shrink-0 rounded-full border border-blunder/40 bg-blunder/15 px-2 py-0.5 text-[11px] font-semibold text-blunder">
                Leech
              </span>
            )}
          </div>

          {isProblemMode && activeProblem && (
            <div className="mt-2 text-[12px] text-muted">
              Missed {activeProblem.misses} / {activeProblem.attempts} attempts ·
              Current streak: {activeProblem.streak}/2 to graduate
            </div>
          )}

          {!isProblemMode && activeGame && (
            <div className="mt-2 text-[12px] text-muted">
              Progress: {Math.min(linePly, gameMoves.length)} / {gameMoves.length}{" "}
              plies · Misses: {lineMisses}
            </div>
          )}

          <div className="mt-3 rounded-lg border border-line bg-bg p-3 text-[13.5px]">
            <div className="font-semibold">
              {currentChess.turn() === "w" ? "White to move" : "Black to move"}
            </div>
            <div className="mt-1 text-muted">{feedback}</div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {!resolvedCurrent && +settings.hints !== 0 && (
              <button
                type="button"
                className="btn text-[13px]"
                onClick={() => setHintLevel((h) => Math.min(2, h + 1))}
              >
                {hintLevel === 0 ? "Hint" : "Show target"}
              </button>
            )}
            <button
              type="button"
              className="btn text-[13px]"
              onClick={() => setFlipped((f) => !f)}
            >
              Flip
            </button>
            <button
              type="button"
              className={`btn text-[13px]${resolvedCurrent ? " btn-primary" : ""}`}
              onClick={goNext}
            >
              {resolvedCurrent
                ? idx + 1 >= totalCount
                  ? "Finish"
                  : "Next"
                : "Skip"}
            </button>
          </div>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 text-center">
          <div className="rounded-lg border border-line bg-surface p-2.5">
            <div className="text-[11px] uppercase text-muted">Clean</div>
            <div className="text-[1.4rem] font-bold text-good">
              {passedCount}
            </div>
          </div>
          <div className="rounded-lg border border-line bg-surface p-2.5">
            <div className="text-[11px] uppercase text-muted">Missed</div>
            <div className="text-[1.4rem] font-bold text-blunder">
              {missedCount}
            </div>
          </div>
        </div>
      </aside>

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
