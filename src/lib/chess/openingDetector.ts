import type { OpeningInfo } from "../../types";

/**
 * Compact offline ECO / Opening detector.
 * Matches longest prefix of normalized SAN moves for instant labeling
 * in Play, Analyze, and Play vs Bots with zero network calls.
 */
const OPENINGS: ReadonlyArray<readonly [eco: string, name: string, line: string]> = [
  // A — Flank & irregular
  ["A00", "Grob's Attack", "g4"],
  ["A00", "Polish Opening (Orangutan)", "b4"],
  ["A01", "Larsen's Opening", "b3"],
  ["A02", "Bird's Opening", "f4"],
  ["A04", "Réti Opening", "Nf3"],
  ["A07", "King's Indian Attack", "Nf3 d5 g3"],
  ["A10", "English Opening", "c4"],
  ["A20", "English Opening: Reversed Sicilian", "c4 e5"],
  ["A22", "English Opening: Two Knights", "c4 e5 Nc3 Nf6"],
  ["A30", "English Opening: Symmetrical", "c4 c5"],
  ["A40", "Queen's Pawn Game", "d4"],
  ["A43", "Old Benoni Defense", "d4 c5"],
  ["A45", "Trompowsky Attack", "d4 Nf6 Bg5"],
  ["A46", "London System", "d4 Nf6 Bf4"],
  ["A48", "London System", "d4 Nf6 Nf3 g6 Bf4"],
  ["A52", "Budapest Gambit", "d4 Nf6 c4 e5"],
  ["A57", "Benko Gambit", "d4 Nf6 c4 c5 d5 b5"],
  ["A60", "Benoni Defense", "d4 Nf6 c4 c5 d5 e6"],
  ["A80", "Dutch Defense", "d4 f5"],
  ["A85", "Dutch Defense: Leningrad", "d4 f5 c4 Nf6 g3 g6"],
  ["A87", "Dutch Defense: Stonewall", "d4 f5 c4 e6 Nc3 Nf6 g3 d5"],

  // B — Semi-open (1. e4 other than 1...e5)
  ["B00", "King's Pawn Game", "e4"],
  ["B01", "Scandinavian Defense", "e4 d5"],
  ["B01", "Scandinavian Defense: Main Line", "e4 d5 exd5 Qxd5 Nc3 Qa5"],
  ["B02", "Alekhine's Defense", "e4 Nf6"],
  ["B03", "Alekhine's Defense: Four Pawns Attack", "e4 Nf6 e5 Nd5 d4 d6 c4 Nb6 f4"],
  ["B06", "Modern Defense", "e4 g6"],
  ["B07", "Pirc Defense", "e4 d6 d4 Nf6 Nc3 g6"],
  ["B10", "Caro-Kann Defense", "e4 c6"],
  ["B12", "Caro-Kann Defense: Advance", "e4 c6 d4 d5 e5"],
  ["B13", "Caro-Kann Defense: Exchange", "e4 c6 d4 d5 exd5 cxd5"],
  ["B14", "Caro-Kann Defense: Panov Attack", "e4 c6 d4 d5 exd5 cxd5 c4"],
  ["B15", "Caro-Kann Defense: Classical", "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5"],
  ["B20", "Sicilian Defense", "e4 c5"],
  ["B21", "Sicilian Defense: Smith-Morra Gambit", "e4 c5 d4 cxd4 c3"],
  ["B22", "Sicilian Defense: Alapin", "e4 c5 c3"],
  ["B23", "Sicilian Defense: Closed", "e4 c5 Nc3"],
  ["B27", "Sicilian Defense: Hyperaccelerated Dragon", "e4 c5 Nf3 g6"],
  ["B30", "Sicilian Defense: Rossolimo", "e4 c5 Nf3 Nc6 Bb5"],
  ["B33", "Sicilian Defense: Sveshnikov", "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5"],
  ["B40", "Sicilian Defense: Kan/Taimanov", "e4 c5 Nf3 e6"],
  ["B50", "Sicilian Defense: Open", "e4 c5 Nf3 d6 d4 cxd4 Nxd4"],
  ["B51", "Sicilian Defense: Moscow Variation", "e4 c5 Nf3 d6 Bb5+"],
  ["B70", "Sicilian Defense: Dragon", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6"],
  ["B80", "Sicilian Defense: Scheveningen", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6"],
  ["B90", "Sicilian Defense: Najdorf", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6"],

  // C — Open (1. e4 e5) & French
  ["C00", "French Defense", "e4 e6"],
  ["C01", "French Defense: Exchange", "e4 e6 d4 d5 exd5 exd5"],
  ["C02", "French Defense: Advance", "e4 e6 d4 d5 e5"],
  ["C03", "French Defense: Tarrasch", "e4 e6 d4 d5 Nd2"],
  ["C11", "French Defense: Classical", "e4 e6 d4 d5 Nc3 Nf6"],
  ["C15", "French Defense: Winawer", "e4 e6 d4 d5 Nc3 Bb4"],
  ["C20", "Open Game", "e4 e5"],
  ["C21", "Danish Gambit", "e4 e5 d4 exd4 c3"],
  ["C23", "Bishop's Opening", "e4 e5 Bc4"],
  ["C25", "Vienna Game", "e4 e5 Nc3"],
  ["C30", "King's Gambit", "e4 e5 f4"],
  ["C41", "Philidor Defense", "e4 e5 Nf3 d6"],
  ["C42", "Petrov's Defense", "e4 e5 Nf3 Nf6"],
  ["C44", "Ponziani Opening", "e4 e5 Nf3 Nc6 c3"],
  ["C45", "Scotch Game", "e4 e5 Nf3 Nc6 d4 exd4 Nxd4"],
  ["C47", "Four Knights Game", "e4 e5 Nf3 Nc6 Nc3 Nf6"],
  ["C50", "Italian Game", "e4 e5 Nf3 Nc6 Bc4"],
  ["C51", "Evans Gambit", "e4 e5 Nf3 Nc6 Bc4 Bc5 b4"],
  ["C53", "Giuoco Piano", "e4 e5 Nf3 Nc6 Bc4 Bc5 c3"],
  ["C55", "Two Knights Defense", "e4 e5 Nf3 Nc6 Bc4 Nf6"],
  ["C57", "Fried Liver Attack", "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7"],
  ["C60", "Ruy Lopez", "e4 e5 Nf3 Nc6 Bb5"],
  ["C65", "Ruy Lopez: Berlin Defense", "e4 e5 Nf3 Nc6 Bb5 Nf6"],
  ["C68", "Ruy Lopez: Exchange", "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6"],
  ["C70", "Ruy Lopez: Morphy Defense", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4"],
  ["C78", "Ruy Lopez: Closed", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O"],

  // D — Closed & Semi-closed (1. d4 d5)
  ["D00", "Queen's Pawn Game", "d4 d5"],
  ["D02", "London System", "d4 d5 Nf3 Nf6 Bf4"],
  ["D05", "Colle System", "d4 d5 Nf3 Nf6 e3"],
  ["D06", "Queen's Gambit", "d4 d5 c4"],
  ["D07", "Queen's Gambit: Chigorin", "d4 d5 c4 Nc6"],
  ["D10", "Slav Defense", "d4 d5 c4 c6"],
  ["D20", "Queen's Gambit Accepted", "d4 d5 c4 dxc4"],
  ["D30", "Queen's Gambit Declined", "d4 d5 c4 e6"],
  ["D31", "Semi-Slav Defense", "d4 d5 c4 e6 Nc3 c6"],
  ["D35", "QGD: Exchange Variation", "d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5"],
  ["D37", "QGD: Classical", "d4 d5 c4 e6 Nc3 Nf6 Nf3"],
  ["D70", "Grünfeld Defense", "d4 Nf6 c4 g6 Nc3 d5"],
  ["D85", "Grünfeld Defense: Exchange", "d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4"],

  // E — Indian Defenses
  ["E00", "Catalan Opening", "d4 Nf6 c4 e6 g3"],
  ["E04", "Catalan Opening: Open", "d4 Nf6 c4 e6 g3 d5 Nf3 dxc4 Bg2"],
  ["E11", "Bogo-Indian Defense", "d4 Nf6 c4 e6 Nf3 Bb4+"],
  ["E12", "Queen's Indian Defense", "d4 Nf6 c4 e6 Nf3 b6"],
  ["E20", "Nimzo-Indian Defense", "d4 Nf6 c4 e6 Nc3 Bb4"],
  ["E32", "Nimzo-Indian: Classical", "d4 Nf6 c4 e6 Nc3 Bb4 Qc2"],
  ["E46", "Nimzo-Indian: Rubinstein", "d4 Nf6 c4 e6 Nc3 Bb4 e3"],
  ["E60", "King's Indian Defense", "d4 Nf6 c4 g6"],
  ["E62", "King's Indian: Fianchetto", "d4 Nf6 c4 g6 Nc3 Bg7 Nf3 d6 g3"],
  ["E76", "King's Indian: Four Pawns Attack", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4"],
  ["E80", "King's Indian: Sämisch", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3"],
  ["E90", "King's Indian: Classical", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2"],
];

const SORTED_OPENINGS = OPENINGS.map(([eco, name, line]) => ({
  eco,
  name,
  moves: line.split(" "),
})).sort((a, b) => b.moves.length - a.moves.length);

/**
 * Returns the deepest matching `{ eco, name }` opening for a SAN move list.
 */
export function detectOpening(
  moves: readonly string[] | null | undefined,
): OpeningInfo | null {
  if (!moves || !moves.length) return null;
  for (const entry of SORTED_OPENINGS) {
    if (moves.length < entry.moves.length) continue;
    let matched = true;
    for (let i = 0; i < entry.moves.length; i++) {
      if (moves[i] !== entry.moves[i]) {
        matched = false;
        break;
      }
    }
    if (matched) {
      return { eco: entry.eco, name: entry.name };
    }
  }
  return null;
}
