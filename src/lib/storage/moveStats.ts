import type {
  ChessColor,
  GameItem,
  MovePositionStat,
  MoveStatsMap,
} from "../../types";
import { accountStorageKey } from "./auth";

function key(accountId: string | null | undefined): string {
  return accountStorageKey("moveStats", accountId);
}

export function loadMoveStats(
  accountId: string | null | undefined,
): MoveStatsMap {
  try {
    const raw = localStorage.getItem(key(accountId));
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as MoveStatsMap) : {};
  } catch {
    return {};
  }
}

export function saveMoveStats(
  stats: MoveStatsMap,
  accountId: string | null | undefined,
): boolean {
  try {
    localStorage.setItem(key(accountId), JSON.stringify(stats));
    return true;
  } catch {
    return false;
  }
}

export function clearMoveStats(accountId: string | null | undefined): void {
  try {
    localStorage.removeItem(key(accountId));
  } catch {
    // ignore
  }
}

export interface RecordMoveAttemptInput {
  fenKey: string;
  expectedSan: string;
  correct: boolean;
  gameId: string;
  gameName: string;
  vari: string;
  fen: string;
  side: ChessColor;
}

export function recordMoveAttempt(
  accountId: string | null | undefined,
  input: RecordMoveAttemptInput,
  now = Date.now(),
): MoveStatsMap {
  const map = loadMoveStats(accountId);
  const existing = map[input.fenKey];
  const next: MovePositionStat = {
    fenKey: input.fenKey,
    expectedSan: input.expectedSan,
    gameId: input.gameId || existing?.gameId || "",
    gameName: input.gameName || existing?.gameName || "",
    vari: input.vari || existing?.vari || "",
    fen: input.fen,
    side: input.side,
    attempts: (existing?.attempts || 0) + 1,
    misses: (existing?.misses || 0) + (input.correct ? 0 : 1),
    streak: input.correct ? (existing?.streak || 0) + 1 : 0,
    lastAt: now,
    lastMissedAt: input.correct ? existing?.lastMissedAt || 0 : now,
  };
  map[input.fenKey] = next;

  // Keep storage bounded at ~2000 most-recent positions
  const keys = Object.keys(map);
  if (keys.length > 2000) {
    const trimmed = keys
      .map((k) => map[k])
      .sort((a, b) => b.lastAt - a.lastAt)
      .slice(0, 2000);
    const compacted: MoveStatsMap = {};
    for (const item of trimmed) compacted[item.fenKey] = item;
    saveMoveStats(compacted, accountId);
    return compacted;
  }

  saveMoveStats(map, accountId);
  return map;
}

export function isLeechPosition(stat: MovePositionStat): boolean {
  if (stat.misses < 2) return false;
  const accuracy = (stat.attempts - stat.misses) / Math.max(1, stat.attempts);
  return accuracy < 0.75 || stat.streak < 2;
}

export function getProblemPositions(
  stats: MoveStatsMap,
  limit = 40,
): MovePositionStat[] {
  return Object.values(stats)
    .filter((s) => s.misses > 0 && s.streak < 2 && s.fen && s.expectedSan)
    .sort((a, b) => {
      const leechA = isLeechPosition(a) ? 1 : 0;
      const leechB = isLeechPosition(b) ? 1 : 0;
      if (leechB !== leechA) return leechB - leechA;
      if (b.misses !== a.misses) return b.misses - a.misses;
      return b.lastMissedAt - a.lastMissedAt;
    })
    .slice(0, limit);
}

export interface MasterySummary {
  totalTracked: number;
  masteredPositions: number;
  leechCount: number;
  problemCount: number;
  masteryPct: number;
  overallAccuracy: number | null;
}

export function computeMasterySummary(stats: MoveStatsMap): MasterySummary {
  const entries = Object.values(stats);
  if (!entries.length) {
    return {
      totalTracked: 0,
      masteredPositions: 0,
      leechCount: 0,
      problemCount: 0,
      masteryPct: 0,
      overallAccuracy: null,
    };
  }
  let mastered = 0;
  let leeches = 0;
  let problems = 0;
  let attempts = 0;
  let misses = 0;

  for (const s of entries) {
    attempts += s.attempts;
    misses += s.misses;
    if (s.streak >= 2 && s.misses / Math.max(1, s.attempts) <= 0.34) {
      mastered++;
    }
    if (isLeechPosition(s)) leeches++;
    if (s.misses > 0 && s.streak < 2) problems++;
  }

  return {
    totalTracked: entries.length,
    masteredPositions: mastered,
    leechCount: leeches,
    problemCount: problems,
    masteryPct: Math.round((mastered / entries.length) * 100),
    overallAccuracy:
      attempts > 0 ? Math.round(((attempts - misses) / attempts) * 100) : null,
  };
}

export function getGroupMastery(
  stats: MoveStatsMap,
  groupName: string,
  games: readonly GameItem[],
): { leeches: number; problems: number; masteredPct: number | null } {
  const gameIds = new Set(games.filter((g) => g.name === groupName).map((g) => g.id));
  const relevant = Object.values(stats).filter(
    (s) => s.gameName === groupName || (s.gameId && gameIds.has(s.gameId)),
  );
  if (!relevant.length) return { leeches: 0, problems: 0, masteredPct: null };
  const leeches = relevant.filter(isLeechPosition).length;
  const problems = relevant.filter((s) => s.misses > 0 && s.streak < 2).length;
  const mastered = relevant.filter((s) => s.streak >= 2).length;
  return {
    leeches,
    problems,
    masteredPct: Math.round((mastered / relevant.length) * 100),
  };
}
