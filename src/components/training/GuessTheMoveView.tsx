import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AnalyzeInitialData,
  ChessColor,
  GameItem,
  PromoState,
  Settings,
} from "../../types";
import { makeBoard } from "../../lib/chess/chessUtils";
import { explainMove } from "../../lib/chess/coachNotes";
import {
  getMoveSoundKind,
  playChessSound,
  type ChessSoundKind,
} from "../../lib/sound";
import Board from "../chess/Board";
import { PlayerBar } from "../chess/CapturedPieces";
import PromotionDialog from "../chess/PromotionDialog";
import BackButton from "../ui/BackButton";
import SidebarToggleButton from "../ui/SidebarToggleButton";
import SoundToggleButton from "../ui/SoundToggleButton";

interface GuessTheMoveViewProps {
  items: readonly GameItem[];
  settings: Settings;
  sidebarDesktopOpen: boolean;
  onToggleSidebar: () => void;
  onToggleSound: () => void;
  onActivity?: (amount: number) => void;
  onAnalyze?: (data: AnalyzeInitialData) => void;
}

export default function GuessTheMoveView({
  items,
  settings,
  sidebarDesktopOpen,
  onToggleSidebar,
  onToggleSound,
  onActivity,
  onAnalyze,
}: GuessTheMoveViewProps) {
  const [search, setSearch] = useState("");
  const [activeGame, setActiveGame] = useState<GameItem | null>(null);
  const [side, setSide] = useState<ChessColor>("w");
  const [ply, setPly] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [bad, setBad] = useState<string | null>(null);
  const [promo, setPromo] = useState<PromoState | null>(null);
  const [exact, setExact] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [showHint, setShowHint] = useState(false);

  const dragFromRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    },
    [],
  );

  const gameList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((g) => g.moves && g.moves.split(" ").filter(Boolean).length >= 10)
      .filter((g) => {
        if (q) {
          return `${g.name} ${g.vari} ${g.white || ""} ${g.black || ""}`
            .toLowerCase()
            .includes(q);
        }
        return g.kind === "Games";
      })
      .slice(0, 60);
  }, [items, search]);

  const moves = useMemo(
    () => (activeGame ? activeGame.moves.split(" ").filter(Boolean) : []),
    [activeGame],
  );

  const currentChess = useMemo(() => {
    if (!activeGame) return makeBoard("");
    const c = makeBoard(activeGame.fen || "");
    for (let i = 0; i < ply && i < moves.length; i++) c.move(moves[i]);
    return c;
  }, [activeGame, moves, ply]);

  const isPlayerTurn =
    !!activeGame && ply < moves.length && currentChess.turn() === side;

  const playSound = useCallback(
    (kind: ChessSoundKind) => {
      if (+settings.sound) playChessSound(kind);
    },
    [settings.sound],
  );

  // Auto-advance opponent's moves
  useEffect(() => {
    if (!activeGame || ply >= moves.length) return;
    if (currentChess.turn() === side) return;
    timerRef.current = setTimeout(() => {
      setPly((p) => p + 1);
      setShowHint(false);
      setBad(null);
    }, 420);
    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    };
  }, [activeGame, ply, moves.length, currentChess, side]);

  const startGame = (g: GameItem, chosenSide: ChessColor) => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    setActiveGame(g);
    setSide(chosenSide);
    setPly(0);
    setSel(null);
    setBad(null);
    setPromo(null);
    setExact(0);
    setAttempts(0);
    setStreak(0);
    setShowHint(false);
    setFeedback("Try to guess the move played in the game!");
  };

  const tryGuess = (
    from: string | null,
    to: string,
    promoPiece?: string,
  ) => {
    if (!activeGame || !isPlayerTurn || !from || from === to) return;
    setSel(null);

    if (
      !promoPiece &&
      currentChess
        .moves({ square: from, verbose: true })
        .some((x) => x.to === to && x.promotion)
    ) {
      setPromo({ from, to, color: currentChess.turn() });
      return;
    }

    const probe = makeBoard(activeGame.fen || "");
    for (let i = 0; i < ply; i++) probe.move(moves[i]);
    const mv = probe.move({ from, to, promotion: promoPiece || "q" });
    if (!mv) return;

    const targetSan = moves[ply];
    setAttempts((a) => a + 1);

    if (mv.san === targetSan) {
      playSound(getMoveSoundKind(mv, probe));
      setExact((e) => e + 1);
      setStreak((s) => s + 1);
      setBad(null);
      setShowHint(false);
      const note = explainMove(probe, mv);
      setFeedback(`Exact match: ${mv.san}${note ? ` — ${note}` : ""}`);
      const nextPly = ply + 1;
      setPly(nextPly);
      if (nextPly >= moves.length) {
        playSound("complete");
        onActivity?.(2);
      }
    } else {
      playSound("wrong");
      setStreak(0);
      setBad(to);
      setFeedback(
        `Not quite (${mv.san}). Game move was ${targetSan}. Try again or reveal hint.`,
      );
    }
  };

  const skipMove = () => {
    if (!activeGame || ply >= moves.length) return;
    const targetSan = moves[ply];
    setAttempts((a) => a + 1);
    setStreak(0);
    setBad(null);
    setShowHint(false);
    setFeedback(`Skipped — played ${targetSan}.`);
    setPly((p) => p + 1);
  };

  if (!activeGame) {
    return (
      <div id="guess" className="mx-auto max-w-[960px] px-4 pb-12">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-line bg-bg pb-3.5 pt-6 min-[900px]:pt-12">
          <div className="flex items-center gap-2">
            <SidebarToggleButton
              open={false}
              className={`btn flex w-[38px] items-center justify-center px-0 ${
                sidebarDesktopOpen ? "min-[900px]:hidden" : ""
              }`}
              onClick={onToggleSidebar}
            />
            <h1 className="m-0 text-[1.45rem] font-bold">Guess the Move</h1>
          </div>
          <SoundToggleButton soundOn={+settings.sound} onToggle={onToggleSound} />
        </div>

        <p className="mt-4 max-w-[640px] text-[14px] text-muted">
          Pick a game from your notebook and try to guess each move played by
          the player. Great for intuition and pattern recognition.
        </p>

        <input
          className="field mt-3 w-full max-w-[420px]"
          placeholder="Search games (e.g., Fischer, Carlsen, Sicilian)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="mt-4 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
          {gameList.map((g) => (
            <div
              key={g.id}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 transition-colors hover:bg-hover"
            >
              <div className="min-w-0 flex-1 basis-full sm:basis-auto">
                <div className="truncate font-semibold">{g.name}</div>
                <div className="truncate text-[12px] text-muted">
                  {g.vari || "Main line"} ·{" "}
                  {Math.ceil(g.moves.split(" ").filter(Boolean).length / 2)}{" "}
                  moves
                </div>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  className="btn min-h-[32px] px-3 py-1 text-[12.5px]"
                  onClick={() => startGame(g, "w")}
                >
                  Guess White
                </button>
                <button
                  type="button"
                  className="btn min-h-[32px] px-3 py-1 text-[12.5px]"
                  onClick={() => startGame(g, "b")}
                >
                  Guess Black
                </button>
              </div>
            </div>
          ))}
          {!gameList.length && (
            <div className="px-4 py-10 text-center text-[14px] text-muted">
              No matching games found with at least 10 plies.
            </div>
          )}
        </div>
      </div>
    );
  }

  const hintMove =
    showHint && ply < moves.length
      ? (() => {
          const probe = makeBoard(activeGame.fen || "");
          for (let i = 0; i < ply; i++) probe.move(moves[i]);
          return probe.move(moves[ply]);
        })()
      : null;

  const accuracy = attempts > 0 ? Math.round((exact / attempts) * 100) : 100;
  const isDone = ply >= moves.length;
  const targets =
    settings.dots && sel && isPlayerTurn
      ? currentChess.moves({ square: sel, verbose: true }).map((m) => m.to)
      : [];

  return (
    <main className="play-root flex flex-wrap items-start justify-center gap-7 px-4 py-8">
      <div className="play-board-col min-w-0 max-w-full">
        <BackButton
          className="btn mb-4 inline-flex items-center gap-1.5"
          onClick={() => {
            if (timerRef.current !== null) clearTimeout(timerRef.current);
            setPromo(null);
            setSel(null);
            setBad(null);
            setShowHint(false);
            setActiveGame(null);
          }}
        />
        <PlayerBar
          chess={currentChess}
          side={side === "b" ? "w" : "b"}
          name={
            side === "b"
              ? activeGame.white || "White"
              : activeGame.black || "Black"
          }
          className="mb-2"
        />
        <Board
          chess={currentChess}
          flipped={side === "b"}
          mode={isPlayerTurn ? "record" : "study"}
          view={ply}
          sel={sel}
          pen={null}
          bad={bad}
          hint={showHint ? 1 : 0}
          hintMove={hintMove}
          targets={targets}
          marks={[]}
          drawing={false}
          settings={settings}
          onSquareClick={(sq, pieceOnSq) => {
            if (!isPlayerTurn) return;
            if (pieceOnSq && pieceOnSq.color === side) {
              setSel((prev) => (prev === sq ? null : sq));
              return;
            }
            if (sel) tryGuess(sel, sq);
          }}
          onRightMark={() => {}}
          onDragStartSq={(sq) => {
            if (!isPlayerTurn) return;
            dragFromRef.current = sq;
            setSel(sq);
          }}
          onDropSq={(sq) => {
            const from = dragFromRef.current || sel;
            dragFromRef.current = null;
            tryGuess(from, sq);
          }}
          isPlayView
        />
        <PlayerBar
          chess={currentChess}
          side={side}
          name={
            side === "w"
              ? activeGame.white || "White"
              : activeGame.black || "Black"
          }
          className="mt-2"
        />
      </div>

      <aside className="play-aside flex w-[min(92vw,340px)] flex-wrap content-start gap-3">
        <div className="flex w-full items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="m-0 truncate text-[1.15rem] font-bold">
              {activeGame.name}
            </h2>
            <span className="text-[12px] text-muted">
              Guessing {side === "w" ? "White" : "Black"} · Move {ply}/
              {moves.length}
            </span>
          </div>
          <SoundToggleButton soundOn={+settings.sound} onToggle={onToggleSound} />
        </div>

        <div className="grid w-full grid-cols-3 gap-2 text-center">
          <div className="rounded-lg border border-line bg-bg p-2">
            <div className="text-[11px] uppercase text-muted">Exact</div>
            <div className="text-[1.35rem] font-bold text-accent">{exact}</div>
          </div>
          <div className="rounded-lg border border-line bg-bg p-2">
            <div className="text-[11px] uppercase text-muted">Accuracy</div>
            <div className="text-[1.35rem] font-bold">{accuracy}%</div>
          </div>
          <div className="rounded-lg border border-line bg-bg p-2">
            <div className="text-[11px] uppercase text-muted">Streak</div>
            <div className="text-[1.35rem] font-bold">{streak}</div>
          </div>
        </div>

        <div className="w-full rounded-lg border border-line bg-bg p-3 text-[13.5px]">
          {isDone ? (
            <>
              <div className="font-bold text-accent">Game complete!</div>
              <div className="mt-1 text-muted">
                Matched {exact} out of {attempts} guesses ({accuracy}%).
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  className="btn btn-primary flex-1 text-[13px]"
                  onClick={() => startGame(activeGame, side)}
                >
                  Replay
                </button>
                {onAnalyze && (
                  <button
                    type="button"
                    className="btn flex-1 text-[13px]"
                    onClick={() =>
                      onAnalyze({ tab: "pgn", pgn: activeGame.moves })
                    }
                  >
                    Analyze
                  </button>
                )}
              </div>
            </>
          ) : (
            <div>{feedback}</div>
          )}
        </div>

        {!isDone && isPlayerTurn && (
          <div className="flex w-full gap-2">
            <button
              type="button"
              className="btn flex-1 text-[13px]"
              onClick={() => setShowHint(true)}
            >
              Hint
            </button>
            <button
              type="button"
              className="btn flex-1 text-[13px]"
              onClick={skipMove}
            >
              Skip move
            </button>
          </div>
        )}
      </aside>

      <PromotionDialog
        promo={promo}
        onChoose={(type) => {
          if (!promo) return;
          const { from, to } = promo;
          setPromo(null);
          tryGuess(from, to, type);
        }}
        onCancel={() => setPromo(null)}
      />
    </main>
  );
}
