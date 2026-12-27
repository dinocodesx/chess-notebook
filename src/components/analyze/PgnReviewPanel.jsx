import { useEffect, useMemo, useRef } from "react";
import { buildMoveRows, makeBoard } from "../../lib/chessUtils.js";
import { formatEval, formatPvLine, MOVE_BADGES } from "../../lib/engine.js";
import { STARTING_FEN } from "../../lib/fenUtils.js";
import { EvalGraph } from "../chess/EvalBar.jsx";
import OnlineImportDrawer from "./OnlineImportDrawer.jsx";

function moveLabelAt(baseFen, moves, ply) {
  if (ply <= 0 || !moves[ply - 1]) return "Starting position";
  const b = makeBoard(baseFen === STARTING_FEN ? "" : baseFen);
  for (let i = 0; i < ply - 1; i++) b.move(moves[i]);
  const num = b.fen().split(" ")[5];
  const isBlack = b.turn() === "b";
  return `${num}${isBlack ? "..." : "."} ${moves[ply - 1]}`;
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
}) {
  const fileRef = useRef(null);
  const movesRef = useRef(null);

  useEffect(() => {
    const M = movesRef.current;
    if (!M) return;
    const on = M.querySelector(".mv-on");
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
    const map = new Map();
    for (const r of moveReviews) {
      if (r) map.set(r.ply, r);
    }
    return map;
  }, [moveReviews]);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) onLoadFile(file);
  };

  return (
    <div className="grid w-full gap-2.5">
      <input
        ref={fileRef}
        type="file"
        accept=".pgn,.txt,application/x-chess-pgn,text/plain"
        hidden
        onChange={handleFileChange}
      />

      <OnlineImportDrawer onSelectPgn={onLoadOnlinePgn} />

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

      {currentOpening && (
        <div className="flex items-center gap-2 rounded-md border border-line bg-bg px-2.5 py-1.5 text-[12px]">
          <span className="rounded bg-elevated px-1.5 py-0.5 font-mono font-semibold text-ink">
            {currentOpening.eco}
          </span>
          <span className="truncate text-muted">{currentOpening.name}</span>
        </div>
      )}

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
        <>
          <EvalGraph evals={pgnEvals} currentPly={pgnPly} onSelectPly={onGo} />

          {/* Summary card with Chess.com-style badges */}
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-line bg-bg p-2.5 text-[12px]">
            {[
              ["w", reviewSummary.white, reviewSummary.whiteAcc],
              ["b", reviewSummary.black, reviewSummary.blackAcc],
            ].map(([side, stats, acc], idx) => (
              <div
                key={side}
                className={idx === 1 ? "border-l border-line pl-2.5" : ""}
              >
                <div className="mb-1 flex items-baseline justify-between font-semibold">
                  <span className="truncate">{playerName(side)}</span>
                  <span className="font-mono text-[13px]">
                    {acc !== null ? `${acc}%` : "—"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-2 gap-y-0.5 font-medium">
                  <span style={{ color: MOVE_BADGES.brilliant.color }}>
                    !! {stats.brilliant}
                  </span>
                  <span style={{ color: MOVE_BADGES.incredible.color }}>
                    ✦ {stats.incredible}
                  </span>
                  <span style={{ color: MOVE_BADGES.great.color }}>
                    ! {stats.great}
                  </span>
                  <span style={{ color: MOVE_BADGES.inaccuracy.color }}>
                    ?! {stats.inaccuracy}
                  </span>
                  <span style={{ color: MOVE_BADGES.mistake.color }}>
                    ? {stats.mistake}
                  </span>
                  <span style={{ color: MOVE_BADGES.blunder.color }}>
                    ?? {stats.blunder}
                  </span>
                </div>
                {(stats.openingAcc !== null ||
                  stats.middlegameAcc !== null ||
                  stats.endgameAcc !== null) && (
                  <div className="mt-1.5 flex flex-wrap gap-x-2 text-[10.5px] text-muted">
                    {stats.openingAcc !== null && (
                      <span>O {stats.openingAcc}%</span>
                    )}
                    {stats.middlegameAcc !== null && (
                      <span>M {stats.middlegameAcc}%</span>
                    )}
                    {stats.endgameAcc !== null && (
                      <span>E {stats.endgameAcc}%</span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Turning points (top 3 biggest swings) */}
          {reviewSummary.turningPoints.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
              <span className="text-muted">Key moments:</span>
              {reviewSummary.turningPoints.map((tp) => (
                <button
                  key={tp.ply}
                  type="button"
                  className="cursor-pointer rounded border border-line bg-bg px-2 py-0.5 font-mono text-ink transition-colors hover:border-line-strong hover:bg-hover"
                  onClick={() => onGo(tp.ply)}
                >
                  {moveLabelAt(parsedGame.baseFen, parsedGame.moves, tp.ply)}
                  <span
                    className="ml-1 font-bold"
                    style={{ color: MOVE_BADGES[tp.kind]?.color }}
                  >
                    {MOVE_BADGES[tp.kind]?.symbol}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Review tools */}
          <div className="flex flex-wrap items-center gap-1.5">
            {reviewSummary.badPlies.length > 0 && (
              <>
                <button
                  type="button"
                  className="btn min-h-[32px] flex-1 px-2 py-1 text-[12px]"
                  onClick={() => onJumpMistake(-1)}
                >
                  ← Prev issue
                </button>
                <button
                  type="button"
                  className="btn min-h-[32px] flex-1 px-2 py-1 text-[12px]"
                  onClick={() => onJumpMistake(1)}
                >
                  Next issue →
                </button>
                <button
                  type="button"
                  aria-pressed={pgnFilterBadOnly}
                  className={`btn min-h-[32px] px-2 py-1 text-[12px]${pgnFilterBadOnly ? " btn-primary" : ""}`}
                  onClick={onToggleFilterBadOnly}
                >
                  Issues
                </button>
              </>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              className="btn min-h-[32px] flex-1 px-2 py-1 text-[12px]"
              onClick={onExportAnnotatedPgn}
            >
              Export annotated PGN
            </button>
            {canSave && reviewSummary.badPlies.length > 0 && (
              <button
                type="button"
                className="btn min-h-[32px] flex-1 px-2 py-1 text-[12px]"
                onClick={onSaveMistakePuzzles}
              >
                Mistakes → Puzzles
              </button>
            )}
          </div>
        </>
      )}

      {/* Alternate line exploration card */}
      {parsedGame && altLine && (
        <div
          className="rounded-lg border p-3 text-[13px]"
          style={{
            borderColor: "var(--accent)",
            background: "color-mix(in srgb, var(--accent) 8%, var(--bg))",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong className="text-[13.5px]">Exploring alternate line</strong>
              <span className="ml-2 font-mono text-[12px] text-muted">
                {altSearching
                  ? `Depth ${altResult?.depth || 0}…`
                  : altResult?.fen === altFen && altResult?.score
                    ? formatEval(altResult.score)
                    : ""}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                className="btn min-h-[28px] px-2 py-0.5 text-[12px]"
                onClick={() => onStepAlt(altPly - 1)}
              >
                ← Undo
              </button>
              <button
                type="button"
                className="btn min-h-[28px] px-2 py-0.5 text-[12px]"
                onClick={onExitAlt}
              >
                Return to game
              </button>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1 font-mono text-[12.5px]">
            <span className="mr-1 font-sans text-[11px] uppercase tracking-wide text-muted">
              Line:
            </span>
            {altLine.moves.map((san, i) => (
              <button
                key={`${i}-${san}`}
                type="button"
                className={`cursor-pointer rounded border-0 px-1.5 py-0.5 transition-colors ${
                  altPly === i + 1
                    ? "mv-on"
                    : "bg-transparent text-ink hover:bg-hover"
                }`}
                onClick={() => onStepAlt(i + 1)}
              >
                {san}
              </button>
            ))}
          </div>

          {altResult?.fen === altFen && altResult.lines?.length > 0 && (
            <div className="mt-2 grid gap-1 border-t border-line pt-2 text-[12.5px]">
              {altResult.lines.map((ln) => (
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
                    {formatPvLine(altFen, ln.pvSan, 7)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Verdict card */}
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

              {(currentReview.kind === "inaccuracy" ||
                currentReview.kind === "mistake" ||
                currentReview.kind === "blunder") &&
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

          <div className="mt-2.5">
            <button
              type="button"
              className="btn min-h-[32px] px-2.5 py-1 text-[12.5px]"
              disabled={engineBusy}
              onClick={onAnalyzeCurrentPos}
            >
              Analyze this position (Multi-PV)
            </button>
          </div>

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

      {/* Offline Notebook Opening Explorer */}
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
                title={m.names.join(", ")}
                onClick={() => onPlaySuggestedSan(m.san)}
              >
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
                  (r) =>
                    r &&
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
                    <span>
                      {item.san}
                      {badge && (
                        <span
                          className="ml-1 font-bold"
                          style={{
                            color: isActive ? "inherit" : badge.color,
                          }}
                        >
                          {badge.symbol}
                        </span>
                      )}
                    </span>
                    {pgnEvals[ply]?.score && (
                      <span className="font-mono text-[11px] opacity-65">
                        {formatEval(pgnEvals[ply].score).replace(/^\+/, "")}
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
          Lichess / Chess.com above. Shortcuts: <code>←</code>/<code>→</code>{" "}
          step, <code>E</code> next issue, <code>A</code> auto-play,{" "}
          <code>F</code> flip.
        </p>
      )}
    </div>
  );
}
