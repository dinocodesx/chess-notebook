import { useCallback, useEffect, useRef, useState } from "react";
import HomeView from "./components/HomeView.jsx";
import PlayView from "./components/PlayView.jsx";
import SettingsView from "./components/SettingsView.jsx";
import Toasts from "./components/Toasts.jsx";
import { makeBoard } from "./lib/chessUtils.js";
import { BOARD_COLORS, NUMERIC_SETTING_KEYS } from "./lib/constants.js";
import {
  exportGamesToFile,
  getStoredTime,
  loadGames,
  loadSettings,
  parseImportFiles,
  saveGames,
  saveSettings,
  setStoredTime,
} from "./lib/storage.js";

export default function App() {
  const [items, setItems] = useState(() => loadGames());
  const [settings, setSettings] = useState(() => loadSettings());
  const [screen, setScreen] = useState("home"); // 'home' | 'play' | 'settings'
  const [session, setSession] = useState(null);
  const [sessionKey, setSessionKey] = useState(0);
  const [expanded, setExpanded] = useState(() => new Set());
  const [statusMsg, setStatusMsg] = useState("");
  const [trash, setTrash] = useState([]);
  const [exportStamp, setExportStamp] = useState(() =>
    getStoredTime("exportedAt"),
  );
  const [backupAt, setBackupAt] = useState(() => getStoredTime("backupAt"));
  const [isDirty, setIsDirty] = useState(false);

  const fileInputRef = useRef(null);
  const statusTimerRef = useRef(null);
  const trashTimerRef = useRef(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const showStatus = useCallback((msg) => {
    setStatusMsg(msg);
    clearTimeout(statusTimerRef.current);
    statusTimerRef.current = setTimeout(() => setStatusMsg(""), 4000);
  }, []);

  // Apply theme, board colors, and coordinate visibility
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === "auto") {
      delete root.dataset.theme;
    } else {
      root.dataset.theme = settings.theme;
    }
    const [light, dark] = BOARD_COLORS[settings.board] || BOARD_COLORS.brown;
    root.style.setProperty("--sl", light);
    root.style.setProperty("--sd", dark);
    document.body.classList.toggle("nocoords", !+settings.coords);
  }, [settings]);

  // Always start at the top when opening the chess board page
  useEffect(() => {
    if (screen === "play") {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
  }, [screen, sessionKey]);

  // Sync across browser tabs
  useEffect(() => {
    const onStorage = () => setItems(loadGames());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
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
      setStoredTime("backupAt", now);
      setBackupAt(now);
    }
  }, [backupAt, items.length]);

  useEffect(
    () => () => {
      clearTimeout(statusTimerRef.current);
      clearTimeout(trashTimerRef.current);
    },
    [],
  );

  const commitItems = useCallback(
    (next) => {
      setItems(next);
      itemsRef.current = next;
      const ok = saveGames(next);
      if (!ok) {
        showStatus(
          "This browser can’t save. Changes will be lost when you close the page.",
        );
      }
      return ok;
    },
    [showStatus],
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
      setExpanded((prev) => {
        const next = new Set(prev);
        if (next.delete(oldName)) next.add(newName);
        return next;
      });
      commitItems(
        itemsRef.current.map((x) =>
          x.name === oldName ? { ...x, name: newName } : x,
        ),
      );
    },
    [commitItems],
  );

  const handleChangeSetting = useCallback(
    (key, rawValue) => {
      const value = NUMERIC_SETTING_KEYS.includes(key) ? +rawValue : rawValue;
      setSettings((prev) => {
        const next = { ...prev, [key]: value };
        if (!saveSettings(next)) {
          showStatus("This browser can’t save settings.");
        }
        return next;
      });
    },
    [showStatus],
  );

  const handleExport = useCallback(
    (target) => {
      const res = exportGamesToFile(itemsRef.current, target);
      if (res.fullExport && res.ok) {
        const now = Date.now();
        setExportStamp(now);
        setBackupAt(now);
      }
      showStatus(res.message);
    },
    [showStatus],
  );

  const handleImportFiles = useCallback(
    async (files) => {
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
    [commitItems, showStatus],
  );

  const openPlay = useCallback((game, mode, drill = null) => {
    setSession({ game, mode, drill });
    setSessionKey((k) => k + 1);
    setIsDirty(false);
    setScreen("play");
  }, []);

  const handlePractiseAll = useCallback(
    (all) => {
      const sideOf = (g) => g.side || makeBoard(g.fen || "").turn();
      const first = all[0];
      const set = all.filter(
        (g) => g.moves && g.fen === first.fen && sideOf(g) === sideOf(first),
      );
      if (!set.length) {
        showStatus("Add some moves to these variations first.");
        return;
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
    [openPlay, showStatus],
  );

  const showReminder =
    items.length > 0 &&
    backupAt > 0 &&
    settings.remind > 0 &&
    Date.now() - backupAt > settings.remind * 864e5;

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.json,text/plain"
        multiple
        hidden
        onChange={(e) => {
          const files = [...e.target.files];
          e.target.value = "";
          if (files.length) handleImportFiles(files);
        }}
      />

      {screen === "home" && (
        <HomeView
          items={items}
          expanded={expanded}
          onToggleExpand={(name) =>
            setExpanded((prev) => {
              const next = new Set(prev);
              if (next.has(name)) next.delete(name);
              else next.add(name);
              return next;
            })
          }
          onOpenSettings={() => setScreen("settings")}
          onNewGame={() =>
            openPlay({ kind: settings.kind, side: settings.side }, "record")
          }
          onOpenGame={(g, mode) => openPlay(g, mode)}
          onAddVariation={(name, sample) => {
            setExpanded((prev) => new Set(prev).add(name));
            openPlay({ name, kind: sample.kind, fen: sample.fen }, "record");
          }}
          onPractiseAll={handlePractiseAll}
          onExport={handleExport}
          onRenameGroup={handleRenameGroup}
          onDeleteIds={handleDeleteIds}
          showReminder={showReminder}
        />
      )}

      {screen === "settings" && (
        <SettingsView
          settings={settings}
          exportStamp={exportStamp}
          onChangeSetting={handleChangeSetting}
          onClose={() => setScreen("home")}
          onExportAll={() => handleExport()}
          onImportTrigger={() => fileInputRef.current?.click()}
          onDeleteAll={() => {
            if (!itemsRef.current.length) {
              showStatus("There are no games to delete.");
              return;
            }
            handleDeleteIds(itemsRef.current.map((g) => g.id));
          }}
        />
      )}

      {screen === "play" && session && (
        <PlayView
          key={sessionKey}
          session={session}
          items={items}
          settings={settings}
          onSaveGame={handleSaveGame}
          onUpdateMarks={handleUpdateMarks}
          onBack={() => {
            setIsDirty(false);
            setScreen("home");
          }}
          onDirtyChange={setIsDirty}
        />
      )}

      <Toasts
        statusMsg={statusMsg}
        undoCount={trash.length}
        onUndo={handleUndo}
      />
    </>
  );
}
