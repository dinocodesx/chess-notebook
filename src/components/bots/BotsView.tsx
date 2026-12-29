import { useEffect, useState } from "react";
import type {
  AnalyzeInitialData,
  BotArchiveEntry,
  BotDefinition,
  BotInitialSetup,
  ChessColor,
  EndgameChallenge,
  GameItem,
  Settings,
  TimeControl,
} from "../../types";
import { BOTS, TIME_CONTROLS } from "../../lib/bots/bots";
import { buildBotNotebookGame } from "../../lib/bots/botArchive";
import { buildNemesisBot } from "../../lib/bots/nemesis";
import { downloadFile } from "../../lib/browserUtils";
import { generateChess960Fen } from "../../lib/chess/chess960";
import PieceIcon from "../chess/PieceIcon";
import SidebarToggleButton from "../ui/SidebarToggleButton";
import BotArchivePanel from "./BotArchivePanel";
import BotGameView from "./BotGameView";

interface ActiveBotMatch {
  bot: BotDefinition;
  playerColor: ChessColor;
  timeControl: TimeControl;
  initialFen: string;
  isChess960: boolean;
  endgame: EndgameChallenge | null;
}

interface BotsViewProps {
  archive: readonly BotArchiveEntry[];
  nemesisElo?: number;
  initialSetup?: BotInitialSetup | null;
  onClearInitialSetup?: () => void;
  settings: Settings;
  onToggleSound: () => void;
  sidebarDesktopOpen: boolean;
  onToggleSidebar: () => void;
  onArchiveGame?: (entry: BotArchiveEntry) => void;
  onEndgameFinished?: (
    endgame: EndgameChallenge,
    result: "win" | "draw" | "loss",
    moveCount: number,
  ) => void;
  onDeleteArchivedGame: (id: string) => void;
  onClearArchive: () => void;
  onAnalyze?: (data: AnalyzeInitialData) => void;
  onSaveGame?: (game: GameItem) => boolean;
  onNotify?: (msg: string) => void;
  onPlayingChange?: (playing: boolean) => void;
  onExitMatch?: () => void;
}

export default function BotsView({
  archive,
  nemesisElo = 1400,
  initialSetup = null,
  onClearInitialSetup,
  settings,
  onToggleSound,
  sidebarDesktopOpen,
  onToggleSidebar,
  onArchiveGame,
  onEndgameFinished,
  onDeleteArchivedGame,
  onClearArchive,
  onAnalyze,
  onSaveGame,
  onNotify,
  onPlayingChange,
  onExitMatch,
}: BotsViewProps) {
  const [tab, setTab] = useState<"play" | "archive">("play");
  const [colorPref, setColorPref] = useState<ChessColor | "random">("w");
  const [timeControlId, setTimeControlId] = useState("none");
  const [chess960, setChess960] = useState(false);
  const [pendingSetup, setPendingSetup] = useState<BotInitialSetup | null>(
    initialSetup,
  );
  const [activeMatch, setActiveMatch] = useState<ActiveBotMatch | null>(null);

  useEffect(() => {
    if (!initialSetup) return;
    if (initialSetup.endgame) {
      const stockfish = BOTS[BOTS.length - 1];
      setPendingSetup(null);
      setActiveMatch({
        bot: stockfish,
        playerColor: initialSetup.endgame.side || "w",
        timeControl: TIME_CONTROLS[0],
        initialFen: initialSetup.endgame.fen,
        isChess960: false,
        endgame: initialSetup.endgame,
      });
      onPlayingChange?.(true);
    } else {
      setPendingSetup(initialSetup);
    }
    onClearInitialSetup?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSetup]);

  const startMatch = (bot: BotDefinition) => {
    const resolvedColor: ChessColor =
      pendingSetup?.side ||
      (colorPref === "random" ? (Math.random() < 0.5 ? "w" : "b") : colorPref);
    const tc =
      TIME_CONTROLS.find((t) => t.id === timeControlId) || TIME_CONTROLS[0];
    const startFen = pendingSetup?.fen
      ? pendingSetup.fen
      : chess960
        ? generateChess960Fen()
        : "";
    setActiveMatch({
      bot,
      playerColor: resolvedColor,
      timeControl: tc,
      initialFen: startFen,
      isChess960: !pendingSetup?.fen && chess960,
      endgame: null,
    });
    setPendingSetup(null);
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
        initialFen={activeMatch.initialFen}
        isChess960={activeMatch.isChess960}
        endgame={activeMatch.endgame}
        settings={settings}
        onToggleSound={onToggleSound}
        onGameFinished={onArchiveGame}
        onEndgameFinished={onEndgameFinished}
        onAnalyze={
          onAnalyze
            ? (data) => {
                exitMatch();
                onAnalyze(data);
              }
            : undefined
        }
        onSaveGame={onSaveGame}
        onBack={() => {
          if (activeMatch.endgame && onExitMatch) {
            setActiveMatch(null);
            onPlayingChange?.(false);
            onExitMatch();
          } else {
            exitMatch();
          }
        }}
        onNotify={onNotify}
      />
    );
  }

  const handleSaveArchived = (entry: BotArchiveEntry) => {
    if (!onSaveGame) return;
    const ok = onSaveGame(
      buildBotNotebookGame({
        botName: entry.botName,
        botElo: entry.botElo,
        playerColor: entry.playerColor,
        timeControlLabel: entry.timeControl,
        moves: entry.moves,
        result: entry.result,
        reason: entry.reason,
        date: entry.date,
      }),
    );
    if (ok) onNotify?.("Saved archived game to your notebook.");
  };

  const handleExportArchivedPgn = (entry: BotArchiveEntry) => {
    const filename = `bot-${entry.botName.toLowerCase().replace(/\s+/g, "-")}-${entry.botElo}.pgn`;
    const ok = downloadFile(
      entry.pgn || "",
      filename,
      "application/x-chess-pgn",
    );
    onNotify?.(ok ? "Exported bot game as PGN." : "Could not export PGN.");
  };

  const colorOptions: ReadonlyArray<readonly [ChessColor | "random", string]> = [
    ["w", "White"],
    ["b", "Black"],
    ["random", "Random"],
  ];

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
          {pendingSetup?.fen && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent bg-surface px-3.5 py-2.5 text-[13px]">
              <span>
                <strong>Custom position ready:</strong> Pick any bot below to
                play from this position.
              </span>
              <button
                type="button"
                className="btn min-h-[30px] px-2.5 py-0.5 text-[12px]"
                onClick={() => setPendingSetup(null)}
              >
                Use standard start
              </button>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[13px] font-medium text-muted">
                Play as:
              </span>
              {colorOptions.map(([val, label]) => (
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

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-[13px]">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-accent"
                  checked={chess960}
                  disabled={!!pendingSetup?.fen}
                  onChange={(e) => setChess960(e.target.checked)}
                />
                <span>Chess960</span>
              </label>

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
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {[buildNemesisBot(nemesisElo), ...BOTS].map((bot) => (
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
                        <PieceIcon
                          type={bot.piece}
                          color={bot.elo >= 2600 ? "b" : "w"}
                        />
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
          onAnalyzeGame={
            onAnalyze
              ? (entry) => onAnalyze({ tab: "pgn", pgn: entry.pgn })
              : undefined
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
