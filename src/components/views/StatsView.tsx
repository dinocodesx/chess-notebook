import { useMemo, useState } from "react";
import type {
  ActivityMap,
  BotArchiveEntry,
  GameItem,
  MoveStatsMap,
  ScoutingGameRecord,
} from "../../types";
import { computeArchiveStats } from "../../lib/bots/botArchive";
import { loadAccountNumber } from "../../lib/browserUtils";
import { loadPuzzleRating } from "../../lib/chess/puzzleUtils";
import { PHASES } from "../../lib/constants";
import { buildHeatmapWeeks, computeStreak } from "../../lib/storage/activity";
import { getDueGames } from "../../lib/storage/review";
import SidebarToggleButton from "../ui/SidebarToggleButton";
import OpeningTreePanel from "./OpeningTreePanel";
import ScoutingReportPanel from "./ScoutingReportPanel";

interface StatsViewProps {
  items: readonly GameItem[];
  botArchive: readonly BotArchiveEntry[];
  activityMap?: ActivityMap;
  moveStats?: MoveStatsMap;
  scoutingRecords?: readonly ScoutingGameRecord[];
  onClearScouting?: () => void;
  nemesisElo?: number;
  dailyGoal?: number;
  accountId: string | null;
  reviewEnabled: boolean;
  sidebarDesktopOpen: boolean;
  onToggleSidebar: () => void;
}

export default function StatsView({
  items,
  botArchive,
  activityMap = {},
  moveStats = {},
  scoutingRecords = [],
  onClearScouting = () => {},
  nemesisElo = 1400,
  dailyGoal = 10,
  accountId,
  reviewEnabled,
  sidebarDesktopOpen,
  onToggleSidebar,
}: StatsViewProps) {
  const [tab, setTab] = useState<"overview" | "scouting" | "tree">("overview");
  const stats = useMemo(() => computeArchiveStats(botArchive), [botArchive]);
  const rushBest = useMemo(
    () => loadAccountNumber("puzzleRushBest", accountId, 0),
    [accountId],
  );
  const puzzleRating = useMemo(
    () => loadPuzzleRating(accountId),
    [accountId],
  );
  const streak = useMemo(() => computeStreak(activityMap), [activityMap]);
  const heatmap = useMemo(
    () => buildHeatmapWeeks(activityMap, 52),
    [activityMap],
  );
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
  const goalPct = Math.min(
    100,
    Math.round((streak.todayCount / Math.max(1, dailyGoal)) * 100),
  );

  const phaseBreakdown = useMemo(() => {
    const counts: Record<string, number> = Object.fromEntries(
      PHASES.map((p) => [p, 0]),
    );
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

  const trendPoints = useMemo(() => {
    const recent = [...botArchive].slice(0, 20).reverse();
    if (recent.length < 2) return null;
    const width = 420;
    const height = 110;
    const minElo = 900;
    const maxElo = 3600;
    const toX = (i: number) => 16 + (i / (recent.length - 1)) * (width - 32);
    const toY = (elo: number) =>
      height -
      16 -
      ((Math.max(minElo, Math.min(maxElo, elo)) - minElo) /
        (maxElo - minElo)) *
        (height - 32);
    const pts = recent.map((g, i) => ({
      x: toX(i),
      y: toY(g.botElo || 1200),
      result: g.result,
      elo: g.botElo,
      botName: g.botName,
    }));
    const line = pts
      .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");
    return { width, height, pts, line };
  }, [botArchive]);

  const cellColor = (count: number) => {
    if (count <= 0) return "var(--bg)";
    if (count < 3) return "color-mix(in srgb, var(--accent) 32%, var(--bg))";
    if (count < 7) return "color-mix(in srgb, var(--accent) 62%, var(--bg))";
    return "var(--accent)";
  };

  return (
    <div id="stats" className="mx-auto max-w-[920px] px-4 pb-12">
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-bg pb-3.5 pt-6 min-[900px]:pt-12">
        <div className="flex items-center gap-2">
          <SidebarToggleButton
            open={false}
            className={`btn flex w-[38px] items-center justify-center px-0 ${
              sidebarDesktopOpen ? "min-[900px]:hidden" : ""
            }`}
            onClick={onToggleSidebar}
          />
          <h1 className="m-0 text-[1.5rem] font-bold">Stats &amp; Progress</h1>
        </div>

        <div
          role="tablist"
          aria-label="Stats sections"
          className="flex gap-1 rounded-lg border border-line bg-surface p-0.5 text-[12.5px]"
        >
          {([
            ["overview", "Overview"],
            ["scouting", "Scouting"],
            ["tree", "Opening Tree"],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`rounded-md border-0 px-3 py-1 font-medium ${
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
      </div>

      {tab === "scouting" ? (
        <ScoutingReportPanel
          records={scoutingRecords}
          botArchive={botArchive}
          items={items}
          moveStats={moveStats}
          onClearScouting={onClearScouting}
        />
      ) : tab === "tree" ? (
        <OpeningTreePanel items={items} />
      ) : (
        <>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-line bg-surface p-4">
          <div className="text-[12px] text-muted">Daily streak</div>
          <div className="mt-1 text-[1.6rem] font-bold text-accent">
            {streak.current}d
          </div>
          <div className="text-[11.5px] text-muted">Best: {streak.longest}d</div>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <div className="text-[12px] text-muted">Bot win rate</div>
          <div className="mt-1 text-[1.6rem] font-bold">
            {winRate !== null ? `${winRate}%` : "—"}
          </div>
          <div className="text-[11.5px] text-muted">
            {stats.wins}W · {stats.draws}D · {stats.losses}L
          </div>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <div className="text-[12px] text-muted">Nemesis Elo</div>
          <div className="mt-1 font-mono text-[1.6rem] font-bold">
            {nemesisElo}
          </div>
          {highestWinElo && (
            <div className="text-[11.5px] text-muted">
              Best win: {highestWinElo}
            </div>
          )}
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <div className="text-[12px] text-muted">Puzzle Rating</div>
          <div className="mt-1 font-mono text-[1.6rem] font-bold">
            {puzzleRating}
          </div>
          <div className="text-[11.5px] text-muted">
            Rush best: {rushBest}
            {reviewEnabled ? ` · ${dueCount} due` : ""}
          </div>
        </div>
      </div>

      <section className="mt-5 rounded-lg border border-line bg-surface p-5">
        <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="m-0 text-[1.05rem] font-bold">
            Daily Goal &amp; Activity
          </h2>
          <span className="text-[12.5px] text-muted">
            Today: <strong className="text-ink">{streak.todayCount}</strong> /{" "}
            {dailyGoal} ({goalPct}%)
          </span>
        </div>

        <div className="mb-4 h-2 overflow-hidden rounded-full border border-line bg-bg">
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-300"
            style={{ width: `${goalPct}%` }}
          />
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="min-w-[680px]">
            <div className="mb-1.5 flex items-end pl-[34px]">
              <div
                className="grid flex-1 gap-[3px]"
                style={{ gridTemplateColumns: "repeat(52, minmax(0, 1fr))" }}
              >
                {heatmap.monthLabels.map((lbl, idx) => (
                  <span
                    key={idx}
                    className="whitespace-nowrap text-[10px] leading-none text-muted"
                  >
                    {lbl}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <div className="grid w-[26px] flex-none grid-rows-7 gap-[3px] text-right text-[10px] leading-none text-muted">
                <span />
                <span className="flex items-center justify-end">Mon</span>
                <span />
                <span className="flex items-center justify-end">Wed</span>
                <span />
                <span className="flex items-center justify-end">Fri</span>
                <span />
              </div>

              <div
                className="grid flex-1 gap-[3px]"
                style={{ gridTemplateColumns: "repeat(52, minmax(0, 1fr))" }}
              >
                {heatmap.columns.map((col, wIdx) => (
                  <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                    {col.map((day) =>
                      day.count < 0 ? (
                        <div key={day.date} className="aspect-square" />
                      ) : (
                        <div
                          key={day.date}
                          title={`${day.date}: ${day.count} ${day.count === 1 ? "activity" : "activities"}`}
                          className="aspect-square rounded-[2.5px] border border-line"
                          style={{ background: cellColor(day.count) }}
                        />
                      ),
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
              <span>Last 12 months</span>
              <div className="flex items-center gap-1">
                <span className="mr-0.5">Less</span>
                {[0, 1, 4, 8].map((n) => (
                  <span
                    key={n}
                    className="inline-block h-[11px] w-[11px] rounded-[2px] border border-line"
                    style={{ background: cellColor(n) }}
                  />
                ))}
                <span className="ml-0.5">More</span>
              </div>
            </div>
          </div>
        </div>
      </section>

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

      <section className="mt-5 rounded-lg border border-line bg-surface p-4">
        <h2 className="m-0 mb-3 text-[1.05rem] font-bold">
          Notebook Breakdown ({items.length} total)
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
        </>
      )}
    </div>
  );
}
