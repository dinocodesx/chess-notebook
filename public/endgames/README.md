# Chess Notebook Endgame Problem-Solving Database

A curated, engine-validated database of **600 endgame problem-solving positions** formatted for direct import into **Chess Notebook** (`Library packs → Endgames` or `Settings → Import files`).

Every position was validated against the embedded `src/lib/chess.js` engine (0 errors, canonical SAN, unique IDs, deduplicated against `public/puzzles/all-puzzles.txt`).

## Packs

| Pack | File | Problems | Description |
| :--- | :--- | :---: | :--- |
| Pawn Endgames | [`pawn-endgames.txt`](pawn-endgames.txt) | 120 | Opposition, key squares, triangulation, pawn races, breakthroughs |
| Rook Endgames | [`rook-endgames.txt`](rook-endgames.txt) | 120 | Active rooks, cutoffs, skewer checks, technical conversions |
| Bishop & Knight Endgames | [`minor-piece-endgames.txt`](minor-piece-endgames.txt) | 120 | Color complexes, outposts, knight forks, king centralization |
| Queen Endgames | [`queen-endgames.txt`](queen-endgames.txt) | 120 | Perpetual checks, king shelter, passed pawns, forced trades |
| Conversion & Defense | [`complex-endgames.txt`](complex-endgames.txt) | 120 | Quiet winning moves, zugzwang, stalemate/defensive saves, promotion tactics |
| **All Endgames (Master Bundle)** | [`all-endgames.txt`](all-endgames.txt) | **600** | Complete combined database |

## Attribution & Quality

- Sourced from the **Lichess Open Puzzle Database** (CC0 public domain, Stockfish-verified real games, filtered for `popularity >= 88`, `plays >= 150`, multi-move solutions, excluding simple mate-in-1s).
- Ordered by rating ascending within each pack for smooth progression.
