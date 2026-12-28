import { useMemo } from "react";
import type {
  BotArchiveEntry,
  GameItem,
  MoveStatsMap,
  ScoutingGameRecord,
} from "../../types";
import { computeMasterySummary } from "../../lib/storage/moveStats";
import { buildScoutingReport } from "../../lib/storage/scouting";
import DangerButton from "../ui/DangerButton";

interface ScoutingReportPanelProps {
  records: readonly ScoutingGameRecord[];
  botArchive: readonly BotArchiveEntry[];
  items: readonly GameItem[];
  moveStats: MoveStatsMap;
  onClearScouting: () => void;
}

function PhaseBar({ label, value }: { label: string; value: number | null }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-[12.5px]">
        <span className="text-muted">{label}</span>
        <span className="font-semibold">
          {value !== null ? `${value}%` : "—"}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-bg">
        <div
          className="h-full rounded-full bg-accent transition-all"
          style={{ width: `${value !== null ? Math.min(100, value) : 0}%` }}
        />
      </div>
    </div>
  );
}

export default function ScoutingReportPanel({
  records,
  botArchive,
  items,
  moveStats,
  onClearScouting,
}: ScoutingReportPanelProps) {
  const report = useMemo(
    () => buildScoutingReport(records, botArchive, items),
    [records, botArchive, items],
  );
  const mastery = useMemo(() => computeMasterySummary(moveStats), [moveStats]);

  return (
    <div className="mt-5 grid gap-4">
      {/* Top KPI strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="text-[11.5px] uppercase text-muted">Analyzed</div>
          <div className="mt-1 text-[1.6rem] font-bold">
            {report.totalGamesAnalyzed}
          </div>
          <div className="text-[11.5px] text-muted">reviewed games</div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="text-[11.5px] uppercase text-muted">Avg Accuracy</div>
          <div className="mt-1 text-[1.6rem] font-bold text-accent">
            {report.avgAccuracy !== null ? `${report.avgAccuracy}%` : "—"}
          </div>
          <div className="text-[11.5px] text-muted">across reviews</div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="text-[11.5px] uppercase text-muted">
            Blunders / Game
          </div>
          <div className="mt-1 text-[1.6rem] font-bold text-blunder">
            {report.blundersPerGame !== null ? report.blundersPerGame : "—"}
          </div>
          <div className="text-[11.5px] text-muted">
            {report.timeTroubleBlunders > 0
              ? `${report.timeTroubleBlunders} in <60s`
              : "local Stockfish"}
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="text-[11.5px] uppercase text-muted">
            Repertoire Mastery
          </div>
          <div className="mt-1 text-[1.6rem] font-bold text-good">
            {mastery.totalTracked ? `${mastery.masteryPct}%` : "—"}
          </div>
          <div className="text-[11.5px] text-muted">
            {mastery.leechCount} leech{mastery.leechCount === 1 ? "" : "es"}
          </div>
        </div>
      </div>

      {/* Phase Accuracy & White/Black split */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-5">
          <h3 className="m-0 mb-3 text-[1rem] font-bold">Phase Accuracy</h3>
          <div className="grid gap-3">
            <PhaseBar label="Opening" value={report.openingAcc} />
            <PhaseBar label="Middlegame" value={report.middlegameAcc} />
            <PhaseBar label="Endgame" value={report.endgameAcc} />
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-[12px] text-muted">
            <span>
              Inaccuracies/g:{" "}
              <strong className="text-ink">
                {report.inaccuraciesPerGame ?? "—"}
              </strong>
            </span>
            <span>
              Mistakes/g:{" "}
              <strong className="text-ink">
                {report.mistakesPerGame ?? "—"}
              </strong>
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5">
          <h3 className="m-0 mb-3 text-[1rem] font-bold">White vs Black</h3>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-line bg-bg p-3">
              <div className="text-[12px] font-semibold">White</div>
              <div className="mt-1 text-[1.3rem] font-bold text-accent">
                {report.whiteAcc !== null ? `${report.whiteAcc}%` : "—"}
              </div>
              <div className="mt-1 text-[12px] text-muted">
                +{report.whiteRecord.w} ={report.whiteRecord.d} −
                {report.whiteRecord.l}
              </div>
            </div>
            <div className="rounded-lg border border-line bg-bg p-3">
              <div className="text-[12px] font-semibold">Black</div>
              <div className="mt-1 text-[1.3rem] font-bold text-accent">
                {report.blackAcc !== null ? `${report.blackAcc}%` : "—"}
              </div>
              <div className="mt-1 text-[12px] text-muted">
                +{report.blackRecord.w} ={report.blackRecord.d} −
                {report.blackRecord.l}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Best & Worst Openings */}
      {(report.bestOpenings.length > 0 || report.worstOpenings.length > 0) && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface p-4">
            <h3 className="m-0 mb-2 text-[0.95rem] font-bold text-good">
              Best Openings
            </h3>
            <div className="divide-y divide-line text-[13px]">
              {report.bestOpenings.map((o) => (
                <div
                  key={o.label}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <span className="truncate">{o.label}</span>
                  <span className="shrink-0 font-mono text-[12px] text-muted">
                    {o.scorePct}% ({o.games})
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-line bg-surface p-4">
            <h3 className="m-0 mb-2 text-[0.95rem] font-bold text-blunder">
              Needs Work
            </h3>
            <div className="divide-y divide-line text-[13px]">
              {report.worstOpenings.map((o) => (
                <div
                  key={o.label}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <span className="truncate">{o.label}</span>
                  <span className="shrink-0 font-mono text-[12px] text-muted">
                    {o.scorePct}% ({o.games})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Actionable focus tips */}
      <div className="rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="m-0 text-[1rem] font-bold">Focus Recommendations</h3>
          {records.length > 0 && (
            <DangerButton
              label="Clear report"
              confirmLabel="Press again to clear"
              onConfirm={onClearScouting}
              className="btn min-h-[32px] px-2.5 py-1 text-[12px]"
            />
          )}
        </div>
        <ul className="mt-3 grid gap-2 pl-5 text-[13.5px] text-muted">
          {report.tips.map((tip, idx) => (
            <li key={idx}>{tip}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
