import type {
  ChessColor,
  GameInfo,
  Mark,
  MarkColorIndex,
  MarksMap,
  MoveRow,
} from "../../types";
import { INFO_KEYS, PIECE_VALUES, type NonKingPiece } from "../constants";
import Chess, { type ChessInstance } from "./chess.js";

export const uid = (): string =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export const makeBoard = (fen?: string): ChessInstance =>
  fen ? new Chess(fen) : new Chess();

export const isValidFen = (fen: string): boolean =>
  !fen || new Chess().validate_fen(fen).valid;

export function normalizeFenKey(fen: string): string {
  return String(fen || "").trim().split(/\s+/).slice(0, 4).join(" ");
}

export function getChessPositionKey(chess: ChessInstance): string {
  return normalizeFenKey(chess.fen());
}

export function getBoardAt(
  fen: string,
  line: readonly string[],
  ply: number,
): ChessInstance {
  const c = makeBoard(fen);
  for (let i = 0; i < ply && i < line.length; i++) {
    c.move(line[i]);
  }
  return c;
}

export function getPositionKey(
  fen: string,
  line: readonly string[],
  ply: number,
): string {
  return getChessPositionKey(getBoardAt(fen, line, ply));
}

export type ParseMovesResult =
  | { moves: string[]; error?: undefined }
  | { error: string; moves?: undefined };

export function parseMoves(text: string, fen?: string): ParseMovesResult {
  const c = makeBoard(fen);
  const tokens = String(text || "")
    .replace(/\{[^}]*\}|\[[^\]]*\]/g, " ")
    .replace(/\d+\.+/g, " ")
    .replace(/0-0-0/g, "O-O-O")
    .replace(/0-0/g, "O-O")
    .split(/\s+/)
    .filter((x) => x && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x));
  for (const token of tokens) {
    if (!c.move(token.replace(/[!?]+$/, ""), { sloppy: true })) {
      return { error: token };
    }
  }
  return { moves: c.history() };
}

export function cleanMarks(marks: unknown): MarksMap {
  const out: MarksMap = {};
  if (!marks || typeof marks !== "object") return out;
  for (const [k, v] of Object.entries(marks as Record<string, unknown>)) {
    if (Array.isArray(v)) {
      out[k] = v.filter(
        (x): x is Mark =>
          Array.isArray(x) &&
          typeof x[0] === "string" &&
          typeof x[1] === "string" &&
          /^[a-h][1-8]$/.test(x[0]) &&
          /^[a-h][1-8]$/.test(x[1]) &&
          (x[2] === 0 || x[2] === 1 || x[2] === 2),
      ).map(([from, to, color]) => [from, to, color as MarkColorIndex]);
    }
  }
  return out;
}

export function extractInfo(getter: (key: keyof GameInfo) => string): GameInfo {
  const info: GameInfo = {
    white: "",
    black: "",
    whiteFlag: "",
    blackFlag: "",
    place: "",
    year: "",
  };
  for (const k of INFO_KEYS) {
    info[k] = getter(k);
  }
  return info;
}

export interface CapturedSummary {
  got: Record<ChessColor, NonKingPiece[]>;
  lead: number;
}

export function computeCaptured(chess: ChessInstance): CapturedSummary {
  const got: Record<ChessColor, NonKingPiece[]> = { w: [], b: [] };
  chess.history({ verbose: true }).forEach((m) => {
    if (m.captured && m.captured !== "k") {
      got[m.color].push(m.captured);
    }
  });
  const sum = (side: ChessColor) =>
    got[side].reduce((n, t) => n + PIECE_VALUES[t], 0);
  return { got, lead: sum("w") - sum("b") };
}

export const isUnderLine = (
  candidate: readonly string[],
  line: readonly string[],
  n: number,
): boolean =>
  candidate.length >= n &&
  candidate.slice(0, n).join() === line.slice(0, n).join();

export function getBranchChoices(
  tree: ReadonlyArray<readonly string[]>,
  line: readonly string[],
  n: number,
): string[] {
  return [
    ...new Set(
      tree
        .filter((l) => l.length > n && isUnderLine(l, line, n))
        .map((l) => l[n]),
    ),
  ];
}

const SAN_TOKEN_RE =
  /^(?:[kqrbn][a-h]?[1-8]?x?[a-h][1-8]|[a-h](?:x[a-h])?[1-8])(?:=[qrbn])?$|^o-o(?:-o)?$/;

const SAN_PREFIX_RE =
  /^(?:[kqrbn][a-h]?[1-8]?x?[a-h]?[1-8]?|[a-h](?:x[a-h]?[1-8]?)?)(?:=[qrbn]?)?$|^o(?:-o(?:-o)?)?$/;

export function normalizeMoveTokens(text: string): string[] {
  return String(text || "")
    .replace(/\{[^}]*\}|\[[^\]]*\]/g, " ")
    .replace(/\d+\.+/g, " ")
    .replace(/0-0-0/g, "O-O-O")
    .replace(/0-0/g, "O-O")
    .split(/\s+/)
    .filter((x) => x && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x))
    .map((x) => x.replace(/[!?+#]+$/g, "").toLowerCase())
    .filter(Boolean);
}

export interface ParsedMoveQuery {
  tokens: string[];
  allowLastPrefix: boolean;
}

export function parseMoveSearchQuery(raw: string): ParsedMoveQuery | null {
  const text = String(raw || "").trim();
  if (!text) return null;
  const hasMoveNumber = /\d+\./.test(text);
  const tokens = normalizeMoveTokens(text);
  if (!tokens.length) return null;
  for (let i = 0; i < tokens.length - 1; i++) {
    if (!SAN_TOKEN_RE.test(tokens[i])) return null;
  }
  const last = tokens[tokens.length - 1];
  const lastIsFull = SAN_TOKEN_RE.test(last);
  const canPrefix =
    !lastIsFull &&
    (hasMoveNumber || tokens.length >= 2) &&
    SAN_PREFIX_RE.test(last);
  if (!lastIsFull && !canPrefix) return null;
  return { tokens, allowLastPrefix: canPrefix };
}

export function matchesMoveQuery(
  parsed: ParsedMoveQuery | null,
  lineTokens: readonly string[] | undefined,
): boolean {
  if (!parsed || !lineTokens?.length) return false;
  const { tokens, allowLastPrefix } = parsed;
  const need = tokens.length;
  if (need > lineTokens.length) return false;
  const lastIdx = need - 1;
  const lastTok = tokens[lastIdx];
  for (let i = 0; i <= lineTokens.length - need; i++) {
    let ok = true;
    for (let j = 0; j < lastIdx; j++) {
      if (lineTokens[i + j] !== tokens[j]) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const candidate = lineTokens[i + lastIdx];
    if (
      allowLastPrefix ? candidate.startsWith(lastTok) : candidate === lastTok
    ) {
      return true;
    }
  }
  return false;
}

export function buildMoveRows(moves: readonly string[], fen?: string): MoveRow[] {
  const b0 = makeBoard(fen);
  const off = b0.turn() === "b" ? 1 : 0;
  const startNum = +b0.fen().split(" ")[5];
  const rows: MoveRow[] = [];
  for (let i = 0; i < moves.length; i++) {
    const k = i + off;
    if (!(k % 2) || !i) {
      rows.push({
        type: "num",
        key: `num-${i}`,
        label: `${startNum + (k >> 1)}.`,
      });
      if (k % 2) {
        rows.push({ type: "ellipsis", key: `el-${i}` });
      }
    }
    rows.push({ type: "move", key: `mv-${i}`, san: moves[i], index: i });
  }
  return rows;
}
