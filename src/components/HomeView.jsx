import { useEffect, useMemo, useRef, useState } from "react";
import { INFO_KEYS } from "../lib/constants.js";
import { countryCodeToFlag } from "../lib/countries.js";
import { isDueForReview } from "../lib/review.js";
import DangerButton from "./DangerButton.jsx";
import MoreMenu from "./MoreMenu.jsx";
import SidebarToggleButton from "./SidebarToggleButton.jsx";

export default function HomeView({
  items,
  expanded,
  homeFilter,
  phaseFilter,
  searchQuery,
  reviewEnabled,
  reviewShowBadge,
  sidebarDesktopOpen,
  onToggleSidebar,
  onToggleExpand,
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
  const lastPickedRef = useRef(null);
  const shiftHeldRef = useRef(false);

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === "Escape") {
        setPicked((prev) => (prev.size ? new Set() : prev));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const q = searchQuery.trim().toLowerCase();
  const isDueView = reviewEnabled && homeFilter === "due";
  const phase = isDueView ? "" : phaseFilter;

  const { groups, allByName, visibleIds, orderedIds } = useMemo(() => {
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
        if (isDueView && !isDueForReview(g)) return false;
        if (phase && g.kind !== phase) return false;
        if (!q) return true;
        const hay = `${g.name} ${g.vari} ${g.notes} ${INFO_KEYS.map((k) => g[k] || "").join(" ")}`;
        return hay.toLowerCase().includes(q);
      })
      .sort((a, b) => (a.name + a.vari).localeCompare(b.name + b.vari));

    for (const g of filtered) {
      (grouped[g.name] = grouped[g.name] || []).push(g);
    }

    const visIds = filtered.map((g) => g.id);
    const ordIds = Object.keys(grouped).flatMap((name) =>
      grouped[name].map((x) => x.id),
    );

    return {
      groups: grouped,
      allByName: byName,
      visibleIds: visIds,
      orderedIds: ordIds,
    };
  }, [items, phase, q, isDueView]);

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
    }
    setRenaming(null);
  }

  function renderCheckbox(ids, label) {
    const n = ids.filter((id) => activePicked.has(id)).length;
    const checked = n > 0 && n === ids.length;
    const indeterminate = n > 0 && !checked;
    return (
      <label
        className="row-check relative mr-1 flex h-[22px] w-[22px] flex-none cursor-pointer items-center justify-center rounded-[5px] min-[1060px]:absolute min-[1060px]:-left-7 min-[1060px]:top-1/2 min-[1060px]:mr-0 min-[1060px]:-translate-y-1/2"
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
          className={`flex h-[16px] w-[16px] items-center justify-center rounded-[4px] border transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink ${
            checked || indeterminate
              ? "border-ink bg-ink text-bg"
              : "border-ink/40 bg-bg hover:border-ink"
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

  return (
    <div
      id="home"
      className={`mx-auto max-w-[760px] px-4 ${
        sidebarDesktopOpen && !isDueView && !phaseFilter
          ? "min-[900px]:pt-4"
          : ""
      } ${hasSelection ? "has-selection pb-24" : "pb-8"}`}
    >
      <div
        className={`sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-bg py-3 ${
          sidebarDesktopOpen && !isDueView && !phaseFilter
            ? "min-[900px]:hidden"
            : "min-[900px]:pt-6"
        }`}
      >
        <SidebarToggleButton
          open={false}
          className={`btn flex w-[38px] flex-none items-center justify-center px-0 ${
            sidebarDesktopOpen ? "min-[900px]:hidden" : ""
          }`}
          onClick={onToggleSidebar}
        />
        <span className="text-[1.1rem] font-bold">
          {isDueView ? "Due for review" : phaseFilter || "Chess Notebook"}
        </span>
      </div>

      {showReminder && (
        <p className="mt-3 text-[13px]">
          Time for a backup.{" "}
          <button type="button" className="btn ml-2" onClick={() => onExport()}>
            Export all games
          </button>
        </p>
      )}

      <div>
        {Object.entries(groups).map(([name, shown]) => {
          const all = allByName.get(name) || shown;
          if (all.length === 1) {
            const g = shown[0];
            const rowSelected = activePicked.has(g.id);
            const showDue =
              reviewEnabled && reviewShowBadge && isDueForReview(g);
            return (
              <div key={name} className="border-b border-line py-1">
                <div
                  className={`item-row relative flex flex-wrap items-center justify-end gap-1.5 rounded-md py-2.5 transition-colors sm:flex-nowrap sm:justify-start ${rowSelected ? "bg-line/35 ring-[6px] ring-line/35" : ""}`}
                >
                  {renderCheckbox([g.id], name)}
                  <span className="min-w-0 flex-1 basis-full overflow-hidden text-ellipsis whitespace-nowrap sm:basis-auto">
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
                      <>
                        <strong
                          className="item-title cursor-pointer"
                          onClick={() => onOpenGame(g, "study")}
                        >
                          {name}
                        </strong>
                        {showDue && (
                          <span className="ml-2 rounded border border-line px-1.5 py-0.5 text-[11px] opacity-75">
                            Due
                          </span>
                        )}
                        {(g.white || g.black) && (
                          <small className="ml-2 opacity-60">
                            {countryCodeToFlag(g.whiteFlag)} {g.white || "?"}{" "}
                            vs {countryCodeToFlag(g.blackFlag)}{" "}
                            {g.black || "?"} {g.place || ""} {g.year || ""}
                          </small>
                        )}
                      </>
                    )}
                  </span>
                  {renaming === name && (
                    <button
                      type="button"
                      className="btn text-[13px]"
                      onClick={() => commitRename(name)}
                    >
                      Save name
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn whitespace-nowrap px-[10px] py-[5px] text-[13px]"
                    onClick={() => onAddVariation(name, shown[0])}
                  >
                    Add variation
                  </button>
                  <button
                    type="button"
                    className="btn whitespace-nowrap px-[10px] py-[5px] text-[13px]"
                    onClick={() => onOpenGame(g, "practice")}
                  >
                    Practise
                  </button>
                  <button
                    type="button"
                    className="btn whitespace-nowrap px-[10px] py-[5px] text-[13px]"
                    onClick={() => onOpenGame(g, "study")}
                  >
                    Study
                  </button>
                  <MoreMenu label={name}>
                    {(close) => (
                      <>
                        <button
                          type="button"
                          className="btn border-0 px-[10px] py-[5px] text-left text-[13px] hover:bg-line"
                          onClick={() => {
                            close();
                            onOpenGame(g, "record");
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn border-0 px-[10px] py-[5px] text-left text-[13px] hover:bg-line"
                          onClick={() => {
                            close();
                            onExportPgn(name);
                          }}
                        >
                          Export PGN
                        </button>
                        <button
                          type="button"
                          className="btn border-0 px-[10px] py-[5px] text-left text-[13px] hover:bg-line"
                          onClick={() => {
                            close();
                            onExport(name);
                          }}
                        >
                          Export backup
                        </button>
                        <button
                          type="button"
                          className="btn border-0 px-[10px] py-[5px] text-left text-[13px] hover:bg-line"
                          onClick={() => {
                            close();
                            startRename(name);
                          }}
                        >
                          Rename game
                        </button>
                        <DangerButton
                          label="Delete"
                          className="btn border-0 px-[10px] py-[5px] text-left text-[13px] hover:bg-line"
                          onConfirm={() => {
                            close();
                            onDeleteIds([g.id]);
                          }}
                        />
                      </>
                    )}
                  </MoreMenu>
                </div>
              </div>
            );
          }

          const isOpen = expanded.has(name) || !!q || isDueView;
          const groupSelected =
            all.length > 0 && all.every((x) => activePicked.has(x.id));
          const groupDueCount =
            reviewEnabled && reviewShowBadge
              ? all.filter((x) => isDueForReview(x)).length
              : 0;
          return (
            <div key={name} className="border-b border-line py-1">
              <div
                className={`item-row relative flex flex-wrap items-center justify-end gap-1.5 rounded-md py-2.5 transition-colors sm:flex-nowrap sm:justify-start ${groupSelected ? "bg-line/35 ring-[6px] ring-line/35" : ""}`}
              >
                {renderCheckbox(
                  all.map((x) => x.id),
                  name,
                )}
                <span className="min-w-0 flex-1 basis-full overflow-hidden text-ellipsis whitespace-nowrap sm:basis-auto">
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
                      aria-expanded={isOpen}
                      className="flex w-full cursor-pointer items-center border-0 bg-transparent p-0 text-left text-inherit"
                      onClick={() => onToggleExpand(name)}
                    >
                      <span className="mr-1 flex w-5 flex-none items-center justify-center">
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                          className={`transition-transform duration-150 ${isOpen ? "rotate-90" : ""}`}
                          aria-hidden="true"
                        >
                          <path d="M8 5l11 7-11 7z" />
                        </svg>
                      </span>
                      <strong className="item-title truncate">{name}</strong>
                      <small className="ml-2 flex-none opacity-60">
                        {all.length} variations
                      </small>
                      {groupDueCount > 0 && (
                        <span className="ml-2 flex-none rounded border border-line px-1.5 py-0.5 text-[11px] opacity-75">
                          {groupDueCount} due
                        </span>
                      )}
                    </button>
                  )}
                </span>
                {renaming === name && (
                  <button
                    type="button"
                    className="btn text-[13px]"
                    onClick={() => commitRename(name)}
                  >
                    Save name
                  </button>
                )}
                <button
                  type="button"
                  className="btn whitespace-nowrap px-[10px] py-[5px] text-[13px]"
                  onClick={() => onPractiseAll(isDueView ? shown : all)}
                >
                  {isDueView ? "Practise due" : "Practise all"}
                </button>
                <button
                  type="button"
                  className="btn whitespace-nowrap px-[10px] py-[5px] text-[13px]"
                  onClick={() => onAddVariation(name, shown[0])}
                >
                  Add variation
                </button>
                <MoreMenu label={name}>
                  {(close) => (
                    <>
                      <button
                        type="button"
                        className="btn border-0 px-[10px] py-[5px] text-left text-[13px] hover:bg-line"
                        onClick={() => {
                          close();
                          onExportPgn(name);
                        }}
                      >
                        Export PGN
                      </button>
                      <button
                        type="button"
                        className="btn border-0 px-[10px] py-[5px] text-left text-[13px] hover:bg-line"
                        onClick={() => {
                          close();
                          onExport(name);
                        }}
                      >
                        Export backup
                      </button>
                      <button
                        type="button"
                        className="btn border-0 px-[10px] py-[5px] text-left text-[13px] hover:bg-line"
                        onClick={() => {
                          close();
                          startRename(name);
                        }}
                      >
                        Rename game
                      </button>
                      <DangerButton
                        label={`Delete all ${all.length} variations`}
                        className="btn border-0 px-[10px] py-[5px] text-left text-[13px] hover:bg-line"
                        onConfirm={() => {
                          close();
                          onDeleteIds(all.map((x) => x.id));
                        }}
                      />
                    </>
                  )}
                </MoreMenu>
              </div>

              {isOpen && (
                <div className="pb-1.5">
                  {shown.map((g) => (
                    <div
                      key={g.id}
                      className={`item-row is-sub relative flex flex-wrap items-center justify-end gap-1.5 rounded-md py-2 pl-5 transition-colors sm:flex-nowrap sm:justify-start ${activePicked.has(g.id) ? "bg-line/35 ring-[4px] ring-line/35" : ""}`}
                    >
                      {renderCheckbox([g.id], `${name}, ${g.vari}`)}
                      <span className="min-w-0 flex-1 basis-full overflow-hidden text-ellipsis whitespace-nowrap sm:basis-auto">
                        {g.vari}
                        {reviewEnabled &&
                          reviewShowBadge &&
                          isDueForReview(g) && (
                            <span className="ml-2 rounded border border-line px-1.5 py-0.5 text-[10px] opacity-70">
                              Due
                            </span>
                          )}
                      </span>
                      <button
                        type="button"
                        className="btn whitespace-nowrap px-[10px] py-[5px] text-[13px]"
                        onClick={() => onOpenGame(g, "practice")}
                      >
                        Practise
                      </button>
                      <button
                        type="button"
                        className="btn whitespace-nowrap px-[10px] py-[5px] text-[13px]"
                        onClick={() => onOpenGame(g, "study")}
                      >
                        Study
                      </button>
                      <MoreMenu label={`${name}, ${g.vari}`}>
                        {(close) => (
                          <>
                            <button
                              type="button"
                              className="btn border-0 px-[10px] py-[5px] text-left text-[13px] hover:bg-line"
                              onClick={() => {
                                close();
                                onOpenGame(g, "record");
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn border-0 px-[10px] py-[5px] text-left text-[13px] hover:bg-line"
                              onClick={() => {
                                close();
                                onExportPgn([g.id]);
                              }}
                            >
                              Export PGN
                            </button>
                            <DangerButton
                              label="Delete variation"
                              className="btn border-0 px-[10px] py-[5px] text-left text-[13px] hover:bg-line"
                              onConfirm={() => {
                                close();
                                onDeleteIds([g.id]);
                              }}
                            />
                          </>
                        )}
                      </MoreMenu>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {!Object.keys(groups).length && (
          <div className="flex min-h-[calc(100vh-120px)] flex-col items-center justify-center gap-4 px-4 text-center">
            <p className="m-0 max-w-[380px] text-[15px] opacity-75">
              {isDueView
                ? "Nothing due for review right now."
                : items.length
                  ? "Nothing matches. Clear the search or switch section."
                  : "No games yet. Press New game or load a pack from Library packs."}
            </p>
            {!items.length && !isDueView && (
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
      </div>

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
