import type { ChessColor, EngineResult, MoveReview } from "../../types";
import { MOVE_BADGES } from "../../lib/engine/evaluation";
import { EvalGraph } from "../chess/EvalBar";
import {
  countTimeTroubleBlunders,
  moveLabelAt,
  type ParsedReviewGame,
  type ReviewSideSummary,
  type ReviewSummary,
} from "./analyzeUtils";
import ClockChart from "./ClockChart";

const SUMMARY_BADGE_KEYS = [
  "brilliant",
  "incredible",
  "great",
  "inaccuracy",
  "mistake",
  "blunder",
] as const;

interface ReviewSummaryCardProps {
  parsedGame: ParsedReviewGame;
  pgnEvals: ReadonlyArray<EngineResult | null>;
  pgnPly: number;
  reviewSummary: ReviewSummary;
  moveReviews: ReadonlyArray<MoveReview | null>;
  playerName: (side: ChessColor) => string;
  pgnFilterBadOnly: boolean;
  canSave: boolean;
  onGo: (ply: number) => void;
  onJumpMistake: (dir: number) => void;
  onToggleFilterBadOnly: () => void;
  onExportAnnotatedPgn: () => void;
  onSaveMistakePuzzles: () => void;
  onStartRetryMistakes?: () => void;
}

export default function ReviewSummaryCard({
  parsedGame,
  pgnEvals,
  pgnPly,
  reviewSummary,
  moveReviews,
  playerName,
  pgnFilterBadOnly,
  canSave,
  onGo,
  onJumpMistake,
  onToggleFilterBadOnly,
  onExportAnnotatedPgn,
  onSaveMistakePuzzles,
  onStartRetryMistakes,
}: ReviewSummaryCardProps) {
  const timeTroubleCount = parsedGame.hasClocks
    ? countTimeTroubleBlunders(moveReviews, parsedGame.clocks)
    : 0;
  const sides: ReadonlyArray<
    readonly [ChessColor, ReviewSideSummary, number | null]
  > = [
    ["w", reviewSummary.white, reviewSummary.whiteAcc],
    ["b", reviewSummary.black, reviewSummary.blackAcc],
  ];

  return (
    <>
      <EvalGraph evals={pgnEvals} currentPly={pgnPly} onSelectPly={onGo} />

      {parsedGame.hasClocks && (
        <ClockChart
          clocks={parsedGame.clocks}
          moveTimes={parsedGame.moveTimes}
          currentPly={pgnPly}
          onSelectPly={onGo}
        />
      )}

      {timeTroubleCount > 0 && (
        <div className="rounded border border-blunder/40 bg-blunder/10 px-2.5 py-1.5 text-[12px] text-blunder">
          {timeTroubleCount} blunder{timeTroubleCount === 1 ? "" : "s"} in time
          trouble (&lt; 60s left)
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 rounded-lg border border-line bg-bg p-2.5 text-[12px]">
        {sides.map(([side, stats, acc], idx) => (
          <div
            key={side}
            className={idx === 1 ? "border-l border-line pl-2.5" : ""}
          >
            <div className="mb-1 flex items-baseline justify-between font-semibold">
              <span className="truncate">{playerName(side)}</span>
              <span className="font-mono text-[13px]">
                {acc !== null ? `${acc}%` : "—"}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-2 gap-y-0.5 font-medium">
              {SUMMARY_BADGE_KEYS.map((key) => (
                <span key={key} style={{ color: MOVE_BADGES[key].color }}>
                  {MOVE_BADGES[key].symbol} {stats[key]}
                </span>
              ))}
            </div>
            {(stats.openingAcc !== null ||
              stats.middlegameAcc !== null ||
              stats.endgameAcc !== null) && (
              <div className="mt-1.5 flex flex-wrap gap-x-2 text-[10.5px] text-muted">
                {stats.openingAcc !== null && <span>O {stats.openingAcc}%</span>}
                {stats.middlegameAcc !== null && (
                  <span>M {stats.middlegameAcc}%</span>
                )}
                {stats.endgameAcc !== null && <span>E {stats.endgameAcc}%</span>}
              </div>
            )}
          </div>
        ))}
      </div>

      {reviewSummary.turningPoints.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
          <span className="text-muted">Key moments:</span>
          {reviewSummary.turningPoints.map((tp) => (
            <button
              key={tp.ply}
              type="button"
              className="cursor-pointer rounded border border-line bg-bg px-2 py-0.5 font-mono text-ink transition-colors hover:border-line-strong hover:bg-hover"
              onClick={() => onGo(tp.ply)}
            >
              {moveLabelAt(parsedGame.baseFen, parsedGame.moves, tp.ply)}
              <span
                className="ml-1 font-bold"
                style={{ color: MOVE_BADGES[tp.kind]?.color }}
              >
                {MOVE_BADGES[tp.kind]?.symbol}
              </span>
            </button>
          ))}
        </div>
      )}

      {reviewSummary.badPlies.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            className="btn min-h-[32px] flex-1 px-2 py-1 text-[12px]"
            onClick={() => onJumpMistake(-1)}
          >
            ← Prev issue
          </button>
          <button
            type="button"
            className="btn min-h-[32px] flex-1 px-2 py-1 text-[12px]"
            onClick={() => onJumpMistake(1)}
          >
            Next issue →
          </button>
          <button
            type="button"
            aria-pressed={pgnFilterBadOnly}
            className={`btn min-h-[32px] px-2 py-1 text-[12px]${pgnFilterBadOnly ? " btn-primary" : ""}`}
            onClick={onToggleFilterBadOnly}
          >
            Issues
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {onStartRetryMistakes && reviewSummary.badPlies.length > 0 && (
          <button
            type="button"
            className="btn btn-primary min-h-[32px] flex-1 px-2 py-1 text-[12px]"
            onClick={onStartRetryMistakes}
          >
            Retry mistakes
          </button>
        )}
        <button
          type="button"
          className="btn min-h-[32px] flex-1 px-2 py-1 text-[12px]"
          onClick={onExportAnnotatedPgn}
        >
          Export annotated PGN
        </button>
        {canSave && reviewSummary.badPlies.length > 0 && (
          <button
            type="button"
            className="btn min-h-[32px] flex-1 px-2 py-1 text-[12px]"
            onClick={onSaveMistakePuzzles}
          >
            Mistakes → Puzzles
          </button>
        )}
      </div>
    </>
  );
}
