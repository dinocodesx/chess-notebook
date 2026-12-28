import type { ChessColor, GameItem, MoveReview } from "../../types";
import { formatEval, MOVE_BADGES } from "../engine/evaluation";

export interface AnnotatedGameInput {
  game?: Partial<GameItem>;
  baseFen?: string;
  moves?: readonly string[];
}

/**
 * Builds an annotated PGN string containing NAGs, comments, and `%cal` arrows.
 */
export function buildAnnotatedPgn(
  parsedGame: AnnotatedGameInput | null | undefined,
  moveReviews: ReadonlyArray<MoveReview | null>,
): string {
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

  const parts: string[] = [];
  const startTurn: ChessColor =
    (parsedGame?.baseFen || "").split(" ")[1] === "b" ? "b" : "w";
  let moveNum =
    parseInt((parsedGame?.baseFen || "").split(" ")[5] || "1", 10) || 1;
  let turn: ChessColor = startTurn;
  const moves = parsedGame?.moves || [];

  for (let i = 0; i < moves.length; i++) {
    const san = moves[i];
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
      const commentParts: string[] = [];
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
