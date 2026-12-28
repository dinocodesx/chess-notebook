import type {
  BotArchiveEntry,
  GameItem,
  GameResult,
  ScoutingGameRecord,
} from "../../types";
import { accountStorageKey } from "./auth";

function key(accountId: string | null | undefined): string {
  return accountStorageKey("scoutingReviews", accountId);
}

export function loadScoutingRecords(
  accountId: string | null | undefined,
): ScoutingGameRecord[] {
  try {
    const raw = localStorage.getItem(key(accountId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ScoutingGameRecord[]) : [];
  } catch {
    return [];
  }
}

export function appendScoutingRecord(
  record: ScoutingGameRecord,
  accountId: string | null | undefined,
): ScoutingGameRecord[] {
  const prev = loadScoutingRecords(accountId);
  const next = [record, ...prev.filter((r) => r.id !== record.id)].slice(0, 200);
  try {
    localStorage.setItem(key(accountId), JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearScoutingRecords(
  accountId: string | null | undefined,
): void {
  try {
    localStorage.removeItem(key(accountId));
  } catch {
    // ignore
  }
}

export function parseResultForSide(
  resultStr: string | undefined,
  side: "w" | "b",
): GameResult | "unknown" {
  const r = String(resultStr || "").trim();
  if (r === "1/2-1/2" || r === "½-½") return "draw";
  if (r === "1-0") return side === "w" ? "win" : "loss";
  if (r === "0-1") return side === "b" ? "win" : "loss";
  return "unknown";
}

function avg(vals: ReadonlyArray<number | null | undefined>): number | null {
  const clean = vals.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (!clean.length) return null;
  return Math.round((clean.reduce((a, b) => a + b, 0) / clean.length) * 10) / 10;
}

export interface OpeningScoreRow {
  label: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  scorePct: number;
}

export interface ScoutingReport {
  totalGamesAnalyzed: number;
  avgAccuracy: number | null;
  openingAcc: number | null;
  middlegameAcc: number | null;
  endgameAcc: number | null;
  whiteAcc: number | null;
  blackAcc: number | null;
  blundersPerGame: number | null;
  mistakesPerGame: number | null;
  inaccuraciesPerGame: number | null;
  timeTroubleBlunders: number;
  whiteRecord: { w: number; d: number; l: number };
  blackRecord: { w: number; d: number; l: number };
  bestOpenings: OpeningScoreRow[];
  worstOpenings: OpeningScoreRow[];
  tips: string[];
}

export function buildScoutingReport(
  records: readonly ScoutingGameRecord[],
  botArchive: readonly BotArchiveEntry[],
  notebookItems: readonly GameItem[],
): ScoutingReport {
  const whiteRecord = { w: 0, d: 0, l: 0 };
  const blackRecord = { w: 0, d: 0, l: 0 };
  const openingMap = new Map<string, { w: number; d: number; l: number }>();

  const bump = (
    target: { w: number; d: number; l: number },
    res: GameResult | "unknown",
  ) => {
    if (res === "win") target.w++;
    else if (res === "draw") target.d++;
    else if (res === "loss") target.l++;
  };

  for (const r of records) {
    bump(r.playerColor === "w" ? whiteRecord : blackRecord, r.result);
    if (r.openingName && r.result !== "unknown") {
      const label = r.eco ? `${r.eco} ${r.openingName}` : r.openingName;
      const bucket = openingMap.get(label) || { w: 0, d: 0, l: 0 };
      bump(bucket, r.result);
      openingMap.set(label, bucket);
    }
  }

  // Include local bot archive games in color W/D/L split if no reviewed records exist
  if (!records.length) {
    for (const g of botArchive) {
      bump(g.playerColor === "w" ? whiteRecord : blackRecord, g.result);
    }
  }

  // Also infer opening scores from imported Games that carry Result: in notes
  for (const g of notebookItems) {
    if (g.kind !== "Games") continue;
    const match = g.notes?.match(/Result:\s*(1-0|0-1|1\/2-1\/2)/i);
    if (!match) continue;
    const side = g.side === "b" ? "b" : "w";
    const res = parseResultForSide(match[1], side);
    if (res === "unknown") continue;
    const openingMatch = g.notes?.match(/Opening:\s*([^\n·]+)/i);
    const label = openingMatch?.[1]?.trim();
    if (!label) continue;
    const bucket = openingMap.get(label) || { w: 0, d: 0, l: 0 };
    bump(bucket, res);
    openingMap.set(label, bucket);
  }

  const openingRows: OpeningScoreRow[] = [...openingMap.entries()]
    .map(([label, { w, d, l }]) => {
      const games = w + d + l;
      return {
        label,
        games,
        wins: w,
        draws: d,
        losses: l,
        scorePct: Math.round(((w + d * 0.5) / Math.max(1, games)) * 100),
      };
    })
    .filter((row) => row.games >= 1);

  const bestOpenings = [...openingRows]
    .sort((a, b) => b.scorePct - a.scorePct || b.games - a.games)
    .slice(0, 4);
  const worstOpenings = [...openingRows]
    .sort((a, b) => a.scorePct - b.scorePct || b.games - a.games)
    .slice(0, 4);

  const n = records.length;
  const totalBlunders = records.reduce((s, r) => s + r.blunders, 0);
  const totalMistakes = records.reduce((s, r) => s + r.mistakes, 0);
  const totalInaccuracies = records.reduce((s, r) => s + r.inaccuracies, 0);
  const timeTroubleBlunders = records.reduce(
    (s, r) => s + r.timeTroubleBlunders,
    0,
  );

  const openingAcc = avg(records.map((r) => r.openingAcc));
  const middlegameAcc = avg(records.map((r) => r.middlegameAcc));
  const endgameAcc = avg(records.map((r) => r.endgameAcc));
  const blundersPerGame = n ? Math.round((totalBlunders / n) * 10) / 10 : null;

  const tips: string[] = [];
  if (openingAcc !== null && middlegameAcc !== null && endgameAcc !== null) {
    const lowest = Math.min(openingAcc, middlegameAcc, endgameAcc);
    if (lowest === openingAcc) {
      tips.push(
        `Your opening accuracy (${openingAcc}%) lags behind middlegame/endgame — drill your due repertoire lines first.`,
      );
    } else if (lowest === endgameAcc) {
      tips.push(
        `Endgames (${endgameAcc}%) are your biggest rating lever — try sparring in the Endgame Arena.`,
      );
    } else {
      tips.push(
        `Middlegames (${middlegameAcc}%) cost the most points — focus on Puzzle Rush and Guess the Move.`,
      );
    }
  }
  if (blundersPerGame !== null && blundersPerGame >= 1.5) {
    tips.push(
      `Averaging ${blundersPerGame} blunders per game — slow down for a 2-second hanging-piece check before every move.`,
    );
  }
  if (timeTroubleBlunders > 0) {
    tips.push(
      `${timeTroubleBlunders} blunder(s) happened in time trouble (< 60s left) — review your clock graph in Analyze.`,
    );
  }
  if (worstOpenings[0] && worstOpenings[0].games >= 2 && worstOpenings[0].scorePct < 45) {
    tips.push(
      `Watch ${worstOpenings[0].label} (${worstOpenings[0].scorePct}% score) — use Opening Tree to spot where lines go wrong.`,
    );
  }
  if (!tips.length) {
    tips.push(
      n > 0
        ? "Solid balance across phases! Keep reviewing games in Analyze to sharpen this report."
        : "Analyze a game in Analyze → Review PGN to unlock phase accuracy, blunder trends, and personalized tips.",
    );
  }

  return {
    totalGamesAnalyzed: n,
    avgAccuracy: avg(records.map((r) => r.accuracy)),
    openingAcc,
    middlegameAcc,
    endgameAcc,
    whiteAcc: avg(records.filter((r) => r.playerColor === "w").map((r) => r.accuracy)),
    blackAcc: avg(records.filter((r) => r.playerColor === "b").map((r) => r.accuracy)),
    blundersPerGame,
    mistakesPerGame: n ? Math.round((totalMistakes / n) * 10) / 10 : null,
    inaccuraciesPerGame: n ? Math.round((totalInaccuracies / n) * 10) / 10 : null,
    timeTroubleBlunders,
    whiteRecord,
    blackRecord,
    bestOpenings,
    worstOpenings,
    tips,
  };
}
