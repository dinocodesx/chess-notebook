import {
  cleanMarks,
  extractInfo,
  isValidFen,
  parseMoves,
  uid,
} from "./chessUtils.js";
import {
  DEFAULT_SETTINGS,
  INFO_KEYS,
  NUMERIC_SETTING_KEYS,
} from "./constants.js";

export function loadGames() {
  try {
    return JSON.parse(localStorage.getItem("notebook")) || [];
  } catch {
    return [];
  }
}

export function saveGames(items) {
  try {
    localStorage.setItem("notebook", JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export function loadSettings() {
  const merged = { ...DEFAULT_SETTINGS };
  try {
    const stored = JSON.parse(localStorage.getItem("settings"));
    if (stored && typeof stored === "object") Object.assign(merged, stored);
  } catch {
    // ignore invalid JSON
  }
  for (const k of NUMERIC_SETTING_KEYS) {
    merged[k] = +merged[k];
  }
  return merged;
}

export function saveSettings(settings) {
  try {
    localStorage.setItem("settings", JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function getStoredTime(key) {
  try {
    return +localStorage.getItem(key) || 0;
  } catch {
    return 0;
  }
}

export function setStoredTime(key, value = Date.now()) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // ignore storage errors
  }
}

export function exportGamesToFile(items, target) {
  const list = Array.isArray(target)
    ? items.filter((x) => target.includes(x.id))
    : target
      ? items.filter((x) => x.name === target)
      : items;

  if (!list.length) {
    return { ok: false, message: "There are no games to export yet." };
  }

  const data = JSON.stringify({ app: "chess-notebook", games: list }, null, 2);
  const stamp = new Date().toISOString().slice(0, 10);
  const base = Array.isArray(target)
    ? "chess-notebook-selected"
    : target
      ? target.replace(/[^\w-]+/g, "-")
      : "chess-notebook";
  const filename = `${base}-${stamp}.txt`;

  try {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], { type: "text/plain" }));
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    if (!target) {
      setStoredTime("backupAt");
      setStoredTime("exportedAt");
    }
    return {
      ok: true,
      fullExport: !target,
      message: `Exported ${list.length} variation(s).`,
    };
  } catch {
    return {
      ok: false,
      message: "The file wasn’t saved. Try exporting again.",
    };
  }
}

export async function parseImportFiles(files, existingItems) {
  const batch = [...files];
  if (!batch.length) return null;

  let added = 0;
  let same = 0;
  let failed = 0;
  let badFiles = 0;
  const next = existingItems.slice();
  const keys = ["name", "vari", "kind", "side", "fen", "moves", "notes"];

  for (const file of batch) {
    let list;
    try {
      list = JSON.parse(await file.text()).games;
    } catch {
      list = null;
    }
    if (!Array.isArray(list)) {
      badFiles++;
      continue;
    }
    for (const x of list) {
      const str = (k) => (x && typeof x[k] === "string" ? x[k] : "");
      const fen = str("fen");
      const r = isValidFen(fen) && parseMoves(str("moves"), fen);
      if (!str("name") || !r || r.error) {
        failed++;
        continue;
      }
      const g = {
        id: str("id") || uid(),
        name: str("name"),
        vari: str("vari") || "Main line",
        kind: str("kind") || "Games",
        side: str("side"),
        fen,
        moves: r.moves.join(" "),
        notes: str("notes"),
        ...extractInfo(str),
        branches: (Array.isArray(x.branches) ? x.branches : [])
          .map((b) => parseMoves(String(b), fen).moves)
          .filter(Boolean)
          .map((m) => m.join(" ")),
        marks: cleanMarks(x.marks),
        comments: Object.fromEntries(
          Object.entries(x.comments || {}).filter(
            (e) => typeof e[1] === "string",
          ),
        ),
      };
      const isMatch = (a) =>
        JSON.stringify(a.branches || []) === JSON.stringify(g.branches) &&
        keys.concat(INFO_KEYS).every((k) => (a[k] || "") === g[k]) &&
        JSON.stringify(a.marks || {}) === JSON.stringify(g.marks) &&
        JSON.stringify(a.comments || {}) === JSON.stringify(g.comments);

      if (next.some(isMatch)) {
        same++;
        continue;
      }
      if (next.some((a) => a.id === g.id)) {
        g.id = uid();
      }
      next.push(g);
      added++;
    }
  }

  if (batch.length === 1 && badFiles === 1) {
    return {
      added: 0,
      next: existingItems,
      message: "That isn’t a Chess Notebook export file.",
    };
  }

  let message =
    `Imported ${added}` +
    (batch.length > 1 ? ` from ${batch.length - badFiles} file(s)` : "") +
    `. Already there: ${same}. Couldn’t read: ${failed}.`;
  if (badFiles) {
    message += ` Skipped ${badFiles} invalid file(s).`;
  }

  return { added, next, message };
}
