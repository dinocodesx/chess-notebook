import Chess from "./chess.js";
import { STARTING_FEN } from "./fenUtils.js";

const MARK_TO_PGN_COLOR = {
  0: "Y", // orange -> yellow (standard PGN color)
  1: "R", // red
  2: "G", // green
};

function escapeTag(val) {
  return String(val || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function posKeyFromChess(chess) {
  return chess.fen().split(" ").slice(0, 4).join(" ");
}

function formatAnnotationsForPosition(posKey, comments, marks) {
  const parts = [];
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

function buildMoveTree(mainMoves, branchLines) {
  const root = { san: null, children: [] };

  const insertLine = (moves, isMain) => {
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

function serializeNode(node, chess, comments, marks, forceMoveNum = false) {
  const out = [];
  if (!node.children.length) return "";

  const [mainChild, ...sideChildren] = node.children;
  const turn = chess.turn();
  const moveNum = chess.fen().split(" ")[5];

  // Emit main continuation move
  const mainPrefix =
    turn === "w" ? `${moveNum}.` : forceMoveNum ? `${moveNum}...` : "";
  if (mainPrefix) out.push(mainPrefix);
  out.push(mainChild.san);

  const mainChess = new Chess(chess.fen());
  mainChess.move(mainChild.san);

  const mainAnn = formatAnnotationsForPosition(
    posKeyFromChess(mainChess),
    comments,
    marks,
  );
  if (mainAnn) out.push(mainAnn);

  // Emit RAV side lines branching from this same parent position
  for (const side of sideChildren) {
    const sideChess = new Chess(chess.fen());
    sideChess.move(side.san);
    const sidePrefix = turn === "w" ? `${moveNum}.` : `${moveNum}...`;
    const parts = [sidePrefix, side.san];
    const sideAnn = formatAnnotationsForPosition(
      posKeyFromChess(sideChess),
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

/**
 * Serializes a single Chess Notebook game (including branches, comments, and
 * board arrows/highlights) into standard PGN text.
 */
export function gameToPgn(game) {
  const fen = (game.fen || "").trim();
  const hasCustomFen = !!fen && fen !== STARTING_FEN;
  const headers = [
    ["Event", game.name || "Chess Notebook"],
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
    posKeyFromChess(startChess),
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

export function exportGamesToPgnFile(items, target) {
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
    ? "chess-notebook-selected"
    : target
      ? String(target).replace(/[^\w-]+/g, "-")
      : "chess-notebook";
  const filename = `${base}-${stamp}.pgn`;

  try {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([pgn], { type: "application/x-chess-pgn" }),
    );
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return { ok: true, message: `Exported ${list.length} game(s) as PGN.` };
  } catch {
    return { ok: false, message: "The PGN file wasn’t saved." };
  }
}
