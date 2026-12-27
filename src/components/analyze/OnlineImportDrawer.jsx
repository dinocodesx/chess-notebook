import { useEffect, useState } from "react";
import { fetchOnlineGames } from "../../lib/pgn/onlineGames.js";

export default function OnlineImportDrawer({
  onSelectPgn,
  lichessUsername = "",
  chessComUsername = "",
}) {
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState(() =>
    lichessUsername ? "lichess" : chessComUsername ? "chess.com" : "lichess",
  );
  const [usernames, setUsernames] = useState(() => ({
    lichess: lichessUsername,
    "chess.com": chessComUsername,
  }));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [games, setGames] = useState([]);

  useEffect(() => {
    setUsernames({
      lichess: lichessUsername,
      "chess.com": chessComUsername,
    });
  }, [lichessUsername, chessComUsername]);

  const username = usernames[platform] || "";

  const handleFetch = async () => {
    setError("");
    setLoading(true);
    try {
      const list = await fetchOnlineGames(platform, username, 10);
      setGames(list);
      if (!list.length) setError("No recent public games found.");
    } catch (err) {
      setError(err?.message || "Could not load games.");
      setGames([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-lg border border-line bg-bg">
      <button
        type="button"
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between border-0 bg-transparent px-3 py-2 text-left text-[12.5px] font-medium text-muted hover:text-ink"
        onClick={() => setOpen((v) => !v)}
      >
        <span>{open ? "▾" : "▸"} Fetch from Lichess / Chess.com</span>
        <span className="text-[11px] opacity-70">online</span>
      </button>

      {open && (
        <div className="grid gap-2 border-t border-line p-2.5">
          <div className="flex gap-2">
            <select
              className="field-select h-[34px] w-[124px] text-[12.5px]"
              aria-label="Platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
            >
              <option value="lichess">Lichess</option>
              <option value="chess.com">Chess.com</option>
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
                if (e.key === "Enter") handleFetch();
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
