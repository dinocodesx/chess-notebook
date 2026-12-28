export interface LibraryPack {
  id: string;
  name: string;
  count: number;
  file: string;
  side?: "w" | "b" | "both";
  tag?: string;
  idPrefixes?: readonly string[];
}

export const OPENING_PACKS: readonly LibraryPack[] = [
  { id: "all-openings", name: "All Openings (Master Bundle)", side: "both", count: 562, file: "/repertoire/all-openings.txt" },
  { id: "birds-opening", name: "Bird's Opening", side: "w", count: 8, file: "/repertoire/birds-opening.txt" },
  { id: "catalan-opening", name: "Catalan Opening", side: "w", count: 20, file: "/repertoire/catalan-opening.txt" },
  { id: "colle-system", name: "Colle System", side: "w", count: 8, file: "/repertoire/colle-system.txt" },
  { id: "danish-gambit", name: "Danish Gambit", side: "w", count: 19, file: "/repertoire/danish-gambit.txt" },
  { id: "english-opening", name: "English Opening", side: "w", count: 9, file: "/repertoire/english-opening.txt" },
  { id: "evans-gambit", name: "Evans Gambit", side: "w", count: 8, file: "/repertoire/evans-gambit.txt" },
  { id: "four-knights-game", name: "Four Knights Game", side: "w", count: 8, file: "/repertoire/four-knights-game.txt" },
  { id: "giuoco-piano", name: "Giuoco Piano", side: "w", count: 8, file: "/repertoire/giuoco-piano.txt" },
  { id: "italian-game", name: "Italian Game", side: "w", count: 20, file: "/repertoire/italian-game.txt" },
  { id: "kings-gambit", name: "King's Gambit", side: "w", count: 20, file: "/repertoire/kings-gambit.txt" },
  { id: "kings-indian-attack", name: "King's Indian Attack", side: "w", count: 8, file: "/repertoire/kings-indian-attack.txt" },
  { id: "kings-pawn-game", name: "King's Pawn Game", side: "w", count: 8, file: "/repertoire/kings-pawn-game.txt" },
  { id: "london-system", name: "London System", side: "w", count: 20, file: "/repertoire/london-system.txt" },
  { id: "ponziani-opening", name: "Ponziani Opening", side: "w", count: 9, file: "/repertoire/ponziani-opening.txt" },
  { id: "queens-gambit", name: "Queen's Gambit", side: "w", count: 22, file: "/repertoire/queens-gambit.txt" },
  { id: "ruy-lopez", name: "Ruy Lopez", side: "w", count: 22, file: "/repertoire/ruy-lopez.txt" },
  { id: "scotch-game", name: "Scotch Game", side: "w", count: 20, file: "/repertoire/scotch-game.txt" },
  { id: "stonewall-setup", name: "Stonewall Attack", side: "w", count: 8, file: "/repertoire/stonewall-setup.txt" },
  { id: "trompowsky-attack", name: "Trompowsky Attack", side: "w", count: 32, file: "/repertoire/trompowsky-attack.txt" },
  { id: "vienna-game", name: "Vienna Game", side: "w", count: 32, file: "/repertoire/vienna-game.txt" },
  { id: "alekhines-defense", name: "Alekhine's Defense", side: "b", count: 9, file: "/repertoire/alekhines-defense.txt" },
  { id: "benko-gambit", name: "Benko Gambit", side: "b", count: 8, file: "/repertoire/benko-gambit.txt" },
  { id: "benoni-defense", name: "Benoni Defense", side: "b", count: 8, file: "/repertoire/benoni-defense.txt" },
  { id: "bogo-indian-defense", name: "Bogo-Indian Defense", side: "b", count: 8, file: "/repertoire/bogo-indian-defense.txt" },
  { id: "budapest-gambit", name: "Budapest Gambit", side: "b", count: 8, file: "/repertoire/budapest-gambit.txt" },
  { id: "caro-kann-defense", name: "Caro-Kann Defense", side: "b", count: 40, file: "/repertoire/caro-kann-defense.txt" },
  { id: "dutch-defense", name: "Dutch Defense", side: "b", count: 20, file: "/repertoire/dutch-defense.txt" },
  { id: "french-defense", name: "French Defense", side: "b", count: 10, file: "/repertoire/french-defense.txt" },
  { id: "kings-indian-defense", name: "King's Indian Defense", side: "b", count: 10, file: "/repertoire/kings-indian-defense.txt" },
  { id: "modern-defense", name: "Modern Defense", side: "b", count: 8, file: "/repertoire/modern-defense.txt" },
  { id: "nimzo-indian-defense", name: "Nimzo-Indian Defense", side: "b", count: 9, file: "/repertoire/nimzo-indian-defense.txt" },
  { id: "nimzowitsch-defense", name: "Nimzowitsch Defense", side: "b", count: 8, file: "/repertoire/nimzowitsch-defense.txt" },
  { id: "petrovs-defense", name: "Petrov's Defense", side: "b", count: 8, file: "/repertoire/petrovs-defense.txt" },
  { id: "philidors-defense", name: "Philidor's Defense", side: "b", count: 8, file: "/repertoire/philidors-defense.txt" },
  { id: "pirc-defense", name: "Pirc Defense", side: "b", count: 8, file: "/repertoire/pirc-defense.txt" },
  { id: "queens-gambit-declined", name: "Queen's Gambit Declined", side: "b", count: 18, file: "/repertoire/queens-gambit-declined.txt" },
  { id: "scandinavian-defense", name: "Scandinavian Defense", side: "b", count: 8, file: "/repertoire/scandinavian-defense.txt" },
  { id: "sicilian-defense", name: "Sicilian Defense", side: "b", count: 40, file: "/repertoire/sicilian-defense.txt" },
  { id: "slav-defense", name: "Slav Defense", side: "b", count: 9, file: "/repertoire/slav-defense.txt" },
  { id: "wade-defense", name: "Wade Defense", side: "b", count: 8, file: "/repertoire/wade-defense.txt" },
];

export const PUZZLE_PACKS: readonly LibraryPack[] = [
  { id: "all-puzzles", name: "All Puzzles & Studies (Master Bundle)", tag: "All", count: 1282, file: "/puzzles/all-puzzles.txt", idPrefixes: ["puz-", "cls-"] },
  { id: "mate-in-1", name: "Checkmate: Mate in 1", tag: "444–2128", count: 150, file: "/puzzles/mate-in-1.txt", idPrefixes: ["puz-m1-"] },
  { id: "mate-in-2", name: "Checkmate: Mate in 2", tag: "400–1953", count: 160, file: "/puzzles/mate-in-2.txt", idPrefixes: ["puz-m2-"] },
  { id: "mate-in-3-plus", name: "Checkmate: Mate in 3+", tag: "538–2661", count: 130, file: "/puzzles/mate-in-3-plus.txt", idPrefixes: ["puz-m3p-"] },
  { id: "checkmate-patterns", name: "Checkmate Patterns", tag: "18 patterns", count: 146, file: "/puzzles/checkmate-patterns.txt", idPrefixes: ["puz-pat-"] },
  { id: "multi-variation-mates", name: "Multi-Variation Forced Mates", tag: "Proved branches", count: 100, file: "/puzzles/multi-variation-mates.txt", idPrefixes: ["puz-mv-"] },
  { id: "best-move-tactics", name: "Best-Move Tactics", tag: "17 motifs", count: 250, file: "/puzzles/best-move-tactics.txt", idPrefixes: ["puz-tac-"] },
  { id: "crushing-attacks", name: "Crushing Attacks & Master Tactics", tag: "615–2618", count: 130, file: "/puzzles/crushing-attacks.txt", idPrefixes: ["puz-atk-"] },
  { id: "endgame-puzzles", name: "Endgame Puzzles", tag: "405–2843", count: 200, file: "/puzzles/endgame-puzzles.txt", idPrefixes: ["puz-end-"] },
  { id: "classic-studies", name: "Classic Endgame Studies", tag: "Saavedra, Réti, etc.", count: 16, file: "/puzzles/classic-studies.txt", idPrefixes: ["cls-"] },
];

export const MIDDLEGAME_PACKS: readonly LibraryPack[] = [
  { id: "all-middlegames", name: "All Middlegames (Master Bundle)", tag: "All", count: 600, file: "/middlegames/all-middlegames.txt", idPrefixes: ["mg-"] },
  { id: "positional-plans", name: "Middlegame: Positional Plans", tag: "Quiet moves & zugzwang", count: 120, file: "/middlegames/positional-plans.txt", idPrefixes: ["mg-pos-"] },
  { id: "central-breakthroughs", name: "Middlegame: Central Breakthroughs", tag: "Breaks & clearance", count: 120, file: "/middlegames/central-breakthroughs.txt", idPrefixes: ["mg-brk-"] },
  { id: "kingside-attacks", name: "Middlegame: Kingside Attacks", tag: "Attacks & sacrifices", count: 120, file: "/middlegames/kingside-attacks.txt", idPrefixes: ["mg-atk-"] },
  { id: "piece-tactics", name: "Middlegame: Piece Tactics", tag: "Pins, forks & deflections", count: 120, file: "/middlegames/piece-tactics.txt", idPrefixes: ["mg-tac-"] },
  { id: "attack-and-defense", name: "Middlegame: Attack & Defense", tag: "Intermezzo & saves", count: 120, file: "/middlegames/attack-and-defense.txt", idPrefixes: ["mg-def-"] },
];

export const ENDGAME_PACKS: readonly LibraryPack[] = [
  { id: "all-endgames", name: "All Endgames (Master Bundle)", tag: "All", count: 600, file: "/endgames/all-endgames.txt", idPrefixes: ["eg-"] },
  { id: "pawn-endgames", name: "Endgame: Pawn Endgames", tag: "Opposition & races", count: 120, file: "/endgames/pawn-endgames.txt", idPrefixes: ["eg-pwn-"] },
  { id: "rook-endgames", name: "Endgame: Rook Endgames", tag: "Activity & cutoffs", count: 120, file: "/endgames/rook-endgames.txt", idPrefixes: ["eg-rk-"] },
  { id: "minor-piece-endgames", name: "Endgame: Bishop & Knight Endgames", tag: "Minor pieces", count: 120, file: "/endgames/minor-piece-endgames.txt", idPrefixes: ["eg-min-"] },
  { id: "queen-endgames", name: "Endgame: Queen Endgames", tag: "Checks & trades", count: 120, file: "/endgames/queen-endgames.txt", idPrefixes: ["eg-qn-"] },
  { id: "complex-endgames", name: "Endgame: Conversion & Defense", tag: "Zugzwang & promotion", count: 120, file: "/endgames/complex-endgames.txt", idPrefixes: ["eg-cmp-"] },
];

export const CLASSIC_GAME_PACKS: readonly LibraryPack[] = [
  { id: "all-games", name: "All Classic & Modern Games (Master Bundle)", tag: "1844–2026", count: 541, file: "/games/all-games.txt", idPrefixes: ["gm-", "wc-", "el-"] },
  { id: "immortal-classics", name: "Immortal & Classic Brilliancies", tag: "Morphy, Anderssen, Capablanca…", count: 66, file: "/games/immortal-classics.txt", idPrefixes: ["gm-imm-", "gm-mst-"] },
  { id: "fischer-and-tal", name: "Fischer & Tal Masterpieces", tag: "My 60 & Tal's Life", count: 116, file: "/games/fischer-and-tal.txt", idPrefixes: ["gm-fis-", "gm-tal-"] },
  { id: "kasparov", name: "Garry Kasparov Masterpieces", tag: "1985–2001", count: 60, file: "/games/kasparov.txt", idPrefixes: ["gm-kas-"] },
  { id: "anand", name: "Viswanathan Anand Masterpieces", tag: "1991–2025", count: 60, file: "/games/anand.txt", idPrefixes: ["gm-ana-"] },
  { id: "carlsen", name: "Magnus Carlsen Masterpieces", tag: "2013–2026", count: 60, file: "/games/carlsen.txt", idPrefixes: ["gm-car-"] },
  { id: "world-championships", name: "World Championship Matches (1927–2008)", tag: "Classic WC", count: 68, file: "/games/world-championships.txt", idPrefixes: ["wc-27-", "wc-60-", "wc-72-", "wc-85-", "wc-00-", "wc-08-"] },
  { id: "modern-world-championships", name: "World Championship Matches (2010–2026)", tag: "Anand, Carlsen, Ding, Gukesh, Sindarov", count: 46, file: "/games/modern-world-championships.txt", idPrefixes: ["wc-10-", "wc-12-", "wc-13-", "wc-14-", "wc-16-", "wc-18-", "wc-21-", "wc-23-", "wc-24-", "wc-26-"] },
  { id: "modern-elite-2024-2026", name: "Elite Games 2024–2026 (Super-Tournaments)", tag: "Candidates, Norway Chess, Tata Steel", count: 92, file: "/games/modern-elite-2024-2026.txt", idPrefixes: ["el-"] },
];
