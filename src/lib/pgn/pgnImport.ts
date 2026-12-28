import type {
  CommentsMap,
  GameItem,
  Mark,
  MarkColorIndex,
  MarksMap,
  ParsedPgnResult,
  ParsedPgnStats,
} from "../../types";
import Chess from "../chess/chess.js";
import {
  cleanMarks,
  getChessPositionKey,
  isValidFen,
  uid,
} from "../chess/chessUtils";
import { STARTING_FEN } from "../chess/fenUtils";

const COLOR_MAP: Record<string, MarkColorIndex> = {
  G: 2, // green
  R: 1, // red
  Y: 0, // yellow -> orange
  O: 0, // orange
  B: 0, // blue -> orange fallback (app has 3 mark colors)
};

export interface ParsePgnOptions {
  includeVariations?: boolean;
  includeComments?: boolean;
  includeMarks?: boolean;
  kindOverride?: string;
  sideOverride?: string;
  nameOverride?: string;
  defaultSide?: string;
}

interface RawPgnGame {
  headers: Record<string, string>;
  movetext: string;
}

type PgnToken =
  | { type: "open" }
  | { type: "close" }
  | { type: "comment"; value: string }
  | { type: "result"; value: string }
  | { type: "move"; value: string };

function stripBomAndNormalize(text: string): string {
  return String(text || "")
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n");
}

function unescapeTagValue(val: string): string {
  return val.replace(/\\(["\\])/g, "$1");
}

/**
 * Splits a multi-game PGN string into raw game sections containing
 * parsed headers and raw movetext.
 */
function splitPgnGames(text: string): RawPgnGame[] {
  const src = stripBomAndNormalize(text);
  const games: RawPgnGame[] = [];
  let i = 0;
  const len = src.length;

  const skipWhitespace = () => {
    while (i < len && /\s/.test(src[i])) i++;
  };

  const readTag = (): [string, string] | null => {
    if (src[i] !== "[") return null;
    const match = src
      .slice(i)
      .match(/^\[([A-Za-z0-9_]+)\s+"((?:\\.|[^"\\])*)"\]/);
    if (!match) return null;
    i += match[0].length;
    return [match[1], unescapeTagValue(match[2])];
  };

  while (i < len) {
    skipWhitespace();
    if (i >= len) break;

    const headers: Record<string, string> = {};
    let hasHeaders = false;
    while (i < len) {
      skipWhitespace();
      if (src[i] !== "[") break;
      const tag = readTag();
      if (!tag) break;
      headers[tag[0]] = tag[1];
      hasHeaders = true;
    }

    const moveStart = i;
    let inBrace = false;
    let inLineComment = false;
    let parenDepth = 0;
    let atLineStart = true;

    while (i < len) {
      const ch = src[i];
      if (inBrace) {
        if (ch === "}") inBrace = false;
        i++;
        continue;
      }
      if (inLineComment) {
        if (ch === "\n") {
          inLineComment = false;
          atLineStart = true;
        }
        i++;
        continue;
      }
      if (ch === "{") {
        inBrace = true;
        atLineStart = false;
        i++;
        continue;
      }
      if (ch === ";") {
        inLineComment = true;
        atLineStart = false;
        i++;
        continue;
      }
      if (ch === "(") {
        parenDepth++;
        atLineStart = false;
        i++;
        continue;
      }
      if (ch === ")") {
        if (parenDepth > 0) parenDepth--;
        atLineStart = false;
        i++;
        continue;
      }
      if (
        atLineStart &&
        parenDepth === 0 &&
        ch === "[" &&
        /^\[[A-Za-z0-9_]+\s+"(?:\\.|[^"\\])*"\]/.test(src.slice(i))
      ) {
        break;
      }
      if (ch === "\n") {
        atLineStart = true;
      } else if (!/\s/.test(ch)) {
        atLineStart = false;
      }
      i++;
    }

    const movetext = src.slice(moveStart, i).trim();
    if (hasHeaders || movetext) {
      games.push({ headers, movetext });
    }
  }

  return games;
}

/**
 * Extracts PGN graphic annotations ([%cal ...], [%csl ...]) and clean prose
 * from a `{ ... }` comment string.
 */
function parseComment(raw: string): { text: string; marks: Mark[] } {
  const marks: Mark[] = [];
  const calRe = /\[%cal\s+([^\]]+)\]/gi;
  let m: RegExpExecArray | null;
  while ((m = calRe.exec(raw)) !== null) {
    for (const part of m[1].split(",")) {
      const t = part.trim();
      const hit = t.match(/^([GRYOB])([a-h][1-8])([a-h][1-8])$/i);
      if (hit) {
        const color = COLOR_MAP[hit[1].toUpperCase()] ?? 0;
        marks.push([hit[2].toLowerCase(), hit[3].toLowerCase(), color]);
      }
    }
  }

  const cslRe = /\[%csl\s+([^\]]+)\]/gi;
  while ((m = cslRe.exec(raw)) !== null) {
    for (const part of m[1].split(",")) {
      const t = part.trim();
      const hit = t.match(/^([GRYOB])([a-h][1-8])$/i);
      if (hit) {
        const color = COLOR_MAP[hit[1].toUpperCase()] ?? 0;
        const sq = hit[2].toLowerCase();
        marks.push([sq, sq, color]);
      }
    }
  }

  const text = raw
    .replace(/\[%[a-zA-Z0-9_]+(?:\s+[^\]]*)?\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return { text, marks };
}

/**
 * Tokenizes PGN movetext into typed tokens.
 */
function tokenizeMovetext(movetext: string): PgnToken[] {
  const tokens: PgnToken[] = [];
  let i = 0;
  const len = movetext.length;

  while (i < len) {
    const ch = movetext[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === "{") {
      const end = movetext.indexOf("}", i + 1);
      const body =
        end === -1 ? movetext.slice(i + 1) : movetext.slice(i + 1, end);
      tokens.push({ type: "comment", value: body });
      i = end === -1 ? len : end + 1;
      continue;
    }
    if (ch === ";") {
      const end = movetext.indexOf("\n", i + 1);
      const body =
        end === -1 ? movetext.slice(i + 1) : movetext.slice(i + 1, end);
      tokens.push({ type: "comment", value: body });
      i = end === -1 ? len : end + 1;
      continue;
    }
    if (ch === "(") {
      tokens.push({ type: "open" });
      i++;
      continue;
    }
    if (ch === ")") {
      tokens.push({ type: "close" });
      i++;
      continue;
    }

    const start = i;
    while (i < len && !/[\s{}();]/.test(movetext[i])) i++;
    const word = movetext.slice(start, i);

    if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(word)) {
      tokens.push({ type: "result", value: word });
    } else if (/^\$\d+$/.test(word)) {
      continue;
    } else if (/^\d+\.+$/.test(word) || word === "...") {
      continue;
    } else if (/^[!?]+$/.test(word)) {
      continue;
    } else {
      const cleaned = word
        .replace(/^\d+\.+/, "")
        .replace(/^\.\.\./, "")
        .replace(/[!?]+$/, "")
        .replace(/0-0-0/g, "O-O-O")
        .replace(/0-0/g, "O-O");
      if (cleaned) {
        tokens.push({ type: "move", value: cleaned });
      }
    }
  }

  return tokens;
}

function isGenericValue(val?: string): boolean {
  if (!val) return true;
  const v = val.trim();
  return !v || v === "?" || v === "????.??.??" || v === "http://?" || v === "-";
}

function inferKind(
  headers: Record<string, string>,
  hasCustomFen: boolean,
): string {
  if (headers.Opening || headers.ECO) {
    if (isGenericValue(headers.White) && isGenericValue(headers.Black)) {
      return "Opening";
    }
  }
  if (
    hasCustomFen &&
    isGenericValue(headers.White) &&
    isGenericValue(headers.Black)
  ) {
    return "Puzzle";
  }
  return "Games";
}

function inferGameName(headers: Record<string, string>, index: number): string {
  const white = !isGenericValue(headers.White) ? headers.White.trim() : "";
  const black = !isGenericValue(headers.Black) ? headers.Black.trim() : "";
  const opening = !isGenericValue(headers.Opening) ? headers.Opening.trim() : "";
  const event = !isGenericValue(headers.Event) ? headers.Event.trim() : "";

  if (white || black) {
    if (opening && /study|opening|repertoire|trap/i.test(event)) {
      return opening;
    }
    return `${white || "?"} vs ${black || "?"}`;
  }
  if (opening) return opening;
  if (event) return event;
  return `Imported game ${index + 1}`;
}

function inferVariation(headers: Record<string, string>, name: string): string {
  if (!isGenericValue(headers.Variation)) return headers.Variation.trim();
  if (!isGenericValue(headers.Opening) && name !== headers.Opening.trim()) {
    return headers.Opening.trim();
  }
  if (!isGenericValue(headers.Event) && name !== headers.Event.trim()) {
    return headers.Event.trim();
  }
  return "Main line";
}

function parseYear(dateStr?: string): string {
  const m = String(dateStr || "").match(/(\d{4})/);
  return m ? m[1] : "";
}

type SingleGameResult =
  | { game: null; error: string; warnings: string[] }
  | { game: GameItem; error: null; warnings: string[]; stats: ParsedPgnStats };

function parseSingleGame(
  rawGame: RawPgnGame,
  index: number,
  options: ParsePgnOptions = {},
): SingleGameResult {
  const {
    includeVariations = true,
    includeComments = true,
    includeMarks = true,
    kindOverride = "",
    sideOverride = "",
    nameOverride = "",
    defaultSide = "w",
  } = options;

  const headers = rawGame.headers || {};
  const rawFen = (headers.FEN || "").trim();
  const hasCustomFen = !!rawFen && rawFen !== STARTING_FEN;
  const fen = hasCustomFen ? rawFen : "";

  if (fen && !isValidFen(fen)) {
    return {
      game: null,
      error: `Game ${index + 1}: Invalid FEN "${fen}".`,
      warnings: [],
    };
  }

  const tokens = tokenizeMovetext(rawGame.movetext);
  const warnings: string[] = [];
  const mainLine: string[] = [];
  const branches: string[][] = [];
  const commentsMap: CommentsMap = {};
  const marksMap: MarksMap = {};
  let preambleNotes = "";
  let totalCommentCount = 0;
  let totalMarkCount = 0;

  const mergeComment = (posKey: string, text: string, isStartPos: boolean) => {
    if (!text) return;
    if (includeComments) {
      commentsMap[posKey] = commentsMap[posKey]
        ? `${commentsMap[posKey]} ${text}`
        : text;
      totalCommentCount++;
      if (isStartPos) {
        preambleNotes = preambleNotes ? `${preambleNotes}\n${text}` : text;
      }
    }
  };

  const mergeMarks = (posKey: string, list: Mark[]) => {
    if (!includeMarks || !list.length) return;
    const existing = marksMap[posKey] || [];
    const seen = new Set(existing.map((x) => x.join(",")));
    const next = existing.slice();
    for (const item of list) {
      const k = item.join(",");
      if (!seen.has(k)) {
        seen.add(k);
        next.push(item);
        totalMarkCount++;
      }
    }
    if (next.length) marksMap[posKey] = next;
  };

  const cloneChess = (movesPrefix: readonly string[]) => {
    const c = fen ? new Chess(fen) : new Chess();
    for (const san of movesPrefix) c.move(san);
    return c;
  };

  let cursor = 0;

  const parseLine = (
    prefixMoves: readonly string[],
    isMain: boolean,
  ): { fullMoves: string[]; playedMoves: boolean } => {
    const lineMoves = prefixMoves.slice();
    const chess = cloneChess(prefixMoves);
    let lastValidPos = prefixMoves.slice();
    const beforeLastHistory: string[][] = [];
    let currentLineHasMoves = false;

    const recordBranch = (branchMoves: string[]) => {
      if (branchMoves.length > 0) {
        branches.push(branchMoves);
      }
    };

    while (cursor < tokens.length) {
      const tok = tokens[cursor++];

      if (tok.type === "close") {
        if (isMain) {
          warnings.push(`Game ${index + 1}: Unexpected ")" ignored.`);
          continue;
        }
        break;
      }

      if (tok.type === "result") {
        if (isMain) break;
        continue;
      }

      if (tok.type === "comment") {
        const parsed = parseComment(tok.value);
        const key = getChessPositionKey(chess);
        mergeComment(key, parsed.text, lineMoves.length === 0);
        mergeMarks(key, parsed.marks);
        continue;
      }

      if (tok.type === "open") {
        const branchStart =
          beforeLastHistory.length > 0
            ? beforeLastHistory[beforeLastHistory.length - 1]
            : prefixMoves;
        if (includeVariations) {
          const child = parseLine(branchStart, false);
          if (child.playedMoves && child.fullMoves.length > branchStart.length) {
            recordBranch(child.fullMoves);
          }
        } else {
          let depth = 1;
          while (cursor < tokens.length && depth > 0) {
            const inner = tokens[cursor++];
            if (inner.type === "open") depth++;
            else if (inner.type === "close") depth--;
          }
        }
        continue;
      }

      if (tok.type === "move") {
        const prev = lineMoves.slice();
        const played = chess.move(tok.value, { sloppy: true });
        if (!played) {
          warnings.push(
            `Game ${index + 1}: Stopped reading at invalid move "${tok.value}".`,
          );
          if (!isMain) {
            let depth = 1;
            while (cursor < tokens.length && depth > 0) {
              const inner = tokens[cursor++];
              if (inner.type === "open") depth++;
              else if (inner.type === "close") depth--;
            }
          } else {
            cursor = tokens.length;
          }
          break;
        }
        beforeLastHistory.push(prev);
        lineMoves.push(played.san);
        lastValidPos = lineMoves.slice();
        currentLineHasMoves = true;
      }
    }

    return {
      fullMoves: isMain ? lineMoves : lastValidPos,
      playedMoves: currentLineHasMoves,
    };
  };

  const result = parseLine([], true);
  mainLine.push(...result.fullMoves);

  if (!mainLine.length && !hasCustomFen) {
    return {
      game: null,
      error: `Game ${index + 1}: No valid moves found.`,
      warnings,
    };
  }

  const mainKey = mainLine.join(" ");
  const seenBranches = new Set([mainKey]);
  const cleanBranches: string[] = [];
  for (const b of branches) {
    const key = b.join(" ");
    if (!key || seenBranches.has(key)) continue;
    seenBranches.add(key);
    cleanBranches.push(key);
  }

  const name = nameOverride.trim() || inferGameName(headers, index);
  const vari = inferVariation(headers, name);
  const kind = kindOverride || inferKind(headers, hasCustomFen);
  const startBoard = fen ? new Chess(fen) : new Chess();
  const side =
    sideOverride || (hasCustomFen ? startBoard.turn() : defaultSide || "w");

  const metaParts: string[] = [];
  if (!isGenericValue(headers.ECO)) metaParts.push(`ECO: ${headers.ECO.trim()}`);
  if (!isGenericValue(headers.Opening)) {
    metaParts.push(`Opening: ${headers.Opening.trim()}`);
  }
  if (!isGenericValue(headers.Event) && headers.Event.trim() !== name) {
    metaParts.push(`Event: ${headers.Event.trim()}`);
  }
  if (!isGenericValue(headers.Result)) {
    metaParts.push(`Result: ${headers.Result.trim()}`);
  }

  const notes = [metaParts.join(" · "), preambleNotes]
    .filter(Boolean)
    .join("\n\n");

  const game: GameItem = {
    id: uid(),
    name,
    vari,
    kind,
    side,
    fen,
    moves: mainKey,
    notes,
    white: !isGenericValue(headers.White) ? headers.White.trim() : "",
    black: !isGenericValue(headers.Black) ? headers.Black.trim() : "",
    whiteFlag: "",
    blackFlag: "",
    place: !isGenericValue(headers.Site) ? headers.Site.trim() : "",
    year: parseYear(headers.Date),
    branches: cleanBranches,
    marks: cleanMarks(marksMap),
    comments: commentsMap,
  };

  return {
    game,
    error: null,
    warnings,
    stats: {
      plies: mainLine.length,
      branchCount: cleanBranches.length,
      commentCount: totalCommentCount,
      markCount: totalMarkCount,
      hasCustomFen,
    },
  };
}

/**
 * Parses a PGN string containing one or more games, including nested RAV
 * side lines, prose comments, and [%cal]/[%csl] board arrows & highlights.
 */
export function parsePgn(
  pgnText: string,
  options: ParsePgnOptions = {},
): ParsedPgnResult {
  const rawGames = splitPgnGames(pgnText);
  if (!rawGames.length) {
    return {
      games: [],
      stats: [],
      errors: ["No PGN games or moves found."],
      warnings: [],
    };
  }

  const games: GameItem[] = [];
  const stats: ParsedPgnStats[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];

  for (let i = 0; i < rawGames.length; i++) {
    const res = parseSingleGame(rawGames[i], i, {
      ...options,
      nameOverride: rawGames.length === 1 ? options.nameOverride || "" : "",
    });
    if (res.error !== null) {
      errors.push(res.error);
    } else {
      games.push(res.game);
      stats.push(res.stats);
    }
    if (res.warnings.length) {
      warnings.push(...res.warnings);
    }
  }

  return { games, stats, errors, warnings };
}

export function looksLikePgnFile(filename: string, content: string): boolean {
  if (/\.pgn$/i.test(filename || "")) return true;
  const trimmed = stripBomAndNormalize(content).trim();
  if (trimmed.startsWith("{")) return false;
  return (
    /^\[[A-Za-z0-9_]+\s+".*"\]/m.test(trimmed) ||
    /^\s*\d+\.\s*[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8]/m.test(trimmed)
  );
}
