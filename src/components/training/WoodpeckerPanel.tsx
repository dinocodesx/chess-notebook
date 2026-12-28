import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  ChessColor,
  GameItem,
  PromoState,
  Settings,
  WoodpeckerCycleRecord,
  WoodpeckerState,
} from "../../types";
import { formatDurationClock } from "../../lib/browserUtils";
import { makeBoard } from "../../lib/chess/chessUtils";
import {
  clearWoodpecker,
  loadWoodpecker,
  saveWoodpecker,
} from "../../lib/storage/woodpecker";
import {
  getMoveSoundKind,
  playChessSound,
  type ChessSoundKind,
} from "../../lib/sound";
import Board from "../chess/Board";
import PromotionDialog from "../chess/PromotionDialog";
import DangerButton from "../ui/DangerButton";

interface WoodpeckerPanelProps {
  puzzlePool: readonly GameItem[];
  accountId: string | null;
  settings: Settings;
  onActivity?: (amount: number) => void;
}

export default function WoodpeckerPanel({
  puzzlePool,
  accountId,
  settings,
  onActivity,
}: WoodpeckerPanelProps) {
  const [state, setState] = useState<WoodpeckerState | null>(() =>
    loadWoodpecker(accountId),
  );
  const [sizePick, setSizePick] = useState(20);
  const [active, setActive] = useState(false);
  const [ply, setPly] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [bad, setBad] = useState<string | null>(null);
  const [promo, setPromo] = useState<PromoState | null>(null);
  const [feedback, setFeedback] = useState("Find the tactic!");

  const dragFromRef = useRef<string | null>(null);
  const replyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setState(loadWoodpecker(accountId));
  }, [accountId]);

  useEffect(
    () => () => {
      if (replyTimerRef.current !== null) clearTimeout(replyTimerRef.current);
    },
    [],
  );

  const persist = useCallback(
    (next: WoodpeckerState) => {
      setState(next);
      saveWoodpecker(next, accountId);
    },
    [accountId],
  );

  // Elapsed cycle timer while actively solving
  useEffect(() => {
    if (!active || !state) return;
    const t = setInterval(() => {
      setState((prev) => {
        if (!prev) return prev;
        const next = { ...prev, elapsedSec: prev.elapsedSec + 1 };
        if (next.elapsedSec % 5 === 0) saveWoodpecker(next, accountId);
        return next;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [active, accountId, state !== null]);

  const byId = useMemo(
    () => new Map(puzzlePool.map((p) => [p.id, p])),
    [puzzlePool],
  );

  const setPuzzles = useMemo(
    () =>
      state
        ? state.puzzleIds
            .map((id) => byId.get(id))
            .filter((g): g is GameItem => Boolean(g))
        : [],
    [state, byId],
  );

  const currentPuzzle =
    state && setPuzzles.length ? setPuzzles[state.currentIdx % setPuzzles.length] : null;
  const currentMoves = useMemo(
    () => (currentPuzzle?.moves ? currentPuzzle.moves.split(/\s+/).filter(Boolean) : []),
    [currentPuzzle],
  );

  const currentChess = useMemo(() => {
    if (!currentPuzzle) return makeBoard("");
    const c = makeBoard(currentPuzzle.fen || "");
    for (let i = 0; i < ply && i < currentMoves.length; i++) {
      c.move(currentMoves[i]);
    }
    return c;
  }, [currentPuzzle, currentMoves, ply]);

  const playerColor: ChessColor = useMemo(() => {
    if (!currentPuzzle) return "w";
    if (currentPuzzle.side === "w" || currentPuzzle.side === "b") {
      return currentPuzzle.side;
    }
    return makeBoard(currentPuzzle.fen || "").turn();
  }, [currentPuzzle]);

  useEffect(() => {
    if (!active || !currentPuzzle || ply !== 0) return;
    const startTurn = makeBoard(currentPuzzle.fen || "").turn();
    if (startTurn !== playerColor && currentMoves.length > 0) {
      replyTimerRef.current = setTimeout(() => setPly(1), 240);
    }
  }, [active, currentPuzzle, ply, playerColor, currentMoves.length]);

  const playSound = useCallback(
    (kind: ChessSoundKind) => {
      if (+settings.sound) playChessSound(kind);
    },
    [settings.sound],
  );

  const createSet = () => {
    if (!puzzlePool.length) return;
    const cap = sizePick === 0 ? puzzlePool.length : Math.min(sizePick, puzzlePool.length);
    const ids = puzzlePool.slice(0, cap).map((p) => p.id);
    const next: WoodpeckerState = {
      puzzleIds: ids,
      setSize: ids.length,
      currentCycle: 1,
      currentIdx: 0,
      solvedInCycle: 0,
      attemptsInCycle: 0,
      elapsedSec: 0,
      cycles: [],
    };
    persist(next);
    setPly(0);
    setSel(null);
    setBad(null);
    setFeedback("Find the tactic!");
    setActive(true);
  };

  const advance = (solved: boolean) => {
    if (!state) return;
    const total = setPuzzles.length || state.puzzleIds.length;
    const nextSolved = state.solvedInCycle + (solved ? 1 : 0);
    const nextAttempts = state.attemptsInCycle + 1;
    const nextIdx = state.currentIdx + 1;

    if (nextIdx >= total) {
      const record: WoodpeckerCycleRecord = {
        cycle: state.currentCycle,
        completedAt: new Date().toISOString().slice(0, 10),
        elapsedSec: state.elapsedSec,
        solved: nextSolved,
        total,
        accuracy: Math.round((nextSolved / Math.max(1, total)) * 100),
      };
      persist({
        ...state,
        currentCycle: state.currentCycle + 1,
        currentIdx: 0,
        solvedInCycle: 0,
        attemptsInCycle: 0,
        elapsedSec: 0,
        cycles: [...state.cycles, record],
      });
      setActive(false);
      setFeedback(`Cycle ${record.cycle} complete! (${record.accuracy}% in ${formatDurationClock(record.elapsedSec)})`);
      onActivity?.(2);
    } else {
      persist({
        ...state,
        currentIdx: nextIdx,
        solvedInCycle: nextSolved,
        attemptsInCycle: nextAttempts,
      });
      setPly(0);
      setSel(null);
      setBad(null);
      setFeedback("Find the tactic!");
    }
  };

  const tryMove = (from: string | null, to: string, promoPiece?: string) => {
    if (!active || !currentPuzzle || !from || from === to) return;
    if (currentChess.turn() !== playerColor) return;
    setSel(null);

    if (
      !promoPiece &&
      currentChess
        .moves({ square: from, verbose: true })
        .some((m) => m.to === to && m.promotion)
    ) {
      setPromo({ from, to, color: currentChess.turn() });
      return;
    }

    const expectedSan = currentMoves[ply];
    const probe = makeBoard(currentChess.fen());
    const mv = probe.move({ from, to, promotion: promoPiece || "q" });
    if (!mv) return;

    if (mv.san === expectedSan) {
      playSound(getMoveSoundKind(mv, probe));
      const nextPly = ply + 1;
      setPly(nextPly);
      setBad(null);
      if (nextPly >= currentMoves.length) {
        setFeedback("Solved!");
        playSound("complete");
        replyTimerRef.current = setTimeout(() => advance(true), 420);
      } else {
        setFeedback("Correct — keep going…");
        replyTimerRef.current = setTimeout(() => {
          const opp = nextPly + 1;
          setPly(opp);
          if (opp >= currentMoves.length) {
            setFeedback("Solved!");
            playSound("complete");
            replyTimerRef.current = setTimeout(() => advance(true), 420);
          }
        }, 280);
      }
    } else {
      playSound("wrong");
      setBad(to);
      setFeedback(`Missed (${mv.san}) — expected ${expectedSan}.`);
      replyTimerRef.current = setTimeout(() => advance(false), 700);
    }
  };

  if (!state || !active || !currentPuzzle) {
    return (
      <div className="mt-5 rounded-xl border border-line bg-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="m-0 text-[1.25rem] font-bold">Woodpecker Method</h2>
            <p className="mt-1 max-w-[520px] text-[13.5px] text-muted">
              Lock a fixed set of puzzles and repeat it across cycles to build
              instant pattern recognition. Beat your time & accuracy each cycle.
            </p>
          </div>
          {state && (
            <DangerButton
              label="Reset set"
              confirmLabel="Confirm reset"
              onConfirm={() => {
                clearWoodpecker(accountId);
                setState(null);
                setActive(false);
              }}
            />
          )}
        </div>

        {!state ? (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <select
              className="field max-w-[180px]"
              value={sizePick}
              onChange={(e) => setSizePick(Number(e.target.value))}
            >
              <option value={20}>20 puzzles</option>
              <option value={50}>50 puzzles</option>
              <option value={100}>100 puzzles</option>
              <option value={0}>All filtered ({puzzlePool.length})</option>
            </select>
            <button
              type="button"
              disabled={!puzzlePool.length}
              className="btn btn-primary"
              onClick={createSet}
            >
              Create & Start Cycle 1
            </button>
          </div>
        ) : (
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <div className="rounded-lg border border-line bg-bg px-4 py-2 text-[13.5px]">
              <strong>Cycle {state.currentCycle}</strong> · Puzzle{" "}
              {state.currentIdx + 1} / {setPuzzles.length || state.setSize} ·{" "}
              Elapsed {formatDurationClock(state.elapsedSec)}
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setPly(0);
                setFeedback("Find the tactic!");
                setActive(true);
              }}
            >
              {state.currentIdx > 0 ? "Resume cycle" : `Start Cycle ${state.currentCycle}`}
            </button>
          </div>
        )}

        {feedback && state?.cycles.length ? (
          <div className="mt-3 text-[13px] text-accent">{feedback}</div>
        ) : null}

        {state && state.cycles.length > 0 && (
          <div className="mt-5 overflow-x-auto rounded-lg border border-line bg-bg">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-line text-[11.5px] uppercase text-muted">
                <tr>
                  <th className="px-3 py-2">Cycle</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Score</th>
                  <th className="px-3 py-2">Accuracy</th>
                  <th className="px-3 py-2">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {state.cycles.map((c) => (
                  <tr key={c.cycle}>
                    <td className="px-3 py-2 font-semibold">Cycle {c.cycle}</td>
                    <td className="px-3 py-2 text-muted">{c.completedAt}</td>
                    <td className="px-3 py-2">
                      {c.solved}/{c.total}
                    </td>
                    <td className="px-3 py-2 font-semibold text-accent">
                      {c.accuracy}%
                    </td>
                    <td className="px-3 py-2 font-mono">
                      {formatDurationClock(c.elapsedSec)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  const targets =
    settings.dots && sel && currentChess.turn() === playerColor
      ? currentChess.moves({ square: sel, verbose: true }).map((m) => m.to)
      : [];
  const total = setPuzzles.length;
  const pct = Math.round((state.currentIdx / Math.max(1, total)) * 100);

  return (
    <div className="mt-5 flex flex-wrap items-start justify-center gap-7">
      <div className="play-board-col min-w-0 max-w-full">
        <div className="mb-2 flex items-center justify-between gap-2 text-[13px]">
          <button
            type="button"
            className="btn text-[12.5px]"
            onClick={() => {
              saveWoodpecker(state, accountId);
              setActive(false);
            }}
          >
            Pause cycle
          </button>
          <span className="font-mono font-bold">
            Cycle {state.currentCycle} · {formatDurationClock(state.elapsedSec)}
          </span>
        </div>
        <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-surface">
          <div
            className="h-full bg-accent transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <Board
          chess={currentChess}
          flipped={playerColor === "b"}
          mode="record"
          view={ply}
          sel={sel}
          pen={null}
          bad={bad}
          hint={0}
          hintMove={null}
          targets={targets}
          marks={[]}
          drawing={false}
          settings={settings}
          onSquareClick={(sq, pieceOnSq) => {
            if (currentChess.turn() !== playerColor) return;
            if (pieceOnSq && pieceOnSq.color === playerColor) {
              setSel((prev) => (prev === sq ? null : sq));
              return;
            }
            if (sel) tryMove(sel, sq);
          }}
          onRightMark={() => {}}
          onDragStartSq={(sq) => {
            if (currentChess.turn() !== playerColor) return;
            dragFromRef.current = sq;
            setSel(sq);
          }}
          onDropSq={(sq) => {
            const from = dragFromRef.current || sel;
            dragFromRef.current = null;
            tryMove(from, sq);
          }}
          isPlayView
          showMateOverlay={false}
        />
      </div>

      <aside className="w-[min(92vw,320px)] rounded-xl border border-line bg-surface p-4">
        <div className="text-[12px] uppercase tracking-wider text-muted">
          Woodpecker · Cycle {state.currentCycle}
        </div>
        <div className="mt-1 text-[1.15rem] font-bold">
          Puzzle {state.currentIdx + 1} / {total}
        </div>
        <div className="mt-3 rounded-lg border border-line bg-bg p-3 text-[13.5px]">
          <div className="font-semibold">
            {playerColor === "w" ? "White to move" : "Black to move"}
          </div>
          <div className="mt-1 text-muted">{feedback}</div>
        </div>
        <div className="mt-3 flex justify-between text-[13px] text-muted">
          <span>
            Solved: <strong className="text-good">{state.solvedInCycle}</strong>
          </span>
          <span>
            Attempts: <strong className="text-ink">{state.attemptsInCycle}</strong>
          </span>
        </div>
      </aside>

      <PromotionDialog
        promo={promo}
        onChoose={(type) => {
          if (!promo) return;
          const { from, to } = promo;
          setPromo(null);
          tryMove(from, to, type);
        }}
        onCancel={() => setPromo(null)}
      />
    </div>
  );
}
