import type { EngineResult, EvalScore } from "../../types";
import { evalToBarPct, formatEval } from "../../lib/engine/evaluation";

interface EvalBarProps {
  score: EvalScore | null | undefined;
  flipped?: boolean;
}

/**
 * Slim vertical evaluation bar showing White vs Black advantage.
 * Uses #eeeeee (White) and #111111/#1c1c1c (Black) polarity tokens.
 */
export function EvalBar({ score, flipped = false }: EvalBarProps) {
  const whitePct = score ? evalToBarPct(score) : 50;
  const label = score ? formatEval(score) : "—";
  const whiteWinning = whitePct >= 50;

  return (
    <div
      className="relative flex w-[24px] flex-none flex-col overflow-hidden rounded border border-line bg-[var(--eval-black)] shadow-sm"
      aria-label={`Evaluation ${label}`}
      title={`Evaluation: ${label}`}
    >
      <div
        className="w-full bg-[var(--eval-white)] transition-[height] duration-300"
        style={{
          height: `${whitePct}%`,
          order: flipped ? 1 : 2,
        }}
      />
      <div
        className="w-full flex-1 bg-[var(--eval-black)]"
        style={{
          order: flipped ? 2 : 1,
        }}
      />
      <span
        className={`pointer-events-none absolute left-0 right-0 z-10 text-center text-[9.5px] font-bold leading-none ${
          whiteWinning ? "text-[#111111]" : "text-[#eeeeee]"
        }`}
        style={
          whiteWinning
            ? flipped
              ? { top: 5 }
              : { bottom: 5 }
            : flipped
              ? { bottom: 5 }
              : { top: 5 }
        }
      >
        {label.replace(/^\+/, "")}
      </span>
    </div>
  );
}

interface EvalGraphProps {
  evals: ReadonlyArray<EngineResult | null | undefined>;
  currentPly: number;
  onSelectPly?: (ply: number) => void;
}

/**
 * Clickable SVG sparkline showing evaluation across all plies of a game.
 */
export function EvalGraph({ evals, currentPly, onSelectPly }: EvalGraphProps) {
  const count = evals.length;
  if (count < 2) return null;

  const width = 400;
  const height = 74;
  const toX = (i: number) => (i / (count - 1)) * width;
  const toY = (score: EvalScore | null | undefined) =>
    height - (evalToBarPct(score) / 100) * height;

  const points = evals
    .map((ev, i) => `${toX(i).toFixed(1)},${toY(ev?.score).toFixed(1)}`)
    .join(" ");
  const areaPoints = `0,${height} ${points} ${width},${height}`;
  const curX = toX(Math.max(0, Math.min(count - 1, currentPly)));
  const curScore = evals[currentPly]?.score;
  const curY = toY(curScore);

  return (
    <div className="w-full overflow-hidden rounded-md border border-line bg-[var(--eval-black)]">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-[70px] w-full cursor-pointer"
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
          stroke="rgba(238,238,238,0.22)"
          strokeDasharray="4 4"
          strokeWidth="1"
        />
        <polygon points={areaPoints} fill="rgba(238,238,238,0.9)" />
        <polyline
          points={points}
          fill="none"
          stroke="#999999"
          strokeWidth="1.2"
        />
        <line
          x1={curX}
          y1="0"
          x2={curX}
          y2={height}
          stroke="var(--accent)"
          strokeWidth="2.2"
        />
        <circle
          cx={curX}
          cy={curY}
          r="3.8"
          fill="var(--accent)"
          stroke="#111111"
          strokeWidth="1.2"
        />
      </svg>
    </div>
  );
}
