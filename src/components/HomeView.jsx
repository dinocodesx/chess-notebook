import { useEffect, useRef, useState } from "react";
import { INFO_KEYS, PHASES } from "../lib/constants.js";
import DangerButton from "./DangerButton.jsx";
import MoreMenu from "./MoreMenu.jsx";

export default function HomeView({
  items,
  expanded,
  onToggleExpand,
  onOpenSettings,
  onNewGame,
  onOpenGame,
  onAddVariation,
  onPractiseAll,
  onExport,
  onRenameGroup,
  onDeleteIds,
  showReminder,
}) {
  const [query, setQuery] = useState("");
  const [phase, setPhase] = useState("");
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState(() => new Set());
  const [renaming, setRenaming] = useState(null);
  const [renameVal, setRenameVal] = useState("");
  const searchRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const q = query.toLowerCase();
  const groups = {};
  items
    .filter(
      (g) =>
        (!phase || g.kind === phase) &&
        `${g.name} ${g.vari} ${g.notes} ${INFO_KEYS.map((k) => g[k] || "").join(" ")}`
          .toLowerCase()
          .includes(q),
    )
    .sort((a, b) => (a.name + a.vari).localeCompare(b.name + b.vari))
    .forEach((g) => {
      (groups[g.name] = groups[g.name] || []).push(g);
    });

  const visibleIds = items.filter((g) => groups[g.name]).map((g) => g.id);
  const activePicked = new Set(
    [...picked].filter((id) => visibleIds.includes(id)),
  );
  const allSelected =
    visibleIds.length > 0 && activePicked.size === visibleIds.length;

  function togglePick(ids, checked) {
    setPicked((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (checked ? next.add(id) : next.delete(id)));
      return next;
    });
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
    if (!selecting) return null;
    const n = ids.filter((id) => activePicked.has(id)).length;
    const checked = n === ids.length;
    const indeterminate = n > 0 && !checked;
    return (
      <input
        type="checkbox"
        className="mr-1.5 h-[18px] w-[18px] flex-none accent-ink"
        aria-label={`Select ${label}`}
        checked={checked}
        ref={(el) => {
          if (el) el.indeterminate = indeterminate;
        }}
        onChange={(e) => togglePick(ids, e.target.checked)}
      />
    );
  }

  return (
    <div id="home" className="mx-auto max-w-[760px] px-4 py-8">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="m-0 flex-1 text-[1.6rem] font-bold">Chess Notebook</h1>
        <button type="button" className="btn" onClick={onOpenSettings}>
          Settings
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setSelecting((v) => !v);
            setPicked(new Set());
          }}
        >
          {selecting ? "Done" : "Select"}
        </button>
        <button type="button" className="btn btn-primary" onClick={onNewGame}>
          New game
        </button>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input
          ref={searchRef}
          className="field flex-1"
          placeholder="Search games, variations or notes"
          aria-label="Search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className="field-select"
          aria-label="Phase"
          value={phase}
          onChange={(e) => setPhase(e.target.value)}
        >
          <option value="">All</option>
          {PHASES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {selecting && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="flex-1">{activePicked.size} selected</span>
          <button
            type="button"
            className="btn"
            onClick={() => togglePick(visibleIds, !allSelected)}
          >
            {allSelected ? "Clear selection" : "Select all"}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!activePicked.size}
            onClick={() => onExport([...activePicked])}
          >
            Export
          </button>
          {activePicked.size > 0 && (
            <DangerButton
              label="Delete"
              onConfirm={() => {
                const ids = [...activePicked];
                onDeleteIds(ids, `Deleted ${ids.length} variation(s).`);
                setPicked(new Set());
              }}
            />
          )}
        </div>
      )}

      {showReminder && (
        <p className="text-[13px]">
          Time for a backup.{" "}
          <button type="button" className="btn ml-2" onClick={() => onExport()}>
            Export all games
          </button>
        </p>
      )}

      <div>
        {Object.entries(groups).map(([name, shown]) => {
          const all = items.filter((x) => x.name === name);
          if (all.length === 1) {
            const g = shown[0];
            return (
              <div
                key={name}
                className="item-row flex flex-wrap items-center justify-end gap-1.5 border-b border-line py-3 sm:flex-nowrap sm:justify-start"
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
                      {(g.white || g.black) && (
                        <small className="ml-2 opacity-60">
                          {g.white || "?"} vs {g.black || "?"} {g.place || ""}{" "}
                          {g.year || ""}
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
                          onExport(name);
                        }}
                      >
                        Export game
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
            );
          }

          const isOpen = expanded.has(name) || !!q;
          return (
            <div key={name}>
              <div className="item-row flex flex-wrap items-center justify-end gap-1.5 border-b border-line py-3 sm:flex-nowrap sm:justify-start">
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
                      <span className="w-5 flex-none">
                        {isOpen ? "▾" : "▸"}
                      </span>
                      <strong className="item-title truncate">{name}</strong>
                      <small className="ml-2 flex-none opacity-60">
                        {all.length} variations
                      </small>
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
                  onClick={() => onPractiseAll(all)}
                >
                  Practise all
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
                          onExport(name);
                        }}
                      >
                        Export game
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

              {isOpen &&
                shown.map((g) => (
                  <div
                    key={g.id}
                    className="item-row is-sub flex flex-wrap items-center justify-end gap-1.5 border-b border-line py-3 pl-5 sm:flex-nowrap sm:justify-start"
                  >
                    {renderCheckbox([g.id], `${name}, ${g.vari}`)}
                    <span className="min-w-0 flex-1 basis-full overflow-hidden text-ellipsis whitespace-nowrap sm:basis-auto">
                      {g.vari}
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
          );
        })}

        {!Object.keys(groups).length && (
          <p className="mt-4">
            {items.length
              ? "Nothing matches. Clear the search or phase filter."
              : "No games yet. Press New game to add one."}
          </p>
        )}
      </div>
    </div>
  );
}
