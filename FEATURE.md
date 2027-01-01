# Chesstard — Feature Guide

**Chesstard** is an offline-first chess study, repertoire notebook, game analysis, and Stockfish training workspace built with React, TypeScript, Vite, Tailwind CSS, and single-threaded **Stockfish 19 WASM**.

> [!NOTE]
> Everything runs locally in your browser. Your notebook, accounts, settings, bot games, progress, and Stockfish 19 WASM (~1.8 MB, downloaded lazily on first use) work offline after loading once.

---

## Table of Contents

- [1. Notebook & Study Workspace](#1-notebook--study-workspace)
- [2. Curated Library Packs](#2-curated-library-packs)
- [3. Play vs Bots (Stockfish 19 WASM)](#3-play-vs-bots-stockfish-19-wasm)
- [4. Training Modes](#4-training-modes)
- [5. Analysis & Utilities](#5-analysis--utilities)
- [6. Stats, Scouting & Opening Tree](#6-stats-scouting--opening-tree)
- [7. Search, Accounts & Customization](#7-search-accounts--customization)
- [8. Offline Support, Data & Backup](#8-offline-support-data--backup)
- [9. Keyboard Shortcuts](#9-keyboard-shortcuts)

---

## 1. Notebook & Study Workspace

Organize your own openings, games, middlegames, endgames, and puzzles in one searchable workspace.

### Organization & Navigation
- **Five sections**: `Games`, `Opening`, `Middlegame`, `Endgame`, and `Puzzle`.
- **List & Grid views**: Toggle between compact list rows and 3-column grid cards (persisted across sessions).
- **Tags & Metadata**: Add up to 12 tags per variation, filter by tag chip, and store player names, country flags, venue/place, and year.
- **Smart Search**: Filter entries by group name, variation name, notes, player/event metadata, tags, or **PGN move sequences** (e.g. `1. e4 c6 2. d4`).
- **Bulk Actions**: Multi-select rows (with `Shift`-click range selection) to export or delete multiple entries at once, with an **Undo** toast for accidental deletions.
- **Pinned Games**: Pin up to **16** groups to the sidebar and reorder or unpin them from the sidebar or Settings.
- **Bookmarks**: Star/bookmark individual variations and view them in a dedicated **Bookmarks** filter.
- **Group Pages & `GUIDE.md` Study Guides**: Every group has a variation list plus a built-in or custom Markdown guide (`GUIDE.md`) supporting headings, tables, alerts, images/SVGs, split-pane preview, and clickable variation/study/practice links.

### Three Interactive Board Modes

| Mode | Purpose | Highlights |
| --- | --- | --- |
| **Practise** | Drill saved lines from memory | Play as White, Black, or both; supports multi-variation/branch drills (**Practise all**); configurable opponent reply speed (`Fast` / `Normal` / `Slow`); optional hints; wrong-move retry or show-answer mode; temporary scratch arrows/highlights; progress bar and wrong-move counter. |
| **Study** | Walk through and annotate lines | Step through moves freely, switch between saved branches, view next-move arrows, draw persistent arrows/square highlights (Orange, Red, Green), edit per-move notes, and expand/collapse game notes. |
| **Edit** | Record and manage lines | Tap or drag pieces to record moves, create branch variations automatically, promote any branch to the main line, delete from a chosen move, apply FEN/PGN directly, launch the visual FEN builder, edit metadata/tags, and **Save** or **Save as new**. |

### Board & Study Utilities
- **Flip board**, **Copy FEN**, **Export PGN**, and **Print PDF** (opens a printable study sheet).
- **Opening detection**: Displays the detected ECO code and opening name for standard starting positions.
- **Blindfold modes**: `Off`, `Fade`, or `Hidden` pieces during Study, Practice, Edit, or Bot games.
- **Quick Stockfish Check**: Run a depth-12 **Check move** evaluation directly inside PlayView.
- **Jump straight to other tools**: Launch **Analyze** or **vs Bot** directly from the current board position.
- **Player bars & captures**: Live captured pieces and material advantage display above and below the board.

---

## 2. Curated Library Packs

Load ready-made, offline-friendly packs into your notebook directly from **Library packs**. Duplicate entries are detected automatically on import.

| Category | Packs | Contents |
| --- | --- | --- |
| **Openings** | 41 packs | 562-line Master Bundle plus dedicated White and Black opening packs (Ruy Lopez, Italian, London, Queen's Gambit, Catalan, Vienna, Trompowsky, Sicilian, Caro-Kann, French, King's Indian, Nimzo-Indian, Slav, and more). |
| **Puzzles & Classic Studies** | 10 packs | 1,282 puzzles & studies: Mate in 1, Mate in 2, Mate in 3+, Checkmate Patterns (18 patterns), Multi-Variation Forced Mates, Best-Move Tactics (17 motifs), Crushing Attacks, Endgame Puzzles, and Classic Endgame Studies (Saavedra, Réti, etc.). |
| **Middlegames** | 6 packs | 600 positions: Positional Plans, Central Breakthroughs, Kingside Attacks, Piece Tactics, and Attack & Defense. |
| **Endgames** | 6 packs | 600 positions: Pawn, Rook, Bishop & Knight, Queen, and Conversion & Defense endgames. |
| **Classic & Modern Games** | 9 packs | 541 games (1844–2026): Immortal & Classic Brilliancies, Fischer & Tal, Kasparov, Anand, Carlsen, World Championships (1927–2008 & 2010–2026), and Elite Super-Tournaments (2024–2026). |

---

## 3. Play vs Bots (Stockfish 19 WASM)

Play offline against a calibrated roster of **12 personality bots** spanning **1000–3500 Elo**, plus an adaptive **Nemesis** opponent.

### Bot Roster & Strength Calibration

| Tier | Bots | Engine Behavior |
| --- | --- | --- |
| **Beginner** (1000–1200) | Pip (1000), Milo (1200) | Shallow depth with human-like inaccuracy, blunder, and random move sampling. |
| **Casual – Super GM** (1400–2800) | Clara (1400), Leo (1600), Nina (1800), Omar (2000), Vera (2200), Henrik (2400), Sara (2600), Viktor (2800) | Stockfish's calibrated `UCI_LimitStrength` / `UCI_Elo` with distinct personality opening books (gambit, classical, sharp, solid). |
| **Engine** (3200–3500) | Apex (3200), Stockfish Max (3500) | Uncapped single-threaded Stockfish 19 lite WASM with deeper think time. |

### Gameplay Features
- **Adaptive Nemesis**: Tracks a personal Nemesis Elo that adjusts automatically after Nemesis matches.
- **Time Controls**: `Unlimited`, `3 + 2 (Blitz)`, `5 + 0 (Blitz)`, `10 + 0 (Rapid)`, and `15 + 10 (Rapid)`.
- **Chess960**: Generate and play Fischer Random starting positions.
- **Custom Start Positions**: Launch a bot game from any position in your notebook, Analyze view, or FEN Builder.
- **In-Game Tools**: Premoves, takeback, resign, rematch, Stockfish move hints, plain-English coach move explanations, and blindfold modes.
- **Bot Game Archive**: Automatically saves finished games with PGN, result, time control, and date; review stats or save any game to your notebook.

---

## 4. Training Modes

### Endgame Sparring Arena
- **Weekly Rotation**: Delivers 12 fresh challenges every Monday with a live countdown timer to the weekly reset (drawn from 24 curated theoretical endgames such as Lucena, Philidor, and K+P opposition plus your notebook endgames).
- **Full Catalog**: Filter by category and track attempts, completions, best move counts, and last result against Stockfish.

### Puzzle Rush & Woodpecker Method
- **Puzzle Rush**: Solve puzzles from your notebook in `3m`, `5m`, or `Survival` (3-strike) formats with theme and difficulty filters, strike tracking, run history, local puzzle rating, and best score.
- **Woodpecker Method**: Lock a fixed set of puzzles and repeat them across timed cycles while tracking accuracy and elapsed time per cycle.

### Guess the Move
- Step through saved/classic games and try to match the master move on each turn with optional hints, streak tracking, and exact-match scoring.

### Board Vision & Coordinates (5 Drills)
1. **Coordinates** — 60-second square identification trainer with White, Black, or Random orientation, optional hidden labels, streak, and best score.
2. **Square Color** — Rapid Light vs. Dark square quiz with score and streak.
3. **Hanging** — Identify whether highlighted pieces from real positions are hanging/under-defended (Attackers vs. Defenders).
4. **Knight Path** — Navigate a knight to a target square and compare against the shortest optimal path.
5. **Visualize** — Blind visualization quiz asking about a piece location or check status after a short sequence of moves.

---

## 5. Analysis & Utilities

### Analyze View (Local Stockfish 19)
- **Review PGN**:
  - Full move-by-move local Stockfish 19 evaluation with customizable depth and live progress bar.
  - Evaluation bar, move classification badges, accuracy summary card, and clock chart (when games include clock tags).
  - Filter to critical/bad moves, explore inline **"what if"** alternate lines with multi-PV engine output, and use the **Retry mistakes** trainer.
  - Save mistakes directly as puzzles (`review-mistake` theme) and export **annotated PGN** files.
- **Explore / FEN**:
  - Live multi-PV analysis, custom depth, interactive move exploration, attack heatmap overlay, and Chess960 position generation.
- **Online Import & Opt-in Lookups**:
  - Fetch games directly from **Chess.com** or **Lichess** usernames via the Online Import drawer.
  - Opt-in **Lichess Masters Opening Explorer** and **Syzygy Tablebase** lookups, cached locally for offline reuse.
- **Notebook Explorer**: Cross-references the current position against your own saved notebook lines.

### Import PGN
- Paste PGN text or upload one or more `.pgn` files (Chess.com, Lichess, or standard PGN).
- Automatically imports side lines in parentheses, comments, and board arrows/highlights, with toggles for each, section/side/name overrides, live preview counts, and duplicate detection.

### Position to FEN Builder
- Visual board editor supporting click-to-place, piece dragging, erasing, flipping, standard/empty/kings-only presets, side to move, castling rights, and valid en passant squares.
- Real-time FEN validation, clipboard copy, direct open into notebook, **Analyze**, or **vs Bot**.

---

## 6. Stats, Scouting & Opening Tree

- **Overview Tab**:
  - Daily streak and best streak, daily practice goal progress bar, and a **52-week activity heatmap**.
  - Bot win rate and recent **Elo faced** chart, Nemesis Elo (and best win), Puzzle rating & Rush best, and notebook breakdown by section.
- **Scouting Tab**:
  - Total analyzed games, average accuracy, blunders per game (including `<60s` time-trouble blunders), phase accuracy (Opening / Middlegame / Endgame), inaccuracies & mistakes per game, White vs. Black record/accuracy splits, **Best Openings** vs. **Needs Work**, and focus recommendations.
- **Opening Tree Tab**:
  - Interactive personal opening explorer built from your saved games (with toggle to include Opening repertoire lines), filterable by White, Black, or both.

---

## 7. Search, Accounts & Customization

### Command / Search Palette
- Press `Ctrl+/` (or `Cmd+/` on macOS) anywhere to jump quickly to pages, tools, actions, pinned games, individual variations (including PGN move search), and Library packs.

### Local Multi-Account System
- Create multiple private accounts stored locally on the device, each with its own notebook, settings, bot archive, stats, guides, and progress.
- Passwords are protected with **salted PBKDF2-SHA256** hashing.
- Includes one-time **Recovery Key** generation/regeneration, password reset via recovery key, password change, and optional legacy data import when signing up.

### Modular Tool Plugins
Enable or disable any optional tool from **Settings → Tool plugins**:
- *Play & Training*: `Play vs Bots`, `Endgames`, `Puzzle Rush`, `Guess the Move`, `Coordinates`.
- *Analysis & Utilities*: `Analyze`, `Stats`, `Import PGN`, `Position to FEN`.

### Personalization
- **Appearance**: Theme (`Match device`, `Light`, `Dark`) and customizable **Accent color** with live validation and reset.
- **Board**: Colors (`Brown`, `Blue`, `Green`), piece styles (`Classic`, `Neo`, `Minimal`), `a–h / 1–8` labels, last-move highlight, move dots, and piece sliding animation.
- **Sound**: Offline Web Audio synthesizer with toggle and three sound packs (`Classic`, `Wood`, `Retro`).
- **Goals & Practice**: Daily practice goal (`5` / `10` / `20` activities/day), hints toggle, opponent reply speed (`Fast` / `Normal` / `Slow`), wrong-move behavior (`Retry` / `Show answer`), default new-game side/section, and backup reminder cadence (`Weekly` / `Monthly` / `Never`).

---

## 8. Offline Support, Data & Backup

- **PWA Service Worker**: Precaches app shell and hashed assets, caches guides network-first, and serves Stockfish WASM lazily on first use. Displays an in-app update toast when a new build is ready.
- **Storage Telemetry**: Settings displays approximate notebook size, variation count, and browser storage quota usage.
- **Export & Import**: Export all data as a Chesstard backup (`.txt`) or full `.pgn`, and import backups or PGN files anytime.
- **Safety Controls**: Double-confirm danger buttons for **Delete all games** and **Clear all data**, plus an Undo toast for notebook deletions.

---

## 9. Keyboard Shortcuts

### Global (outside board views and text inputs)
| Shortcut | Action |
| --- | --- |
| `Ctrl + /` or `Cmd + /` | Open / close the Command & Search Palette |
| `/` | Focus sidebar search (opens drawer on mobile) |
| `[` | Toggle the sidebar |

### PlayView (Practise / Study / Edit)
| Shortcut | Action |
| --- | --- |
| `←` / `→` | Previous / next move |
| `↑` or `Home` | First move |
| `↓` or `End` | Latest move |
| `f` | Flip board |
| `h` | Show hint (Practice mode, when hints are enabled) |
| `r` | Restart line (Practice mode) |
| `n` | Next variation in drill/branches (Practice mode) |
| `c` | Copy current position FEN |
