import type { BotDefinition, TimeControl } from "../../types";

export const TIME_CONTROLS: readonly TimeControl[] = [
  { id: "none", label: "Unlimited", baseSec: 0, incSec: 0 },
  { id: "3+2", label: "3 + 2 (Blitz)", baseSec: 180, incSec: 2 },
  { id: "5+0", label: "5 + 0 (Blitz)", baseSec: 300, incSec: 0 },
  { id: "10+0", label: "10 + 0 (Rapid)", baseSec: 600, incSec: 0 },
  { id: "15+10", label: "15 + 10 (Rapid)", baseSec: 900, incSec: 10 },
];

/**
 * Curated bot roster spanning 1000–3500 Elo using Stockfish 19 WASM.
 * - 1000–1200: shallow depth + explicit human-like inaccuracy/blunder/random move sampling
 * - 1400–2800: Stockfish's native calibrated UCI_LimitStrength / UCI_Elo (returns raw `bestmove`)
 * - 3200–3500: uncapped Stockfish 19 lite WASM with higher think time
 */
export const BOTS: readonly BotDefinition[] = [
  {
    id: "pawn-pip",
    name: "Pip",
    elo: 1000,
    tier: "Beginner",
    piece: "p",
    style: "Learns the ropes and frequently hangs pieces or misses threats.",
    engine: {
      limitStrength: false,
      skillLevel: 0,
      depth: 1,
      movetime: 180,
      multiPv: 5,
      inaccuracyChance: 0.3,
      blunderChance: 0.32,
      randomMoveChance: 0.18,
    },
  },
  {
    id: "pawn-milo",
    name: "Milo",
    elo: 1200,
    tier: "Beginner",
    piece: "p",
    style: "Active ideas, often misses two-move tactics and drops material.",
    engine: {
      limitStrength: false,
      skillLevel: 1,
      depth: 2,
      movetime: 220,
      multiPv: 5,
      inaccuracyChance: 0.34,
      blunderChance: 0.18,
      randomMoveChance: 0.06,
    },
  },
  {
    id: "knight-clara",
    name: "Clara",
    elo: 1400,
    tier: "Casual",
    piece: "n",
    style: "Develops cleanly and spots basic forks.",
    engine: {
      limitStrength: true,
      uciElo: 1400,
      movetime: 400,
    },
  },
  {
    id: "knight-leo",
    name: "Leo",
    elo: 1600,
    tier: "Casual",
    piece: "n",
    style: "Steady club player who punishes hanging pieces.",
    engine: {
      limitStrength: true,
      uciElo: 1600,
      movetime: 450,
    },
  },
  {
    id: "bishop-nina",
    name: "Nina",
    elo: 1800,
    tier: "Club",
    piece: "b",
    style: "Solid positional sense with sharp counterplay.",
    engine: {
      limitStrength: true,
      uciElo: 1800,
      movetime: 500,
    },
  },
  {
    id: "bishop-omar",
    name: "Omar",
    elo: 2000,
    tier: "Club",
    piece: "b",
    style: "Strong candidate-level calculation and endgames.",
    engine: {
      limitStrength: true,
      uciElo: 2000,
      movetime: 550,
    },
  },
  {
    id: "rook-vera",
    name: "Vera",
    elo: 2200,
    tier: "Master",
    piece: "r",
    style: "Patient national master with crisp technique.",
    engine: {
      limitStrength: true,
      uciElo: 2200,
      movetime: 650,
    },
  },
  {
    id: "rook-henrik",
    name: "Henrik",
    elo: 2400,
    tier: "Master",
    piece: "r",
    style: "International master strength across all phases.",
    engine: {
      limitStrength: true,
      uciElo: 2400,
      movetime: 750,
    },
  },
  {
    id: "queen-sara",
    name: "Sara",
    elo: 2600,
    tier: "GM",
    piece: "q",
    style: "Grandmaster precision and relentless pressure.",
    engine: {
      limitStrength: true,
      uciElo: 2600,
      movetime: 900,
    },
  },
  {
    id: "queen-viktor",
    name: "Viktor",
    elo: 2800,
    tier: "Super GM",
    piece: "q",
    style: "Super-GM level defense and deep tactical vision.",
    engine: {
      limitStrength: true,
      uciElo: 2800,
      movetime: 1100,
    },
  },
  {
    id: "king-apex",
    name: "Apex",
    elo: 3200,
    tier: "Engine",
    piece: "k",
    style: "Near-full Stockfish strength with fast thinking.",
    engine: {
      limitStrength: false,
      skillLevel: 20,
      movetime: 1400,
    },
  },
  {
    id: "king-stockfish",
    name: "Stockfish Max",
    elo: 3500,
    tier: "Engine",
    piece: "k",
    style: "Uncapped Stockfish 19 (lite WASM) at max browser power.",
    engine: {
      limitStrength: false,
      skillLevel: 20,
      movetime: 2500,
    },
  },
];

export function getBotById(id: string): BotDefinition {
  return BOTS.find((b) => b.id === id) || BOTS[0];
}

type BookKey = "beginner" | "gambit" | "classical" | "sharp" | "solid";

// Compact personality opening books so bots vary their early moves naturally
const PERSONALITY_BOOKS: Record<BookKey, ReadonlyArray<readonly string[]>> = {
  beginner: [
    ["e4", "e5", "Nf3", "Nc6"],
    ["e4", "e5", "Bc4", "Bc5"],
    ["d4", "d5", "Nc3", "Nf6"],
    ["e4", "c5", "Nf3", "d6"],
  ],
  gambit: [
    ["e4", "e5", "f4", "exf4"],
    ["e4", "e5", "d4", "exd4", "c3"],
    ["e4", "c5", "d4", "cxd4", "c3"],
    ["d4", "Nf6", "c4", "e5"],
  ],
  classical: [
    ["e4", "e5", "Nf3", "Nc6", "Bb5"],
    ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5"],
    ["d4", "d5", "c4", "e6", "Nc3", "Nf6"],
    ["d4", "d5", "c4", "c6", "Nf3", "Nf6"],
  ],
  sharp: [
    ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6"],
    ["e4", "e6", "d4", "d5", "Nc3", "Bb4"],
    ["d4", "Nf6", "c4", "g6", "Nc3", "Bg7"],
    ["d4", "Nf6", "c4", "e6", "Nc3", "Bb4"],
  ],
  solid: [
    ["d4", "d5", "Bf4", "Nf6"],
    ["e4", "c6", "d4", "d5"],
    ["c4", "e5", "Nc3", "Nf6"],
    ["Nf3", "d5", "g3", "Nf6"],
  ],
};

const BOT_BOOK_MAP: Record<string, BookKey> = {
  "pawn-pip": "beginner",
  "pawn-milo": "beginner",
  "knight-clara": "gambit",
  "knight-leo": "classical",
  "bishop-nina": "solid",
  "bishop-omar": "sharp",
  "rook-vera": "solid",
  "rook-henrik": "classical",
  "queen-sara": "sharp",
  "queen-viktor": "classical",
};

/**
 * Picks a personality-appropriate opening book move (moves 1–4) if matching.
 */
export function pickBookMove(
  botId: string,
  playedMoves: readonly string[],
): string | null {
  if (!playedMoves || playedMoves.length >= 6) return null;
  const bookKey = BOT_BOOK_MAP[botId];
  if (!bookKey) return null;
  const lines = PERSONALITY_BOOKS[bookKey];
  const matches = lines
    .filter(
      (line) =>
        line.length > playedMoves.length &&
        playedMoves.every((m, idx) => line[idx] === m),
    )
    .map((line) => line[playedMoves.length]);
  if (!matches.length) return null;
  // ~70% book frequency so games remain varied
  if (Math.random() > 0.7) return null;
  return matches[Math.floor(Math.random() * matches.length)];
}
