import { getBranchChoices } from "../../lib/chess/chessUtils.js";

export default function MoveList({
  moveRows,
  movesRef,
  view,
  mode,
  tree,
  line,
  onGo,
}) {
  return (
    <div
      ref={movesRef}
      className="play-moves relative grid max-h-[220px] w-full grid-cols-[36px_1fr_1fr] content-start overflow-auto"
    >
      {moveRows.map((item) => {
        if (item.type === "num")
          return (
            <span key={item.key} className="px-1 py-0.5 text-muted">
              {item.label}
            </span>
          );
        if (item.type === "ellipsis")
          return (
            <span key={item.key} className="text-muted">
              …
            </span>
          );
        const isActive = view === item.index + 1;
        const isFork =
          mode !== "practice" &&
          getBranchChoices(tree, line, item.index).length > 1;
        return (
          <button
            key={item.key}
            type="button"
            className={`cursor-pointer rounded border-0 px-1.5 py-0.5 text-left transition-colors ${
              isActive
                ? "mv-on bg-accent font-semibold text-accent-ink"
                : "bg-transparent text-inherit hover:bg-hover"
            }${isFork ? " underline decoration-dotted underline-offset-4" : ""}`}
            onClick={() => onGo(item.index + 1)}
          >
            {item.san}
          </button>
        );
      })}
    </div>
  );
}
