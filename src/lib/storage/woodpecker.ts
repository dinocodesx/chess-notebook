import type { WoodpeckerState } from "../../types";
import { accountStorageKey } from "./auth";

function key(accountId: string | null | undefined): string {
  return accountStorageKey("woodpecker", accountId);
}

export function loadWoodpecker(
  accountId: string | null | undefined,
): WoodpeckerState | null {
  try {
    const raw = localStorage.getItem(key(accountId));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const w = parsed as Partial<WoodpeckerState>;
    if (!Array.isArray(w.puzzleIds) || !w.puzzleIds.length) return null;
    return {
      puzzleIds: w.puzzleIds,
      setSize: w.setSize || w.puzzleIds.length,
      currentCycle: w.currentCycle || 1,
      currentIdx: w.currentIdx || 0,
      solvedInCycle: w.solvedInCycle || 0,
      attemptsInCycle: w.attemptsInCycle || 0,
      elapsedSec: w.elapsedSec || 0,
      cycles: Array.isArray(w.cycles) ? w.cycles : [],
    };
  } catch {
    return null;
  }
}

export function saveWoodpecker(
  state: WoodpeckerState,
  accountId: string | null | undefined,
): boolean {
  try {
    localStorage.setItem(key(accountId), JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearWoodpecker(accountId: string | null | undefined): void {
  try {
    localStorage.removeItem(key(accountId));
  } catch {
    // ignore
  }
}
