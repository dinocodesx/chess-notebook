import { useEffect } from "react";
import type { PromoState, PromotionSymbol } from "../../types";
import PieceIcon from "./PieceIcon";

const PROMO_PIECES: ReadonlyArray<readonly [PromotionSymbol, string]> = [
  ["q", "Queen"],
  ["r", "Rook"],
  ["b", "Bishop"],
  ["n", "Knight"],
];

interface PromotionDialogProps {
  promo: PromoState | null;
  onChoose: (piece: PromotionSymbol) => void;
  onCancel: () => void;
}

export default function PromotionDialog({
  promo,
  onChoose,
  onCancel,
}: PromotionDialogProps) {
  useEffect(() => {
    if (!promo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [promo, onCancel]);

  if (!promo) return null;

  const tileBg =
    promo.color === "b" ? "var(--sl, #e9d8c0)" : "var(--sd, #9c755a)";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1.5px]"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="promo-dialog-title"
        className="mate-dialog w-[min(100%,348px)] overflow-hidden rounded-xl border border-line-strong bg-elevated text-ink shadow-[0_18px_48px_rgba(0,0,0,0.55)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div className="flex items-center gap-2">
            <h2
              id="promo-dialog-title"
              className="m-0 text-[15px] font-semibold leading-tight text-ink"
            >
              Promote pawn
            </h2>
            <span className="rounded border border-line bg-bg px-1.5 py-0.5 font-mono text-[11px] font-semibold leading-none text-muted">
              {promo.to}
            </span>
          </div>
          <button
            type="button"
            aria-label="Cancel promotion"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-[14px] leading-none text-muted transition-colors hover:bg-hover hover:text-ink"
            onClick={onCancel}
          >
            ✕
          </button>
        </div>

        <div className="grid gap-3 p-3.5">
          <div className="grid grid-cols-4 gap-2">
            {PROMO_PIECES.map(([type, label]) => (
              <button
                key={type}
                type="button"
                className="group flex min-w-0 cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-transparent bg-transparent p-1 transition-colors hover:border-line-strong hover:bg-hover"
                aria-label={`Promote to ${label}`}
                onClick={() => onChoose(type)}
              >
                <span
                  className="relative block aspect-square w-full overflow-hidden rounded-lg border border-black/15 shadow-sm transition-transform duration-150 group-hover:scale-[1.03] group-active:scale-[0.98]"
                  style={{ background: tileBg }}
                >
                  <span className="absolute inset-0 flex items-center justify-center">
                    <PieceIcon type={type} color={promo.color} />
                  </span>
                </span>
                <span className="text-[11.5px] font-medium leading-none text-muted transition-colors group-hover:text-ink">
                  {label}
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn min-h-[36px] w-full text-[13px]"
            onClick={onCancel}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
