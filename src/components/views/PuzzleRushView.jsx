import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { accountStorageKey } from "../../lib/auth.js";
import { makeBoard } from "../../lib/chessUtils.js";
import { getMoveSoundKind, playChessSound } from "../../lib/sound.js";
import Board from "../chess/Board.jsx";
import PromotionDialog from "../chess/PromotionDialog.jsx";
import SidebarToggleButton from "../ui/SidebarToggleButton.jsx";
import SoundToggleButton from "../ui/SoundToggleButton.jsx";

const RUSH_DURATION_SEC = 180;
const MAX_STRIKES = 3;

function loadBest(accountId) {
  try {
    return Math.max(
      0,
      parseInt(localStorage.getItem(accountStorageKey("puzzleRushBest", accountId)) || "0", 10) || 0,
    );
  } catch {
    return 0;
  }
}

function saveBest(score, accountId) {
  try {
    localStorage.setItem(accountStorageKey("puzzleRushBest", accountId), String(score));
  } catch {
    // ignore
  }
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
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
}) {
  const puzzlePool = useMemo(
    () =>
      items.filter(
        (g) => g.kind === "Puzzle" && g.moves && g.moves.trim().length > 0,
      ),
    [items],
  );

  const [phase, setPhase] = useState("idle"); // 'idle' | 'playing' | 'done'
  const [queue, setQueue] = useState([]);
  const [qIdx, setQIdx] = useState(0);
  const [ply, setPly] = useState(0);
  const [score, setScore] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const [timeLeft, setTimeLeft] = useState(RUSH_DURATION_SEC);
  const [best, setBest] = useState(() => loadBest(accountId));
  const [sel, setSel] = useState(null);
  const [bad, setBad] = useState(null);
  const [promo, setPromo] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [history, setHistory] = useState([]); // { name, solved }

  const dragFromRef = useRef(null);
  const replyTimerRef = useRef(null);

  useEffect(() => {
    setBest(loadBest(accountId));
  }, [accountId]);

  useEffect(() => () => clearTimeout(replyTimerRef.current), []);

  useEffect(() => {
    onPlayingChange?.(phase === "playing");
    return () => onPlayingChange?.(false);
  }, [phase, onPlayingChange]);

  const currentPuzzle = queue[qIdx] || null;
  const currentMoves = useMemo(
    () =>
      currentPuzzle
        ? currentPuzzle.moves.split(" ").filter(Boolean)
        : [],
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

  const playerColor = useMemo(() => {
    if (!currentPuzzle) return "w";
    if (currentPuzzle.side === "w" || currentPuzzle.side === "b") {
      return currentPuzzle.side;
    }
    return makeBoard(currentPuzzle.fen || "").turn();
  }, [currentPuzzle]);

  const playSound = useCallback(
    (kind) => {
      if (+settings.sound) playChessSound(kind);
    },
    [settings.sound],
  );

  const endRush = useCallback(
    (finalScore) => {
      clearTimeout(replyTimerRef.current);
      setPhase("done");
      setFeedback("");
      if (finalScore > best) {
        setBest(finalScore);
        saveBest(finalScore, accountId);
      }
      if (finalScore > 0) onActivity?.(1);
    },
    [accountId, best, onActivity],
  );

  // Timer countdown
  useEffect(() => {
    if (phase !== "playing") return;
    const t = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          endRush(score);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [phase, score, endRush]);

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
    clearTimeout(replyTimerRef.current);
    const shuffled = [...puzzlePool].sort(() => Math.random() - 0.5);
    setQueue(shuffled);
    setQIdx(0);
    setPly(0);
    setScore(0);
    setStrikes(0);
    setTimeLeft(RUSH_DURATION_SEC);
    setSel(null);
    setBad(null);
    setPromo(null);
    setHistory([]);
    setFeedback("Find the best move!");
    setPhase("playing");
  };

  const advancePuzzle = (nextIdx, curScore, curStrikes) => {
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

  const tryMove = (from, to, promoPiece) => {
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
      <div id="puzzle-rush" className="mx-auto max-w-[760px] px-4 pb-12">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-line bg-bg pb-3.5 pt-6 min-[900px]:pt-12">
          <div className="flex items-center gap-2">
            <SidebarToggleButton
              open={false}
              className={`btn flex w-[38px] items-center justify-center px-0 ${
                sidebarDesktopOpen ? "min-[900px]:hidden" : ""
              }`}
              onClick={onToggleSidebar}
            />
            <h1 className="m-0 text-[1.45rem] font-bold">Puzzle Rush</h1>
          </div>
          <SoundToggleButton soundOn={+settings.sound} onToggle={onToggleSound} />
        </div>

        <div className="mt-6 rounded-lg border border-line bg-surface p-6 text-center">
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
                Strikes: {strikes}/{MAX_STRIKES}
              </div>
            </>
          ) : (
            <>
              <h2 className="m-0 text-[1.35rem] font-bold">
                3 Minutes · 3 Strikes
              </h2>
              <p className="mx-auto mt-2 max-w-[420px] text-[14.5px] text-muted">
                Solve as many tactical puzzles from your notebook as you can
                before time runs out or you hit 3 wrong moves.
              </p>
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
                No puzzles in your notebook yet. Load a puzzle pack or save
                mistakes from Review PGN!
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={onOpenLibrary}
              >
                Open Library packs
              </button>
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
            {formatTime(timeLeft)}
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
            <div className="text-[11px] uppercase text-muted">Time</div>
            <div className="font-mono text-[1.25rem] font-bold">
              {formatTime(timeLeft)}
            </div>
          </div>
          <div className="rounded-lg border border-line bg-bg p-2.5">
            <div className="text-[11px] uppercase text-muted">Strikes</div>
            <div className="text-[1.2rem] font-bold text-blunder">
              {"✕".repeat(strikes)}
              <span className="text-muted">{"·".repeat(MAX_STRIKES - strikes)}</span>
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
              <div key={i} className="flex items-center justify-between px-3 py-1.5">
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
          const { from, to } = promo;
          setPromo(null);
          tryMove(from, to, type);
        }}
        onCancel={() => setPromo(null)}
      />
    </main>
  );
}
