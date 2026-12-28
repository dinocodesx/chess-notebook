import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  ChessColor,
  GameItem,
  PromoState,
  PuzzleDifficulty,
  PuzzleTheme,
  Settings,
} from "../../types";
import {
  formatDurationClock,
  loadAccountNumber,
  saveAccountNumber,
  shuffleArray,
} from "../../lib/browserUtils";
import { makeBoard } from "../../lib/chess/chessUtils";
import {
  detectPuzzleThemes,
  estimatePuzzleRating,
  getPuzzleDifficulty,
  loadPuzzleRating,
  PUZZLE_DIFFICULTY_OPTIONS,
  PUZZLE_THEME_OPTIONS,
  updatePuzzleRating,
} from "../../lib/chess/puzzleUtils";
import {
  getMoveSoundKind,
  playChessSound,
  type ChessSoundKind,
} from "../../lib/sound";
import Board from "../chess/Board";
import PromotionDialog from "../chess/PromotionDialog";
import SidebarToggleButton from "../ui/SidebarToggleButton";
import SoundToggleButton from "../ui/SoundToggleButton";
import WoodpeckerPanel from "./WoodpeckerPanel";

type RushFormat = "3m" | "5m" | "survival";
const FORMAT_DURATION: Record<RushFormat, number | null> = {
  "3m": 180,
  "5m": 300,
  survival: null,
};
const MAX_STRIKES = 3;

interface RushHistoryEntry {
  name: string;
  solved: boolean;
}

interface PuzzleRushViewProps {
  items: readonly GameItem[];
  accountId: string | null;
  settings: Settings;
  sidebarDesktopOpen: boolean;
  onToggleSidebar: () => void;
  onToggleSound: () => void;
  onOpenLibrary: () => void;
  onPlayingChange?: (playing: boolean) => void;
  onActivity?: (amount: number) => void;
}

export default function PuzzleRushView({
  items,
  accountId,
  settings,
  sidebarDesktopOpen,
  onToggleSidebar,
  onToggleSound,
  onOpenLibrary,
  onPlayingChange,
  onActivity,
}: PuzzleRushViewProps) {
  const allPuzzles = useMemo(
    () =>
      items.filter(
        (g) => g.kind === "Puzzle" && g.moves && g.moves.trim().length > 0,
      ),
    [items],
  );

  const [modeTab, setModeTab] = useState<"rush" | "woodpecker">("rush");
  const [format, setFormat] = useState<RushFormat>("3m");
  const [themeFilter, setThemeFilter] = useState<PuzzleTheme>("all");
  const [diffFilter, setDiffFilter] = useState<PuzzleDifficulty>("all");
  const [puzzleRating, setPuzzleRating] = useState(() =>
    loadPuzzleRating(accountId),
  );

  const puzzlePool = useMemo(
    () =>
      allPuzzles.filter((g) => {
        if (themeFilter !== "all" && !detectPuzzleThemes(g).includes(themeFilter)) {
          return false;
        }
        if (diffFilter !== "all" && getPuzzleDifficulty(g) !== diffFilter) {
          return false;
        }
        return true;
      }),
    [allPuzzles, themeFilter, diffFilter],
  );

  const [phase, setPhase] = useState<"idle" | "playing" | "done">("idle");
  const [queue, setQueue] = useState<GameItem[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [ply, setPly] = useState(0);
  const [score, setScore] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const [timeLeft, setTimeLeft] = useState(180);
  const [best, setBest] = useState(() =>
    loadAccountNumber("puzzleRushBest", accountId, 0),
  );
  const [sel, setSel] = useState<string | null>(null);
  const [bad, setBad] = useState<string | null>(null);
  const [promo, setPromo] = useState<PromoState | null>(null);
  const [feedback, setFeedback] = useState("");
  const [history, setHistory] = useState<RushHistoryEntry[]>([]);

  const dragFromRef = useRef<string | null>(null);
  const replyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setBest(loadAccountNumber("puzzleRushBest", accountId, 0));
    setPuzzleRating(loadPuzzleRating(accountId));
  }, [accountId]);

  useEffect(
    () => () => {
      if (replyTimerRef.current !== null) clearTimeout(replyTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    onPlayingChange?.(phase === "playing");
    return () => onPlayingChange?.(false);
  }, [phase, onPlayingChange]);

  const currentPuzzle = queue[qIdx] || null;
  const currentMoves = useMemo(
    () => (currentPuzzle ? currentPuzzle.moves.split(" ").filter(Boolean) : []),
    [currentPuzzle],
  );

  const currentChess = useMemo(() => {
    if (!currentPuzzle) return makeBoard("");
    const c = makeBoard(currentPuzzle.fen || "");
    for (let i = 0; i < ply && i < currentMoves.length; i++) {
      c.move(currentMoves[i]);
    }
    return c;
  }, [currentPuzzle, currentMoves, ply]);

  const playerColor: ChessColor = useMemo(() => {
    if (!currentPuzzle) return "w";
    if (currentPuzzle.side === "w" || currentPuzzle.side === "b") {
      return currentPuzzle.side;
    }
    return makeBoard(currentPuzzle.fen || "").turn();
  }, [currentPuzzle]);

  const playSound = useCallback(
    (kind: ChessSoundKind) => {
      if (+settings.sound) playChessSound(kind);
    },
    [settings.sound],
  );

  const endRush = useCallback(
    (finalScore: number) => {
      if (replyTimerRef.current !== null) clearTimeout(replyTimerRef.current);
      setPhase("done");
      setFeedback("");
      if (finalScore > best) {
        setBest(finalScore);
        saveAccountNumber("puzzleRushBest", finalScore, accountId);
      }
      if (finalScore > 0) onActivity?.(1);
    },
    [accountId, best, onActivity],
  );

  useEffect(() => {
    if (phase !== "playing" || FORMAT_DURATION[format] === null) return;
    const t = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [phase, format]);

  useEffect(() => {
    if (phase === "playing" && FORMAT_DURATION[format] !== null && timeLeft === 0) {
      endRush(score);
    }
  }, [phase, format, timeLeft, score, endRush]);

  // If the puzzle starts with opponent's setup move, play it automatically
  useEffect(() => {
    if (phase !== "playing" || !currentPuzzle) return;
    if (ply !== 0) return;
    const startTurn = makeBoard(currentPuzzle.fen || "").turn();
    if (startTurn !== playerColor && currentMoves.length > 0) {
      replyTimerRef.current = setTimeout(() => {
        setPly(1);
      }, 260);
    }
  }, [phase, currentPuzzle, ply, playerColor, currentMoves.length]);

  const startRush = () => {
    if (!puzzlePool.length) return;
    if (replyTimerRef.current !== null) clearTimeout(replyTimerRef.current);
    setQueue(shuffleArray(puzzlePool));
    setQIdx(0);
    setPly(0);
    setScore(0);
    setStrikes(0);
    setTimeLeft(FORMAT_DURATION[format] ?? 0);
    setSel(null);
    setBad(null);
    setPromo(null);
    setHistory([]);
    setFeedback("Find the best move!");
    setPhase("playing");
  };

  const advancePuzzle = (
    nextIdx: number,
    curScore: number,
    curStrikes: number,
  ) => {
    if (curStrikes >= MAX_STRIKES || nextIdx >= queue.length) {
      endRush(curScore);
      return;
    }
    setQIdx(nextIdx);
    setPly(0);
    setSel(null);
    setBad(null);
    setFeedback("Find the best move!");
  };

  const tryMove = (from: string | null, to: string, promoPiece?: string) => {
    if (phase !== "playing" || !currentPuzzle || !from || from === to) return;
    if (currentChess.turn() !== playerColor) return;
    setSel(null);

    if (
      !promoPiece &&
      currentChess
        .moves({ square: from, verbose: true })
        .some((x) => x.to === to && x.promotion)
    ) {
      setPromo({ from, to, color: currentChess.turn() });
      return;
    }

    const expectedSan = currentMoves[ply];
    const probe = makeBoard(currentPuzzle.fen || "");
    for (let i = 0; i < ply; i++) probe.move(currentMoves[i]);
    const mv = probe.move({ from, to, promotion: promoPiece || "q" });
    if (!mv) return;

    if (mv.san === expectedSan) {
      playSound(getMoveSoundKind(mv, probe));
      const nextPly = ply + 1;
      setPly(nextPly);
      setBad(null);

      if (nextPly >= currentMoves.length) {
        const nextScore = score + 1;
        setScore(nextScore);
        setPuzzleRating(
          updatePuzzleRating(accountId, estimatePuzzleRating(currentPuzzle), true),
        );
        setHistory((h) => [
          { name: currentPuzzle.vari || currentPuzzle.name, solved: true },
          ...h,
        ]);
        setFeedback("Solved! +1");
        playSound("complete");
        replyTimerRef.current = setTimeout(
          () => advancePuzzle(qIdx + 1, nextScore, strikes),
          450,
        );
      } else {
        setFeedback("Correct! Keep going…");
        replyTimerRef.current = setTimeout(() => {
          const opp = nextPly + 1;
          setPly(opp);
          if (opp >= currentMoves.length) {
            const nextScore = score + 1;
            setScore(nextScore);
            setPuzzleRating(
              updatePuzzleRating(
                accountId,
                estimatePuzzleRating(currentPuzzle),
                true,
              ),
            );
            setHistory((h) => [
              { name: currentPuzzle.vari || currentPuzzle.name, solved: true },
              ...h,
            ]);
            setFeedback("Solved! +1");
            playSound("complete");
            replyTimerRef.current = setTimeout(
              () => advancePuzzle(qIdx + 1, nextScore, strikes),
              450,
            );
          }
        }, 320);
      }
    } else {
      playSound("wrong");
      setBad(to);
      setPuzzleRating(
        updatePuzzleRating(accountId, estimatePuzzleRating(currentPuzzle), false),
      );
      const nextStrikes = strikes + 1;
      setStrikes(nextStrikes);
      setHistory((h) => [
        { name: currentPuzzle.vari || currentPuzzle.name, solved: false },
        ...h,
      ]);
      setFeedback(`Wrong (${mv.san}). Strike ${nextStrikes}/${MAX_STRIKES}.`);
      replyTimerRef.current = setTimeout(
        () => advancePuzzle(qIdx + 1, score, nextStrikes),
        650,
      );
    }
  };

  if (phase === "idle" || phase === "done") {
    return (
      <div id="puzzle-rush" className="mx-auto max-w-[880px] px-4 pb-12">
        <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-bg pb-3.5 pt-6 min-[900px]:pt-12">
          <div className="flex items-center gap-2">
            <SidebarToggleButton
              open={false}
              className={`btn flex w-[38px] items-center justify-center px-0 ${
                sidebarDesktopOpen ? "min-[900px]:hidden" : ""
              }`}
              onClick={onToggleSidebar}
            />
            <h1 className="m-0 text-[1.45rem] font-bold">Puzzles</h1>
          </div>
          <div className="flex items-center gap-2">
            <div
              role="tablist"
              aria-label="Puzzle mode"
              className="flex gap-1 rounded-lg border border-line bg-surface p-0.5 text-[12.5px]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={modeTab === "rush"}
                className={`rounded-md border-0 px-3 py-1 font-medium ${
                  modeTab === "rush"
                    ? "bg-elevated text-ink shadow-sm"
                    : "bg-transparent text-muted hover:text-ink"
                }`}
                onClick={() => setModeTab("rush")}
              >
                Rush / Survival
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={modeTab === "woodpecker"}
                className={`rounded-md border-0 px-3 py-1 font-medium ${
                  modeTab === "woodpecker"
                    ? "bg-elevated text-ink shadow-sm"
                    : "bg-transparent text-muted hover:text-ink"
                }`}
                onClick={() => setModeTab("woodpecker")}
              >
                Woodpecker
              </button>
            </div>
            <SoundToggleButton soundOn={+settings.sound} onToggle={onToggleSound} />
          </div>
        </div>

        {/* Shared Theme & Difficulty filters */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3.5 py-2.5 text-[13px]">
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="field-select h-[34px] text-[12.5px]"
              aria-label="Puzzle theme"
              value={themeFilter}
              onChange={(e) => setThemeFilter(e.target.value as PuzzleTheme)}
            >
              {PUZZLE_THEME_OPTIONS.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            <select
              className="field-select h-[34px] text-[12.5px]"
              aria-label="Puzzle difficulty"
              value={diffFilter}
              onChange={(e) => setDiffFilter(e.target.value as PuzzleDifficulty)}
            >
              {PUZZLE_DIFFICULTY_OPTIONS.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-3 text-[12.5px] text-muted">
            <span>
              Matching: <strong className="text-ink">{puzzlePool.length}</strong>
            </span>
            <span>
              Rating: <strong className="font-mono text-accent">{puzzleRating}</strong>
            </span>
          </div>
        </div>

        {modeTab === "woodpecker" ? (
          <WoodpeckerPanel
            puzzlePool={puzzlePool}
            accountId={accountId}
            settings={settings}
            onActivity={onActivity}
          />
        ) : (
        <>
        <div className="mt-5 rounded-lg border border-line bg-surface p-6 text-center">
          {phase === "done" ? (
            <>
              <div className="text-[13px] uppercase tracking-wider text-muted">
                Run Complete
              </div>
              <div className="mt-1 text-[3rem] font-bold leading-none text-accent">
                {score}
              </div>
              <div className="mt-2 text-[14px] text-muted">
                Best score: <strong className="text-ink">{best}</strong> ·{" "}
                Strikes: {strikes}/{MAX_STRIKES} · Rating:{" "}
                <strong className="font-mono text-ink">{puzzleRating}</strong>
              </div>
            </>
          ) : (
            <>
              <h2 className="m-0 text-[1.35rem] font-bold">
                {format === "survival"
                  ? "Survival · 3 Strikes"
                  : `${format === "5m" ? "5 Minutes" : "3 Minutes"} · 3 Strikes`}
              </h2>
              <p className="mx-auto mt-2 max-w-[440px] text-[14.5px] text-muted">
                Solve tactical puzzles offline from your notebook. Switch
                between timed rush or untimed Survival mode.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {([
                  ["3m", "3 min"],
                  ["5m", "5 min"],
                  ["survival", "Survival"],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={`btn min-h-[34px] px-3 py-1 text-[13px]${
                      format === id ? " btn-primary" : ""
                    }`}
                    onClick={() => setFormat(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="mt-4 flex justify-center gap-6 text-[13.5px]">
                <div>
                  <span className="text-muted">Puzzles ready:</span>{" "}
                  <strong>{puzzlePool.length}</strong>
                </div>
                <div>
                  <span className="text-muted">Best score:</span>{" "}
                  <strong className="text-accent">{best}</strong>
                </div>
              </div>
            </>
          )}

          {puzzlePool.length > 0 ? (
            <button
              type="button"
              className="btn btn-primary mt-6 px-8 text-[15px]"
              onClick={startRush}
            >
              {phase === "done" ? "Play again" : "Start Rush"}
            </button>
          ) : (
            <div className="mt-6">
              <p className="mb-3 text-[13.5px] text-muted">
                {allPuzzles.length > 0
                  ? "No puzzles match your selected theme/difficulty filter."
                  : "No puzzles in your notebook yet. Load a puzzle pack or save mistakes from Review PGN!"}
              </p>
              {allPuzzles.length === 0 && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={onOpenLibrary}
                >
                  Open Library packs
                </button>
              )}
            </div>
          )}
        </div>

        {phase === "done" && history.length > 0 && (
          <div className="mt-4 divide-y divide-line rounded-lg border border-line bg-surface">
            {history.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 px-4 py-2 text-[13.5px]"
              >
                <span className="truncate">{item.name}</span>
                <span
                  className="font-bold"
                  style={{ color: item.solved ? "var(--good)" : "var(--blunder)" }}
                >
                  {item.solved ? "✓ Solved" : "✕ Miss"}
                </span>
              </div>
            ))}
          </div>
        )}
        </>
        )}
      </div>
    );
  }

  const targets =
    settings.dots && sel && currentChess.turn() === playerColor
      ? currentChess.moves({ square: sel, verbose: true }).map((m) => m.to)
      : [];

  return (
    <main className="play-root flex flex-wrap items-start justify-center gap-7 px-4 py-8">
      <div className="play-board-col min-w-0 max-w-full">
        <div className="mb-3 flex items-center justify-between gap-3">
          <button
            type="button"
            className="btn text-[13px]"
            onClick={() => endRush(score)}
          >
            End run
          </button>
          <span className="font-mono text-[1.15rem] font-bold">
            {format === "survival" ? "∞" : formatDurationClock(timeLeft)}
          </span>
        </div>

        <Board
          chess={currentChess}
          flipped={playerColor === "b"}
          mode="record"
          view={ply}
          sel={sel}
          pen={null}
          bad={bad}
          hint={0}
          hintMove={null}
          targets={targets}
          marks={[]}
          drawing={false}
          settings={settings}
          onSquareClick={(sq, pieceOnSq) => {
            if (currentChess.turn() !== playerColor) return;
            if (pieceOnSq && pieceOnSq.color === playerColor) {
              setSel((prev) => (prev === sq ? null : sq));
              return;
            }
            if (sel) tryMove(sel, sq);
          }}
          onRightMark={() => {}}
          onDragStartSq={(sq) => {
            if (currentChess.turn() !== playerColor) return;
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
        <div className="flex w-full items-center justify-between">
          <h2 className="m-0 text-[1.25rem] font-bold">Puzzle Rush</h2>
          <SoundToggleButton soundOn={+settings.sound} onToggle={onToggleSound} />
        </div>

        <div className="grid w-full grid-cols-3 gap-2 text-center">
          <div className="rounded-lg border border-line bg-bg p-2.5">
            <div className="text-[11px] uppercase text-muted">Score</div>
            <div className="text-[1.4rem] font-bold text-accent">{score}</div>
          </div>
          <div className="rounded-lg border border-line bg-bg p-2.5">
            <div className="text-[11px] uppercase text-muted">
              {format === "survival" ? "Rating" : "Time"}
            </div>
            <div className="font-mono text-[1.25rem] font-bold">
              {format === "survival"
                ? puzzleRating
                : formatDurationClock(timeLeft)}
            </div>
          </div>
          <div className="rounded-lg border border-line bg-bg p-2.5">
            <div className="text-[11px] uppercase text-muted">Strikes</div>
            <div className="text-[1.2rem] font-bold text-blunder">
              {"✕".repeat(strikes)}
              <span className="text-muted">
                {"·".repeat(MAX_STRIKES - strikes)}
              </span>
            </div>
          </div>
        </div>

        <div className="w-full rounded-lg border border-line bg-bg p-3 text-[13.5px]">
          <div className="font-semibold">
            {playerColor === "w" ? "White to move" : "Black to move"}
          </div>
          <div className="mt-1 text-muted">{feedback}</div>
          {currentPuzzle?.vari && (
            <div className="mt-2 text-[12px] text-muted">
              {currentPuzzle.name} — {currentPuzzle.vari}
            </div>
          )}
        </div>

        {history.length > 0 && (
          <div className="max-h-[280px] w-full divide-y divide-line overflow-auto rounded-lg border border-line bg-bg text-[12.5px]">
            {history.slice(0, 12).map((h, i) => (
              <div
                key={i}
                className="flex items-center justify-between px-3 py-1.5"
              >
                <span className="truncate">{h.name}</span>
                <span
                  className="ml-2 font-bold"
                  style={{ color: h.solved ? "var(--good)" : "var(--blunder)" }}
                >
                  {h.solved ? "✓" : "✕"}
                </span>
              </div>
            ))}
          </div>
        )}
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
