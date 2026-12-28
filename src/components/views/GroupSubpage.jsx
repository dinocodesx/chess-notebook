import { countryCodeToFlag } from "../../lib/data/countries.js";
import { isDueForReview } from "../../lib/storage/review.js";
import BackButton from "../ui/BackButton.jsx";
import BookmarkIcon from "../ui/BookmarkIcon.jsx";
import DangerButton from "../ui/DangerButton.jsx";
import MoreMenu from "../ui/MoreMenu.jsx";
import PinIcon from "../ui/PinIcon.jsx";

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
}) {
  const sample = shown[0] || all[0];
  const groupDueCount =
    reviewEnabled && reviewShowBadge
      ? all.filter((x) => isDueForReview(x)).length
      : 0;

  return (
    <div className="pt-8 max-sm:pt-5 min-[900px]:pt-12">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4 max-sm:flex-col max-sm:items-stretch max-sm:gap-2.5 max-sm:pb-3">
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
        {shown.map((g) => {
          const isSelected = activePicked.has(g.id);
          const showDue = reviewEnabled && reviewShowBadge && isDueForReview(g);
          const meta =
            g.white || g.black
              ? `${countryCodeToFlag(g.whiteFlag)} ${g.white || "?"} vs ${countryCodeToFlag(g.blackFlag)} ${g.black || "?"}${g.place ? ` · ${g.place}` : ""}${g.year ? ` ${g.year}` : ""}`
              : "";
          return (
            <div
              key={g.id}
              className={`item-row relative flex flex-wrap items-center justify-end gap-2 px-4 py-3 transition-colors max-sm:gap-2 max-sm:px-3.5 max-sm:py-2.5 sm:flex-nowrap sm:justify-start ${
                isSelected ? "bg-elevated" : "hover:bg-hover"
              }`}
            >
              <div className="flex w-full min-w-0 items-center gap-2 sm:contents">
                {renderCheckbox([g.id], `${name}, ${g.vari}`)}
                <button
                  type="button"
                  className="min-w-0 flex-1 basis-full cursor-pointer border-0 bg-transparent p-0 text-left text-ink max-sm:basis-auto sm:basis-auto"
                  onClick={() => onOpenGame(g, "study")}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="item-title truncate text-[14.5px] max-sm:whitespace-normal">
                      {g.vari || "Main line"}
                    </strong>
                    {showDue && (
                      <span className="rounded border border-inaccuracy px-1.5 py-0.5 text-[10.5px] font-medium text-inaccuracy">
                        Due
                      </span>
                    )}
                  </div>
                  {meta && (
                    <div className="mt-0.5 truncate text-[12px] text-muted">
                      {meta}
                    </div>
                  )}
                </button>
              </div>
              <button
                type="button"
                className="btn min-h-[34px] whitespace-nowrap px-3 py-1 text-[13px]"
                onClick={() => onOpenGame(g, "practice")}
              >
                Practise
              </button>
              <button
                type="button"
                className="btn min-h-[34px] whitespace-nowrap px-3 py-1 text-[13px]"
                onClick={() => onOpenGame(g, "study")}
              >
                Study
              </button>
              {onToggleBookmark && (() => {
                const isBookmarked = !!bookmarkedSet?.has(g.id);
                return (
                  <button
                    type="button"
                    aria-label={
                      isBookmarked
                        ? `Remove bookmark for ${name}, ${g.vari}`
                        : `Bookmark ${name}, ${g.vari}`
                    }
                    aria-pressed={isBookmarked}
                    title={
                      isBookmarked ? "Remove bookmark" : "Bookmark variation"
                    }
                    className={`flex h-[34px] w-[34px] flex-none cursor-pointer items-center justify-center rounded-md border border-transparent bg-transparent transition-colors ${
                      isBookmarked
                        ? "text-accent hover:bg-line"
                        : "text-muted opacity-55 hover:bg-line hover:text-ink hover:opacity-100"
                    }`}
                    onClick={() => onToggleBookmark(g.id)}
                  >
                    <BookmarkIcon filled={isBookmarked} size={15} />
                  </button>
                );
              })()}
              <MoreMenu label={`${name}, ${g.vari}`}>
                {(close) => (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      className="menu-item"
                      onClick={() => {
                        close();
                        onOpenGame(g, "record");
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="menu-item"
                      onClick={() => {
                        close();
                        onExportPgn([g.id]);
                      }}
                    >
                      Export PGN
                    </button>
                    <DangerButton
                      label="Delete variation"
                      className="menu-item"
                      onConfirm={() => {
                        close();
                        onDeleteIds([g.id]);
                      }}
                    />
                  </>
                )}
              </MoreMenu>
            </div>
          );
        })}

        {!shown.length && (
          <div className="px-4 py-8 text-center text-[14px] text-muted">
            No variations match the current filter.
          </div>
        )}
      </div>
    </div>
  );
}
