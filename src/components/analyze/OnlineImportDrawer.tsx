import { useEffect, useRef, useState } from "react";
import type { OnlineGameSummary, OnlinePlatform } from "../../types";
import { errorMessage } from "../../lib/browserUtils";
import { fetchOnlineGames } from "../../lib/pgn/onlineGames";

const normalizePlatform = (p: string): OnlinePlatform =>
  p === "lichess" ? "lichess" : "chess.com";

interface OnlineImportDrawerProps {
  onSelectPgn: (pgn: string, meta: { source: OnlinePlatform }) => void;
  lichessUsername?: string;
  chessComUsername?: string;
  defaultPlatform?: OnlinePlatform;
  autoFetch?: boolean;
}

export default function OnlineImportDrawer({
  onSelectPgn,
  lichessUsername = "",
  chessComUsername = "",
  defaultPlatform = "chess.com",
  autoFetch = false,
}: OnlineImportDrawerProps) {
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<OnlinePlatform>(() =>
    normalizePlatform(defaultPlatform),
  );
  const [usernames, setUsernames] = useState<Record<OnlinePlatform, string>>(
    () => ({
      lichess: lichessUsername,
      "chess.com": chessComUsername,
    }),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [games, setGames] = useState<OnlineGameSummary[]>([]);
  const autoFetchRef = useRef(autoFetch);
  const requestIdRef = useRef(0);

  useEffect(() => {
    setUsernames({
      lichess: lichessUsername,
      "chess.com": chessComUsername,
    });
  }, [lichessUsername, chessComUsername]);

  useEffect(() => {
    setPlatform(normalizePlatform(defaultPlatform));
  }, [defaultPlatform]);

  const runFetch = async (
    targetPlatform: OnlinePlatform,
    targetUsername: string,
  ) => {
    const reqId = ++requestIdRef.current;
    setError("");
    setLoading(true);
    try {
      const list = await fetchOnlineGames(targetPlatform, targetUsername, 10);
      if (requestIdRef.current !== reqId) return;
      setGames(list);
      if (!list.length) setError("No recent public games found.");
    } catch (err) {
      if (requestIdRef.current !== reqId) return;
      setError(errorMessage(err, "Could not load games."));
      setGames([]);
    } finally {
      if (requestIdRef.current === reqId) setLoading(false);
    }
  };

  useEffect(() => {
    const requests = requestIdRef;
    if (!autoFetchRef.current) return undefined;
    if (typeof navigator !== "undefined" && !navigator.onLine) return undefined;
    const targetPlatform = normalizePlatform(defaultPlatform);
    const targetUsername = (
      targetPlatform === "lichess" ? lichessUsername : chessComUsername
    ).trim();
    if (!targetUsername) return undefined;

    setOpen(true);
    void runFetch(targetPlatform, targetUsername);

    return () => {
      requests.current += 1;
    };
    // Auto-fetch once on entering the analysis tab (not on every username keystroke)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const username = usernames[platform] || "";

  const handleFetch = () => {
    void runFetch(platform, username);
  };

  return (
    <div className="rounded-lg border border-line bg-bg">
      <button
        type="button"
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between border-0 bg-transparent px-3 py-2 text-left text-[12.5px] font-medium text-muted hover:text-ink"
        onClick={() => setOpen((v) => !v)}
      >
        <span>{open ? "▾" : "▸"} Fetch from Chess.com / Lichess</span>
        <span className="text-[11px] opacity-70">online</span>
      </button>

      {open && (
        <div className="grid gap-2 border-t border-line p-2.5">
          <div className="flex gap-2">
            <select
              className="field-select h-[34px] w-[124px] text-[12.5px]"
              aria-label="Platform"
              value={platform}
              onChange={(e) => {
                requestIdRef.current += 1;
                setPlatform(normalizePlatform(e.target.value));
                setError("");
                setGames([]);
                setLoading(false);
              }}
            >
              <option value="chess.com">Chess.com</option>
              <option value="lichess">Lichess</option>
            </select>
            <input
              className="field h-[34px] min-w-0 flex-1 text-[12.5px]"
              placeholder="Username"
              aria-label="Username"
              value={username}
              onChange={(e) =>
                setUsernames((prev) => ({
                  ...prev,
                  [platform]: e.target.value,
                }))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter" && !loading && username.trim()) {
                  handleFetch();
                }
              }}
            />
            <button
              type="button"
              className="btn min-h-[34px] px-2.5 py-1 text-[12.5px]"
              disabled={loading || !username.trim()}
              onClick={handleFetch}
            >
              {loading ? "…" : "Load"}
            </button>
          </div>

          {loading && games.length === 0 && (
            <p className="m-0 text-[12px] text-muted">Loading recent games…</p>
          )}

          {error && <p className="m-0 text-[12px] text-blunder">{error}</p>}

          {games.length > 0 && (
            <div className="max-h-[180px] divide-y divide-line overflow-auto rounded border border-line">
              {games.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className="flex w-full cursor-pointer items-center justify-between gap-2 border-0 bg-transparent px-2.5 py-1.5 text-left text-[12px] text-ink hover:bg-hover"
                  onClick={() => {
                    onSelectPgn(g.pgn, { source: g.source || platform });
                    setOpen(false);
                  }}
                >
                  <span className="truncate">
                    {g.white} vs {g.black}
                  </span>
                  <span className="flex-none font-mono text-[11px] text-muted">
                    {g.result}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
