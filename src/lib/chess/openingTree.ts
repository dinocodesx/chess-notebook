import type { ChessColor, GameItem } from "../../types";
import { normalizeFenKey } from "./chessUtils";
import { STARTING_FEN } from "./fenUtils";

export interface OpeningTreeMove {
  san: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  unknown: number;
  scorePct: number | null;
  names: string[];
}

export interface OpeningTreeNodeSummary {
  totalGames: number;
  wins: number;
  draws: number;
  losses: number;
  moves: OpeningTreeMove[];
}

function parseGameResult(g: GameItem, side: ChessColor): "win" | "draw" | "loss" | "unknown" {
  const m = g.notes?.match(/Result:\s*(1-0|0-1|1\/2-1\/2)/i);
  if (!m) return "unknown";
  const r = m[1];
  if (r === "1/2-1/2") return "draw";
  if (r === "1-0") return side === "w" ? "win" : "loss";
  return side === "b" ? "win" : "loss";
}

/**
 * Builds an offline W/D/L opening explorer summary from the user's saved games
 * at a given SAN move prefix (or normalized starting position).
 */
export function queryPersonalOpeningTree(
  items: readonly GameItem[],
  prefixMoves: readonly string[],
  filterSide: "all" | ChessColor = "all",
  includeOpenings = false,
): OpeningTreeNodeSummary {
  const byMove = new Map<string, OpeningTreeMove>();
  let totalGames = 0;
  let wins = 0;
  let draws = 0;
  let losses = 0;
  const startKey = normalizeFenKey(STARTING_FEN);

  for (const g of items) {
    if (!g.moves) continue;
    if (g.kind !== "Games" && !includeOpenings) continue;
    if (g.fen && normalizeFenKey(g.fen) !== startKey) continue;
    const gameSide: ChessColor = g.side === "b" ? "b" : "w";
    if (filterSide !== "all" && gameSide !== filterSide) continue;

    const moves = g.moves.split(/\s+/).filter(Boolean);
    if (moves.length <= prefixMoves.length) continue;

    let match = true;
    for (let i = 0; i < prefixMoves.length; i++) {
      if (moves[i] !== prefixMoves[i]) {
        match = false;
        break;
      }
    }
    if (!match) continue;

    const nextSan = moves[prefixMoves.length];
    const outcome = parseGameResult(g, gameSide);
    totalGames++;
    if (outcome === "win") wins++;
    else if (outcome === "draw") draws++;
    else if (outcome === "loss") losses++;

    let entry = byMove.get(nextSan);
    if (!entry) {
      entry = {
        san: nextSan,
        games: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        unknown: 0,
        scorePct: null,
        names: [],
      };
      byMove.set(nextSan, entry);
    }
    entry.games++;
    if (outcome === "win") entry.wins++;
    else if (outcome === "draw") entry.draws++;
    else if (outcome === "loss") entry.losses++;
    else entry.unknown++;
    if (entry.names.length < 3 && !entry.names.includes(g.name)) {
      entry.names.push(g.name);
    }
  }

  const list = [...byMove.values()]
    .map((m) => {
      const scored = m.wins + m.draws + m.losses;
      return {
        ...m,
        scorePct:
          scored > 0 ? Math.round(((m.wins + m.draws * 0.5) / scored) * 100) : null,
      };
    })
    .sort((a, b) => b.games - a.games);

  return { totalGames, wins, draws, losses, moves: list };
}
