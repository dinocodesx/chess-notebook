# Chess Notebook Middlegame Problem-Solving Database

A curated, engine-validated database of **600 middlegame problem-solving positions** formatted for direct import into **Chess Notebook** (`Library packs → Middlegames` or `Settings → Import files`).

Every position was validated against the embedded `src/lib/chess.js` engine (0 errors, canonical SAN, unique IDs, deduplicated against `public/puzzles/all-puzzles.txt`).

## Packs

| Pack | File | Problems | Description |
| :--- | :--- | :---: | :--- |
| Positional Plans | [`positional-plans.txt`](positional-plans.txt) | 120 | Quiet moves, zugzwang, trapped pieces, prophylaxis |
| Central Breakthroughs | [`central-breakthroughs.txt`](central-breakthroughs.txt) | 120 | Advanced pawns, clearance, interference, central breaks |
| Kingside Attacks | [`kingside-attacks.txt`](kingside-attacks.txt) | 120 | Kingside attacks, exposed king, sacrifices |
| Piece Tactics | [`piece-tactics.txt`](piece-tactics.txt) | 120 | Deflection, attraction, discovered attack, pin, skewer, fork, x-ray |
| Attack & Defense | [`attack-and-defense.txt`](attack-and-defense.txt) | 120 | Defensive resources, intermezzo (zwischenzug), equality saves, double check |
| **All Middlegames (Master Bundle)** | [`all-middlegames.txt`](all-middlegames.txt) | **600** | Complete combined database |

## Attribution & Quality

- Sourced from the **Lichess Open Puzzle Database** (CC0 public domain, Stockfish-verified real games, filtered for `popularity >= 88`, `plays >= 150`, multi-move solutions, excluding simple mate-in-1s).
- Ordered by rating ascending within each pack for smooth progression.
