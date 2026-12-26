import { getBranchChoices } from "../lib/chessUtils.js";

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
          return <span key={item.key}>{item.label}</span>;
        if (item.type === "ellipsis") return <span key={item.key}>…</span>;
        const isActive = view === item.index + 1;
        const isFork =
          mode !== "practice" &&
          getBranchChoices(tree, line, item.index).length > 1;
        return (
          <button
            key={item.key}
            type="button"
            className={`cursor-pointer rounded border-0 px-1.5 py-0.5 text-left ${
              isActive ? "mv-on bg-ink text-bg" : "bg-transparent text-inherit"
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
