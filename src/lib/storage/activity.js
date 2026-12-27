import { accountStorageKey } from "./auth.js";

function key(accountId) {
  return accountStorageKey("dailyActivity", accountId);
}

export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function loadActivity(accountId) {
  try {
    const raw = localStorage.getItem(key(accountId));
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function recordActivity(accountId, amount = 1) {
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

export function clearActivity(accountId) {
  try {
    localStorage.removeItem(key(accountId));
  } catch {
    // ignore
  }
}

export function computeStreak(activityMap) {
  const map = activityMap || {};
  let current = 0;
  const d = new Date();

  // Count consecutive days ending today (or yesterday if today hasn't started yet)
  if (!map[todayKey(d)]) {
    d.setDate(d.getDate() - 1);
  }
  while (map[todayKey(d)] > 0) {
    current++;
    d.setDate(d.getDate() - 1);
  }

  // Compute best historical streak
  const sorted = Object.keys(map)
    .filter((k) => map[k] > 0)
    .sort();
  let longest = 0;
  let run = 0;
  let prevTime = null;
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

/**
 * Generates the last `weeks * 7` days for the contribution heatmap grid.
 */
export function buildHeatmapWeeks(activityMap, weeks = 52) {
  const map = activityMap || {};
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Align start to the Sunday (weeks - 1) weeks ago so rows are always Sun..Sat
  const endDow = today.getDay();
  const start = new Date(today);
  start.setDate(today.getDate() - endDow - (weeks - 1) * 7);

  const columns = [];
  const monthLabels = [];
  let lastMonth = -1;

  for (let w = 0; w < weeks; w++) {
    const col = [];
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
