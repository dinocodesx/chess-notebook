import { useCallback, useEffect, useState } from "react";
import { accountStorageKey } from "../../lib/auth.js";
import { playChessSound } from "../../lib/sound.js";
import SidebarToggleButton from "../ui/SidebarToggleButton.jsx";
import SoundToggleButton from "../ui/SoundToggleButton.jsx";

const FILES = "abcdefgh";
const DURATION = 60;

function randomSquare(prev = "") {
  let sq = prev;
  while (!sq || sq === prev) {
    sq = `${FILES[Math.floor(Math.random() * 8)]}${1 + Math.floor(Math.random() * 8)}`;
  }
  return sq;
}

function loadBest(accountId) {
  try {
    return (
      parseInt(
        localStorage.getItem(accountStorageKey("coordBest", accountId)) || "0",
        10,
      ) || 0
    );
  } catch {
    return 0;
  }
}

function saveBest(val, accountId) {
  try {
    localStorage.setItem(accountStorageKey("coordBest", accountId), String(val));
  } catch {
    // ignore
  }
}

export default function CoordinateTrainerView({
  accountId,
  settings,
  sidebarDesktopOpen,
  onToggleSidebar,
  onToggleSound,
  onActivity,
}) {
  const [phase, setPhase] = useState("idle"); // 'idle' | 'playing' | 'done'
  const [sidePref, setSidePref] = useState("w"); // 'w' | 'b' | 'random'
  const [flipped, setFlipped] = useState(false);
  const [hideCoords, setHideCoords] = useState(false);
  const [target, setTarget] = useState("e4");
  const [timeLeft, setTimeLeft] = useState(DURATION);
  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(() => loadBest(accountId));
  const [flash, setFlash] = useState(null); // { sq, ok }

  useEffect(() => {
    setBest(loadBest(accountId));
  }, [accountId]);

  const endRun = useCallback(
    (finalScore) => {
      setPhase("done");
      if (finalScore > best) {
        setBest(finalScore);
        saveBest(finalScore, accountId);
      }
      if (finalScore > 0) onActivity?.(1);
    },
    [accountId, best, onActivity],
  );

  useEffect(() => {
    if (phase !== "playing") return;
    const t = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          endRun(score);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [phase, score, endRun]);

  const start = () => {
    const isBlack =
      sidePref === "random" ? Math.random() < 0.5 : sidePref === "b";
    setFlipped(isBlack);
    setTarget(randomSquare());
    setTimeLeft(DURATION);
    setScore(0);
    setMisses(0);
    setStreak(0);
    setFlash(null);
    setPhase("playing");
  };

  const handleSquareClick = (sq) => {
    if (phase !== "playing") return;
    const ok = sq === target;
    setFlash({ sq, ok });
    setTimeout(() => setFlash(null), 260);
    if (ok) {
      if (+settings.sound) playChessSound("move");
      setScore((s) => s + 1);
      setStreak((st) => st + 1);
      setTarget((prev) => randomSquare(prev));
    } else {
      if (+settings.sound) playChessSound("wrong");
      setMisses((m) => m + 1);
      setStreak(0);
    }
  };

  const accuracy =
    score + misses > 0 ? Math.round((score / (score + misses)) * 100) : 100;

  return (
    <div id="coordinates" className="mx-auto max-w-[920px] px-4 pb-12">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-line bg-bg pb-3.5 pt-6 min-[900px]:pt-12">
        <div className="flex items-center gap-2">
          <SidebarToggleButton
            open={false}
            className={`btn flex w-[38px] items-center justify-center px-0 ${
              sidebarDesktopOpen ? "min-[900px]:hidden" : ""
            }`}
            onClick={onToggleSidebar}
          />
          <h1 className="m-0 text-[1.45rem] font-bold">Coordinate Trainer</h1>
        </div>
        <SoundToggleButton soundOn={+settings.sound} onToggle={onToggleSound} />
      </div>

      <div className="mt-5 flex flex-wrap items-start justify-center gap-7">
        {/* Interactive bare chessboard */}
        <div className="relative">
          <div
            className={`grid grid-cols-[24px_auto] gap-1 text-[16px] leading-none ${
              hideCoords ? "nocoords" : ""
            }`}
          >
            <div className="board-coords grid grid-rows-8 items-center text-center text-muted">
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i}>{flipped ? i + 1 : 8 - i}</div>
              ))}
            </div>
            <div className="board-grid play-board">
              {Array.from({ length: 64 }, (_, i) => {
                const j = flipped ? 63 - i : i;
                const r = j >> 3;
                const f = j % 8;
                const sq = `${FILES[f]}${8 - r}`;
                const isDark = (r + f) % 2 === 1;
                const isFlash = flash?.sq === sq;
                return (
                  <button
                    key={sq}
                    type="button"
                    aria-label={sq}
                    className={`sq${isDark ? " d" : ""}`}
                    style={
                      isFlash
                        ? {
                            background: flash.ok
                              ? "var(--good)"
                              : "var(--blunder)",
                          }
                        : undefined
                    }
                    onClick={() => handleSquareClick(sq)}
                  />
                );
              })}
              {phase === "playing" && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="rounded-xl bg-black/55 px-6 py-2 font-mono text-[3.5rem] font-bold tracking-wide text-[#eeeeee] backdrop-blur-[2px]">
                    {target}
                  </span>
                </div>
              )}
            </div>
            <div className="board-coords col-start-2 grid grid-cols-8 text-center text-muted">
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i}>{FILES[flipped ? 7 - i : i]}</div>
              ))}
            </div>
          </div>
        </div>

        {/* Control panel */}
        <aside className="w-[min(92vw,320px)] rounded-xl border border-line bg-surface p-5">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border border-line bg-bg p-2.5">
              <div className="text-[11px] uppercase text-muted">Score</div>
              <div className="text-[1.5rem] font-bold text-accent">{score}</div>
            </div>
            <div className="rounded-lg border border-line bg-bg p-2.5">
              <div className="text-[11px] uppercase text-muted">Time</div>
              <div className="font-mono text-[1.4rem] font-bold">
                {timeLeft}s
              </div>
            </div>
            <div className="rounded-lg border border-line bg-bg p-2.5">
              <div className="text-[11px] uppercase text-muted">Best</div>
              <div className="text-[1.5rem] font-bold">{best}</div>
            </div>
          </div>

          {phase === "done" && (
            <div className="mt-4 rounded-lg border border-line bg-bg p-3 text-center text-[13.5px]">
              <div className="font-bold">Round complete!</div>
              <div className="mt-1 text-muted">
                {score} hits · {misses} misses · {accuracy}% accuracy
              </div>
            </div>
          )}

          {phase === "playing" && (
            <div className="mt-4 rounded-lg border border-line bg-bg p-3 text-center text-[13px] text-muted">
              Click <strong className="font-mono text-ink">{target}</strong> ·{" "}
              Streak: <strong className="text-ink">{streak}</strong>
            </div>
          )}

          <div className="mt-4 grid gap-3 text-[13.5px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted">Side:</span>
              {[
                ["w", "White"],
                ["b", "Black"],
                ["random", "Random"],
              ].map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  disabled={phase === "playing"}
                  className={`btn min-h-[32px] px-2.5 py-1 text-[12.5px]${
                    sidePref === val ? " btn-primary" : ""
                  }`}
                  onClick={() => setSidePref(val)}
                >
                  {label}
                </button>
              ))}
            </div>

            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                className="h-4 w-4 accent-accent"
                checked={hideCoords}
                onChange={(e) => setHideCoords(e.target.checked)}
              />
              <span>Hide labels (hard mode)</span>
            </label>

            {phase === "playing" ? (
              <button
                type="button"
                className="btn w-full"
                onClick={() => endRun(score)}
              >
                End round
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary w-full text-[15px]"
                onClick={start}
              >
                {phase === "done" ? "Play again" : "Start 60s drill"}
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
