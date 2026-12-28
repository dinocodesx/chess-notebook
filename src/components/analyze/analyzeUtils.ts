import type { ChessInstance, VerboseMove } from "../../lib/chess/chess.js";
import type {
  EngineResult,
  GameItem,
  GamePhase,
  Mark,
  MarkColorIndex,
  MoveBadgeKind,
  MoveReview,
} from "../../types";
import { makeBoard, uid } from "../../lib/chess/chessUtils";
import { STARTING_FEN } from "../../lib/chess/fenUtils";
import {
  classifyMove,
  computeAccuracy,
  evalToWhiteWinPct,
  getGamePhase,
} from "../../lib/engine/evaluation";
import { parsePgnMainlineClocks } from "../../lib/pgn/clockUtils";
import { parsePgn } from "../../lib/pgn/pgnImport";

export interface ParsedReviewGame {
  game: GameItem;
  moves: string[];
  baseFen: string;
  fens: string[];
  verboseMoves: VerboseMove[];
  clocks: Array<number | null>;
  moveTimes: Array<number | null>;
  hasClocks: boolean;
}

export interface AltLineState {
  anchorPly: number;
  baseFen: string;
  moves: string[];
}

export interface ReviewSideSummary {
  winDrops: number[];
  byPhase: Record<GamePhase, number[]>;
  brilliant: number;
  incredible: number;
  great: number;
  inaccuracy: number;
  mistake: number;
  blunder: number;
  openingAcc: number | null;
  middlegameAcc: number | null;
  endgameAcc: number | null;
}

export interface TurningPoint extends MoveReview {
  swing: number;
}

export interface ReviewSummary {
  white: ReviewSideSummary;
  black: ReviewSideSummary;
  badPlies: number[];
  turningPoints: TurningPoint[];
  hasAny: boolean;
  whiteAcc: number | null;
  blackAcc: number | null;
}

export function uciToArrow(
  uci: string | null | undefined,
  colorIdx: MarkColorIndex,
): Mark | null {
  if (!uci || uci.length < 4) return null;
  const a = uci.slice(0, 2);
  const b = uci.slice(2, 4);
  if (!/^[a-h][1-8]$/.test(a) || !/^[a-h][1-8]$/.test(b) || a === b) return null;
  return [a, b, colorIdx];
}

export interface UserFlipOptions {
  lichessUsername?: string;
  chessComUsername?: string;
  source?: string;
}

export function shouldFlipForUser(
  game: Partial<GameItem> | null | undefined,
  {
    lichessUsername = "",
    chessComUsername = "",
    source = "",
  }: UserFlipOptions = {},
): boolean | null {
  if (!game) return null;
  const white = String(game.white || "").trim().toLowerCase();
  const black = String(game.black || "").trim().toLowerCase();
  if (!white && !black) return null;

  const candidates =
    source === "chess.com"
      ? [chessComUsername]
      : source === "lichess"
        ? [lichessUsername]
        : [chessComUsername, lichessUsername];

  for (const raw of candidates) {
    const target = String(raw || "").trim().toLowerCase();
    if (!target) continue;
    if (black === target && white !== target) return true;
    if (white === target) return false;
  }
  return null;
}

export function moveLabelAt(
  baseFen: string,
  moves: readonly string[],
  ply: number,
): string {
  if (ply <= 0 || !moves[ply - 1]) return "Starting position";
  const b: ChessInstance = makeBoard(baseFen === STARTING_FEN ? "" : baseFen);
  for (let i = 0; i < ply - 1; i++) b.move(moves[i]);
  const num = b.fen().split(" ")[5];
  const isBlack = b.turn() === "b";
  return `${num}${isBlack ? "..." : "."} ${moves[ply - 1]}`;
}

export function parseGameForReview(text: string): {
  data: ParsedReviewGame | null;
  error: string;
} {
  if (!text.trim()) return { data: null, error: "" };
  const res = parsePgn(text, {
    includeVariations: true,
    includeComments: true,
    includeMarks: false,
  });
  if (!res.games.length) {
    return {
      data: null,
      error: res.errors[0] || "Could not parse any valid game from that PGN.",
    };
  }
  const g = res.games[0];
  const baseFen = g.fen || STARTING_FEN;
  const moves = g.moves ? g.moves.split(" ").filter(Boolean) : [];
  const board = makeBoard(g.fen || "");
  const fens = [board.fen()];
  const verboseMoves: VerboseMove[] = [];
  for (const san of moves) {
    const mv = board.move(san);
    if (!mv) break;
    verboseMoves.push(mv);
    fens.push(board.fen());
  }
  const clockInfo = parsePgnMainlineClocks(text);
  return {
    data: {
      game: g,
      moves: verboseMoves.map((m) => m.san),
      baseFen,
      fens,
      verboseMoves,
      clocks: clockInfo.clocks,
      moveTimes: clockInfo.moveTimes,
      hasClocks: clockInfo.hasClocks,
    },
    error: "",
  };
}

export function countTimeTroubleBlunders(
  moveReviews: ReadonlyArray<MoveReview | null>,
  clocks: ReadonlyArray<number | null>,
  thresholdSec = 60,
): number {
  let count = 0;
  for (const r of moveReviews) {
    if (!r || r.kind !== "blunder") continue;
    const clk = clocks[r.ply - 1];
    if (typeof clk === "number" && Number.isFinite(clk) && clk < thresholdSec) {
      count++;
    }
  }
  return count;
}

export function buildMoveReviews(
  parsedGame: ParsedReviewGame | null,
  pgnEvals: ReadonlyArray<EngineResult | null>,
): Array<MoveReview | null> {
  if (!parsedGame) return [];
  return parsedGame.verboseMoves.map((mv, i) => {
    const prev = pgnEvals[i];
    const next = pgnEvals[i + 1];
    if (!prev?.score || !next?.score) return null;
    const bestLine = prev.lines?.[0];
    const secondLine = prev.lines?.[1];
    const playedUci = `${mv.from}${mv.to}${mv.promotion || ""}`;

    let secondBestGapWin = 0;
    if (bestLine && secondLine) {
      const sign = mv.color === "w" ? 1 : -1;
      secondBestGapWin = Math.max(
        0,
        sign * (evalToWhiteWinPct(bestLine) - evalToWhiteWinPct(secondLine)),
      );
    }

    const fenBefore = parsedGame.fens[i];
    const fenAfter = parsedGame.fens[i + 1];
    const phase = getGamePhase(fenBefore, i + 1);

    return {
      ply: i + 1,
      san: mv.san,
      color: mv.color,
      playedUci,
      prevEval: prev.score,
      nextEval: next.score,
      bestSan: bestLine?.bestMoveSan || null,
      bestUci: bestLine?.bestMoveUci || null,
      bestPvSan: bestLine?.pvSan || [],
      fenBefore,
      fenAfter,
      phase,
      ...classifyMove(
        prev.score,
        next.score,
        mv.color,
        playedUci,
        bestLine?.bestMoveUci,
        {
          ply: i + 1,
          movedPiece: mv.piece,
          movedTo: mv.to,
          fenBefore,
          fenAfter,
          secondBestGapWin,
        },
      ),
    };
  });
}

type CountedBadgeKind = Exclude<MoveBadgeKind, "best" | "good">;

const COUNTED_KINDS: ReadonlySet<MoveBadgeKind> = new Set<CountedBadgeKind>([
  "brilliant",
  "incredible",
  "great",
  "inaccuracy",
  "mistake",
  "blunder",
]);

function isCountedKind(kind: MoveBadgeKind): kind is CountedBadgeKind {
  return COUNTED_KINDS.has(kind);
}

export function summarizeReviews(
  moveReviews: ReadonlyArray<MoveReview | null>,
): ReviewSummary {
  const makeSide = () => ({
    winDrops: [] as number[],
    byPhase: {
      opening: [] as number[],
      middlegame: [] as number[],
      endgame: [] as number[],
    },
    brilliant: 0,
    incredible: 0,
    great: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  });
  const white = makeSide();
  const black = makeSide();
  const badPlies: number[] = [];
  const swingCandidates: TurningPoint[] = [];
  let hasAny = false;

  for (const r of moveReviews) {
    if (!r) continue;
    hasAny = true;
    const bucket = r.color === "w" ? white : black;
    bucket.winDrops.push(r.winDrop);
    bucket.byPhase[r.phase].push(r.winDrop);
    if (isCountedKind(r.kind)) bucket[r.kind]++;
    if (
      r.kind === "inaccuracy" ||
      r.kind === "mistake" ||
      r.kind === "blunder"
    ) {
      badPlies.push(r.ply);
    }
    const swing = Math.max(r.winDrop || 0, r.winGain || 0);
    if (swing >= 10) swingCandidates.push({ ...r, swing });
  }

  const withAcc = (s: ReturnType<typeof makeSide>): ReviewSideSummary => ({
    ...s,
    openingAcc: computeAccuracy(s.byPhase.opening),
    middlegameAcc: computeAccuracy(s.byPhase.middlegame),
    endgameAcc: computeAccuracy(s.byPhase.endgame),
  });

  const turningPoints = swingCandidates
    .sort((a, b) => b.swing - a.swing)
    .slice(0, 3)
    .sort((a, b) => a.ply - b.ply);

  return {
    white: withAcc(white),
    black: withAcc(black),
    badPlies,
    turningPoints,
    hasAny,
    whiteAcc: computeAccuracy(white.winDrops),
    blackAcc: computeAccuracy(black.winDrops),
  };
}

export interface BuildAnalysisArrowsInput {
  tab: "pgn" | "fen";
  fenResult: EngineResult | null;
  activeFen: string;
  altLine: AltLineState | null;
  altResult: EngineResult | null;
  altFen: string | null;
  pgnDeepResult: EngineResult | null;
  parsedGame: ParsedReviewGame | null;
  pgnPly: number;
  currentReview: MoveReview | null;
  pgnEvals: ReadonlyArray<EngineResult | null>;
}

export function buildAnalysisArrows({
  tab,
  fenResult,
  activeFen,
  altLine,
  altResult,
  altFen,
  pgnDeepResult,
  parsedGame,
  pgnPly,
  currentReview,
  pgnEvals,
}: BuildAnalysisArrowsInput): Mark[] {
  const arrows: Mark[] = [];
  const pushTopTwo = (res: EngineResult | null, targetFen: string | null) => {
    if (targetFen && res?.fen === targetFen && res.lines?.length) {
      const l1 = uciToArrow(res.lines[0]?.bestMoveUci, 2);
      const l2 = uciToArrow(res.lines[1]?.bestMoveUci, 0);
      if (l1) arrows.push(l1);
      if (l2) arrows.push(l2);
    }
  };

  if (tab === "fen") {
    pushTopTwo(fenResult, activeFen);
    return arrows;
  }
  if (altLine) {
    pushTopTwo(altResult, altFen);
    return arrows;
  }
  if (
    pgnDeepResult?.fen === parsedGame?.fens[pgnPly] &&
    pgnDeepResult?.lines?.[0]?.bestMoveUci
  ) {
    const deep = uciToArrow(pgnDeepResult.lines[0].bestMoveUci, 2);
    if (deep) arrows.push(deep);
    return arrows;
  }
  if (
    currentReview &&
    (currentReview.kind === "blunder" ||
      currentReview.kind === "mistake" ||
      currentReview.kind === "inaccuracy")
  ) {
    const played = uciToArrow(
      currentReview.playedUci,
      currentReview.kind === "inaccuracy" ? 0 : 1,
    );
    const best = uciToArrow(currentReview.bestUci, 2);
    if (played) arrows.push(played);
    if (best) arrows.push(best);
  } else if (pgnEvals[pgnPly]?.lines?.[0]?.bestMoveUci) {
    const nextBest = uciToArrow(pgnEvals[pgnPly]?.lines?.[0]?.bestMoveUci, 2);
    if (nextBest) arrows.push(nextBest);
  }
  return arrows;
}

export function buildPuzzleFromReview(
  rv: MoveReview,
  gameLabel = "Reviewed Game",
): GameItem {
  const moveNum = Math.ceil(rv.ply / 2);
  return {
    id: uid(),
    name: `Mistakes: ${gameLabel}`,
    vari: `Move ${moveNum}${rv.color === "b" ? "..." : "."} ${rv.bestSan} (was ${rv.san})`,
    kind: "Puzzle",
    side: rv.color,
    fen: rv.fenBefore,
    moves: rv.bestPvSan.slice(0, 6).join(" "),
    notes: `From your game review.\nPlayed: ${rv.san} (${rv.kind})\nBest: ${rv.bestSan}`,
    white: "",
    black: "",
    whiteFlag: "",
    blackFlag: "",
    place: "",
    year: String(new Date().getFullYear()),
    branches: [],
    marks: {},
    comments: {},
  };
}
