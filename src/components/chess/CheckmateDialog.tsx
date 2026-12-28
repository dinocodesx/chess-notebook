import { useEffect } from "react";
import type { ChessInstance } from "../../lib/chess/chess.js";
import type { ChessColor, MateMeta } from "../../types";
import PieceIcon from "./PieceIcon";

function CrownBadge() {
  return (
    <span
      className="absolute -right-1.5 -top-1.5 flex h-[20px] w-[20px] items-center justify-center rounded-full border border-[#222] bg-[#f2a81d] shadow-sm"
      aria-hidden="true"
    >
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="#111111"
        stroke="none"
      >
        <path d="M3 18L2 7l5.5 4L12 5l4.5 6L22 7l-1 11H3z" />
      </svg>
    </span>
  );
}

function MateHashBadge() {
  return (
    <span
      className="absolute -right-1.5 -top-1.5 flex h-[20px] w-[20px] items-center justify-center rounded-full border border-[#111] font-mono text-[12px] font-black leading-none text-[#eeeeee] shadow-sm"
      style={{ background: "var(--blunder)" }}
      aria-hidden="true"
    >
      #
    </span>
  );
}

interface KingAvatarProps {
  color: ChessColor;
  isWinner: boolean;
  label: string;
  lossTone: boolean;
}

function KingAvatar({ color, isWinner, label, lossTone }: KingAvatarProps) {
  const ringStyle = isWinner
    ? {
        borderColor: lossTone ? "var(--blunder)" : "var(--accent)",
        boxShadow: lossTone
          ? "0 0 0 2px color-mix(in srgb, var(--blunder) 35%, transparent)"
          : "0 0 0 2px color-mix(in srgb, var(--accent) 35%, transparent)",
      }
    : undefined;

  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
      <div
        className={`relative flex h-[48px] w-[48px] items-center justify-center rounded-xl border-2 sm:h-[56px] sm:w-[56px] ${
          isWinner ? "" : "border-line-strong opacity-85"
        }`}
        style={{
          background:
            color === "w" ? "var(--sl, #e9d8c0)" : "var(--sd, #9c755a)",
          ...ringStyle,
        }}
      >
        <div
          className={`flex h-full w-full items-center justify-center ${
            isWinner ? "" : "translate-y-[1px] -rotate-[16deg] opacity-85"
          }`}
        >
          <PieceIcon type="k" color={color} />
        </div>
        {isWinner ? <CrownBadge /> : <MateHashBadge />}
      </div>
      <span
        className={`max-w-[96px] truncate text-[12px] font-semibold ${
          isWinner ? "text-ink" : "text-muted"
        }`}
        title={label}
      >
        {label}
      </span>
    </div>
  );
}

interface CheckmateDialogProps {
  chess: ChessInstance;
  mateMeta?: MateMeta | null;
  onClose: () => void;
}

export default function CheckmateDialog({
  chess,
  mateMeta = null,
  onClose,
}: CheckmateDialogProps) {
  const winnerColor: ChessColor = chess.turn() === "w" ? "b" : "w";
  const winnerLabel = winnerColor === "w" ? "White" : "Black";
  const scoreLabel = winnerColor === "w" ? "1 – 0" : "0 – 1";

  const whiteName = mateMeta?.whiteName || "White";
  const blackName = mateMeta?.blackName || "Black";
  const outcome = mateMeta?.outcome || null;
  const isLoss = outcome === "loss";

  const title =
    mateMeta?.title ||
    (outcome === "win"
      ? "You Won!"
      : outcome === "loss"
        ? "You Lost"
        : `${winnerLabel} Won`);
  const subtitle = mateMeta?.subtitle || "by checkmate";

  const hist = chess.history({ verbose: true });
  const lastMv = hist[hist.length - 1];
  const fullMoves = Number(chess.fen().split(" ")[5]) || 1;
  const mateMoveNum =
    winnerColor === "w" ? fullMoves : Math.max(1, fullMoves - 1);
  const mateNotation = lastMv?.san
    ? `${mateMoveNum}${winnerColor === "w" ? ". " : "... "}${lastMv.san}`
    : null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const headerStyle = isLoss
    ? { background: "var(--blunder)", color: "#eeeeee" }
    : outcome === "win" || winnerColor === "w"
      ? { background: "var(--accent)", color: "var(--accent-ink)" }
      : { background: "#232323", color: "#eeeeee" };

  const actions = mateMeta?.actions || [];

  return (
    <div
      className="absolute inset-0 z-[5] flex items-center justify-center bg-black/45 p-2.5 backdrop-blur-[1.5px]"
      onClick={onClose}
    >
      <div
        role="alertdialog"
        aria-modal="false"
        aria-labelledby="mate-dialog-title"
        aria-describedby="mate-dialog-desc"
        className="mate-dialog w-[min(90%,308px)] overflow-hidden rounded-xl border border-line-strong bg-elevated text-ink shadow-[0_18px_48px_rgba(0,0,0,0.55)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="relative flex flex-col items-center justify-center border-b border-black/15 px-8 py-2.5 text-center sm:py-3"
          style={headerStyle}
        >
          <strong
            id="mate-dialog-title"
            className="text-[1.15rem] font-extrabold leading-tight tracking-[-0.01em] sm:text-[1.3rem]"
          >
            {title}
          </strong>
          <span
            id="mate-dialog-desc"
            className="text-[12px] font-medium opacity-85"
          >
            {subtitle}
          </span>
          <button
            type="button"
            aria-label="Close checkmate popup"
            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-[14px] leading-none text-current opacity-75 transition-opacity hover:opacity-100"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="grid gap-3 px-3.5 py-3.5 sm:gap-3.5 sm:px-4 sm:py-4">
          <div className="flex items-start justify-between gap-2">
            <KingAvatar
              color="w"
              isWinner={winnerColor === "w"}
              label={whiteName}
              lossTone={isLoss}
            />
            <div className="flex flex-col items-center pt-3 sm:pt-4">
              <span className="whitespace-nowrap font-mono text-[1.25rem] font-extrabold leading-none tracking-tight tabular-nums sm:text-[1.45rem]">
                {scoreLabel}
              </span>
              {mateNotation && (
                <span className="mt-1.5 rounded border border-line bg-bg px-1.5 py-0.5 font-mono text-[11px] font-semibold text-muted">
                  {mateNotation}
                </span>
              )}
            </div>
            <KingAvatar
              color="b"
              isWinner={winnerColor === "b"}
              label={blackName}
              lossTone={isLoss}
            />
          </div>

          {actions.length > 0 ? (
            <div className="grid gap-1.5">
              <div className="flex gap-1.5">
                {actions.map((action) => (
                  <button
                    key={action.label}
                    type="button"
                    className={`btn min-h-[34px] flex-1 px-2.5 py-1 text-[12.5px] sm:min-h-[38px] sm:text-[13px]${
                      action.primary ? " btn-primary" : ""
                    }`}
                    onClick={action.onClick}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="btn min-h-[32px] w-full px-2.5 py-1 text-[12px]"
                onClick={onClose}
              >
                View board
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-primary min-h-[36px] w-full text-[13px]"
              onClick={onClose}
            >
              View board
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
