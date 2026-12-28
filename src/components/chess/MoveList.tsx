import type { RefObject } from "react";
import type { CommentsMap, MoveRow, PlayMode } from "../../types";
import { getBranchChoices } from "../../lib/chess/chessUtils";

function PenIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
  );
}

interface MoveListProps {
  moveRows: readonly MoveRow[];
  movesRef: RefObject<HTMLDivElement | null>;
  view: number;
  mode: PlayMode;
  tree: ReadonlyArray<readonly string[]>;
  line: readonly string[];
  onGo: (ply: number) => void;
  movePosKeys?: readonly string[] | null;
  comments?: CommentsMap | null;
  onEditMoveNote?: ((ply: number) => void) | null;
}

export default function MoveList({
  moveRows,
  movesRef,
  view,
  mode,
  tree,
  line,
  onGo,
  movePosKeys = null,
  comments = null,
  onEditMoveNote = null,
}: MoveListProps) {
  const showNotesUi = mode !== "record" && !!movePosKeys;

  return (
    <div
      ref={movesRef}
      className="play-moves relative grid max-h-[220px] w-full grid-cols-[36px_1fr_1fr] content-start overflow-auto"
    >
      {moveRows.map((item) => {
        if (item.type === "num") {
          return (
            <span key={item.key} className="px-1 py-0.5 text-muted">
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
        const isActive = view === ply;
        const isFork =
          mode !== "practice" &&
          getBranchChoices(tree, line, item.index).length > 1;
        const posKey = showNotesUi ? movePosKeys[item.index] : "";
        const hasNote =
          showNotesUi &&
          !!posKey &&
          typeof comments?.[posKey] === "string" &&
          comments[posKey].trim().length > 0;

        if (!onEditMoveNote && !hasNote) {
          return (
            <button
              key={item.key}
              type="button"
              className={`cursor-pointer rounded border-0 px-1.5 py-0.5 text-left transition-colors ${
                isActive
                  ? "mv-on bg-accent font-semibold text-accent-ink"
                  : "bg-transparent text-inherit hover:bg-hover"
              }${isFork ? " underline decoration-dotted underline-offset-4" : ""}`}
              onClick={() => onGo(ply)}
            >
              {item.san}
            </button>
          );
        }

        return (
          <div
            key={item.key}
            className={`group relative flex min-w-0 items-center rounded transition-colors ${
              isActive
                ? "mv-on bg-accent font-semibold text-accent-ink"
                : "hover:bg-hover"
            }`}
          >
            <button
              type="button"
              className={`min-w-0 flex-1 cursor-pointer truncate rounded border-0 bg-transparent px-1.5 py-0.5 text-left text-inherit ${
                onEditMoveNote ? "pr-6" : hasNote ? "pr-4" : ""
              }${isFork ? " underline decoration-dotted underline-offset-4" : ""}`}
              onClick={() => onGo(ply)}
            >
              {item.san}
            </button>

            {hasNote && (
              <span
                aria-hidden="true"
                title="Has move note"
                className={`pointer-events-none absolute right-2 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full transition-opacity ${
                  isActive ? "bg-accent-ink" : "bg-accent"
                }${onEditMoveNote ? " group-hover:opacity-0 group-focus-within:opacity-0" : ""}`}
              />
            )}

            {onEditMoveNote && (
              <button
                type="button"
                aria-label={
                  hasNote
                    ? `Edit note for ${item.san}`
                    : `Add note for ${item.san}`
                }
                title={hasNote ? "Edit note" : "Add note"}
                className={`absolute right-1 top-1/2 flex h-[20px] w-[20px] -translate-y-1/2 cursor-pointer items-center justify-center rounded border-0 bg-transparent p-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 ${
                  isActive
                    ? "text-accent-ink opacity-0 hover:bg-black/15 [@media(hover:none)]:opacity-75"
                    : "text-muted opacity-0 hover:bg-line hover:text-ink"
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  onEditMoveNote(ply);
                }}
              >
                <PenIcon />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
