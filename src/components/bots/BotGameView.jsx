import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStockfish } from "../../hooks/useStockfish.js";
import { buildBotNotebookGame } from "../../lib/bots/botArchive.js";
import { pickBookMove } from "../../lib/bots/bots.js";
import Chess from "../../lib/chess/chess.js";
import { buildMoveRows, makeBoard, uid } from "../../lib/chess/chessUtils.js";
import { explainMove } from "../../lib/chess/coachNotes.js";
import { detectOpening } from "../../lib/chess/openingDetector.js";
import { gameToPgn } from "../../lib/pgn/pgnExport.js";
import { getMoveSoundKind, playChessSound } from "../../lib/sound.js";
import BlindfoldSelect from "../chess/BlindfoldSelect.jsx";
import Board from "../chess/Board.jsx";
import { PlayerBar } from "../chess/CapturedPieces.jsx";
import MoveList from "../chess/MoveList.jsx";
import OpeningBadge from "../chess/OpeningBadge.jsx";
import PromotionDialog from "../chess/PromotionDialog.jsx";
import BackButton from "../ui/BackButton.jsx";
import SoundToggleButton from "../ui/SoundToggleButton.jsx";

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

function buildBotPgn(bot, playerColor, moves, resultStr, timeControlLabel, date, initialFen = "") {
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
  onAnalyze,
  onSaveGame,
  onBack,
  onNotify,
}) {
  const [moves, setMoves] = useState([]);
  const [view, setView] = useState(0);
  const [flipped, setFlipped] = useState(playerColor === "b");
  const [sel, setSel] = useState(null);
  const [promo, setPromo] = useState(null);
  const [thinking, setThinking] = useState(false);
  const [hintArrow, setHintArrow] = useState(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [blindfold, setBlindfold] = useState("off"); // 'off' | 'fade' | 'hidden'
  const [coachOn, setCoachOn] = useState(true);
  const [coachNote, setCoachNote] = useState("");
  const [gameOver, setGameOver] = useState(null); // { result: 'win'|'loss'|'draw', reason, pgnResult }
  const [savedToNotebook, setSavedToNotebook] = useState(false);
  const [clocks, setClocks] = useState(() => ({
    w: timeControl.baseSec || 0,
    b: timeControl.baseSec || 0,
  }));

  const gameIdRef = useRef(uid());
  const archivedRef = useRef(false);
  const dragFromRef = useRef(null);
  const movesRef = useRef(null);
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

  const playSound = useCallback(
    (kind) => {
      if (+settings.sound) playChessSound(kind);
    },
    [settings.sound],
  );

  // Archive finished game once
  const finalizeGame = useCallback(
    (outcome, finalMoves) => {
      setGameOver(outcome);
      setThinking(false);
      engine.stop();
      if (archivedRef.current) return;
      archivedRef.current = true;
      const date = new Date().toISOString();
      const pgn = buildBotPgn(
        bot,
        playerColor,
        finalMoves,
        outcome.pgnResult,
        isChess960 ? "Chess960" : timeControl.label,
        date,
        initialFen,
      );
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
        timeControl: isChess960 ? "Chess960" : timeControl.label,
        moves: finalMoves,
        moveCount: Math.ceil(finalMoves.length / 2),
        pgn,
      });
    },
    [bot, engine, initialFen, isChess960, onGameFinished, playerColor, timeControl.label],
  );

  // Check natural board game-over
  const checkGameOver = useCallback(
    (chessObj, nextMoves) => {
      if (chessObj.in_checkmate()) {
        const winner = chessObj.turn() === "w" ? "b" : "w";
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
  useEffect(() => {
    if (!hasClocks || gameOver || moves.length === 0) return;
    const activeTurn = liveChess.turn();
    const timer = setInterval(() => {
      setClocks((prev) => {
        const nextVal = Math.max(0, prev[activeTurn] - 1);
        if (nextVal === 0) {
          const isLoss = activeTurn === playerColor;
          finalizeGame(
            {
              result: isLoss ? "loss" : "win",
              reason: "Timeout",
              pgnResult: activeTurn === "w" ? "0-1" : "1-0",
            },
            moves,
          );
        }
        return { ...prev, [activeTurn]: nextVal };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [finalizeGame, gameOver, hasClocks, liveChess, moves, playerColor]);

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
        // Use personality opening book only from the standard starting position
        const bookSan = !initialFen ? pickBookMove(bot.id, moves) : null;
        let mv = null;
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

        // Slight natural delay so instant low-depth/book moves feel human-paced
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
          engine.setError(err?.message || "Bot could not compute a move.");
          setThinking(false);
        }
      }
    };

    run();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moves, gameOver, playerColor, bot.id]);

  // Auto-scroll active move into view
  useEffect(() => {
    const M = movesRef.current;
    if (!M) return;
    const on = M.querySelector(".mv-on");
    if (on) M.scrollTop = on.offsetTop - M.clientHeight / 2;
  }, [view, moves]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, []);

  const tryPlayerMove = (from, to, promoPiece) => {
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

  const handleTakeback = () => {
    if (gameOver || moves.length === 0) return;
    engine.stop();
    setThinking(false);
    setHintArrow(null);
    setSel(null);
    // Undo back to player's previous move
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
    finalizeGame(
      { result: "loss", reason: "Resignation", pgnResult },
      moves,
    );
  };

  const handleRematch = () => {
    engine.stop();
    gameIdRef.current = uid();
    archivedRef.current = false;
    setMoves([]);
    setView(0);
    setSel(null);
    setPromo(null);
    setThinking(false);
    setHintArrow(null);
    setGameOver(null);
    setSavedToNotebook(false);
    setClocks({ w: timeControl.baseSec || 0, b: timeControl.baseSec || 0 });
  };

  const currentPgn = buildBotPgn(
    bot,
    playerColor,
    moves,
    gameOver?.pgnResult || "*",
    isChess960 ? "Chess960" : timeControl.label,
    new Date().toISOString(),
    initialFen,
  );

  const handleSaveToNotebook = () => {
    if (!onSaveGame || !moves.length) return;
    const ok = onSaveGame(
      buildBotNotebookGame({
        botName: bot.name,
        botElo: bot.elo,
        playerColor,
        timeControlLabel: isChess960 ? "Chess960" : timeControl.label,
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
  const topSide = flipped ? "w" : "b";
  const bottomSide = flipped ? "b" : "w";
  const sideLabel = (s) =>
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
              {formatClock(clocks[topSide])}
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
          drawing={false}
          settings={settings}
          onSquareClick={(sq, pieceOnSq) => {
            if (!isPlayerTurn || !isAtLatest) return;
            if (pieceOnSq && pieceOnSq.color === playerColor) {
              setSel((prev) => (prev === sq ? null : sq));
              return;
            }
            if (sel) tryPlayerMove(sel, sq);
          }}
          onRightMark={() => {}}
          onDragStartSq={(sq) => {
            if (!isPlayerTurn || !isAtLatest) return;
            dragFromRef.current = sq;
            setSel(sq);
          }}
          onDropSq={(sq) => {
            if (!isPlayerTurn || !isAtLatest) return;
            const from = dragFromRef.current || sel;
            dragFromRef.current = null;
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
              {formatClock(clocks[bottomSide])}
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
              borderColor: "color-mix(in srgb, var(--blunder) 55%, transparent)",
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
                onClick={handleHint}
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
          const { from, to } = promo;
          setPromo(null);
          tryPlayerMove(from, to, type);
        }}
        onCancel={() => setPromo(null)}
      />
    </main>
  );
}
