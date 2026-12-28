import type { OnlineGameSummary, OnlinePlatform } from "../../types";

/**
 * Public CORS-enabled game fetchers for Lichess and Chess.com.
 * Online-only convenience helper for loading recent games into Review PGN.
 */

function parseHeader(pgn: string, tag: string): string {
  const m = pgn.match(new RegExp(`\\[${tag}\\s+"([^"]*)"\\]`));
  return m ? m[1] : "";
}

function summarizePgn(
  pgn: string,
  source: OnlinePlatform,
  fallbackId: string | number,
): OnlineGameSummary {
  const white = parseHeader(pgn, "White") || "?";
  const black = parseHeader(pgn, "Black") || "?";
  const result = parseHeader(pgn, "Result") || "*";
  const date = parseHeader(pgn, "Date") || parseHeader(pgn, "UTCDate") || "";
  const timeControl = parseHeader(pgn, "TimeControl") || "";
  const event = parseHeader(pgn, "Event") || source;
  return {
    id: `${source}-${fallbackId}`,
    source,
    white,
    black,
    result,
    date: date.replace(/\./g, "-"),
    timeControl,
    event,
    pgn: pgn.trim(),
  };
}

export async function fetchLichessGames(
  username: string,
  max = 10,
): Promise<OnlineGameSummary[]> {
  const user = String(username || "").trim();
  if (!user) throw new Error("Enter a Lichess username.");
  const url = `https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=${max}&opening=true`;
  const res = await fetch(url, {
    headers: { Accept: "application/x-chess-pgn" },
  });
  if (res.status === 404) throw new Error(`Lichess user "${user}" not found.`);
  if (!res.ok) throw new Error(`Lichess request failed (${res.status}).`);
  const text = (await res.text()).trim();
  if (!text) return [];
  const chunks = text
    .split(/\n{2,}(?=\[Event\s+")/)
    .map((c) => c.trim())
    .filter(Boolean);
  return chunks.map((pgn, i) => summarizePgn(pgn, "lichess", `${user}-${i}`));
}

interface ChessComArchivesResponse {
  archives?: string[];
}

interface ChessComGameEntry {
  pgn?: string;
  uuid?: string;
}

interface ChessComMonthResponse {
  games?: ChessComGameEntry[];
}

export async function fetchChessComGames(
  username: string,
  max = 10,
): Promise<OnlineGameSummary[]> {
  const user = String(username || "").trim().toLowerCase();
  if (!user) throw new Error("Enter a Chess.com username.");
  const archRes = await fetch(
    `https://api.chess.com/pub/player/${encodeURIComponent(user)}/games/archives`,
  );
  if (archRes.status === 404) {
    throw new Error(`Chess.com user "${user}" not found.`);
  }
  if (!archRes.ok) {
    throw new Error(`Chess.com request failed (${archRes.status}).`);
  }
  const archData = (await archRes.json()) as ChessComArchivesResponse;
  const archives = archData?.archives || [];
  if (!archives.length) return [];

  const collected: OnlineGameSummary[] = [];
  for (let i = archives.length - 1; i >= 0 && collected.length < max; i--) {
    const gRes = await fetch(archives[i]);
    if (!gRes.ok) continue;
    const gData = (await gRes.json()) as ChessComMonthResponse;
    const games = (gData?.games || [])
      .filter((g): g is ChessComGameEntry & { pgn: string } => Boolean(g.pgn))
      .reverse();
    for (const g of games) {
      collected.push(
        summarizePgn(g.pgn, "chess.com", g.uuid || collected.length),
      );
      if (collected.length >= max) break;
    }
  }
  return collected;
}

export async function fetchOnlineGames(
  platform: OnlinePlatform,
  username: string,
  max = 10,
): Promise<OnlineGameSummary[]> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("You appear to be offline.");
  }
  return platform === "chess.com"
    ? fetchChessComGames(username, max)
    : fetchLichessGames(username, max);
}
