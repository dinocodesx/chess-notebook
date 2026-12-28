import type { ReactNode } from "react";
import type { GameItem, PlayMode } from "../../types";
import { isDueForReview } from "../../lib/storage/review";
import BookmarkIcon from "../ui/BookmarkIcon";
import VariationRow, { formatMatchMeta } from "./VariationRow";

interface BookmarksViewProps {
  items: readonly GameItem[];
  viewMode: "list" | "grid";
  reviewEnabled: boolean;
  reviewShowBadge: boolean;
  activePicked: ReadonlySet<string>;
  onToggleBookmark?: (gameId: string) => void;
  onOpenGame: (game: GameItem, mode: PlayMode) => void;
  onOpenGroup: (name: string) => void;
  onExportPgn: (target: string[]) => void;
  onDeleteIds: (ids: string[]) => void;
  renderCheckbox: (ids: string[], label: string) => ReactNode;
}

export default function BookmarksView({
  items,
  viewMode,
  reviewEnabled,
  reviewShowBadge,
  activePicked,
  onToggleBookmark,
  onOpenGame,
  onOpenGroup,
  onExportPgn,
  onDeleteIds,
  renderCheckbox,
}: BookmarksViewProps) {
  if (viewMode === "grid") {
    return (
      <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((g) => {
          const showDue = reviewEnabled && reviewShowBadge && isDueForReview(g);
          return (
            <div
              key={g.id}
              role="button"
              tabIndex={0}
              className="group flex min-h-[144px] cursor-pointer flex-col justify-between rounded-lg border border-line bg-surface p-4 text-left transition-colors hover:border-line-strong hover:bg-elevated focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              onClick={() => onOpenGame(g, "study")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenGame(g, "study");
                }
              }}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="m-0 line-clamp-2 text-[14.5px] font-bold leading-snug text-ink group-hover:underline group-hover:underline-offset-4">
                    {g.vari || "Main line"}
                  </h3>
                  <button
                    type="button"
                    aria-label={`Remove bookmark for ${g.name}, ${g.vari}`}
                    aria-pressed="true"
                    title="Remove bookmark"
                    className="flex h-7 w-7 flex-none cursor-pointer items-center justify-center rounded-md border border-transparent bg-transparent text-accent transition-colors hover:bg-line"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleBookmark?.(g.id);
                    }}
                  >
                    <BookmarkIcon filled size={14} />
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
                  <span className="truncate">{g.name}</span>
                  {g.kind && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{g.kind}</span>
                    </>
                  )}
                  {showDue && (
                    <span className="rounded border border-inaccuracy px-1.5 py-0.5 text-[10.5px] font-medium text-inaccuracy">
                      Due
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2 border-t border-line pt-3">
                <button
                  type="button"
                  className="btn min-h-[30px] px-2.5 py-1 text-[12px]"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenGame(g, "practice");
                  }}
                >
                  Practise
                </button>
                <button
                  type="button"
                  className="btn min-h-[30px] px-2.5 py-1 text-[12px]"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenGame(g, "study");
                  }}
                >
                  Study
                </button>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="mt-3 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
      {items.map((g) => {
        const matchMeta = formatMatchMeta(g);
        const subtitle = [g.name, g.kind, matchMeta].filter(Boolean).join(" · ");
        return (
          <VariationRow
            key={g.id}
            game={g}
            subtitle={subtitle}
            isSelected={activePicked.has(g.id)}
            showDue={reviewEnabled && reviewShowBadge && isDueForReview(g)}
            isBookmarked
            onToggleBookmark={onToggleBookmark}
            onOpenGame={onOpenGame}
            onOpenGroup={onOpenGroup}
            onExportPgn={onExportPgn}
            onDeleteIds={onDeleteIds}
            renderCheckbox={renderCheckbox}
          />
        );
      })}
    </div>
  );
}
