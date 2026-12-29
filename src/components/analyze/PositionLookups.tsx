import type { NotebookMoveSuggestion } from "../../types";
import type {
  ExplorerDbResult,
  TablebaseResult,
} from "../../lib/online/externalLookups";

export interface OnlineDbState {
  masters: ExplorerDbResult | null;
  tablebase: TablebaseResult | null;
  loading: "masters" | "tablebase" | null;
  error: string;
}

interface OnlineDbResultsProps {
  state?: OnlineDbState;
  mastersLimit?: number;
  variant?: "embedded" | "card";
  onPlaySuggestedUci: (uci: string) => void;
}

export function OnlineDbResults({
  state,
  mastersLimit = 4,
  variant = "card",
  onPlaySuggestedUci,
}: OnlineDbResultsProps) {
  if (!state || (!state.error && !state.masters && !state.tablebase)) {
    return null;
  }

  const boxClass =
    variant === "card"
      ? "rounded-lg border border-line bg-bg p-2.5 text-[12px]"
      : "mt-2 rounded-md border border-line bg-elevated p-2 text-[12px]";
  const rowBg = variant === "card" ? "bg-elevated" : "bg-bg";

  return (
    <>
      {state.error && (
        <div
          className={
            variant === "card"
              ? "text-[12px] text-blunder"
              : "mt-2 text-[12px] text-blunder"
          }
        >
          {state.error}
        </div>
      )}

      {state.masters && (
        <div className={boxClass}>
          <div className="mb-1 flex justify-between text-[11px] text-muted">
            <span className="font-semibold uppercase">
              Masters DB ({state.masters.total}g)
            </span>
            {state.masters.fromCache && <span>Cached offline</span>}
          </div>
          <div className="grid gap-1">
            {state.masters.moves.slice(0, mastersLimit).map((m) => (
              <button
                key={m.san}
                type="button"
                className={`flex cursor-pointer items-center justify-between rounded border-0 ${rowBg} px-2 py-1 text-left font-mono text-[11.5px] text-ink hover:bg-hover`}
                onClick={() => onPlaySuggestedUci(m.uci)}
              >
                <strong>{m.san}</strong>
                <span className="text-muted">
                  {m.total}g (W:{m.white} D:{m.draws} B:{m.black})
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {state.tablebase && (
        <div className={boxClass}>
          <div className="mb-1 flex justify-between text-[11px] text-muted">
            <span className="font-semibold uppercase">
              Syzygy: {state.tablebase.category}
              {state.tablebase.dtm !== null
                ? ` (DTM ${state.tablebase.dtm})`
                : state.tablebase.dtz !== null
                  ? ` (DTZ ${state.tablebase.dtz})`
                  : ""}
            </span>
            {state.tablebase.fromCache && <span>Cached offline</span>}
          </div>
          <div className="flex flex-wrap gap-1">
            {state.tablebase.moves.slice(0, 5).map((m) => (
              <button
                key={m.san}
                type="button"
                className={`cursor-pointer rounded border border-line ${rowBg} px-2 py-0.5 font-mono text-[11.5px] text-ink hover:border-line-strong`}
                onClick={() => onPlaySuggestedUci(m.uci)}
              >
                {m.san} <span className="text-muted">{m.category}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

interface NotebookMovesCardProps {
  moves: readonly NotebookMoveSuggestion[];
  onPlaySuggestedSan: (san: string) => void;
}

export function NotebookMovesCard({
  moves,
  onPlaySuggestedSan,
}: NotebookMovesCardProps) {
  if (!moves.length) return null;
  return (
    <div className="rounded-lg border border-line bg-bg px-2.5 py-2 text-[12px]">
      <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
        In your notebook
      </div>
      <div className="flex flex-wrap gap-1.5">
        {moves.map((m) => (
          <button
            key={m.san}
            type="button"
            className="cursor-pointer rounded border border-line bg-elevated px-2 py-0.5 font-mono text-ink hover:border-line-strong"
            title={`${m.names.join(", ")}${m.isTransposition ? " (transposition)" : ""}`}
            onClick={() => onPlaySuggestedSan(m.san)}
          >
            {m.isTransposition && (
              <span className="mr-0.5 text-accent" aria-label="transposition">
                ⇄
              </span>
            )}
            {m.san}{" "}
            <span className="text-[10.5px] text-muted">×{m.count}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
