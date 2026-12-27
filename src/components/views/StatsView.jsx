import { useMemo } from "react";
import { accountStorageKey } from "../../lib/auth.js";
import { computeArchiveStats } from "../../lib/botArchive.js";
import { PHASES } from "../../lib/constants.js";
import { getDueGames } from "../../lib/review.js";
import SidebarToggleButton from "../ui/SidebarToggleButton.jsx";

function loadRushBest(accountId) {
  try {
    return (
      parseInt(
        localStorage.getItem(accountStorageKey("puzzleRushBest", accountId)) ||
          "0",
        10,
      ) || 0
    );
  } catch {
    return 0;
  }
}

export default function StatsView({
  items,
  botArchive,
  accountId,
  reviewEnabled,
  sidebarDesktopOpen,
  onToggleSidebar,
}) {
  const stats = useMemo(() => computeArchiveStats(botArchive), [botArchive]);
  const rushBest = useMemo(() => loadRushBest(accountId), [accountId]);
  const dueCount = useMemo(
    () => (reviewEnabled ? getDueGames(items).length : 0),
    [items, reviewEnabled],
  );

  const highestWinElo = useMemo(() => {
    const wins = botArchive.filter((g) => g.result === "win");
    if (!wins.length) return null;
    return Math.max(...wins.map((g) => Number(g.botElo) || 0));
  }, [botArchive]);

  const winRate =
    stats.total > 0 ? Math.round((stats.wins / stats.total) * 100) : null;

  const phaseBreakdown = useMemo(() => {
    const counts = Object.fromEntries(PHASES.map((p) => [p, 0]));
    for (const g of items) {
      const k = g.kind || "Games";
      counts[k] = (counts[k] || 0) + 1;
    }
    const max = Math.max(1, ...Object.values(counts));
    return PHASES.map((phase) => ({
      phase,
      count: counts[phase] || 0,
      pct: Math.round(((counts[phase] || 0) / max) * 100),
    }));
  }, [items]);

  // Recent bot Elo trend (oldest -> newest)
  const trendPoints = useMemo(() => {
    const recent = [...botArchive].slice(0, 20).reverse();
    if (recent.length < 2) return null;
    const width = 420;
    const height = 110;
    const minElo = 900;
    const maxElo = 3600;
    const toX = (i) => 16 + (i / (recent.length - 1)) * (width - 32);
    const toY = (elo) =>
      height - 16 - ((Math.max(minElo, Math.min(maxElo, elo)) - minElo) / (maxElo - minElo)) * (height - 32);
    const pts = recent.map((g, i) => ({
      x: toX(i),
      y: toY(g.botElo || 1200),
      result: g.result,
      elo: g.botElo,
      botName: g.botName,
    }));
    const line = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    return { width, height, pts, line };
  }, [botArchive]);

  return (
    <div id="stats" className="mx-auto max-w-[920px] px-4 pb-12">
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-bg pb-3.5 pt-6 min-[900px]:pt-12">
        <SidebarToggleButton
          open={false}
          className={`btn flex w-[38px] items-center justify-center px-0 ${
            sidebarDesktopOpen ? "min-[900px]:hidden" : ""
          }`}
          onClick={onToggleSidebar}
        />
        <h1 className="m-0 text-[1.5rem] font-bold">Stats &amp; Progress</h1>
      </div>

      {/* Overview KPIs */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-line bg-surface p-4">
          <div className="text-[12px] text-muted">Notebook items</div>
          <div className="mt-1 text-[1.6rem] font-bold">{items.length}</div>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <div className="text-[12px] text-muted">Bot win rate</div>
          <div className="mt-1 text-[1.6rem] font-bold text-accent">
            {winRate !== null ? `${winRate}%` : "—"}
          </div>
          <div className="text-[11.5px] text-muted">
            {stats.wins}W · {stats.draws}D · {stats.losses}L
          </div>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <div className="text-[12px] text-muted">Highest bot beaten</div>
          <div className="mt-1 font-mono text-[1.6rem] font-bold">
            {highestWinElo ? `${highestWinElo}` : "—"}
          </div>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <div className="text-[12px] text-muted">Puzzle Rush best</div>
          <div className="mt-1 text-[1.6rem] font-bold">{rushBest}</div>
          {reviewEnabled && (
            <div className="text-[11.5px] text-muted">{dueCount} due today</div>
          )}
        </div>
      </div>

      {/* Bot game history chart */}
      <section className="mt-5 rounded-lg border border-line bg-surface p-4">
        <h2 className="m-0 mb-3 text-[1.05rem] font-bold">
          Recent Bot Matches (Elo faced)
        </h2>
        {trendPoints ? (
          <>
            <svg
              viewBox={`0 0 ${trendPoints.width} ${trendPoints.height}`}
              className="block h-[130px] w-full rounded bg-bg"
              role="img"
              aria-label="Recent bot Elo history"
            >
              {[1000, 2000, 3000].map((level) => {
                const y =
                  trendPoints.height -
                  16 -
                  ((level - 900) / (3600 - 900)) * (trendPoints.height - 32);
                return (
                  <g key={level}>
                    <line
                      x1="12"
                      y1={y}
                      x2={trendPoints.width - 12}
                      y2={y}
                      stroke="var(--line)"
                      strokeDasharray="3 3"
                    />
                    <text
                      x="14"
                      y={y - 3}
                      fill="var(--ink-muted)"
                      fontSize="9"
                    >
                      {level}
                    </text>
                  </g>
                );
              })}
              <polyline
                points={trendPoints.line}
                fill="none"
                stroke="var(--line-strong)"
                strokeWidth="1.8"
              />
              {trendPoints.pts.map((p, idx) => (
                <circle
                  key={idx}
                  cx={p.x}
                  cy={p.y}
                  r="4"
                  fill={
                    p.result === "win"
                      ? "var(--good)"
                      : p.result === "loss"
                        ? "var(--blunder)"
                        : "var(--ink-muted)"
                  }
                  stroke="var(--bg)"
                  strokeWidth="1.2"
                >
                  <title>
                    {p.result.toUpperCase()} vs {p.botName} ({p.elo})
                  </title>
                </circle>
              ))}
            </svg>
            <div className="mt-2 flex gap-4 text-[12px] text-muted">
              <span style={{ color: "var(--good)" }}>● Win</span>
              <span>● Draw</span>
              <span style={{ color: "var(--blunder)" }}>● Loss</span>
            </div>
          </>
        ) : (
          <p className="m-0 text-[13.5px] text-muted">
            Play at least 2 games against bots to see your Elo progress chart.
          </p>
        )}
      </section>

      {/* Notebook section breakdown */}
      <section className="mt-5 rounded-lg border border-line bg-surface p-4">
        <h2 className="m-0 mb-3 text-[1.05rem] font-bold">
          Notebook Breakdown
        </h2>
        <div className="grid gap-2.5">
          {phaseBreakdown.map((row) => (
            <div key={row.phase} className="grid gap-1 text-[13px]">
              <div className="flex justify-between">
                <span>{row.phase}</span>
                <span className="font-mono text-muted">{row.count}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-bg">
                <div
                  className="h-full rounded-full bg-accent transition-[width] duration-300"
                  style={{ width: `${row.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
