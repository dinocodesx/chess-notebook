import type { GameItem, NotebookMoveSuggestion } from "../../types";
import Chess from "./chess.js";
import { normalizeFenKey } from "./chessUtils";

interface TrieEntry extends NotebookMoveSuggestion {
  next: TrieNode;
}

interface TrieNode {
  moves: Map<string, TrieEntry>;
}

export interface NotebookIndex {
  trie: TrieNode;
  byFen: Map<string, Map<string, NotebookMoveSuggestion>>;
  /** Cached lazy transposition map (normalized FEN -> next SAN suggestions). */
  transpositionCache: Map<string, NotebookMoveSuggestion[]>;
  /** Reference list of standard-start opening lines for lazy transposition search. */
  openingLines: Array<{ moves: string[]; name: string }>;
}

function createNode(): TrieNode {
  return { moves: new Map() };
}

function insertLine(root: TrieNode, rawMoves: string, gameName: string): void {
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

/**
 * Ultra-fast offline Opening Explorer index over the user's saved notebook games.
 * Uses a pure-string SAN move trie for zero startup lag, plus a cached lazy
 * FEN transposition resolver when querying specific opening positions.
 */
export function buildNotebookIndex(
  items: readonly GameItem[] | null | undefined,
): NotebookIndex {
  const trie = createNode();
  const byFen = new Map<string, Map<string, NotebookMoveSuggestion>>();
  const openingLines: Array<{ moves: string[]; name: string }> = [];
  if (!Array.isArray(items)) {
    return { trie, byFen, transpositionCache: new Map(), openingLines };
  }

  for (const g of items) {
    if (!g?.moves) continue;
    if (g.fen) {
      const fenKey = normalizeFenKey(g.fen);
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
    const parsedMain = g.moves.split(" ").filter(Boolean);
    if (parsedMain.length > 0 && openingLines.length < 800) {
      openingLines.push({ moves: parsedMain.slice(0, 14), name: g.name });
    }
    if (Array.isArray(g.branches)) {
      for (const branch of g.branches) {
        insertLine(trie, branch, g.name);
        if (openingLines.length < 800) {
          const parsedBranch = String(branch).split(" ").filter(Boolean);
          if (parsedBranch.length > 0) {
            openingLines.push({
              moves: parsedBranch.slice(0, 14),
              name: g.name,
            });
          }
        }
      }
    }
  }

  return { trie, byFen, transpositionCache: new Map(), openingLines };
}

function findTranspositionsForFen(
  index: NotebookIndex,
  fen: string,
  targetPly: number,
  excludeSans: Set<string>,
): NotebookMoveSuggestion[] {
  if (targetPly < 2 || targetPly > 12 || !index.openingLines.length) return [];
  const targetKey = normalizeFenKey(fen);
  const cached = index.transpositionCache.get(targetKey);
  if (cached) {
    return cached.filter((m) => !excludeSans.has(m.san));
  }

  const hits = new Map<string, NotebookMoveSuggestion>();
  const targetTurn = targetKey.split(" ")[1];

  for (const line of index.openingLines) {
    if (line.moves.length <= targetPly) continue;
    try {
      const board = new Chess();
      let matched = false;
      for (let i = 0; i < targetPly; i++) {
        if (!board.move(line.moves[i])) break;
        if (i === targetPly - 1) {
          if (
            board.turn() === targetTurn &&
            normalizeFenKey(board.fen()) === targetKey
          ) {
            matched = true;
          }
        }
      }
      if (!matched) continue;
      const nextSan = line.moves[targetPly];
      let entry = hits.get(nextSan);
      if (!entry) {
        entry = { san: nextSan, count: 0, names: [], isTransposition: true };
        hits.set(nextSan, entry);
      }
      entry.count++;
      if (entry.names.length < 2 && line.name && !entry.names.includes(line.name)) {
        entry.names.push(line.name);
      }
    } catch {
      continue;
    }
  }

  const list = [...hits.values()].sort((a, b) => b.count - a.count).slice(0, 6);
  if (index.transpositionCache.size < 250) {
    index.transpositionCache.set(targetKey, list);
  }
  return list.filter((m) => !excludeSans.has(m.san));
}

/**
 * Looks up saved next moves in O(ply) time via SAN trie, plus merges any
 * transposition hits matching the normalized FEN position (cached lazily).
 */
export function lookupNotebookMoves(
  index: NotebookIndex | null | undefined,
  fen: string,
  playedMoves: readonly string[] | null = null,
): NotebookMoveSuggestion[] {
  if (!index) return [];

  const merged: NotebookMoveSuggestion[] = [];
  const seenSan = new Set<string>();

  if (Array.isArray(playedMoves)) {
    let node: TrieNode | null = index.trie;
    for (const san of playedMoves) {
      if (!node) break;
      const next: TrieEntry | undefined = node.moves.get(san);
      if (!next) {
        node = null;
        break;
      }
      node = next.next;
    }
    if (node && node.moves.size > 0) {
      for (const entry of [...node.moves.values()]
        .sort((a, b) => b.count - a.count)
        .slice(0, 6)) {
        merged.push({
          san: entry.san,
          count: entry.count,
          names: entry.names,
        });
        seenSan.add(entry.san);
      }
    }

    // Merge transposition matches for early opening positions (ply 2..12)
    if (fen && playedMoves.length >= 2 && playedMoves.length <= 12) {
      const transpositions = findTranspositionsForFen(
        index,
        fen,
        playedMoves.length,
        seenSan,
      );
      for (const t of transpositions) {
        merged.push(t);
        seenSan.add(t.san);
      }
    }
    if (merged.length) return merged.slice(0, 8);
  }

  if (fen && index.byFen?.size) {
    const key = normalizeFenKey(fen);
    const bucket = index.byFen.get(key);
    if (bucket) {
      return [...bucket.values()].sort((a, b) => b.count - a.count).slice(0, 6);
    }
  }

  return [];
}
