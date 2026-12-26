# Chess Notebook (React + Vite + Tailwind)

React conversion of `../index.html` using **Vite**, **React**, **Tailwind CSS**, and **pnpm**.
The original `../index.html` file is untouched.

## Scripts

```bash
pnpm install
pnpm dev       # Start local dev server
pnpm build     # Build production bundle to dist/
pnpm preview   # Preview production build
```

## Structure

- `src/lib/chess.js` — Embedded `chess.js` engine (identical to original `index.html`)
- `src/lib/constants.js` — Theme/board palettes, settings schema, phases, piece values
- `src/lib/chessUtils.js` — Move parsing, FEN validation, branching tree, captured pieces
- `src/lib/storage.js` — `localStorage` persistence (`notebook`, `settings`, `backupAt`, `exportedAt`), export, and multi-file import with deduplication
- `src/components/Board.jsx` — Interactive 8×8 board with drag-and-drop, arrow/highlight marks, sliding animations, hints, and checkmate overlay
- `src/components/HomeView.jsx` — Search, phase filter, grouped variations, inline rename, multi-select, and **Practise all**
- `src/components/PlayView.jsx` — Practise, Study, and Edit modes with branching tree, move list, marks toolbar, editor form, and keyboard shortcuts (`←`, `→`, `f`)
- `src/components/SettingsView.jsx` — Appearance, Board, Practice, Defaults, Backup reminder, Export/Multi-file Import, and Danger zone
- `src/components/PieceIcon.jsx`, `CapturedPieces.jsx`, `PromotionDialog.jsx`, `DangerButton.jsx`, `MoreMenu.jsx`, `Toasts.jsx`
