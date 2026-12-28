import type { ChessInstance } from "../../lib/chess/chess.js";
import type { EngineResult } from "../../types";
import { STARTING_FEN } from "../../lib/chess/fenUtils";
import { formatPvLine } from "../../lib/engine/evaluation";

interface FenAnalyzePanelProps {
  fenInput: string;
  onFenInputChange: (val: string) => void;
  fenError: string;
  fenChess: ChessInstance;
  activeFen: string;
  fenMoves: readonly string[];
  fenPly: number;
  fenDepth: number;
  onFenDepthChange: (depth: number) => void;
  fenMultiPv: number;
  onFenMultiPvChange: (multiPv: number) => void;
  fenAuto: boolean;
  onToggleFenAuto: (auto: boolean) => void;
  fenResult: EngineResult | null;
  fenSearching: boolean;
  onLoadAndAnalyze: () => void;
  onLoadStart: () => void;
  onResetLine: () => void;
  onAnalyzeNow: () => void;
  onStop: () => void;
  onPlaySuggestedUci: (uci: string) => void;
  onGo: (ply: number) => void;
}

export default function FenAnalyzePanel({
  fenInput,
  onFenInputChange,
  fenError,
  fenChess,
  activeFen,
  fenMoves,
  fenPly,
  fenDepth,
  onFenDepthChange,
  fenMultiPv,
  onFenMultiPvChange,
  fenAuto,
  onToggleFenAuto,
  fenResult,
  fenSearching,
  onLoadAndAnalyze,
  onLoadStart,
  onResetLine,
  onAnalyzeNow,
  onStop,
  onPlaySuggestedUci,
  onGo,
}: FenAnalyzePanelProps) {
  const activeLines = fenResult?.fen === activeFen ? fenResult.lines || [] : [];

  return (
    <div className="grid w-full gap-2.5">
      <textarea
        className="field-area w-full font-mono text-[12px]"
        rows={2}
        placeholder={STARTING_FEN}
        aria-label="FEN to analyze"
        value={fenInput}
        onChange={(e) => onFenInputChange(e.target.value)}
      />

      {fenError && <p className="m-0 text-[13px] text-blunder">{fenError}</p>}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-primary flex-1 text-[13.5px]"
          onClick={onLoadAndAnalyze}
        >
          Load &amp; analyze
        </button>
        <button type="button" className="btn text-[12.5px]" onClick={onLoadStart}>
          Start
        </button>
        {fenMoves.length > 0 && (
          <button
            type="button"
            className="btn text-[12.5px]"
            onClick={onResetLine}
          >
            Reset line
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          className="field-select h-[38px] flex-1 text-[13px]"
          aria-label="Search depth"
          value={fenDepth}
          onChange={(e) => onFenDepthChange(+e.target.value)}
        >
          <option value={12}>Fast (depth 12)</option>
          <option value={15}>Balanced (depth 15)</option>
          <option value={18}>Deep (depth 18)</option>
          <option value={20}>Very deep (depth 20)</option>
        </select>
        <select
          className="field-select h-[38px] w-[108px] text-[13px]"
          aria-label="Number of lines"
          value={fenMultiPv}
          onChange={(e) => onFenMultiPvChange(+e.target.value)}
        >
          <option value={1}>Top 1</option>
          <option value={2}>Top 2</option>
          <option value={3}>Top 3</option>
        </select>
      </div>

      <div className="flex items-center justify-between gap-2 text-[13px]">
        <label className="flex cursor-pointer items-center gap-2 text-ink">
          <input
            type="checkbox"
            className="h-4 w-4 accent-accent"
            checked={fenAuto}
            onChange={(e) => onToggleFenAuto(e.target.checked)}
          />
          <span>Auto-analyze moves</span>
        </label>
        {fenSearching ? (
          <button
            type="button"
            className="btn min-h-[32px] px-2.5 py-1 text-[12.5px]"
            onClick={onStop}
          >
            Stop
          </button>
        ) : (
          <button
            type="button"
            className="btn min-h-[32px] px-2.5 py-1 text-[12.5px]"
            onClick={onAnalyzeNow}
          >
            Analyze now
          </button>
        )}
      </div>

      <div className="rounded-lg border border-line bg-bg p-3">
        <div className="mb-2 flex items-center justify-between text-[12.5px]">
          <span className="font-semibold">
            {fenChess.in_checkmate()
              ? `Checkmate — ${fenChess.turn() === "w" ? "Black" : "White"} wins`
              : fenChess.in_stalemate()
                ? "Stalemate — Draw"
                : fenChess.in_draw()
                  ? "Draw"
                  : `${fenChess.turn() === "w" ? "White" : "Black"} to move`}
          </span>
          <span className="font-mono text-muted">
            {fenSearching
              ? `Depth ${fenResult?.depth || 0}/${fenDepth}…`
              : fenResult?.fen === activeFen && fenResult.depth > 0
                ? `Depth ${fenResult.depth}`
                : ""}
          </span>
        </div>

        {activeLines.length > 0 ? (
          <div className="grid gap-1.5">
            {activeLines.map((ln) => {
              const whiteFavored =
                ln.whiteWins !== undefined
                  ? ln.whiteWins
                  : (ln.cp ?? 0) >= 0 && (ln.mate ?? 0) >= 0;
              return (
                <div
                  key={ln.rank}
                  className="flex items-start gap-2 rounded-md bg-elevated px-2.5 py-2 text-[13px]"
                >
                  <span
                    className="mt-0.5 w-[52px] flex-none rounded border border-line px-1 py-0.5 text-center font-mono text-[12px] font-bold"
                    style={{
                      background: whiteFavored
                        ? "var(--eval-white)"
                        : "var(--eval-black)",
                      color: whiteFavored ? "#111111" : "#eeeeee",
                    }}
                  >
                    {ln.scoreLabel}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[13.5px]">
                        {ln.bestMoveSan || "—"}
                      </strong>
                      {ln.bestMoveUci && (
                        <button
                          type="button"
                          className="cursor-pointer rounded border border-line bg-bg px-2 py-0.5 text-[11.5px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-hover"
                          onClick={() => onPlaySuggestedUci(ln.bestMoveUci!)}
                        >
                          Play
                        </button>
                      )}
                    </div>
                    {ln.pvSan.length > 1 && (
                      <div className="mt-0.5 break-words font-mono text-[11.5px] text-muted">
                        {formatPvLine(activeFen, ln.pvSan, 10)}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="m-0 text-[13px] text-muted">
            {fenSearching
              ? "Thinking… (first run downloads ~1.8 MB Stockfish WASM)"
              : "Press Load & analyze or move pieces on the board to see Stockfish suggestions."}
          </p>
        )}
      </div>

      {fenMoves.length > 0 && (
        <div className="rounded-lg border border-line bg-bg px-2.5 py-2 font-mono text-[12.5px]">
          <span className="mr-2 font-sans text-[11.5px] uppercase tracking-wide text-muted">
            Line:
          </span>
          {fenMoves.map((san, i) => (
            <button
              key={`${i}-${san}`}
              type="button"
              className={`mr-1 cursor-pointer rounded border-0 px-1.5 py-0.5 transition-colors ${
                fenPly === i + 1
                  ? "mv-on"
                  : "bg-transparent text-ink hover:bg-hover"
              }`}
              onClick={() => onGo(i + 1)}
            >
              {san}
            </button>
          ))}
        </div>
      )}

      <p className="m-0 text-[12px] text-muted">
        Tip: drag or click pieces on the board to test “what if” moves —
        Stockfish updates automatically.
      </p>
    </div>
  );
}
