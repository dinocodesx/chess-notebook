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
  if (!promo) return null;

  return (
    <div
      role="dialog"
      aria-label="Choose promotion piece"
      className="fixed left-1/2 top-1/2 z-30 flex -translate-x-1/2 -translate-y-1/2 gap-2 rounded-[10px] border border-ink bg-bg p-[10px]"
    >
      {PROMO_PIECES.map(([type, label]) => (
        <button
          key={type}
          type="button"
          className="btn h-[60px] min-w-[60px] p-1"
          style={{ background: "#9c755a" }}
          aria-label={`Promote to ${label}`}
          onClick={() => onChoose(type)}
        >
          <PieceIcon type={type} color={promo.color} />
        </button>
      ))}
      <button
        type="button"
        className="btn h-[60px] min-w-[60px] bg-bg"
        onClick={onCancel}
      >
        Cancel
      </button>
    </div>
  );
}
