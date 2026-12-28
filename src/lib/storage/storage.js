import { downloadFile } from "../browserUtils.js";
import { accountStorageKey } from "./auth.js";
import {
  cleanMarks,
  extractInfo,
  isValidFen,
  parseMoves,
  uid,
} from "../chess/chessUtils.js";
import {
  DEFAULT_SETTINGS,
  INFO_KEYS,
  MAX_PINNED_GAMES,
  NUMERIC_SETTING_KEYS,
} from "../constants.js";
import { looksLikePgnFile, parsePgn } from "../pgn/pgnImport.js";
import { normalizePlugins } from "../plugins.js";
import { DEFAULT_ACCENT_COLOR, normalizeHexColor } from "../themeColor.js";

export function loadGames(accountId = null) {
  try {
    return (
      JSON.parse(localStorage.getItem(accountStorageKey("notebook", accountId))) ||
      []
    );
  } catch {
    return [];
  }
}

export function saveGames(items, accountId = null) {
  try {
    localStorage.setItem(
      accountStorageKey("notebook", accountId),
      JSON.stringify(items),
    );
    return true;
  } catch {
    return false;
  }
}

export function normalizePinnedGames(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const name = item.trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push(name);
    if (out.length >= MAX_PINNED_GAMES) break;
  }
  return out;
}

export function normalizeBookmarkedIds(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const id = item.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

export function loadSettings(accountId = null) {
  const merged = { ...DEFAULT_SETTINGS };
  try {
    const stored = JSON.parse(
      localStorage.getItem(accountStorageKey("settings", accountId)),
    );
    if (stored && typeof stored === "object") Object.assign(merged, stored);
  } catch {
    // ignore invalid JSON
  }
  for (const k of NUMERIC_SETTING_KEYS) {
    merged[k] = +merged[k];
  }
  merged.accentColor =
    normalizeHexColor(merged.accentColor) || DEFAULT_ACCENT_COLOR;
  merged.plugins = normalizePlugins(merged.plugins);
  merged.pinnedGames = normalizePinnedGames(merged.pinnedGames);
  merged.bookmarkedIds = normalizeBookmarkedIds(merged.bookmarkedIds);
  merged.chessComUsername =
    typeof merged.chessComUsername === "string"
      ? merged.chessComUsername.trim()
      : "";
  merged.lichessUsername =
    typeof merged.lichessUsername === "string"
      ? merged.lichessUsername.trim()
      : "";
  merged.defaultOnlinePlatform =
    merged.defaultOnlinePlatform === "lichess" ? "lichess" : "chess.com";
  return merged;
}

export function saveSettings(settings, accountId = null) {
  try {
    localStorage.setItem(
      accountStorageKey("settings", accountId),
      JSON.stringify(settings),
    );
    return true;
  } catch {
    return false;
  }
}

export function getStoredTime(key, accountId = null) {
  try {
    return +localStorage.getItem(accountStorageKey(key, accountId)) || 0;
  } catch {
    return 0;
  }
}

export function setStoredTime(key, value = Date.now(), accountId = null) {
  try {
    localStorage.setItem(accountStorageKey(key, accountId), String(value));
  } catch {
    // ignore storage errors
  }
}

export function clearAccountLocalStorage(accountId) {
  if (!accountId) return;
  try {
    for (const k of [
      "notebook",
      "settings",
      "backupAt",
      "exportedAt",
      "botArchive",
      "dailyActivity",
      "nemesisElo",
      "coordBest",
      "puzzleRushBest",
    ]) {
      localStorage.removeItem(accountStorageKey(k, accountId));
    }
  } catch {
    // ignore
  }
}

export function exportGamesToFile(items, target, accountId = null) {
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
    ? "chesstard-selected"
    : target
      ? target.replace(/[^\w-]+/g, "-")
      : "chesstard";
  const filename = `${base}-${stamp}.txt`;

  const ok = downloadFile(data, filename, "text/plain");
  if (!ok) {
    return {
      ok: false,
      message: "The file wasn’t saved. Try exporting again.",
    };
  }
  if (!target) {
    setStoredTime("backupAt", Date.now(), accountId);
    setStoredTime("exportedAt", Date.now(), accountId);
  }
  return {
    ok: true,
    fullExport: !target,
    message: `Exported ${list.length} variation(s).`,
  };
}

export function mergeGamesWithDedup(incoming, existingItems) {
  const keys = ["name", "vari", "kind", "side", "fen", "moves", "notes"];
  const next = existingItems.slice();
  let added = 0;
  let same = 0;

  for (const g of incoming) {
    const isMatch = (a) =>
      JSON.stringify(a.branches || []) === JSON.stringify(g.branches || []) &&
      keys.concat(INFO_KEYS).every((k) => (a[k] || "") === (g[k] || "")) &&
      JSON.stringify(a.marks || {}) === JSON.stringify(g.marks || {}) &&
      JSON.stringify(a.comments || {}) === JSON.stringify(g.comments || {});

    if (next.some(isMatch)) {
      same++;
      continue;
    }
    const copy = next.some((a) => a.id === g.id) ? { ...g, id: uid() } : g;
    next.push(copy);
    added++;
  }

  return { next, added, same };
}

export async function parseImportFiles(files, existingItems, options = {}) {
  const batch = [...files];
  if (!batch.length) return null;

  let added = 0;
  let same = 0;
  let failed = 0;
  let badFiles = 0;
  let next = existingItems.slice();

  for (const file of batch) {
    const text = await file.text();
    if (looksLikePgnFile(file.name, text)) {
      const parsed = parsePgn(text, options);
      if (!parsed.games.length) {
        failed += Math.max(1, parsed.errors.length);
        continue;
      }
      failed += parsed.errors.length;
      const merged = mergeGamesWithDedup(parsed.games, next);
      next = merged.next;
      added += merged.added;
      same += merged.same;
      continue;
    }

    let list;
    try {
      list = JSON.parse(text).games;
    } catch {
      list = null;
    }
    if (!Array.isArray(list)) {
      badFiles++;
      continue;
    }
    const validGames = [];
    for (const x of list) {
      const str = (k) => (x && typeof x[k] === "string" ? x[k] : "");
      const fen = str("fen");
      const r = isValidFen(fen) && parseMoves(str("moves"), fen);
      if (!str("name") || !r || r.error) {
        failed++;
        continue;
      }
      validGames.push({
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
        ...(x.review && typeof x.review === "object" ? { review: x.review } : {}),
      });
    }
    const merged = mergeGamesWithDedup(validGames, next);
    next = merged.next;
    added += merged.added;
    same += merged.same;
  }

  if (batch.length === 1 && badFiles === 1) {
    return {
      added: 0,
      next: existingItems,
      message: "That isn’t a Chesstard export or PGN file.",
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
