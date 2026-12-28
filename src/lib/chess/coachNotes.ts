import type { AttackHeatmap, ChessColor, PieceSymbol } from "../../types";
import { PIECE_VALUES } from "../constants";
import Chess, {
  type BoardPiece,
  type ChessInstance,
  type VerboseMove,
} from "./chess.js";

const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

const FILES = "abcdefgh";

function pieceValue(piece: PieceSymbol): number {
  return piece === "k" ? 100 : PIECE_VALUES[piece];
}

function sqToRC(sq: string): [number, number] {
  return [8 - Number(sq[1]), sq.charCodeAt(0) - 97];
}

function rcToSq(r: number, f: number): string {
  return `${FILES[f]}${8 - r}`;
}

function findKing(
  board: Array<Array<BoardPiece | null>>,
  color: ChessColor,
): [number, number] | null {
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f];
      if (p && p.color === color && p.type === "k") return [r, f];
    }
  }
  return null;
}

const SLIDER_DIRS: Record<"b" | "r" | "q", ReadonlyArray<readonly [number, number]>> = {
  b: [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ],
  r: [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ],
  q: [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ],
};

function detectPinOrSkewer(
  board: Array<Array<BoardPiece | null>>,
  toSq: string,
  movedPiece: PieceSymbol,
  moverColor: ChessColor,
): string | null {
  if (movedPiece !== "b" && movedPiece !== "r" && movedPiece !== "q") {
    return null;
  }
  const [sr, sf] = sqToRC(toSq);
  const opp: ChessColor = moverColor === "w" ? "b" : "w";

  for (const [dr, df] of SLIDER_DIRS[movedPiece]) {
    let r = sr + dr;
    let c = sf + df;
    let first: { piece: BoardPiece; sq: string } | null = null;
    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const p = board[r][c];
      if (p) {
        if (!first) {
          if (p.color !== opp) break;
          first = { piece: p, sq: rcToSq(r, c) };
        } else {
          if (p.color !== opp) break;
          const v1 = pieceValue(first.piece.type);
          const v2 = pieceValue(p.type);
          if (p.type === "k" && v1 < 100) {
            return `Pins the ${PIECE_NAMES[first.piece.type]} on ${first.sq} to the king`;
          }
          if (v2 >= 5 && v1 < v2) {
            return `Pins the ${PIECE_NAMES[first.piece.type]} (${first.sq}) against the ${PIECE_NAMES[p.type]}`;
          }
          if (first.piece.type === "k" && v2 >= 3) {
            return `Skewers the king and ${PIECE_NAMES[p.type]} (${rcToSq(r, c)})`;
          }
          if (v1 >= 5 && v2 >= 3 && v1 > v2) {
            return `Skewers the ${PIECE_NAMES[first.piece.type]} (${first.sq}) and ${PIECE_NAMES[p.type]}`;
          }
          break;
        }
      }
      r += dr;
      c += df;
    }
  }
  return null;
}

function isPassedPawnPush(
  board: Array<Array<BoardPiece | null>>,
  toSq: string,
  color: ChessColor,
): boolean {
  const [r, f] = sqToRC(toSq);
  const dir = color === "w" ? -1 : 1;
  const opp: ChessColor = color === "w" ? "b" : "w";
  for (let rr = r + dir; rr >= 0 && rr < 8; rr += dir) {
    for (let ff = Math.max(0, f - 1); ff <= Math.min(7, f + 1); ff++) {
      const p = board[rr][ff];
      if (p && p.color === opp && p.type === "p") return false;
    }
  }
  return true;
}

function detectDiscoveredCheck(
  chessAfter: ChessInstance,
  moveVerbose: VerboseMove,
): boolean {
  if (!chessAfter.in_check()) return false;
  try {
    const parts = chessAfter.fen().split(" ");
    parts[1] = moveVerbose.color;
    parts[3] = "-";
    const probe = new Chess(parts.join(" "));
    const oppKing = findKing(
      chessAfter.board(),
      moveVerbose.color === "w" ? "b" : "w",
    );
    if (!oppKing) return false;
    const oppKingSq = rcToSq(oppKing[0], oppKing[1]);
    const directChecks = probe
      .moves({ square: moveVerbose.to, verbose: true })
      .some((m) => m.to === oppKingSq);
    return !directChecks;
  } catch {
    return false;
  }
}

/**
 * Generates a fast, human-friendly coaching note explaining a played move,
 * covering mate, castling, pins, skewers, forks, discovered checks, threats,
 * hanging pieces, passed pawns, and classic opening principles.
 */
export function explainMove(
  chessAfter: ChessInstance | null | undefined,
  moveVerbose: VerboseMove | null | undefined,
): string {
  if (!chessAfter || !moveVerbose) return "";
  const notes: string[] = [];
  const board = chessAfter.board();
  const movedColor = moveVerbose.color;
  const oppColor: ChessColor = movedColor === "w" ? "b" : "w";

  if (chessAfter.in_checkmate()) return "Delivers checkmate!";
  if (moveVerbose.flags?.includes("k")) {
    notes.push("Castles kingside for king safety");
  } else if (moveVerbose.flags?.includes("q")) {
    notes.push("Castles queenside and activates the rook");
  }

  if (moveVerbose.promotion) {
    notes.push(
      `Promotes to a ${PIECE_NAMES[moveVerbose.promotion] || "piece"}`,
    );
  }

  if (moveVerbose.captured) {
    notes.push(
      `Captures ${PIECE_NAMES[moveVerbose.captured] || "a piece"} on ${moveVerbose.to}`,
    );
  }

  if (chessAfter.in_check()) {
    if (detectDiscoveredCheck(chessAfter, moveVerbose)) {
      notes.push("Delivers a discovered check!");
    } else {
      notes.push("Gives check");
    }
  }

  // Detect pins / skewers created by sliders
  const pinOrSkewer = detectPinOrSkewer(
    board,
    moveVerbose.to,
    moveVerbose.piece,
    movedColor,
  );
  if (pinOrSkewer) notes.push(pinOrSkewer);

  // Detect forks, direct threats, and hanging pieces
  try {
    const parts = chessAfter.fen().split(" ");
    parts[1] = movedColor;
    parts[3] = "-";
    const moverProbe = new Chess(parts.join(" "));
    const attacks = moverProbe
      .moves({ square: moveVerbose.to, verbose: true })
      .filter((m) => m.captured && pieceValue(m.captured) >= 3);
    const uniqueTargets = [
      ...new Set(attacks.map((m) => `${PIECE_NAMES[m.captured!]} (${m.to})`)),
    ];
    if (uniqueTargets.length >= 2) {
      notes.push(`Forks ${uniqueTargets.slice(0, 2).join(" & ")}`);
    } else if (chessAfter.in_check() && uniqueTargets.length === 1) {
      notes.push(`Attacks the ${uniqueTargets[0]} with check`);
    } else if (!notes.length && uniqueTargets.length === 1) {
      notes.push(`Threatens the ${uniqueTargets[0]}`);
    }

    // Warn if the moved piece itself can be captured cleanly by a cheaper piece
    const oppCaptures = chessAfter
      .moves({ verbose: true })
      .filter((m) => m.captured && m.to === moveVerbose.to);
    const cheapCapture = oppCaptures.find(
      (m) => pieceValue(m.piece) < pieceValue(moveVerbose.piece),
    );
    if (cheapCapture && notes.length < 2) {
      notes.push(
        `Leaves the ${PIECE_NAMES[moveVerbose.piece]} vulnerable to ${PIECE_NAMES[cheapCapture.piece]} capture`,
      );
    }
  } catch {
    // ignore heuristic probe error
  }

  if (moveVerbose.piece === "r" && !notes.length) {
    const targetRank = movedColor === "w" ? "8" : "1";
    const oppKing = findKing(board, oppColor);
    if (
      moveVerbose.to[1] === targetRank &&
      oppKing &&
      oppKing[0] === (movedColor === "w" ? 0 : 7)
    ) {
      notes.push("Invades the back rank — watch for mating nets");
    }
  }

  if (
    moveVerbose.piece === "p" &&
    !notes.length &&
    isPassedPawnPush(board, moveVerbose.to, movedColor)
  ) {
    const rankNum = Number(moveVerbose.to[1]);
    if (
      (movedColor === "w" && rankNum >= 5) ||
      (movedColor === "b" && rankNum <= 4)
    ) {
      notes.push(`Advances a passed pawn to ${moveVerbose.to}`);
    }
  }

  if (!notes.length) {
    const isOpening = parseInt(chessAfter.fen().split(" ")[5] || "1", 10) <= 10;
    if (isOpening && (moveVerbose.piece === "n" || moveVerbose.piece === "b")) {
      notes.push(
        `Develops the ${PIECE_NAMES[moveVerbose.piece]} toward the center`,
      );
    } else if (moveVerbose.piece === "p" && /^[def][45]$/.test(moveVerbose.to)) {
      notes.push(`Contests the center with the ${moveVerbose.to} pawn`);
    } else if (moveVerbose.piece === "r" && /^[de][18]$/.test(moveVerbose.to)) {
      notes.push("Brings the rook to a central file");
    } else if (moveVerbose.piece === "p" && /^[fgh][45]$/.test(moveVerbose.to)) {
      notes.push("Gains kingside space — watch king safety");
    }
  }

  return notes.slice(0, 2).join(" · ");
}

/**
 * Computes attacked squares heatmap intensity for White vs Black (used in AnalyzeView).
 */
export function computeAttackHeatmap(
  chess: ChessInstance | null | undefined,
): AttackHeatmap {
  const heat: AttackHeatmap = {};
  if (!chess) return heat;

  const board = chess.board();
  const baseParts = chess.fen().split(" ");

  for (const color of ["w", "b"] as ChessColor[]) {
    const fen = [...baseParts];
    fen[1] = color;
    fen[3] = "-"; // ignore en passant for attack map
    let clone: ChessInstance;
    try {
      clone = new Chess(fen.join(" "));
    } catch {
      continue;
    }
    const moves = clone.moves({ verbose: true });
    for (const m of moves) {
      if (!heat[m.to]) heat[m.to] = { w: 0, b: 0 };
      heat[m.to][color]++;
    }
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const p = board[r][f];
        if (p && p.color === color && p.type === "k") {
          for (let dr = -1; dr <= 1; dr++) {
            for (let df = -1; df <= 1; df++) {
              if (!dr && !df) continue;
              const nr = r + dr;
              const nf = f + df;
              if (nr >= 0 && nr < 8 && nf >= 0 && nf < 8) {
                const sq = rcToSq(nr, nf);
                if (!heat[sq]) heat[sq] = { w: 0, b: 0 };
                heat[sq][color]++;
              }
            }
          }
        }
      }
    }
  }

  return heat;
}
