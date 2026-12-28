import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ChessInstance, VerboseMove } from "../../lib/chess/chess.js";
import type {
  AttackHeatmap,
  Mark,
  MarkColorIndex,
  MateMeta,
  PlayMode,
  PremoveState,
  Settings,
} from "../../types";
import { MARK_COLORS } from "../../lib/constants";
import CheckmateDialog from "./CheckmateDialog";
import PieceIcon from "./PieceIcon";

const FILES = "abcdefgh";

interface ArrowOverlayProps {
  marks: readonly Mark[];
  flipped: boolean;
}

function ArrowOverlay({ marks, flipped }: ArrowOverlayProps) {
  const arrows = marks.filter((m) => m[0] !== m[1]);
  if (!arrows.length) return null;

  const xy = (sq: string): [number, number] => {
    const f = sq.charCodeAt(0) - 97;
    const r = 8 - +sq[1];
    return flipped ? [7.5 - f, 7.5 - r] : [f + 0.5, r + 0.5];
  };

  return (
    <svg
      className="pointer-events-none absolute inset-0 z-[2] h-full w-full"
      viewBox="0 0 8 8"
      aria-hidden="true"
    >
      {arrows.map(([a, b, c], idx) => {
        const s = xy(a);
        const e = xy(b);
        const dx = e[0] - s[0];
        const dy = e[1] - s[1];
        const pts: Array<[number, number]> = [s];
        if (Math.abs(dx * dy) === 2) {
          pts.push(Math.abs(dx) > Math.abs(dy) ? [e[0], s[1]] : [s[0], e[1]]);
        }
        const p = pts[pts.length - 1];
        const n = Math.hypot(e[0] - p[0], e[1] - p[1]);
        const ux = (e[0] - p[0]) / n;
        const uy = (e[1] - p[1]) / n;
        const bx = e[0] - ux * 0.4;
        const by = e[1] - uy * 0.4;
        pts.push([bx, by]);
        const headPts: Array<[number, number]> = [
          e,
          [bx - uy * 0.28, by + ux * 0.28],
          [bx + uy * 0.28, by - ux * 0.28],
        ];
        return (
          <g key={`${a}-${b}-${idx}`} opacity=".85">
            <polyline
              fill="none"
              stroke={MARK_COLORS[c]}
              strokeWidth=".18"
              points={pts.map((pt) => pt.join(",")).join(" ")}
            />
            <polygon
              fill={MARK_COLORS[c]}
              points={headPts.map((pt) => pt.join(",")).join(" ")}
            />
          </g>
        );
      })}
    </svg>
  );
}

interface BoardProps {
  chess: ChessInstance;
  flipped: boolean;
  mode: PlayMode;
  view: number;
  sel: string | null;
  pen: string | null;
  bad: string | null;
  hint: number;
  hintMove: VerboseMove | null;
  targets: readonly string[];
  marks: readonly Mark[];
  premove?: PremoveState | null;
  heatmap?: AttackHeatmap | null;
  drawing: boolean;
  settings: Pick<Settings, "slide" | "last">;
  onSquareClick: (
    sq: string,
    piece: { type: "p" | "n" | "b" | "r" | "q" | "k"; color: "w" | "b" } | null,
  ) => void;
  onRightMark: (
    from: string,
    to: string,
    colorOverride?: MarkColorIndex,
  ) => void;
  onDragStartSq: (sq: string) => void;
  onDropSq: (sq: string) => void;
  isPlayView?: boolean;
  showMateOverlay?: boolean;
  mateMeta?: MateMeta | null;
}

export default function Board({
  chess,
  flipped,
  mode,
  view,
  sel,
  pen,
  bad,
  hint,
  hintMove,
  targets,
  marks,
  premove = null,
  heatmap = null,
  drawing,
  settings,
  onSquareClick,
  onRightMark,
  onDragStartSq,
  onDropSq,
  isPlayView,
  showMateOverlay = true,
  mateMeta = null,
}: BoardProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const rightSqRef = useRef<string | null>(null);
  const prevViewRef = useRef(-9);
  const [mateDismissedKey, setMateDismissedKey] = useState<string | null>(null);

  const rows = chess.board();
  const prevMove = chess.history({ verbose: true }).pop();
  const isMate = chess.in_checkmate();
  const fenKey = chess.fen();

  useEffect(() => {
    setMateDismissedKey(null);
  }, [fenKey]);

  useLayoutEffect(() => {
    const boardEl = boardRef.current;
    if (
      boardEl &&
      settings.slide &&
      prevMove &&
      view === prevViewRef.current + 1 &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const animateSlide = (from: string, to: string) => {
        const a = boardEl.querySelector<HTMLElement>(`[data-sq="${from}"]`);
        const b = boardEl.querySelector<HTMLElement>(`[data-sq="${to}"]`);
        const m = b?.firstElementChild as HTMLElement | null;
        if (!a || !b || !m?.animate) return;
        m.animate(
          [
            {
              transform: `translate(${a.offsetLeft - b.offsetLeft}px, ${a.offsetTop - b.offsetTop}px)`,
            },
            { transform: "none" },
          ],
          { duration: 220, easing: "ease-out" },
        );
      };
      animateSlide(prevMove.from, prevMove.to);
      const r = prevMove.from[1];
      if (prevMove.flags.includes("k")) animateSlide(`h${r}`, `f${r}`);
      if (prevMove.flags.includes("q")) animateSlide(`a${r}`, `d${r}`);
    }
    prevViewRef.current = view;
  }, [view, prevMove, settings.slide, fenKey]);

  return (
    <div className="board-wrap grid grid-cols-[24px_auto] gap-1 text-[18px] leading-none">
      <div className="board-coords grid grid-rows-8 items-center text-center">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i}>{flipped ? i + 1 : 8 - i}</div>
        ))}
      </div>

      <div
        ref={boardRef}
        className={`board-grid${isPlayView ? " play-board" : ""}`}
      >
        {Array.from({ length: 64 }, (_, i) => {
          const j = flipped ? 63 - i : i;
          const r = j >> 3;
          const f = j % 8;
          const sq = `${FILES[f]}${8 - r}`;
          const p = rows[r][f];
          const isDark = (r + f) % 2 === 1;
          const isLast =
            !!settings.last &&
            !!prevMove &&
            (prevMove.from === sq || prevMove.to === sq);
          const isSel = sel === sq || pen === sq;
          const isTarget = targets.includes(sq);
          const isBad = bad === sq;
          const isCheck =
            !!p && p.type === "k" && p.color === chess.turn() && chess.in_check();
          const isHint =
            !!hintMove &&
            hint > 0 &&
            (hintMove.from === sq || (hint > 1 && hintMove.to === sq));
          const hl = marks.find((m) => m[0] === sq && m[1] === sq);
          const isPremove =
            !!premove && (premove.from === sq || premove.to === sq);
          const heatEntry = heatmap ? heatmap[sq] : null;
          let heatBg: string | null = null;
          if (heatEntry) {
            const diff = heatEntry.w - heatEntry.b;
            const total = heatEntry.w + heatEntry.b;
            if (diff > 0) {
              heatBg = `rgba(129, 182, 76, ${Math.min(0.62, 0.16 + diff * 0.12)})`;
            } else if (diff < 0) {
              heatBg = `rgba(224, 82, 77, ${Math.min(0.62, 0.16 + Math.abs(diff) * 0.12)})`;
            } else if (total > 0) {
              heatBg = `rgba(229, 169, 60, ${Math.min(0.5, 0.14 + total * 0.08)})`;
            }
          }

          const cls = [
            "sq",
            isDark && "d",
            isLast && "last",
            isSel && "sel",
            isTarget && (p ? "cap" : "dot"),
            isBad && "bad",
            isCheck && (isMate ? "check mate" : "check"),
            isHint && "hint",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <button
              key={sq}
              type="button"
              data-sq={sq}
              className={cls}
              style={
                hl
                  ? { background: MARK_COLORS[hl[2]] }
                  : isPremove
                    ? {
                        backgroundImage:
                          "linear-gradient(rgba(59, 130, 246, 0.34), rgba(59, 130, 246, 0.34))",
                        boxShadow: "inset 0 0 0 2px rgba(96, 165, 250, 0.85)",
                      }
                    : heatBg
                      ? { backgroundImage: `linear-gradient(${heatBg}, ${heatBg})` }
                      : undefined
              }
              aria-label={sq + (p ? ` ${p.color} ${p.type}` : "")}
              draggable={!!p && !drawing}
              onContextMenu={(e) => e.preventDefault()}
              onMouseDown={(e) => {
                if (e.button === 2) rightSqRef.current = sq;
              }}
              onMouseUp={(e) => {
                if (e.button === 2 && rightSqRef.current && mode !== "record") {
                  const from = rightSqRef.current;
                  rightSqRef.current = null;
                  const colorOverride: MarkColorIndex | undefined = e.shiftKey
                    ? 2
                    : e.altKey || e.ctrlKey
                      ? 1
                      : undefined;
                  onRightMark(from, sq, colorOverride);
                }
              }}
              onDragStart={(e) => {
                e.dataTransfer.setData("text", sq);
                onDragStartSq(sq);
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                onDropSq(sq);
              }}
              onClick={() => onSquareClick(sq, p)}
            >
              {p && <PieceIcon type={p.type} color={p.color} />}
              {isCheck && isMate && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-[4%] top-[4%] z-[2] flex h-[30%] w-[30%] items-center justify-center rounded-full border border-[#111] font-mono text-[3.3cqw] font-black leading-none text-[#eeeeee] shadow-sm"
                  style={{ background: "var(--blunder)" }}
                >
                  #
                </span>
              )}
            </button>
          );
        })}

        <ArrowOverlay marks={marks} flipped={flipped} />

        {isMate && showMateOverlay && mateDismissedKey !== fenKey && (
          <CheckmateDialog
            chess={chess}
            mateMeta={mateMeta}
            onClose={() => setMateDismissedKey(fenKey)}
          />
        )}
      </div>

      <div className="board-coords col-start-2 grid grid-cols-8 text-center">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i}>{FILES[flipped ? 7 - i : i]}</div>
        ))}
      </div>
    </div>
  );
}
