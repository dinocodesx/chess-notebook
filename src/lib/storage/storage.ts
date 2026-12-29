import type { CommentsMap, GameItem, ReviewState, Settings } from "../../types";
import { downloadFile } from "../browserUtils";
import {
  cleanMarks,
  extractInfo,
  isValidFen,
  parseMoves,
  uid,
} from "../chess/chessUtils";
import {
  DEFAULT_SETTINGS,
  INFO_KEYS,
  MAX_PINNED_GAMES,
  NUMERIC_SETTING_KEYS,
} from "../constants";
import {
  looksLikePgnFile,
  parsePgn,
  type ParsePgnOptions,
} from "../pgn/pgnImport";
import { normalizePlugins } from "../plugins";
import { DEFAULT_ACCENT_COLOR, normalizeHexColor } from "../themeColor";
import { accountStorageKey } from "./auth";

export function loadGames(accountId: string | null = null): GameItem[] {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(accountStorageKey("notebook", accountId)) || "null",
    );
    return Array.isArray(parsed) ? (parsed as GameItem[]) : [];
  } catch {
    return [];
  }
}

export function saveGames(
  items: readonly GameItem[],
  accountId: string | null = null,
): boolean {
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

function normalizeUniqueStrings(raw: unknown, limit = Infinity): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const val = item.trim();
    if (!val || seen.has(val)) continue;
    seen.add(val);
    out.push(val);
    if (out.length >= limit) break;
  }
  return out;
}

export const normalizePinnedGames = (raw: unknown): string[] =>
  normalizeUniqueStrings(raw, MAX_PINNED_GAMES);

export const normalizeBookmarkedIds = (raw: unknown): string[] =>
  normalizeUniqueStrings(raw);

export function loadSettings(accountId: string | null = null): Settings {
  const merged: Settings = {
    ...DEFAULT_SETTINGS,
    plugins: { ...DEFAULT_SETTINGS.plugins },
    pinnedGames: [],
    bookmarkedIds: [],
  };
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(accountStorageKey("settings", accountId)) || "null",
    );
    if (stored && typeof stored === "object") {
      Object.assign(merged, stored);
    }
  } catch {
    // ignore invalid JSON
  }
  for (const k of NUMERIC_SETTING_KEYS) {
    const num = Number(merged[k]);
    merged[k] = Number.isFinite(num) ? num : DEFAULT_SETTINGS[k];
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

export function saveSettings(
  settings: Settings,
  accountId: string | null = null,
): boolean {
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

export function getStoredTime(
  key: string,
  accountId: string | null = null,
): number {
  try {
    return +(localStorage.getItem(accountStorageKey(key, accountId)) || 0) || 0;
  } catch {
    return 0;
  }
}

export function setStoredTime(
  key: string,
  value = Date.now(),
  accountId: string | null = null,
): void {
  try {
    localStorage.setItem(accountStorageKey(key, accountId), String(value));
  } catch {
    // ignore storage errors
  }
}

const ACCOUNT_STORAGE_KEYS = [
  "notebook",
  "settings",
  "backupAt",
  "exportedAt",
  "botArchive",
  "dailyActivity",
  "nemesisElo",
  "coordBest",
  "puzzleRushBest",
  "puzzleRating",
  "moveStats",
  "endgameProgress",
  "scoutingReviews",
  "woodpecker",
  "guides",
] as const;

export function clearAccountLocalStorage(
  accountId: string | null | undefined,
): void {
  if (!accountId) return;
  try {
    for (const k of ACCOUNT_STORAGE_KEYS) {
      localStorage.removeItem(accountStorageKey(k, accountId));
    }
  } catch {
    // ignore
  }
}

export interface ExportGamesResult {
  ok: boolean;
  fullExport?: boolean;
  message: string;
}

export function exportGamesToFile(
  items: readonly GameItem[],
  target?: string | readonly string[],
  accountId: string | null = null,
): ExportGamesResult {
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
      ? String(target).replace(/[^\w-]+/g, "-")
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

const DEDUP_STRING_KEYS = [
  "name",
  "vari",
  "kind",
  "side",
  "fen",
  "moves",
  "notes",
] as const;

export interface MergeGamesResult {
  next: GameItem[];
  added: number;
  same: number;
}

export function mergeGamesWithDedup(
  incoming: readonly GameItem[],
  existingItems: readonly GameItem[],
): MergeGamesResult {
  const next = existingItems.slice();
  let added = 0;
  let same = 0;

  for (const g of incoming) {
    const isMatch = (a: GameItem) =>
      JSON.stringify(a.branches || []) === JSON.stringify(g.branches || []) &&
      DEDUP_STRING_KEYS.every((k) => (a[k] || "") === (g[k] || "")) &&
      INFO_KEYS.every((k) => (a[k] || "") === (g[k] || "")) &&
      JSON.stringify(a.marks || {}) === JSON.stringify(g.marks || {}) &&
      JSON.stringify(a.comments || {}) === JSON.stringify(g.comments || {}) &&
      JSON.stringify(a.tags || []) === JSON.stringify(g.tags || []);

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

export interface ImportFilesResult {
  added: number;
  next: GameItem[];
  message: string;
}

export async function parseImportFiles(
  files: Iterable<File>,
  existingItems: readonly GameItem[],
  options: ParsePgnOptions = {},
): Promise<ImportFilesResult | null> {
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

    let list: unknown;
    try {
      const parsedJson = JSON.parse(text) as { games?: unknown };
      list = parsedJson?.games;
    } catch {
      list = null;
    }
    if (!Array.isArray(list)) {
      badFiles++;
      continue;
    }

    const validGames: GameItem[] = [];
    for (const raw of list) {
      const x = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
      const str = (k: string): string =>
        x && typeof x[k] === "string" ? (x[k] as string) : "";
      const fen = str("fen");
      const r = isValidFen(fen) ? parseMoves(str("moves"), fen) : null;
      if (!str("name") || !r || r.error !== undefined) {
        failed++;
        continue;
      }
      const comments: CommentsMap = {};
      if (x?.comments && typeof x.comments === "object") {
        for (const [k, v] of Object.entries(
          x.comments as Record<string, unknown>,
        )) {
          if (typeof v === "string") comments[k] = v;
        }
      }
      const branches = (Array.isArray(x?.branches) ? x.branches : [])
        .map((b) => parseMoves(String(b), fen).moves)
        .filter((m): m is string[] => Array.isArray(m))
        .map((m) => m.join(" "));

      const tags = normalizeUniqueStrings(x?.tags, 12);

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
        branches,
        marks: cleanMarks(x?.marks),
        comments,
        ...(tags.length ? { tags } : {}),
        ...(x?.review && typeof x.review === "object"
          ? { review: x.review as ReviewState }
          : {}),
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
      next: existingItems.slice(),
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
