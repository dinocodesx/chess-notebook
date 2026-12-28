import { useCallback, useEffect, useState } from "react";
import type { ChessColor, GameItem, Settings } from "../../types";
import { loadAccountNumber, saveAccountNumber } from "../../lib/browserUtils";
import { playChessSound } from "../../lib/sound";
import SidebarToggleButton from "../ui/SidebarToggleButton";
import SoundToggleButton from "../ui/SoundToggleButton";
import {
  HangingPiecesDrill,
  KnightPathfinderDrill,
  SquareColorDrill,
  VisualizationQuiz,
} from "./BoardVisionModes";

type VisionTab = "coords" | "color" | "hanging" | "knight" | "viz";

const VISION_TABS: ReadonlyArray<readonly [VisionTab, string]> = [
  ["coords", "Coordinates"],
  ["color", "Square Color"],
  ["hanging", "Hanging"],
  ["knight", "Knight Path"],
  ["viz", "Visualize"],
];

const FILES = "abcdefgh";
const DURATION = 60;

function randomSquare(prev = ""): string {
  let sq = prev;
  while (!sq || sq === prev) {
    sq = `${FILES[Math.floor(Math.random() * 8)]}${1 + Math.floor(Math.random() * 8)}`;
  }
  return sq;
}

interface CoordinateTrainerViewProps {
  items?: readonly GameItem[];
  accountId: string | null;
  settings: Settings;
  sidebarDesktopOpen: boolean;
  onToggleSidebar: () => void;
  onToggleSound: () => void;
  onActivity?: (amount: number) => void;
}

export default function CoordinateTrainerView({
  items = [],
  accountId,
  settings,
  sidebarDesktopOpen,
  onToggleSidebar,
  onToggleSound,
  onActivity,
}: CoordinateTrainerViewProps) {
  const [tab, setTab] = useState<VisionTab>("coords");
  const [phase, setPhase] = useState<"idle" | "playing" | "done">("idle");
  const [sidePref, setSidePref] = useState<ChessColor | "random">("w");
  const [flipped, setFlipped] = useState(false);
  const [hideCoords, setHideCoords] = useState(false);
  const [target, setTarget] = useState("e4");
  const [timeLeft, setTimeLeft] = useState(DURATION);
  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(() =>
    loadAccountNumber("coordBest", accountId, 0),
  );
  const [flash, setFlash] = useState<{ sq: string; ok: boolean } | null>(null);

  useEffect(() => {
    setBest(loadAccountNumber("coordBest", accountId, 0));
  }, [accountId]);

  const endRun = useCallback(
    (finalScore: number) => {
      setPhase("done");
      if (finalScore > best) {
        setBest(finalScore);
        saveAccountNumber("coordBest", finalScore, accountId);
      }
      if (finalScore > 0) onActivity?.(1);
    },
    [accountId, best, onActivity],
  );

  useEffect(() => {
    if (phase !== "playing") return;
    const t = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [phase]);

  useEffect(() => {
    if (phase === "playing" && timeLeft === 0) {
      endRun(score);
    }
  }, [phase, timeLeft, score, endRun]);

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

  const handleSquareClick = (sq: string) => {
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

  const sideOptions: ReadonlyArray<readonly [ChessColor | "random", string]> = [
    ["w", "White"],
    ["b", "Black"],
    ["random", "Random"],
  ];

  return (
    <div id="coordinates" className="mx-auto max-w-[920px] px-4 pb-12">
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-bg pb-3.5 pt-6 min-[900px]:pt-12">
        <div className="flex items-center gap-2">
          <SidebarToggleButton
            open={false}
            className={`btn flex w-[38px] items-center justify-center px-0 ${
              sidebarDesktopOpen ? "min-[900px]:hidden" : ""
            }`}
            onClick={onToggleSidebar}
          />
          <h1 className="m-0 text-[1.45rem] font-bold">Board Vision</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Board vision drills"
            className="flex flex-wrap gap-1 rounded-lg border border-line bg-surface p-0.5 text-[12.5px]"
          >
            {VISION_TABS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={`rounded-md border-0 px-2.5 py-1 font-medium ${
                  tab === id
                    ? "bg-elevated text-ink shadow-sm"
                    : "bg-transparent text-muted hover:text-ink"
                }`}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <SoundToggleButton soundOn={+settings.sound} onToggle={onToggleSound} />
        </div>
      </div>

      {tab === "color" ? (
        <SquareColorDrill settings={settings} />
      ) : tab === "hanging" ? (
        <HangingPiecesDrill items={items} settings={settings} />
      ) : tab === "knight" ? (
        <KnightPathfinderDrill settings={settings} />
      ) : tab === "viz" ? (
        <VisualizationQuiz settings={settings} />
      ) : (
      <div className="mt-5 flex flex-wrap items-start justify-center gap-7">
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
                      isFlash && flash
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
              {sideOptions.map(([val, label]) => (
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
      )}
    </div>
  );
}
