import type { GameItem, PuzzleDifficulty, PuzzleTheme } from "../../types";
import { accountStorageKey } from "../storage/auth";

export const DEFAULT_PUZZLE_RATING = 1200;

export function loadPuzzleRating(accountId: string | null | undefined): number {
  try {
    const raw = parseInt(
      localStorage.getItem(accountStorageKey("puzzleRating", accountId)) || "",
      10,
    );
    return Number.isFinite(raw) ? Math.max(400, Math.min(3200, raw)) : DEFAULT_PUZZLE_RATING;
  } catch {
    return DEFAULT_PUZZLE_RATING;
  }
}

export function updatePuzzleRating(
  accountId: string | null | undefined,
  puzzleRating: number,
  solved: boolean,
): number {
  const current = loadPuzzleRating(accountId);
  const expected = 1 / (1 + Math.pow(10, (puzzleRating - current) / 400));
  const actual = solved ? 1 : 0;
  const k = 28;
  const next = Math.max(400, Math.min(3200, Math.round(current + k * (actual - expected))));
  try {
    localStorage.setItem(accountStorageKey("puzzleRating", accountId), String(next));
  } catch {
    // ignore
  }
  return next;
}

export function estimatePuzzleRating(game: GameItem): number {
  const combined = `${game.notes || ""} ${game.vari || ""} ${game.name || ""}`;
  const explicit = combined.match(/\bRating[:\s]+(\d{3,4})\b/i);
  if (explicit) return Math.max(400, Math.min(3000, Number(explicit[1])));
  const plies = (game.moves || "").split(/\s+/).filter(Boolean).length;
  if (game.id?.startsWith("puz-m1-")) return 850;
  if (game.id?.startsWith("puz-m2-")) return 1150;
  if (game.id?.startsWith("puz-m3p-")) return 1550;
  if (game.id?.startsWith("cls-")) return 1850;
  if (plies <= 2) return 950;
  if (plies <= 4) return 1250;
  if (plies <= 6) return 1500;
  return 1750;
}

export function getPuzzleDifficulty(game: GameItem): Exclude<PuzzleDifficulty, "all"> {
  const rating = estimatePuzzleRating(game);
  if (rating < 1100) return "easy";
  if (rating < 1550) return "medium";
  return "hard";
}

export function detectPuzzleThemes(game: GameItem): Exclude<PuzzleTheme, "all">[] {
  const themes: Exclude<PuzzleTheme, "all">[] = [];
  const id = game.id || "";
  const hay = `${game.name} ${game.vari} ${game.notes} ${(game.tags || []).join(" ")}`.toLowerCase();

  if (id.startsWith("puz-m1-") || /mate in 1\b/.test(hay)) themes.push("mate-in-1");
  if (id.startsWith("puz-m2-") || /mate in 2\b/.test(hay)) themes.push("mate-in-2");
  if (id.startsWith("puz-m3p-") || /mate in [3-9]\b/.test(hay)) themes.push("mate-in-3+");
  if (id.startsWith("puz-tac-") || /fork|pin|skewer|deflect|discovered|tactic/.test(hay)) {
    themes.push("tactics");
  }
  if (id.startsWith("puz-atk-") || /attack|sacrific|crush/.test(hay)) themes.push("attack");
  if (id.startsWith("puz-end-") || /endgame/.test(hay)) themes.push("endgame");
  if (id.startsWith("cls-") || /study/.test(hay)) themes.push("study");
  if (game.name.startsWith("Mistakes:") || hay.includes("from your game review")) {
    themes.push("review-mistake");
  }

  return themes.length ? themes : ["tactics"];
}

export const PUZZLE_THEME_OPTIONS: ReadonlyArray<readonly [PuzzleTheme, string]> = [
  ["all", "All themes"],
  ["mate-in-1", "Mate in 1"],
  ["mate-in-2", "Mate in 2"],
  ["mate-in-3+", "Mate in 3+"],
  ["tactics", "Tactics"],
  ["attack", "Attacks"],
  ["endgame", "Endgames"],
  ["study", "Studies"],
  ["review-mistake", "My mistakes"],
];

export const PUZZLE_DIFFICULTY_OPTIONS: ReadonlyArray<
  readonly [PuzzleDifficulty, string]
> = [
  ["all", "Any level"],
  ["easy", "Easy (< 1100)"],
  ["medium", "Medium (1100–1549)"],
  ["hard", "Hard (1550+)"],
];
