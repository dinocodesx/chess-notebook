import { isUnderLine } from "../../lib/chessUtils.js";
import { MARK_COLOR_LABELS, MARK_COLORS } from "../../lib/constants.js";
import { gameToPgn } from "../../lib/pgnExport.js";
import { openPrintableStudySheet } from "../../lib/printSheet.js";
import MoveList from "../chess/MoveList.jsx";
import DangerButton from "../ui/DangerButton.jsx";
import SoundToggleButton from "../ui/SoundToggleButton.jsx";
import GameEditForm from "./GameEditForm.jsx";

const TABS = [
  ["practice", "Practise"],
  ["study", "Study"],
  ["record", "Edit"],
];

export default function PlayControls({
  title,
  drill,
  mode,
  side,
  line,
  tree,
  step,
  view,
  msg,
  ink,
  drawing,
  settings,
  onToggleSound,
  opening,
  blindfold = "off",
  onBlindfoldChange,
  onPlayFromPosition,
  gameId,
  form,
  currentChess,
  branchChoices,
  moveRows,
  movesRef,
  notesOpen,
  onToggleNotes,
  onResetMode,
  onGo,
  onSetHint,
  onFlip,
  onCopyFen,
  onExportPgn,
  onAnalyze,
  onChooseBranch,
  onMakeMainLine,
  onDeleteFromHere,
  onSetInk,
  onToggleDrawing,
  onClearMarks,
  onUpdateForm,
  onChangeSide,
  onApplyPgnOrFen,
  onOpenFenBuilder,
  onSave,
}) {
  return (
    <aside className="play-aside flex w-[min(92vw,340px)] flex-wrap content-start gap-2.5">
      <div className="flex w-full items-start justify-between gap-2">
        <h2 className="m-0 min-w-0 flex-1 text-[1.1rem] font-bold leading-snug md:text-[1.28rem]">
          {title}
        </h2>
        {onToggleSound && (
          <SoundToggleButton soundOn={+settings.sound} onToggle={onToggleSound} />
        )}
      </div>

      {opening && (
        <div className="flex w-full items-center gap-2 rounded-md border border-line bg-bg px-2.5 py-1.5 text-[12px]">
          <span className="rounded bg-elevated px-1.5 py-0.5 font-mono font-semibold text-ink">
            {opening.eco}
          </span>
          <span className="truncate text-muted">{opening.name}</span>
        </div>
      )}

      {!drill && (
        <div role="group" aria-label="Mode" className="tab-bar">
          {TABS.map(([m, label]) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              className="tab-btn"
              onClick={() => {
                if (mode !== m) onResetMode(m);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {mode === "practice" && (
        <select
          className="field-select w-full"
          aria-label="Your side"
          value={side}
          onChange={(e) => onResetMode("practice", e.target.value)}
        >
          <option value="w">I play White</option>
          <option value="b">I play Black</option>
          <option value="both">I play both sides</option>
        </select>
      )}

      {mode !== "record" && line.length > 0 && (
        <div className="w-full text-[12.5px] text-muted">
          <span>
            Move {step} of {line.length}
          </span>
          <div className="mt-1 h-1.5 rounded-full bg-bg">
            <i
              className="block h-full rounded-full bg-accent transition-[width] duration-200"
              style={{ width: `${(step / line.length) * 100}%` }}
            />
          </div>
        </div>
      )}

      <div
        aria-live="polite"
        className="min-h-[44px] w-full rounded-md border border-line bg-bg px-3 py-2 text-[0.93em]"
      >
        {msg}
      </div>

      <div className="flex w-full gap-1.5">
        <button
          type="button"
          className="btn flex-1"
          aria-label="First move"
          onClick={() => onGo(0)}
        >
          ⏮
        </button>
        <button
          type="button"
          className="btn flex-1"
          aria-label="Previous move"
          onClick={() => onGo(view - 1)}
        >
          ◀
        </button>
        <button
          type="button"
          className="btn flex-1"
          aria-label="Next move"
          onClick={() => onGo(view + 1)}
        >
          ▶
        </button>
        <button
          type="button"
          className="btn flex-1"
          aria-label="Latest move"
          onClick={() => onGo(1e4)}
        >
          ⏭
        </button>
      </div>

      <div className="flex w-full flex-wrap gap-1.5">
        {mode === "practice" && (
          <button
            type="button"
            className="btn text-[13px]"
            onClick={() => onResetMode("practice")}
          >
            Restart
          </button>
        )}
        {mode === "practice" && !!settings.hints && (
          <button type="button" className="btn text-[13px]" onClick={onSetHint}>
            Show hint
          </button>
        )}
        <button type="button" className="btn text-[13px]" onClick={onFlip}>
          Flip board
        </button>
        <button
          type="button"
          className="btn text-[13px]"
          title="Copy current position FEN (c)"
          onClick={onCopyFen}
        >
          Copy FEN
        </button>
        {gameId && mode !== "practice" && (
          <button
            type="button"
            className="btn text-[13px]"
            onClick={() => onExportPgn?.([gameId])}
          >
            Export PGN
          </button>
        )}
        {mode !== "practice" && onAnalyze && (
          <button
            type="button"
            className="btn text-[13px]"
            title="Analyze with Stockfish"
            onClick={() => {
              const activeMoves = tree[0]?.length ? tree[0] : line;
              if (activeMoves.length) {
                const pgn = gameToPgn({
                  name: form.name || "Game",
                  vari: form.vari || "",
                  kind: form.kind,
                  fen: form.fen,
                  moves: activeMoves.join(" "),
                  white: form.white,
                  black: form.black,
                  place: form.place,
                  year: form.year,
                  branches: [],
                  comments: {},
                  marks: {},
                });
                onAnalyze({ tab: "pgn", pgn });
              } else {
                onAnalyze({ tab: "fen", fen: currentChess.fen() });
              }
            }}
          >
            Analyze
          </button>
        )}
        {onPlayFromPosition && (
          <button
            type="button"
            className="btn text-[13px]"
            title="Play vs Bot from this position"
            onClick={() =>
              onPlayFromPosition({
                fen: currentChess.fen(),
                side: currentChess.turn(),
              })
            }
          >
            vs Bot
          </button>
        )}
        {mode !== "practice" && (
          <button
            type="button"
            className="btn text-[13px]"
            title="Open printable study sheet / PDF"
            onClick={() =>
              openPrintableStudySheet({
                title,
                fen: form.fen,
                moves: tree[0]?.length ? tree[0] : line,
                notes: form.notes,
                flipped: side === "b",
                meta: [form.kind, form.white && form.black ? `${form.white} vs ${form.black}` : "", form.place, form.year]
                  .filter(Boolean)
                  .join(" · "),
              })
            }
          >
            Print PDF
          </button>
        )}
        {onBlindfoldChange && (
          <select
            className="field-select h-[34px] text-[12.5px]"
            aria-label="Blindfold mode"
            value={blindfold}
            onChange={(e) => onBlindfoldChange(e.target.value)}
          >
            <option value="off">Pieces: Normal</option>
            <option value="fade">Pieces: Faded</option>
            <option value="hidden">Pieces: Blindfold</option>
          </select>
        )}
      </div>

      {(branchChoices.length > 1 || (mode === "record" && view > 0)) && (
        <div className="flex w-full flex-wrap items-center gap-1.5">
          {branchChoices.length > 1 && (
            <>
              <span className="text-[13px] text-muted">Choose a line:</span>
              {branchChoices.map((san) => (
                <button
                  key={san}
                  type="button"
                  className={`btn text-[13px]${line[view] === san ? " btn-primary" : ""}`}
                  onClick={() => {
                    const nextL = tree.find(
                      (l) =>
                        l.length > view &&
                        isUnderLine(l, line, view) &&
                        l[view] === san,
                    );
                    if (nextL) onChooseBranch(nextL);
                  }}
                >
                  {san}
                </button>
              ))}
            </>
          )}
          {mode === "record" && view > 0 && (
            <>
              {line !== tree[0] && tree.includes(line) && (
                <button
                  type="button"
                  className="btn text-[13px]"
                  onClick={onMakeMainLine}
                >
                  Make main line
                </button>
              )}
              <DangerButton
                label={`Delete from ${line[view - 1]}`}
                onConfirm={onDeleteFromHere}
              />
            </>
          )}
        </div>
      )}

      <div className="w-full rounded-lg border border-line bg-bg p-1.5">
        <MoveList
          moveRows={moveRows}
          movesRef={movesRef}
          view={view}
          mode={mode}
          tree={tree}
          line={line}
          onGo={onGo}
        />
      </div>

      {mode !== "record" && (
        <div className="flex w-full items-center gap-2 border-t border-line pt-3">
          {MARK_COLORS.map((color, idx) => (
            <button
              key={color}
              type="button"
              aria-label={MARK_COLOR_LABELS[idx]}
              className={`h-[28px] w-[28px] cursor-pointer rounded-full border-2 transition-transform ${
                ink === idx
                  ? "scale-105 border-ink shadow-[inset_0_0_0_3px_var(--surface)]"
                  : "border-transparent opacity-80 hover:opacity-100"
              }`}
              style={{ background: color }}
              onClick={() => onSetInk(idx)}
            />
          ))}
          {mode === "practice" && (
            <button
              type="button"
              aria-pressed={drawing}
              className={`btn ml-auto text-[13px]${drawing ? " btn-primary" : ""}`}
              onClick={onToggleDrawing}
            >
              Draw
            </button>
          )}
          <button
            type="button"
            className={`btn text-[13px]${mode !== "practice" ? " ml-auto" : ""}`}
            onClick={onClearMarks}
          >
            Clear marks
          </button>
        </div>
      )}

      {mode === "record" ? (
        <GameEditForm
          form={form}
          onUpdateForm={onUpdateForm}
          onChangeSide={onChangeSide}
          onApplyPgnOrFen={onApplyPgnOrFen}
          onOpenFenBuilder={onOpenFenBuilder}
          onSave={onSave}
        />
      ) : (
        form.notes.trim() && (
          <div className="w-full border-t border-line pt-3">
            <button
              type="button"
              aria-expanded={notesOpen}
              className="flex w-full cursor-pointer items-center justify-between rounded-md border border-line bg-bg px-3 py-2 text-left text-ink transition-colors hover:border-line-strong hover:bg-hover"
              onClick={onToggleNotes}
            >
              <span className="flex items-center gap-2 font-medium">
                <span>{notesOpen ? "▾" : "▸"}</span>
                <span>Notes</span>
              </span>
              <span className="text-[13px] text-muted">
                {notesOpen ? "Hide" : "Show"}
              </span>
            </button>
            {notesOpen && (
              <p className="m-0 mt-3 w-full whitespace-pre-wrap rounded-md bg-bg p-3 text-[0.93em] leading-relaxed">
                {form.notes}
              </p>
            )}
          </div>
        )
      )}
    </aside>
  );
}
