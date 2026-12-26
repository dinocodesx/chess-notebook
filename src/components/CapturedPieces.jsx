import { computeCaptured } from "../lib/chessUtils.js";
import { PIECE_ORDER } from "../lib/constants.js";
import PieceIcon from "./PieceIcon.jsx";

export default function CapturedPieces({ chess }) {
  const { got, lead } = computeCaptured(chess);

  return (
    <div className="ml-[22px] mt-3 grid grid-cols-2 gap-3">
      {[
        ["w", "White", "b", lead],
        ["b", "Black", "w", -lead],
      ].map(([side, label, otherColor, ahead]) => (
        <div key={side}>
          <strong>{label}</strong>
          <div
            className="taken flex min-h-[28px] flex-wrap items-center gap-[6px]"
            aria-label={`${label} has captured ${got[side].length} pieces`}
          >
            {PIECE_ORDER.map((type) => {
              const count = got[side].filter((x) => x === type).length;
              if (!count) return null;
              return (
                <span key={type} className="flex">
                  {Array.from({ length: count }, (_, idx) => (
                    <PieceIcon key={idx} type={type} color={otherColor} />
                  ))}
                </span>
              );
            })}
            {ahead > 0 && <small>+{ahead}</small>}
          </div>
        </div>
      ))}
    </div>
  );
}
