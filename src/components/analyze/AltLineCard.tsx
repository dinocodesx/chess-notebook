import type { EngineResult } from "../../types";
import { formatEval, formatPvLine } from "../../lib/engine/evaluation";
import type { AltLineState } from "./analyzeUtils";

interface AltLineCardProps {
  altLine: AltLineState;
  altPly: number;
  altFen: string | null;
  altResult: EngineResult | null;
  altSearching: boolean;
  onStepAlt: (ply: number) => void;
  onExitAlt: () => void;
  onPlaySuggestedUci: (uci: string | null) => void;
  onSaveAltLine?: () => void;
  canSaveAltLine?: boolean;
}

export default function AltLineCard({
  altLine,
  altPly,
  altFen,
  altResult,
  altSearching,
  onStepAlt,
  onExitAlt,
  onPlaySuggestedUci,
  onSaveAltLine,
  canSaveAltLine = false,
}: AltLineCardProps) {
  return (
    <div
      className="rounded-lg border p-3 text-[13px]"
      style={{
        borderColor: "var(--accent)",
        background: "color-mix(in srgb, var(--accent) 8%, var(--bg))",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <strong className="text-[13.5px]">Exploring alternate line</strong>
          <span className="ml-2 font-mono text-[12px] text-muted">
            {altSearching
              ? `Depth ${altResult?.depth || 0}…`
              : altResult?.fen === altFen && altResult?.score
                ? formatEval(altResult.score)
                : ""}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {canSaveAltLine && onSaveAltLine && (
            <button
              type="button"
              className="btn btn-primary min-h-[28px] px-2 py-0.5 text-[12px]"
              onClick={onSaveAltLine}
            >
              Save line
            </button>
          )}
          <button
            type="button"
            className="btn min-h-[28px] px-2 py-0.5 text-[12px]"
            onClick={() => onStepAlt(altPly - 1)}
          >
            ← Undo
          </button>
          <button
            type="button"
            className="btn min-h-[28px] px-2 py-0.5 text-[12px]"
            onClick={onExitAlt}
          >
            Return to game
          </button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1 font-mono text-[12.5px]">
        <span className="mr-1 font-sans text-[11px] uppercase tracking-wide text-muted">
          Line:
        </span>
        {altLine.moves.map((san, i) => (
          <button
            key={`${i}-${san}`}
            type="button"
            className={`cursor-pointer rounded border-0 px-1.5 py-0.5 transition-colors ${
              altPly === i + 1
                ? "mv-on"
                : "bg-transparent text-ink hover:bg-hover"
            }`}
            onClick={() => onStepAlt(i + 1)}
          >
            {san}
          </button>
        ))}
      </div>

      {altFen && altResult?.fen === altFen && altResult.lines?.length > 0 && (
        <div className="mt-2 grid gap-1 border-t border-line pt-2 text-[12.5px]">
          {altResult.lines.map((ln) => (
            <button
              key={ln.rank}
              type="button"
              className="flex w-full cursor-pointer items-baseline gap-2 rounded border-0 bg-elevated px-2 py-1.5 text-left text-ink transition-colors hover:bg-hover"
              onClick={() => onPlaySuggestedUci(ln.bestMoveUci)}
            >
              <span className="w-[48px] flex-none font-mono font-bold">
                {ln.scoreLabel}
              </span>
              <span className="min-w-0 flex-1 truncate text-muted">
                {formatPvLine(altFen, ln.pvSan, 7)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
