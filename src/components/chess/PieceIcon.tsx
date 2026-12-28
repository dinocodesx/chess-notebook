import type { ChessColor, PieceSymbol } from "../../types";

interface PieceIconProps {
  type: PieceSymbol;
  color: ChessColor;
}

export default function PieceIcon({ type, color }: PieceIconProps) {
  const cls = color === "w" ? "piece-w" : "piece-b";
  return (
    <svg className={cls} viewBox="0 0 45 45" aria-hidden="true">
      {type === "p" && (
        <>
          <circle cx="22.5" cy="13" r="6" />
          <path d="M18 18h9l-1 3c1 7 4 9 6 14H13c2-5 5-7 6-14z" />
        </>
      )}
      {type === "r" && (
        <path d="M11 8h5v4h4V8h5v4h4V8h5v9l-4 3v11l3 4H12l3-4V20l-4-3z" />
      )}
      {type === "b" && (
        <>
          <circle cx="22.5" cy="7" r="3" />
          <path d="M22.5 10c8 6 10 12 5 19l3 6h-16l3-6c-5-7-3-13 5-19z" />
          <path className="x" d="M26 17l-6 7" />
        </>
      )}
      {type === "n" && (
        <>
          <path d="M14 35c0-9 8-11 9-16l-7 4c-4 2-8-1-6-5l8-9 2-5 4 4c9 3 12 13 9 27z" />
          <circle className="x" cx="19" cy="14" r="1" />
        </>
      )}
      {type === "q" && (
        <>
          <path d="M13 35L8 13l8 10 1-15 5.5 14L28 8l1 15 8-10-5 22z" />
          <circle cx="8" cy="11" r="2.5" />
          <circle cx="17" cy="7" r="2.5" />
          <circle cx="28" cy="7" r="2.5" />
          <circle cx="37" cy="11" r="2.5" />
        </>
      )}
      {type === "k" && (
        <>
          <path d="M21 3h3v4h4v3h-4v7h-3v-7h-4V7h4z" />
          <path d="M13 35c-9-11-3-22 9.5-16C35 13 41 24 32 35z" />
        </>
      )}
      <path d="M10 35h25v5H10z" />
    </svg>
  );
}
