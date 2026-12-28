import { useMemo, useState } from "react";
import type { BotArchiveEntry, GameResult } from "../../types";
import { computeArchiveStats } from "../../lib/bots/botArchive";
import DangerButton from "../ui/DangerButton";

type ResultFilter = "all" | GameResult;

const RESULT_FILTERS: ReadonlyArray<readonly [ResultFilter, string]> = [
  ["all", "All"],
  ["win", "Wins"],
  ["draw", "Draws"],
  ["loss", "Losses"],
];

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

interface BotArchivePanelProps {
  archive: readonly BotArchiveEntry[];
  onAnalyzeGame?: (entry: BotArchiveEntry) => void;
  onSaveToNotebook: (entry: BotArchiveEntry) => void;
  onExportPgn: (entry: BotArchiveEntry) => void;
  onDeleteGame: (id: string) => void;
  onClearArchive: () => void;
}

export default function BotArchivePanel({
  archive,
  onAnalyzeGame,
  onSaveToNotebook,
  onExportPgn,
  onDeleteGame,
  onClearArchive,
}: BotArchivePanelProps) {
  const [filter, setFilter] = useState<ResultFilter>("all");

  const stats = useMemo(() => computeArchiveStats(archive), [archive]);
  const filtered = useMemo(() => {
    if (filter === "all") return archive;
    return archive.filter((g) => g.result === filter);
  }, [archive, filter]);

  const badgeStyle = (result: GameResult) => {
    if (result === "win") {
      return {
        color: "var(--good)",
        borderColor: "var(--good)",
        background: "color-mix(in srgb, var(--good) 14%, transparent)",
      };
    }
    if (result === "loss") {
      return {
        color: "var(--blunder)",
        borderColor: "var(--blunder)",
        background: "color-mix(in srgb, var(--blunder) 14%, transparent)",
      };
    }
    return {
      color: "var(--ink-muted)",
      borderColor: "var(--line-strong)",
      background: "var(--surface-elevated)",
    };
  };

  if (!archive.length) {
    return (
      <div className="mt-8 rounded-lg border border-line bg-surface px-6 py-12 text-center">
        <p className="m-0 text-[15px] text-muted">
          No archived bot games yet. Finish a game against any bot and it will
          appear here automatically.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4 grid gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-line bg-surface p-3.5">
          <div className="text-[12px] text-muted">Total games</div>
          <div className="mt-0.5 text-[1.35rem] font-bold">{stats.total}</div>
        </div>
        <div className="rounded-lg border border-line bg-surface p-3.5">
          <div className="text-[12px] text-good">Wins</div>
          <div className="mt-0.5 text-[1.35rem] font-bold text-good">
            {stats.wins}
          </div>
        </div>
        <div className="rounded-lg border border-line bg-surface p-3.5">
          <div className="text-[12px] text-muted">Draws</div>
          <div className="mt-0.5 text-[1.35rem] font-bold">{stats.draws}</div>
        </div>
        <div className="rounded-lg border border-line bg-surface p-3.5">
          <div className="text-[12px] text-blunder">Losses</div>
          <div className="mt-0.5 text-[1.35rem] font-bold text-blunder">
            {stats.losses}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Filter results"
          className="flex gap-1 rounded-lg border border-line bg-surface p-1"
        >
          {RESULT_FILTERS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              className={`cursor-pointer rounded-md border-0 px-3 py-1 text-[13px] font-medium transition-colors ${
                filter === id
                  ? "bg-elevated text-ink shadow-sm"
                  : "bg-transparent text-muted hover:text-ink"
              }`}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <DangerButton
          label="Clear archive"
          confirmLabel="Press again to clear"
          className="btn min-h-[34px] px-3 py-1 text-[13px]"
          onConfirm={onClearArchive}
        />
      </div>

      <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
        {filtered.map((entry) => (
          <div
            key={entry.id}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-hover"
          >
            <div className="min-w-0 flex-1 basis-full sm:basis-auto">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="rounded border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide"
                  style={badgeStyle(entry.result)}
                >
                  {entry.result}
                </span>
                <strong className="truncate text-[14.5px]">
                  vs {entry.botName}{" "}
                  <span className="font-mono text-[12.5px] font-normal text-muted">
                    ({entry.botElo})
                  </span>
                </strong>
                <span className="text-[12px] text-muted">
                  as {entry.playerColor === "w" ? "White" : "Black"}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-muted">
                <span>{entry.reason}</span>
                <span>·</span>
                <span>{entry.moveCount} moves</span>
                {entry.timeControl && entry.timeControl !== "Unlimited" && (
                  <>
                    <span>·</span>
                    <span>{entry.timeControl}</span>
                  </>
                )}
                <span>·</span>
                <span>{formatDate(entry.date)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {onAnalyzeGame && (
                <button
                  type="button"
                  className="btn min-h-[32px] px-2.5 py-1 text-[12.5px]"
                  onClick={() => onAnalyzeGame(entry)}
                >
                  Analyze
                </button>
              )}
              <button
                type="button"
                className="btn min-h-[32px] px-2.5 py-1 text-[12.5px]"
                onClick={() => onSaveToNotebook(entry)}
              >
                Save
              </button>
              <button
                type="button"
                className="btn min-h-[32px] px-2.5 py-1 text-[12.5px]"
                onClick={() => onExportPgn(entry)}
              >
                PGN
              </button>
              <DangerButton
                label="Delete"
                className="btn min-h-[32px] px-2.5 py-1 text-[12.5px]"
                onConfirm={() => onDeleteGame(entry.id)}
              />
            </div>
          </div>
        ))}

        {!filtered.length && (
          <div className="px-4 py-8 text-center text-[13.5px] text-muted">
            No {filter} games in archive yet.
          </div>
        )}
      </div>
    </div>
  );
}
