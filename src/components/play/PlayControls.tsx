import type { RefObject } from "react";
import type { ChessInstance } from "../../lib/chess/chess.js";
import type {
  AnalyzeInitialData,
  BlindfoldMode,
  BotInitialSetup,
  CommentsMap,
  MarkColorIndex,
  MoveRow,
  OpeningInfo,
  PlayMode,
  Settings,
  SidePreference,
} from "../../types";
import { isUnderLine } from "../../lib/chess/chessUtils";
import { MARK_COLOR_LABELS, MARK_COLORS } from "../../lib/constants";
import { gameToPgn } from "../../lib/pgn/pgnExport";
import { openPrintableStudySheet } from "../../lib/pgn/printSheet";
import BlindfoldSelect from "../chess/BlindfoldSelect";
import MoveList from "../chess/MoveList";
import OpeningBadge from "../chess/OpeningBadge";
import BookmarkIcon from "../ui/BookmarkIcon";
import DangerButton from "../ui/DangerButton";
import RichText from "../ui/RichText";
import SoundToggleButton from "../ui/SoundToggleButton";
import GameEditForm, { type GameFormState } from "./GameEditForm";

const TABS: ReadonlyArray<readonly [PlayMode, string]> = [
  ["practice", "Practise"],
  ["study", "Study"],
  ["record", "Edit"],
];

interface PlayControlsProps {
  title: string;
  drill: string[][] | null;
  mode: PlayMode;
  side: SidePreference;
  line: string[];
  tree: string[][];
  step: number;
  view: number;
  msg: string;
  ink: MarkColorIndex;
  drawing: boolean;
  settings: Settings;
  onToggleSound?: () => void;
  isBookmarked?: boolean;
  onToggleBookmark?: (id: string) => void;
  opening: OpeningInfo | null;
  blindfold?: BlindfoldMode;
  onBlindfoldChange?: (mode: BlindfoldMode) => void;
  onPlayFromPosition?: (setup: BotInitialSetup) => void;
  gameId: string | null;
  form: GameFormState;
  currentChess: ChessInstance;
  branchChoices: string[];
  moveRows: MoveRow[];
  movesRef: RefObject<HTMLDivElement | null>;
  movePosKeys?: readonly string[] | null;
  comments?: CommentsMap | null;
  currentMoveComment?: string;
  currentMoveLabel?: string;
  isEditingMoveNote?: boolean;
  moveNoteDraft?: string;
  onMoveNoteDraftChange?: (val: string) => void;
  onEditMoveNote?: ((ply: number) => void) | null;
  onSaveMoveNote?: () => void;
  onDeleteMoveNote?: () => void;
  onCancelMoveNote?: () => void;
  notesOpen: boolean;
  onToggleNotes: () => void;
  onResetMode: (mode: PlayMode, side?: SidePreference) => void;
  onGo: (ply: number) => void;
  onSetHint: () => void;
  onFlip: () => void;
  onCopyFen: () => void;
  onExportPgn?: (target: string[]) => void;
  onAnalyze?: (data: AnalyzeInitialData) => void;
  onCheckMove?: () => void;
  checkBusy?: boolean;
  onChooseBranch: (nextLine: string[]) => void;
  onMakeMainLine: () => void;
  onDeleteFromHere: () => void;
  onSetInk: (ink: MarkColorIndex) => void;
  onToggleDrawing: () => void;
  onClearMarks: () => void;
  onUpdateForm: (patch: Partial<GameFormState>) => void;
  onChangeSide: (side: SidePreference) => void;
  onApplyPgnOrFen: (pgn: string, fen: string) => void;
  onOpenFenBuilder?: () => void;
  onSave: (asNew: boolean) => void;
}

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
  isBookmarked = false,
  onToggleBookmark,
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
  movePosKeys = null,
  comments = null,
  currentMoveComment = "",
  currentMoveLabel = "",
  isEditingMoveNote = false,
  moveNoteDraft = "",
  onMoveNoteDraftChange,
  onEditMoveNote = null,
  onSaveMoveNote,
  onDeleteMoveNote,
  onCancelMoveNote,
  notesOpen,
  onToggleNotes,
  onResetMode,
  onGo,
  onSetHint,
  onFlip,
  onCopyFen,
  onExportPgn,
  onAnalyze,
  onCheckMove,
  checkBusy = false,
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
}: PlayControlsProps) {
  return (
    <aside className="play-aside flex w-[min(92vw,340px)] flex-wrap content-start gap-2.5">
      <div className="flex w-full items-start justify-between gap-2">
        <h2 className="m-0 min-w-0 flex-1 text-[1.1rem] font-bold leading-snug md:text-[1.28rem]">
          {title}
        </h2>
        <div className="flex flex-none items-center gap-1.5">
          {gameId && !drill && onToggleBookmark && (
            <button
              type="button"
              aria-label={
                isBookmarked ? "Remove bookmark" : "Bookmark variation"
              }
              aria-pressed={isBookmarked}
              title={isBookmarked ? "Remove bookmark" : "Bookmark variation"}
              className={`btn flex h-[38px] w-[38px] flex-none items-center justify-center px-0 ${
                isBookmarked ? "border-accent text-accent" : ""
              }`}
              onClick={() => onToggleBookmark(gameId)}
            >
              <BookmarkIcon filled={isBookmarked} size={16} />
            </button>
          )}
          {onToggleSound && (
            <SoundToggleButton
              soundOn={+settings.sound}
              onToggle={onToggleSound}
            />
          )}
        </div>
      </div>

      <OpeningBadge opening={opening} className="w-full" />

      {form.tags.trim() && (
        <div className="flex w-full flex-wrap gap-1">
          {form.tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 8)
            .map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-line bg-bg px-2 py-0.5 text-[11px] text-muted"
              >
                #{tag}
              </span>
            ))}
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
          onChange={(e) =>
            onResetMode("practice", e.target.value as SidePreference)
          }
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

      <div className="grid w-full grid-cols-3 gap-1.5 max-[360px]:gap-1 [&_button]:max-[360px]:px-1 [&_button]:max-[360px]:text-[11.5px]">
        {mode === "practice" && (
          <button
            type="button"
            className="btn whitespace-nowrap px-2 text-[13px]"
            onClick={() => onResetMode("practice")}
          >
            Restart
          </button>
        )}
        {mode === "practice" && !!settings.hints && (
          <button
            type="button"
            className="btn whitespace-nowrap px-2 text-[13px]"
            onClick={onSetHint}
          >
            Show hint
          </button>
        )}
        <button
          type="button"
          className="btn whitespace-nowrap px-2 text-[13px]"
          onClick={onFlip}
        >
          Flip board
        </button>
        <button
          type="button"
          className="btn whitespace-nowrap px-2 text-[13px]"
          title="Copy current position FEN (c)"
          onClick={onCopyFen}
        >
          Copy FEN
        </button>
        {gameId && mode !== "practice" && (
          <button
            type="button"
            className="btn whitespace-nowrap px-2 text-[13px]"
            onClick={() => onExportPgn?.([gameId])}
          >
            Export PGN
          </button>
        )}
        {onCheckMove && (
          <button
            type="button"
            className="btn whitespace-nowrap px-2 text-[13px]"
            disabled={checkBusy}
            title="Quick Stockfish sanity check on the current move"
            onClick={onCheckMove}
          >
            {checkBusy ? "Checking…" : "Check move"}
          </button>
        )}
        {mode !== "practice" && onAnalyze && (
          <button
            type="button"
            className="btn whitespace-nowrap px-2 text-[13px]"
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
            className="btn whitespace-nowrap px-2 text-[13px]"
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
            className="btn whitespace-nowrap px-2 text-[13px]"
            title="Open printable study sheet / PDF"
            onClick={() =>
              openPrintableStudySheet({
                title,
                fen: form.fen,
                moves: tree[0]?.length ? tree[0] : line,
                notes: form.notes,
                flipped: side === "b",
                meta: [
                  form.kind,
                  form.white && form.black
                    ? `${form.white} vs ${form.black}`
                    : "",
                  form.place,
                  form.year,
                ]
                  .filter(Boolean)
                  .join(" · "),
              })
            }
          >
            Print PDF
          </button>
        )}
      </div>

      {(onBlindfoldChange || (mode === "record" && view > 0)) && (() => {
        const showEditActions = mode === "record" && view > 0;
        const canMakeMain =
          showEditActions && line !== tree[0] && tree.includes(line);
        return (
          <div className="grid w-full gap-1.5">
            {showEditActions && !canMakeMain && onBlindfoldChange ? (
              <div className="grid grid-cols-2 gap-1.5">
                <BlindfoldSelect
                  value={blindfold}
                  onChange={onBlindfoldChange}
                  className="w-full"
                />
                <DangerButton
                  label={`Delete from ${line[view - 1]}`}
                  className="btn w-full whitespace-nowrap px-2 text-[13px]"
                  onConfirm={onDeleteFromHere}
                />
              </div>
            ) : (
              <>
                {onBlindfoldChange && (
                  <BlindfoldSelect
                    value={blindfold}
                    onChange={onBlindfoldChange}
                    className="w-full"
                  />
                )}
                {showEditActions && (
                  <div
                    className={`grid gap-1.5 ${canMakeMain ? "grid-cols-2" : "grid-cols-1"}`}
                  >
                    {canMakeMain && (
                      <button
                        type="button"
                        className="btn w-full whitespace-nowrap px-2 text-[13px]"
                        onClick={onMakeMainLine}
                      >
                        Make main line
                      </button>
                    )}
                    <DangerButton
                      label={`Delete from ${line[view - 1]}`}
                      className="btn w-full whitespace-nowrap px-2 text-[13px]"
                      onConfirm={onDeleteFromHere}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        );
      })()}

      {branchChoices.length > 1 && (
        <div className="flex w-full flex-wrap items-center gap-1.5">
          <span className="text-[13px] text-muted">Choose a line:</span>
          {branchChoices.map((san) => (
            <button
              key={san}
              type="button"
              className={`btn min-h-[34px] px-2.5 py-1 text-[13px]${line[view] === san ? " btn-primary" : ""}`}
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
          movePosKeys={mode !== "record" ? movePosKeys : null}
          comments={mode !== "record" ? comments : null}
          onEditMoveNote={mode !== "record" ? onEditMoveNote : null}
        />
      </div>

      {mode !== "record" &&
        view > 0 &&
        (isEditingMoveNote ? (
          <div className="grid w-full gap-2 rounded-lg border border-line bg-bg p-2.5 text-[13px]">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-[12.5px] text-ink">
                Note for {currentMoveLabel}
              </strong>
            </div>
            <textarea
              className="field-area w-full resize-y text-[13px]"
              rows={2}
              autoFocus
              aria-label={`Note for ${currentMoveLabel}`}
              placeholder="Write a note for this move…"
              value={moveNoteDraft}
              onChange={(e) => onMoveNoteDraftChange?.(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  onSaveMoveNote?.();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  onCancelMoveNote?.();
                }
              }}
            />
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {currentMoveComment.trim() && (
                <DangerButton
                  label="Delete"
                  className="btn mr-auto min-h-[30px] px-2.5 py-1 text-[12px]"
                  onConfirm={() => onDeleteMoveNote?.()}
                />
              )}
              <button
                type="button"
                className="btn min-h-[30px] px-2.5 py-1 text-[12px]"
                onClick={() => onCancelMoveNote?.()}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary min-h-[30px] px-3 py-1 text-[12px]"
                onClick={() => onSaveMoveNote?.()}
              >
                Save
              </button>
            </div>
          </div>
        ) : (
          currentMoveComment.trim() && (
            <div className="grid w-full gap-1 rounded-lg border border-line bg-bg px-3 py-2 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-[12px] text-muted">
                  Note · {currentMoveLabel}
                </strong>
                {onEditMoveNote && (
                  <button
                    type="button"
                    aria-label={`Edit note for ${currentMoveLabel}`}
                    className="cursor-pointer rounded border-0 bg-transparent px-1.5 py-0.5 text-[11.5px] font-medium text-muted hover:bg-hover hover:text-ink"
                    onClick={() => onEditMoveNote(view)}
                  >
                    Edit
                  </button>
                )}
              </div>
              <div className="m-0 leading-snug text-ink">
                <RichText text={currentMoveComment} />
              </div>
            </div>
          )
        ))}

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
              onClick={() => onSetInk(idx as MarkColorIndex)}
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
              <div className="m-0 mt-3 w-full rounded-md bg-bg p-3 text-[0.93em] leading-relaxed">
                <RichText text={form.notes} />
              </div>
            )}
          </div>
        )
      )}
    </aside>
  );
}
