import type { ChessColor, EndgameChallenge, GameItem } from "../../types";
import Chess from "../chess/chess.js";

/**
 * Curated theoretical endgames (used directly when the notebook has few endgames
 * and mixed into the weekly rotation pool so every Monday delivers 12 fresh challenges).
 */
export const ENDGAMES: readonly EndgameChallenge[] = [
  {
    id: "kp-vs-k-opposition",
    title: "K+P vs K (Opposition)",
    category: "Pawn Endgame",
    side: "w",
    goal: "win",
    targetMoves: 15,
    fen: "4k3/8/8/4P3/4K3/8/8/8 w - - 0 1",
    tip: "Take the opposition and advance your king ahead of the pawn.",
  },
  {
    id: "lucena",
    title: "Lucena Position",
    category: "Rook Endgame",
    side: "w",
    goal: "win",
    targetMoves: 15,
    fen: "1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1",
    tip: "Build a bridge: 1. Rd1+ Ke7 2. Rd4! then bring the king out and shield checks.",
  },
  {
    id: "philidor",
    title: "Philidor Defense",
    category: "Rook Endgame",
    side: "b",
    goal: "draw",
    targetMoves: 20,
    fen: "4k3/8/4r3/4PK2/8/8/8/3R4 b - - 0 1",
    tip: "Keep your rook on the 6th rank; drop to the back rank only once the pawn advances.",
  },
  {
    id: "kq-vs-k",
    title: "King & Queen Mate",
    category: "Basic Mate",
    side: "w",
    goal: "win",
    targetMoves: 12,
    fen: "8/8/8/4k3/8/8/4Q3/4K3 w - - 0 1",
    tip: "Box the enemy king toward an edge, bring your king closer, and avoid stalemate.",
  },
  {
    id: "kr-vs-k",
    title: "King & Rook Mate",
    category: "Basic Mate",
    side: "w",
    goal: "win",
    targetMoves: 16,
    fen: "8/8/8/4k3/8/8/4R3/4K3 w - - 0 1",
    tip: "Cut off the king rank by rank, then use waiting moves with opposition to force mate.",
  },
  {
    id: "q-vs-r",
    title: "Queen vs Rook",
    category: "Heavy Piece",
    side: "w",
    goal: "win",
    targetMoves: 30,
    fen: "4k3/4r3/8/8/8/8/4Q3/4K3 w - - 0 1",
    tip: "Push the defending king and rook to the edge and look for winning forks.",
  },
  {
    id: "bb-mate",
    title: "Two Bishops Mate",
    category: "Minor Piece",
    side: "w",
    goal: "win",
    targetMoves: 20,
    fen: "8/8/8/4k3/8/8/2BB4/4K3 w - - 0 1",
    tip: "Create an unbreakable diagonal wall with both bishops to herd the king to a corner.",
  },
  {
    id: "bn-mate",
    title: "Bishop & Knight Mate",
    category: "Classic Challenge",
    side: "w",
    goal: "win",
    targetMoves: 33,
    fen: "8/8/8/4k3/8/8/2BN4/4K3 w - - 0 1",
    tip: "Drive the king to a corner matching the bishop's color (h8 or a1 here).",
  },
  {
    id: "r-vs-rp-wrong-rook",
    title: "Rook vs Pawn (7th Rank)",
    category: "Rook Endgame",
    side: "w",
    goal: "win",
    targetMoves: 20,
    fen: "7k/R7/6PK/8/8/8/8/r7 w - - 0 1",
    tip: "Use mating threats around the cornered king to force the pawn promotion.",
  },
  {
    id: "saavedra",
    title: "Saavedra Position",
    category: "Study Classic",
    side: "w",
    goal: "win",
    targetMoves: 10,
    fen: "8/1P6/8/8/8/8/r7/K2k4 w - - 0 1",
    tip: "Careful of stalemate tricks — sometimes underpromotion wins!",
  },
  {
    id: "wrong-bishop-draw",
    title: "Wrong Color Bishop",
    category: "Minor Piece",
    side: "b",
    goal: "draw",
    targetMoves: 15,
    fen: "7k/8/5K2/7P/8/8/8/6B1 b - - 0 1",
    tip: "Hold the h8 corner — the bishop cannot control the promotion square.",
  },
  {
    id: "outside-passed-pawn",
    title: "Outside Passed Pawn",
    category: "Pawn Endgame",
    side: "w",
    goal: "win",
    targetMoves: 16,
    fen: "8/pp3k2/8/P7/8/5K2/6PP/8 w - - 0 1",
    tip: "Create an outside passer to deflect the enemy king, then sweep the other wing.",
  },
  {
    id: "q-vs-a-pawn",
    title: "Queen vs 7th-Rank a-Pawn",
    category: "Queen Endgame",
    side: "b",
    goal: "draw",
    targetMoves: 15,
    fen: "8/8/8/8/4K3/8/p7/k3Q3 b - - 0 1",
    tip: "Use stalemate shelter in the corner when the winning king is too far away.",
  },
  {
    id: "triangulation-win",
    title: "Triangulation Study",
    category: "Pawn Endgame",
    side: "w",
    goal: "win",
    targetMoves: 14,
    fen: "2k5/p7/P2K4/1P6/8/8/8/8 w - - 0 1",
    tip: "Lose a tempo with your king to hand Black the move in zugzwang.",
  },
  {
    id: "opposite-bishops-plus-2",
    title: "Opposite Bishops (+2 Pawns)",
    category: "Minor Piece",
    side: "w",
    goal: "win",
    targetMoves: 25,
    fen: "8/3b4/8/2k1p3/4P3/2K5/P4B1P/8 w - - 0 1",
    tip: "Split your passed pawns wide apart to overload the defending bishop.",
  },
  {
    id: "bishop-vs-pawns",
    title: "Connected Passed Pawns",
    category: "Pawn Endgame",
    side: "w",
    goal: "win",
    targetMoves: 16,
    fen: "8/8/4k3/8/3PP3/4K3/8/8 w - - 0 1",
    tip: "Advance the pawns together and use your king to shoulder out the defender.",
  },
  {
    id: "rook-cut-off",
    title: "Cutting Off the King",
    category: "Rook Endgame",
    side: "w",
    goal: "win",
    targetMoves: 22,
    fen: "8/4k3/8/4P3/8/4K3/8/1R3r2 w - - 0 1",
    tip: "Keep the defending king cut off by a file or rank before marching the pawn.",
  },
  {
    id: "active-rook-defense",
    title: "Active Rook Counterplay",
    category: "Rook Endgame",
    side: "b",
    goal: "draw",
    targetMoves: 20,
    fen: "8/6pk/5p1p/8/R7/5P2/5KPP/r7 b - - 0 1",
    tip: "Keep your rook active behind the passed pawn and harass from afar.",
  },
  {
    id: "knight-vs-pawn-race",
    title: "Knight vs Passed Pawn",
    category: "Minor Piece",
    side: "w",
    goal: "win",
    targetMoves: 18,
    fen: "8/8/3k4/8/2K5/4N3/5p2/8 w - - 0 1",
    tip: "Bring your king and knight together to blockade before the pawn queens.",
  },
  {
    id: "back-rank-mate-rook",
    title: "Rook & King vs King + Pawn",
    category: "Rook Endgame",
    side: "w",
    goal: "win",
    targetMoves: 18,
    fen: "6k1/5p2/6K1/8/8/8/8/R7 w - - 0 1",
    tip: "Exploit the trapped king on the back rank with mating nets.",
  },
  {
    id: "distant-opposition",
    title: "Distant Opposition",
    category: "Pawn Endgame",
    side: "w",
    goal: "win",
    targetMoves: 18,
    fen: "4k3/8/8/8/4P3/8/4K3/8 w - - 0 1",
    tip: "Maintain odd-square distance to convert into close opposition.",
  },
  {
    id: "queen-vs-two-pawns",
    title: "Queen vs Connected Pawns",
    category: "Queen Endgame",
    side: "w",
    goal: "win",
    targetMoves: 20,
    fen: "8/8/8/8/4K3/5pk1/4p3/Q7 w - - 0 1",
    tip: "Use checks to force the enemy king in front of its own pawns.",
  },
  {
    id: "bishop-vs-knight-endgame",
    title: "Good Bishop vs Knight",
    category: "Minor Piece",
    side: "w",
    goal: "win",
    targetMoves: 28,
    fen: "8/5pk1/4p1p1/3nP3/P4P2/3B2K1/8/8 w - - 0 1",
    tip: "Exploit pawns on both flanks where the long-range bishop dominates.",
  },
  {
    id: "double-rook-technique",
    title: "Two Rooks Endgame",
    category: "Rook Endgame",
    side: "w",
    goal: "win",
    targetMoves: 22,
    fen: "6k1/r4pp1/7p/8/8/6P1/R4P1P/3R2K1 w - - 0 1",
    tip: "Coordinate both rooks on the 7th rank or trade down cleanly into a won K+R.",
  },
];

export const WEEKLY_ENDGAME_COUNT = 12;

export interface WeeklyEndgameSchedule {
  weekKey: string;
  weekIndex: number;
  weekStart: Date;
  nextMonday: Date;
  msUntilReset: number;
}

/**
 * Computes the local Monday 12:00:00 AM boundaries for the given date.
 */
export function getWeeklyEndgameSchedule(
  now = new Date(),
): WeeklyEndgameSchedule {
  const weekStart = new Date(now);
  weekStart.setHours(0, 0, 0, 0);
  const diffToMonday = (weekStart.getDay() + 6) % 7;
  weekStart.setDate(weekStart.getDate() - diffToMonday);

  const nextMonday = new Date(weekStart);
  nextMonday.setDate(weekStart.getDate() + 7);

  const y = weekStart.getFullYear();
  const m = String(weekStart.getMonth() + 1).padStart(2, "0");
  const d = String(weekStart.getDate()).padStart(2, "0");
  const weekKey = `${y}-${m}-${d}`;
  const weekIndex = Math.floor(
    Date.UTC(y, weekStart.getMonth(), weekStart.getDate()) / (7 * 864e5),
  );

  return {
    weekKey,
    weekIndex,
    weekStart,
    nextMonday,
    msUntilReset: Math.max(0, nextMonday.getTime() - now.getTime()),
  };
}

/**
 * Formats a remaining duration until next Monday 12:00 AM.
 */
export function formatWeeklyCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

// Deterministic seeded shuffle (Mulberry32) so weekly slices are balanced & non-repeating
function seededShuffle<T>(list: readonly T[], seed = 20261221): T[] {
  let s = seed >>> 0;
  const rand = () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function itemToChallenge(item: GameItem): EndgameChallenge {
  const category = String(item.name || "Endgame")
    .replace(/^Endgame:\s*/i, "")
    .trim();
  const title = item.vari
    ? `${category} ${item.vari}`
    : category || "Endgame Challenge";
  const side: ChessColor = item.side === "b" ? "b" : "w";
  const firstTip = String(item.notes || "")
    .split("\n")
    .map((l) => l.trim())
    .find(
      (l) =>
        l &&
        !/^Approach:?$/i.test(l) &&
        !/^What to keep/i.test(l) &&
        !/^•\s*Source:/i.test(l),
    );
  const cleanTip = firstTip
    ? firstTip.replace(/^•\s*/, "").slice(0, 120)
    : `Play accurately as ${side === "w" ? "White" : "Black"} to convert this endgame.`;

  return {
    id: item.id || item.fen,
    title,
    category: category || "Endgame",
    side,
    goal: "win",
    targetMoves: 20,
    fen: item.fen,
    tip: cleanTip,
  };
}

export interface WeeklyEndgameSelection extends WeeklyEndgameSchedule {
  challenges: EndgameChallenge[];
  poolSize: number;
}

/**
 * Selects the exact 12 challenges for the current Monday-to-Monday week.
 * Uses only lightweight string ops across the full pool and validates only the chosen 12 FENs.
 */
export function selectWeeklyEndgames(
  items: readonly GameItem[] = [],
  now = new Date(),
  count = WEEKLY_ENDGAME_COUNT,
): WeeklyEndgameSelection {
  const schedule = getWeeklyEndgameSchedule(now);
  const seenFen = new Set<string>();
  const pool: EndgameChallenge[] = [];

  for (const eg of ENDGAMES) {
    if (!eg.fen || seenFen.has(eg.fen)) continue;
    seenFen.add(eg.fen);
    pool.push(eg);
  }

  for (const item of items) {
    if (item?.kind !== "Endgame" || !item?.fen) continue;
    if (seenFen.has(item.fen)) continue;
    seenFen.add(item.fen);
    pool.push(itemToChallenge(item));
  }

  const ordered = seededShuffle(pool, 20261221);
  if (!ordered.length) return { ...schedule, challenges: [], poolSize: 0 };

  const startOffset = (schedule.weekIndex * count) % ordered.length;
  const challenges: EndgameChallenge[] = [];
  let attempts = 0;

  while (challenges.length < count && attempts < ordered.length) {
    const candidate = ordered[(startOffset + attempts) % ordered.length];
    attempts++;
    try {
      if (new Chess().validate_fen(candidate.fen).valid) {
        challenges.push(candidate);
      }
    } catch {
      // skip invalid FENs safely
    }
  }

  return { ...schedule, challenges, poolSize: ordered.length };
}
