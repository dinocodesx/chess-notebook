import Chess from "./chess.js";
import { INFO_KEYS, PIECE_VALUES } from "../constants.js";

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export const makeBoard = (fen) => (fen ? new Chess(fen) : new Chess());

export const isValidFen = (fen) => !fen || new Chess().validate_fen(fen).valid;

export function getBoardAt(fen, line, ply) {
  const c = makeBoard(fen);
  for (let i = 0; i < ply && i < line.length; i++) {
    c.move(line[i]);
  }
  return c;
}

export function getPositionKey(fen, line, ply) {
  return getBoardAt(fen, line, ply).fen().split(" ").slice(0, 4).join(" ");
}

export function parseMoves(text, fen) {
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

export function cleanMarks(marks) {
  const out = {};
  for (const [k, v] of Object.entries(
    marks && typeof marks === "object" ? marks : {},
  )) {
    if (Array.isArray(v)) {
      out[k] = v.filter(
        (x) =>
          Array.isArray(x) &&
          /^[a-h][1-8]$/.test(x[0]) &&
          /^[a-h][1-8]$/.test(x[1]) &&
          [0, 1, 2].includes(x[2]),
      );
    }
  }
  return out;
}

export function extractInfo(getter) {
  return Object.fromEntries(INFO_KEYS.map((k) => [k, getter(k)]));
}

export function computeCaptured(chess) {
  const got = { w: [], b: [] };
  chess.history({ verbose: true }).forEach((m) => {
    if (m.captured) got[m.color].push(m.captured);
  });
  const sum = (side) => got[side].reduce((n, t) => n + PIECE_VALUES[t], 0);
  const lead = sum("w") - sum("b");
  return { got, lead };
}

export const isUnderLine = (candidate, line, n) =>
  candidate.length >= n &&
  candidate.slice(0, n).join() === line.slice(0, n).join();

export function getBranchChoices(tree, line, n) {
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

export function normalizeMoveTokens(text) {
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

export function parseMoveSearchQuery(raw) {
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
    !lastIsFull && (hasMoveNumber || tokens.length >= 2) && SAN_PREFIX_RE.test(last);
  if (!lastIsFull && !canPrefix) return null;
  return { tokens, allowLastPrefix: canPrefix };
}

export function matchesMoveQuery(parsed, lineTokens) {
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
    if (allowLastPrefix ? candidate.startsWith(lastTok) : candidate === lastTok) {
      return true;
    }
  }
  return false;
}

export function buildMoveRows(moves, fen) {
  const b0 = makeBoard(fen);
  const off = b0.turn() === "b" ? 1 : 0;
  const startNum = +b0.fen().split(" ")[5];
  const rows = [];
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
