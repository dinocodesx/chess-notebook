import type { OpeningInfo } from "../../types";

interface OpeningBadgeProps {
  opening: OpeningInfo | null | undefined;
  className?: string;
}

export default function OpeningBadge({
  opening,
  className = "",
}: OpeningBadgeProps) {
  if (!opening) return null;
  return (
    <div
      className={`flex items-center gap-2 rounded-md border border-line bg-bg px-2.5 py-1.5 text-[12px] ${className}`}
    >
      <span className="rounded bg-elevated px-1.5 py-0.5 font-mono font-semibold text-ink">
        {opening.eco}
      </span>
      <span className="truncate text-muted">{opening.name}</span>
    </div>
  );
}
