# Chess Notebook Puzzle & Endgame Database

A curated, mathematically verified database of **1282 puzzles & endgame studies** (**1729 total solution & defense lines**) formatted for direct import into **Chess Notebook** (`index.html` or the React app in `chess-notebook/`).

Every puzzle FEN, move, and mating branch was verified against the exact `Chess` engine embedded in `index.html` (0 errors, canonical SAN, unique IDs). All checkmate puzzles — including every defense branch inside **Mate in 2** and **Multi-Variation Forced Mates** — are **mathematically proved** to end in `in_checkmate() === true`.

## How to Import

1. Open Chess Notebook (`index.html` or `chess-notebook`).
2. Go to **Settings → Data and backup → Import files**.
3. Choose either:
   - [`all-puzzles.txt`](all-puzzles.txt) (**1061.9 KB**, all 1282 puzzles & studies), or
   - any individual pack below (multi-file import is supported).

> Tip: Browser `localStorage` typically caps around ~5 MB per origin. `all-puzzles.txt` (~1.04 MB) + `repertoire/all-openings.txt` (~0.48 MB) fit comfortably together!

## Puzzle Packs

| Pack | File | Puzzles | Total Lines | Rating Range | Size | Description |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Checkmate: Mate in 1 | [`mate-in-1.txt`](mate-in-1.txt) | 150 | 150 | 444–2128 | 115.1 KB | 150 direct, pattern, and double-check mates in one move |
| Checkmate: Mate in 2 | [`mate-in-2.txt`](mate-in-2.txt) | 160 | 276 | 400–1953 | 122.5 KB | Forced mates in two with proved legal defense branches |
| Checkmate: Mate in 3+ | [`mate-in-3-plus.txt`](mate-in-3-plus.txt) | 130 | 188 | 538–2661 | 114.4 KB | Deep forcing checkmates in 3, 4, and 5 moves |
| Checkmate Patterns | [`checkmate-patterns.txt`](checkmate-patterns.txt) | 146 | 163 | 399–1952 | 127.8 KB | 18 iconic named mating patterns (Smothered, Arabian, Anastasia, Opera, Boden, Hook, etc.) |
| Multi-Variation Forced Mates | [`multi-variation-mates.txt`](multi-variation-mates.txt) | 100 | 350 | 449–2209 | 92.3 KB | Multi-branch forced checkmates proved against every legal defense |
| Best-Move Tactics | [`best-move-tactics.txt`](best-move-tactics.txt) | 250 | 250 | 506–3049 | 205.6 KB | 17 tactical motifs: fork, pin, skewer, discovered attack, deflection, sacrifice, quiet move, zugzwang, etc. |
| Crushing Attacks & Master Tactics | [`crushing-attacks.txt`](crushing-attacks.txt) | 130 | 130 | 615–2618 | 110.9 KB | GM clashes, kingside/queenside attacks, exposed king, f2/f7 breakthroughs & defensive saves |
| Endgame Puzzles | [`endgame-puzzles.txt`](endgame-puzzles.txt) | 200 | 200 | 405–2843 | 159.3 KB | Rook, pawn, bishop, queen, knight, and queen+rook endgames |
| Classic Endgame Studies | [`classic-studies.txt`](classic-studies.txt) | 16 | 22 | 831–1921 | 14.4 KB | Saavedra, Réti, Lucena, Philidor, Key Squares, plus master zugzwang & underpromotion studies |
| **All Puzzles (Master Bundle)** | [`all-puzzles.txt`](all-puzzles.txt) | **1282** | **1729** | **All tiers** | **1061.9 KB** | Complete combined database |

## Attribution & Data Quality

- Sourced from the **Lichess Open Puzzle Database** (CC0 public domain, Stockfish-verified real games, filtered for high community popularity `≥ 85–88` and play count `≥ 150`), plus classic endgame studies (*Saavedra*, *Réti*, *Lucena*, *Philidor*, *Key Squares & Opposition*).
- Every `notes` entry uses the practical `Approach:` + `What to keep in mind:` coaching structure explaining the opponent’s blunder, tactical motif, key calculation checks, and alternative defenses — with zero `Line 1 (main line):` headings.
- Use Chess Notebook’s **Phase** filter (**Puzzle** vs **Endgame**) and **Practise all** inside any category to drill continuously.
