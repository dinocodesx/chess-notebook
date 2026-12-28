import type { ReactNode } from "react";
import type { GameItem, MoveStatsMap, PlayMode } from "../../types";
import { getGroupMastery } from "../../lib/storage/moveStats";
import { isDueForReview } from "../../lib/storage/review";
import BackButton from "../ui/BackButton";
import DangerButton from "../ui/DangerButton";
import MoreMenu from "../ui/MoreMenu";
import PinIcon from "../ui/PinIcon";
import VariationRow, { formatMatchMeta } from "./VariationRow";

interface GroupSubpageProps {
  name: string;
  all: readonly GameItem[];
  shown: readonly GameItem[];
  isDueView: boolean;
  isPinned?: boolean;
  onTogglePin: () => void;
  bookmarkedSet?: ReadonlySet<string> | null;
  onToggleBookmark?: (gameId: string) => void;
  reviewEnabled: boolean;
  reviewShowBadge: boolean;
  moveStats?: MoveStatsMap;
  activePicked: ReadonlySet<string>;
  renaming: string | null;
  renameVal: string;
  onRenameValChange: (val: string) => void;
  onStartRename: (name: string) => void;
  onCommitRename: (oldName: string) => void;
  onCancelRename: () => void;
  onBack: () => void;
  onPractiseAll: (games: readonly GameItem[]) => void;
  onAddVariation: (name: string, sample: GameItem) => void;
  onOpenGame: (game: GameItem, mode: PlayMode) => void;
  onExport: (target: string) => void;
  onExportPgn: (target: string | string[]) => void;
  onDeleteIds: (ids: string[]) => void;
  renderCheckbox: (ids: string[], label: string) => ReactNode;
}

export default function GroupSubpage({
  name,
  all,
  shown,
  isDueView,
  isPinned = false,
  onTogglePin,
  bookmarkedSet = null,
  onToggleBookmark,
  reviewEnabled,
  reviewShowBadge,
  moveStats = {},
  activePicked,
  renaming,
  renameVal,
  onRenameValChange,
  onStartRename,
  onCommitRename,
  onCancelRename,
  onBack,
  onPractiseAll,
  onAddVariation,
  onOpenGame,
  onExport,
  onExportPgn,
  onDeleteIds,
  renderCheckbox,
}: GroupSubpageProps) {
  const sample = shown[0] || all[0];
  const groupDueCount =
    reviewEnabled && reviewShowBadge
      ? all.filter((x) => isDueForReview(x)).length
      : 0;
  const mastery = getGroupMastery(moveStats, name, all);

  return (
    <div>
      <div className="sticky top-0 z-10 mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-bg pb-4 pt-8 max-sm:flex-col max-sm:items-stretch max-sm:gap-2.5 max-sm:pb-3 max-sm:pt-5 min-[900px]:pt-12">
        <div className="flex min-w-0 flex-1 items-center gap-3 max-sm:w-full max-sm:flex-none max-sm:gap-2.5">
          <BackButton onClick={onBack} />
          <div className="min-w-0 flex-1">
            {renaming === name ? (
              <div className="flex items-center gap-2">
                <input
                  className="field min-w-0 flex-1"
                  aria-label="New game name"
                  autoFocus
                  value={renameVal}
                  onChange={(e) => onRenameValChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") onCommitRename(name);
                    if (e.key === "Escape") onCancelRename();
                  }}
                />
                <button
                  type="button"
                  className="btn text-[13px]"
                  onClick={() => onCommitRename(name)}
                >
                  Save
                </button>
              </div>
            ) : (
              <>
                <h1 className="m-0 truncate text-[1.25rem] font-bold leading-tight max-sm:text-[1.15rem] md:text-[1.45rem]">
                  {name}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px] text-muted max-sm:mt-0.5 max-sm:gap-1.5 max-sm:text-[12px]">
                  <span>
                    {all.length} {all.length === 1 ? "variation" : "variations"}
                  </span>
                  {sample?.kind && (
                    <span className="rounded border border-line bg-surface px-1.5 py-0.5 text-[11px]">
                      {sample.kind}
                    </span>
                  )}
                  {groupDueCount > 0 && (
                    <span className="rounded border border-inaccuracy px-1.5 py-0.5 text-[11px] font-medium text-inaccuracy">
                      {groupDueCount} due
                    </span>
                  )}
                  {mastery.masteredPct !== null && (
                    <span className="rounded border border-good/40 bg-good/10 px-1.5 py-0.5 text-[11px] font-medium text-good">
                      {mastery.masteredPct}% mastered
                    </span>
                  )}
                  {mastery.leeches > 0 && (
                    <span className="rounded border border-blunder/40 bg-blunder/10 px-1.5 py-0.5 text-[11px] font-medium text-blunder">
                      {mastery.leeches} leech{mastery.leeches === 1 ? "" : "es"}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:gap-1.5">
          {all.length > 1 && (
            <button
              type="button"
              className="btn btn-primary whitespace-nowrap text-[13px] max-sm:min-h-[34px] max-sm:px-2.5 max-sm:py-1 max-sm:text-[12.5px]"
              onClick={() => onPractiseAll(isDueView ? shown : all)}
            >
              {isDueView ? "Practise due" : "Practise all"}
            </button>
          )}
          {sample && (
            <button
              type="button"
              className="btn whitespace-nowrap text-[13px] max-sm:min-h-[34px] max-sm:px-2.5 max-sm:py-1 max-sm:text-[12.5px]"
              onClick={() => onAddVariation(name, sample)}
            >
              Add variation
            </button>
          )}
          <button
            type="button"
            aria-pressed={isPinned}
            title={isPinned ? "Unpin from sidebar" : "Pin to sidebar"}
            className={`btn flex items-center gap-1.5 whitespace-nowrap text-[13px] max-sm:min-h-[34px] max-sm:px-2.5 max-sm:py-1 max-sm:text-[12.5px] ${
              isPinned ? "border-accent text-accent" : ""
            }`}
            onClick={onTogglePin}
          >
            <PinIcon filled={isPinned} size={14} />
            <span>{isPinned ? "Pinned" : "Pin"}</span>
          </button>
          <MoreMenu label={name}>
            {(close) => (
              <>
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => {
                    close();
                    onExportPgn(name);
                  }}
                >
                  Export PGN
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => {
                    close();
                    onExport(name);
                  }}
                >
                  Export backup
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => {
                    close();
                    onStartRename(name);
                  }}
                >
                  Rename game
                </button>
                <DangerButton
                  label={
                    all.length === 1
                      ? "Delete game"
                      : `Delete all ${all.length} variations`
                  }
                  className="menu-item"
                  onConfirm={() => {
                    close();
                    onDeleteIds(all.map((x) => x.id));
                    onBack();
                  }}
                />
              </>
            )}
          </MoreMenu>
        </div>
      </div>

      <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
        {shown.map((g) => (
          <VariationRow
            key={g.id}
            game={g}
            subtitle={formatMatchMeta(g, {
              includePlace: true,
              separator: " · ",
            })}
            isSelected={activePicked.has(g.id)}
            showDue={reviewEnabled && reviewShowBadge && isDueForReview(g)}
            isBookmarked={!!bookmarkedSet?.has(g.id)}
            onToggleBookmark={onToggleBookmark}
            onOpenGame={onOpenGame}
            onExportPgn={onExportPgn}
            onDeleteIds={onDeleteIds}
            renderCheckbox={renderCheckbox}
          />
        ))}

        {!shown.length && (
          <div className="px-4 py-8 text-center text-[14px] text-muted">
            No variations match the current filter.
          </div>
        )}
      </div>
    </div>
  );
}
