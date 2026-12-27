import { useState } from "react";
import { BOTS, TIME_CONTROLS } from "../../lib/bots.js";
import { uid } from "../../lib/chessUtils.js";
import PieceIcon from "../chess/PieceIcon.jsx";
import SidebarToggleButton from "../ui/SidebarToggleButton.jsx";
import BotArchivePanel from "./BotArchivePanel.jsx";
import BotGameView from "./BotGameView.jsx";

export default function BotsView({
  archive,
  settings,
  onToggleSound,
  sidebarDesktopOpen,
  onToggleSidebar,
  onArchiveGame,
  onDeleteArchivedGame,
  onClearArchive,
  onAnalyze,
  onSaveGame,
  onNotify,
  onPlayingChange,
}) {
  const [tab, setTab] = useState("play"); // 'play' | 'archive'
  const [colorPref, setColorPref] = useState("w"); // 'w' | 'b' | 'random'
  const [timeControlId, setTimeControlId] = useState("none");
  const [activeMatch, setActiveMatch] = useState(null); // { bot, playerColor, timeControl }

  const startMatch = (bot) => {
    const resolvedColor =
      colorPref === "random" ? (Math.random() < 0.5 ? "w" : "b") : colorPref;
    const tc =
      TIME_CONTROLS.find((t) => t.id === timeControlId) || TIME_CONTROLS[0];
    setActiveMatch({ bot, playerColor: resolvedColor, timeControl: tc });
    onPlayingChange?.(true);
  };

  const exitMatch = () => {
    setActiveMatch(null);
    onPlayingChange?.(false);
  };

  if (activeMatch) {
    return (
      <BotGameView
        bot={activeMatch.bot}
        playerColor={activeMatch.playerColor}
        timeControl={activeMatch.timeControl}
        settings={settings}
        onToggleSound={onToggleSound}
        onGameFinished={onArchiveGame}
        onAnalyze={(data) => {
          exitMatch();
          onAnalyze?.(data);
        }}
        onSaveGame={onSaveGame}
        onBack={exitMatch}
        onNotify={onNotify}
      />
    );
  }

  const handleSaveArchived = (entry) => {
    if (!onSaveGame) return;
    const whiteName =
      entry.playerColor === "w" ? "You" : `${entry.botName} (${entry.botElo})`;
    const blackName =
      entry.playerColor === "b" ? "You" : `${entry.botName} (${entry.botElo})`;
    const ok = onSaveGame({
      id: uid(),
      name: `${whiteName} vs ${blackName}`,
      vari: `${entry.timeControl || "Bot game"} · ${entry.reason}`,
      kind: "Games",
      side: entry.playerColor,
      fen: "",
      moves: (entry.moves || []).join(" "),
      notes: `Result: ${entry.result.toUpperCase()} by ${entry.reason}`,
      white: whiteName,
      black: blackName,
      whiteFlag: "",
      blackFlag: "",
      place: "Bot Match",
      year: String(new Date(entry.date).getFullYear()),
      branches: [],
      marks: {},
      comments: {},
    });
    if (ok) onNotify?.("Saved archived game to your notebook.");
  };

  const handleExportArchivedPgn = (entry) => {
    try {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([entry.pgn || ""], { type: "application/x-chess-pgn" }),
      );
      a.download = `bot-${entry.botName.toLowerCase().replace(/\s+/g, "-")}-${entry.botElo}.pgn`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      onNotify?.("Exported bot game as PGN.");
    } catch {
      onNotify?.("Could not export PGN.");
    }
  };

  return (
    <div id="bots" className="mx-auto max-w-[1040px] px-4 pb-12">
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-bg pb-3.5 pt-6 min-[900px]:pt-12">
        <div className="flex items-center gap-2">
          <SidebarToggleButton
            open={false}
            className={`btn flex w-[38px] flex-none items-center justify-center px-0 ${
              sidebarDesktopOpen ? "min-[900px]:hidden" : ""
            }`}
            onClick={onToggleSidebar}
          />
          <h1 className="m-0 text-[1.45rem] font-bold">Play vs Bots</h1>
        </div>

        <div
          role="group"
          aria-label="Bots section"
          className="flex gap-1 rounded-lg border border-line bg-surface p-1"
        >
          <button
            type="button"
            aria-pressed={tab === "play"}
            className={`cursor-pointer rounded-md border-0 px-3 py-1.5 text-[13.5px] font-medium transition-colors ${
              tab === "play"
                ? "bg-elevated text-ink shadow-sm"
                : "bg-transparent text-muted hover:text-ink"
            }`}
            onClick={() => setTab("play")}
          >
            Choose bot
          </button>
          <button
            type="button"
            aria-pressed={tab === "archive"}
            className={`cursor-pointer rounded-md border-0 px-3 py-1.5 text-[13.5px] font-medium transition-colors ${
              tab === "archive"
                ? "bg-elevated text-ink shadow-sm"
                : "bg-transparent text-muted hover:text-ink"
            }`}
            onClick={() => setTab("archive")}
          >
            Past games{archive.length > 0 ? ` (${archive.length})` : ""}
          </button>
        </div>
      </div>

      {tab === "play" ? (
        <>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[13px] font-medium text-muted">
                Play as:
              </span>
              {[
                ["w", "White"],
                ["b", "Black"],
                ["random", "Random"],
              ].map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={colorPref === val}
                  className={`btn min-h-[34px] px-3 py-1 text-[13px]${
                    colorPref === val ? " btn-primary" : ""
                  }`}
                  onClick={() => setColorPref(val)}
                >
                  {label}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 text-[13px]">
              <span className="text-muted">Time:</span>
              <select
                className="field-select h-[36px] min-w-[160px] text-[13px]"
                value={timeControlId}
                onChange={(e) => setTimeControlId(e.target.value)}
              >
                {TIME_CONTROLS.map((tc) => (
                  <option key={tc.id} value={tc.id}>
                    {tc.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {BOTS.map((bot) => (
              <div
                key={bot.id}
                role="button"
                tabIndex={0}
                className="group flex cursor-pointer flex-col justify-between rounded-lg border border-line bg-surface p-4 text-left transition-colors hover:border-line-strong hover:bg-elevated focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                onClick={() => startMatch(bot)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    startMatch(bot);
                  }
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-10 w-10 flex-none items-center justify-center rounded-lg border border-line bg-bg">
                        <PieceIcon type={bot.piece} color={bot.elo >= 2600 ? "b" : "w"} />
                      </div>
                      <div>
                        <h3 className="m-0 text-[15.5px] font-bold leading-tight text-ink">
                          {bot.name}
                        </h3>
                        <span className="text-[11.5px] text-muted">
                          {bot.tier}
                        </span>
                      </div>
                    </div>
                    <span className="rounded border border-line bg-bg px-2 py-0.5 font-mono text-[13px] font-bold text-ink">
                      {bot.elo}
                    </span>
                  </div>
                  <p className="m-0 mt-3 text-[13px] leading-relaxed text-muted">
                    {bot.style}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                  <span className="text-[12px] text-muted">Stockfish 19</span>
                  <span className="text-[13px] font-semibold text-accent group-hover:underline group-hover:underline-offset-4">
                    Play →
                  </span>
                </div>
              </div>
            ))}
          </div>

          <p className="mt-4 text-[12px] text-muted">
            Note: 1000–3500 Elo runs offline in your browser using the lite
            single-threaded Stockfish 19 WASM engine (native UCI_Elo up to ~3000,
            with low-Elo randomization below 1400 and uncapped max strength for
            3200–3500).
          </p>
        </>
      ) : (
        <BotArchivePanel
          archive={archive}
          onAnalyzeGame={(entry) =>
            onAnalyze?.({ tab: "pgn", pgn: entry.pgn })
          }
          onSaveToNotebook={handleSaveArchived}
          onExportPgn={handleExportArchivedPgn}
          onDeleteGame={onDeleteArchivedGame}
          onClearArchive={onClearArchive}
        />
      )}
    </div>
  );
}
