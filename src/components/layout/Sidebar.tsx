import { useEffect, type RefObject } from "react";
import type {
  AccountSummary,
  HomeFilter,
  NavigateOptions,
  Phase,
  PluginMap,
  Screen,
  ToolPluginId,
} from "../../types";
import { MAX_PINNED_GAMES, PHASES } from "../../lib/constants";
import { isPluginEnabled, TOOL_PLUGIN_GROUPS } from "../../lib/plugins";
import BrandLogo from "../ui/BrandLogo";
import PinIcon from "../ui/PinIcon";
import SidebarToggleButton from "../ui/SidebarToggleButton";

type NavIconName =
  | "home"
  | "all"
  | "bookmarks"
  | "due"
  | "library"
  | "user"
  | "settings"
  | Phase
  | ToolPluginId;

function NavIcon({ name }: { name: NavIconName }) {
  const common = {
    width: 16,
    height: 16,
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
    case "home":
      return (
        <svg {...common}>
          <path d="M3 10.5L12 3l9 7.5" />
          <path d="M5 9.5V20h14V9.5" />
          <path d="M9.5 20v-6h5v6" />
        </svg>
      );
    case "all":
      return (
        <svg {...common}>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case "bookmarks":
      return (
        <svg {...common}>
          <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
        </svg>
      );
    case "Games":
      return (
        <svg {...common}>
          <path d="M8 21h8M12 17v4M7 4h10l-1 8a4 4 0 0 1-8 0L7 4z" />
          <path d="M7 6H4a2 2 0 0 0 2 4h1M17 6h3a2 2 0 0 1-2 4h-1" />
        </svg>
      );
    case "Opening":
      return (
        <svg {...common}>
          <path d="M4 19V5l8 7 8-7v14" />
        </svg>
      );
    case "Middlegame":
      return (
        <svg {...common}>
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      );
    case "Endgame":
      return (
        <svg {...common}>
          <path d="M5 20h14M12 4v12M8 8h8" />
        </svg>
      );
    case "Puzzle":
      return (
        <svg {...common}>
          <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z" />
        </svg>
      );
    case "due":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <polyline points="12 7 12 12 15 15" />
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
    case "rush":
      return (
        <svg {...common}>
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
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
    case "pgn":
      return (
        <svg {...common}>
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
      );
    case "fen":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
        </svg>
      );
    case "library":
      return (
        <svg {...common}>
          <path d="M4 19V5a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
        </svg>
      );
    case "user":
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 .99-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51.99H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      );
  }
}

interface SidebarProps {
  activeScreen: Screen;
  homeFilter: HomeFilter;
  phaseFilter: Phase | "";
  activeGroup: string | null;
  pinnedGames?: readonly string[];
  groupCounts?: Record<string, number>;
  phaseCounts: Record<string, number>;
  totalCount: number;
  bookmarkCount?: number;
  dueCount: number;
  problemCount?: number;
  reviewEnabled: boolean;
  onStartReviewQueue?: (mode: "due" | "problems") => void;
  plugins: PluginMap;
  activeUser: AccountSummary | null;
  searchQuery: string;
  searchInputRef: RefObject<HTMLInputElement | null>;
  desktopOpen: boolean;
  mobileOpen: boolean;
  onSearchChange: (val: string) => void;
  onTogglePin: (name: string) => void;
  onToggleDesktop: () => void;
  onCloseMobile: () => void;
  onNewGame: () => void;
  onNavigate: (target: Screen, opts?: NavigateOptions) => void;
}

export default function Sidebar({
  activeScreen,
  homeFilter,
  phaseFilter,
  activeGroup,
  pinnedGames = [],
  groupCounts = {},
  phaseCounts,
  totalCount,
  bookmarkCount = 0,
  dueCount,
  problemCount = 0,
  reviewEnabled,
  onStartReviewQueue,
  plugins,
  activeUser,
  searchQuery,
  searchInputRef,
  desktopOpen,
  mobileOpen,
  onSearchChange,
  onTogglePin,
  onToggleDesktop,
  onCloseMobile,
  onNewGame,
  onNavigate,
}: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onCloseMobile]);

  const itemClass = (isActive: boolean, isMobileDrawer = false) =>
    `flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border-0 px-2.5 text-left font-medium transition-colors ${
      isMobileDrawer ? "py-1 text-[13px]" : "py-1.5 text-[13.5px]"
    } ${
      isActive
        ? "bg-elevated text-ink shadow-[inset_3px_0_0_var(--accent)]"
        : "bg-transparent text-muted hover:bg-hover hover:text-ink"
    }`;

  const go = (target: Screen, opts: NavigateOptions = {}) => {
    onNavigate(target, opts);
    onCloseMobile();
  };

  const isPinnedActive =
    activeScreen === "notebook" &&
    !!activeGroup &&
    pinnedGames.includes(activeGroup);

  const renderContent = (isMobileDrawer: boolean) => (
    <div
      className={`flex h-full flex-col px-3 ${
        isMobileDrawer
          ? "gap-2.5 pb-[calc(10px+env(safe-area-inset-bottom,0px))] pt-3"
          : "gap-4 py-4"
      }`}
    >
      <div className="flex items-center justify-between gap-2 px-0.5">
        <button
          type="button"
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md border-0 bg-transparent px-1 py-1 text-left text-ink"
          aria-label="Chesstard home"
          onClick={() => go("home")}
        >
          <BrandLogo size={26} className="flex-none" />
          <span className="truncate text-[1.08rem] font-bold tracking-[-0.015em]">
            Chesstard
          </span>
        </button>
        {isMobileDrawer ? (
          <button
            type="button"
            aria-label="Close sidebar"
            className="flex h-8 w-8 flex-none cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-ink hover:bg-line"
            onClick={onCloseMobile}
          >
            ✕
          </button>
        ) : (
          <SidebarToggleButton
            open
            className="flex h-8 w-8 flex-none cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-ink opacity-70 hover:bg-line hover:opacity-100"
            onClick={onToggleDesktop}
          />
        )}
      </div>

      <div className="relative">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 opacity-50"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-4.35-4.35" />
        </svg>
        <input
          ref={isMobileDrawer ? undefined : searchInputRef}
          className={`w-full rounded-md border border-line bg-bg pl-8 pr-7 text-[13.5px] text-ink placeholder:text-muted focus:border-line-strong ${
            isMobileDrawer ? "h-[36px]" : "h-[38px]"
          }`}
          placeholder="Search..."
          title="Search by name, notes, or PGN moves (e.g. 1. e4 c6 2. d4)"
          aria-label="Search games, variations, notes or PGN moves"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
        {searchQuery && (
          <button
            type="button"
            aria-label="Clear search"
            className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded border-0 bg-transparent p-0 text-[12px] text-ink opacity-60 hover:opacity-100"
            onClick={() => onSearchChange("")}
          >
            ✕
          </button>
        )}
      </div>

      <button
        type="button"
        className={`btn btn-primary flex w-full items-center justify-center gap-1.5 text-[13.5px] ${
          isMobileDrawer ? "min-h-[36px] py-1.5" : ""
        }`}
        onClick={() => {
          onNewGame();
          onCloseMobile();
        }}
      >
        <span aria-hidden="true">+</span>
        <span>New game</span>
      </button>

      <nav
        aria-label="Main"
        className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${
          isMobileDrawer ? "gap-2.5" : "gap-4"
        }`}
      >
        <div className="grid gap-0.5">
          <button
            type="button"
            className={itemClass(activeScreen === "home", isMobileDrawer)}
            onClick={() => go("home")}
          >
            <span className="flex items-center gap-2">
              <NavIcon name="home" />
              <span>Home</span>
            </span>
          </button>
          <button
            type="button"
            className={itemClass(activeScreen === "library", isMobileDrawer)}
            onClick={() => go("library")}
          >
            <span className="flex items-center gap-2">
              <NavIcon name="library" />
              <span>Library packs</span>
            </span>
          </button>
        </div>

        <div className="grid gap-0.5">
          <div
            className={`px-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] opacity-50 ${
              isMobileDrawer ? "pb-0.5" : "pb-1"
            }`}
          >
            Practice
          </div>

          {pinnedGames.length > 0 && (
            <div className="mb-1 grid gap-0.5 border-b border-line pb-1.5">
              <div className="flex items-center justify-between px-2.5 pb-0.5 text-[10.5px] font-medium text-muted">
                <span>Pinned</span>
                <span className="tabular-nums opacity-80">
                  {pinnedGames.length}/{MAX_PINNED_GAMES}
                </span>
              </div>
              {pinnedGames.map((name) => {
                const isActive =
                  activeScreen === "notebook" && activeGroup === name;
                const count = groupCounts[name] || 0;
                return (
                  <div
                    key={name}
                    className={`group relative flex items-center rounded-md transition-colors ${
                      isActive
                        ? "bg-elevated text-ink shadow-[inset_3px_0_0_var(--accent)]"
                        : "text-muted hover:bg-hover hover:text-ink"
                    }`}
                  >
                    <button
                      type="button"
                      title={name}
                      className={`flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 rounded-md border-0 bg-transparent px-2.5 text-left font-medium text-inherit ${
                        isMobileDrawer
                          ? "py-1 text-[13px]"
                          : "py-1.5 text-[13.5px]"
                      }`}
                      onClick={() =>
                        go("notebook", {
                          filter: "all",
                          phase: "",
                          group: name,
                        })
                      }
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <PinIcon
                          filled
                          size={14}
                          className={
                            isActive ? "text-accent" : "text-accent opacity-80"
                          }
                        />
                        <span className="truncate">{name}</span>
                      </span>
                      <span
                        className={`flex-none text-[11.5px] tabular-nums opacity-65 transition-opacity ${
                          isMobileDrawer
                            ? "hidden"
                            : "group-hover:opacity-0 group-focus-within:opacity-0"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Unpin ${name}`}
                      title={`Unpin ${name}`}
                      className={`absolute right-1.5 top-1/2 flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded border-0 bg-transparent p-0 text-[11px] text-muted transition-opacity hover:bg-line hover:text-ink focus-visible:opacity-100 ${
                        isMobileDrawer
                          ? "opacity-75"
                          : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                      }`}
                      onClick={() => onTogglePin(name)}
                    >
                      ✕
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <button
            type="button"
            className={itemClass(
              activeScreen === "notebook" &&
                homeFilter === "all" &&
                phaseFilter === "" &&
                !isPinnedActive,
              isMobileDrawer,
            )}
            onClick={() => go("notebook", { filter: "all", phase: "" })}
          >
            <span className="flex items-center gap-2">
              <NavIcon name="all" />
              <span>All games</span>
            </span>
            {totalCount > 0 && (
              <span className="text-[11.5px] opacity-65">{totalCount}</span>
            )}
          </button>

          <button
            type="button"
            className={itemClass(
              activeScreen === "notebook" &&
                homeFilter === "bookmarks" &&
                !isPinnedActive,
              isMobileDrawer,
            )}
            onClick={() => go("notebook", { filter: "bookmarks", phase: "" })}
          >
            <span className="flex items-center gap-2">
              <NavIcon name="bookmarks" />
              <span>Bookmarks</span>
            </span>
            {bookmarkCount > 0 && (
              <span className="text-[11.5px] opacity-65">{bookmarkCount}</span>
            )}
          </button>

          {PHASES.map((phase) => {
            const count = phaseCounts[phase] || 0;
            const active =
              activeScreen === "notebook" &&
              homeFilter === "all" &&
              phaseFilter === phase &&
              !isPinnedActive;
            return (
              <button
                key={phase}
                type="button"
                className={itemClass(active, isMobileDrawer)}
                onClick={() => go("notebook", { filter: "all", phase })}
              >
                <span className="flex items-center gap-2">
                  <NavIcon name={phase} />
                  <span>{phase}</span>
                </span>
                {count > 0 && (
                  <span className="text-[11.5px] opacity-65">{count}</span>
                )}
              </button>
            );
          })}

          {reviewEnabled && (
            <button
              type="button"
              className={itemClass(
                activeScreen === "notebook" && homeFilter === "due",
                isMobileDrawer,
              )}
              onClick={() => go("notebook", { filter: "due", phase: "" })}
            >
              <span className="flex items-center gap-2">
                <NavIcon name="due" />
                <span>Due for review</span>
              </span>
              <span className="text-[11.5px] opacity-75">{dueCount}</span>
            </button>
          )}
          {problemCount > 0 && onStartReviewQueue && (
            <button
              type="button"
              className={itemClass(activeScreen === "review", isMobileDrawer)}
              onClick={() => {
                onStartReviewQueue("problems");
                onCloseMobile();
              }}
            >
              <span className="flex items-center gap-2">
                <NavIcon name="rush" />
                <span>Problem moves</span>
              </span>
              <span className="text-[11.5px] text-blunder opacity-90">
                {problemCount}
              </span>
            </button>
          )}
        </div>

        {TOOL_PLUGIN_GROUPS.map((group) => {
          const visible = group.plugins.filter((plugin) =>
            isPluginEnabled(plugins, plugin.id),
          );
          if (!visible.length) return null;
          return (
            <div key={group.id} className="grid gap-0.5">
              <div
                className={`px-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] opacity-50 ${
                  isMobileDrawer ? "pb-0.5" : "pb-1"
                }`}
              >
                {group.label}
              </div>
              {visible.map((plugin) => (
                <button
                  key={plugin.id}
                  type="button"
                  className={itemClass(activeScreen === plugin.id, isMobileDrawer)}
                  onClick={() => go(plugin.id)}
                >
                  <span className="flex items-center gap-2">
                    <NavIcon name={plugin.icon} />
                    <span>{plugin.name}</span>
                  </span>
                </button>
              ))}
            </div>
          );
        })}
      </nav>

      <div
        className={`grid flex-none border-t border-line ${
          isMobileDrawer ? "gap-0.5 pt-2" : "gap-1 pt-3"
        }`}
      >
        <button
          type="button"
          className={itemClass(activeScreen === "settings", isMobileDrawer)}
          onClick={() => go("settings")}
        >
          <span className="flex items-center gap-2">
            <NavIcon name="settings" />
            <span>Settings</span>
          </span>
        </button>
        <button
          type="button"
          className={itemClass(activeScreen === "auth", isMobileDrawer)}
          onClick={() => go("auth")}
        >
          <span className="flex min-w-0 items-center gap-2">
            <NavIcon name="user" />
            <span className="truncate">
              {activeUser ? activeUser.username : "Sign in / Accounts"}
            </span>
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {desktopOpen && (
        <aside className="sticky top-0 hidden h-screen w-[248px] flex-none border-r border-line bg-surface min-[900px]:block">
          {renderContent(false)}
        </aside>
      )}

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex min-[900px]:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            aria-hidden="true"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-[264px] max-w-[82vw] border-r border-line bg-surface shadow-[0_12px_40px_rgba(0,0,0,0.4)]">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
