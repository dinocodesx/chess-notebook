import type { ChessInstance } from "../../lib/chess/chess.js";
import type { ChessColor } from "../../types";
import { computeCaptured } from "../../lib/chess/chessUtils";
import { PIECE_ORDER } from "../../lib/constants";
import { countryCodeToFlag, getCountryName } from "../../lib/data/countries";
import PieceIcon from "./PieceIcon";

interface PlayerBarProps {
  chess: ChessInstance;
  side: ChessColor;
  name?: string;
  flag?: string;
  className?: string;
}

export function PlayerBar({
  chess,
  side,
  name,
  flag,
  className = "",
}: PlayerBarProps) {
  const { got, lead } = computeCaptured(chess);
  const label = name || (side === "w" ? "White" : "Black");
  const otherColor: ChessColor = side === "w" ? "b" : "w";
  const ahead = side === "w" ? lead : -lead;
  const flagEmoji = countryCodeToFlag(flag);
  const countryName = getCountryName(flag);

  return (
    <div
      className={`ml-[28px] flex min-h-[30px] items-center justify-between gap-3 max-[899px]:ml-[21px] ${className}`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={`inline-block h-[13px] w-[13px] flex-none rounded-[3px] ${
            side === "w"
              ? "border border-black/35 bg-[#eeeeee] shadow-[inset_0_-1.5px_2px_rgba(0,0,0,0.18)]"
              : "border border-[#666] bg-[#111111] shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.14)]"
          }`}
          title={side === "w" ? "White" : "Black"}
          aria-hidden="true"
        />
        {flagEmoji && (
          <span
            className="flex-none text-[1.12em] leading-none"
            title={countryName || flag}
            aria-label={countryName || flag}
          >
            {flagEmoji}
          </span>
        )}
        <span className="truncate text-[0.95em] font-semibold tracking-[-0.01em]">
          {label}
        </span>
      </div>

      <div
        className="taken flex min-h-[26px] shrink-0 flex-wrap items-center justify-end gap-[5px]"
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
        {ahead > 0 && (
          <small className="ml-0.5 text-[0.82em] font-medium opacity-75">
            +{ahead}
          </small>
        )}
      </div>
    </div>
  );
}

export default function CapturedPieces({ chess }: { chess: ChessInstance }) {
  return (
    <div className="mt-3 grid gap-2">
      <PlayerBar chess={chess} side="w" />
      <PlayerBar chess={chess} side="b" />
    </div>
  );
}
