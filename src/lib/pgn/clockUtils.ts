/**
 * Extracts `[%clk H:MM:SS]` (or `[%clk M:SS.d]`) clock timestamps from raw PGN
 * movetext along the mainline (skipping nested RAV parentheses).
 */
export function parsePgnMainlineClocks(pgnText: string): {
  clocks: Array<number | null>;
  moveTimes: Array<number | null>;
  hasClocks: boolean;
} {
  const clocks: Array<number | null> = [];
  const src = String(pgnText || "");
  let i = 0;
  let parenDepth = 0;
  let afterMove = false;
  let pendingClock: number | null = null;

  // Skip headers
  const bodyStart = src.search(/\n\s*\n/);
  if (bodyStart !== -1 && src.trimStart().startsWith("[")) {
    i = bodyStart + 1;
  }

  const parseClk = (comment: string): number | null => {
    const m = comment.match(/\[%clk\s+(\d+):(\d{2}):(\d{2}(?:\.\d+)?)\]/i);
    if (m) {
      return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
    }
    const short = comment.match(/\[%clk\s+(\d+):(\d{2}(?:\.\d+)?)\]/i);
    if (short) {
      return Number(short[1]) * 60 + Number(short[2]);
    }
    return null;
  };

  while (i < src.length) {
    const ch = src[i];
    if (ch === "(") {
      parenDepth++;
      i++;
      continue;
    }
    if (ch === ")") {
      if (parenDepth > 0) parenDepth--;
      i++;
      continue;
    }
    if (ch === "{") {
      const end = src.indexOf("}", i + 1);
      const body = end === -1 ? src.slice(i + 1) : src.slice(i + 1, end);
      if (parenDepth === 0) {
        const clk = parseClk(body);
        if (clk !== null && afterMove) {
          pendingClock = clk;
        }
      }
      i = end === -1 ? src.length : end + 1;
      continue;
    }
    if (parenDepth > 0 || /\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === ";") {
      const nl = src.indexOf("\n", i + 1);
      i = nl === -1 ? src.length : nl + 1;
      continue;
    }

    const start = i;
    while (i < src.length && !/[\s{}();]/.test(src[i])) i++;
    const word = src.slice(start, i);
    if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(word)) {
      break;
    }
    if (/^\d+\.+$/.test(word) || word === "..." || /^\$\d+$/.test(word)) {
      continue;
    }
    const cleaned = word.replace(/^\d+\.+/, "").replace(/^\.\.\./, "");
    if (!cleaned || /^[!?]+$/.test(cleaned)) continue;

    if (afterMove) {
      clocks.push(pendingClock);
    }
    afterMove = true;
    pendingClock = null;
  }

  if (afterMove) {
    clocks.push(pendingClock);
  }

  const hasClocks = clocks.some((c) => c !== null);
  const moveTimes: Array<number | null> = clocks.map((c, idx) => {
    if (c === null) return null;
    const prevSameSide = idx >= 2 ? clocks[idx - 2] : null;
    if (prevSameSide === null) return 0;
    return Math.max(0, Math.round((prevSameSide - c) * 10) / 10);
  });

  return { clocks, moveTimes, hasClocks };
}

export function formatClockCompact(sec: number | null | undefined): string {
  if (sec === null || sec === undefined || !Number.isFinite(sec)) return "";
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  return `${m}:${String(r).padStart(2, "0")}`;
}
