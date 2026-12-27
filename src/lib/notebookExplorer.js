/**
 * Builds an offline opening explorer index from the user's saved notebook games.
 * Maps normalized position key -> candidate next moves with frequency & sample game names.
 */
import { makeBoard } from "./chessUtils.js";

function posKeyFromChess(chess) {
  return chess.fen().split(" ").slice(0, 4).join(" ");
}

export function buildNotebookIndex(items) {
  const index = new Map();
  if (!Array.isArray(items)) return index;

  for (const g of items) {
    if (!g?.moves) continue;
    const lines = [g.moves, ...(g.branches || [])];
    for (const rawLine of lines) {
      const moves = String(rawLine || "").split(" ").filter(Boolean);
      if (!moves.length) continue;
      let board;
      try {
        board = makeBoard(g.fen || "");
      } catch {
        continue;
      }
      for (const san of moves.slice(0, 30)) {
        const key = posKeyFromChess(board);
        const mv = board.move(san);
        if (!mv) break;
        let bucket = index.get(key);
        if (!bucket) {
          bucket = new Map();
          index.set(key, bucket);
        }
        let entry = bucket.get(mv.san);
        if (!entry) {
          entry = {
            san: mv.san,
            uci: `${mv.from}${mv.to}${mv.promotion || ""}`,
            count: 0,
            names: [],
          };
          bucket.set(mv.san, entry);
        }
        entry.count++;
        if (entry.names.length < 2 && g.name && !entry.names.includes(g.name)) {
          entry.names.push(g.name);
        }
      }
    }
  }

  return index;
}

export function lookupNotebookMoves(index, fen) {
  if (!index || !fen) return [];
  const key = String(fen).split(" ").slice(0, 4).join(" ");
  const bucket = index.get(key);
  if (!bucket) return [];
  return [...bucket.values()].sort((a, b) => b.count - a.count).slice(0, 6);
}
