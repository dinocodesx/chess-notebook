import { useEffect, useMemo, useRef, useState } from "react";
import {
  matchesMoveQuery,
  normalizeMoveTokens,
  parseMoveSearchQuery,
} from "../../lib/chess/chessUtils.js";
import { INFO_KEYS } from "../../lib/constants.js";
import { countryCodeToFlag } from "../../lib/data/countries.js";
import { isDueForReview } from "../../lib/storage/review.js";
import BookmarkIcon from "../ui/BookmarkIcon.jsx";
import DangerButton from "../ui/DangerButton.jsx";
import MoreMenu from "../ui/MoreMenu.jsx";
import PinIcon from "../ui/PinIcon.jsx";
import SidebarToggleButton from "../ui/SidebarToggleButton.jsx";
import GroupSubpage from "./GroupSubpage.jsx";

function loadViewMode() {
  try {
    return localStorage.getItem("homeViewMode") === "grid" ? "grid" : "list";
  } catch {
    return "list";
  }
}

export default function HomeView({
  items,
  homeFilter,
  phaseFilter,
  activeGroup,
  onActiveGroupChange,
  pinnedGames = [],
  onTogglePin,
  bookmarkedIds = [],
  onToggleBookmark,
  searchQuery,
  reviewEnabled,
  reviewShowBadge,
  sidebarDesktopOpen,
  onToggleSidebar,
  onOpenGame,
  onAddVariation,
  onPractiseAll,
  onExport,
  onExportPgn,
  onRenameGroup,
  onDeleteIds,
  onOpenLibrary,
  showReminder,
}) {
  const [picked, setPicked] = useState(() => new Set());
  const [renaming, setRenaming] = useState(null);
  const [renameVal, setRenameVal] = useState("");
  const [viewMode, setViewMode] = useState(loadViewMode);
  const lastPickedRef = useRef(null);
  const shiftHeldRef = useRef(false);
  const pinnedSet = useMemo(() => new Set(pinnedGames), [pinnedGames]);
  const bookmarkedSet = useMemo(() => new Set(bookmarkedIds), [bookmarkedIds]);

  const setActiveGroup = onActiveGroupChange;

  const changeViewMode = (mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem("homeViewMode", mode);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === "Escape") {
        if (picked.size) {
          setPicked(new Set());
        } else if (activeGroup) {
          setActiveGroup(null);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [picked.size, activeGroup, setActiveGroup]);

  const q = searchQuery.trim().toLowerCase();
  const moveQuery = useMemo(() => parseMoveSearchQuery(searchQuery), [searchQuery]);
  const isBookmarksView = homeFilter === "bookmarks";
  const isDueView = reviewEnabled && homeFilter === "due";
  const phase = isDueView || isBookmarksView ? "" : phaseFilter;

  const searchIndex = useMemo(() => {
    const map = new Map();
    for (const g of items) {
      const hay = `${g.name} ${g.vari} ${g.notes} ${INFO_KEYS.map((k) => g[k] || "").join(" ")}`.toLowerCase();
      const lines = [
        normalizeMoveTokens(g.moves),
        ...(g.branches || []).map((b) => normalizeMoveTokens(b)),
      ].filter((arr) => arr.length > 0);
      map.set(g.id, { hay, lines });
    }
    return map;
  }, [items]);

  const { groups, filteredItems, allByName, visibleIds, orderedIds } = useMemo(() => {
    const byName = new Map();
    for (const item of items) {
      let arr = byName.get(item.name);
      if (!arr) {
        arr = [];
        byName.set(item.name, arr);
      }
      arr.push(item);
    }

    const grouped = {};
    const filtered = items
      .filter((g) => {
        if (isBookmarksView && !bookmarkedSet.has(g.id)) return false;
        if (isDueView && !isDueForReview(g)) return false;
        if (phase && g.kind !== phase) return false;
        if (!q) return true;
        const entry = searchIndex.get(g.id);
        if (entry?.hay.includes(q)) return true;
        if (moveQuery && entry?.lines.some((l) => matchesMoveQuery(moveQuery, l))) {
          return true;
        }
        return false;
      })
      .sort((a, b) => (a.name + a.vari).localeCompare(b.name + b.vari));

    for (const g of filtered) {
      (grouped[g.name] = grouped[g.name] || []).push(g);
    }

    const visIds = filtered.map((g) => g.id);
    const ordIds = isBookmarksView
      ? visIds
      : Object.keys(grouped).flatMap((name) => grouped[name].map((x) => x.id));

    return {
      groups: grouped,
      filteredItems: filtered,
      allByName: byName,
      visibleIds: visIds,
      orderedIds: ordIds,
    };
  }, [items, phase, q, moveQuery, searchIndex, isDueView, isBookmarksView, bookmarkedSet]);

  const activePicked = useMemo(() => {
    const vis = new Set(visibleIds);
    return new Set([...picked].filter((id) => vis.has(id)));
  }, [picked, visibleIds]);

  const hasSelection = activePicked.size > 0;
  const allSelected =
    visibleIds.length > 0 && activePicked.size === visibleIds.length;

  function togglePick(ids, checked, shiftKey = false) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (shiftKey && lastPickedRef.current && ids.length > 0) {
        const anchorIdx = orderedIds.indexOf(lastPickedRef.current);
        const targetIdx = orderedIds.indexOf(ids[0]);
        if (anchorIdx !== -1 && targetIdx !== -1) {
          const [start, end] =
            anchorIdx < targetIdx
              ? [anchorIdx, targetIdx]
              : [targetIdx, anchorIdx];
          for (let i = start; i <= end; i++) {
            if (checked) next.add(orderedIds[i]);
            else next.delete(orderedIds[i]);
          }
          lastPickedRef.current = ids[ids.length - 1];
          return next;
        }
      }
      ids.forEach((id) => (checked ? next.add(id) : next.delete(id)));
      if (ids.length > 0) lastPickedRef.current = ids[0];
      return next;
    });
  }

  function clearSelection() {
    setPicked(new Set());
    lastPickedRef.current = null;
  }

  function startRename(name) {
    setRenaming(name);
    setRenameVal(name);
  }

  function commitRename(oldName) {
    const v = renameVal.trim();
    if (v && v !== oldName) {
      onRenameGroup(oldName, v);
      if (activeGroup === oldName) setActiveGroup(v);
    }
    setRenaming(null);
  }

  function renderCheckbox(ids, label) {
    const n = ids.filter((id) => activePicked.has(id)).length;
    const checked = n > 0 && n === ids.length;
    const indeterminate = n > 0 && !checked;
    return (
      <label
        className="row-check relative mr-1 flex h-[22px] w-[22px] flex-none cursor-pointer items-center justify-center rounded-[5px] max-sm:mr-0 min-[1060px]:absolute min-[1060px]:-left-7 min-[1060px]:top-1/2 min-[1060px]:mr-0 min-[1060px]:-translate-y-1/2"
        data-checked={checked || indeterminate ? "true" : "false"}
        title={checked ? `Deselect ${label}` : `Select ${label}`}
      >
        <input
          type="checkbox"
          className="peer sr-only"
          aria-label={`Select ${label}`}
          checked={checked}
          ref={(el) => {
            if (el) el.indeterminate = indeterminate;
          }}
          onClick={(e) => {
            shiftHeldRef.current = e.shiftKey;
          }}
          onChange={(e) => {
            const shift = shiftHeldRef.current;
            shiftHeldRef.current = false;
            togglePick(ids, e.target.checked, shift);
          }}
        />
        <span
          className={`flex h-[16px] w-[16px] items-center justify-center rounded-[4px] border transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent ${
            checked || indeterminate
              ? "border-accent bg-accent text-accent-ink"
              : "border-line-strong bg-elevated hover:border-ink"
          }`}
        >
          {checked && (
            <svg
              width="11"
              height="11"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M2.5 6.2L5 8.7L9.5 3.5" />
            </svg>
          )}
          {indeterminate && (
            <svg
              width="10"
              height="10"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M2.5 6H9.5" />
            </svg>
          )}
        </span>
      </label>
    );
  }

  const activeGroupExists = activeGroup && allByName.has(activeGroup);

  return (
    <div
      id="notebook"
      className={`mx-auto px-4 ${
        !activeGroupExists && viewMode === "grid"
          ? "max-w-[1040px]"
          : "max-w-[780px]"
      } ${hasSelection ? "has-selection pb-24" : "pb-8"}`}
    >
      {!activeGroupExists && (
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-line bg-bg pb-3.5 pt-6 max-sm:pb-3 max-sm:pt-4 min-[900px]:pt-12">
          <div className="flex min-w-0 items-center gap-2">
            <SidebarToggleButton
              open={false}
              className={`btn flex w-[38px] flex-none items-center justify-center px-0 ${
                sidebarDesktopOpen ? "min-[900px]:hidden" : ""
              }`}
              onClick={onToggleSidebar}
            />
            <span className="truncate text-[1.1rem] font-bold">
              {isBookmarksView
                ? "Bookmarks"
                : isDueView
                  ? "Due for review"
                  : phaseFilter || "All games"}
            </span>
          </div>

          <div
            role="group"
            aria-label="View layout"
            className="flex flex-none gap-0.5 rounded-lg border border-line bg-surface p-0.5"
          >
            <button
              type="button"
              aria-label="List view"
              aria-pressed={viewMode === "list"}
              title="List view"
              className={`flex h-[30px] w-[32px] cursor-pointer items-center justify-center rounded-md border-0 transition-colors ${
                viewMode === "list"
                  ? "bg-elevated text-ink shadow-sm"
                  : "bg-transparent text-muted hover:text-ink"
              }`}
              onClick={() => changeViewMode("list")}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <circle cx="4" cy="6" r="1" fill="currentColor" stroke="none" />
                <circle cx="4" cy="12" r="1" fill="currentColor" stroke="none" />
                <circle cx="4" cy="18" r="1" fill="currentColor" stroke="none" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Grid view"
              aria-pressed={viewMode === "grid"}
              title="Grid view (3 per row)"
              className={`flex h-[30px] w-[32px] cursor-pointer items-center justify-center rounded-md border-0 transition-colors ${
                viewMode === "grid"
                  ? "bg-elevated text-ink shadow-sm"
                  : "bg-transparent text-muted hover:text-ink"
              }`}
              onClick={() => changeViewMode("grid")}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {showReminder && (
        <p className="mt-3 text-[13px]">
          Time for a backup.{" "}
          <button type="button" className="btn ml-2" onClick={() => onExport()}>
            Export all games
          </button>
        </p>
      )}

      {activeGroupExists ? (
        <GroupSubpage
          name={activeGroup}
          all={allByName.get(activeGroup) || []}
          shown={groups[activeGroup] || allByName.get(activeGroup) || []}
          isDueView={isDueView}
          isPinned={pinnedSet.has(activeGroup)}
          onTogglePin={() => onTogglePin(activeGroup)}
          bookmarkedSet={bookmarkedSet}
          onToggleBookmark={onToggleBookmark}
          reviewEnabled={reviewEnabled}
          reviewShowBadge={reviewShowBadge}
          activePicked={activePicked}
          renaming={renaming}
          renameVal={renameVal}
          onRenameValChange={setRenameVal}
          onStartRename={startRename}
          onCommitRename={commitRename}
          onCancelRename={() => setRenaming(null)}
          onBack={() => setActiveGroup(null)}
          onPractiseAll={onPractiseAll}
          onAddVariation={onAddVariation}
          onOpenGame={onOpenGame}
          onExport={onExport}
          onExportPgn={onExportPgn}
          onDeleteIds={onDeleteIds}
          renderCheckbox={renderCheckbox}
        />
      ) : !(isBookmarksView
          ? filteredItems.length
          : Object.keys(groups).length) ? null : isBookmarksView ? (
        viewMode === "grid" ? (
          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((g) => {
              const showDue =
                reviewEnabled && reviewShowBadge && isDueForReview(g);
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
        ) : (
          <div className="mt-3 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
            {filteredItems.map((g) => {
              const rowSelected = activePicked.has(g.id);
              const showDue =
                reviewEnabled && reviewShowBadge && isDueForReview(g);
              const meta =
                g.white || g.black
                  ? `${countryCodeToFlag(g.whiteFlag)} ${g.white || "?"} vs ${countryCodeToFlag(g.blackFlag)} ${g.black || "?"}${g.year ? ` · ${g.year}` : ""}`
                  : "";
              return (
                <div
                  key={g.id}
                  className={`item-row relative flex flex-wrap items-center justify-end gap-2 px-4 py-3 transition-colors max-sm:gap-2 max-sm:px-3.5 max-sm:py-2.5 sm:flex-nowrap sm:justify-start ${
                    rowSelected ? "bg-elevated" : "hover:bg-hover"
                  }`}
                >
                  <div className="flex w-full min-w-0 items-center gap-2 sm:contents">
                    {renderCheckbox([g.id], `${g.name}, ${g.vari}`)}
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
                      <div className="mt-0.5 truncate text-[12px] text-muted">
                        {g.name}
                        {g.kind ? ` · ${g.kind}` : ""}
                        {meta ? ` · ${meta}` : ""}
                      </div>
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
                  <button
                    type="button"
                    aria-label={`Remove bookmark for ${g.name}, ${g.vari}`}
                    aria-pressed="true"
                    title="Remove bookmark"
                    className="flex h-[34px] w-[34px] flex-none cursor-pointer items-center justify-center rounded-md border border-transparent bg-transparent text-accent transition-colors hover:bg-line"
                    onClick={() => onToggleBookmark?.(g.id)}
                  >
                    <BookmarkIcon filled size={15} />
                  </button>
                  <MoreMenu label={`${g.name}, ${g.vari}`}>
                    {(close) => (
                      <>
                        <button
                          type="button"
                          role="menuitem"
                          className="menu-item"
                          onClick={() => {
                            close();
                            setActiveGroup(g.name);
                          }}
                        >
                          Open game
                        </button>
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
          </div>
        )
      ) : viewMode === "grid" ? (
        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(groups).map(([name, shown]) => {
            const all = allByName.get(name) || shown;
            const sample = shown[0] || all[0];
            const groupDueCount =
              reviewEnabled && reviewShowBadge
                ? all.filter((x) => isDueForReview(x)).length
                : 0;
            const singleMeta =
              all.length === 1 && (sample.white || sample.black)
                ? `${countryCodeToFlag(sample.whiteFlag)} ${sample.white || "?"} vs ${countryCodeToFlag(sample.blackFlag)} ${sample.black || "?"}${sample.year ? ` · ${sample.year}` : ""}`
                : "";

            return (
              <div
                key={name}
                role="button"
                tabIndex={0}
                className="group flex min-h-[144px] cursor-pointer flex-col justify-between rounded-lg border border-line bg-surface p-4 text-left transition-colors hover:border-line-strong hover:bg-elevated focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                onClick={() => setActiveGroup(name)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setActiveGroup(name);
                  }
                }}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="m-0 line-clamp-2 text-[15px] font-bold leading-snug text-ink group-hover:underline group-hover:underline-offset-4">
                      {name}
                    </h3>
                    <div className="flex flex-none items-center gap-1.5">
                      {groupDueCount > 0 && (
                        <span className="rounded border border-inaccuracy px-1.5 py-0.5 text-[10.5px] font-medium text-inaccuracy">
                          {groupDueCount} due
                        </span>
                      )}
                      <button
                        type="button"
                        aria-label={
                          pinnedSet.has(name)
                            ? `Unpin ${name} from sidebar`
                            : `Pin ${name} to sidebar`
                        }
                        aria-pressed={pinnedSet.has(name)}
                        title={
                          pinnedSet.has(name)
                            ? "Unpin from sidebar"
                            : "Pin to sidebar"
                        }
                        className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-transparent bg-transparent transition-colors ${
                          pinnedSet.has(name)
                            ? "text-accent hover:bg-line"
                            : "text-muted opacity-60 hover:bg-line hover:text-ink hover:opacity-100"
                        }`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePin(name);
                        }}
                      >
                        <PinIcon filled={pinnedSet.has(name)} size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
                    <span>
                      {shown.length < all.length
                        ? `${shown.length}/${all.length}`
                        : all.length}{" "}
                      {all.length === 1 ? "variation" : "variations"}
                    </span>
                    {!phaseFilter && sample?.kind && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{sample.kind}</span>
                      </>
                    )}
                  </div>

                  {singleMeta && (
                    <div className="mt-1.5 truncate text-[12px] text-muted">
                      {singleMeta}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
                  <button
                    type="button"
                    className="btn min-h-[30px] px-2.5 py-1 text-[12px]"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (all.length === 1) onOpenGame(sample, "practice");
                      else onPractiseAll(isDueView ? shown : all);
                    }}
                  >
                    {all.length === 1
                      ? "Practise"
                      : isDueView
                        ? "Practise due"
                        : "Practise all"}
                  </button>
                  <span className="text-[12px] font-medium text-muted transition-colors group-hover:text-ink">
                    Open →
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-3 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
          {Object.entries(groups).map(([name, shown]) => {
            const all = allByName.get(name) || shown;
            const sample = shown[0] || all[0];
            const isSingle = all.length === 1;
            const rowSelected =
              all.length > 0 && all.every((x) => activePicked.has(x.id));
            const groupDueCount =
              reviewEnabled && reviewShowBadge
                ? all.filter((x) => isDueForReview(x)).length
                : 0;
            const singleMeta =
              isSingle && (sample.white || sample.black)
                ? `${countryCodeToFlag(sample.whiteFlag)} ${sample.white || "?"} vs ${countryCodeToFlag(sample.blackFlag)} ${sample.black || "?"}${sample.place ? ` ${sample.place}` : ""}${sample.year ? ` ${sample.year}` : ""}`
                : "";

            return (
              <div
                key={name}
                className={`item-row relative flex flex-wrap items-center justify-end gap-2 px-4 py-3 transition-colors max-sm:gap-2 max-sm:px-3.5 max-sm:py-2.5 sm:flex-nowrap sm:justify-start ${
                  rowSelected ? "bg-elevated" : "hover:bg-hover"
                }`}
              >
                <div className="flex w-full min-w-0 items-center gap-2 sm:contents">
                  {renderCheckbox(
                    all.map((x) => x.id),
                    name,
                  )}
                  <span className="min-w-0 flex-1 basis-full overflow-hidden text-ellipsis whitespace-nowrap max-sm:basis-auto sm:basis-auto">
                    {renaming === name ? (
                      <input
                        className="field w-full"
                        aria-label="New game name"
                        autoFocus
                        value={renameVal}
                        onChange={(e) => setRenameVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitRename(name);
                          if (e.key === "Escape") setRenaming(null);
                        }}
                      />
                    ) : (
                      <button
                        type="button"
                        className="flex w-full cursor-pointer items-center border-0 bg-transparent p-0 text-left text-inherit"
                        onClick={() => setActiveGroup(name)}
                      >
                        <strong className="item-title truncate text-[14.5px]">
                          {name}
                        </strong>
                        {!isSingle && (
                          <small className="ml-2 flex-none text-[12.5px] text-muted">
                            {shown.length < all.length
                              ? `${shown.length}/${all.length}`
                              : all.length}{" "}
                            variations
                          </small>
                        )}
                        {groupDueCount > 0 && (
                          <span className="ml-2 flex-none rounded border border-inaccuracy px-1.5 py-0.5 text-[10.5px] font-medium text-inaccuracy">
                            {isSingle ? "Due" : `${groupDueCount} due`}
                          </span>
                        )}
                        {singleMeta && (
                          <small className="ml-2 truncate text-[12px] text-muted">
                            {singleMeta}
                          </small>
                        )}
                      </button>
                    )}
                  </span>
                </div>
                {renaming === name && (
                  <button
                    type="button"
                    className="btn min-h-[34px] text-[13px]"
                    onClick={() => commitRename(name)}
                  >
                    Save name
                  </button>
                )}
                {isSingle ? (
                  <>
                    <button
                      type="button"
                      className="btn min-h-[34px] whitespace-nowrap px-3 py-1 text-[13px]"
                      onClick={() => onOpenGame(sample, "practice")}
                    >
                      Practise
                    </button>
                    <button
                      type="button"
                      className="btn min-h-[34px] whitespace-nowrap px-3 py-1 text-[13px]"
                      onClick={() => onOpenGame(sample, "study")}
                    >
                      Study
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn min-h-[34px] whitespace-nowrap px-3 py-1 text-[13px]"
                    onClick={() => onPractiseAll(isDueView ? shown : all)}
                  >
                    {isDueView ? "Practise due" : "Practise all"}
                  </button>
                )}
                <button
                  type="button"
                  aria-label={
                    pinnedSet.has(name)
                      ? `Unpin ${name} from sidebar`
                      : `Pin ${name} to sidebar`
                  }
                  aria-pressed={pinnedSet.has(name)}
                  title={
                    pinnedSet.has(name)
                      ? "Unpin from sidebar"
                      : "Pin to sidebar"
                  }
                  className={`flex h-[34px] w-[34px] flex-none cursor-pointer items-center justify-center rounded-md border border-transparent bg-transparent transition-colors ${
                    pinnedSet.has(name)
                      ? "text-accent hover:bg-line"
                      : "text-muted opacity-55 hover:bg-line hover:text-ink hover:opacity-100"
                  }`}
                  onClick={() => onTogglePin(name)}
                >
                  <PinIcon filled={pinnedSet.has(name)} size={15} />
                </button>
                <MoreMenu label={name}>
                  {(close) => (
                    <>
                      {isSingle && (
                        <button
                          type="button"
                          role="menuitem"
                          className="menu-item"
                          onClick={() => {
                            close();
                            onOpenGame(sample, "record");
                          }}
                        >
                          Edit
                        </button>
                      )}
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
                          startRename(name);
                        }}
                      >
                        Rename game
                      </button>
                      <DangerButton
                        label={
                          isSingle
                            ? "Delete"
                            : `Delete all ${all.length} variations`
                        }
                        className="menu-item"
                        onConfirm={() => {
                          close();
                          onDeleteIds(all.map((x) => x.id));
                        }}
                      />
                    </>
                  )}
                </MoreMenu>
              </div>
            );
          })}
        </div>
      )}

      {!activeGroupExists &&
        !(isBookmarksView ? filteredItems.length : Object.keys(groups).length) && (
        <div className="flex min-h-[calc(100vh-140px)] flex-col items-center justify-center gap-4 px-4 text-center">
          <p className="m-0 max-w-[380px] text-[15px] text-muted">
            {isBookmarksView
              ? q
                ? "No bookmarks match. Clear the search."
                : "No bookmarked variations yet. Tap the bookmark icon on any variation or while studying to save it here."
              : isDueView
                ? "Nothing due for review right now."
                : items.length
                  ? "Nothing matches. Clear the search or switch section."
                  : "No games yet. Press New game or load a pack from Library packs."}
          </p>
          {!items.length && !isDueView && !isBookmarksView && (
            <button
              type="button"
              className="btn btn-primary px-4"
              onClick={onOpenLibrary}
            >
              Library packs
            </button>
          )}
        </div>
      )}

      {hasSelection && (
        <div
          role="toolbar"
          aria-label="Selection actions"
          className="fixed bottom-[calc(20px+env(safe-area-inset-bottom,0px))] left-1/2 z-[19] flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-1 overflow-x-auto whitespace-nowrap rounded-xl border border-line bg-bg px-2 py-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.28)]"
        >
          <span className="px-2 text-[13px] font-medium">
            {activePicked.size} selected
          </span>
          <span
            className="mx-0.5 h-5 w-px flex-none bg-line"
            aria-hidden="true"
          />
          <button
            type="button"
            className="btn min-h-[34px] border-0 px-2.5 py-1 text-[13px] hover:bg-line"
            onClick={() => togglePick(visibleIds, !allSelected)}
          >
            {allSelected ? "Deselect all" : "Select all"}
          </button>
          <button
            type="button"
            className="btn min-h-[34px] border-0 px-2.5 py-1 text-[13px] hover:bg-line"
            onClick={() => onExportPgn([...activePicked])}
          >
            Export PGN
          </button>
          <button
            type="button"
            className="btn min-h-[34px] border-0 px-2.5 py-1 text-[13px] hover:bg-line"
            onClick={() => onExport([...activePicked])}
          >
            Export
          </button>
          <DangerButton
            label="Delete"
            className="btn min-h-[34px] border-0 px-2.5 py-1 text-[13px] hover:bg-line"
            onConfirm={() => {
              const ids = [...activePicked];
              onDeleteIds(ids, `Deleted ${ids.length} variation(s).`);
              clearSelection();
            }}
          />
          <span
            className="mx-0.5 h-5 w-px flex-none bg-line"
            aria-hidden="true"
          />
          <button
            type="button"
            aria-label="Clear selection"
            title="Clear selection (Esc)"
            className="btn flex min-h-[34px] w-[34px] items-center justify-center border-0 p-0 text-[15px] hover:bg-line"
            onClick={clearSelection}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
