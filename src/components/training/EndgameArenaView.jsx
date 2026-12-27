import { useEffect, useMemo, useState } from "react";
import {
  formatWeeklyCountdown,
  getWeeklyEndgameSchedule,
  selectWeeklyEndgames,
} from "../../lib/data/endgames.js";
import SidebarToggleButton from "../ui/SidebarToggleButton.jsx";

export default function EndgameArenaView({
  items = [],
  botsEnabled = true,
  sidebarDesktopOpen,
  onToggleSidebar,
  onStartEndgame,
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Tick timer so countdown stays accurate and rolls over automatically at Monday 12:00 AM
  useEffect(() => {
    const schedule = getWeeklyEndgameSchedule(new Date(nowMs));
    const stepMs = schedule.msUntilReset < 3600_000 ? 1000 : 30_000;
    const t = setTimeout(() => setNowMs(Date.now()), stepMs);
    return () => clearTimeout(t);
  }, [nowMs]);

  const schedule = getWeeklyEndgameSchedule(new Date(nowMs));
  const { challenges, poolSize } = useMemo(
    () => selectWeeklyEndgames(items, new Date(schedule.weekStart.getTime())),
    // Only recompute when the Monday weekKey or notebook items change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, schedule.weekKey],
  );

  const weekLabel = schedule.weekStart.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

  return (
    <div id="endgames" className="mx-auto max-w-[1040px] px-4 pb-12">
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-bg pb-3.5 pt-6 min-[900px]:pt-12">
        <div className="flex items-center gap-2">
          <SidebarToggleButton
            open={false}
            className={`btn flex w-[38px] items-center justify-center px-0 ${
              sidebarDesktopOpen ? "min-[900px]:hidden" : ""
            }`}
            onClick={onToggleSidebar}
          />
          <h1 className="m-0 text-[1.45rem] font-bold">
            Endgame Sparring Arena
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-[12px]">
          <span className="font-semibold text-ink">Week of {weekLabel}</span>
          <span className="text-muted">·</span>
          <span className="text-muted">
            New 12 in{" "}
            <strong className="font-mono text-accent">
              {formatWeeklyCountdown(schedule.msUntilReset)}
            </strong>
          </span>
        </div>
      </div>

      <p className="mt-4 max-w-[700px] text-[14px] text-muted">
        12 weekly endgame challenges directly against Stockfish 19. Every{" "}
        <strong className="text-ink">Monday at 12:00 AM</strong>, the old 12
        rotate out and 12 new challenges arrive
        {poolSize >= 24 ? ` (rotating through ${poolSize} positions).` : "."}
      </p>

      {!botsEnabled && (
        <div className="mt-3 rounded-lg border border-line bg-surface px-3.5 py-2.5 text-[13px] text-muted">
          Sparring requires the <strong className="text-ink">Play vs Bots</strong>{" "}
          plugin. Enable it in Settings → Tool plugins to start a challenge.
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {challenges.map((eg) => (
          <div
            key={eg.id}
            role="button"
            tabIndex={0}
            className="group flex cursor-pointer flex-col justify-between rounded-lg border border-line bg-surface p-4 text-left transition-colors hover:border-line-strong hover:bg-elevated focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={() => onStartEndgame(eg)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onStartEndgame(eg);
              }
            }}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="m-0 line-clamp-2 text-[15px] font-bold leading-snug text-ink">
                  {eg.title}
                </h3>
                <span
                  className="flex-none rounded border px-2 py-0.5 text-[11px] font-semibold uppercase"
                  style={{
                    color: eg.goal === "win" ? "var(--good)" : "var(--info)",
                    borderColor:
                      eg.goal === "win" ? "var(--good)" : "var(--info)",
                  }}
                >
                  {eg.goal}
                </span>
              </div>
              <div className="mt-1.5 text-[12px] text-muted">
                {eg.category} · Play {eg.side === "w" ? "White" : "Black"} ·{" "}
                Target ≤ {eg.targetMoves} moves
              </div>
              <p className="m-0 mt-3 line-clamp-3 text-[13px] leading-relaxed text-muted">
                {eg.tip}
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
              <span className="text-[12px] text-muted">vs Stockfish Max</span>
              <span className="text-[13px] font-semibold text-accent group-hover:underline group-hover:underline-offset-4">
                Spar →
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
