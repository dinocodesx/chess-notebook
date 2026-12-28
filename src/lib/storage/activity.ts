import type { ActivityMap } from "../../types";
import { accountStorageKey } from "./auth";

function key(accountId: string | null | undefined): string {
  return accountStorageKey("dailyActivity", accountId);
}

export function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function loadActivity(accountId: string | null | undefined): ActivityMap {
  try {
    const raw = localStorage.getItem(key(accountId));
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as ActivityMap) : {};
  } catch {
    return {};
  }
}

export function recordActivity(
  accountId: string | null | undefined,
  amount = 1,
): ActivityMap {
  try {
    const map = loadActivity(accountId);
    const today = todayKey();
    map[today] = (map[today] || 0) + amount;
    // Retain ~1 year of history for the 52-week contribution heatmap
    const keys = Object.keys(map).sort();
    if (keys.length > 380) {
      for (const old of keys.slice(0, keys.length - 380)) {
        delete map[old];
      }
    }
    localStorage.setItem(key(accountId), JSON.stringify(map));
    return map;
  } catch {
    return {};
  }
}

export function clearActivity(accountId: string | null | undefined): void {
  try {
    localStorage.removeItem(key(accountId));
  } catch {
    // ignore
  }
}

export interface StreakSummary {
  current: number;
  longest: number;
  todayCount: number;
}

export function computeStreak(
  activityMap: ActivityMap | null | undefined,
): StreakSummary {
  const map = activityMap || {};
  let current = 0;
  const d = new Date();

  if (!map[todayKey(d)]) {
    d.setDate(d.getDate() - 1);
  }
  while (map[todayKey(d)] > 0) {
    current++;
    d.setDate(d.getDate() - 1);
  }

  const sorted = Object.keys(map)
    .filter((k) => map[k] > 0)
    .sort();
  let longest = 0;
  let run = 0;
  let prevTime: number | null = null;
  for (const k of sorted) {
    const t = new Date(`${k}T00:00:00`).getTime();
    if (prevTime !== null && Math.round((t - prevTime) / 864e5) === 1) {
      run++;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prevTime = t;
  }

  const todayCount = map[todayKey()] || 0;
  return { current, longest, todayCount };
}

export interface HeatmapDay {
  date: string;
  count: number;
}

export interface HeatmapData {
  columns: HeatmapDay[][];
  monthLabels: string[];
}

/**
 * Generates the last `weeks * 7` days for the contribution heatmap grid.
 */
export function buildHeatmapWeeks(
  activityMap: ActivityMap | null | undefined,
  weeks = 52,
): HeatmapData {
  const map = activityMap || {};
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Align start to the Sunday (weeks - 1) weeks ago so rows are always Sun..Sat
  const endDow = today.getDay();
  const start = new Date(today);
  start.setDate(today.getDate() - endDow - (weeks - 1) * 7);

  const columns: HeatmapDay[][] = [];
  const monthLabels: string[] = [];
  let lastMonth = -1;

  for (let w = 0; w < weeks; w++) {
    const col: HeatmapDay[] = [];
    let label = "";
    for (let d = 0; d < 7; d++) {
      const cur = new Date(start);
      cur.setDate(start.getDate() + w * 7 + d);
      const isFuture = cur > today;
      const k = todayKey(cur);
      if (d === 0 && cur.getMonth() !== lastMonth && !isFuture) {
        lastMonth = cur.getMonth();
        label = cur.toLocaleDateString(undefined, { month: "short" });
      }
      col.push({ date: k, count: isFuture ? -1 : map[k] || 0 });
    }
    monthLabels.push(label);
    columns.push(col);
  }

  return { columns, monthLabels };
}
