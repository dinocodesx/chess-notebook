/**
 * Generates valid Chess960 (Fischer Random) starting FENs.
 * Rules:
 * - Bishops on opposite-colored squares
 * - King strictly between the two rooks
 * - Mirror black's back rank identically
 */
export function generateChess960Fen() {
  const rank = new Array(8).fill(null);

  // Place bishops on opposite colors
  const lightSquares = [1, 3, 5, 7];
  const darkSquares = [0, 2, 4, 6];
  rank[lightSquares[Math.floor(Math.random() * 4)]] = "B";
  rank[darkSquares[Math.floor(Math.random() * 4)]] = "B";

  const emptyIndices = () =>
    rank.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);

  // Place queen
  const qPool = emptyIndices();
  rank[qPool[Math.floor(Math.random() * qPool.length)]] = "Q";

  // Place two knights
  for (let n = 0; n < 2; n++) {
    const nPool = emptyIndices();
    rank[nPool[Math.floor(Math.random() * nPool.length)]] = "N";
  }

  // Remaining 3 squares must be R, K, R in left-to-right order
  const rem = emptyIndices().sort((a, b) => a - b);
  rank[rem[0]] = "R";
  rank[rem[1]] = "K";
  rank[rem[2]] = "R";

  const whiteBack = rank.join("");
  const blackBack = whiteBack.toLowerCase();
  return `${blackBack}/pppppppp/8/8/8/8/PPPPPPPP/${whiteBack} w KQkq - 0 1`;
}
