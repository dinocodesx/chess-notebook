import { useMemo, useState } from "react";
import type { ChessColor, GameItem } from "../../types";
import { makeBoard } from "../../lib/chess/chessUtils";
import { queryPersonalOpeningTree } from "../../lib/chess/openingTree";
import PieceIcon from "../chess/PieceIcon";

const FILES = "abcdefgh";

interface OpeningTreePanelProps {
  items: readonly GameItem[];
}

export default function OpeningTreePanel({ items }: OpeningTreePanelProps) {
  const [prefix, setPrefix] = useState<string[]>([]);
  const [filterSide, setFilterSide] = useState<"all" | ChessColor>("all");
  const [includeOpenings, setIncludeOpenings] = useState(false);

  const summary = useMemo(
    () => queryPersonalOpeningTree(items, prefix, filterSide, includeOpenings),
    [items, prefix, filterSide, includeOpenings],
  );

  const chess = useMemo(() => {
    const c = makeBoard("");
    for (const san of prefix) {
      if (!c.move(san)) break;
    }
    return c;
  }, [prefix]);

  const rows = chess.board();
  const flipped = filterSide === "b";

  return (
    <div className="mt-5 grid gap-5 md:grid-cols-[280px_1fr]">
      <div className="grid gap-3 self-start">
        <div className="board-grid mx-auto w-[260px] max-w-full">
          {Array.from({ length: 64 }, (_, i) => {
            const j = flipped ? 63 - i : i;
            const r = j >> 3;
            const f = j % 8;
            const sq = `${FILES[f]}${8 - r}`;
            const p = rows[r][f];
            const isDark = (r + f) % 2 === 1;
            return (
              <div key={sq} className={`sq${isDark ? " d" : ""}`}>
                {p && <PieceIcon type={p.type} color={p.color} />}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2">
          {(["all", "w", "b"] as const).map((s) => (
            <button
              key={s}
              type="button"
              className={`btn min-h-[30px] flex-1 px-2 py-1 text-[12px]${
                filterSide === s ? " btn-primary" : ""
              }`}
              onClick={() => setFilterSide(s)}
            >
              {s === "all" ? "Both" : s === "w" ? "White" : "Black"}
            </button>
          ))}
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-muted">
          <input
            type="checkbox"
            className="h-4 w-4 accent-accent"
            checked={includeOpenings}
            onChange={(e) => setIncludeOpenings(e.target.checked)}
          />
          <span>Include Opening repertoire lines</span>
        </label>
      </div>

      <div className="min-w-0 rounded-xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[13px]">
            <button
              type="button"
              className="btn min-h-[28px] px-2 py-0.5 text-[12px]"
              onClick={() => setPrefix([])}
            >
              Start
            </button>
            {prefix.map((san, idx) => (
              <button
                key={`${san}-${idx}`}
                type="button"
                className="rounded px-1.5 py-0.5 text-ink hover:bg-bg"
                onClick={() => setPrefix(prefix.slice(0, idx + 1))}
              >
                {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ` : ""}
                {san}
              </button>
            ))}
          </div>
          {prefix.length > 0 && (
            <button
              type="button"
              className="btn min-h-[28px] px-2.5 py-0.5 text-[12px]"
              onClick={() => setPrefix(prefix.slice(0, -1))}
            >
              ← Back
            </button>
          )}
        </div>

        <div className="mt-2 flex flex-wrap gap-3 text-[12px] text-muted">
          <span>
            Games matching: <strong className="text-ink">{summary.totalGames}</strong>
          </span>
          {(summary.wins > 0 || summary.draws > 0 || summary.losses > 0) && (
            <span>
              +{summary.wins} ={summary.draws} −{summary.losses}
            </span>
          )}
        </div>

        {summary.moves.length === 0 ? (
          <div className="py-8 text-center text-[13.5px] text-muted">
            No saved games continue from this position.
            {!includeOpenings && " Try toggling Include Opening repertoire lines."}
          </div>
        ) : (
          <div className="mt-3 divide-y divide-line">
            {summary.moves.map((m) => {
              const scored = m.wins + m.draws + m.losses;
              const wPct = scored ? (m.wins / scored) * 100 : 0;
              const dPct = scored ? (m.draws / scored) * 100 : 0;
              const lPct = scored ? (m.losses / scored) * 100 : 0;
              return (
                <button
                  key={m.san}
                  type="button"
                  className="grid w-full grid-cols-[64px_54px_1fr_54px] items-center gap-3 px-2 py-2.5 text-left text-[13.5px] hover:bg-bg"
                  onClick={() => setPrefix([...prefix, m.san])}
                >
                  <span className="font-mono font-bold text-ink">{m.san}</span>
                  <span className="text-[12px] text-muted">{m.games}g</span>
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-bg">
                    {scored > 0 ? (
                      <>
                        <span
                          className="h-full bg-good"
                          style={{ width: `${wPct}%` }}
                        />
                        <span
                          className="h-full bg-muted/60"
                          style={{ width: `${dPct}%` }}
                        />
                        <span
                          className="h-full bg-blunder"
                          style={{ width: `${lPct}%` }}
                        />
                      </>
                    ) : (
                      <span className="h-full w-full bg-line" />
                    )}
                  </div>
                  <span className="text-right font-mono text-[12px] text-muted">
                    {m.scorePct !== null ? `${m.scorePct}%` : "—"}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
