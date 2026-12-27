/**
 * Ultra-fast offline Opening Explorer index over the user's saved notebook games.
 *
 * Uses a pure-string SAN move trie (NO `new Chess()` instantiation or move
 * generation!), so indexing 3,500+ games takes ~2-5ms instead of blocking the
 * main thread for several seconds.
 */

function createNode() {
  return { moves: new Map() };
}

function insertLine(root, rawMoves, gameName) {
  if (!rawMoves) return;
  const moves = String(rawMoves).split(" ").filter(Boolean);
  if (!moves.length) return;
  let node = root;
  const limit = Math.min(moves.length, 30);

  for (let i = 0; i < limit; i++) {
    const san = moves[i];
    let entry = node.moves.get(san);
    if (!entry) {
      entry = { san, count: 0, names: [], next: createNode() };
      node.moves.set(san, entry);
    }
    entry.count++;
    if (entry.names.length < 2 && gameName && !entry.names.includes(gameName)) {
      entry.names.push(gameName);
    }
    node = entry.next;
  }
}

export function buildNotebookIndex(items) {
  const trie = createNode();
  const byFen = new Map();
  if (!Array.isArray(items)) return { trie, byFen };

  for (const g of items) {
    if (!g?.moves) continue;
    if (g.fen) {
      // Custom FEN games are keyed directly by normalized FEN prefix
      const fenKey = String(g.fen).trim().split(/\s+/).slice(0, 4).join(" ");
      const firstMove = String(g.moves).trim().split(/\s+/)[0];
      if (!firstMove) continue;
      let bucket = byFen.get(fenKey);
      if (!bucket) {
        bucket = new Map();
        byFen.set(fenKey, bucket);
      }
      let entry = bucket.get(firstMove);
      if (!entry) {
        entry = { san: firstMove, count: 0, names: [] };
        bucket.set(firstMove, entry);
      }
      entry.count++;
      if (entry.names.length < 2 && g.name && !entry.names.includes(g.name)) {
        entry.names.push(g.name);
      }
      continue;
    }

    insertLine(trie, g.moves, g.name);
    if (Array.isArray(g.branches)) {
      for (const branch of g.branches) {
        insertLine(trie, branch, g.name);
      }
    }
  }

  return { trie, byFen };
}

/**
 * Looks up saved next moves in O(ply) time with zero chess.js overhead.
 * `playedMoves` is the SAN move list from the standard starting position (or null for custom FEN).
 */
export function lookupNotebookMoves(index, fen, playedMoves = null) {
  if (!index) return [];

  if (Array.isArray(playedMoves)) {
    let node = index.trie;
    for (const san of playedMoves) {
      const next = node.moves.get(san);
      if (!next) {
        node = null;
        break;
      }
      node = next.next;
    }
    if (node && node.moves.size > 0) {
      return [...node.moves.values()]
        .sort((a, b) => b.count - a.count)
        .slice(0, 6)
        .map(({ san, count, names }) => ({ san, count, names }));
    }
  }

  if (fen && index.byFen?.size) {
    const key = String(fen).trim().split(/\s+/).slice(0, 4).join(" ");
    const bucket = index.byFen.get(key);
    if (bucket) {
      return [...bucket.values()].sort((a, b) => b.count - a.count).slice(0, 6);
    }
  }

  return [];
}
