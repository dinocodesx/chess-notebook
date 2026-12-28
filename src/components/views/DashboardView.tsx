import { useMemo } from "react";
import type {
  AccountSummary,
  ActivityMap,
  BotArchiveEntry,
  GameItem,
  MoveStatsMap,
  NavigateOptions,
  PluginMap,
  Screen,
} from "../../types";
import { computeArchiveStats } from "../../lib/bots/botArchive";
import { loadAccountNumber } from "../../lib/browserUtils";
import { MAX_PINNED_GAMES, PHASES } from "../../lib/constants";
import { isPluginEnabled } from "../../lib/plugins";
import { computeStreak } from "../../lib/storage/activity";
import { computeMasterySummary } from "../../lib/storage/moveStats";
import { getDueGames, isDueForReview } from "../../lib/storage/review";
import PinIcon from "../ui/PinIcon";
import SidebarToggleButton from "../ui/SidebarToggleButton";

type ActionIconName =
  | "practice"
  | "library"
  | "bots"
  | "analyze"
  | "rush"
  | "endgames"
  | "guess"
  | "coords"
  | "stats";

function ActionIcon({ name }: { name: ActionIconName }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className: "flex-none",
  };

  switch (name) {
    case "practice":
      return (
        <svg {...common}>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case "library":
      return (
        <svg {...common}>
          <path d="M4 19V5a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
        </svg>
      );
    case "bots":
      return (
        <svg {...common}>
          <rect x="4" y="8" width="16" height="12" rx="2" />
          <path d="M12 4v4M9 13h.01M15 13h.01M9 17h6" />
        </svg>
      );
    case "analyze":
      return (
        <svg {...common}>
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
      );
    case "rush":
      return (
        <svg {...common}>
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
      );
    case "endgames":
      return (
        <svg {...common}>
          <path d="M12 2L9 7h6l-3-5zM9 7l-1 10h8L15 7M6 21h12M7 17h10" />
        </svg>
      );
    case "guess":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9a2.5 2.5 0 0 1 4.9.8c0 1.7-2.4 2.2-2.4 3.7" />
          <circle cx="12" cy="17" r="0.7" fill="currentColor" stroke="none" />
        </svg>
      );
    case "coords":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <line x1="12" y1="3" x2="12" y2="21" />
          <line x1="3" y1="12" x2="21" y2="12" />
        </svg>
      );
    case "stats":
      return (
        <svg {...common}>
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      );
  }
}

interface QuickAction {
  id: ActionIconName;
  title: string;
  description: string;
  onClick: () => void;
  always?: boolean;
}

interface DashboardViewProps {
  activeUser: AccountSummary | null;
  items: readonly GameItem[];
  phaseCounts: Record<string, number>;
  pinnedGames?: readonly string[];
  groupCounts?: Record<string, number>;
  groupKinds?: Record<string, string>;
  botArchive: readonly BotArchiveEntry[];
  activityMap?: ActivityMap;
  moveStats?: MoveStatsMap;
  nemesisElo?: number;
  dailyGoal?: number;
  accountId: string | null;
  reviewEnabled: boolean;
  plugins: PluginMap;
  showReminder: boolean;
  sidebarDesktopOpen: boolean;
  onToggleSidebar: () => void;
  onNewGame: () => void;
  onNavigate: (target: Screen, opts?: NavigateOptions) => void;
  onStartReviewQueue?: (mode: "due" | "problems") => void;
  onExport: () => void;
}

export default function DashboardView({
  activeUser,
  items,
  phaseCounts,
  pinnedGames = [],
  groupCounts = {},
  groupKinds = {},
  botArchive,
  activityMap = {},
  moveStats = {},
  nemesisElo = 1400,
  dailyGoal = 10,
  accountId,
  reviewEnabled,
  plugins,
  showReminder,
  sidebarDesktopOpen,
  onToggleSidebar,
  onNewGame,
  onNavigate,
  onStartReviewQueue,
  onExport,
}: DashboardViewProps) {
  const streak = useMemo(() => computeStreak(activityMap), [activityMap]);
  const botStats = useMemo(() => computeArchiveStats(botArchive), [botArchive]);
  const mastery = useMemo(() => computeMasterySummary(moveStats), [moveStats]);
  const rushBest = useMemo(
    () => loadAccountNumber("puzzleRushBest", accountId, 0),
    [accountId],
  );
  const dueCount = useMemo(
    () => (reviewEnabled ? getDueGames(items).length : 0),
    [items, reviewEnabled],
  );
  const dueByGroup = useMemo(() => {
    if (!reviewEnabled || !pinnedGames.length) return {} as Record<string, number>;
    const counts: Record<string, number> = {};
    for (const g of items) {
      if (isDueForReview(g)) counts[g.name] = (counts[g.name] || 0) + 1;
    }
    return counts;
  }, [items, reviewEnabled, pinnedGames.length]);

  const goalPct = Math.min(
    100,
    Math.round((streak.todayCount / Math.max(1, dailyGoal)) * 100),
  );
  const winRate =
    botStats.total > 0
      ? Math.round((botStats.wins / botStats.total) * 100)
      : null;

  const allQuickActions: QuickAction[] = [
    ...(onStartReviewQueue && dueCount > 0
      ? [
          {
            id: "practice" as ActionIconName,
            title: "Start due review queue",
            description: `Drill all ${dueCount} due line${dueCount === 1 ? "" : "s"} back-to-back.`,
            onClick: () => onStartReviewQueue("due"),
            always: true,
          },
        ]
      : []),
    ...(onStartReviewQueue && mastery.problemCount > 0
      ? [
          {
            id: "rush" as ActionIconName,
            title: "Drill problem moves",
            description: `${mastery.problemCount} missed position${mastery.problemCount === 1 ? "" : "s"} (${mastery.leechCount} leech${mastery.leechCount === 1 ? "" : "es"}).`,
            onClick: () => onStartReviewQueue("problems"),
            always: true,
          },
        ]
      : []),
    {
      id: "practice",
      title: dueCount > 0 ? "Review due lines" : "Practice",
      description:
        dueCount > 0
          ? `${dueCount} variation${dueCount === 1 ? "" : "s"} due for review.`
          : items.length > 0
            ? `Drill your ${items.length} saved variation${items.length === 1 ? "" : "s"}.`
            : "Browse and drill your saved lines.",
      onClick: () =>
        onNavigate("notebook", {
          filter: dueCount > 0 ? "due" : "all",
          phase: "",
        }),
      always: true,
    },
    {
      id: "library",
      title: "Library packs",
      description: "Load curated openings, endgames, puzzles, and classics.",
      onClick: () => onNavigate("library"),
      always: true,
    },
    {
      id: "bots",
      title: "Play vs Bots",
      description: "Spar offline against personalities or Stockfish 19.",
      onClick: () => onNavigate("bots"),
    },
    {
      id: "analyze",
      title: "Analyze",
      description: "Review Chess.com / Lichess games or any FEN position.",
      onClick: () => onNavigate("analyze"),
    },
    {
      id: "rush",
      title: "Puzzle Rush",
      description: "Test tactical speed against your notebook puzzles.",
      onClick: () => onNavigate("rush"),
    },
    {
      id: "endgames",
      title: "Endgames",
      description: "Practice winning and holding key endgame positions.",
      onClick: () => onNavigate("endgames"),
    },
    {
      id: "guess",
      title: "Guess the Move",
      description: "Step through master games and find the best moves.",
      onClick: () => onNavigate("guess"),
    },
    {
      id: "coords",
      title: "Coordinates",
      description: "Build instant board square recognition.",
      onClick: () => onNavigate("coords"),
    },
  ];
  const quickActions = allQuickActions.filter(
    (a) => a.always || isPluginEnabled(plugins, a.id),
  );

  return (
    <div id="home" className="mx-auto max-w-[920px] px-4 pb-12">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-line bg-bg pb-3.5 pt-6 min-[900px]:pt-12">
        <div className="flex min-w-0 items-center gap-2">
          <SidebarToggleButton
            open={false}
            className={`btn flex w-[38px] flex-none items-center justify-center px-0 ${
              sidebarDesktopOpen ? "min-[900px]:hidden" : ""
            }`}
            onClick={onToggleSidebar}
          />
          <h1 className="m-0 truncate text-[1.5rem] font-bold">Home</h1>
        </div>
        <button
          type="button"
          className="btn btn-primary whitespace-nowrap text-[13.5px]"
          onClick={onNewGame}
        >
          + New game
        </button>
      </div>

      {showReminder && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-[13px]">
          <span>Time for a backup of your saved games.</span>
          <button
            type="button"
            className="btn min-h-[32px] px-3 py-1 text-[12.5px]"
            onClick={onExport}
          >
            Export all games
          </button>
        </div>
      )}

      <section className="mt-5 rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="m-0 text-[1.25rem] font-bold">
              Welcome back{activeUser?.username ? `, ${activeUser.username}` : ""}
            </h2>
            <p className="m-0 mt-1 text-[13.5px] text-muted">
              {items.length > 0
                ? `${items.length} variation${items.length === 1 ? "" : "s"} in your practice notebook${
                    reviewEnabled ? ` · ${dueCount} due today` : ""
                  }`
                : "Start by creating a game or loading a pack from Library packs."}
            </p>
          </div>
          <span className="text-[12.5px] text-muted">
            Today: <strong className="text-ink">{streak.todayCount}</strong> /{" "}
            {dailyGoal} ({goalPct}%)
          </span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full border border-line bg-bg">
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-300"
            style={{ width: `${goalPct}%` }}
          />
        </div>
      </section>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-line bg-surface p-4">
          <div className="text-[12px] text-muted">Daily streak</div>
          <div className="mt-1 text-[1.5rem] font-bold text-accent">
            {streak.current}d
          </div>
          <div className="text-[11.5px] text-muted">Best: {streak.longest}d</div>
        </div>

        <button
          type="button"
          className="cursor-pointer rounded-lg border border-line bg-surface p-4 text-left transition-colors hover:border-line-strong hover:bg-elevated"
          onClick={() =>
            onNavigate("notebook", {
              filter: reviewEnabled && dueCount > 0 ? "due" : "all",
              phase: "",
            })
          }
        >
          <div className="text-[12px] text-muted">
            {reviewEnabled ? "Due for review" : "Saved lines"}
          </div>
          <div className="mt-1 text-[1.5rem] font-bold text-ink">
            {reviewEnabled ? dueCount : items.length}
          </div>
          <div className="text-[11.5px] text-muted">
            {reviewEnabled ? `${items.length} total saved` : "Open practice"}
          </div>
        </button>

        <div className="rounded-lg border border-line bg-surface p-4">
          <div className="text-[12px] text-muted">Bot win rate</div>
          <div className="mt-1 text-[1.5rem] font-bold">
            {winRate !== null ? `${winRate}%` : "—"}
          </div>
          <div className="text-[11.5px] text-muted">
            {botStats.wins}W · {botStats.draws}D · {botStats.losses}L
          </div>
        </div>

        <div className="rounded-lg border border-line bg-surface p-4">
          <div className="text-[12px] text-muted">
            {mastery.totalTracked > 0 ? "Mastery" : "Puzzle Rush best"}
          </div>
          <div className="mt-1 text-[1.5rem] font-bold">
            {mastery.totalTracked > 0 ? `${mastery.masteryPct}%` : rushBest}
          </div>
          <div className="text-[11.5px] text-muted">
            {mastery.totalTracked > 0
              ? `${mastery.leechCount} leech${mastery.leechCount === 1 ? "" : "es"} · Rush ${rushBest}`
              : `Nemesis Elo: ${nemesisElo}`}
          </div>
        </div>
      </div>

      {pinnedGames.length > 0 && (
        <section className="mt-6">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h2 className="m-0 flex items-center gap-2 text-[1.05rem] font-bold">
              <span>Pinned games</span>
              <span className="text-[12.5px] font-medium tabular-nums text-muted">
                {pinnedGames.length}/{MAX_PINNED_GAMES}
              </span>
            </h2>
            <button
              type="button"
              className="cursor-pointer border-0 bg-transparent p-0 text-[12.5px] font-medium text-muted hover:text-ink"
              onClick={() => onNavigate("settings")}
            >
              Manage →
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {pinnedGames.map((name) => {
              const count = groupCounts[name] || 0;
              const kind = groupKinds[name] || "Games";
              const groupDue = dueByGroup[name] || 0;
              return (
                <button
                  key={name}
                  type="button"
                  title={name}
                  className="group flex cursor-pointer flex-col items-start gap-2 rounded-lg border border-line bg-surface p-3.5 text-left transition-colors hover:border-line-strong hover:bg-elevated"
                  onClick={() =>
                    onNavigate("notebook", {
                      filter: "all",
                      phase: "",
                      group: name,
                    })
                  }
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <PinIcon filled size={14} className="text-accent" />
                    {groupDue > 0 && (
                      <span className="rounded border border-inaccuracy px-1.5 py-0.5 text-[10.5px] font-medium text-inaccuracy">
                        {groupDue} due
                      </span>
                    )}
                  </div>
                  <div className="w-full min-w-0">
                    <div className="truncate text-[14px] font-bold text-ink group-hover:underline group-hover:underline-offset-4">
                      {name}
                    </div>
                    <div className="mt-0.5 truncate text-[12px] text-muted">
                      {count} {count === 1 ? "variation" : "variations"} ·{" "}
                      {kind}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section className="mt-6">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h2 className="m-0 text-[1.05rem] font-bold">Jump in</h2>
          {isPluginEnabled(plugins, "stats") && (
            <button
              type="button"
              className="flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-[12.5px] font-medium text-muted hover:text-ink"
              onClick={() => onNavigate("stats")}
            >
              <ActionIcon name="stats" />
              <span>View stats</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quickActions.map((action) => (
            <button
              key={action.id}
              type="button"
              className="group flex cursor-pointer flex-col items-start gap-2 rounded-lg border border-line bg-surface p-4 text-left transition-colors hover:border-line-strong hover:bg-elevated"
              onClick={action.onClick}
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-md border border-line bg-elevated text-ink transition-colors group-hover:border-line-strong">
                <ActionIcon name={action.id} />
              </span>
              <div>
                <div className="text-[14.5px] font-bold text-ink">
                  {action.title}
                </div>
                <p className="m-0 mt-0.5 text-[12.5px] leading-snug text-muted">
                  {action.description}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h2 className="m-0 text-[1.05rem] font-bold">Practice sections</h2>
          <button
            type="button"
            className="cursor-pointer border-0 bg-transparent p-0 text-[12.5px] font-medium text-muted hover:text-ink"
            onClick={() => onNavigate("notebook", { filter: "all", phase: "" })}
          >
            All games →
          </button>
        </div>

        {items.length > 0 ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {PHASES.map((phase) => {
              const count = phaseCounts[phase] || 0;
              return (
                <button
                  key={phase}
                  type="button"
                  className="flex cursor-pointer flex-col items-start rounded-lg border border-line bg-surface px-3.5 py-3 text-left transition-colors hover:border-line-strong hover:bg-elevated"
                  onClick={() =>
                    onNavigate("notebook", { filter: "all", phase })
                  }
                >
                  <span className="text-[13.5px] font-semibold text-ink">
                    {phase}
                  </span>
                  <span className="mt-0.5 font-mono text-[12px] text-muted">
                    {count} {count === 1 ? "line" : "lines"}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-4">
            <p className="m-0 text-[13.5px] text-muted">
              No games saved yet. Load a ready-made pack or record your first
              game.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-primary text-[13px]"
                onClick={() => onNavigate("library")}
              >
                Library packs
              </button>
              <button
                type="button"
                className="btn text-[13px]"
                onClick={onNewGame}
              >
                + New game
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
