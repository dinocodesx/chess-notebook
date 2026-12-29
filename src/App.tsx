import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  AccountSummary,
  ActivityMap,
  AnalyzeInitialData,
  BotArchiveEntry,
  BotInitialSetup,
  CommentsMap,
  EndgameChallenge,
  EndgameProgressMap,
  GameDraft,
  GameItem,
  GameResult,
  HomeFilter,
  MarksMap,
  MoveStatsMap,
  NavigateOptions,
  Phase,
  PlayMode,
  PlaySession,
  PluginMap,
  ReviewQueueSession,
  ScoutingGameRecord,
  Screen,
  Settings,
  ToolPluginId,
} from "./types";
import AnalyzeView from "./components/analyze/AnalyzeView";
import BotsView from "./components/bots/BotsView";
import SearchPalette from "./components/layout/SearchPalette";
import Sidebar from "./components/layout/Sidebar";
import PlayView from "./components/play/PlayView";
import CoordinateTrainerView from "./components/training/CoordinateTrainerView";
import EndgameArenaView from "./components/training/EndgameArenaView";
import GuessTheMoveView from "./components/training/GuessTheMoveView";
import PuzzleRushView from "./components/training/PuzzleRushView";
import ReviewQueueView from "./components/training/ReviewQueueView";
import Toasts from "./components/ui/Toasts";
import AuthView from "./components/views/AuthView";
import DashboardView from "./components/views/DashboardView";
import FenBuilderView from "./components/views/FenBuilderView";
import HomeView from "./components/views/HomeView";
import LibraryView from "./components/views/LibraryView";
import PgnImportView from "./components/views/PgnImportView";
import SettingsView from "./components/views/SettingsView";
import StatsView from "./components/views/StatsView";
import {
  appendBotGame,
  clearBotArchive,
  deleteBotGame,
  loadBotArchive,
} from "./lib/bots/botArchive";
import {
  clearNemesisElo,
  DEFAULT_NEMESIS_ELO,
  loadNemesisElo,
  updateNemesisElo,
} from "./lib/bots/nemesis";
import { isEditableTarget, scrollPageToTop } from "./lib/browserUtils";
import { makeBoard } from "./lib/chess/chessUtils";
import {
  BOARD_COLORS,
  MAX_PINNED_GAMES,
  NUMERIC_SETTING_KEYS,
} from "./lib/constants";
import { exportGamesToPgnFile } from "./lib/pgn/pgnExport";
import {
  DEFAULT_ENABLED_PLUGINS,
  getToolPlugin,
  isPluginEnabled,
  normalizePlugins,
  TOOL_PLUGIN_IDS,
  TOOL_PLUGINS,
} from "./lib/plugins";
import { setSoundPack } from "./lib/sound";
import {
  clearActivity,
  loadActivity,
  recordActivity,
} from "./lib/storage/activity";
import {
  accountStorageKey,
  deleteAccountRecord,
  getActiveAccount,
  signOutAccount,
} from "./lib/storage/auth";
import {
  idbDeleteAccountGames,
  idbLoadGames,
  idbSaveGames,
} from "./lib/storage/db";
import {
  clearEndgameProgress,
  loadEndgameProgress,
  recordEndgameResult,
} from "./lib/storage/endgameProgress";
import {
  clearMoveStats,
  getProblemPositions,
  loadMoveStats,
  recordMoveAttempt,
  type RecordMoveAttemptInput,
} from "./lib/storage/moveStats";
import {
  getDueGames,
  recordReviewResult,
  sortForReview,
} from "./lib/storage/review";
import {
  appendScoutingRecord,
  clearScoutingRecords,
  loadScoutingRecords,
} from "./lib/storage/scouting";
import { clearWoodpecker } from "./lib/storage/woodpecker";
import {
  loadGuides,
  saveGuides,
  type GuidesMap,
} from "./lib/storage/guides";
import {
  clearAccountLocalStorage,
  exportGamesToFile,
  getStoredTime,
  loadGames,
  loadSettings,
  mergeGamesWithDedup,
  normalizeBookmarkedIds,
  normalizePinnedGames,
  parseImportFiles,
  saveGames,
  saveSettings,
  setStoredTime,
} from "./lib/storage/storage";
import { computeAccentPalette } from "./lib/themeColor";

function loadDesktopSidebarPref(): boolean {
  try {
    const raw = localStorage.getItem("sidebarOpen");
    return raw === null ? true : raw === "1";
  } catch {
    return true;
  }
}

export default function App() {
  const [activeUser, setActiveUser] = useState<AccountSummary | null>(() =>
    getActiveAccount(),
  );
  const accountId = activeUser?.id || null;
  const [legacyGameCount, setLegacyGameCount] = useState(
    () => loadGames(null).length,
  );
  const [authNotice, setAuthNotice] = useState("");

  const [items, setItems] = useState<GameItem[]>(() => loadGames(accountId));
  const [settings, setSettings] = useState<Settings>(() =>
    loadSettings(accountId),
  );
  const [screen, setScreen] = useState<Screen>("home");
  const [returnStack, setReturnStack] = useState<Screen[]>([]);
  const [analyzeInitial, setAnalyzeInitial] =
    useState<AnalyzeInitialData | null>(null);
  const [botArchive, setBotArchive] = useState<BotArchiveEntry[]>(() =>
    loadBotArchive(accountId),
  );
  const [nemesisElo, setNemesisElo] = useState<number>(() =>
    loadNemesisElo(accountId),
  );
  const [activityMap, setActivityMap] = useState<ActivityMap>(() =>
    loadActivity(accountId),
  );
  const [moveStats, setMoveStats] = useState<MoveStatsMap>(() =>
    loadMoveStats(accountId),
  );
  const [endgameProgress, setEndgameProgress] = useState<EndgameProgressMap>(
    () => loadEndgameProgress(accountId),
  );
  const [scoutingRecords, setScoutingRecords] = useState<ScoutingGameRecord[]>(
    () => loadScoutingRecords(accountId),
  );
  const [reviewSession, setReviewSession] =
    useState<ReviewQueueSession | null>(null);
  const [botInitialSetup, setBotInitialSetup] =
    useState<BotInitialSetup | null>(null);
  const [botMatchReturnScreen, setBotMatchReturnScreen] =
    useState<Screen | null>(null);
  const [playingBot, setPlayingBot] = useState(false);
  const [playingRush, setPlayingRush] = useState(false);
  const [homeFilter, setHomeFilter] = useState<HomeFilter>("all");
  const [phaseFilter, setPhaseFilter] = useState<Phase | "">("");
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const [activeGroupTab, setActiveGroupTab] = useState<"variations" | "guide">(
    "variations",
  );
  const [guides, setGuides] = useState<GuidesMap>(() => loadGuides(accountId));
  const [searchQuery, setSearchQuery] = useState("");
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState<boolean>(() =>
    loadDesktopSidebarPref(),
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [searchPaletteOpen, setSearchPaletteOpen] = useState(false);
  const [session, setSession] = useState<PlaySession | null>(null);
  const [sessionKey, setSessionKey] = useState(0);
  const [navScrollTick, setNavScrollTick] = useState(0);
  const [statusMsg, setStatusMsg] = useState("");
  const [trash, setTrash] = useState<GameItem[]>([]);
  const [exportStamp, setExportStamp] = useState<number>(() =>
    getStoredTime("exportedAt", accountId),
  );
  const [backupAt, setBackupAt] = useState<number>(() =>
    getStoredTime("backupAt", accountId),
  );
  const [isDirty, setIsDirty] = useState(false);
  const [pendingSwReg, setPendingSwReg] = useState<
    ServiceWorkerRegistration | true | null
  >(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const guidesRef = useRef(guides);
  guidesRef.current = guides;
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const reviewSessionRef = useRef(reviewSession);
  reviewSessionRef.current = reviewSession;
  const returnStackRef = useRef<Screen[]>(returnStack);
  returnStackRef.current = returnStack;
  const botMatchReturnScreenRef = useRef<Screen | null>(botMatchReturnScreen);
  botMatchReturnScreenRef.current = botMatchReturnScreen;

  const setBotReturnTarget = useCallback((target: Screen | null) => {
    botMatchReturnScreenRef.current = target;
    setBotMatchReturnScreen(target);
  }, []);

  const clearReturnStack = useCallback(() => {
    returnStackRef.current = [];
    setReturnStack([]);
  }, []);

  const pushReturnScreen = useCallback((from: Screen) => {
    const prev = returnStackRef.current;
    if (prev[prev.length - 1] === from) return;
    const next = [...prev, from];
    returnStackRef.current = next;
    setReturnStack(next);
  }, []);

  const popReturnScreen = useCallback(
    (current: Screen, fallback: Screen = "home"): Screen => {
      const stack = returnStackRef.current;
      for (let i = stack.length - 1; i >= 0; i -= 1) {
        const candidate = stack[i];
        if (candidate === current) continue;
        if (
          TOOL_PLUGIN_IDS.has(candidate) &&
          !isPluginEnabled(settingsRef.current.plugins, candidate)
        ) {
          continue;
        }
        if (candidate === "play" && !sessionRef.current) continue;
        if (candidate === "review" && !reviewSessionRef.current) continue;
        const next = stack.slice(0, i);
        returnStackRef.current = next;
        setReturnStack(next);
        return candidate;
      }
      returnStackRef.current = [];
      setReturnStack([]);
      return fallback;
    },
    [],
  );

  const getCurrentReturnSource = useCallback((): Screen => {
    if (
      screen === "bots" &&
      botMatchReturnScreenRef.current === "endgames" &&
      isPluginEnabled(settingsRef.current.plugins, "endgames")
    ) {
      return "endgames";
    }
    return screen;
  }, [screen]);

  const showStatus = useCallback((msg: string) => {
    setStatusMsg(msg);
    if (statusTimerRef.current !== null) clearTimeout(statusTimerRef.current);
    statusTimerRef.current = setTimeout(() => setStatusMsg(""), 4000);
  }, []);

  const toggleSidebar = useCallback(() => {
    if (window.matchMedia("(min-width: 900px)").matches) {
      setDesktopSidebarOpen((prev) => {
        const next = !prev;
        try {
          localStorage.setItem("sidebarOpen", next ? "1" : "0");
        } catch {
          // ignore
        }
        return next;
      });
    } else {
      setMobileSidebarOpen((v) => !v);
    }
  }, []);

  useEffect(() => {
    if (!accountId) {
      setSearchPaletteOpen(false);
      return;
    }
    const onCmdSlash = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey) return;
      const isMod = (e.metaKey && !e.ctrlKey) || (e.ctrlKey && !e.metaKey);
      const isSlash = e.key === "/" || (!e.shiftKey && e.code === "Slash");
      if (!isMod || !isSlash) return;
      e.preventDefault();
      e.stopPropagation();
      setSearchPaletteOpen((prev) => !prev);
    };
    window.addEventListener("keydown", onCmdSlash, true);
    return () => window.removeEventListener("keydown", onCmdSlash, true);
  }, [accountId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (searchPaletteOpen) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableTarget(e.target)) return;
      if (
        screen === "play" ||
        screen === "analyze" ||
        (screen === "rush" && playingRush) ||
        (screen === "bots" && playingBot)
      ) {
        return;
      }
      if (e.key === "[") {
        e.preventDefault();
        toggleSidebar();
      } else if (e.key === "/") {
        e.preventDefault();
        if (window.matchMedia("(min-width: 900px)").matches) {
          setDesktopSidebarOpen(true);
          requestAnimationFrame(() => searchInputRef.current?.focus());
        } else {
          setMobileSidebarOpen(true);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen, playingBot, playingRush, searchPaletteOpen, toggleSidebar]);

  useEffect(() => {
    let active = true;
    const legacy = loadGames(accountId);
    setItems(legacy);
    itemsRef.current = legacy;
    setSettings(loadSettings(accountId));
    setExportStamp(getStoredTime("exportedAt", accountId));
    setBackupAt(getStoredTime("backupAt", accountId));
    setTrash([]);
    setBotArchive(loadBotArchive(accountId));
    setNemesisElo(loadNemesisElo(accountId));
    setActivityMap(loadActivity(accountId));
    setMoveStats(loadMoveStats(accountId));
    setEndgameProgress(loadEndgameProgress(accountId));
    setScoutingRecords(loadScoutingRecords(accountId));
    const loadedGuides = loadGuides(accountId);
    setGuides(loadedGuides);
    guidesRef.current = loadedGuides;
    setReviewSession(null);
    setBotInitialSetup(null);
    setBotReturnTarget(null);
    setPlayingBot(false);
    setPlayingRush(false);
    clearReturnStack();

    void idbLoadGames(accountId).then((idbGames) => {
      if (!active) return;
      if (idbGames !== null) {
        setItems(idbGames);
        itemsRef.current = idbGames;
      } else if (legacy.length > 0) {
        void idbSaveGames(legacy, accountId);
      }
    });
    return () => {
      active = false;
    };
  }, [accountId]);

  useEffect(() => {
    let active = true;
    void idbLoadGames(null).then((idbLegacy) => {
      if (!active) return;
      const count = idbLegacy?.length || loadGames(null).length;
      setLegacyGameCount(count);
    });
    return () => {
      active = false;
    };
  }, [activeUser]);

  useEffect(() => {
    const onSwUpdate = (e: CustomEvent<ServiceWorkerRegistration>) => {
      setPendingSwReg(e.detail || true);
    };
    window.addEventListener("sw-update-available", onSwUpdate);
    return () => window.removeEventListener("sw-update-available", onSwUpdate);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === "auto") {
      delete root.dataset.theme;
    } else {
      root.dataset.theme = settings.theme;
    }
    const mq =
      typeof window !== "undefined" && window.matchMedia
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;
    const applyAccent = () => {
      const isDark =
        settings.theme === "dark" ||
        (settings.theme === "auto" && (mq ? mq.matches : true));
      const { accent, hover, ink } = computeAccentPalette(
        settings.accentColor,
        isDark,
      );
      root.style.setProperty("--accent", accent);
      root.style.setProperty("--accent-hover", hover);
      root.style.setProperty("--accent-ink", ink);
    };
    applyAccent();
    const [light, dark] = BOARD_COLORS[settings.board] || BOARD_COLORS.brown;
    root.style.setProperty("--sl", light);
    root.style.setProperty("--sd", dark);
    document.body.classList.toggle("nocoords", !+settings.coords);
    document.body.dataset.pieces = settings.pieceStyle || "classic";
    setSoundPack(settings.soundPack || "classic");

    if (settings.theme === "auto" && mq) {
      mq.addEventListener("change", applyAccent);
      return () => mq.removeEventListener("change", applyAccent);
    }
    return undefined;
  }, [settings]);

  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  useLayoutEffect(() => {
    scrollPageToTop();
  }, [
    screen,
    sessionKey,
    homeFilter,
    phaseFilter,
    activeGroup,
    activeGroupTab,
    navScrollTick,
  ]);

  useEffect(() => {
    scrollPageToTop();
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      scrollPageToTop();
      raf2 = requestAnimationFrame(scrollPageToTop);
    });
    const timer = setTimeout(scrollPageToTop, 0);
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
      clearTimeout(timer);
    };
  }, [
    screen,
    sessionKey,
    homeFilter,
    phaseFilter,
    activeGroup,
    activeGroupTab,
    navScrollTick,
  ]);

  useEffect(() => {
    const myKey = accountStorageKey("notebook", accountId);
    const onStorage = (e: StorageEvent) => {
      if (e.key === myKey) setItems(loadGames(accountId));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [accountId]);

  useEffect(() => {
    const hash = window.location.hash || "";
    if (!hash.startsWith("#fen=")) return;
    if (!isPluginEnabled(settings.plugins, "analyze")) return;
    try {
      const fen = decodeURIComponent(hash.slice(5)).trim();
      if (fen) {
        setAnalyzeInitial({ tab: "fen", fen });
        returnStackRef.current = ["home"];
        setReturnStack(["home"]);
        setScreen("analyze");
      }
    } catch {
      // ignore invalid hash
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (screen === "play" && isDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [screen, isDirty]);

  useEffect(() => {
    if (!backupAt && items.length) {
      const now = Date.now();
      setStoredTime("backupAt", now, accountId);
      setBackupAt(now);
    }
  }, [backupAt, items.length, accountId]);

  useEffect(
    () => () => {
      if (statusTimerRef.current !== null) clearTimeout(statusTimerRef.current);
      if (trashTimerRef.current !== null) clearTimeout(trashTimerRef.current);
    },
    [],
  );

  const requireAuth = useCallback(
    (actionLabel = "create or upload games") => {
      if (accountId) return true;
      setAuthNotice(`Please sign in to ${actionLabel}.`);
      setScreen("auth");
      showStatus(`Please sign in to ${actionLabel}.`);
      return false;
    },
    [accountId, showStatus],
  );

  const commitItems = useCallback(
    (next: GameItem[]) => {
      if (!accountId) return false;
      setItems(next);
      itemsRef.current = next;
      void idbSaveGames(next, accountId);
      const lsOk = saveGames(next, accountId);
      if (!lsOk && typeof indexedDB === "undefined") {
        showStatus(
          "This browser can’t save. Changes will be lost when you close the page.",
        );
        return false;
      }
      return true;
    },
    [accountId, showStatus],
  );

  const handleSaveGame = useCallback(
    (g: GameItem) => {
      const next = itemsRef.current.filter((x) => x.id !== g.id).concat(g);
      return commitItems(next);
    },
    [commitItems],
  );

  const handleUpdateMarks = useCallback(
    (gameId: string, marks: MarksMap) => {
      const prev = itemsRef.current;
      if (!prev.some((x) => x.id === gameId)) return true;
      const next = prev.map((x) => (x.id === gameId ? { ...x, marks } : x));
      return commitItems(next);
    },
    [commitItems],
  );

  const handleUpdateComments = useCallback(
    (gameId: string, comments: CommentsMap) => {
      const prev = itemsRef.current;
      if (!prev.some((x) => x.id === gameId)) return true;
      const next = prev.map((x) => (x.id === gameId ? { ...x, comments } : x));
      return commitItems(next);
    },
    [commitItems],
  );

  const handleRecordReview = useCallback(
    (gameId: string, misses: number) => {
      if (!+settings.reviewEnabled) return null;
      const prev = itemsRef.current;
      const target = prev.find((x) => x.id === gameId);
      if (!target) return null;
      const review = recordReviewResult(target, misses, settings);
      const next = prev.map((x) => (x.id === gameId ? { ...x, review } : x));
      commitItems(next);
      return review;
    },
    [commitItems, settings],
  );

  const handleDeleteIds = useCallback(
    (ids: string[], customMsg?: string) => {
      const gone = itemsRef.current.filter((x) => ids.includes(x.id));
      if (gone.length) {
        setTrash((prev) => prev.concat(gone));
        if (trashTimerRef.current !== null) clearTimeout(trashTimerRef.current);
        trashTimerRef.current = setTimeout(() => setTrash([]), 8000);
      }
      const idSet = new Set(ids);
      commitItems(itemsRef.current.filter((x) => !idSet.has(x.id)));
      if (customMsg) showStatus(customMsg);
    },
    [commitItems, showStatus],
  );

  const handleUndo = useCallback(() => {
    if (trashTimerRef.current !== null) clearTimeout(trashTimerRef.current);
    const restored = trash;
    setTrash([]);
    if (!restored.length) return;
    const restoredIds = new Set(restored.map((g) => g.id));
    commitItems(
      itemsRef.current.filter((x) => !restoredIds.has(x.id)).concat(restored),
    );
  }, [trash, commitItems]);

  const commitSettings = useCallback(
    (patch: Partial<Settings>) => {
      const nextSettings: Settings = { ...settingsRef.current, ...patch };
      setSettings(nextSettings);
      settingsRef.current = nextSettings;
      if (!saveSettings(nextSettings, accountId)) {
        showStatus("This browser can’t save settings.");
        return false;
      }
      return true;
    },
    [accountId, showStatus],
  );

  const resetNotebookView = useCallback(() => {
    setHomeFilter("all");
    setPhaseFilter("");
    setActiveGroup(null);
    setActiveGroupTab("variations");
    setSearchQuery("");
  }, []);

  const activeGroupRef = useRef(activeGroup);
  activeGroupRef.current = activeGroup;

  const handleActiveGroupChange = useCallback((group: string | null) => {
    if (activeGroupRef.current !== group) {
      setActiveGroupTab("variations");
    }
    setActiveGroup(group);
    setNavScrollTick((n) => n + 1);
    scrollPageToTop();
  }, []);

  const handleActiveGroupTabChange = useCallback(
    (tab: "variations" | "guide") => {
      setActiveGroupTab(tab);
      setNavScrollTick((n) => n + 1);
      scrollPageToTop();
    },
    [],
  );

  const handleSaveGuide = useCallback(
    (gameName: string, content: string) => {
      const next: GuidesMap = { ...guidesRef.current, [gameName]: content };
      if (!saveGuides(next, accountId)) return false;
      guidesRef.current = next;
      setGuides(next);
      return true;
    },
    [accountId],
  );

  const handleResetGuide = useCallback(
    (gameName: string) => {
      if (!(gameName in guidesRef.current)) return;
      const next: GuidesMap = { ...guidesRef.current };
      delete next[gameName];
      saveGuides(next, accountId);
      guidesRef.current = next;
      setGuides(next);
    },
    [accountId],
  );

  const handleRenameGroup = useCallback(
    (oldName: string, newName: string) => {
      commitItems(
        itemsRef.current.map((x) =>
          x.name === oldName ? { ...x, name: newName } : x,
        ),
      );
      setActiveGroup((prev) => (prev === oldName ? newName : prev));
      if (oldName in guidesRef.current) {
        const next: GuidesMap = { ...guidesRef.current };
        next[newName] = next[oldName];
        delete next[oldName];
        saveGuides(next, accountId);
        guidesRef.current = next;
        setGuides(next);
      }
      const curPins = normalizePinnedGames(settingsRef.current.pinnedGames);
      if (curPins.includes(oldName)) {
        commitSettings({
          pinnedGames: normalizePinnedGames(
            curPins.map((n) => (n === oldName ? newName : n)),
          ),
        });
      }
    },
    [accountId, commitItems, commitSettings],
  );

  const handleTogglePin = useCallback(
    (name: string) => {
      const target = String(name || "").trim();
      if (!target) return;
      const curPins = normalizePinnedGames(settingsRef.current.pinnedGames);
      if (curPins.includes(target)) {
        if (
          commitSettings({ pinnedGames: curPins.filter((n) => n !== target) })
        ) {
          showStatus(`Unpinned "${target}".`);
        }
        return;
      }

      const liveNames = new Set(itemsRef.current.map((g) => g.name));
      const livePins = curPins.filter((n) => liveNames.has(n));
      if (livePins.length >= MAX_PINNED_GAMES) {
        showStatus(
          `You can pin up to ${MAX_PINNED_GAMES} games. Unpin one first.`,
        );
        return;
      }
      if (commitSettings({ pinnedGames: [...livePins, target] })) {
        showStatus(`Pinned "${target}" to sidebar.`);
      }
    },
    [commitSettings, showStatus],
  );

  const handleMovePin = useCallback(
    (name: string, direction: number) => {
      const liveNames = new Set(itemsRef.current.map((g) => g.name));
      const livePins = normalizePinnedGames(
        settingsRef.current.pinnedGames,
      ).filter((n) => liveNames.has(n));
      const idx = livePins.indexOf(name);
      const nextIdx = idx + direction;
      if (idx === -1 || nextIdx < 0 || nextIdx >= livePins.length) return;
      const nextPins = livePins.slice();
      [nextPins[idx], nextPins[nextIdx]] = [nextPins[nextIdx], nextPins[idx]];
      commitSettings({ pinnedGames: nextPins });
    },
    [commitSettings],
  );

  const handleClearPins = useCallback(() => {
    if (!normalizePinnedGames(settingsRef.current.pinnedGames).length) return;
    if (commitSettings({ pinnedGames: [] })) {
      showStatus("Unpinned all games.");
    }
  }, [commitSettings, showStatus]);

  const handleToggleBookmark = useCallback(
    (gameId: string) => {
      const target = String(gameId || "").trim();
      if (!target) return;
      const curBookmarks = normalizeBookmarkedIds(
        settingsRef.current.bookmarkedIds,
      );
      const item = itemsRef.current.find((g) => g.id === target);
      const label = item?.vari || item?.name || "variation";
      if (curBookmarks.includes(target)) {
        if (
          commitSettings({
            bookmarkedIds: curBookmarks.filter((id) => id !== target),
          })
        ) {
          showStatus(`Removed bookmark: "${label}".`);
        }
        return;
      }

      const liveIds = new Set(itemsRef.current.map((g) => g.id));
      if (
        commitSettings({
          bookmarkedIds: [
            ...curBookmarks.filter((id) => liveIds.has(id)),
            target,
          ],
        })
      ) {
        showStatus(`Bookmarked "${label}".`);
      }
    },
    [commitSettings, showStatus],
  );

  const handleChangeSetting = useCallback(
    (key: keyof Settings, rawValue: string | number) => {
      const isNumeric = (NUMERIC_SETTING_KEYS as readonly string[]).includes(
        key,
      );
      const value = isNumeric ? +rawValue : rawValue;
      setSettings((prev) => {
        const next = { ...prev, [key]: value } as Settings;
        if (!saveSettings(next, accountId)) {
          showStatus("This browser can’t save settings.");
        }
        return next;
      });
      if (key === "reviewEnabled" && !+value && homeFilter === "due") {
        setHomeFilter("all");
      }
    },
    [accountId, homeFilter, showStatus],
  );

  const handleTogglePlugin = useCallback(
    (pluginId: ToolPluginId, enabled: boolean) => {
      if (!TOOL_PLUGIN_IDS.has(pluginId)) return;
      setSettings((prev) => {
        const nextPlugins: PluginMap = {
          ...normalizePlugins(prev.plugins),
          [pluginId]: !!enabled,
        };
        const next: Settings = { ...prev, plugins: nextPlugins };
        if (!saveSettings(next, accountId)) {
          showStatus("This browser can’t save settings.");
        }
        return next;
      });
      if (!enabled) {
        if (screen === pluginId) setScreen("home");
        if (returnStackRef.current.includes(pluginId)) {
          const nextStack = returnStackRef.current.filter((s) => s !== pluginId);
          returnStackRef.current = nextStack;
          setReturnStack(nextStack);
        }
        if (pluginId === "bots" || botMatchReturnScreenRef.current === pluginId) {
          setBotReturnTarget(null);
        }
        if (pluginId === "bots") setPlayingBot(false);
        if (pluginId === "rush") setPlayingRush(false);
      }
    },
    [accountId, screen, setBotReturnTarget, showStatus],
  );

  const handleSetAllPlugins = useCallback(
    (enabled: boolean) => {
      const nextPlugins: PluginMap = enabled
        ? { ...DEFAULT_ENABLED_PLUGINS }
        : TOOL_PLUGINS.reduce((acc, p) => {
            acc[p.id] = false;
            return acc;
          }, {} as PluginMap);
      setSettings((prev) => {
        const next: Settings = { ...prev, plugins: nextPlugins };
        if (!saveSettings(next, accountId)) {
          showStatus("This browser can’t save settings.");
        }
        return next;
      });
      if (!enabled) {
        if (TOOL_PLUGIN_IDS.has(screen)) setScreen("home");
        const nextStack = returnStackRef.current.filter(
          (s) => !TOOL_PLUGIN_IDS.has(s),
        );
        returnStackRef.current = nextStack;
        setReturnStack(nextStack);
        setBotReturnTarget(null);
        setPlayingBot(false);
        setPlayingRush(false);
      }
    },
    [accountId, screen, setBotReturnTarget, showStatus],
  );

  const handleExport = useCallback(
    (target?: string | string[]) => {
      const res = exportGamesToFile(itemsRef.current, target, accountId);
      if (res.fullExport && res.ok) {
        const now = Date.now();
        setStoredTime("backupAt", now, accountId);
        setStoredTime("exportedAt", now, accountId);
        setExportStamp(now);
        setBackupAt(now);
      }
      showStatus(res.message);
    },
    [accountId, showStatus],
  );

  const handleExportPgn = useCallback(
    (target?: string | string[]) => {
      const res = exportGamesToPgnFile(itemsRef.current, target);
      showStatus(res.message);
    },
    [showStatus],
  );

  const handleImportFiles = useCallback(
    async (files: File[]) => {
      if (!requireAuth("upload files")) return;
      const prev = itemsRef.current;
      const res = await parseImportFiles(files, prev);
      if (!res) return;
      if (res.added > 0) {
        if (!commitItems(res.next)) {
          setItems(prev);
          itemsRef.current = prev;
          return;
        }
      }
      showStatus(res.message);
    },
    [commitItems, requireAuth, showStatus],
  );

  const handleImportPackUrl = useCallback(
    async (url: string, label: string) => {
      if (!requireAuth("load library packs")) return;
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error("Failed to fetch pack");
        const text = await res.text();
        const file = new File([text], `${label}.txt`, { type: "text/plain" });
        const parsed = await parseImportFiles([file], itemsRef.current);
        if (!parsed) {
          showStatus(`Couldn’t load ${label}.`);
          return;
        }
        if (parsed.added > 0) {
          commitItems(parsed.next);
        }
        showStatus(
          parsed.added > 0
            ? `Loaded ${parsed.added} variation(s) from ${label}.`
            : `${label} is already in your notebook.`,
        );
      } catch {
        showStatus(`Couldn’t load ${label}. Check your connection.`);
      }
    },
    [commitItems, requireAuth, showStatus],
  );

  const openPlay = useCallback(
    (
      game: GameDraft,
      mode: PlayMode,
      drill: string[][] | null = null,
      explicitReturn?: Screen,
    ) => {
      if (!requireAuth("open or create games")) return;
      const fromScreen = getCurrentReturnSource();
      setPlayingBot(false);
      setPlayingRush(false);
      setBotReturnTarget(null);
      if (explicitReturn) {
        returnStackRef.current = [explicitReturn];
        setReturnStack([explicitReturn]);
      } else if (screen !== "play") {
        pushReturnScreen(fromScreen);
      }
      setSession({ game, mode, drill });
      setSessionKey((k) => k + 1);
      setNavScrollTick((n) => n + 1);
      setIsDirty(false);
      setScreen("play");
      scrollPageToTop();
    },
    [
      getCurrentReturnSource,
      pushReturnScreen,
      requireAuth,
      screen,
      setBotReturnTarget,
    ],
  );

  const handlePractiseAll = useCallback(
    (all: readonly GameItem[]) => {
      const sideOf = (g: GameItem) => g.side || makeBoard(g.fen || "").turn();
      const first = all[0];
      if (!first) return;
      let set = all.filter(
        (g) => g.moves && g.fen === first.fen && sideOf(g) === sideOf(first),
      );
      if (!set.length) {
        showStatus("Add some moves to these variations first.");
        return;
      }
      if (+settings.reviewEnabled) {
        set = sortForReview(set, settings.reviewOrder);
      }
      const drillLines = set
        .flatMap((g) => [g.moves, ...(g.branches || [])])
        .map((m) => m.split(" "));
      openPlay(
        {
          ...set[0],
          id: null,
          vari: "all variations",
          notes: "",
          comments: Object.assign({}, ...set.map((g) => g.comments || {})),
        },
        "practice",
        drillLines,
      );
      if (set.length < all.length) {
        showStatus(
          `Drilling ${set.length} of ${all.length} variations: the ones with the same side and start position.`,
        );
      }
    },
    [openPlay, settings.reviewEnabled, settings.reviewOrder, showStatus],
  );

  const handleImportPgnGames = useCallback(
    (games: GameItem[], openFirst = false) => {
      if (!requireAuth("import PGN games")) return;
      const prev = itemsRef.current;
      const merged = mergeGamesWithDedup(games, prev);
      if (merged.added > 0) {
        if (!commitItems(merged.next)) {
          setItems(prev);
          itemsRef.current = prev;
          return;
        }
      }
      const msg =
        merged.added > 0
          ? `Imported ${merged.added} game(s)` +
            (merged.same > 0 ? `. Already there: ${merged.same}.` : ".")
          : `Already in notebook (${merged.same} duplicate(s)).`;
      showStatus(msg);

      if (openFirst && games.length === 1) {
        const target =
          merged.added > 0
            ? games[0]
            : prev.find(
                (a) => a.moves === games[0].moves && a.name === games[0].name,
              ) || games[0];
        openPlay(target, "study", null, "notebook");
      } else {
        clearReturnStack();
        setScreen("notebook");
      }
    },
    [clearReturnStack, commitItems, openPlay, requireAuth, showStatus],
  );

  const handleNavigate = useCallback(
    (target: Screen, opts: NavigateOptions = {}) => {
      if (
        TOOL_PLUGIN_IDS.has(target) &&
        !isPluginEnabled(settings.plugins, target)
      ) {
        const plugin = getToolPlugin(target);
        showStatus(
          `${plugin?.name || "This tool"} is turned off. Enable it in Settings → Tool plugins.`,
        );
        return;
      }
      const fromScreen = getCurrentReturnSource();
      if (target !== "bots") {
        setPlayingBot(false);
        setBotReturnTarget(null);
      }
      if (target !== "rush") {
        setPlayingRush(false);
      }
      if (
        target === "pgn" ||
        target === "fen" ||
        target === "auth" ||
        target === "analyze"
      ) {
        if (screen !== target) {
          pushReturnScreen(fromScreen);
        }
      } else {
        clearReturnStack();
      }
      if (target === "analyze") {
        setAnalyzeInitial(opts.analyzeInitial || null);
      }
      if (target === "notebook") {
        if (opts.filter !== undefined) setHomeFilter(opts.filter);
        if (opts.phase !== undefined) setPhaseFilter(opts.phase);
        handleActiveGroupChange(opts.group !== undefined ? opts.group : null);
      }
      setScreen(target);
      setNavScrollTick((n) => n + 1);
      scrollPageToTop();
    },
    [
      clearReturnStack,
      getCurrentReturnSource,
      handleActiveGroupChange,
      pushReturnScreen,
      screen,
      setBotReturnTarget,
      settings.plugins,
      showStatus,
    ],
  );

  const handleAuthSuccess = useCallback(
    async (
      account: AccountSummary,
      isSignup: boolean,
      opts: { importLegacy?: boolean } = {},
    ) => {
      setAuthNotice("");
      if (isSignup && opts.importLegacy) {
        const legacyGames = (await idbLoadGames(null)) || loadGames(null);
        if (legacyGames.length > 0) {
          await idbSaveGames(legacyGames, account.id);
          saveGames(legacyGames, account.id);
          setItems(legacyGames);
          itemsRef.current = legacyGames;
        }
      }
      setActiveUser(account);
      resetNotebookView();
      setSession(null);
      setBotInitialSetup(null);
      setBotReturnTarget(null);
      setPlayingBot(false);
      setPlayingRush(false);
      clearReturnStack();
      setIsDirty(false);
      setScreen("home");
      showStatus(
        isSignup
          ? `Created account "${account.username}".`
          : `Signed in as "${account.username}".`,
      );
    },
    [clearReturnStack, resetNotebookView, setBotReturnTarget, showStatus],
  );

  const handleSignOut = useCallback(() => {
    signOutAccount();
    setActiveUser(null);
    setAuthNotice("");
    resetNotebookView();
    setSession(null);
    setBotInitialSetup(null);
    setBotReturnTarget(null);
    setPlayingBot(false);
    setPlayingRush(false);
    clearReturnStack();
    setIsDirty(false);
    setScreen("auth");
    showStatus("Signed out.");
  }, [clearReturnStack, resetNotebookView, setBotReturnTarget, showStatus]);

  const handleDeleteAccount = useCallback(() => {
    if (!activeUser) return;
    const id = activeUser.id;
    const name = activeUser.username;
    void idbDeleteAccountGames(id);
    clearAccountLocalStorage(id);
    deleteAccountRecord(id);
    setActiveUser(null);
    setAuthNotice("");
    resetNotebookView();
    setSession(null);
    setBotInitialSetup(null);
    setBotReturnTarget(null);
    setPlayingBot(false);
    setPlayingRush(false);
    clearReturnStack();
    setIsDirty(false);
    setScreen("auth");
    showStatus(`Deleted account "${name}".`);
  }, [
    activeUser,
    clearReturnStack,
    resetNotebookView,
    setBotReturnTarget,
    showStatus,
  ]);

  const reviewEnabled = !!+settings.reviewEnabled;
  const dueCount = useMemo(
    () => (reviewEnabled ? getDueGames(items).length : 0),
    [items, reviewEnabled],
  );
  const problemPositions = useMemo(
    () => getProblemPositions(moveStats),
    [moveStats],
  );

  const phaseCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const g of items) {
      const k = g.kind || "Games";
      counts[k] = (counts[k] || 0) + 1;
    }
    return counts;
  }, [items]);

  const { groupCounts, groupKinds } = useMemo(() => {
    const counts: Record<string, number> = {};
    const kinds: Record<string, string> = {};
    for (const g of items) {
      counts[g.name] = (counts[g.name] || 0) + 1;
      if (!(g.name in kinds)) kinds[g.name] = g.kind || "Games";
    }
    return { groupCounts: counts, groupKinds: kinds };
  }, [items]);

  const pinnedGames = useMemo(
    () =>
      normalizePinnedGames(settings.pinnedGames).filter(
        (name) => groupCounts[name] > 0,
      ),
    [settings.pinnedGames, groupCounts],
  );

  const bookmarkedIds = useMemo(() => {
    const liveIds = new Set(items.map((g) => g.id));
    return normalizeBookmarkedIds(settings.bookmarkedIds).filter((id) =>
      liveIds.has(id),
    );
  }, [settings.bookmarkedIds, items]);

  const showReminder =
    items.length > 0 &&
    backupAt > 0 &&
    settings.remind > 0 &&
    Date.now() - backupAt > settings.remind * 864e5;

  const handleRecordActivity = useCallback(
    (amount = 1) => {
      if (!accountId) return;
      setActivityMap(recordActivity(accountId, amount));
    },
    [accountId],
  );

  const handleRecordMoveAttempt = useCallback(
    (input: RecordMoveAttemptInput) => {
      if (!accountId) return;
      setMoveStats(recordMoveAttempt(accountId, input));
    },
    [accountId],
  );

  const handleEndgameFinished = useCallback(
    (endgame: EndgameChallenge, result: GameResult, moveCount: number) => {
      if (!accountId) return;
      setEndgameProgress(
        recordEndgameResult(accountId, endgame.id, endgame.goal, result, moveCount),
      );
    },
    [accountId],
  );

  const handleSaveReviewSummary = useCallback(
    (record: ScoutingGameRecord) => {
      if (!accountId) return;
      setScoutingRecords(appendScoutingRecord(record, accountId));
    },
    [accountId],
  );

  const handleClearScouting = useCallback(() => {
    if (!accountId) return;
    clearScoutingRecords(accountId);
    setScoutingRecords([]);
    showStatus("Cleared scouting report history.");
  }, [accountId, showStatus]);

  const startReviewQueue = useCallback(
    (mode: "due" | "problems") => {
      if (!requireAuth("run the review queue")) return;
      const fromScreen = getCurrentReturnSource();
      setPlayingBot(false);
      setPlayingRush(false);
      setBotReturnTarget(null);
      if (screen !== "review") {
        pushReturnScreen(fromScreen);
      }
      if (mode === "problems") {
        setReviewSession({
          mode: "problems",
          items: [],
          problemPositions: getProblemPositions(moveStats),
        });
      } else {
        const dueItems = sortForReview(
          getDueGames(itemsRef.current),
          settings.reviewOrder,
        );
        setReviewSession({ mode: "due", items: dueItems });
      }
      setScreen("review");
    },
    [
      getCurrentReturnSource,
      moveStats,
      pushReturnScreen,
      requireAuth,
      screen,
      setBotReturnTarget,
      settings.reviewOrder,
    ],
  );

  const handleArchiveBotGame = useCallback(
    (entry: BotArchiveEntry) => {
      const next = appendBotGame(entry, accountId);
      setBotArchive(next);
      handleRecordActivity(2);
      if (entry.isNemesis) {
        const nextElo = updateNemesisElo(accountId, entry.result);
        setNemesisElo(nextElo);
      }
    },
    [accountId, handleRecordActivity],
  );

  const handleDeleteBotGame = useCallback(
    (id: string) => {
      const next = deleteBotGame(id, accountId);
      setBotArchive(next);
      showStatus("Deleted archived bot game.");
    },
    [accountId, showStatus],
  );

  const handleClearBotArchive = useCallback(() => {
    clearBotArchive(accountId);
    setBotArchive([]);
    showStatus("Cleared bot game archive.");
  }, [accountId, showStatus]);

  const handleClearAllData = useCallback(() => {
    if (!accountId) return;
    void idbDeleteAccountGames(accountId);
    clearAccountLocalStorage(accountId);
    clearBotArchive(accountId);
    clearActivity(accountId);
    clearNemesisElo(accountId);
    clearMoveStats(accountId);
    clearEndgameProgress(accountId);
    clearScoutingRecords(accountId);
    clearWoodpecker(accountId);
    try {
      localStorage.removeItem(accountStorageKey("puzzleRating", accountId));
    } catch {
      // ignore
    }
    setItems([]);
    itemsRef.current = [];
    setBotArchive([]);
    setActivityMap({});
    setMoveStats({});
    setEndgameProgress({});
    setScoutingRecords([]);
    setGuides({});
    guidesRef.current = {};
    setReviewSession(null);
    setNemesisElo(DEFAULT_NEMESIS_ELO);
    setTrash([]);
    setExportStamp(0);
    setBackupAt(0);
    setSettings(loadSettings(accountId));
    resetNotebookView();
    showStatus("All notebook data and bot game history cleared.");
  }, [accountId, resetNotebookView, showStatus]);

  const handleToggleSound = useCallback(() => {
    handleChangeSetting("sound", +settings.sound ? 0 : 1);
  }, [handleChangeSetting, settings.sound]);

  const handlePlayFromPosition = useCallback(
    (setup: BotInitialSetup) => {
      if (!isPluginEnabled(settings.plugins, "bots")) {
        showStatus(
          "Play vs Bots is turned off. Enable it in Settings → Tool plugins.",
        );
        return;
      }
      setPlayingBot(false);
      setPlayingRush(false);
      setBotReturnTarget(null);
      setBotInitialSetup(setup);
      setScreen("bots");
    },
    [setBotReturnTarget, settings.plugins, showStatus],
  );

  useEffect(() => {
    if (TOOL_PLUGIN_IDS.has(screen) && !isPluginEnabled(settings.plugins, screen)) {
      setBotReturnTarget(null);
      setPlayingBot(false);
      setPlayingRush(false);
      setScreen("home");
    }
  }, [screen, setBotReturnTarget, settings.plugins]);

  const botsEnabled = isPluginEnabled(settings.plugins, "bots");
  const rushEnabled = isPluginEnabled(settings.plugins, "rush");
  const coordsEnabled = isPluginEnabled(settings.plugins, "coords");
  const endgamesEnabled = isPluginEnabled(settings.plugins, "endgames");
  const guessEnabled = isPluginEnabled(settings.plugins, "guess");
  const statsEnabled = isPluginEnabled(settings.plugins, "stats");
  const analyzeEnabled = isPluginEnabled(settings.plugins, "analyze");
  const pgnEnabled = isPluginEnabled(settings.plugins, "pgn");
  const fenEnabled = isPluginEnabled(settings.plugins, "fen");

  const showSidebar =
    screen !== "play" &&
    screen !== "analyze" &&
    screen !== "review" &&
    !(screen === "rush" && playingRush) &&
    !(screen === "bots" && playingBot);

  if (!activeUser) {
    return (
      <>
        <AuthView
          activeUser={null}
          isGate
          notice={authNotice}
          legacyGameCount={legacyGameCount}
          onAuthSuccess={(acc, isSignup, opts) => {
            void handleAuthSuccess(acc, isSignup, opts);
          }}
          onSignOut={handleSignOut}
          onClose={() => {}}
        />
        <Toasts
          statusMsg={statusMsg}
          undoCount={0}
          onUndo={() => {}}
          updateReady={!!pendingSwReg}
          onApplyUpdate={() => {
            setPendingSwReg(null);
            window.location.reload();
          }}
        />
      </>
    );
  }

  return (
    <div className={showSidebar ? "flex min-h-screen" : ""}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.json,.pgn,text/plain,application/x-chess-pgn"
        multiple
        hidden
        onChange={(e) => {
          const files = e.target.files ? [...e.target.files] : [];
          e.target.value = "";
          if (files.length) void handleImportFiles(files);
        }}
      />

      {showSidebar && (
        <Sidebar
          activeScreen={screen}
          homeFilter={homeFilter}
          phaseFilter={phaseFilter}
          activeGroup={activeGroup}
          pinnedGames={pinnedGames}
          groupCounts={groupCounts}
          phaseCounts={phaseCounts}
          totalCount={items.length}
          bookmarkCount={bookmarkedIds.length}
          dueCount={dueCount}
          problemCount={problemPositions.length}
          reviewEnabled={reviewEnabled}
          onStartReviewQueue={startReviewQueue}
          plugins={settings.plugins}
          activeUser={activeUser}
          searchQuery={searchQuery}
          searchInputRef={searchInputRef}
          desktopOpen={desktopSidebarOpen}
          mobileOpen={mobileSidebarOpen}
          onSearchChange={(val) => {
            setSearchQuery(val);
            if (screen !== "notebook" && val.trim()) setScreen("notebook");
          }}
          onTogglePin={handleTogglePin}
          onToggleDesktop={toggleSidebar}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          onNewGame={() =>
            openPlay({ kind: settings.kind, side: settings.side }, "record")
          }
          onNavigate={handleNavigate}
        />
      )}

      <div className={showSidebar ? "min-w-0 flex-1" : ""}>
        {screen === "home" && (
          <DashboardView
            activeUser={activeUser}
            items={items}
            phaseCounts={phaseCounts}
            pinnedGames={pinnedGames}
            groupCounts={groupCounts}
            groupKinds={groupKinds}
            botArchive={botArchive}
            activityMap={activityMap}
            moveStats={moveStats}
            nemesisElo={nemesisElo}
            dailyGoal={settings.dailyGoal || 10}
            accountId={accountId}
            reviewEnabled={reviewEnabled}
            plugins={settings.plugins}
            showReminder={showReminder}
            sidebarDesktopOpen={desktopSidebarOpen}
            onToggleSidebar={toggleSidebar}
            onNewGame={() =>
              openPlay({ kind: settings.kind, side: settings.side }, "record")
            }
            onNavigate={handleNavigate}
            onStartReviewQueue={startReviewQueue}
            onExport={handleExport}
          />
        )}

        {screen === "notebook" && (
          <HomeView
            items={items}
            homeFilter={homeFilter}
            phaseFilter={phaseFilter}
            activeGroup={activeGroup}
            onActiveGroupChange={handleActiveGroupChange}
            activeGroupTab={activeGroupTab}
            onActiveGroupTabChange={handleActiveGroupTabChange}
            guides={guides}
            onSaveGuide={handleSaveGuide}
            onResetGuide={handleResetGuide}
            onNotify={showStatus}
            pinnedGames={pinnedGames}
            onTogglePin={handleTogglePin}
            bookmarkedIds={bookmarkedIds}
            onToggleBookmark={handleToggleBookmark}
            searchQuery={searchQuery}
            reviewEnabled={reviewEnabled}
            reviewShowBadge={!!+settings.reviewShowBadge}
            moveStats={moveStats}
            onStartReviewQueue={startReviewQueue}
            sidebarDesktopOpen={desktopSidebarOpen}
            onToggleSidebar={toggleSidebar}
            onOpenGame={(g, mode) => openPlay(g, mode)}
            onAddVariation={(name, sample) => {
              openPlay({ name, kind: sample.kind, fen: sample.fen }, "record");
            }}
            onPractiseAll={handlePractiseAll}
            onExport={handleExport}
            onExportPgn={handleExportPgn}
            onRenameGroup={handleRenameGroup}
            onDeleteIds={handleDeleteIds}
            onOpenLibrary={() => setScreen("library")}
            showReminder={showReminder}
          />
        )}

        {screen === "library" && (
          <LibraryView
            items={items}
            sidebarDesktopOpen={desktopSidebarOpen}
            onImportPackUrl={handleImportPackUrl}
            onToggleSidebar={toggleSidebar}
          />
        )}

        {screen === "settings" && (
          <SettingsView
            items={items}
            settings={settings}
            activeUser={activeUser}
            pinnedGames={pinnedGames}
            groupCounts={groupCounts}
            groupKinds={groupKinds}
            onTogglePin={handleTogglePin}
            onMovePin={handleMovePin}
            onClearPins={handleClearPins}
            sidebarDesktopOpen={desktopSidebarOpen}
            exportStamp={exportStamp}
            onChangeSetting={handleChangeSetting}
            onTogglePlugin={handleTogglePlugin}
            onSetAllPlugins={handleSetAllPlugins}
            onToggleSidebar={toggleSidebar}
            onOpenAuth={() => {
              pushReturnScreen("settings");
              setScreen("auth");
            }}
            onSignOut={handleSignOut}
            onDeleteAccount={handleDeleteAccount}
            onExportAll={() => handleExport()}
            onExportAllPgn={() => handleExportPgn()}
            onImportTrigger={() => fileInputRef.current?.click()}
            onDeleteAll={() => {
              if (!itemsRef.current.length) {
                showStatus("There are no games to delete.");
                return;
              }
              handleDeleteIds(itemsRef.current.map((g) => g.id));
            }}
            onClearAllData={handleClearAllData}
            botArchiveCount={botArchive.length}
          />
        )}

        {screen === "bots" && botsEnabled && (
          <BotsView
            archive={botArchive}
            nemesisElo={nemesisElo}
            initialSetup={botInitialSetup}
            onClearInitialSetup={() => setBotInitialSetup(null)}
            settings={settings}
            onToggleSound={handleToggleSound}
            sidebarDesktopOpen={desktopSidebarOpen}
            onToggleSidebar={toggleSidebar}
            onArchiveGame={handleArchiveBotGame}
            onEndgameFinished={handleEndgameFinished}
            onDeleteArchivedGame={handleDeleteBotGame}
            onClearArchive={handleClearBotArchive}
            onAnalyze={
              analyzeEnabled
                ? (data) => {
                    const fromScreen =
                      botMatchReturnScreenRef.current === "endgames" &&
                      endgamesEnabled
                        ? "endgames"
                        : "bots";
                    setBotReturnTarget(null);
                    pushReturnScreen(fromScreen);
                    setAnalyzeInitial(data);
                    setScreen("analyze");
                  }
                : undefined
            }
            onSaveGame={handleSaveGame}
            onNotify={showStatus}
            onPlayingChange={setPlayingBot}
            onExitMatch={
              botMatchReturnScreen
                ? () => {
                    const target = botMatchReturnScreen;
                    setBotReturnTarget(null);
                    setPlayingBot(false);
                    const allowed =
                      !TOOL_PLUGIN_IDS.has(target) ||
                      isPluginEnabled(settingsRef.current.plugins, target);
                    setScreen(allowed ? target : "home");
                  }
                : undefined
            }
          />
        )}

        {screen === "coords" && coordsEnabled && (
          <CoordinateTrainerView
            items={items}
            accountId={accountId}
            settings={settings}
            sidebarDesktopOpen={desktopSidebarOpen}
            onToggleSidebar={toggleSidebar}
            onToggleSound={handleToggleSound}
            onActivity={handleRecordActivity}
          />
        )}

        {screen === "endgames" && endgamesEnabled && (
          <EndgameArenaView
            items={items}
            progressMap={endgameProgress}
            botsEnabled={botsEnabled}
            sidebarDesktopOpen={desktopSidebarOpen}
            onToggleSidebar={toggleSidebar}
            onStartEndgame={(endgame) => {
              if (!botsEnabled) {
                showStatus(
                  "Enable Play vs Bots in Settings → Tool plugins to spar endgames.",
                );
                return;
              }
              setPlayingRush(false);
              setPlayingBot(true);
              setBotReturnTarget("endgames");
              setBotInitialSetup({ endgame });
              setScreen("bots");
            }}
          />
        )}

        {screen === "guess" && guessEnabled && (
          <GuessTheMoveView
            items={items}
            settings={settings}
            sidebarDesktopOpen={desktopSidebarOpen}
            onToggleSidebar={toggleSidebar}
            onToggleSound={handleToggleSound}
            onActivity={handleRecordActivity}
            onAnalyze={
              analyzeEnabled
                ? (data) => {
                    pushReturnScreen("guess");
                    setAnalyzeInitial(data);
                    setScreen("analyze");
                  }
                : undefined
            }
          />
        )}

        {screen === "auth" && (
          <AuthView
            activeUser={activeUser}
            onAuthSuccess={(acc, isSignup, opts) => {
              void handleAuthSuccess(acc, isSignup, opts);
            }}
            onSignOut={handleSignOut}
            onClose={() => setScreen(popReturnScreen("auth"))}
          />
        )}

        {screen === "pgn" && pgnEnabled && (
          <PgnImportView
            defaultSide={settings.side}
            onClose={() => setScreen(popReturnScreen("pgn"))}
            onImportGames={(games) => handleImportPgnGames(games, false)}
            onOpenImportedGame={(game) => handleImportPgnGames([game], true)}
          />
        )}

        {screen === "fen" && fenEnabled && (
          <FenBuilderView
            onClose={() => setScreen(popReturnScreen("fen"))}
            onNotify={showStatus}
            onPlayFromPosition={botsEnabled ? handlePlayFromPosition : undefined}
            onOpenPosition={(fen, turn) =>
              openPlay(
                {
                  kind: fen ? "Puzzle" : settings.kind,
                  side: turn,
                  fen,
                },
                "record",
              )
            }
          />
        )}

        {screen === "rush" && rushEnabled && (
          <PuzzleRushView
            items={items}
            accountId={accountId}
            settings={settings}
            sidebarDesktopOpen={desktopSidebarOpen}
            onToggleSidebar={toggleSidebar}
            onToggleSound={handleToggleSound}
            onOpenLibrary={() => setScreen("library")}
            onPlayingChange={setPlayingRush}
            onActivity={handleRecordActivity}
          />
        )}

        {screen === "stats" && statsEnabled && (
          <StatsView
            items={items}
            botArchive={botArchive}
            activityMap={activityMap}
            moveStats={moveStats}
            scoutingRecords={scoutingRecords}
            onClearScouting={handleClearScouting}
            nemesisElo={nemesisElo}
            dailyGoal={settings.dailyGoal || 10}
            accountId={accountId}
            reviewEnabled={reviewEnabled}
            sidebarDesktopOpen={desktopSidebarOpen}
            onToggleSidebar={toggleSidebar}
          />
        )}

        {screen === "analyze" && analyzeEnabled && (
          <AnalyzeView
            key={
              analyzeInitial
                ? `${analyzeInitial.tab}-${(analyzeInitial.pgn || analyzeInitial.fen || "").slice(0, 32)}`
                : "analyze"
            }
            initialData={analyzeInitial}
            items={items}
            settings={settings}
            onToggleSound={handleToggleSound}
            onPlayFromPosition={botsEnabled ? handlePlayFromPosition : undefined}
            onSaveGame={handleSaveGame}
            onSaveReviewSummary={handleSaveReviewSummary}
            onBack={() => {
              setAnalyzeInitial(null);
              if (window.location.hash.startsWith("#fen=")) {
                window.history.replaceState(null, "", window.location.pathname);
              }
              setScreen(popReturnScreen("analyze", "home"));
            }}
            onNotify={showStatus}
          />
        )}

        {screen === "review" && reviewSession && (
          <ReviewQueueView
            session={reviewSession}
            settings={settings}
            onBack={() => {
              setReviewSession(null);
              setScreen(popReturnScreen("review", "notebook"));
            }}
            onToggleSound={handleToggleSound}
            onRecordReview={(id, misses) => {
              handleRecordReview(id, misses);
            }}
            onRecordMoveAttempt={handleRecordMoveAttempt}
            onActivity={handleRecordActivity}
          />
        )}

        {screen === "play" && session && (
          <PlayView
            key={sessionKey}
            session={session}
            items={items}
            settings={settings}
            fenBuilderEnabled={fenEnabled}
            onSaveGame={handleSaveGame}
            onUpdateMarks={handleUpdateMarks}
            onUpdateComments={handleUpdateComments}
            onRecordReview={handleRecordReview}
            onRecordMoveAttempt={handleRecordMoveAttempt}
            onExportPgn={handleExportPgn}
            onToggleSound={handleToggleSound}
            bookmarkedIds={bookmarkedIds}
            onToggleBookmark={handleToggleBookmark}
            onPlayFromPosition={botsEnabled ? handlePlayFromPosition : undefined}
            onAnalyze={
              analyzeEnabled
                ? (data) => {
                    pushReturnScreen("play");
                    setAnalyzeInitial(data);
                    setScreen("analyze");
                  }
                : undefined
            }
            onBack={() => {
              setIsDirty(false);
              setScreen(popReturnScreen("play", "notebook"));
            }}
            onDirtyChange={setIsDirty}
            onNotify={showStatus}
          />
        )}
      </div>

      <SearchPalette
        open={searchPaletteOpen}
        onClose={() => setSearchPaletteOpen(false)}
        items={items}
        pinnedGames={pinnedGames}
        bookmarkedIds={bookmarkedIds}
        reviewEnabled={reviewEnabled}
        dueCount={dueCount}
        problemCount={problemPositions.length}
        plugins={settings.plugins}
        soundEnabled={!!+settings.sound}
        theme={settings.theme}
        canToggleSidebar={showSidebar}
        onOpenGame={(g, mode) => openPlay(g, mode)}
        onNavigate={handleNavigate}
        onNewGame={() =>
          openPlay({ kind: settings.kind, side: settings.side }, "record")
        }
        onStartReviewQueue={startReviewQueue}
        onToggleSidebar={toggleSidebar}
        onToggleSound={handleToggleSound}
        onChangeTheme={(theme) => handleChangeSetting("theme", theme)}
        onExport={() => handleExport()}
        onExportPgn={() => handleExportPgn()}
        onImportTrigger={() => fileInputRef.current?.click()}
        onImportPackUrl={(url, label) => {
          void handleImportPackUrl(url, label);
        }}
        onSearchInNotebook={(q) => {
          setSearchQuery(q);
          setActiveGroup(null);
          setHomeFilter("all");
          setPhaseFilter("");
          setScreen("notebook");
        }}
      />

      <Toasts
        statusMsg={statusMsg}
        undoCount={trash.length}
        onUndo={handleUndo}
        updateReady={!!pendingSwReg}
        onApplyUpdate={() => {
          setPendingSwReg(null);
          window.location.reload();
        }}
      />
    </div>
  );
}
