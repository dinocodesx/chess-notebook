import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MARK_COLORS } from "../../lib/constants.js";
import CheckmateDialog from "./CheckmateDialog.jsx";
import PieceIcon from "./PieceIcon.jsx";

const FILES = "abcdefgh";

function ArrowOverlay({ marks, flipped }) {
  const arrows = marks.filter((m) => m[0] !== m[1]);
  if (!arrows.length) return null;

  const xy = (sq) => {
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
        const pts = [s];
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
        const headPts = [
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
}) {
  const boardRef = useRef(null);
  const rightSqRef = useRef(null);
  const prevViewRef = useRef(-9);
  const [mateDismissedKey, setMateDismissedKey] = useState(null);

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
      const animateSlide = (from, to) => {
        const a = boardEl.querySelector(`[data-sq="${from}"]`);
        const b = boardEl.querySelector(`[data-sq="${to}"]`);
        const m = b?.firstElementChild;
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
            prevMove &&
            (prevMove.from === sq || prevMove.to === sq);
          const isSel = sel === sq || pen === sq;
          const isTarget = targets.includes(sq);
          const isBad = bad === sq;
          const isCheck =
            p && p.type === "k" && p.color === chess.turn() && chess.in_check();
          const isHint =
            hintMove &&
            hint > 0 &&
            (hintMove.from === sq || (hint > 1 && hintMove.to === sq));
          const hl = marks.find((m) => m[0] === sq && m[1] === sq);
          const heatEntry = heatmap ? heatmap[sq] : null;
          let heatBg = null;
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
                  onRightMark(from, sq);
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
