import type { ChessColor, FenState, PieceSymbol } from "../../types";
import Chess from "./chess.js";

export const STARTING_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export const EMPTY_FEN = "8/8/8/8/8/8/8/8 w - - 0 1";

export const KINGS_ONLY_FEN = "4k3/8/8/8/8/8/8/4K3 w - - 0 1";

export const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;

type CastlingKey = keyof FenState["castling"];
const CASTLING_KEYS: readonly CastlingKey[] = ["K", "Q", "k", "q"];

export function createEmptyBoard(): FenState["board"] {
  return Array.from({ length: 8 }, () => Array(8).fill(null));
}

export function fenToState(fen?: string): FenState {
  const raw = String(fen || "").trim() || STARTING_FEN;
  const parts = raw.split(/\s+/);
  const placement = parts[0] || "8/8/8/8/8/8/8/8";
  const rows = placement.split("/");
  const board = createEmptyBoard();

  for (let r = 0; r < 8; r++) {
    const rowStr = rows[r] || "";
    let f = 0;
    for (const ch of rowStr) {
      if (f >= 8) break;
      if (/[1-8]/.test(ch)) {
        f += Number(ch);
      } else if (/[pnbrqkPNBRQK]/.test(ch)) {
        board[r][f] = {
          type: ch.toLowerCase() as PieceSymbol,
          color: ch === ch.toUpperCase() ? "w" : "b",
        };
        f += 1;
      }
    }
  }

  const turn: ChessColor = parts[1] === "b" ? "b" : "w";
  const castlingStr = parts[2] || "-";
  const castling: FenState["castling"] = {
    K: castlingStr.includes("K"),
    Q: castlingStr.includes("Q"),
    k: castlingStr.includes("k"),
    q: castlingStr.includes("q"),
  };
  const epRaw = parts[3] || "-";
  const ep = /^[a-h][36]$/.test(epRaw) ? epRaw : "-";
  const halfmove = /^\d+$/.test(parts[4] || "") ? Number(parts[4]) : 0;
  const fullmove =
    /^\d+$/.test(parts[5] || "") && Number(parts[5]) >= 1
      ? Number(parts[5])
      : 1;

  return { board, turn, castling, ep, halfmove, fullmove };
}

export function stateToFen({
  board,
  turn,
  castling,
  ep,
  halfmove,
  fullmove,
}: FenState): string {
  const rows = board.map((row) => {
    let out = "";
    let empty = 0;
    for (let f = 0; f < 8; f++) {
      const piece = row[f];
      if (!piece) {
        empty += 1;
      } else {
        if (empty > 0) {
          out += String(empty);
          empty = 0;
        }
        out +=
          piece.color === "w"
            ? piece.type.toUpperCase()
            : piece.type.toLowerCase();
      }
    }
    if (empty > 0) out += String(empty);
    return out;
  });

  const cStr = CASTLING_KEYS.filter((k) => castling[k]).join("") || "-";
  const epStr = ep && /^[a-h][36]$/.test(ep) ? ep : "-";
  const hm = Math.max(0, Math.floor(Number(halfmove) || 0));
  const fm = Math.max(1, Math.floor(Number(fullmove) || 1));

  return `${rows.join("/")} ${turn === "b" ? "b" : "w"} ${cStr} ${epStr} ${hm} ${fm}`;
}

export function getAvailableCastling(
  board: FenState["board"],
): FenState["castling"] {
  const isPiece = (
    r: number,
    f: number,
    color: ChessColor,
    type: PieceSymbol,
  ) => {
    const p = board[r][f];
    return !!p && p.color === color && p.type === type;
  };
  return {
    K: isPiece(7, 4, "w", "k") && isPiece(7, 7, "w", "r"),
    Q: isPiece(7, 4, "w", "k") && isPiece(7, 0, "w", "r"),
    k: isPiece(0, 4, "b", "k") && isPiece(0, 7, "b", "r"),
    q: isPiece(0, 4, "b", "k") && isPiece(0, 0, "b", "r"),
  };
}

export function getValidEnPassantSquares(
  board: FenState["board"],
  turn: ChessColor,
): string[] {
  const list: string[] = [];
  if (turn === "w") {
    // Black just pushed pawn from rank 7 to rank 5; ep target is rank 6
    for (let f = 0; f < 8; f++) {
      const p5 = board[3][f];
      const p6 = board[2][f];
      const p7 = board[1][f];
      if (p5 && p5.color === "b" && p5.type === "p" && !p6 && !p7) {
        list.push(`${FILES[f]}6`);
      }
    }
  } else {
    // White just pushed pawn from rank 2 to rank 4; ep target is rank 3
    for (let f = 0; f < 8; f++) {
      const p4 = board[4][f];
      const p3 = board[5][f];
      const p2 = board[6][f];
      if (p4 && p4.color === "w" && p4.type === "p" && !p3 && !p2) {
        list.push(`${FILES[f]}3`);
      }
    }
  }
  return list;
}

export function validatePositionFen(
  fen: string,
  board: FenState["board"],
): { valid: boolean; error: string } {
  const check = new Chess().validate_fen(fen);
  if (!check.valid) {
    return { valid: false, error: check.error };
  }

  let wKings = 0;
  let bKings = 0;
  let pawnOnBackRank = false;

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f];
      if (!p) continue;
      if (p.type === "k") {
        if (p.color === "w") wKings += 1;
        else bKings += 1;
      }
      if (p.type === "p" && (r === 0 || r === 7)) {
        pawnOnBackRank = true;
      }
    }
  }

  if (wKings !== 1) {
    return {
      valid: false,
      error: `White must have exactly 1 king (found ${wKings}).`,
    };
  }
  if (bKings !== 1) {
    return {
      valid: false,
      error: `Black must have exactly 1 king (found ${bKings}).`,
    };
  }
  if (pawnOnBackRank) {
    return {
      valid: false,
      error: "Pawns cannot be placed on rank 1 or rank 8.",
    };
  }

  return { valid: true, error: "" };
}

export function normalizeStartFen(fen?: string): string {
  const trimmed = String(fen || "").trim();
  if (!trimmed || trimmed === STARTING_FEN) return "";
  return trimmed;
}
