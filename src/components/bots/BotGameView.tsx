import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AnalyzeInitialData,
  BlindfoldMode,
  BotArchiveEntry,
  BotDefinition,
  ChessColor,
  EndgameChallenge,
  GameItem,
  GameResult,
  Mark,
  PremoveState,
  PromoState,
  Settings,
  TimeControl,
} from "../../types";
import { useStockfish } from "../../hooks/useStockfish";
import { buildBotNotebookGame } from "../../lib/bots/botArchive";
import { pickBookMove } from "../../lib/bots/bots";
import { errorMessage, formatDurationClock } from "../../lib/browserUtils";
import Chess, { type ChessInstance, type VerboseMove } from "../../lib/chess/chess.js";
import { buildMoveRows, makeBoard, uid } from "../../lib/chess/chessUtils";
import { explainMove } from "../../lib/chess/coachNotes";
import { detectOpening } from "../../lib/chess/openingDetector";
import { gameToPgn } from "../../lib/pgn/pgnExport";
import {
  getMoveSoundKind,
  playChessSound,
  type ChessSoundKind,
} from "../../lib/sound";
import BlindfoldSelect from "../chess/BlindfoldSelect";
import Board from "../chess/Board";
import { PlayerBar } from "../chess/CapturedPieces";
import MoveList from "../chess/MoveList";
import OpeningBadge from "../chess/OpeningBadge";
import PromotionDialog from "../chess/PromotionDialog";
import BackButton from "../ui/BackButton";
import SoundToggleButton from "../ui/SoundToggleButton";

interface GameOverState {
  result: GameResult;
  reason: string;
  pgnResult: "1-0" | "0-1" | "1/2-1/2";
}

function buildBotPgn(
  bot: BotDefinition,
  playerColor: ChessColor,
  moves: readonly string[],
  resultStr: string,
  timeControlLabel: string,
  date: string,
  initialFen = "",
): string {
  const whiteName =
    playerColor === "w" ? "You" : `${bot.name} (${bot.elo})`;
  const blackName =
    playerColor === "b" ? "You" : `${bot.name} (${bot.elo})`;
  const base = gameToPgn({
    name: `${whiteName} vs ${blackName}`,
    vari: timeControlLabel || "Bot game",
    kind: "Games",
    fen: initialFen || "",
    moves: moves.join(" "),
    white: whiteName,
    black: blackName,
    place: "Chesstard Bots",
    year: String(new Date(date).getFullYear()),
    branches: [],
    comments: {},
    marks: {},
  });
  return base.replace(/\*$/, resultStr || "*");
}

interface BotGameViewProps {
  bot: BotDefinition;
  playerColor: ChessColor;
  timeControl: TimeControl;
  initialFen?: string;
  isChess960?: boolean;
  endgame?: EndgameChallenge | null;
  settings: Settings;
  onToggleSound: () => void;
  onGameFinished?: (entry: BotArchiveEntry) => void;
  onEndgameFinished?: (
    endgame: EndgameChallenge,
    result: GameResult,
    moveCount: number,
  ) => void;
  onAnalyze?: (data: AnalyzeInitialData) => void;
  onSaveGame?: (game: GameItem) => boolean;
  onBack: () => void;
  onNotify?: (msg: string) => void;
}

export default function BotGameView({
  bot,
  playerColor,
  timeControl,
  initialFen = "",
  isChess960 = false,
  endgame = null,
  settings,
  onToggleSound,
  onGameFinished,
  onEndgameFinished,
  onAnalyze,
  onSaveGame,
  onBack,
  onNotify,
}: BotGameViewProps) {
  const [moves, setMoves] = useState<string[]>([]);
  const [view, setView] = useState(0);
  const [flipped, setFlipped] = useState(playerColor === "b");
  const [sel, setSel] = useState<string | null>(null);
  const [premove, setPremove] = useState<PremoveState | null>(null);
  const [promo, setPromo] = useState<PromoState | null>(null);
  const [thinking, setThinking] = useState(false);
  const [hintArrow, setHintArrow] = useState<Mark | null>(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [blindfold, setBlindfold] = useState<BlindfoldMode>("off");
  const [coachOn, setCoachOn] = useState(true);
  const [coachNote, setCoachNote] = useState("");
  const [gameOver, setGameOver] = useState<GameOverState | null>(null);
  const [savedToNotebook, setSavedToNotebook] = useState(false);
  const [clocks, setClocks] = useState<Record<ChessColor, number>>(() => ({
    w: timeControl.baseSec || 0,
    b: timeControl.baseSec || 0,
  }));

  const gameIdRef = useRef(uid());
  const gameDateRef = useRef(new Date().toISOString());
  const archivedRef = useRef(false);
  const dragFromRef = useRef<string | null>(null);
  const movesRef = useRef<HTMLDivElement | null>(null);
  const engine = useStockfish();

  const liveChess = useMemo(() => {
    const c = makeBoard(initialFen || "");
    for (const san of moves) c.move(san);
    return c;
  }, [initialFen, moves]);

  const viewChess = useMemo(() => {
    const c = makeBoard(initialFen || "");
    for (let i = 0; i < view && i < moves.length; i++) c.move(moves[i]);
    return c;
  }, [initialFen, moves, view]);

  const isAtLatest = view === moves.length;
  const isPlayerTurn = !gameOver && liveChess.turn() === playerColor;
  const hasClocks = timeControl.baseSec > 0;
  const timeControlLabel = isChess960 ? "Chess960" : timeControl.label;

  const playSound = useCallback(
    (kind: ChessSoundKind) => {
      if (+settings.sound) playChessSound(kind);
    },
    [settings.sound],
  );

  const finalizeGame = useCallback(
    (outcome: GameOverState, finalMoves: readonly string[]) => {
      setGameOver(outcome);
      setThinking(false);
      engine.stop();
      if (archivedRef.current) return;
      archivedRef.current = true;
      const date = new Date().toISOString();
      gameDateRef.current = date;
      const pgn = buildBotPgn(
        bot,
        playerColor,
        finalMoves,
        outcome.pgnResult,
        timeControlLabel,
        date,
        initialFen,
      );
      const moveCount = Math.ceil(finalMoves.length / 2);
      onGameFinished?.({
        id: gameIdRef.current,
        date,
        botId: bot.id,
        botName: bot.name,
        botElo: bot.elo,
        isNemesis: !!bot.isNemesis,
        playerColor,
        result: outcome.result,
        reason: outcome.reason,
        timeControl: timeControlLabel,
        moves: [...finalMoves],
        moveCount,
        pgn,
      });
      if (endgame) {
        onEndgameFinished?.(endgame, outcome.result, moveCount);
      }
    },
    [
      bot,
      endgame,
      engine,
      initialFen,
      onEndgameFinished,
      onGameFinished,
      playerColor,
      timeControlLabel,
    ],
  );

  const checkGameOver = useCallback(
    (chessObj: ChessInstance, nextMoves: readonly string[]) => {
      if (chessObj.in_checkmate()) {
        const winner: ChessColor = chessObj.turn() === "w" ? "b" : "w";
        const isWin = winner === playerColor;
        finalizeGame(
          {
            result: isWin ? "win" : "loss",
            reason: "Checkmate",
            pgnResult: winner === "w" ? "1-0" : "0-1",
          },
          nextMoves,
        );
        return true;
      }
      if (chessObj.in_stalemate()) {
        finalizeGame(
          { result: "draw", reason: "Stalemate", pgnResult: "1/2-1/2" },
          nextMoves,
        );
        return true;
      }
      if (chessObj.in_threefold_repetition()) {
        finalizeGame(
          {
            result: "draw",
            reason: "Threefold repetition",
            pgnResult: "1/2-1/2",
          },
          nextMoves,
        );
        return true;
      }
      if (chessObj.insufficient_material()) {
        finalizeGame(
          {
            result: "draw",
            reason: "Insufficient material",
            pgnResult: "1/2-1/2",
          },
          nextMoves,
        );
        return true;
      }
      if (chessObj.in_draw()) {
        finalizeGame(
          { result: "draw", reason: "Draw", pgnResult: "1/2-1/2" },
          nextMoves,
        );
        return true;
      }
      return false;
    },
    [finalizeGame, playerColor],
  );

  // Tick chess clocks after the first move is played
  const activeClockTurn = liveChess.turn();
  useEffect(() => {
    if (!hasClocks || gameOver || moves.length === 0) return;
    const timer = setInterval(() => {
      setClocks((prev) => ({
        ...prev,
        [activeClockTurn]: Math.max(0, prev[activeClockTurn] - 1),
      }));
    }, 1000);
    return () => clearInterval(timer);
  }, [hasClocks, gameOver, moves.length, activeClockTurn]);

  useEffect(() => {
    if (!hasClocks || gameOver || moves.length === 0) return;
    if (clocks[activeClockTurn] === 0) {
      const isLoss = activeClockTurn === playerColor;
      finalizeGame(
        {
          result: isLoss ? "loss" : "win",
          reason: "Timeout",
          pgnResult: activeClockTurn === "w" ? "0-1" : "1-0",
        },
        moves,
      );
    }
  }, [hasClocks, gameOver, moves, clocks, activeClockTurn, playerColor, finalizeGame]);

  // Bot move trigger
  useEffect(() => {
    if (gameOver || liveChess.turn() === playerColor) return;
    let active = true;
    const fen = liveChess.fen();
    const myRun = engine.nextRunId();
    setThinking(true);
    setHintArrow(null);

    const run = async () => {
      const start = Date.now();
      try {
        const bookSan = !initialFen ? pickBookMove(bot.id, moves) : null;
        let mv: VerboseMove | null = null;
        const nextChess = new Chess(fen);
        if (bookSan) {
          mv = nextChess.move(bookSan);
        }

        if (!mv) {
          const res = await engine.getEngine().pickBotMove(fen, bot.engine);
          if (!active || !engine.isCurrentRun(myRun) || res?.cancelled) return;
          const uci = res?.uci;
          if (!uci || uci.length < 4) return;
          mv = nextChess.move({
            from: uci.slice(0, 2),
            to: uci.slice(2, 4),
            promotion: uci.length > 4 ? uci[4].toLowerCase() : undefined,
          });
          if (!mv) return;
        }

        const elapsed = Date.now() - start;
        const minWait = 320;
        if (elapsed < minWait) {
          await new Promise((r) => setTimeout(r, minWait - elapsed));
          if (!active || !engine.isCurrentRun(myRun)) return;
        }

        const nextMoves = moves.concat(mv.san);
        playSound(getMoveSoundKind(mv, nextChess));
        setCoachNote(explainMove(nextChess, mv));
        if (hasClocks && timeControl.incSec > 0) {
          const movedSide = mv.color;
          setClocks((prev) => ({
            ...prev,
            [movedSide]: prev[movedSide] + timeControl.incSec,
          }));
        }
        setMoves(nextMoves);
        setView(nextMoves.length);
        setThinking(false);
        checkGameOver(nextChess, nextMoves);
      } catch (err) {
        if (active && engine.isCurrentRun(myRun)) {
          engine.setError(errorMessage(err, "Bot could not compute a move."));
          setThinking(false);
        }
      }
    };

    void run();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moves, gameOver, playerColor, bot.id]);

  useEffect(() => {
    const M = movesRef.current;
    if (!M) return;
    const on = M.querySelector<HTMLElement>(".mv-on");
    if (on) M.scrollTop = on.offsetTop - M.clientHeight / 2;
  }, [view, moves]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, []);

  const tryPlayerMove = (
    from: string | null,
    to: string,
    promoPiece?: string,
  ) => {
    setSel(null);
    if (!from || from === to || !isPlayerTurn || !isAtLatest || gameOver) return;

    if (
      !promoPiece &&
      liveChess
        .moves({ square: from, verbose: true })
        .some((x) => x.to === to && x.promotion)
    ) {
      setPromo({ from, to, color: liveChess.turn() });
      return;
    }

    const nextChess = makeBoard(initialFen || "");
    for (const san of moves) nextChess.move(san);
    const mv = nextChess.move({ from, to, promotion: promoPiece || "q" });
    if (!mv) return;

    const nextMoves = moves.concat(mv.san);
    setHintArrow(null);
    setCoachNote(explainMove(nextChess, mv));
    playSound(getMoveSoundKind(mv, nextChess));
    if (hasClocks && timeControl.incSec > 0) {
      setClocks((prev) => ({
        ...prev,
        [mv.color]: prev[mv.color] + timeControl.incSec,
      }));
    }
    setMoves(nextMoves);
    setView(nextMoves.length);
    checkGameOver(nextChess, nextMoves);
  };

  // Execute queued premove as soon as it becomes the player's turn
  useEffect(() => {
    if (!premove || !isPlayerTurn || !isAtLatest || gameOver) return;
    const queued = premove;
    setPremove(null);
    setSel(null);
    const nextChess = makeBoard(initialFen || "");
    for (const san of moves) nextChess.move(san);
    const mv = nextChess.move({
      from: queued.from,
      to: queued.to,
      promotion: "q",
    });
    if (!mv) return;
    const nextMoves = moves.concat(mv.san);
    setHintArrow(null);
    setCoachNote(explainMove(nextChess, mv));
    playSound(getMoveSoundKind(mv, nextChess));
    if (hasClocks && timeControl.incSec > 0) {
      setClocks((prev) => ({
        ...prev,
        [mv.color]: prev[mv.color] + timeControl.incSec,
      }));
    }
    setMoves(nextMoves);
    setView(nextMoves.length);
    checkGameOver(nextChess, nextMoves);
  }, [
    premove,
    isPlayerTurn,
    isAtLatest,
    gameOver,
    initialFen,
    moves,
    hasClocks,
    timeControl.incSec,
    playSound,
    checkGameOver,
  ]);

  const handleTakeback = () => {
    if (gameOver || moves.length === 0) return;
    engine.stop();
    setThinking(false);
    setHintArrow(null);
    setPremove(null);
    setSel(null);
    let nextLen = moves.length;
    if (liveChess.turn() === playerColor && nextLen >= 2) {
      nextLen -= 2;
    } else if (nextLen >= 1) {
      nextLen -= 1;
    }
    const nextMoves = moves.slice(0, nextLen);
    setMoves(nextMoves);
    setView(nextMoves.length);
  };

  const handleHint = async () => {
    if (gameOver || !isPlayerTurn || thinking || hintLoading) return;
    setHintLoading(true);
    setHintArrow(null);
    const myRun = engine.nextRunId();
    try {
      const res = await engine.getEngine().analyze(liveChess.fen(), {
        depth: 12,
        multiPv: 1,
      });
      if (!engine.isCurrentRun(myRun) || res?.cancelled) return;
      const uci = res?.lines?.[0]?.bestMoveUci;
      if (uci && uci.length >= 4) {
        setHintArrow([uci.slice(0, 2), uci.slice(2, 4), 2]);
      }
    } catch {
      // ignore hint failure
    } finally {
      if (engine.isCurrentRun(myRun)) setHintLoading(false);
    }
  };

  const handleResign = () => {
    if (gameOver) return;
    const pgnResult = playerColor === "w" ? "0-1" : "1-0";
    finalizeGame({ result: "loss", reason: "Resignation", pgnResult }, moves);
  };

  const handleRematch = () => {
    engine.stop();
    gameIdRef.current = uid();
    gameDateRef.current = new Date().toISOString();
    archivedRef.current = false;
    setMoves([]);
    setView(0);
    setSel(null);
    setPremove(null);
    setPromo(null);
    setThinking(false);
    setHintArrow(null);
    setGameOver(null);
    setSavedToNotebook(false);
    setClocks({ w: timeControl.baseSec || 0, b: timeControl.baseSec || 0 });
  };

  const currentPgn = useMemo(
    () =>
      buildBotPgn(
        bot,
        playerColor,
        moves,
        gameOver?.pgnResult || "*",
        timeControlLabel,
        gameDateRef.current,
        initialFen,
      ),
    [bot, playerColor, moves, gameOver?.pgnResult, timeControlLabel, initialFen],
  );

  const handleSaveToNotebook = () => {
    if (!onSaveGame || !moves.length) return;
    const ok = onSaveGame(
      buildBotNotebookGame({
        botName: bot.name,
        botElo: bot.elo,
        playerColor,
        timeControlLabel,
        moves,
        result: gameOver?.result,
        reason: gameOver?.reason,
        fen: initialFen,
      }),
    );
    if (ok) {
      setSavedToNotebook(true);
      onNotify?.("Saved bot game to your notebook.");
    }
  };

  const moveRows = useMemo(
    () => buildMoveRows(moves, initialFen || ""),
    [moves, initialFen],
  );
  const opening = useMemo(
    () => (!initialFen ? detectOpening(moves.slice(0, view)) : null),
    [initialFen, moves, view],
  );
  const topSide: ChessColor = flipped ? "w" : "b";
  const bottomSide: ChessColor = flipped ? "b" : "w";
  const sideLabel = (s: ChessColor) =>
    s === playerColor ? "You" : `${bot.name} (${bot.elo})`;
  const targets =
    settings.dots && sel && isPlayerTurn && isAtLatest
      ? viewChess.moves({ square: sel, verbose: true }).map((m) => m.to)
      : [];

  return (
    <main className="play-root flex flex-wrap items-start justify-center gap-7 px-4 py-8">
      <div className="play-board-col min-w-0 max-w-full">
        <BackButton
          className="btn mb-4 inline-flex items-center gap-1.5 whitespace-nowrap"
          label="Back to bots"
          onClick={() => {
            engine.stop();
            onBack();
          }}
        />

        <div className="mb-2 flex items-center justify-between gap-2">
          <PlayerBar
            chess={viewChess}
            side={topSide}
            name={sideLabel(topSide)}
            className="min-w-0 flex-1"
          />
          {hasClocks && (
            <span
              className={`rounded border px-2.5 py-0.5 font-mono text-[14px] font-bold ${
                liveChess.turn() === topSide && !gameOver
                  ? "border-accent bg-elevated text-ink"
                  : "border-line bg-surface text-muted"
              }`}
            >
              {formatDurationClock(clocks[topSide])}
            </span>
          )}
        </div>

        <div
          className={
            blindfold === "fade"
              ? "board-fade"
              : blindfold === "hidden"
                ? "board-hidden"
                : ""
          }
        >
          <Board
            chess={viewChess}
            flipped={flipped}
            mode={isPlayerTurn && isAtLatest ? "record" : "study"}
            view={view}
            sel={sel}
            pen={null}
            bad={null}
            hint={0}
            hintMove={null}
            targets={targets}
            marks={hintArrow ? [hintArrow] : []}
            premove={premove}
            drawing={false}
            settings={settings}
            onSquareClick={(sq, pieceOnSq) => {
              if (gameOver || !isAtLatest) return;
              if (!isPlayerTurn) {
                if (pieceOnSq && pieceOnSq.color === playerColor) {
                  setSel((prev) => (prev === sq ? null : sq));
                  return;
                }
                if (sel && sel !== sq) {
                  setPremove({ from: sel, to: sq });
                  setSel(null);
                } else {
                  setPremove(null);
                }
                return;
              }
              if (pieceOnSq && pieceOnSq.color === playerColor) {
                setSel((prev) => (prev === sq ? null : sq));
                return;
              }
              if (sel) tryPlayerMove(sel, sq);
            }}
            onRightMark={() => {
              setPremove(null);
              setSel(null);
            }}
            onDragStartSq={(sq) => {
              if (gameOver || !isAtLatest) return;
              dragFromRef.current = sq;
              setSel(sq);
            }}
            onDropSq={(sq) => {
              if (gameOver || !isAtLatest) return;
              const from = dragFromRef.current || sel;
              dragFromRef.current = null;
              if (!isPlayerTurn) {
                if (from && from !== sq) setPremove({ from, to: sq });
                setSel(null);
                return;
              }
              tryPlayerMove(from, sq);
            }}
            isPlayView
            mateMeta={{
              whiteName: sideLabel("w"),
              blackName: sideLabel("b"),
              outcome: gameOver?.result || null,
              subtitle:
                gameOver?.result === "win"
                  ? `You defeated ${bot.name} by checkmate`
                  : gameOver?.result === "loss"
                    ? `${bot.name} won by checkmate`
                    : "by checkmate",
              actions: gameOver
                ? [
                    ...(onAnalyze
                      ? [
                          {
                            label: "Analyze",
                            primary: true,
                            onClick: () =>
                              onAnalyze({ tab: "pgn", pgn: currentPgn }),
                          },
                        ]
                      : []),
                    {
                      label: "Rematch",
                      primary: !onAnalyze,
                      onClick: handleRematch,
                    },
                  ]
                : [],
            }}
          />
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <PlayerBar
            chess={viewChess}
            side={bottomSide}
            name={sideLabel(bottomSide)}
            className="min-w-0 flex-1"
          />
          {hasClocks && (
            <span
              className={`rounded border px-2.5 py-0.5 font-mono text-[14px] font-bold ${
                liveChess.turn() === bottomSide && !gameOver
                  ? "border-accent bg-elevated text-ink"
                  : "border-line bg-surface text-muted"
              }`}
            >
              {formatDurationClock(clocks[bottomSide])}
            </span>
          )}
        </div>
      </div>

      <aside className="play-aside flex w-[min(92vw,340px)] flex-wrap content-start gap-2.5">
        <div className="flex w-full items-center justify-between gap-2">
          <div>
            <h2 className="m-0 text-[1.15rem] font-bold md:text-[1.3rem]">
              {bot.name}{" "}
              <span className="font-mono text-[0.95rem] font-medium text-muted">
                ({bot.elo})
              </span>
            </h2>
            <span className="text-[11.5px] text-muted">{bot.tier}</span>
          </div>
          <SoundToggleButton soundOn={+settings.sound} onToggle={onToggleSound} />
        </div>

        <p className="m-0 w-full text-[13px] text-muted">{bot.style}</p>

        <OpeningBadge opening={opening} className="w-full" />

        {engine.error && (
          <div
            className="w-full rounded-md border px-3 py-2 text-[13px]"
            style={{
              color: "var(--blunder)",
              borderColor:
                "color-mix(in srgb, var(--blunder) 55%, transparent)",
              background: "color-mix(in srgb, var(--blunder) 12%, transparent)",
            }}
          >
            {engine.error}
          </div>
        )}

        {gameOver ? (
          <div
            className="w-full rounded-lg border p-3.5"
            style={{
              borderColor:
                gameOver.result === "win"
                  ? "var(--good)"
                  : gameOver.result === "loss"
                    ? "var(--blunder)"
                    : "var(--line-strong)",
              background: "var(--bg)",
            }}
          >
            <div
              className="text-[1.1rem] font-bold"
              style={{
                color:
                  gameOver.result === "win"
                    ? "var(--good)"
                    : gameOver.result === "loss"
                      ? "var(--blunder)"
                      : "var(--ink)",
              }}
            >
              {gameOver.result === "win"
                ? "You won!"
                : gameOver.result === "loss"
                  ? "You lost"
                  : "Draw"}
            </div>
            <div className="mt-0.5 text-[13px] text-muted">
              {gameOver.reason} · Saved to Past games
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-primary flex-1 text-[13px]"
                onClick={handleRematch}
              >
                Rematch
              </button>
              {onAnalyze && (
                <button
                  type="button"
                  className="btn flex-1 text-[13px]"
                  onClick={() => onAnalyze({ tab: "pgn", pgn: currentPgn })}
                >
                  Analyze
                </button>
              )}
              {!savedToNotebook && (
                <button
                  type="button"
                  className="btn text-[13px]"
                  onClick={handleSaveToNotebook}
                >
                  Save
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="w-full rounded-md border border-line bg-bg px-3 py-2 text-[13px]">
            {thinking
              ? `${bot.name} is thinking…`
              : isPlayerTurn
                ? isAtLatest
                  ? "Your move."
                  : "Reviewing past move — press ⏭ to resume."
                : `Waiting for ${bot.name}…`}
          </div>
        )}

        <div className="flex w-full gap-1.5">
          <button
            type="button"
            className="btn flex-1"
            aria-label="First move"
            onClick={() => setView(0)}
          >
            ⏮
          </button>
          <button
            type="button"
            className="btn flex-1"
            aria-label="Previous move"
            onClick={() => setView((v) => Math.max(0, v - 1))}
          >
            ◀
          </button>
          <button
            type="button"
            className="btn flex-1"
            aria-label="Next move"
            onClick={() => setView((v) => Math.min(moves.length, v + 1))}
          >
            ▶
          </button>
          <button
            type="button"
            className="btn flex-1"
            aria-label="Latest move"
            onClick={() => setView(moves.length)}
          >
            ⏭
          </button>
        </div>

        <div className="flex w-full flex-wrap gap-1.5">
          {!gameOver && (
            <>
              <button
                type="button"
                className="btn text-[13px]"
                disabled={moves.length === 0 || thinking}
                onClick={handleTakeback}
              >
                Takeback
              </button>
              <button
                type="button"
                className="btn text-[13px]"
                disabled={!isPlayerTurn || !isAtLatest || hintLoading || thinking}
                onClick={() => void handleHint()}
              >
                {hintLoading ? "Thinking…" : "Hint"}
              </button>
              <button
                type="button"
                className="btn btn-danger text-[13px]"
                onClick={handleResign}
              >
                Resign
              </button>
            </>
          )}
          <button
            type="button"
            className="btn text-[13px]"
            onClick={() => setFlipped((v) => !v)}
          >
            Flip
          </button>
        </div>

        {endgame && (
          <div className="w-full rounded-md border border-line bg-bg px-3 py-2 text-[12.5px]">
            <div className="font-semibold">
              {endgame.title} — Goal: {endgame.goal.toUpperCase()} (≤{" "}
              {endgame.targetMoves} moves)
            </div>
            <div className="mt-0.5 text-muted">{endgame.tip}</div>
          </div>
        )}

        {isChess960 && (
          <div className="w-full rounded-md border border-line bg-bg px-2.5 py-1 text-[12px] text-muted">
            Chess960 (Fischer Random)
          </div>
        )}

        {coachOn && coachNote && (
          <div className="w-full rounded-md border border-line bg-bg px-2.5 py-1.5 text-[12px] text-muted">
            <span className="font-semibold text-ink">Coach:</span> {coachNote}
          </div>
        )}

        <div className="flex w-full flex-wrap items-center justify-between gap-2 text-[12px]">
          <label className="flex cursor-pointer items-center gap-1.5 text-muted">
            <input
              type="checkbox"
              className="h-3.5 w-3.5 accent-accent"
              checked={coachOn}
              onChange={(e) => setCoachOn(e.target.checked)}
            />
            <span>Coach notes</span>
          </label>
          <BlindfoldSelect value={blindfold} onChange={setBlindfold} />
        </div>

        <div className="w-full rounded-lg border border-line bg-bg p-1.5">
          <MoveList
            moveRows={moveRows}
            movesRef={movesRef}
            view={view}
            mode="study"
            tree={[moves]}
            line={moves}
            onGo={setView}
          />
        </div>
      </aside>

      <PromotionDialog
        promo={promo}
        onChoose={(type) => {
          if (!promo) return;
          const { from, to } = promo;
          setPromo(null);
          tryPlayerMove(from, to, type);
        }}
        onCancel={() => setPromo(null)}
      />
    </main>
  );
}
