import { evalToBarPct, formatEval } from "../lib/engine.js";

/**
 * Slim vertical evaluation bar showing White vs Black advantage.
 * When `flipped` is true, White is at the top and Black at the bottom.
 */
export function EvalBar({ score, flipped = false }) {
  const whitePct = score ? evalToBarPct(score) : 50;
  const label = score ? formatEval(score) : "—";
  const whiteWinning = whitePct >= 50;

  return (
    <div
      className="relative flex w-[22px] flex-none flex-col overflow-hidden rounded border border-line bg-[#262626]"
      aria-label={`Evaluation ${label}`}
      title={`Evaluation: ${label}`}
    >
      <div
        className="w-full bg-[#f5f5f5] transition-[height] duration-300"
        style={{
          height: `${whitePct}%`,
          order: flipped ? 1 : 2,
        }}
      />
      <div
        className="w-full flex-1 bg-[#262626]"
        style={{
          order: flipped ? 2 : 1,
        }}
      />
      <span
        className={`pointer-events-none absolute left-0 right-0 z-10 text-center text-[9.5px] font-bold leading-none ${
          whiteWinning ? "text-[#111]" : "text-[#fff]"
        }`}
        style={
          whiteWinning
            ? flipped
              ? { top: 4 }
              : { bottom: 4 }
            : flipped
              ? { bottom: 4 }
              : { top: 4 }
        }
      >
        {label.replace(/^\+/, "")}
      </span>
    </div>
  );
}

/**
 * Compact clickable SVG sparkline showing evaluation across all plies of a game.
 */
export function EvalGraph({ evals, currentPly, onSelectPly }) {
  const count = evals.length;
  if (count < 2) return null;

  const width = 400;
  const height = 72;
  const toX = (i) => (i / (count - 1)) * width;
  const toY = (score) => height - (evalToBarPct(score) / 100) * height;

  const points = evals
    .map((ev, i) => `${toX(i).toFixed(1)},${toY(ev?.score).toFixed(1)}`)
    .join(" ");
  const areaPoints = `0,${height} ${points} ${width},${height}`;
  const curX = toX(Math.max(0, Math.min(count - 1, currentPly)));
  const curScore = evals[currentPly]?.score;
  const curY = toY(curScore);

  return (
    <div className="w-full overflow-hidden rounded-md border border-line bg-[#1e1e1e]">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-[68px] w-full cursor-pointer"
        preserveAspectRatio="none"
        role="img"
        aria-label="Evaluation graph across the game"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(
            0,
            Math.min(1, (e.clientX - rect.left) / rect.width),
          );
          const ply = Math.round(ratio * (count - 1));
          onSelectPly?.(ply);
        }}
      >
        <line
          x1="0"
          y1={height / 2}
          x2={width}
          y2={height / 2}
          stroke="rgba(255,255,255,0.22)"
          strokeDasharray="4 4"
          strokeWidth="1"
        />
        <polygon points={areaPoints} fill="rgba(245,245,245,0.88)" />
        <polyline
          points={points}
          fill="none"
          stroke="#888"
          strokeWidth="1.2"
        />
        <line
          x1={curX}
          y1="0"
          x2={curX}
          y2={height}
          stroke="#f2a81d"
          strokeWidth="2"
        />
        <circle
          cx={curX}
          cy={curY}
          r="3.5"
          fill="#f2a81d"
          stroke="#000"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
}
