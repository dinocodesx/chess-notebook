/**
 * Opt-in online-only chess database lookups (Lichess Masters Explorer &
 * Syzygy 7-piece Endgame Tablebase) with localStorage caching so fetched
 * positions continue working offline afterward.
 */

const CACHE_PREFIX = "cn_online_cache_v1:";

function readCache<T>(cacheKey: string): T | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + cacheKey);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeCache<T>(cacheKey: string, value: T): void {
  try {
    localStorage.setItem(CACHE_PREFIX + cacheKey, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export function countPiecesInFen(fen: string): number {
  const placement = String(fen || "").split(" ")[0] || "";
  return (placement.match(/[pnbrqkPNBRQK]/g) || []).length;
}

export interface ExplorerDbMove {
  san: string;
  uci: string;
  white: number;
  draws: number;
  black: number;
  total: number;
  averageRating?: number;
}

export interface ExplorerDbResult {
  white: number;
  draws: number;
  black: number;
  total: number;
  moves: ExplorerDbMove[];
  fromCache: boolean;
}

interface RawLichessExplorerMove {
  san: string;
  uci: string;
  white: number;
  draws: number;
  black: number;
  averageRating?: number;
}

interface RawLichessExplorerResponse {
  white: number;
  draws: number;
  black: number;
  moves?: RawLichessExplorerMove[];
}

export async function fetchLichessMastersExplorer(
  fen: string,
): Promise<ExplorerDbResult> {
  const cacheKey = `masters:${fen.split(" ").slice(0, 4).join(" ")}`;
  const cached = readCache<Omit<ExplorerDbResult, "fromCache">>(cacheKey);
  if (cached) return { ...cached, fromCache: true };

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("Offline — connect once to fetch and cache Masters DB stats.");
  }

  const url = `https://explorer.lichess.ovh/masters?fen=${encodeURIComponent(fen)}&moves=6&topGames=0`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Masters DB request failed (${res.status}).`);
  const data = (await res.json()) as RawLichessExplorerResponse;
  const result: Omit<ExplorerDbResult, "fromCache"> = {
    white: data.white || 0,
    draws: data.draws || 0,
    black: data.black || 0,
    total: (data.white || 0) + (data.draws || 0) + (data.black || 0),
    moves: (data.moves || []).map((m) => ({
      san: m.san,
      uci: m.uci,
      white: m.white || 0,
      draws: m.draws || 0,
      black: m.black || 0,
      total: (m.white || 0) + (m.draws || 0) + (m.black || 0),
      averageRating: m.averageRating,
    })),
  };
  writeCache(cacheKey, result);
  return { ...result, fromCache: false };
}

export interface TablebaseMove {
  san: string;
  uci: string;
  category: string;
  dtz: number | null;
  dtm: number | null;
}

export interface TablebaseResult {
  category: string;
  dtz: number | null;
  dtm: number | null;
  moves: TablebaseMove[];
  fromCache: boolean;
}

interface RawTablebaseResponse {
  category: string;
  dtz: number | null;
  dtm: number | null;
  moves?: Array<{
    san: string;
    uci: string;
    category: string;
    dtz: number | null;
    dtm: number | null;
  }>;
}

export async function fetchSyzygyTablebase(
  fen: string,
): Promise<TablebaseResult> {
  if (countPiecesInFen(fen) > 7) {
    throw new Error("Tablebase only covers positions with 7 or fewer pieces.");
  }
  const cacheKey = `tb:${fen}`;
  const cached = readCache<Omit<TablebaseResult, "fromCache">>(cacheKey);
  if (cached) return { ...cached, fromCache: true };

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("Offline — connect once to fetch and cache Tablebase verdicts.");
  }

  const url = `https://tablebase.lichess.ovh/standard?fen=${encodeURIComponent(fen)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Tablebase request failed (${res.status}).`);
  const data = (await res.json()) as RawTablebaseResponse;
  const result: Omit<TablebaseResult, "fromCache"> = {
    category: data.category || "unknown",
    dtz: data.dtz ?? null,
    dtm: data.dtm ?? null,
    moves: (data.moves || []).slice(0, 6).map((m) => ({
      san: m.san,
      uci: m.uci,
      category: m.category,
      dtz: m.dtz ?? null,
      dtm: m.dtm ?? null,
    })),
  };
  writeCache(cacheKey, result);
  return { ...result, fromCache: false };
}
