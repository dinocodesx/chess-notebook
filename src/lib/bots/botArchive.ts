import type {
  BotArchiveEntry,
  ChessColor,
  GameItem,
  GameResult,
} from "../../types";
import { uid } from "../chess/chessUtils";
import { accountStorageKey } from "../storage/auth";

function getArchiveKey(accountId: string | null | undefined): string {
  return accountStorageKey("botArchive", accountId);
}

export function loadBotArchive(
  accountId: string | null | undefined,
): BotArchiveEntry[] {
  try {
    const raw = localStorage.getItem(getArchiveKey(accountId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BotArchiveEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveBotArchive(
  entries: readonly BotArchiveEntry[],
  accountId: string | null | undefined,
): boolean {
  try {
    localStorage.setItem(getArchiveKey(accountId), JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}

export function appendBotGame(
  entry: BotArchiveEntry,
  accountId: string | null | undefined,
): BotArchiveEntry[] {
  const prev = loadBotArchive(accountId);
  const next = [entry, ...prev.filter((x) => x.id !== entry.id)].slice(0, 500);
  saveBotArchive(next, accountId);
  return next;
}

export function deleteBotGame(
  id: string,
  accountId: string | null | undefined,
): BotArchiveEntry[] {
  const prev = loadBotArchive(accountId);
  const next = prev.filter((x) => x.id !== id);
  saveBotArchive(next, accountId);
  return next;
}

export function clearBotArchive(accountId: string | null | undefined): boolean {
  try {
    localStorage.removeItem(getArchiveKey(accountId));
    return true;
  } catch {
    return false;
  }
}

export interface ArchiveStats {
  total: number;
  wins: number;
  draws: number;
  losses: number;
}

export function computeArchiveStats(
  entries: readonly BotArchiveEntry[],
): ArchiveStats {
  const stats: ArchiveStats = {
    total: entries.length,
    wins: 0,
    draws: 0,
    losses: 0,
  };
  for (const e of entries) {
    if (e.result === "win") stats.wins++;
    else if (e.result === "loss") stats.losses++;
    else stats.draws++;
  }
  return stats;
}

export interface BuildBotNotebookGameInput {
  botName: string;
  botElo: number;
  playerColor: ChessColor;
  timeControlLabel?: string;
  moves?: readonly string[];
  result?: GameResult;
  reason?: string;
  date?: string;
  fen?: string;
}

/**
 * Converts a live or archived bot game into a notebook game entry.
 */
export function buildBotNotebookGame({
  botName,
  botElo,
  playerColor,
  timeControlLabel,
  moves,
  result,
  reason,
  date,
  fen = "",
}: BuildBotNotebookGameInput): GameItem {
  const whiteName = playerColor === "w" ? "You" : `${botName} (${botElo})`;
  const blackName = playerColor === "b" ? "You" : `${botName} (${botElo})`;
  const variParts = [timeControlLabel || "Bot game"];
  if (reason) variParts.push(reason);

  return {
    id: uid(),
    name: `${whiteName} vs ${blackName}`,
    vari: variParts.join(" · "),
    kind: "Games",
    side: playerColor,
    fen,
    moves: (moves || []).join(" "),
    notes:
      result && reason ? `Result: ${result.toUpperCase()} by ${reason}` : "",
    white: whiteName,
    black: blackName,
    whiteFlag: "",
    blackFlag: "",
    place: "Bot Match",
    year: String(new Date(date || Date.now()).getFullYear()),
    branches: [],
    marks: {},
    comments: {},
  };
}
