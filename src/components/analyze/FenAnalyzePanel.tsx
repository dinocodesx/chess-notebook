import { useMemo, useState } from "react";
import type { ChessInstance } from "../../lib/chess/chess.js";
import type {
  ChessColor,
  EngineResult,
  NotebookMoveSuggestion,
  OpeningInfo,
} from "../../types";
import { buildMoveRows } from "../../lib/chess/chessUtils";
import { STARTING_FEN } from "../../lib/chess/fenUtils";
import { formatPvLine } from "../../lib/engine/evaluation";
import { countPiecesInFen } from "../../lib/online/externalLookups";
import OpeningBadge from "../chess/OpeningBadge";
import {
  NotebookMovesCard,
  OnlineDbResults,
  type OnlineDbState,
} from "./PositionLookups";

interface FenAnalyzePanelProps {
  fenInput: string;
  onFenInputChange: (val: string) => void;
  fenError: string;
  fenBase: string;
  fenChess: ChessInstance;
  activeFen: string;
  flipped: boolean;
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
  currentOpening: OpeningInfo | null;
  notebookMoves: readonly NotebookMoveSuggestion[];
  onlineDbState?: OnlineDbState;
  canSave: boolean;
  onLoadAndAnalyze: () => void;
  onLoadStart: () => void;
  onResetLine: () => void;
  onAnalyzeNow: () => void;
  onStop: () => void;
  onPlaySuggestedUci: (uci: string) => void;
  onPlaySuggestedSan: (san: string) => void;
  onFetchMasters?: () => void;
  onFetchTablebase?: () => void;
  onSaveLine?: (draft: {
    name: string;
    vari: string;
    side: ChessColor;
  }) => boolean;
  onGo: (ply: number) => void;
}

export default function FenAnalyzePanel({
  fenInput,
  onFenInputChange,
  fenError,
  fenBase,
  fenChess,
  activeFen,
  flipped,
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
  currentOpening,
  notebookMoves,
  onlineDbState,
  canSave,
  onLoadAndAnalyze,
  onLoadStart,
  onResetLine,
  onAnalyzeNow,
  onStop,
  onPlaySuggestedUci,
  onPlaySuggestedSan,
  onFetchMasters,
  onFetchTablebase,
  onSaveLine,
  onGo,
}: FenAnalyzePanelProps) {
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saveVari, setSaveVari] = useState("");
  const [saveSide, setSaveSide] = useState<ChessColor>("w");

  const activeLines = fenResult?.fen === activeFen ? fenResult.lines || [] : [];
  const moveRows = useMemo(
    () =>
      fenMoves.length > 0
        ? buildMoveRows(fenMoves, fenBase === STARTING_FEN ? "" : fenBase)
        : [],
    [fenBase, fenMoves],
  );
  const showSaveForm = saveOpen && fenMoves.length > 0 && canSave && !!onSaveLine;

  const openSaveForm = () => {
    setSaveName(currentOpening?.name || "");
    setSaveVari("");
    setSaveSide(flipped ? "b" : "w");
    setSaveOpen(true);
  };

  const commitSave = () => {
    if (!onSaveLine) return;
    if (onSaveLine({ name: saveName, vari: saveVari, side: saveSide })) {
      setSaveOpen(false);
    }
  };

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
        <button
          type="button"
          className="btn text-[12.5px]"
          title="Reset to the default starting position to plan openings and counters"
          onClick={() => {
            setSaveOpen(false);
            onLoadStart();
          }}
        >
          Start default
        </button>
        {fenMoves.length > 0 && (
          <button
            type="button"
            className="btn text-[12.5px]"
            onClick={() => {
              setSaveOpen(false);
              onResetLine();
            }}
          >
            Reset line
          </button>
        )}
      </div>

      <OpeningBadge opening={currentOpening} />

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

      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <label className="flex cursor-pointer items-center gap-2 text-ink">
          <input
            type="checkbox"
            className="h-4 w-4 accent-accent"
            checked={fenAuto}
            onChange={(e) => onToggleFenAuto(e.target.checked)}
          />
          <span>Auto-analyze moves</span>
        </label>
        <div className="flex flex-wrap items-center gap-1.5">
          {onFetchMasters && (
            <button
              type="button"
              className="btn min-h-[32px] px-2.5 py-1 text-[12px]"
              disabled={onlineDbState?.loading === "masters"}
              title="Opt-in Lichess Masters lookup cached locally for offline use"
              onClick={onFetchMasters}
            >
              {onlineDbState?.loading === "masters" ? "Loading…" : "Master DB"}
            </button>
          )}
          {onFetchTablebase && countPiecesInFen(activeFen) <= 7 && (
            <button
              type="button"
              className="btn min-h-[32px] px-2.5 py-1 text-[12px]"
              disabled={onlineDbState?.loading === "tablebase"}
              title="Opt-in Syzygy 7-piece tablebase lookup (cached locally)"
              onClick={onFetchTablebase}
            >
              {onlineDbState?.loading === "tablebase" ? "Loading…" : "Tablebase"}
            </button>
          )}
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
      </div>

      <OnlineDbResults
        state={onlineDbState}
        mastersLimit={5}
        variant="card"
        onPlaySuggestedUci={onPlaySuggestedUci}
      />

      <NotebookMovesCard
        moves={notebookMoves}
        onPlaySuggestedSan={onPlaySuggestedSan}
      />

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
        <div className="rounded-lg border border-line bg-bg p-2.5">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              Moves ({fenMoves.length} ply)
            </span>
            {canSave && onSaveLine && !showSaveForm && (
              <button
                type="button"
                className="btn min-h-[28px] px-2.5 py-0.5 text-[12px]"
                onClick={openSaveForm}
              >
                Save to notebook
              </button>
            )}
          </div>

          {showSaveForm && (
            <div className="mb-2 grid gap-2 rounded-md border border-line bg-elevated p-2.5">
              <input
                type="text"
                className="field h-[34px] w-full text-[13px]"
                placeholder="Opening / game name (e.g. Sicilian Defense)"
                aria-label="Opening or game name"
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitSave();
                  if (e.key === "Escape") setSaveOpen(false);
                }}
              />
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  className="field h-[34px] min-w-[140px] flex-1 text-[13px]"
                  placeholder="Variation (e.g. Counter vs Alapin)"
                  aria-label="Variation name"
                  value={saveVari}
                  onChange={(e) => setSaveVari(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitSave();
                    if (e.key === "Escape") setSaveOpen(false);
                  }}
                />
                <select
                  className="field-select h-[34px] w-[100px] text-[13px]"
                  aria-label="Side to practice"
                  value={saveSide}
                  onChange={(e) => setSaveSide(e.target.value as ChessColor)}
                >
                  <option value="w">White</option>
                  <option value="b">Black</option>
                </select>
              </div>
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  className="btn min-h-[30px] px-2.5 py-1 text-[12px]"
                  onClick={() => setSaveOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary min-h-[30px] px-3 py-1 text-[12px]"
                  onClick={commitSave}
                >
                  Save line
                </button>
              </div>
            </div>
          )}

          <div className="grid max-h-[220px] grid-cols-[34px_1fr_1fr] content-start gap-y-0.5 overflow-auto text-[13px]">
            {moveRows.map((item) => {
              if (item.type === "num") {
                return (
                  <span key={item.key} className="py-0.5 text-muted">
                    {item.label}
                  </span>
                );
              }
              if (item.type === "ellipsis") {
                return (
                  <span key={item.key} className="text-muted">
                    …
                  </span>
                );
              }
              const ply = item.index + 1;
              return (
                <button
                  key={item.key}
                  type="button"
                  className={`cursor-pointer rounded-md border-0 px-2 py-1 text-left transition-colors ${
                    fenPly === ply
                      ? "mv-on"
                      : "bg-transparent text-ink hover:bg-hover"
                  }`}
                  onClick={() => onGo(ply)}
                >
                  {item.san}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <p className="m-0 text-[12px] text-muted">
        Tip: move pieces on the board to plan openings and counter-lines — click
        any earlier move to branch and test replies.
      </p>
    </div>
  );
}
