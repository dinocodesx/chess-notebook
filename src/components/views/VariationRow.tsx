import type { ReactNode } from "react";
import type { GameItem, PlayMode } from "../../types";
import { countryCodeToFlag } from "../../lib/data/countries";
import BookmarkIcon from "../ui/BookmarkIcon";
import DangerButton from "../ui/DangerButton";
import MoreMenu from "../ui/MoreMenu";

export function formatMatchMeta(
  g: Pick<GameItem, "white" | "black" | "whiteFlag" | "blackFlag" | "place" | "year">,
  { includePlace = false, separator = " " }: { includePlace?: boolean; separator?: string } = {},
): string {
  if (!g.white && !g.black) return "";
  const placePart = includePlace && g.place ? `${separator}${g.place}` : "";
  const yearPart = g.year ? ` ${g.year}` : "";
  return `${countryCodeToFlag(g.whiteFlag)} ${g.white || "?"} vs ${countryCodeToFlag(g.blackFlag)} ${g.black || "?"}${placePart}${yearPart}`;
}

interface VariationRowProps {
  game: GameItem;
  subtitle?: string;
  isSelected?: boolean;
  showDue?: boolean;
  isBookmarked?: boolean;
  onToggleBookmark?: (gameId: string) => void;
  onOpenGame: (game: GameItem, mode: PlayMode) => void;
  onOpenGroup?: (name: string) => void;
  onExportPgn: (target: string[]) => void;
  onDeleteIds: (ids: string[]) => void;
  renderCheckbox: (ids: string[], label: string) => ReactNode;
}

export default function VariationRow({
  game,
  subtitle = "",
  isSelected = false,
  showDue = false,
  isBookmarked = false,
  onToggleBookmark,
  onOpenGame,
  onOpenGroup,
  onExportPgn,
  onDeleteIds,
  renderCheckbox,
}: VariationRowProps) {
  const fullLabel = `${game.name}, ${game.vari}`;

  return (
    <div
      className={`item-row relative flex flex-wrap items-center justify-end gap-2 px-4 py-3 transition-colors max-sm:gap-2 max-sm:px-3.5 max-sm:py-2.5 sm:flex-nowrap sm:justify-start ${
        isSelected ? "bg-elevated" : "hover:bg-hover"
      }`}
    >
      <div className="flex w-full min-w-0 items-center gap-2 sm:contents">
        {renderCheckbox([game.id], fullLabel)}
        <button
          type="button"
          className="min-w-0 flex-1 basis-full cursor-pointer border-0 bg-transparent p-0 text-left text-ink max-sm:basis-auto sm:basis-auto"
          onClick={() => onOpenGame(game, "study")}
        >
          <div className="flex flex-wrap items-center gap-2">
            <strong className="item-title truncate text-[14.5px] max-sm:whitespace-normal">
              {game.vari || "Main line"}
            </strong>
            {showDue && (
              <span className="rounded border border-inaccuracy px-1.5 py-0.5 text-[10.5px] font-medium text-inaccuracy">
                Due
              </span>
            )}
            {game.tags?.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-line bg-bg px-1.5 py-0.5 text-[10px] text-muted"
              >
                #{tag}
              </span>
            ))}
          </div>
          {subtitle && (
            <div className="mt-0.5 truncate text-[12px] text-muted">
              {subtitle}
            </div>
          )}
        </button>
      </div>
      <button
        type="button"
        className="btn min-h-[34px] whitespace-nowrap px-3 py-1 text-[13px]"
        onClick={() => onOpenGame(game, "practice")}
      >
        Practise
      </button>
      <button
        type="button"
        className="btn min-h-[34px] whitespace-nowrap px-3 py-1 text-[13px]"
        onClick={() => onOpenGame(game, "study")}
      >
        Study
      </button>
      {onToggleBookmark && (
        <button
          type="button"
          aria-label={
            isBookmarked
              ? `Remove bookmark for ${fullLabel}`
              : `Bookmark ${fullLabel}`
          }
          aria-pressed={isBookmarked}
          title={isBookmarked ? "Remove bookmark" : "Bookmark variation"}
          className={`flex h-[34px] w-[34px] flex-none cursor-pointer items-center justify-center rounded-md border border-transparent bg-transparent transition-colors ${
            isBookmarked
              ? "text-accent hover:bg-line"
              : "text-muted opacity-55 hover:bg-line hover:text-ink hover:opacity-100"
          }`}
          onClick={() => onToggleBookmark(game.id)}
        >
          <BookmarkIcon filled={isBookmarked} size={15} />
        </button>
      )}
      <MoreMenu label={fullLabel}>
        {(close) => (
          <>
            {onOpenGroup && (
              <button
                type="button"
                role="menuitem"
                className="menu-item"
                onClick={() => {
                  close();
                  onOpenGroup(game.name);
                }}
              >
                Open game
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              className="menu-item"
              onClick={() => {
                close();
                onOpenGame(game, "record");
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
                onExportPgn([game.id]);
              }}
            >
              Export PGN
            </button>
            <DangerButton
              label="Delete variation"
              className="menu-item"
              onConfirm={() => {
                close();
                onDeleteIds([game.id]);
              }}
            />
          </>
        )}
      </MoreMenu>
    </div>
  );
}
