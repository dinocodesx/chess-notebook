import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import type {
  GameItem,
  NavigateOptions,
  PlayMode,
  PluginMap,
  Screen,
  ThemeMode,
} from "../../types";
import {
  matchesMoveQuery,
  normalizeMoveTokens,
  parseMoveSearchQuery,
} from "../../lib/chess/chessUtils";
import { INFO_KEYS, PHASES } from "../../lib/constants";
import {
  CLASSIC_GAME_PACKS,
  ENDGAME_PACKS,
  MIDDLEGAME_PACKS,
  OPENING_PACKS,
  PUZZLE_PACKS,
  type LibraryPack,
} from "../../lib/data/libraryCatalog";
import { isPluginEnabled, TOOL_PLUGINS } from "../../lib/plugins";
import { isDueForReview } from "../../lib/storage/review";
import AppIcon, { type AppIconName } from "../ui/AppIcon";
import BookmarkIcon from "../ui/BookmarkIcon";
import PinIcon from "../ui/PinIcon";
import { formatMatchMeta } from "../views/VariationRow";

type PaletteSectionId = "pages" | "actions" | "games" | "variations" | "library";

type PaletteIconName = AppIconName;

interface PaletteItem {
  id: string;
  section: PaletteSectionId;
  title: string;
  subtitle?: string;
  badge?: string;
  due?: boolean;
  bookmarked?: boolean;
  pinned?: boolean;
  icon: PaletteIconName;
  score: number;
  onSelect: () => void;
}

interface PaletteSection {
  id: PaletteSectionId;
  label: string;
  items: PaletteItem[];
}

interface CategorizedLibraryPack extends LibraryPack {
  categoryLabel: string;
}

const ALL_LIBRARY_PACKS: readonly CategorizedLibraryPack[] = [
  ...OPENING_PACKS.map((p) => ({ ...p, categoryLabel: "Opening Pack" })),
  ...MIDDLEGAME_PACKS.map((p) => ({ ...p, categoryLabel: "Middlegame Pack" })),
  ...ENDGAME_PACKS.map((p) => ({ ...p, categoryLabel: "Endgame Pack" })),
  ...PUZZLE_PACKS.map((p) => ({ ...p, categoryLabel: "Puzzle Pack" })),
  ...CLASSIC_GAME_PACKS.map((p) => ({ ...p, categoryLabel: "Classic Games" })),
];

const SECTION_LABELS: Record<PaletteSectionId, string> = {
  pages: "Pages & Tools",
  actions: "Actions",
  games: "Games",
  variations: "Variations",
  library: "Library Packs",
};

const SECTION_PRIORITY: Record<PaletteSectionId, number> = {
  pages: 4,
  games: 3,
  actions: 2,
  variations: 1,
  library: 0,
};

const MAX_GROUP_RESULTS = 8;
const MAX_VARIATION_RESULTS = 30;
const MAX_LIBRARY_RESULTS = 10;

const IS_MAC =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent);

function escapeWordBoundaryScore(titleLower: string, q: string): number {
  if (titleLower === q) return 1000;
  if (titleLower.startsWith(q)) return 700;
  const words = titleLower.split(/[\s\-_:/.,()]+/);
  if (words.some((w) => w.startsWith(q))) return 520;
  if (titleLower.includes(q)) return 360;
  return 0;
}

function scoreMatch(
  q: string,
  qWords: readonly string[],
  titleLower: string,
  secondaryLower: string,
): number {
  const titleScore = escapeWordBoundaryScore(titleLower, q);
  if (titleScore > 0) return titleScore;
  if (secondaryLower && secondaryLower.includes(q)) return 210;
  if (qWords.length > 1) {
    const combined = secondaryLower ? `${titleLower} ${secondaryLower}` : titleLower;
    if (qWords.every((w) => combined.includes(w))) return 120;
  }
  return 0;
}

interface SearchPaletteProps {
  open: boolean;
  onClose: () => void;
  items: readonly GameItem[];
  pinnedGames: readonly string[];
  bookmarkedIds: readonly string[];
  reviewEnabled: boolean;
  dueCount: number;
  problemCount: number;
  plugins: PluginMap;
  soundEnabled: boolean;
  theme: ThemeMode;
  canToggleSidebar: boolean;
  onOpenGame: (game: GameItem, mode: PlayMode) => void;
  onNavigate: (target: Screen, opts?: NavigateOptions) => void;
  onNewGame: () => void;
  onStartReviewQueue: (mode: "due" | "problems") => void;
  onToggleSidebar: () => void;
  onToggleSound: () => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onExport: () => void;
  onExportPgn: () => void;
  onImportTrigger: () => void;
  onImportPackUrl: (url: string, label: string) => void;
  onSearchInNotebook: (query: string) => void;
}

export default function SearchPalette(props: SearchPaletteProps) {
  if (!props.open) return null;
  return <SearchPaletteDialog {...props} />;
}

function SearchPaletteDialog({
  onClose,
  items,
  pinnedGames,
  bookmarkedIds,
  reviewEnabled,
  dueCount,
  problemCount,
  plugins,
  soundEnabled,
  theme,
  canToggleSidebar,
  onOpenGame,
  onNavigate,
  onNewGame,
  onStartReviewQueue,
  onToggleSidebar,
  onToggleSound,
  onChangeTheme,
  onExport,
  onExportPgn,
  onImportTrigger,
  onImportPackUrl,
  onSearchInNotebook,
}: Omit<SearchPaletteProps, "open">) {
  const [query, setQuery] = useState("");
  const [lastNonEmptyQuery, setLastNonEmptyQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const rowRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const shouldRestoreFocusRef = useRef(true);
  const keyboardNavRef = useRef(false);
  const collapseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isSearching = query.trim().length > 0;
  const resultsQuery = isSearching ? query : lastNonEmptyQuery;

  const closeAndRestore = useCallback(() => {
    shouldRestoreFocusRef.current = true;
    onClose();
  }, [onClose]);

  const runAction = useCallback(
    (fn: () => void) => {
      shouldRestoreFocusRef.current = false;
      onClose();
      fn();
    },
    [onClose],
  );

  // Capture previous focus, focus the input, lock body scroll without layout shift
  useEffect(() => {
    prevFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    const scrollbarW = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (scrollbarW > 0) {
      document.body.style.paddingRight = `${scrollbarW}px`;
    }

    const raf = requestAnimationFrame(() => inputRef.current?.focus());

    return () => {
      cancelAnimationFrame(raf);
      if (collapseTimerRef.current !== null) {
        clearTimeout(collapseTimerRef.current);
      }
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
      const prev = prevFocusRef.current;
      if (
        shouldRestoreFocusRef.current &&
        prev &&
        prev.isConnected &&
        prev !== document.body
      ) {
        requestAnimationFrame(() => prev.focus());
      }
    };
  }, []);

  // Keep last results briefly while collapsing so the drawer smoothly shrinks back
  useEffect(() => {
    if (collapseTimerRef.current !== null) {
      clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = null;
    }
    if (isSearching) {
      setLastNonEmptyQuery(query);
    } else if (lastNonEmptyQuery) {
      collapseTimerRef.current = setTimeout(() => {
        setLastNonEmptyQuery("");
      }, 250);
    }
  }, [isSearching, query, lastNonEmptyQuery]);

  // Pre-index notebook items once while palette is open
  const pinnedSet = useMemo(() => new Set(pinnedGames), [pinnedGames]);
  const bookmarkedSet = useMemo(() => new Set(bookmarkedIds), [bookmarkedIds]);

  const { indexedGames, indexedGroups } = useMemo(() => {
    const games = items.map((g) => {
      const title = g.vari || "Main line";
      const matchMeta = formatMatchMeta(g, { includePlace: true });
      const secondary =
        `${g.name} ${g.kind || ""} ${g.notes || ""} ${(g.tags || []).join(" ")} ${INFO_KEYS.map((k) => g[k] || "").join(" ")}`.toLowerCase();
      const lines = [
        normalizeMoveTokens(g.moves),
        ...(g.branches || []).map((b) => normalizeMoveTokens(b)),
      ].filter((arr) => arr.length > 0);
      return {
        game: g,
        title,
        titleLower: title.toLowerCase(),
        secondary,
        matchMeta,
        lines,
      };
    });

    const groupMap = new Map<
      string,
      { name: string; count: number; kind: string; notesLower: string }
    >();
    for (const g of items) {
      const existing = groupMap.get(g.name);
      if (existing) {
        existing.count += 1;
      } else {
        groupMap.set(g.name, {
          name: g.name,
          count: 1,
          kind: String(g.kind || "Games"),
          notesLower: `${g.kind || ""} ${(g.tags || []).join(" ")}`.toLowerCase(),
        });
      }
    }
    const groups = [...groupMap.values()].map((grp) => ({
      ...grp,
      nameLower: grp.name.toLowerCase(),
    }));

    return { indexedGames: games, indexedGroups: groups };
  }, [items]);

  const staticEntries = useMemo(() => {
    const pages: Array<Omit<PaletteItem, "score" | "section"> & { keywords: string }> = [
      {
        id: "page-home",
        title: "Home",
        subtitle: "Dashboard, streaks, and quick actions",
        badge: "Page",
        icon: "home",
        keywords: "dashboard overview start home",
        onSelect: () => onNavigate("home"),
      },
      {
        id: "page-library",
        title: "Library packs",
        subtitle: "Curated openings, middlegames, endgames, puzzles & classics",
        badge: "Page",
        icon: "library",
        keywords: "packs repertoire openings puzzles classics library",
        onSelect: () => onNavigate("library"),
      },
      {
        id: "page-all",
        title: "All games",
        subtitle: `${items.length} saved variation${items.length === 1 ? "" : "s"}`,
        badge: "Notebook",
        icon: "all",
        keywords: "notebook practice list all games variations",
        onSelect: () =>
          onNavigate("notebook", { filter: "all", phase: "", group: null }),
      },
      {
        id: "page-bookmarks",
        title: "Bookmarks",
        subtitle: `${bookmarkedIds.length} bookmarked variation${bookmarkedIds.length === 1 ? "" : "s"}`,
        badge: "Notebook",
        icon: "bookmarks",
        keywords: "saved favorites starred bookmarks",
        onSelect: () =>
          onNavigate("notebook", { filter: "bookmarks", phase: "", group: null }),
      },
      ...PHASES.map((phase) => ({
        id: `page-phase-${phase}`,
        title: phase,
        subtitle: `Filter notebook to ${phase}`,
        badge: "Section",
        icon: phase as PaletteIconName,
        keywords: `phase section notebook filter ${phase.toLowerCase()}`,
        onSelect: () =>
          onNavigate("notebook", { filter: "all", phase, group: null }),
      })),
      ...(reviewEnabled
        ? [
            {
              id: "page-due",
              title: "Due for review",
              subtitle: `${dueCount} variation${dueCount === 1 ? "" : "s"} due today`,
              badge: "Notebook",
              icon: "due" as PaletteIconName,
              keywords: "spaced repetition review due today",
              onSelect: () =>
                onNavigate("notebook", { filter: "due", phase: "", group: null }),
            },
          ]
        : []),
      ...TOOL_PLUGINS.filter((p) => isPluginEnabled(plugins, p.id)).map((p) => ({
        id: `tool-${p.id}`,
        title: p.name,
        subtitle: p.description,
        badge: p.group === "training" ? "Training" : "Tool",
        icon: p.icon as PaletteIconName,
        keywords: `${p.id} ${p.group} ${p.description.toLowerCase()}`,
        onSelect: () => onNavigate(p.id),
      })),
      {
        id: "page-settings",
        title: "Settings",
        subtitle: "Theme, board colors, sounds, plugins & backups",
        badge: "Page",
        icon: "settings",
        keywords: "preferences config theme colors sounds plugins settings",
        onSelect: () => onNavigate("settings"),
      },
      {
        id: "page-auth",
        title: "Accounts",
        subtitle: "Switch account or manage profile",
        badge: "Page",
        icon: "user",
        keywords: "profile login sign out user account",
        onSelect: () => onNavigate("auth"),
      },
    ];

    const actions: Array<Omit<PaletteItem, "score" | "section"> & { keywords: string }> = [
      {
        id: "action-new-game",
        title: "New game",
        subtitle: "Record a new game or variation",
        badge: "Action",
        icon: "plus",
        keywords: "create add record new game variation",
        onSelect: onNewGame,
      },
      ...(reviewEnabled && dueCount > 0
        ? [
            {
              id: "action-review-due",
              title: "Start due review queue",
              subtitle: `Drill ${dueCount} due line${dueCount === 1 ? "" : "s"} back-to-back`,
              badge: "Action",
              icon: "due" as PaletteIconName,
              keywords: "practice drill due review queue",
              onSelect: () => onStartReviewQueue("due"),
            },
          ]
        : []),
      ...(problemCount > 0
        ? [
            {
              id: "action-review-problems",
              title: "Drill problem moves",
              subtitle: `${problemCount} missed position${problemCount === 1 ? "" : "s"}`,
              badge: "Action",
              icon: "rush" as PaletteIconName,
              keywords: "mistakes leeches problem moves drill practice",
              onSelect: () => onStartReviewQueue("problems"),
            },
          ]
        : []),
      ...(canToggleSidebar
        ? [
            {
              id: "action-toggle-sidebar",
              title: "Toggle sidebar",
              subtitle: "Show or hide the navigation sidebar",
              badge: "Action",
              icon: "sidebar" as PaletteIconName,
              keywords: "sidebar collapse expand menu panel",
              onSelect: onToggleSidebar,
            },
          ]
        : []),
      {
        id: "action-toggle-sound",
        title: soundEnabled ? "Mute sounds" : "Enable sounds",
        subtitle: `Game sounds are currently ${soundEnabled ? "on" : "off"}`,
        badge: "Action",
        icon: "sound",
        keywords: "audio mute unmute sound volume",
        onSelect: onToggleSound,
      },
      {
        id: "action-theme-dark",
        title: "Switch to Dark theme",
        subtitle: theme === "dark" ? "Active" : "Appearance",
        badge: "Theme",
        icon: "theme",
        keywords: "appearance mode dark night theme",
        onSelect: () => onChangeTheme("dark"),
      },
      {
        id: "action-theme-light",
        title: "Switch to Light theme",
        subtitle: theme === "light" ? "Active" : "Appearance",
        badge: "Theme",
        icon: "theme",
        keywords: "appearance mode light day theme",
        onSelect: () => onChangeTheme("light"),
      },
      {
        id: "action-theme-auto",
        title: "Match device theme",
        subtitle: theme === "auto" ? "Active" : "Appearance",
        badge: "Theme",
        icon: "theme",
        keywords: "appearance mode system auto device theme",
        onSelect: () => onChangeTheme("auto"),
      },
      {
        id: "action-export-json",
        title: "Export backup (JSON)",
        subtitle: "Download all saved notebook games",
        badge: "Action",
        icon: "export",
        keywords: "download save backup json export",
        onSelect: onExport,
      },
      {
        id: "action-export-pgn",
        title: "Export notebook (PGN)",
        subtitle: "Download all games as a PGN file",
        badge: "Action",
        icon: "export",
        keywords: "download save pgn export",
        onSelect: onExportPgn,
      },
      {
        id: "action-import-file",
        title: "Import file",
        subtitle: "Upload .txt, .json, or .pgn files",
        badge: "Action",
        icon: "import",
        keywords: "upload open file pgn json txt import",
        onSelect: onImportTrigger,
      },
    ];

    return { pages, actions };
  }, [
    bookmarkedIds.length,
    canToggleSidebar,
    dueCount,
    items.length,
    onChangeTheme,
    onExport,
    onExportPgn,
    onImportTrigger,
    onNavigate,
    onNewGame,
    onStartReviewQueue,
    onToggleSidebar,
    onToggleSound,
    plugins,
    problemCount,
    reviewEnabled,
    soundEnabled,
    theme,
  ]);

  const { sections, flatItems, totalResultsCount } = useMemo(() => {
    const trimmed = resultsQuery.trim();
    const q = trimmed.toLowerCase();
    if (!q) {
      return {
        sections: [] as PaletteSection[],
        flatItems: [] as PaletteItem[],
        totalResultsCount: 0,
      };
    }

    const qWords = q.split(/\s+/).filter(Boolean);
    const moveQuery = parseMoveSearchQuery(trimmed);

    const groupMatches: PaletteItem[] = [];
    for (const grp of indexedGroups) {
      const score = scoreMatch(q, qWords, grp.nameLower, grp.notesLower);
      if (!score) continue;
      groupMatches.push({
        id: `grp-${grp.name}`,
        section: "games",
        title: grp.name,
        subtitle: `${grp.count} variation${grp.count === 1 ? "" : "s"} · ${grp.kind}`,
        pinned: pinnedSet.has(grp.name),
        icon: "game",
        score,
        onSelect: () =>
          onNavigate("notebook", {
            filter: "all",
            phase: "",
            group: grp.name,
          }),
      });
    }
    groupMatches.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));

    const variationMatches: PaletteItem[] = [];
    for (const entry of indexedGames) {
      let score = scoreMatch(q, qWords, entry.titleLower, entry.secondary);
      if (
        !score &&
        moveQuery &&
        entry.lines.some((line) => matchesMoveQuery(moveQuery, line))
      ) {
        score = 240;
      }
      if (!score) continue;

      const g = entry.game;
      const parts = [g.name];
      if (entry.matchMeta) parts.push(entry.matchMeta);
      else if (g.kind) parts.push(String(g.kind));

      variationMatches.push({
        id: `var-${g.id}`,
        section: "variations",
        title: entry.title,
        subtitle: parts.join(" · "),
        due: reviewEnabled && isDueForReview(g),
        bookmarked: bookmarkedSet.has(g.id),
        icon: "variation",
        score,
        onSelect: () => onOpenGame(g, "study"),
      });
    }
    variationMatches.sort(
      (a, b) => b.score - a.score || a.title.localeCompare(b.title),
    );

    const pageMatches: PaletteItem[] = [];
    for (const p of staticEntries.pages) {
      const score = scoreMatch(
        q,
        qWords,
        p.title.toLowerCase(),
        `${p.subtitle || ""} ${p.keywords}`.toLowerCase(),
      );
      if (!score) continue;
      pageMatches.push({
        id: p.id,
        section: "pages",
        title: p.title,
        subtitle: p.subtitle,
        badge: p.badge,
        icon: p.icon,
        score,
        onSelect: p.onSelect,
      });
    }
    pageMatches.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));

    const actionMatches: PaletteItem[] = [];
    for (const a of staticEntries.actions) {
      const score = scoreMatch(
        q,
        qWords,
        a.title.toLowerCase(),
        `${a.subtitle || ""} ${a.keywords}`.toLowerCase(),
      );
      if (!score) continue;
      actionMatches.push({
        id: a.id,
        section: "actions",
        title: a.title,
        subtitle: a.subtitle,
        badge: a.badge,
        icon: a.icon,
        score,
        onSelect: a.onSelect,
      });
    }
    actionMatches.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));

    const libraryMatches: PaletteItem[] = [];
    for (const pack of ALL_LIBRARY_PACKS) {
      const sideLabel =
        pack.side === "w" ? "White" : pack.side === "b" ? "Black" : "";
      const secondary = `${pack.categoryLabel} ${pack.tag || ""} ${sideLabel}`.toLowerCase();
      const score = scoreMatch(q, qWords, pack.name.toLowerCase(), secondary);
      if (!score) continue;
      const meta = [`Import pack`, `${pack.count} lines`];
      if (sideLabel) meta.push(sideLabel);
      else if (pack.tag) meta.push(pack.tag);
      libraryMatches.push({
        id: `pack-${pack.id}`,
        section: "library",
        title: pack.name,
        subtitle: meta.join(" · "),
        badge: pack.categoryLabel.replace(" Pack", ""),
        icon: "pack",
        score,
        onSelect: () => onImportPackUrl(pack.file, pack.name),
      });
    }
    libraryMatches.sort(
      (a, b) => b.score - a.score || a.title.localeCompare(b.title),
    );

    const overflowNotebook =
      groupMatches.length > MAX_GROUP_RESULTS ||
      variationMatches.length > MAX_VARIATION_RESULTS;

    const visibleGroups = groupMatches.slice(0, MAX_GROUP_RESULTS);
    const visibleVariations = variationMatches.slice(0, MAX_VARIATION_RESULTS);
    const visibleLibrary = libraryMatches.slice(0, MAX_LIBRARY_RESULTS);

    if (overflowNotebook) {
      actionMatches.push({
        id: "action-search-notebook",
        section: "actions",
        title: `Show all matches in Notebook`,
        subtitle: `${groupMatches.length} games · ${variationMatches.length} variations`,
        badge: "Notebook",
        icon: "search",
        score: 1,
        onSelect: () => onSearchInNotebook(trimmed),
      });
    }

    const allCandidates: PaletteSection[] = [
      { id: "pages", label: SECTION_LABELS.pages, items: pageMatches },
      { id: "games", label: SECTION_LABELS.games, items: visibleGroups },
      { id: "actions", label: SECTION_LABELS.actions, items: actionMatches },
      {
        id: "variations",
        label: SECTION_LABELS.variations,
        items: visibleVariations,
      },
      { id: "library", label: SECTION_LABELS.library, items: visibleLibrary },
    ];
    const candidates = allCandidates.filter((s) => s.items.length > 0);

    candidates.sort((a, b) => {
      const scoreDiff = b.items[0].score - a.items[0].score;
      if (scoreDiff !== 0) return scoreDiff;
      return SECTION_PRIORITY[b.id] - SECTION_PRIORITY[a.id];
    });

    const flat = candidates.flatMap((s) => s.items);
    const total =
      groupMatches.length +
      variationMatches.length +
      pageMatches.length +
      (overflowNotebook ? actionMatches.length - 1 : actionMatches.length) +
      libraryMatches.length;

    return { sections: candidates, flatItems: flat, totalResultsCount: total };
  }, [
    bookmarkedSet,
    indexedGames,
    indexedGroups,
    onImportPackUrl,
    onNavigate,
    onOpenGame,
    onSearchInNotebook,
    pinnedSet,
    resultsQuery,
    reviewEnabled,
    staticEntries,
  ]);

  // Reset highlight to the top result whenever the query changes
  useEffect(() => {
    setActiveIndex(0);
  }, [resultsQuery]);

  const safeActiveIndex = flatItems.length
    ? Math.min(activeIndex, flatItems.length - 1)
    : 0;
  const activeItem = isSearching ? flatItems[safeActiveIndex] : undefined;

  const moveSelection = useCallback(
    (delta: number) => {
      if (!flatItems.length) return;
      keyboardNavRef.current = true;
      setActiveIndex((prev) => {
        const current = Math.min(prev, flatItems.length - 1);
        return (current + delta + flatItems.length) % flatItems.length;
      });
    },
    [flatItems.length],
  );

  useEffect(() => {
    if (!keyboardNavRef.current) return;
    keyboardNavRef.current = false;
    rowRefs.current.get(safeActiveIndex)?.scrollIntoView({ block: "nearest" });
  }, [safeActiveIndex]);

  // Capture-phase keyboard handler so underlying screen shortcuts never fire
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeAndRestore();
        return;
      }
      if (!isSearching) {
        if (e.key === "Tab") {
          e.preventDefault();
          inputRef.current?.focus();
        }
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        e.stopPropagation();
        moveSelection(1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        moveSelection(-1);
      } else if (e.key === "Tab") {
        e.preventDefault();
        e.stopPropagation();
        moveSelection(e.shiftKey ? -1 : 1);
      } else if (e.key === "Enter" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (activeItem) {
          e.preventDefault();
          e.stopPropagation();
          runAction(activeItem.onSelect);
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [activeItem, closeAndRestore, isSearching, moveSelection, runAction]);

  const handleBackdropMouseDown = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) closeAndRestore();
  };

  let runningIndex = 0;

  return (
    <div
      className="search-palette-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
      onMouseDown={handleBackdropMouseDown}
    >
      <div className="search-palette-shell">
        <div className="search-palette-card">
          <div className="flex h-[62px] items-center gap-3 px-4">
            <span className="flex-none text-muted">
              <AppIcon name="search" />
            </span>
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded={isSearching}
              aria-controls="search-palette-listbox"
              aria-autocomplete="list"
              aria-activedescendant={
                activeItem ? `sp-opt-${safeActiveIndex}` : undefined
              }
              aria-label="Search games, variations, tools, or PGN moves"
              autoComplete="off"
              spellCheck={false}
              placeholder="Search games, variations, tools, or moves (e.g. 1. e4 c6)..."
              className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-[16.5px] font-medium text-ink placeholder:font-normal placeholder:text-muted focus:outline-none"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear search"
                className="flex h-7 w-7 flex-none cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-[13px] text-muted transition-colors hover:bg-hover hover:text-ink"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
              >
                ✕
              </button>
            ) : (
              <kbd className="flex-none rounded-md border border-line bg-surface px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted">
                {IS_MAC ? "⌘/" : "Ctrl+/"}
              </kbd>
            )}
          </div>

          <div
            className="search-palette-drawer"
            data-open={isSearching ? "true" : "false"}
            aria-hidden={!isSearching}
          >
            <div className="search-palette-drawer-inner">
              <div className="border-t border-line">
                <div
                  id="search-palette-listbox"
                  role="listbox"
                  aria-label="Search results"
                  className="search-palette-results p-2"
                >
                  {sections.length > 0 ? (
                    sections.map((section, sIdx) => (
                      <div
                        key={section.id}
                        role="group"
                        aria-labelledby={`sp-grp-${section.id}`}
                        className={sIdx > 0 ? "mt-2" : ""}
                      >
                        <div
                          id={`sp-grp-${section.id}`}
                          className="px-2.5 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted"
                        >
                          {section.label}
                        </div>
                        <div className="grid gap-0.5">
                          {section.items.map((item) => {
                            const idx = runningIndex++;
                            const isActive = idx === safeActiveIndex;
                            return (
                              <button
                                key={item.id}
                                id={`sp-opt-${idx}`}
                                ref={(el) => {
                                  if (el) rowRefs.current.set(idx, el);
                                  else rowRefs.current.delete(idx);
                                }}
                                type="button"
                                role="option"
                                aria-selected={isActive}
                                data-active={isActive ? "true" : "false"}
                                className="search-palette-item"
                                onMouseMove={() => {
                                  if (activeIndex !== idx) setActiveIndex(idx);
                                }}
                                onClick={() => runAction(item.onSelect)}
                              >
                                <span
                                  className={`flex h-8 w-8 flex-none items-center justify-center rounded-lg border ${
                                    isActive
                                      ? "border-line-strong bg-elevated text-ink"
                                      : "border-line bg-surface text-muted"
                                  }`}
                                >
                                  <AppIcon name={item.icon} />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="flex items-center gap-1.5">
                                    <span className="truncate text-[14px] font-semibold text-ink">
                                      {item.title}
                                    </span>
                                    {item.pinned && (
                                      <PinIcon
                                        filled
                                        size={12}
                                        className="text-accent"
                                      />
                                    )}
                                    {item.bookmarked && (
                                      <BookmarkIcon
                                        filled
                                        size={12}
                                        className="text-accent"
                                      />
                                    )}
                                    {item.due && (
                                      <span className="flex-none rounded border border-inaccuracy px-1 py-px text-[10px] font-medium leading-tight text-inaccuracy">
                                        Due
                                      </span>
                                    )}
                                  </span>
                                  {item.subtitle && (
                                    <span className="block truncate text-[12px] text-muted">
                                      {item.subtitle}
                                    </span>
                                  )}
                                </span>
                                <span className="flex flex-none items-center gap-2">
                                  {item.badge && (
                                    <span className="rounded border border-line bg-surface px-1.5 py-0.5 text-[10.5px] font-medium text-muted">
                                      {item.badge}
                                    </span>
                                  )}
                                  {isActive && (
                                    <span
                                      aria-hidden="true"
                                      className="text-[12px] font-semibold text-muted"
                                    >
                                      ↵
                                    </span>
                                  )}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))
                  ) : resultsQuery.trim() ? (
                    <div className="px-4 py-10 text-center">
                      <div className="text-[14px] font-medium text-ink">
                        No results for “{resultsQuery.trim()}”
                      </div>
                      <p className="m-0 mt-1 text-[12.5px] text-muted">
                        Try a game name, player, tool, or PGN moves like 1. e4 c6
                      </p>
                    </div>
                  ) : null}
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-line bg-surface px-4 py-2 text-[11.5px] text-muted">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="flex items-center gap-1">
                      <kbd className="rounded border border-line bg-elevated px-1 py-px font-sans text-[10.5px]">
                        ↑↓
                      </kbd>
                      <span>Navigate</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <kbd className="rounded border border-line bg-elevated px-1 py-px font-sans text-[10.5px]">
                        ↵
                      </kbd>
                      <span>Open</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <kbd className="rounded border border-line bg-elevated px-1 py-px font-sans text-[10.5px]">
                        Esc
                      </kbd>
                      <span>Close</span>
                    </span>
                  </div>
                  {totalResultsCount > 0 && (
                    <span className="tabular-nums">
                      {totalResultsCount}{" "}
                      {totalResultsCount === 1 ? "result" : "results"}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
