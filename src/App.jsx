import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AnalyzeView from "./components/analyze/AnalyzeView.jsx";
import BotsView from "./components/bots/BotsView.jsx";
import Sidebar from "./components/layout/Sidebar.jsx";
import PlayView from "./components/play/PlayView.jsx";
import CoordinateTrainerView from "./components/training/CoordinateTrainerView.jsx";
import EndgameArenaView from "./components/training/EndgameArenaView.jsx";
import GuessTheMoveView from "./components/training/GuessTheMoveView.jsx";
import PuzzleRushView from "./components/training/PuzzleRushView.jsx";
import Toasts from "./components/ui/Toasts.jsx";
import AuthView from "./components/views/AuthView.jsx";
import DashboardView from "./components/views/DashboardView.jsx";
import FenBuilderView from "./components/views/FenBuilderView.jsx";
import HomeView from "./components/views/HomeView.jsx";
import LibraryView from "./components/views/LibraryView.jsx";
import PgnImportView from "./components/views/PgnImportView.jsx";
import SettingsView from "./components/views/SettingsView.jsx";
import StatsView from "./components/views/StatsView.jsx";
import {
  clearActivity,
  loadActivity,
  recordActivity,
} from "./lib/storage/activity.js";
import {
  accountStorageKey,
  deleteAccountRecord,
  getActiveAccount,
  signOutAccount,
} from "./lib/storage/auth.js";
import {
  appendBotGame,
  clearBotArchive,
  deleteBotGame,
  loadBotArchive,
} from "./lib/bots/botArchive.js";
import {
  clearNemesisElo,
  loadNemesisElo,
  updateNemesisElo,
} from "./lib/bots/nemesis.js";
import { makeBoard } from "./lib/chess/chessUtils.js";
import { BOARD_COLORS, MAX_PINNED_GAMES, NUMERIC_SETTING_KEYS } from "./lib/constants.js";
import {
  DEFAULT_ENABLED_PLUGINS,
  getToolPlugin,
  isPluginEnabled,
  normalizePlugins,
  TOOL_PLUGIN_IDS,
  TOOL_PLUGINS,
} from "./lib/plugins.js";
import { computeAccentPalette } from "./lib/themeColor.js";
import {
  idbDeleteAccountGames,
  idbLoadGames,
  idbSaveGames,
} from "./lib/storage/db.js";
import { exportGamesToPgnFile } from "./lib/pgn/pgnExport.js";
import { getDueGames, recordReviewResult, sortForReview } from "./lib/storage/review.js";
import { setSoundPack } from "./lib/sound.js";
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
} from "./lib/storage/storage.js";

function loadDesktopSidebarPref() {
  try {
    const raw = localStorage.getItem("sidebarOpen");
    return raw === null ? true : raw === "1";
  } catch {
    return true;
  }
}

export default function App() {
  const [activeUser, setActiveUser] = useState(() => getActiveAccount());
  const accountId = activeUser?.id || null;
  const [legacyGameCount, setLegacyGameCount] = useState(
    () => loadGames(null).length,
  );
  const [authNotice, setAuthNotice] = useState("");

  const [items, setItems] = useState(() => loadGames(accountId));
  const [settings, setSettings] = useState(() => loadSettings(accountId));
  const [screen, setScreen] = useState("home"); // 'home' | 'notebook' | 'play' | 'bots' | 'analyze' | 'settings' | 'pgn' | 'fen' | 'library' | 'auth'
  const [playReturnScreen, setPlayReturnScreen] = useState("notebook");
  const [analyzeInitial, setAnalyzeInitial] = useState(null);
  const [botArchive, setBotArchive] = useState(() => loadBotArchive(accountId));
  const [nemesisElo, setNemesisElo] = useState(() => loadNemesisElo(accountId));
  const [activityMap, setActivityMap] = useState(() => loadActivity(accountId));
  const [botInitialSetup, setBotInitialSetup] = useState(null);
  const [playingBot, setPlayingBot] = useState(false);
  const [playingRush, setPlayingRush] = useState(false);
  const [homeFilter, setHomeFilter] = useState("all"); // 'all' | 'due'
  const [phaseFilter, setPhaseFilter] = useState(""); // '' | 'Games' | 'Opening' | ...
  const [activeGroup, setActiveGroup] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [returnScreen, setReturnScreen] = useState("home");
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(() =>
    loadDesktopSidebarPref(),
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [session, setSession] = useState(null);
  const [sessionKey, setSessionKey] = useState(0);
  const [statusMsg, setStatusMsg] = useState("");
  const [trash, setTrash] = useState([]);
  const [exportStamp, setExportStamp] = useState(() =>
    getStoredTime("exportedAt", accountId),
  );
  const [backupAt, setBackupAt] = useState(() =>
    getStoredTime("backupAt", accountId),
  );
  const [isDirty, setIsDirty] = useState(false);
  const [pendingSwReg, setPendingSwReg] = useState(null);

  const fileInputRef = useRef(null);
  const searchInputRef = useRef(null);
  const statusTimerRef = useRef(null);
  const trashTimerRef = useRef(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const showStatus = useCallback((msg) => {
    setStatusMsg(msg);
    clearTimeout(statusTimerRef.current);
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

  // Keyboard shortcuts: '[' toggles sidebar, '/' focuses sidebar search
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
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
  }, [screen, playingBot, playingRush, toggleSidebar]);

  // Load account data from IndexedDB (and migrate legacy localStorage notebook if needed)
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
    setPlayingBot(false);

    idbLoadGames(accountId).then((idbGames) => {
      if (!active) return;
      if (idbGames !== null) {
        setItems(idbGames);
        itemsRef.current = idbGames;
      } else if (legacy.length > 0) {
        idbSaveGames(legacy, accountId);
      }
    });
    return () => {
      active = false;
    };
  }, [accountId]);

  // Keep track of legacy pre-auth games so first account signup can migrate them
  useEffect(() => {
    let active = true;
    idbLoadGames(null).then((idbLegacy) => {
      if (!active) return;
      const count = idbLegacy?.length || loadGames(null).length;
      setLegacyGameCount(count);
    });
    return () => {
      active = false;
    };
  }, [activeUser]);

  // Listen for service worker updates
  useEffect(() => {
    const onSwUpdate = (e) => {
      setPendingSwReg(e.detail || true);
    };
    window.addEventListener("sw-update-available", onSwUpdate);
    return () => window.removeEventListener("sw-update-available", onSwUpdate);
  }, []);

  // Apply theme, custom accent color, board colors, and coordinate visibility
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

  // Always start at the top when opening the chess board page
  useEffect(() => {
    if (screen === "play") {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
  }, [screen, sessionKey]);

  // Sync across browser tabs (strictly scoped to the active account)
  useEffect(() => {
    const myKey = accountStorageKey("notebook", accountId);
    const onStorage = (e) => {
      if (e.key === myKey) setItems(loadGames(accountId));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [accountId]);

  // Check URL hash for shareable #fen=... link on startup
  useEffect(() => {
    const hash = window.location.hash || "";
    if (!hash.startsWith("#fen=")) return;
    if (!isPluginEnabled(settings.plugins, "analyze")) return;
    try {
      const fen = decodeURIComponent(hash.slice(5)).trim();
      if (fen) {
        setAnalyzeInitial({ tab: "fen", fen });
        setReturnScreen("home");
        setScreen("analyze");
      }
    } catch {
      // ignore invalid hash
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Warn before unloading with unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (screen === "play" && isDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [screen, isDirty]);

  // Initialize backupAt timestamp once games exist
  useEffect(() => {
    if (!backupAt && items.length) {
      const now = Date.now();
      setStoredTime("backupAt", now, accountId);
      setBackupAt(now);
    }
  }, [backupAt, items.length, accountId]);

  useEffect(
    () => () => {
      clearTimeout(statusTimerRef.current);
      clearTimeout(trashTimerRef.current);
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
    (next) => {
      if (!accountId) return false;
      setItems(next);
      itemsRef.current = next;
      idbSaveGames(next, accountId);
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
    (g) => {
      const next = itemsRef.current.filter((x) => x.id !== g.id).concat(g);
      return commitItems(next);
    },
    [commitItems],
  );

  const handleUpdateMarks = useCallback(
    (gameId, marks) => {
      const prev = itemsRef.current;
      if (!prev.some((x) => x.id === gameId)) return true;
      const next = prev.map((x) => (x.id === gameId ? { ...x, marks } : x));
      return commitItems(next);
    },
    [commitItems],
  );

  const handleRecordReview = useCallback(
    (gameId, misses) => {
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
    (ids, customMsg) => {
      const gone = itemsRef.current.filter((x) => ids.includes(x.id));
      if (gone.length) {
        setTrash((prev) => prev.concat(gone));
        clearTimeout(trashTimerRef.current);
        trashTimerRef.current = setTimeout(() => setTrash([]), 8000);
      }
      const idSet = new Set(ids);
      commitItems(itemsRef.current.filter((x) => !idSet.has(x.id)));
      if (customMsg) showStatus(customMsg);
    },
    [commitItems, showStatus],
  );

  const handleUndo = useCallback(() => {
    clearTimeout(trashTimerRef.current);
    const restored = trash;
    setTrash([]);
    if (!restored.length) return;
    const restoredIds = new Set(restored.map((g) => g.id));
    commitItems(
      itemsRef.current.filter((x) => !restoredIds.has(x.id)).concat(restored),
    );
  }, [trash, commitItems]);

  const handleRenameGroup = useCallback(
    (oldName, newName) => {
      commitItems(
        itemsRef.current.map((x) =>
          x.name === oldName ? { ...x, name: newName } : x,
        ),
      );
      setActiveGroup((prev) => (prev === oldName ? newName : prev));
      const curPins = normalizePinnedGames(settingsRef.current.pinnedGames);
      if (curPins.includes(oldName)) {
        const nextPins = normalizePinnedGames(
          curPins.map((n) => (n === oldName ? newName : n)),
        );
        const nextSettings = { ...settingsRef.current, pinnedGames: nextPins };
        setSettings(nextSettings);
        settingsRef.current = nextSettings;
        if (!saveSettings(nextSettings, accountId)) {
          showStatus("This browser can’t save settings.");
        }
      }
    },
    [accountId, commitItems, showStatus],
  );

  const handleTogglePin = useCallback(
    (name) => {
      const target = String(name || "").trim();
      if (!target) return;
      const cur = settingsRef.current;
      const curPins = normalizePinnedGames(cur.pinnedGames);
      if (curPins.includes(target)) {
        const nextPins = curPins.filter((n) => n !== target);
        const nextSettings = { ...cur, pinnedGames: nextPins };
        setSettings(nextSettings);
        settingsRef.current = nextSettings;
        if (!saveSettings(nextSettings, accountId)) {
          showStatus("This browser can’t save settings.");
          return;
        }
        showStatus(`Unpinned "${target}".`);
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
      const nextPins = [...livePins, target];
      const nextSettings = { ...cur, pinnedGames: nextPins };
      setSettings(nextSettings);
      settingsRef.current = nextSettings;
      if (!saveSettings(nextSettings, accountId)) {
        showStatus("This browser can’t save settings.");
        return;
      }
      showStatus(`Pinned "${target}" to sidebar.`);
    },
    [accountId, showStatus],
  );

  const handleMovePin = useCallback(
    (name, direction) => {
      const cur = settingsRef.current;
      const liveNames = new Set(itemsRef.current.map((g) => g.name));
      const livePins = normalizePinnedGames(cur.pinnedGames).filter((n) =>
        liveNames.has(n),
      );
      const idx = livePins.indexOf(name);
      const nextIdx = idx + direction;
      if (idx === -1 || nextIdx < 0 || nextIdx >= livePins.length) return;
      const nextPins = livePins.slice();
      [nextPins[idx], nextPins[nextIdx]] = [nextPins[nextIdx], nextPins[idx]];
      const nextSettings = { ...cur, pinnedGames: nextPins };
      setSettings(nextSettings);
      settingsRef.current = nextSettings;
      if (!saveSettings(nextSettings, accountId)) {
        showStatus("This browser can’t save settings.");
      }
    },
    [accountId, showStatus],
  );

  const handleClearPins = useCallback(() => {
    const cur = settingsRef.current;
    if (!normalizePinnedGames(cur.pinnedGames).length) return;
    const nextSettings = { ...cur, pinnedGames: [] };
    setSettings(nextSettings);
    settingsRef.current = nextSettings;
    if (!saveSettings(nextSettings, accountId)) {
      showStatus("This browser can’t save settings.");
      return;
    }
    showStatus("Unpinned all games.");
  }, [accountId, showStatus]);

  const handleToggleBookmark = useCallback(
    (gameId) => {
      const target = String(gameId || "").trim();
      if (!target) return;
      const cur = settingsRef.current;
      const curBookmarks = normalizeBookmarkedIds(cur.bookmarkedIds);
      const item = itemsRef.current.find((g) => g.id === target);
      const label = item?.vari || item?.name || "variation";
      if (curBookmarks.includes(target)) {
        const nextBookmarks = curBookmarks.filter((id) => id !== target);
        const nextSettings = { ...cur, bookmarkedIds: nextBookmarks };
        setSettings(nextSettings);
        settingsRef.current = nextSettings;
        if (!saveSettings(nextSettings, accountId)) {
          showStatus("This browser can’t save settings.");
          return;
        }
        showStatus(`Removed bookmark: "${label}".`);
        return;
      }

      const liveIds = new Set(itemsRef.current.map((g) => g.id));
      const nextBookmarks = [
        ...curBookmarks.filter((id) => liveIds.has(id)),
        target,
      ];
      const nextSettings = { ...cur, bookmarkedIds: nextBookmarks };
      setSettings(nextSettings);
      settingsRef.current = nextSettings;
      if (!saveSettings(nextSettings, accountId)) {
        showStatus("This browser can’t save settings.");
        return;
      }
      showStatus(`Bookmarked "${label}".`);
    },
    [accountId, showStatus],
  );

  const handleChangeSetting = useCallback(
    (key, rawValue) => {
      const value = NUMERIC_SETTING_KEYS.includes(key) ? +rawValue : rawValue;
      setSettings((prev) => {
        const next = { ...prev, [key]: value };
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
    (pluginId, enabled) => {
      if (!TOOL_PLUGIN_IDS.has(pluginId)) return;
      setSettings((prev) => {
        const nextPlugins = {
          ...normalizePlugins(prev.plugins),
          [pluginId]: !!enabled,
        };
        const next = { ...prev, plugins: nextPlugins };
        if (!saveSettings(next, accountId)) {
          showStatus("This browser can’t save settings.");
        }
        return next;
      });
      if (!enabled) {
        if (screen === pluginId) setScreen("home");
        if (returnScreen === pluginId) setReturnScreen("home");
        if (pluginId === "bots") setPlayingBot(false);
        if (pluginId === "rush") setPlayingRush(false);
      }
    },
    [accountId, returnScreen, screen, showStatus],
  );

  const handleSetAllPlugins = useCallback(
    (enabled) => {
      const nextPlugins = enabled
        ? { ...DEFAULT_ENABLED_PLUGINS }
        : Object.fromEntries(TOOL_PLUGINS.map((p) => [p.id, false]));
      setSettings((prev) => {
        const next = { ...prev, plugins: nextPlugins };
        if (!saveSettings(next, accountId)) {
          showStatus("This browser can’t save settings.");
        }
        return next;
      });
      if (!enabled) {
        if (TOOL_PLUGIN_IDS.has(screen)) setScreen("home");
        if (TOOL_PLUGIN_IDS.has(returnScreen)) setReturnScreen("home");
        setPlayingBot(false);
        setPlayingRush(false);
      }
    },
    [accountId, returnScreen, screen, showStatus],
  );

  const handleExport = useCallback(
    (target) => {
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
    (target) => {
      const res = exportGamesToPgnFile(itemsRef.current, target);
      showStatus(res.message);
    },
    [showStatus],
  );

  const handleImportFiles = useCallback(
    async (files) => {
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
    async (url, label) => {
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
    (game, mode, drill = null) => {
      if (!requireAuth("open or create games")) return;
      setPlayReturnScreen(screen === "home" ? "home" : "notebook");
      setSession({ game, mode, drill });
      setSessionKey((k) => k + 1);
      setIsDirty(false);
      setScreen("play");
    },
    [requireAuth, screen],
  );

  const handlePractiseAll = useCallback(
    (all) => {
      const sideOf = (g) => g.side || makeBoard(g.fen || "").turn();
      const first = all[0];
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
    (games, openFirst = false) => {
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
        openPlay(target, "study");
      } else {
        setScreen("notebook");
      }
    },
    [commitItems, openPlay, requireAuth, showStatus],
  );

  const handleNavigate = useCallback(
    (target, opts = {}) => {
      if (TOOL_PLUGIN_IDS.has(target) && !isPluginEnabled(settings.plugins, target)) {
        const plugin = getToolPlugin(target);
        showStatus(
          `${plugin?.name || "This tool"} is turned off. Enable it in Settings → Tool plugins.`,
        );
        return;
      }
      if (target !== "bots") setPlayingBot(false);
      if (
        target === "pgn" ||
        target === "fen" ||
        target === "auth" ||
        target === "analyze"
      ) {
        setReturnScreen(
          screen === "play" || screen === "analyze" ? "home" : screen,
        );
      }
      if (target === "analyze") {
        setAnalyzeInitial(opts.analyzeInitial || null);
      }
      if (target === "notebook") {
        if (opts.filter !== undefined) setHomeFilter(opts.filter);
        if (opts.phase !== undefined) setPhaseFilter(opts.phase);
        setActiveGroup(opts.group !== undefined ? opts.group : null);
      }
      setScreen(target);
    },
    [screen, settings.plugins, showStatus],
  );

  const handleAuthSuccess = useCallback(
    async (account, isSignup, opts = {}) => {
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
      setHomeFilter("all");
      setPhaseFilter("");
      setActiveGroup(null);
      setSearchQuery("");
      setSession(null);
      setIsDirty(false);
      setScreen("home");
      showStatus(
        isSignup
          ? `Created account "${account.username}".`
          : `Signed in as "${account.username}".`,
      );
    },
    [showStatus],
  );

  const handleSignOut = useCallback(() => {
    signOutAccount();
    setActiveUser(null);
    setAuthNotice("");
    setHomeFilter("all");
    setPhaseFilter("");
    setActiveGroup(null);
    setSearchQuery("");
    setSession(null);
    setIsDirty(false);
    setScreen("auth");
    showStatus("Signed out.");
  }, [showStatus]);

  const handleDeleteAccount = useCallback(() => {
    if (!activeUser) return;
    const id = activeUser.id;
    const name = activeUser.username;
    idbDeleteAccountGames(id);
    clearAccountLocalStorage(id);
    deleteAccountRecord(id);
    setActiveUser(null);
    setAuthNotice("");
    setHomeFilter("all");
    setPhaseFilter("");
    setActiveGroup(null);
    setSearchQuery("");
    setSession(null);
    setIsDirty(false);
    setScreen("auth");
    showStatus(`Deleted account "${name}".`);
  }, [activeUser, showStatus]);

  const reviewEnabled = !!+settings.reviewEnabled;
  const dueCount = useMemo(
    () => (reviewEnabled ? getDueGames(items).length : 0),
    [items, reviewEnabled],
  );

  const phaseCounts = useMemo(() => {
    const counts = {};
    for (const g of items) {
      const k = g.kind || "Games";
      counts[k] = (counts[k] || 0) + 1;
    }
    return counts;
  }, [items]);

  const { groupCounts, groupKinds } = useMemo(() => {
    const counts = {};
    const kinds = {};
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

  const handleArchiveBotGame = useCallback(
    (entry) => {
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
    (id) => {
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
    idbDeleteAccountGames(accountId);
    clearAccountLocalStorage(accountId);
    clearBotArchive(accountId);
    clearActivity(accountId);
    clearNemesisElo(accountId);
    setItems([]);
    itemsRef.current = [];
    setBotArchive([]);
    setActivityMap({});
    setNemesisElo(1400);
    setTrash([]);
    setExportStamp(0);
    setBackupAt(0);
    setSettings(loadSettings(accountId));
    setHomeFilter("all");
    setPhaseFilter("");
    setActiveGroup(null);
    setSearchQuery("");
    showStatus("All notebook data and bot game history cleared.");
  }, [accountId, showStatus]);

  const handleToggleSound = useCallback(() => {
    handleChangeSetting("sound", +settings.sound ? 0 : 1);
  }, [handleChangeSetting, settings.sound]);

  const handlePlayFromPosition = useCallback(
    (setup) => {
      if (!isPluginEnabled(settings.plugins, "bots")) {
        showStatus(
          "Play vs Bots is turned off. Enable it in Settings → Tool plugins.",
        );
        return;
      }
      setBotInitialSetup(setup);
      setScreen("bots");
    },
    [settings.plugins, showStatus],
  );

  // Redirect to home if the active screen belongs to a disabled plugin
  useEffect(() => {
    if (TOOL_PLUGIN_IDS.has(screen) && !isPluginEnabled(settings.plugins, screen)) {
      setPlayingBot(false);
      setPlayingRush(false);
      setScreen("home");
    }
  }, [screen, settings.plugins]);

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
          onAuthSuccess={handleAuthSuccess}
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
          const files = [...e.target.files];
          e.target.value = "";
          if (files.length) handleImportFiles(files);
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
          reviewEnabled={reviewEnabled}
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
            onExport={handleExport}
          />
        )}

        {screen === "notebook" && (
          <HomeView
            items={items}
            homeFilter={homeFilter}
            phaseFilter={phaseFilter}
            activeGroup={activeGroup}
            onActiveGroupChange={setActiveGroup}
            pinnedGames={pinnedGames}
            onTogglePin={handleTogglePin}
            bookmarkedIds={bookmarkedIds}
            onToggleBookmark={handleToggleBookmark}
            searchQuery={searchQuery}
            reviewEnabled={reviewEnabled}
            reviewShowBadge={!!+settings.reviewShowBadge}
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
              setReturnScreen("settings");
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
            onDeleteArchivedGame={handleDeleteBotGame}
            onClearArchive={handleClearBotArchive}
            onAnalyze={
              analyzeEnabled
                ? (data) => {
                    setReturnScreen("bots");
                    setAnalyzeInitial(data);
                    setScreen("analyze");
                  }
                : undefined
            }
            onSaveGame={handleSaveGame}
            onNotify={showStatus}
            onPlayingChange={setPlayingBot}
          />
        )}

        {screen === "coords" && coordsEnabled && (
          <CoordinateTrainerView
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
                    setReturnScreen("guess");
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
            onAuthSuccess={handleAuthSuccess}
            onSignOut={handleSignOut}
            onClose={() => setScreen(returnScreen)}
          />
        )}

        {screen === "pgn" && pgnEnabled && (
          <PgnImportView
            defaultSide={settings.side}
            onClose={() => setScreen(returnScreen)}
            onImportGames={(games) => handleImportPgnGames(games, false)}
            onOpenImportedGame={(game) => handleImportPgnGames([game], true)}
          />
        )}

        {screen === "fen" && fenEnabled && (
          <FenBuilderView
            onClose={() => setScreen(returnScreen)}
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
            key={analyzeInitial ? `${analyzeInitial.tab}-${(analyzeInitial.pgn || analyzeInitial.fen || "").slice(0, 32)}` : "analyze"}
            initialData={analyzeInitial}
            items={items}
            settings={settings}
            onToggleSound={handleToggleSound}
            onPlayFromPosition={botsEnabled ? handlePlayFromPosition : undefined}
            onSaveGame={handleSaveGame}
            onBack={() => {
              setAnalyzeInitial(null);
              if (window.location.hash.startsWith("#fen=")) {
                window.history.replaceState(null, "", window.location.pathname);
              }
              setScreen(returnScreen === "analyze" ? "home" : returnScreen);
            }}
            onNotify={showStatus}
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
            onRecordReview={handleRecordReview}
            onExportPgn={handleExportPgn}
            onToggleSound={handleToggleSound}
            bookmarkedIds={bookmarkedIds}
            onToggleBookmark={handleToggleBookmark}
            onPlayFromPosition={botsEnabled ? handlePlayFromPosition : undefined}
            onAnalyze={
              analyzeEnabled
                ? (data) => {
                    setReturnScreen("play");
                    setAnalyzeInitial(data);
                    setScreen("analyze");
                  }
                : undefined
            }
            onBack={() => {
              setIsDirty(false);
              setScreen(playReturnScreen);
            }}
            onDirtyChange={setIsDirty}
            onNotify={showStatus}
          />
        )}
      </div>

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
