import { formatEval, MOVE_BADGES } from "../engine/evaluation.js";

/**
 * Builds an annotated PGN string containing NAGs, comments, and `%cal` arrows.
 */
export function buildAnnotatedPgn(parsedGame, moveReviews) {
  const g = parsedGame?.game || {};
  const headers = [
    `[Event "${(g.vari || "Reviewed Game").replace(/"/g, '\\"')}"]`,
    `[White "${(g.white || "White").replace(/"/g, '\\"')}"]`,
    `[Black "${(g.black || "Black").replace(/"/g, '\\"')}"]`,
  ];
  if (g.year) headers.push(`[Date "${g.year}.??.??"]`);
  if (g.fen) {
    headers.push(`[SetUp "1"]`);
    headers.push(`[FEN "${g.fen}"]`);
  }

  const parts = [];
  const startTurn =
    (parsedGame?.baseFen || "").split(" ")[1] === "b" ? "b" : "w";
  let moveNum =
    parseInt((parsedGame?.baseFen || "").split(" ")[5] || "1", 10) || 1;
  let turn = startTurn;

  for (let i = 0; i < (parsedGame?.moves?.length || 0); i++) {
    const san = parsedGame.moves[i];
    const rv = moveReviews[i];
    parts.push(
      turn === "w"
        ? `${moveNum}. ${san}`
        : i === 0
          ? `${moveNum}... ${san}`
          : san,
    );

    if (rv) {
      const badge = MOVE_BADGES[rv.kind];
      if (badge?.nag) parts.push(badge.nag);
      const commentParts = [];
      const isNegative =
        rv.kind === "inaccuracy" ||
        rv.kind === "mistake" ||
        rv.kind === "blunder";
      const isNotable =
        rv.kind === "brilliant" ||
        rv.kind === "incredible" ||
        rv.kind === "great";

      if (rv.bestUci && isNegative) {
        commentParts.push(`[%cal G${rv.bestUci.slice(0, 4)}]`);
      }
      if (isNotable) {
        commentParts.push(`${badge.label} move (${formatEval(rv.nextEval)})`);
      } else if (isNegative) {
        const bestNote = rv.bestSan ? ` Best was ${rv.bestSan}.` : "";
        commentParts.push(
          `${badge.label} (${formatEval(rv.prevEval)} -> ${formatEval(rv.nextEval)}).${bestNote}`,
        );
      }
      if (commentParts.length) parts.push(`{ ${commentParts.join(" ")} }`);
    }

    if (turn === "b") {
      moveNum++;
      turn = "w";
    } else {
      turn = "b";
    }
  }

  parts.push("*");
  return `${headers.join("\n")}\n\n${parts.join(" ")}`;
}
