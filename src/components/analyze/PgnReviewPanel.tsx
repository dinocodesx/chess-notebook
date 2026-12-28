import { useEffect, useMemo, useRef } from "react";
import type {
  ChessColor,
  EngineResult,
  EvalScore,
  MoveReview,
  NotebookMoveSuggestion,
  OnlinePlatform,
  OpeningInfo,
} from "../../types";
import { buildMoveRows } from "../../lib/chess/chessUtils";
import { STARTING_FEN } from "../../lib/chess/fenUtils";
import {
  formatEval,
  formatPvLine,
  MOVE_BADGES,
} from "../../lib/engine/evaluation";
import {
  countPiecesInFen,
  type ExplorerDbResult,
  type TablebaseResult,
} from "../../lib/online/externalLookups";
import { formatClockCompact } from "../../lib/pgn/clockUtils";
import OpeningBadge from "../chess/OpeningBadge";
import AltLineCard from "./AltLineCard";
import {
  moveLabelAt,
  type AltLineState,
  type ParsedReviewGame,
  type ReviewSummary,
} from "./analyzeUtils";
import OnlineImportDrawer from "./OnlineImportDrawer";
import ReviewSummaryCard from "./ReviewSummaryCard";

interface PgnReviewPanelProps {
  pgnInput: string;
  onPgnInputChange: (val: string) => void;
  pgnDepth: number;
  onPgnDepthChange: (depth: number) => void;
  pgnError: string;
  parsedGame: ParsedReviewGame | null;
  pgnPly: number;
  pgnEvals: ReadonlyArray<EngineResult | null>;
  pgnProgress: { done: number; total: number } | null;
  pgnAnalyzing: boolean;
  pgnDeepResult: EngineResult | null;
  pgnFilterBadOnly: boolean;
  onToggleFilterBadOnly: () => void;
  pgnSaved: boolean;
  moveReviews: ReadonlyArray<MoveReview | null>;
  reviewSummary: ReviewSummary;
  currentReview: MoveReview | null;
  currentEval: EvalScore | null;
  currentOpening: OpeningInfo | null;
  notebookMoves: readonly NotebookMoveSuggestion[];
  engineBusy: boolean;
  autoPlaying: boolean;
  onToggleAutoPlay: () => void;
  playerName: (side: ChessColor) => string;
  lichessUsername?: string;
  chessComUsername?: string;
  defaultOnlinePlatform?: OnlinePlatform;
  autoFetchOnline?: boolean;
  canSave: boolean;
  onLoadFile: (file: File) => void;
  onLoadOnlinePgn: (pgn: string, meta: { source: OnlinePlatform }) => void;
  onAnalyzeGame: () => void;
  onStop: () => void;
  onSaveGame: () => void;
  onExportAnnotatedPgn: () => void;
  onSaveMistakePuzzles: () => void;
  onSaveSinglePuzzle: (rv: MoveReview) => void;
  onClear: () => void;
  onGo: (ply: number) => void;
  onJumpMistake: (dir: number) => void;
  onAnalyzeCurrentPos: () => void;
  onExploreFen: (fen: string) => void;
  onPlaySuggestedUci: (uci: string | null) => void;
  onPlaySuggestedSan: (san: string) => void;
  altLine: AltLineState | null;
  altPly: number;
  altFen: string | null;
  altResult: EngineResult | null;
  altSearching: boolean;
  onStepAlt: (ply: number) => void;
  onExitAlt: () => void;
  onSaveAltLine?: () => void;
  retryState?: {
    idx: number;
    total: number;
    solved: number;
    badMoveSan: string;
    feedback: string;
    resolved: boolean;
  } | null;
  onStartRetryMistakes?: () => void;
  onRetrySkip?: () => void;
  onRetryHint?: () => void;
  onRetryExit?: () => void;
  onlineDbState?: {
    masters: ExplorerDbResult | null;
    tablebase: TablebaseResult | null;
    loading: "masters" | "tablebase" | null;
    error: string;
  };
  onFetchMasters?: () => void;
  onFetchTablebase?: () => void;
  currentFen?: string;
}

export default function PgnReviewPanel({
  pgnInput,
  onPgnInputChange,
  pgnDepth,
  onPgnDepthChange,
  pgnError,
  parsedGame,
  pgnPly,
  pgnEvals,
  pgnProgress,
  pgnAnalyzing,
  pgnDeepResult,
  pgnFilterBadOnly,
  onToggleFilterBadOnly,
  pgnSaved,
  moveReviews,
  reviewSummary,
  currentReview,
  currentEval,
  currentOpening,
  notebookMoves,
  engineBusy,
  autoPlaying,
  onToggleAutoPlay,
  playerName,
  lichessUsername = "",
  chessComUsername = "",
  defaultOnlinePlatform = "chess.com",
  autoFetchOnline = false,
  canSave,
  onLoadFile,
  onLoadOnlinePgn,
  onAnalyzeGame,
  onStop,
  onSaveGame,
  onExportAnnotatedPgn,
  onSaveMistakePuzzles,
  onSaveSinglePuzzle,
  onClear,
  onGo,
  onJumpMistake,
  onAnalyzeCurrentPos,
  onExploreFen,
  onPlaySuggestedUci,
  onPlaySuggestedSan,
  altLine,
  altPly,
  altFen,
  altResult,
  altSearching,
  onStepAlt,
  onExitAlt,
  onSaveAltLine,
  retryState = null,
  onStartRetryMistakes,
  onRetrySkip,
  onRetryHint,
  onRetryExit,
  onlineDbState,
  onFetchMasters,
  onFetchTablebase,
  currentFen = "",
}: PgnReviewPanelProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const movesRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const M = movesRef.current;
    if (!M) return;
    const on = M.querySelector<HTMLElement>(".mv-on");
    if (on) M.scrollTop = on.offsetTop - M.clientHeight / 2;
  }, [pgnPly, parsedGame]);

  const moveRows = useMemo(
    () =>
      parsedGame
        ? buildMoveRows(
            parsedGame.moves,
            parsedGame.baseFen === STARTING_FEN ? "" : parsedGame.baseFen,
          )
        : [],
    [parsedGame],
  );

  const reviewByPly = useMemo(() => {
    const map = new Map<number, MoveReview>();
    for (const r of moveReviews) {
      if (r) map.set(r.ply, r);
    }
    return map;
  }, [moveReviews]);

  const isNegativeReview =
    currentReview &&
    (currentReview.kind === "inaccuracy" ||
      currentReview.kind === "mistake" ||
      currentReview.kind === "blunder");

  return (
    <div className="grid w-full gap-2.5">
      <input
        ref={fileRef}
        type="file"
        accept=".pgn,.txt,application/x-chess-pgn,text/plain"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onLoadFile(file);
        }}
      />

      <OnlineImportDrawer
        onSelectPgn={onLoadOnlinePgn}
        lichessUsername={lichessUsername}
        chessComUsername={chessComUsername}
        defaultPlatform={defaultOnlinePlatform}
        autoFetch={autoFetchOnline}
      />

      <textarea
        className="field-area w-full font-mono text-[12.5px]"
        rows={3}
        placeholder={"Paste PGN here, e.g.\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 ..."}
        aria-label="PGN to analyze"
        value={pgnInput}
        onChange={(e) => onPgnInputChange(e.target.value)}
      />

      {pgnError && <p className="m-0 text-[13px] text-blunder">{pgnError}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <select
          className="field-select h-[38px] flex-1 text-[13px]"
          aria-label="Review depth"
          value={pgnDepth}
          onChange={(e) => onPgnDepthChange(+e.target.value)}
        >
          <option value={8}>Very fast (depth 8)</option>
          <option value={10}>Fast (depth 10)</option>
          <option value={12}>Balanced (depth 12)</option>
          <option value={14}>Deep (depth 14)</option>
          <option value={16}>Deeper (depth 16)</option>
          <option value={18}>Very deep (depth 18)</option>
          <option value={20}>Max (depth 20)</option>
        </select>
        <button
          type="button"
          className="btn text-[13px]"
          onClick={() => fileRef.current?.click()}
        >
          .pgn file
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {pgnAnalyzing ? (
          <button
            type="button"
            className="btn btn-primary flex-1 text-[14px]"
            onClick={onStop}
          >
            Stop ({pgnProgress?.done || 0}/{pgnProgress?.total || 0})
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary flex-1 text-[14px]"
            disabled={!pgnInput.trim()}
            onClick={onAnalyzeGame}
          >
            Analyze game
          </button>
        )}
        {parsedGame && !pgnSaved && canSave && (
          <button type="button" className="btn text-[13px]" onClick={onSaveGame}>
            Save
          </button>
        )}
        {parsedGame && (
          <button
            type="button"
            className="btn text-[13px]"
            title="Auto-play game (A)"
            onClick={onToggleAutoPlay}
          >
            {autoPlaying ? "Pause" : "Auto"}
          </button>
        )}
        {(pgnInput || parsedGame) && (
          <button type="button" className="btn text-[13px]" onClick={onClear}>
            Clear
          </button>
        )}
      </div>

      <OpeningBadge opening={currentOpening} />

      {pgnProgress && (
        <div className="w-full text-[12.5px] text-muted">
          <div className="mb-1 flex justify-between">
            <span>Analyzing positions…</span>
            <span>
              {pgnProgress.done} / {pgnProgress.total}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-bg">
            <i
              className="block h-full rounded-full bg-accent transition-[width] duration-150"
              style={{
                width: `${(pgnProgress.done / Math.max(1, pgnProgress.total)) * 100}%`,
              }}
            />
          </div>
        </div>
      )}

      {parsedGame && reviewSummary.hasAny && (
        <ReviewSummaryCard
          parsedGame={parsedGame}
          pgnEvals={pgnEvals}
          pgnPly={pgnPly}
          reviewSummary={reviewSummary}
          moveReviews={moveReviews}
          playerName={playerName}
          pgnFilterBadOnly={pgnFilterBadOnly}
          canSave={canSave}
          onGo={onGo}
          onJumpMistake={onJumpMistake}
          onToggleFilterBadOnly={onToggleFilterBadOnly}
          onExportAnnotatedPgn={onExportAnnotatedPgn}
          onSaveMistakePuzzles={onSaveMistakePuzzles}
          onStartRetryMistakes={onStartRetryMistakes}
        />
      )}

      {retryState && (
        <div
          className="rounded-lg border p-3 text-[13px]"
          style={{
            borderColor: "var(--accent)",
            background: "color-mix(in srgb, var(--accent) 10%, var(--bg))",
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <strong>
              Retry Mistakes ({retryState.idx + 1}/{retryState.total})
            </strong>
            <span className="font-mono text-[12px] text-good">
              Solved {retryState.solved}
            </span>
          </div>
          <p className="m-0 mt-1 text-[12.5px] text-muted">
            Find a better move than <strong className="text-ink">{retryState.badMoveSan}</strong>.
          </p>
          {retryState.feedback && (
            <div className="mt-1.5 text-[12.5px] text-ink">
              {retryState.feedback}
            </div>
          )}
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {!retryState.resolved && onRetryHint && (
              <button
                type="button"
                className="btn min-h-[28px] px-2 py-0.5 text-[12px]"
                onClick={onRetryHint}
              >
                Hint
              </button>
            )}
            {onRetrySkip && (
              <button
                type="button"
                className="btn min-h-[28px] px-2 py-0.5 text-[12px]"
                onClick={onRetrySkip}
              >
                {retryState.resolved ? "Next →" : "Skip"}
              </button>
            )}
            {onRetryExit && (
              <button
                type="button"
                className="btn min-h-[28px] px-2 py-0.5 text-[12px]"
                onClick={onRetryExit}
              >
                Exit
              </button>
            )}
          </div>
        </div>
      )}

      {parsedGame && altLine && (
        <AltLineCard
          altLine={altLine}
          altPly={altPly}
          altFen={altFen}
          altResult={altResult}
          altSearching={altSearching}
          onStepAlt={onStepAlt}
          onExitAlt={onExitAlt}
          onPlaySuggestedUci={onPlaySuggestedUci}
          onSaveAltLine={onSaveAltLine}
          canSaveAltLine={canSave && !!onSaveAltLine}
        />
      )}

      {parsedGame && !altLine && (
        <div className="rounded-lg border border-line bg-bg p-3 text-[13.5px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong>
              {moveLabelAt(parsedGame.baseFen, parsedGame.moves, pgnPly)}
            </strong>
            <span className="font-mono text-[13px] font-semibold text-muted">
              {currentEval ? formatEval(currentEval) : "—"}
            </span>
          </div>

          {currentReview && (
            <div className="mt-2 grid gap-1.5 text-[13px]">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="rounded px-1.5 py-0.5 text-[11.5px] font-bold text-[#111111]"
                  style={{
                    background:
                      MOVE_BADGES[currentReview.kind]?.color || "#888",
                  }}
                >
                  {MOVE_BADGES[currentReview.kind]?.label}
                  {MOVE_BADGES[currentReview.kind]?.symbol
                    ? ` ${MOVE_BADGES[currentReview.kind].symbol}`
                    : ""}
                </span>
                <span className="font-mono text-[12px] text-muted">
                  {formatEval(currentReview.prevEval)} →{" "}
                  {formatEval(currentReview.nextEval)}
                </span>
                {currentReview.cpLoss > 0 && (
                  <span className="text-[12px] text-muted">
                    (−{(currentReview.cpLoss / 100).toFixed(2)})
                  </span>
                )}
              </div>

              {isNegativeReview &&
                currentReview.bestSan &&
                currentReview.bestSan !== currentReview.san && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-elevated px-2.5 py-1.5 text-[12.5px]">
                    <span>
                      Best was{" "}
                      <strong className="text-good">
                        {currentReview.bestSan}
                      </strong>
                      {currentReview.bestPvSan.length > 1 && (
                        <span className="ml-1.5 text-muted">
                          (
                          {formatPvLine(
                            currentReview.fenBefore,
                            currentReview.bestPvSan,
                            6,
                          )}
                          )
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {canSave && (
                        <button
                          type="button"
                          className="cursor-pointer rounded border border-line bg-bg px-2 py-0.5 text-[11.5px] text-ink hover:border-line-strong"
                          onClick={() => onSaveSinglePuzzle(currentReview)}
                        >
                          + Puzzle
                        </button>
                      )}
                      <button
                        type="button"
                        className="cursor-pointer rounded border border-line bg-bg px-2 py-0.5 text-[11.5px] text-ink hover:border-line-strong"
                        onClick={() => onExploreFen(currentReview.fenBefore)}
                      >
                        Explore
                      </button>
                    </div>
                  </div>
                )}
            </div>
          )}

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <button
              type="button"
              className="btn min-h-[32px] px-2.5 py-1 text-[12.5px]"
              disabled={engineBusy}
              onClick={onAnalyzeCurrentPos}
            >
              Analyze this position (Multi-PV)
            </button>
            {onFetchMasters && (
              <button
                type="button"
                className="btn min-h-[32px] px-2.5 py-1 text-[12px]"
                disabled={onlineDbState?.loading === "masters"}
                title="Opt-in online lookup cached locally for offline use"
                onClick={onFetchMasters}
              >
                {onlineDbState?.loading === "masters" ? "Loading…" : "Master DB"}
              </button>
            )}
            {onFetchTablebase && currentFen && countPiecesInFen(currentFen) <= 7 && (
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
          </div>

          {onlineDbState?.error && (
            <div className="mt-2 text-[12px] text-blunder">
              {onlineDbState.error}
            </div>
          )}

          {onlineDbState?.masters && (
            <div className="mt-2 rounded-md border border-line bg-elevated p-2 text-[12px]">
              <div className="mb-1 flex justify-between text-[11px] text-muted">
                <span className="font-semibold uppercase">
                  Masters DB ({onlineDbState.masters.total}g)
                </span>
                {onlineDbState.masters.fromCache && <span>Cached offline</span>}
              </div>
              <div className="grid gap-1">
                {onlineDbState.masters.moves.slice(0, 4).map((m) => (
                  <button
                    key={m.san}
                    type="button"
                    className="flex items-center justify-between rounded border-0 bg-bg px-2 py-1 text-left font-mono text-[11.5px] text-ink hover:bg-hover"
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

          {onlineDbState?.tablebase && (
            <div className="mt-2 rounded-md border border-line bg-elevated p-2 text-[12px]">
              <div className="mb-1 flex justify-between text-[11px] text-muted">
                <span className="font-semibold uppercase">
                  Syzygy: {onlineDbState.tablebase.category}
                  {onlineDbState.tablebase.dtm !== null
                    ? ` (DTM ${onlineDbState.tablebase.dtm})`
                    : onlineDbState.tablebase.dtz !== null
                      ? ` (DTZ ${onlineDbState.tablebase.dtz})`
                      : ""}
                </span>
                {onlineDbState.tablebase.fromCache && <span>Cached offline</span>}
              </div>
              <div className="flex flex-wrap gap-1">
                {onlineDbState.tablebase.moves.slice(0, 5).map((m) => (
                  <button
                    key={m.san}
                    type="button"
                    className="rounded border border-line bg-bg px-2 py-0.5 font-mono text-[11.5px] text-ink hover:border-line-strong"
                    onClick={() => onPlaySuggestedUci(m.uci)}
                  >
                    {m.san} <span className="text-muted">{m.category}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {pgnDeepResult?.fen === parsedGame.fens[pgnPly] &&
            pgnDeepResult.lines?.length > 0 && (
              <div className="mt-2.5 grid gap-1 border-t border-line pt-2 text-[12.5px]">
                <div className="text-[11.5px] text-muted">
                  Depth {pgnDeepResult.depth}
                </div>
                {pgnDeepResult.lines.map((ln) => (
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
                      {formatPvLine(parsedGame.fens[pgnPly], ln.pvSan, 7)}
                    </span>
                  </button>
                ))}
              </div>
            )}
        </div>
      )}

      {notebookMoves?.length > 0 && (
        <div className="rounded-lg border border-line bg-bg px-2.5 py-2 text-[12px]">
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
            In your notebook
          </div>
          <div className="flex flex-wrap gap-1.5">
            {notebookMoves.map((m) => (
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
      )}

      {parsedGame ? (
        <div
          ref={movesRef}
          className="relative max-h-[420px] w-full overflow-auto rounded-lg border border-line bg-bg p-1.5 text-[13.5px] min-[900px]:max-h-[min(68dvh,620px)]"
        >
          {pgnFilterBadOnly ? (
            <div className="grid gap-1">
              {moveReviews
                .filter(
                  (r): r is MoveReview =>
                    !!r &&
                    (r.kind === "blunder" ||
                      r.kind === "mistake" ||
                      r.kind === "inaccuracy"),
                )
                .map((r) => (
                  <button
                    key={r.ply}
                    type="button"
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded border-0 px-2 py-1.5 text-left transition-colors ${
                      pgnPly === r.ply
                        ? "mv-on"
                        : "bg-transparent text-ink hover:bg-hover"
                    }`}
                    onClick={() => onGo(r.ply)}
                  >
                    <span>
                      {moveLabelAt(parsedGame.baseFen, parsedGame.moves, r.ply)}{" "}
                      <span
                        className="font-bold"
                        style={{
                          color:
                            pgnPly === r.ply
                              ? "inherit"
                              : MOVE_BADGES[r.kind].color,
                        }}
                      >
                        {MOVE_BADGES[r.kind].symbol}
                      </span>
                    </span>
                    <span className="font-mono text-[12px] opacity-85">
                      best: {r.bestSan || "—"}
                    </span>
                  </button>
                ))}
            </div>
          ) : (
            <div className="grid grid-cols-[34px_1fr_1fr] content-start gap-y-0.5">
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
                const rv = reviewByPly.get(ply);
                const badge =
                  rv && rv.kind !== "good" && rv.kind !== "best"
                    ? MOVE_BADGES[rv.kind]
                    : null;
                const isActive = pgnPly === ply;
                const score = pgnEvals[ply]?.score;
                const clk = parsedGame.hasClocks ? parsedGame.clocks[ply - 1] : null;
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={`flex cursor-pointer items-center justify-between gap-1 rounded-md border-0 px-2 py-1 text-left transition-colors ${
                      isActive
                        ? "mv-on"
                        : "bg-transparent text-inherit hover:bg-hover"
                    }`}
                    onClick={() => onGo(ply)}
                  >
                    <span className="flex items-center gap-1">
                      <span>{item.san}</span>
                      {badge && (
                        <span
                          className="font-bold"
                          style={{
                            color: isActive ? "inherit" : badge.color,
                          }}
                        >
                          {badge.symbol}
                        </span>
                      )}
                      {clk !== null && clk !== undefined && (
                        <span className="font-mono text-[9.5px] opacity-55">
                          {formatClockCompact(clk)}
                        </span>
                      )}
                    </span>
                    {score && (
                      <span className="font-mono text-[11px] opacity-65">
                        {formatEval(score).replace(/^\+/, "")}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <p className="m-0 text-[13px] text-muted">
          Paste a PGN, load a <code>.pgn</code> file, or fetch recent games from
          Chess.com / Lichess above. Shortcuts: <code>←</code>/<code>→</code>{" "}
          step, <code>E</code> next issue, <code>A</code> auto-play,{" "}
          <code>F</code> flip.
        </p>
      )}
    </div>
  );
}
