import { ENDGAMES } from "../../lib/endgames.js";
import SidebarToggleButton from "../ui/SidebarToggleButton.jsx";

export default function EndgameArenaView({
  sidebarDesktopOpen,
  onToggleSidebar,
  onStartEndgame,
}) {
  return (
    <div id="endgames" className="mx-auto max-w-[1040px] px-4 pb-12">
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-bg pb-3.5 pt-6 min-[900px]:pt-12">
        <SidebarToggleButton
          open={false}
          className={`btn flex w-[38px] items-center justify-center px-0 ${
            sidebarDesktopOpen ? "min-[900px]:hidden" : ""
          }`}
          onClick={onToggleSidebar}
        />
        <h1 className="m-0 text-[1.45rem] font-bold">Endgame Sparring Arena</h1>
      </div>

      <p className="mt-4 max-w-[680px] text-[14px] text-muted">
        Practice essential theoretical endgames directly against Stockfish 19.
        Choose a position below to try converting a win or holding a draw.
      </p>

      <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {ENDGAMES.map((eg) => (
          <div
            key={eg.id}
            role="button"
            tabIndex={0}
            className="group flex cursor-pointer flex-col justify-between rounded-lg border border-line bg-surface p-4 text-left transition-colors hover:border-line-strong hover:bg-elevated focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={() => onStartEndgame(eg)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onStartEndgame(eg);
              }
            }}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="m-0 text-[15.5px] font-bold leading-snug text-ink">
                  {eg.title}
                </h3>
                <span
                  className="flex-none rounded border px-2 py-0.5 text-[11px] font-semibold uppercase"
                  style={{
                    color: eg.goal === "win" ? "var(--good)" : "var(--info)",
                    borderColor:
                      eg.goal === "win" ? "var(--good)" : "var(--info)",
                  }}
                >
                  {eg.goal}
                </span>
              </div>
              <div className="mt-1.5 text-[12px] text-muted">
                {eg.category} · Play {eg.side === "w" ? "White" : "Black"} ·{" "}
                Target ≤ {eg.targetMoves} moves
              </div>
              <p className="m-0 mt-3 text-[13px] leading-relaxed text-muted">
                {eg.tip}
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
              <span className="text-[12px] text-muted">vs Stockfish Max</span>
              <span className="text-[13px] font-semibold text-accent group-hover:underline group-hover:underline-offset-4">
                Spar →
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
