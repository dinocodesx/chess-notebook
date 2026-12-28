# Chesstard

Offline-first chess study, analysis, repertoire training, and Stockfish bot app built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, and **Stockfish 19 WASM**.

## Scripts

```bash
pnpm install
pnpm dev       # Start local dev server
pnpm typecheck # Run TypeScript type checking
pnpm build     # Build production bundle to dist/
pnpm preview   # Preview production build
```

## Architecture

```text
src/
├── App.tsx                         # Root state, routing & account lifecycle
├── main.tsx                        # App bootstrap & service worker registration
├── types.ts                        # Shared domain & UI TypeScript types
├── styles.css                      # Theme tokens (#111111 / #eeeeee), board & layout CSS
├── hooks/
│   └── useStockfish.ts             # Lazy Stockfish Web Worker lifecycle & cancellation
├── lib/
│   ├── constants.ts                # Theme palettes, settings schema, phases, piece values
│   ├── sound.ts                    # Offline Web Audio sound engine (Classic / Wood / Retro)
│   ├── browserUtils.ts             # Shared clipboard, download, shuffle & storage helpers
│   ├── chess/                      # Chess rules (chess.js + .d.ts), Chess960, FEN, ECO detection, coach notes, explorer trie
│   ├── engine/                     # Stockfish UCI worker wrapper & move evaluation/badges
│   ├── bots/                       # 1000–3500 Elo bot roster, adaptive Nemesis & game archive
│   ├── pgn/                        # PGN import/export, annotated PGN, online lookup & PDF print sheet
│   ├── storage/                    # Local accounts, IndexedDB, localStorage, SRS review & activity streaks
│   └── data/                       # Countries, theoretical endgames & library pack catalog
└── components/
    ├── ui/                         # Shared primitives (BackButton, DangerButton, MoreMenu, Toasts, etc.)
    ├── layout/                     # Sidebar navigation shell
    ├── chess/                      # Reusable chess UI (Board, EvalBar, MoveList, OpeningBadge, etc.)
    ├── play/                       # Study, Practise & Edit views (PlayView, PlayControls, GameEditForm)
    ├── analyze/                    # PGN Review & FEN Analysis (AnalyzeView, PgnReviewPanel, etc.)
    ├── bots/                       # Play vs Bots & past game archive
    ├── training/                   # Puzzle Rush, Coordinates, Endgames & Guess the Move
    └── views/                      # Home list/grid, Group subpage, Library, Stats, Settings, Auth, Tools
```

`public/stockfish/` holds the single-threaded lite Stockfish 19 WASM build (~1.8 MB) and its GPLv3 license (`LICENSE.txt`). It is excluded from the initial service-worker precache so it downloads lazily on first use and caches offline afterward.
