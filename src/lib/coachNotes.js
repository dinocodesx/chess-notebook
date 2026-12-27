import Chess from "./chess.js";

const PIECE_NAMES = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

const PIECE_VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

/**
 * Generates a fast, human-friendly one-line coaching note explaining a played move.
 */
export function explainMove(chessAfter, moveVerbose) {
  if (!chessAfter || !moveVerbose) return "";
  const notes = [];

  if (chessAfter.in_checkmate()) return "Delivers checkmate!";
  if (moveVerbose.flags?.includes("k")) notes.push("Castles kingside for king safety");
  else if (moveVerbose.flags?.includes("q")) notes.push("Castles queenside and activates the rook");

  if (moveVerbose.promotion) {
    notes.push(`Promotes to a ${PIECE_NAMES[moveVerbose.promotion] || "piece"}`);
  }

  if (moveVerbose.captured) {
    notes.push(`Captures ${PIECE_NAMES[moveVerbose.captured] || "a piece"} on ${moveVerbose.to}`);
  }

  if (chessAfter.in_check()) {
    notes.push("Gives check");
  }

  // Detect simple forks from the moved piece's new square
  try {
    const movedColor = moveVerbose.color;
    const probe = new Chess(chessAfter.fen());
    const parts = probe.fen().split(" ");
    parts[1] = movedColor;
    const temp = new Chess(parts.join(" "));
    const attacks = temp
      .moves({ square: moveVerbose.to, verbose: true })
      .filter((m) => m.captured && (PIECE_VAL[m.captured] || 0) >= 3);
    const uniqueTargets = [...new Set(attacks.map((m) => `${PIECE_NAMES[m.captured]} (${m.to})`))];
    if (uniqueTargets.length >= 2) {
      notes.push(`Forks ${uniqueTargets.slice(0, 2).join(" & ")}`);
    } else if (chessAfter.in_check() && uniqueTargets.length === 1) {
      notes.push(`Attacks the ${uniqueTargets[0]} with check`);
    }
  } catch {
    // ignore heuristic probe error
  }

  if (!notes.length) {
    const isOpening = parseInt(chessAfter.fen().split(" ")[5] || "1", 10) <= 10;
    if (isOpening && (moveVerbose.piece === "n" || moveVerbose.piece === "b")) {
      notes.push(`Develops the ${PIECE_NAMES[moveVerbose.piece]} toward the center`);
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
export function computeAttackHeatmap(chess) {
  const heat = {};
  if (!chess) return heat;

  const board = chess.board();
  const baseParts = chess.fen().split(" ");

  for (const color of ["w", "b"]) {
    const fen = [...baseParts];
    fen[1] = color;
    fen[3] = "-"; // ignore en passant for attack map
    let clone;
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
    // Include king adjacency lightly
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
                const sq = `${"abcdefgh"[nf]}${8 - nr}`;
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
