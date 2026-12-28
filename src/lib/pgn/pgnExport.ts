import type { CommentsMap, GameItem, MarkColorIndex, MarksMap } from "../../types";
import { downloadFile } from "../browserUtils";
import Chess, { type ChessInstance } from "../chess/chess.js";
import { getChessPositionKey } from "../chess/chessUtils";
import { STARTING_FEN } from "../chess/fenUtils";

const MARK_TO_PGN_COLOR: Record<MarkColorIndex, string> = {
  0: "Y", // orange -> yellow (standard PGN color)
  1: "R", // red
  2: "G", // green
};

function escapeTag(val: string | undefined): string {
  return String(val || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function formatAnnotationsForPosition(
  posKey: string,
  comments: CommentsMap | undefined,
  marks: MarksMap | undefined,
): string {
  const parts: string[] = [];
  const list = marks?.[posKey] || [];
  const arrows = list
    .filter((m) => m[0] !== m[1])
    .map(([a, b, c]) => `${MARK_TO_PGN_COLOR[c] || "G"}${a}${b}`);
  const squares = list
    .filter((m) => m[0] === m[1])
    .map(([a, , c]) => `${MARK_TO_PGN_COLOR[c] || "G"}${a}`);

  if (arrows.length) parts.push(`[%cal ${arrows.join(",")}]`);
  if (squares.length) parts.push(`[%csl ${squares.join(",")}]`);

  const text = comments?.[posKey];
  if (text && typeof text === "string" && text.trim()) {
    parts.push(text.replace(/[{}]/g, "").trim());
  }

  return parts.length ? `{ ${parts.join(" ")} }` : "";
}

interface MoveTreeNode {
  san: string | null;
  children: MoveTreeNode[];
}

function buildMoveTree(
  mainMoves: readonly string[],
  branchLines: ReadonlyArray<readonly string[]>,
): MoveTreeNode {
  const root: MoveTreeNode = { san: null, children: [] };

  const insertLine = (moves: readonly string[], isMain: boolean) => {
    let node = root;
    for (const san of moves) {
      let existing = node.children.find((ch) => ch.san === san);
      if (!existing) {
        existing = { san, children: [] };
        if (isMain) node.children.unshift(existing);
        else node.children.push(existing);
      }
      node = existing;
    }
  };

  insertLine(mainMoves, true);
  for (const b of branchLines) {
    if (b.length) insertLine(b, false);
  }

  return root;
}

function serializeNode(
  node: MoveTreeNode,
  chess: ChessInstance,
  comments: CommentsMap,
  marks: MarksMap,
  forceMoveNum = false,
): string {
  const out: string[] = [];
  if (!node.children.length) return "";

  const [mainChild, ...sideChildren] = node.children;
  if (!mainChild.san) return "";
  const turn = chess.turn();
  const moveNum = chess.fen().split(" ")[5];

  const mainPrefix =
    turn === "w" ? `${moveNum}.` : forceMoveNum ? `${moveNum}...` : "";
  if (mainPrefix) out.push(mainPrefix);
  out.push(mainChild.san);

  const mainChess = new Chess(chess.fen());
  mainChess.move(mainChild.san);

  const mainAnn = formatAnnotationsForPosition(
    getChessPositionKey(mainChess),
    comments,
    marks,
  );
  if (mainAnn) out.push(mainAnn);

  for (const side of sideChildren) {
    if (!side.san) continue;
    const sideChess = new Chess(chess.fen());
    sideChess.move(side.san);
    const sidePrefix = turn === "w" ? `${moveNum}.` : `${moveNum}...`;
    const parts = [sidePrefix, side.san];
    const sideAnn = formatAnnotationsForPosition(
      getChessPositionKey(sideChess),
      comments,
      marks,
    );
    if (sideAnn) parts.push(sideAnn);
    const sideRest = serializeNode(side, sideChess, comments, marks, false);
    if (sideRest) parts.push(sideRest);
    out.push(`( ${parts.join(" ")} )`);
  }

  const nextRest = serializeNode(
    mainChild,
    mainChess,
    comments,
    marks,
    sideChildren.length > 0 || !!mainAnn,
  );
  if (nextRest) out.push(nextRest);

  return out.join(" ");
}

export type ExportableGame = Partial<GameItem> & {
  name?: string;
  moves?: string;
};

/**
 * Serializes a single Chesstard game (including branches, comments, and
 * board arrows/highlights) into standard PGN text.
 */
export function gameToPgn(game: ExportableGame): string {
  const fen = (game.fen || "").trim();
  const hasCustomFen = !!fen && fen !== STARTING_FEN;
  const headers: Array<[string, string]> = [
    ["Event", game.name || "Chesstard"],
    ["Site", game.place || "?"],
    ["Date", game.year ? `${game.year}.??.??` : "????.??.??"],
    ["White", game.white || "?"],
    ["Black", game.black || "?"],
    ["Result", "*"],
  ];

  if (game.kind === "Opening" && game.name) {
    headers.push(["Opening", game.name]);
  }
  if (game.vari && game.vari !== "Main line") {
    headers.push(["Variation", game.vari]);
  }
  if (hasCustomFen) {
    headers.push(["SetUp", "1"]);
    headers.push(["FEN", fen]);
  }

  const headerText = headers
    .map(([k, v]) => `[${k} "${escapeTag(v)}"]`)
    .join("\n");

  const mainMoves = (game.moves || "").split(/\s+/).filter(Boolean);
  const branches = (game.branches || [])
    .map((b) => String(b || "").split(/\s+/).filter(Boolean))
    .filter((b) => b.length);

  const startChess = hasCustomFen ? new Chess(fen) : new Chess();
  const tree = buildMoveTree(mainMoves, branches);

  const startAnn = formatAnnotationsForPosition(
    getChessPositionKey(startChess),
    game.comments,
    game.marks,
  );
  const body = serializeNode(
    tree,
    startChess,
    game.comments || {},
    game.marks || {},
    true,
  );

  const moveSection = [startAnn, body, "*"].filter(Boolean).join(" ");
  return `${headerText}\n\n${moveSection}`;
}

export interface ExportResult {
  ok: boolean;
  message: string;
}

export function exportGamesToPgnFile(
  items: readonly GameItem[],
  target?: string | readonly string[],
): ExportResult {
  const list = Array.isArray(target)
    ? items.filter((x) => target.includes(x.id))
    : target
      ? items.filter((x) => x.name === target)
      : items;

  if (!list.length) {
    return { ok: false, message: "There are no games to export yet." };
  }

  const pgn = list.map(gameToPgn).join("\n\n\n") + "\n";
  const stamp = new Date().toISOString().slice(0, 10);
  const base = Array.isArray(target)
    ? "chesstard-selected"
    : target
      ? String(target).replace(/[^\w-]+/g, "-")
      : "chesstard";
  const filename = `${base}-${stamp}.pgn`;

  const ok = downloadFile(pgn, filename, "application/x-chess-pgn");
  return ok
    ? { ok: true, message: `Exported ${list.length} game(s) as PGN.` }
    : { ok: false, message: "The PGN file wasn’t saved." };
}
