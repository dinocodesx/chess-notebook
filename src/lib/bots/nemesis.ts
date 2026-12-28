import type { BotDefinition, BotEngineConfig, GameResult } from "../../types";
import { accountStorageKey } from "../storage/auth";

export const DEFAULT_NEMESIS_ELO = 1400;

export function loadNemesisElo(accountId: string | null | undefined): number {
  try {
    const raw = parseInt(
      localStorage.getItem(accountStorageKey("nemesisElo", accountId)) || "",
      10,
    );
    if (!Number.isFinite(raw)) return DEFAULT_NEMESIS_ELO;
    return Math.max(1000, Math.min(3500, raw));
  } catch {
    return DEFAULT_NEMESIS_ELO;
  }
}

export function updateNemesisElo(
  accountId: string | null | undefined,
  result: GameResult,
): number {
  const current = loadNemesisElo(accountId);
  const delta = result === "win" ? 65 : result === "loss" ? -55 : 0;
  const next = Math.max(1000, Math.min(3500, current + delta));
  try {
    localStorage.setItem(
      accountStorageKey("nemesisElo", accountId),
      String(next),
    );
  } catch {
    // ignore
  }
  return next;
}

export function clearNemesisElo(accountId: string | null | undefined): void {
  try {
    localStorage.removeItem(accountStorageKey("nemesisElo", accountId));
  } catch {
    // ignore
  }
}

/**
 * Builds the dynamic Nemesis bot object matching the player's current rating tier.
 */
export function buildNemesisBot(elo: number): BotDefinition {
  const safeElo = Math.max(1000, Math.min(3500, Math.round(elo)));
  let engine: BotEngineConfig;
  if (safeElo < 1350) {
    engine = {
      limitStrength: false,
      skillLevel: safeElo < 1150 ? 0 : 1,
      depth: safeElo < 1150 ? 1 : 2,
      movetime: 220,
      multiPv: 5,
      inaccuracyChance: 0.3,
      blunderChance: safeElo < 1150 ? 0.28 : 0.16,
      randomMoveChance: safeElo < 1150 ? 0.14 : 0.04,
    };
  } else if (safeElo <= 2900) {
    engine = {
      limitStrength: true,
      uciElo: safeElo,
      movetime: Math.min(1100, 350 + Math.round((safeElo - 1300) * 0.45)),
    };
  } else {
    engine = {
      limitStrength: false,
      skillLevel: 20,
      movetime: 1800,
    };
  }

  return {
    id: "nemesis",
    name: "Nemesis",
    elo: safeElo,
    tier: "Adaptive",
    piece: "n",
    isNemesis: true,
    style:
      "Adapts its Elo automatically after every match to stay right at your level.",
    engine,
  };
}
