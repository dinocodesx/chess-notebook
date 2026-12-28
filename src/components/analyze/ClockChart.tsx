import { formatClockCompact } from "../../lib/pgn/clockUtils";

interface ClockChartProps {
  clocks: ReadonlyArray<number | null>;
  moveTimes: ReadonlyArray<number | null>;
  currentPly: number;
  onSelectPly?: (ply: number) => void;
}

const TIME_TROUBLE_SEC = 60;

export default function ClockChart({
  clocks,
  moveTimes,
  currentPly,
  onSelectPly,
}: ClockChartProps) {
  const validClocks = clocks.filter(
    (c): c is number => typeof c === "number" && Number.isFinite(c),
  );
  if (!validClocks.length) return null;

  const w = 360;
  const h = 112;
  const padX = 8;
  const padY = 10;
  const maxClock = Math.max(60, ...validClocks);
  const maxSpend = Math.max(
    10,
    ...moveTimes.filter(
      (t): t is number => typeof t === "number" && Number.isFinite(t),
    ),
  );
  const totalPlies = Math.max(1, clocks.length - 1);

  const xOf = (idx: number) => padX + (idx / totalPlies) * (w - padX * 2);
  const yOf = (sec: number) =>
    padY + (1 - Math.max(0, Math.min(1, sec / maxClock))) * (h - padY * 2);

  const buildPath = (side: 0 | 1) => {
    const pts: string[] = [];
    for (let i = side; i < clocks.length; i += 2) {
      const c = clocks[i];
      if (c === null || !Number.isFinite(c)) continue;
      pts.push(`${pts.length ? "L" : "M"}${xOf(i).toFixed(1)},${yOf(c).toFixed(1)}`);
    }
    return pts.join(" ");
  };

  const whitePath = buildPath(0);
  const blackPath = buildPath(1);
  const troubleY = yOf(TIME_TROUBLE_SEC);
  const activeIdx = Math.max(0, Math.min(clocks.length - 1, currentPly - 1));
  const activeClock = currentPly > 0 ? clocks[activeIdx] : null;
  const activeSpend = currentPly > 0 ? moveTimes[activeIdx] : null;

  return (
    <div className="rounded-lg border border-line bg-bg p-3">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[11.5px] text-muted">
        <span className="font-semibold uppercase tracking-wide text-ink">
          Clock & Move Time
        </span>
        <span>
          {activeClock !== null && activeClock !== undefined
            ? `Ply ${currentPly}: ${formatClockCompact(activeClock)}${
                activeSpend !== null && activeSpend !== undefined
                  ? ` (−${Math.round(activeSpend)}s)`
                  : ""
              }`
            : `Start: ${formatClockCompact(maxClock)}`}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-[112px] w-full cursor-pointer select-none overflow-visible"
        role="img"
        aria-label="Remaining clock time chart"
        onClick={(e) => {
          if (!onSelectPly) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(
            0,
            Math.min(1, (e.clientX - rect.left - padX) / Math.max(1, rect.width - padX * 2)),
          );
          const idx = Math.round(ratio * totalPlies);
          onSelectPly(Math.min(clocks.length, Math.max(1, idx + 1)));
        }}
      >
        {/* 60s time-trouble threshold line */}
        {maxClock > TIME_TROUBLE_SEC && (
          <line
            x1={padX}
            y1={troubleY}
            x2={w - padX}
            y2={troubleY}
            stroke="var(--blunder)"
            strokeOpacity="0.45"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
        )}

        {/* Per-move think-time bars */}
        {moveTimes.map((t, i) => {
          if (t === null || !Number.isFinite(t) || t <= 0) return null;
          const barH = Math.max(2, (t / maxSpend) * 24);
          return (
            <rect
              key={`mt-${i}`}
              x={xOf(i) - 1.2}
              y={h - padY - barH}
              width="2.4"
              height={barH}
              rx="1"
              fill={i % 2 === 0 ? "rgba(238,238,238,0.22)" : "rgba(154,160,166,0.32)"}
            />
          );
        })}

        {/* Remaining clock curves */}
        {whitePath && (
          <path
            d={whitePath}
            fill="none"
            stroke="#eeeeee"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
        {blackPath && (
          <path
            d={blackPath}
            fill="none"
            stroke="#9aa0a6"
            strokeWidth="2"
            strokeDasharray="4 2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* Highlight time-trouble points (< 60s) */}
        {clocks.map((c, i) => {
          if (c === null || c >= TIME_TROUBLE_SEC) return null;
          return (
            <circle
              key={`tt-${i}`}
              cx={xOf(i)}
              cy={yOf(c)}
              r="2.5"
              fill="var(--blunder)"
            />
          );
        })}

        {/* Active ply marker */}
        {currentPly > 0 && currentPly <= clocks.length && (
          <line
            x1={xOf(activeIdx)}
            y1={padY}
            x2={xOf(activeIdx)}
            y2={h - padY}
            stroke="var(--accent)"
            strokeWidth="1.5"
          />
        )}
      </svg>

      <div className="mt-1 flex flex-wrap items-center gap-3 text-[10.5px] text-muted">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-[2px] w-3 bg-[#eeeeee]" /> White
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-[2px] w-3 border-t-2 border-dashed border-[#9aa0a6]" /> Black
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-blunder" /> &lt;60s trouble
        </span>
      </div>
    </div>
  );
}
