import type { ChessColor } from "../../types";
import Chess, { type ChessInstance } from "../chess/chess.js";

const PIECE_UNICODE: Record<string, string> = {
  wp: "♙",
  wn: "♘",
  wb: "♗",
  wr: "♖",
  wq: "♕",
  wk: "♔",
  bp: "♟",
  bn: "♞",
  bb: "♝",
  br: "♜",
  bq: "♛",
  bk: "♚",
};

function escapeHtml(str: string | undefined): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderMiniBoardSvg(fen: string, flipped = false): string {
  let chess: ChessInstance;
  try {
    chess = fen ? new Chess(fen) : new Chess();
  } catch {
    chess = new Chess();
  }
  const board = chess.board();
  const cell = 32;
  const parts: string[] = [];
  for (let i = 0; i < 64; i++) {
    const r = Math.floor(i / 8);
    const f = i % 8;
    const br = flipped ? 7 - r : r;
    const bf = flipped ? 7 - f : f;
    const light = (br + bf) % 2 === 0;
    const fill = light ? "#e9d8c0" : "#9c755a";
    parts.push(
      `<rect x="${f * cell}" y="${r * cell}" width="${cell}" height="${cell}" fill="${fill}" />`,
    );
    const p = board[br][bf];
    if (p) {
      parts.push(
        `<text x="${f * cell + cell / 2}" y="${r * cell + cell * 0.76}" font-size="24" text-anchor="middle" fill="${p.color === "w" ? "#fff" : "#111"}" stroke="${p.color === "w" ? "#222" : "none"}" stroke-width="0.6">${PIECE_UNICODE[p.color + p.type] || ""}</text>`,
      );
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${cell * 8}" height="${cell * 8}" viewBox="0 0 ${cell * 8} ${cell * 8}" style="border:1px solid #333;border-radius:4px;">${parts.join("")}</svg>`;
}

export interface PrintableStudySheetOptions {
  title: string;
  fen?: string;
  moves: readonly string[];
  notes?: string;
  flipped?: boolean;
  meta?: string;
}

/**
 * Opens a clean, print-ready study sheet with board diagram, moves, and notes.
 * Users can print directly or choose "Save as PDF".
 */
export function openPrintableStudySheet({
  title,
  fen,
  moves,
  notes,
  flipped,
  meta,
}: PrintableStudySheetOptions): boolean {
  const startBoard = fen ? new Chess(fen) : new Chess();
  const startTurn: ChessColor = startBoard.turn();
  const startNum = parseInt(startBoard.fen().split(" ")[5] || "1", 10) || 1;

  let turn: ChessColor = startTurn;
  let num = startNum;
  const moveTokens: string[] = [];
  for (let i = 0; i < moves.length; i++) {
    if (turn === "w") {
      moveTokens.push(`<strong>${num}.</strong> ${escapeHtml(moves[i])}`);
      turn = "b";
    } else {
      moveTokens.push(
        i === 0
          ? `<strong>${num}...</strong> ${escapeHtml(moves[i])}`
          : escapeHtml(moves[i]),
      );
      turn = "w";
      num++;
    }
  }

  const endBoard = fen ? new Chess(fen) : new Chess();
  for (const m of moves) {
    if (!endBoard.move(m)) break;
  }

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} — Study Sheet</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #111; max-width: 780px; margin: 32px auto; padding: 0 24px; line-height: 1.55; }
    h1 { font-size: 24px; margin: 0 0 4px; }
    .meta { color: #555; font-size: 13px; margin-bottom: 20px; }
    .boards { display: flex; gap: 28px; flex-wrap: wrap; margin: 20px 0; }
    .board-card { text-align: center; }
    .board-label { font-size: 12px; color: #555; margin-top: 6px; }
    .moves { background: #f4f4f4; border: 1px solid #ddd; border-radius: 6px; padding: 14px 16px; font-size: 14px; }
    .notes { margin-top: 20px; white-space: pre-wrap; border-left: 3px solid #629924; padding-left: 14px; font-size: 14px; }
    @media print { .no-print { display: none; } body { margin: 12px auto; } }
    .no-print { margin-bottom: 20px; }
    button { padding: 8px 14px; border-radius: 6px; border: 1px solid #333; background: #111; color: #fff; cursor: pointer; font-size: 13px; }
  </style>
</head>
<body>
  <div class="no-print"><button onclick="window.print()">Print / Save as PDF</button></div>
  <h1>${escapeHtml(title)}</h1>
  ${meta ? `<div class="meta">${escapeHtml(meta)}</div>` : ""}
  <div class="boards">
    <div class="board-card">
      ${renderMiniBoardSvg(fen || "", flipped)}
      <div class="board-label">Start position</div>
    </div>
    ${
      moves.length > 0
        ? `<div class="board-card">
            ${renderMiniBoardSvg(endBoard.fen(), flipped)}
            <div class="board-label">Final position (after ${moves.length} plies)</div>
          </div>`
        : ""
    }
  </div>
  ${moves.length ? `<div class="moves">${moveTokens.join(" ")}</div>` : ""}
  ${notes ? `<div class="notes">${escapeHtml(notes)}</div>` : ""}
</body>
</html>`;

  const w = window.open("", "_blank", "width=880,height=720");
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  return true;
}
