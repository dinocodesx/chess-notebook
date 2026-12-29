import { useEffect, useMemo, useRef, useState } from "react";
import type { GameItem } from "../../types";
import { scrollPageToTop } from "../../lib/browserUtils";
import {
  CLASSIC_GAME_PACKS,
  ENDGAME_PACKS,
  MIDDLEGAME_PACKS,
  OPENING_PACKS,
  PUZZLE_PACKS,
  type LibraryPack,
} from "../../lib/data/libraryCatalog";
import SidebarToggleButton from "../ui/SidebarToggleButton";

type PackCategory =
  | "all"
  | "openings"
  | "middlegames"
  | "endgames"
  | "puzzles"
  | "games";

interface CategorizedPack extends LibraryPack {
  category: Exclude<PackCategory, "all">;
}

const CATEGORIES: ReadonlyArray<
  readonly [PackCategory, string, readonly LibraryPack[] | null]
> = [
  ["all", "All packs", null],
  ["openings", "Openings", OPENING_PACKS],
  ["middlegames", "Middlegames", MIDDLEGAME_PACKS],
  ["endgames", "Endgames", ENDGAME_PACKS],
  ["puzzles", "Puzzles", PUZZLE_PACKS],
  ["games", "Classic Games", CLASSIC_GAME_PACKS],
];

const ALL_PACKS: CategorizedPack[] = [
  ...OPENING_PACKS.map((p): CategorizedPack => ({ ...p, category: "openings" })),
  ...MIDDLEGAME_PACKS.map(
    (p): CategorizedPack => ({ ...p, category: "middlegames" }),
  ),
  ...ENDGAME_PACKS.map((p): CategorizedPack => ({ ...p, category: "endgames" })),
  ...PUZZLE_PACKS.map((p): CategorizedPack => ({ ...p, category: "puzzles" })),
  ...CLASSIC_GAME_PACKS.map(
    (p): CategorizedPack => ({ ...p, category: "games" }),
  ),
];

function CategoryIcon({ id }: { id: PackCategory }) {
  const common = {
    width: 15,
    height: 15,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className: "flex-none",
  };
  switch (id) {
    case "openings":
      return (
        <svg {...common}>
          <path d="M4 19V5l8 7 8-7v14" />
        </svg>
      );
    case "middlegames":
      return (
        <svg {...common}>
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      );
    case "endgames":
      return (
        <svg {...common}>
          <path d="M5 20h14M12 4v12M8 8h8" />
        </svg>
      );
    case "puzzles":
      return (
        <svg {...common}>
          <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z" />
        </svg>
      );
    case "games":
      return (
        <svg {...common}>
          <path d="M8 21h8M12 17v4M7 4h10l-1 8a4 4 0 0 1-8 0L7 4z" />
          <path d="M7 6H4a2 2 0 0 0 2 4h1M17 6h3a2 2 0 0 1-2 4h-1" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <line x1="4" y1="6" x2="20" y2="6" />
          <line x1="7" y1="12" x2="17" y2="12" />
          <line x1="10" y1="18" x2="14" y2="18" />
        </svg>
      );
  }
}

interface LibraryViewProps {
  items: readonly GameItem[];
  sidebarDesktopOpen: boolean;
  onImportPackUrl: (url: string, label: string) => Promise<void>;
  onToggleSidebar: () => void;
}

export default function LibraryView({
  items,
  sidebarDesktopOpen,
  onImportPackUrl,
  onToggleSidebar,
}: LibraryViewProps) {
  const [category, setCategory] = useState<PackCategory>("openings");
  const [query, setQuery] = useState("");
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!filterOpen) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (filterRef.current && target && !filterRef.current.contains(target)) {
        setFilterOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFilterOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [filterOpen]);

  const loadedNames = useMemo(
    () => new Set(items.map((g) => g.name.toLowerCase())),
    [items],
  );

  const countLoadedForPack = (pack: CategorizedPack) => {
    if (pack.idPrefixes && pack.idPrefixes.length) {
      let n = 0;
      for (const g of items) {
        if (g.id && pack.idPrefixes.some((pfx) => g.id.startsWith(pfx))) n++;
      }
      return n;
    }
    if (pack.id === "all-openings") {
      return items.filter((g) => g.kind === "Opening").length;
    }
    const lower = pack.name.toLowerCase();
    return items.filter((g) => g.name.toLowerCase() === lower).length;
  };

  const activeCategoryMeta =
    CATEGORIES.find(([id]) => id === category) || CATEGORIES[1];

  const packs = useMemo(() => {
    const base =
      category === "all"
        ? ALL_PACKS
        : ALL_PACKS.filter((p) => p.category === category);
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.tag || "").toLowerCase().includes(q),
    );
  }, [category, query]);

  const handleLoad = async (pack: CategorizedPack) => {
    setLoadingId(pack.id);
    try {
      await onImportPackUrl(pack.file, pack.name);
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div id="library" className="mx-auto max-w-[760px] px-4 pb-10">
      <div className="sticky top-0 z-10 border-b border-line bg-bg pb-3.5 pt-6 min-[900px]:pt-12">
        <div className="mb-3 flex items-center gap-2">
          <SidebarToggleButton
            open={false}
            className={`btn flex w-[38px] items-center justify-center px-0 ${
              sidebarDesktopOpen ? "min-[900px]:hidden" : ""
            }`}
            onClick={onToggleSidebar}
          />
          <h1 className="m-0 flex-1 text-[1.6rem] font-bold">Library packs</h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-50"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
            <input
              className="field w-full pl-9 pr-8"
              placeholder="Search packs..."
              aria-label="Search library packs"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded border-0 bg-transparent p-0 text-[12px] text-ink opacity-60 hover:opacity-100"
                onClick={() => setQuery("")}
              >
                ✕
              </button>
            )}
          </div>

          <div ref={filterRef} className="relative flex-none">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={filterOpen}
              className="field flex cursor-pointer items-center gap-2 whitespace-nowrap px-3.5 text-[14px]"
              onClick={() => setFilterOpen((v) => !v)}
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
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
              <span>{activeCategoryMeta[1]}</span>
              <svg
                width="11"
                height="7"
                viewBox="0 0 12 8"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                className={`opacity-65 transition-transform duration-150 ${
                  filterOpen ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              >
                <path d="M1 1.5l5 5 5-5" />
              </svg>
            </button>

            {filterOpen && (
              <div
                role="menu"
                aria-label="Filter by category"
                className="absolute right-0 top-[calc(100%+4px)] z-30 grid min-w-[210px] gap-0.5 rounded-lg border border-line bg-bg p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.3)]"
              >
                {CATEGORIES.map(([id, label, list]) => {
                  const isActive = category === id;
                  const count = list ? list.length : ALL_PACKS.length;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isActive}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border-0 px-2.5 py-2 text-left text-[13.5px] transition-colors ${
                        isActive
                          ? "bg-ink font-medium text-bg"
                          : "bg-transparent text-ink hover:bg-line"
                      }`}
                      onClick={() => {
                        setCategory(id);
                        setFilterOpen(false);
                        scrollPageToTop();
                      }}
                    >
                      <span className="flex items-center gap-2">
                        <CategoryIcon id={id} />
                        <span>{label}</span>
                      </span>
                      <span
                        className={`text-[12px] ${
                          isActive ? "opacity-80" : "opacity-55"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="mt-3 text-[13px] opacity-70">
        One-click import of built-in opening repertoires, middlegame &amp;
        endgame problem-solving sets, puzzles, and 500+ classic &amp; modern
        GM/World Champion games (1844–2026). Duplicates are skipped
        automatically.
      </p>

      <div className="mt-2">
        {packs.map((pack) => {
          const isMaster = pack.id.startsWith("all-");
          const loadedCount = countLoadedForPack(pack);
          const isComplete = loadedCount >= pack.count && pack.count > 0;
          const isPartial = loadedCount > 0 && loadedCount < pack.count;
          const maybeLoaded =
            !isMaster &&
            (loadedCount > 0 || loadedNames.has(pack.name.toLowerCase()));
          const busy = loadingId === pack.id;

          return (
            <div
              key={pack.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="truncate">{pack.name}</strong>
                  {(isComplete || maybeLoaded) && (
                    <span className="rounded border border-line px-1.5 py-0.5 text-[11px] opacity-70">
                      In notebook
                    </span>
                  )}
                  {isPartial && isMaster && (
                    <span className="rounded border border-line px-1.5 py-0.5 text-[11px] opacity-70">
                      {loadedCount}/{pack.count} in notebook
                    </span>
                  )}
                </div>
                <div className="text-[12px] opacity-65">
                  {pack.count} {pack.category === "games" ? "games" : "variations"}
                  {pack.side === "w"
                    ? " · White"
                    : pack.side === "b"
                      ? " · Black"
                      : pack.tag
                        ? ` · ${pack.tag}`
                        : ""}
                </div>
              </div>

              <button
                type="button"
                disabled={!!loadingId}
                className={`btn whitespace-nowrap px-3 text-[13px]${
                  isMaster ? " btn-primary" : ""
                }`}
                onClick={() => void handleLoad(pack)}
              >
                {busy ? "Loading..." : isMaster ? "Load all" : "Import"}
              </button>
            </div>
          );
        })}

        {!packs.length && (
          <p className="mt-4 text-[14px] opacity-70">No packs match.</p>
        )}
      </div>
    </div>
  );
}
