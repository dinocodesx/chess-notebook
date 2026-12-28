import type {
  EndgameProgressEntry,
  EndgameProgressMap,
  GameResult,
} from "../../types";
import { accountStorageKey } from "./auth";

function key(accountId: string | null | undefined): string {
  return accountStorageKey("endgameProgress", accountId);
}

export function loadEndgameProgress(
  accountId: string | null | undefined,
): EndgameProgressMap {
  try {
    const raw = localStorage.getItem(key(accountId));
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object"
      ? (parsed as EndgameProgressMap)
      : {};
  } catch {
    return {};
  }
}

export function saveEndgameProgress(
  map: EndgameProgressMap,
  accountId: string | null | undefined,
): boolean {
  try {
    localStorage.setItem(key(accountId), JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function clearEndgameProgress(
  accountId: string | null | undefined,
): void {
  try {
    localStorage.removeItem(key(accountId));
  } catch {
    // ignore
  }
}

export function recordEndgameResult(
  accountId: string | null | undefined,
  endgameId: string,
  goal: "win" | "draw",
  result: GameResult,
  moveCount: number,
  now = Date.now(),
): EndgameProgressMap {
  const map = loadEndgameProgress(accountId);
  const prev = map[endgameId];
  const passed =
    goal === "win" ? result === "win" : result === "draw" || result === "win";
  const bestMoves = passed
    ? prev?.bestMoves !== null && prev?.bestMoves !== undefined
      ? Math.min(prev.bestMoves, moveCount)
      : moveCount
    : prev?.bestMoves ?? null;

  const entry: EndgameProgressEntry = {
    id: endgameId,
    attempts: (prev?.attempts || 0) + 1,
    completions: (prev?.completions || 0) + (passed ? 1 : 0),
    lastResult: result,
    bestMoves,
    lastAt: now,
  };
  map[endgameId] = entry;
  saveEndgameProgress(map, accountId);
  return map;
}
