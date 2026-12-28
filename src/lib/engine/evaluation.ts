import type {
  ChessColor,
  EngineResult,
  EvalScore,
  GamePhase,
  MoveBadgeKind,
  MoveClassification,
  PieceSymbol,
} from "../../types";
import { PIECE_VALUES } from "../constants";
import Chess, { type ChessInstance } from "../chess/chess.js";

export interface MoveBadge {
  symbol: string;
  label: string;
  color: string;
  nag: string;
}

export const MOVE_BADGES: Record<MoveBadgeKind, MoveBadge> = {
  brilliant: { symbol: "!!", label: "Brilliant", color: "#1baca6", nag: "$3" },
  incredible: { symbol: "✦", label: "Incredible", color: "#2c98f0", nag: "$1" },
  great: { symbol: "!", label: "Great", color: "#5c8bb0", nag: "$1" },
  best: { symbol: "★", label: "Best", color: "#81b64c", nag: "" },
  good: { symbol: "", label: "Good", color: "#81b64c", nag: "" },
  inaccuracy: { symbol: "?!", label: "Inaccuracy", color: "#e5a93c", nag: "$6" },
  mistake: { symbol: "?", label: "Mistake", color: "#e07b39", nag: "$2" },
  blunder: { symbol: "??", label: "Blunder", color: "#e0524d", nag: "$4" },
};

function materialValue(piece: PieceSymbol): number {
  return piece === "k" ? 0 : PIECE_VALUES[piece];
}

function countSideMaterial(chess: ChessInstance, color: ChessColor): number {
  let total = 0;
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell && cell.color === color && cell.type !== "k") {
        total += PIECE_VALUES[cell.type];
      }
    }
  }
  return total;
}

/**
 * Classifies game phase using material remaining + ply count.
 */
export function getGamePhase(fen: string, ply: number): GamePhase {
  if (ply <= 18) return "opening";
  try {
    const c = new Chess(fen);
    const totalMat = countSideMaterial(c, "w") + countSideMaterial(c, "b");
    if (totalMat <= 26 || ply > 60) return "endgame";
  } catch {
    if (ply > 60) return "endgame";
  }
  return "middlegame";
}

/**
 * Detects whether a move offered a real non-pawn piece sacrifice.
 */
function detectsPieceSacrifice(
  fenBefore: string,
  fenAfter: string,
  movedColor: ChessColor,
  movedPiece: PieceSymbol | undefined,
  movedTo: string | undefined,
): boolean {
  if (
    !fenBefore ||
    !fenAfter ||
    !movedPiece ||
    movedPiece === "p" ||
    movedPiece === "k"
  ) {
    return false;
  }
  try {
    const before = new Chess(fenBefore);
    const after = new Chess(fenAfter);
    const moverMatBefore = countSideMaterial(before, movedColor);
    const moverMatAfter = countSideMaterial(after, movedColor);
    const oppColor: ChessColor = movedColor === "w" ? "b" : "w";
    const oppMatBefore = countSideMaterial(before, oppColor);
    const oppMatAfter = countSideMaterial(after, oppColor);

    const netDelta =
      moverMatAfter - oppMatAfter - (moverMatBefore - oppMatBefore);
    if (netDelta > 0) return false;

    const oppMoves = after.moves({ verbose: true });
    const hangingHigh = oppMoves.some(
      (m) =>
        m.captured &&
        materialValue(m.captured) >= 3 &&
        materialValue(m.piece) < materialValue(m.captured),
    );
    const gaveUpMaterial = oppMoves.some(
      (m) =>
        m.captured &&
        m.captured === movedPiece &&
        (!movedTo || m.to === movedTo) &&
        materialValue(m.captured) >= 3,
    );
    return hangingHigh || (gaveUpMaterial && netDelta <= 0);
  } catch {
    return false;
  }
}

/**
 * Converts a normalized (White-perspective) engine score into a compact string.
 */
export function formatEval(score: EvalScore | null | undefined): string {
  if (!score) return "—";
  if (score.mate !== null && score.mate !== undefined) {
    if (score.mate === 0) return "#";
    if (score.terminal) return score.mate > 0 ? "1-0" : "0-1";
    return `${score.mate > 0 ? "" : "-"}M${Math.abs(score.mate)}`;
  }
  if (score.cp === null || score.cp === undefined) return "—";
  const pawns = score.cp / 100;
  if (Math.abs(pawns) < 0.005) return "0.00";
  return `${pawns > 0 ? "+" : ""}${pawns.toFixed(2)}`;
}

/**
 * Converts a White-perspective score to White's expected winning chance (0..100).
 */
export function evalToWhiteWinPct(score: EvalScore | null | undefined): number {
  if (!score) return 50;
  if (score.mate !== null && score.mate !== undefined) {
    return score.mate > 0 ? 100 : score.mate < 0 ? 0 : 50;
  }
  const cp = Math.max(-1000, Math.min(1000, score.cp || 0));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

/**
 * Converts a White-perspective score to a 0..100 bar fill percentage for White.
 */
export function evalToBarPct(score: EvalScore | null | undefined): number {
  return Math.max(4, Math.min(96, evalToWhiteWinPct(score)));
}

/**
 * Converts a sequence of UCI moves into SAN strings starting from `fen`.
 */
export function uciToSanLine(
  fen: string,
  uciMoves: readonly string[],
): string[] {
  const chess = new Chess(fen);
  const sanMoves: string[] = [];
  for (const uci of uciMoves) {
    if (!uci || uci.length < 4) break;
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4].toLowerCase() : undefined;
    const mv = chess.move({ from, to, promotion });
    if (!mv) break;
    sanMoves.push(mv.san);
  }
  return sanMoves;
}

/**
 * Formats a SAN PV line with move numbers starting from `fen`.
 */
export function formatPvLine(
  fen: string,
  sanMoves: readonly string[],
  maxPlies = 8,
): string {
  const parts = String(fen || "").split(" ");
  let moveNum = Math.max(1, parseInt(parts[5] || "1", 10) || 1);
  let turn: ChessColor = parts[1] === "b" ? "b" : "w";
  const out: string[] = [];
  const slice = sanMoves.slice(0, maxPlies);
  for (let i = 0; i < slice.length; i++) {
    if (turn === "w") {
      out.push(`${moveNum}. ${slice[i]}`);
      turn = "b";
    } else {
      out.push(i === 0 ? `${moveNum}... ${slice[i]}` : slice[i]);
      turn = "w";
      moveNum++;
    }
  }
  return out.join(" ");
}

export interface ClassifyMoveContext {
  ply?: number;
  movedPiece?: PieceSymbol;
  movedTo?: string;
  fenBefore?: string;
  fenAfter?: string;
  secondBestGapWin?: number;
}

/**
 * Classifies a played move using White-perspective before/after evaluations.
 * Supports Brilliant (!!), Incredible (✦), Great (!), Best, Good, ?!, ?, ??.
 */
export function classifyMove(
  prevEval: EvalScore | null | undefined,
  nextEval: EvalScore | null | undefined,
  movedColor: ChessColor,
  playedUci: string | null | undefined,
  bestUci: string | null | undefined,
  ctx: ClassifyMoveContext = {},
): MoveClassification {
  if (!prevEval || !nextEval) {
    return { kind: "good", cpLoss: 0, winDrop: 0, winGain: 0 };
  }

  const prevWin = evalToWhiteWinPct(prevEval);
  const nextWin = evalToWhiteWinPct(nextEval);
  const sign = movedColor === "w" ? 1 : -1;
  const winDrop = Math.max(0, sign * (prevWin - nextWin));
  const winGain = Math.max(0, sign * (nextWin - prevWin));
  const moverWinAfter = movedColor === "w" ? nextWin : 100 - nextWin;
  const moverWinBefore = movedColor === "w" ? prevWin : 100 - prevWin;
  const isTopMove = Boolean(playedUci && bestUci && playedUci === bestUci);

  const toClampedCp = (s: EvalScore) => {
    if (s.mate !== null && s.mate !== undefined) {
      return s.mate > 0 ? 1000 : s.mate < 0 ? -1000 : 0;
    }
    return Math.max(-1000, Math.min(1000, s.cp || 0));
  };
  const cpLoss = isTopMove
    ? 0
    : Math.max(0, sign * (toClampedCp(prevEval) - toClampedCp(nextEval)));

  const prevMateForMover =
    prevEval.mate !== null &&
    prevEval.mate !== undefined &&
    Math.sign(prevEval.mate) === sign;
  const nextMateForMover =
    nextEval.mate !== null &&
    nextEval.mate !== undefined &&
    Math.sign(nextEval.mate) === sign;
  const nextMateAgainstMover =
    nextEval.mate !== null &&
    nextEval.mate !== undefined &&
    Math.sign(nextEval.mate) === -sign;

  if (!isTopMove) {
    if (nextMateAgainstMover && !prevMateForMover && winDrop >= 15) {
      return { kind: "blunder", cpLoss: Math.round(cpLoss), winDrop, winGain };
    }
    if (winDrop >= 22) {
      return { kind: "blunder", cpLoss: Math.round(cpLoss), winDrop, winGain };
    }
    if (winDrop >= 12) {
      return { kind: "mistake", cpLoss: Math.round(cpLoss), winDrop, winGain };
    }
    if (winDrop >= 5) {
      return {
        kind: "inaccuracy",
        cpLoss: Math.round(cpLoss),
        winDrop,
        winGain,
      };
    }
  }

  const isNearBest = isTopMove || winDrop < 2;
  const ply = ctx.ply ?? 99;
  const secondBestGapWin = ctx.secondBestGapWin ?? 0;

  if (isNearBest && ply > 6) {
    const isSac =
      ctx.fenBefore &&
      ctx.fenAfter &&
      detectsPieceSacrifice(
        ctx.fenBefore,
        ctx.fenAfter,
        movedColor,
        ctx.movedPiece,
        ctx.movedTo,
      );

    if (isSac && moverWinAfter >= 45) {
      return {
        kind: "brilliant",
        cpLoss: Math.round(cpLoss),
        winDrop,
        winGain,
      };
    }

    if (
      (nextMateForMover && !prevMateForMover) ||
      (winGain >= 18 && moverWinAfter >= 50) ||
      (secondBestGapWin >= 20 && moverWinAfter >= 45)
    ) {
      return {
        kind: "incredible",
        cpLoss: Math.round(cpLoss),
        winDrop,
        winGain,
      };
    }

    if (
      (secondBestGapWin >= 10 && moverWinAfter >= 45) ||
      (moverWinBefore < 40 && moverWinAfter >= 52) ||
      (winGain >= 9 && moverWinAfter >= 55)
    ) {
      return { kind: "great", cpLoss: Math.round(cpLoss), winDrop, winGain };
    }
  }

  return {
    kind: isTopMove ? "best" : "good",
    cpLoss: Math.round(cpLoss),
    winDrop,
    winGain,
  };
}

/**
 * Estimates per-side accuracy (0..100) from average win% loss per move.
 */
export function computeAccuracy(winDrops: readonly number[]): number | null {
  if (!winDrops.length) return null;
  const avg = winDrops.reduce((a, b) => a + b, 0) / winDrops.length;
  const raw = 103.1668 * Math.exp(-0.04354 * avg) - 3.1669;
  return Math.round(Math.max(0, Math.min(100, raw)) * 10) / 10;
}

/**
 * Evaluates a terminal position without invoking Stockfish.
 */
export function getTerminalEval(fen: string): EngineResult | null {
  const chess = new Chess(fen);
  if (chess.in_checkmate()) {
    const whiteWins = chess.turn() === "b";
    return {
      fen,
      depth: 0,
      terminal: true,
      lines: [
        {
          rank: 1,
          cp: null,
          mate: 0,
          whiteWins,
          scoreLabel: whiteWins ? "1-0" : "0-1",
          pvUci: [],
          pvSan: [],
          bestMoveUci: null,
          bestMoveSan: null,
        },
      ],
      score: { cp: null, mate: whiteWins ? 100 : -100, terminal: true },
      isCheckmate: true,
      isDraw: false,
    };
  }
  if (chess.in_draw() || chess.in_stalemate()) {
    return {
      fen,
      depth: 0,
      terminal: true,
      lines: [
        {
          rank: 1,
          cp: 0,
          mate: null,
          scoreLabel: "0.00",
          pvUci: [],
          pvSan: [],
          bestMoveUci: null,
          bestMoveSan: null,
        },
      ],
      score: { cp: 0, mate: null },
      isCheckmate: false,
      isDraw: true,
    };
  }
  return null;
}
