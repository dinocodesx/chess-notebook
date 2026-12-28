import { useCallback, useMemo, useState } from "react";
import type { ChessColor, GameItem, PieceSymbol, Settings } from "../../types";
import { makeBoard } from "../../lib/chess/chessUtils";
import { playChessSound } from "../../lib/sound";
import PieceIcon from "../chess/PieceIcon";

const FILES = "abcdefgh";
const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

function randomSquare(prev = ""): string {
  let sq = prev;
  while (!sq || sq === prev) {
    sq = `${FILES[Math.floor(Math.random() * 8)]}${1 + Math.floor(Math.random() * 8)}`;
  }
  return sq;
}

function isDarkSquare(sq: string): boolean {
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]) - 1;
  return (f + r) % 2 === 0;
}

function knightMovesFrom(sq: string): string[] {
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]) - 1;
  const deltas = [
    [1, 2], [2, 1], [2, -1], [1, -2],
    [-1, -2], [-2, -1], [-2, 1], [-1, 2],
  ];
  const out: string[] = [];
  for (const [df, dr] of deltas) {
    const nf = f + df;
    const nr = r + dr;
    if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
      out.push(`${FILES[nf]}${nr + 1}`);
    }
  }
  return out;
}

function bfsKnightDistance(from: string, to: string): number {
  if (from === to) return 0;
  const seen = new Set<string>([from]);
  const q: Array<[string, number]> = [[from, 0]];
  while (q.length) {
    const [cur, d] = q.shift()!;
    for (const next of knightMovesFrom(cur)) {
      if (next === to) return d + 1;
      if (!seen.has(next)) {
        seen.add(next);
        q.push([next, d + 1]);
      }
    }
  }
  return 0;
}

export function SquareColorDrill({ settings }: { settings: Settings }) {
  const [sq, setSq] = useState(() => randomSquare());
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState("Light or Dark?");

  const answer = (pickDark: boolean) => {
    const ok = isDarkSquare(sq) === pickDark;
    if (ok) {
      if (+settings.sound) playChessSound("move");
      setScore((s) => s + 1);
      setStreak((st) => st + 1);
      setFeedback(`✓ ${sq} is ${pickDark ? "Dark" : "Light"}!`);
    } else {
      if (+settings.sound) playChessSound("wrong");
      setStreak(0);
      setFeedback(`✕ ${sq} is ${isDarkSquare(sq) ? "Dark" : "Light"}.`);
    }
    setSq((prev) => randomSquare(prev));
  };

  return (
    <div className="mx-auto mt-6 max-w-[460px] rounded-xl border border-line bg-surface p-6 text-center">
      <div className="text-[12px] uppercase tracking-wider text-muted">
        Square Color Quiz
      </div>
      <div className="my-5 font-mono text-[4.5rem] font-bold leading-none text-accent">
        {sq}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          className="btn min-h-[54px] border-[#b58863] bg-[#f0d9b5] text-[16px] font-bold text-[#111111] hover:opacity-90"
          onClick={() => answer(false)}
        >
          Light
        </button>
        <button
          type="button"
          className="btn min-h-[54px] border-[#5f4733] bg-[#7c5c3e] text-[16px] font-bold text-[#eeeeee] hover:opacity-90"
          onClick={() => answer(true)}
        >
          Dark
        </button>
      </div>
      <div className="mt-4 text-[14px] text-muted">{feedback}</div>
      <div className="mt-3 flex justify-center gap-6 text-[13.5px]">
        <span>
          Score: <strong className="text-ink">{score}</strong>
        </span>
        <span>
          Streak: <strong className="text-accent">{streak}</strong>
        </span>
      </div>
    </div>
  );
}

const HANGING_PRESETS: ReadonlyArray<{ fen: string; label: string }> = [
  {
    fen: "r1bqkbnr/pppp1ppp/2n5/4p3/3PP3/5N2/PPP2PPP/RNBQKB1R b KQkq - 0 3",
    label: "Opening center tension",
  },
  {
    fen: "r2q1rk1/ppp2ppp/2npbn2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 2 8",
    label: "Italian middlegame",
  },
  {
    fen: "r1b1kb1r/pppp1ppp/2n2q2/4n3/4P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 4 6",
    label: "Central knights clash",
  },
  {
    fen: "2r3k1/pp3ppp/2n1b3/3p4/3P4/2N1BN2/PP3PPP/2R3K1 w - - 0 18",
    label: "Balanced endgame files",
  },
];

function countAttackers(fen: string, sq: string, color: ChessColor): number {
  const parts = fen.split(" ");
  parts[1] = color;
  parts[3] = "-";
  const probe = makeBoard(parts.join(" "));
  const moves = probe.moves({ verbose: true });
  return moves.filter((m) => m.to === sq).length;
}

export function HangingPiecesDrill({
  items,
  settings,
}: {
  items: readonly GameItem[];
  settings: Settings;
}) {
  const pool = useMemo(() => {
    const fromItems = items
      .filter((g) => g.moves && g.moves.split(/\s+/).length >= 8)
      .slice(0, 30)
      .map((g) => {
        const c = makeBoard(g.fen || "");
        const mv = g.moves.split(/\s+/).filter(Boolean);
        const stop = Math.min(mv.length, 10 + Math.floor(Math.random() * 8));
        for (let i = 0; i < stop; i++) {
          if (!c.move(mv[i])) break;
        }
        return { fen: c.fen(), label: g.name };
      });
    return [...HANGING_PRESETS, ...fromItems];
  }, [items]);

  const pickChallenge = useCallback(() => {
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const c = makeBoard(chosen.fen);
    const rows = c.board();
    const candidates: Array<{ sq: string; attackers: number; defenders: number }> = [];
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const p = rows[r][f];
        if (!p || p.type === "k") continue;
        const sq = `${FILES[f]}${8 - r}`;
        const opp: ChessColor = p.color === "w" ? "b" : "w";
        const atk = countAttackers(chosen.fen, sq, opp);
        const def = countAttackers(chosen.fen, sq, p.color);
        if (atk > 0) candidates.push({ sq, attackers: atk, defenders: def });
      }
    }
    const target =
      candidates[Math.floor(Math.random() * candidates.length)] || {
        sq: "e5",
        attackers: 1,
        defenders: 1,
      };
    return { fen: chosen.fen, label: chosen.label, target };
  }, [pool]);

  const [challenge, setChallenge] = useState(() => pickChallenge());
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState<string | null>(null);
  const chess = useMemo(() => makeBoard(challenge.fen), [challenge.fen]);
  const rows = chess.board();
  const isHanging = challenge.target.attackers > challenge.target.defenders;

  const answer = (pickHanging: boolean) => {
    if (answered) return;
    const ok = pickHanging === isHanging;
    if (ok) {
      if (+settings.sound) playChessSound("move");
      setScore((s) => s + 1);
    } else if (+settings.sound) {
      playChessSound("wrong");
    }
    setAnswered(
      `${ok ? "✓ Correct!" : "✕ Miss."} ${challenge.target.sq}: ${
        challenge.target.attackers
      } attacker(s) vs ${challenge.target.defenders} defender(s).`,
    );
  };

  return (
    <div className="mt-5 flex flex-wrap items-start justify-center gap-6">
      <div className="grid grid-cols-[20px_auto] gap-1 text-[14px] leading-none">
        <div className="board-coords grid grid-rows-8 items-center text-center text-muted">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i}>{8 - i}</div>
          ))}
        </div>
        <div className="board-grid play-board">
          {Array.from({ length: 64 }, (_, i) => {
            const r = i >> 3;
            const f = i % 8;
            const sq = `${FILES[f]}${8 - r}`;
            const p = rows[r][f];
            const isDark = (r + f) % 2 === 1;
            const isTarget = sq === challenge.target.sq;
            return (
              <div
                key={sq}
                className={`sq${isDark ? " d" : ""}`}
                style={
                  isTarget
                    ? { outline: "3px solid var(--accent)", outlineOffset: "-3px" }
                    : undefined
                }
              >
                {p && <PieceIcon type={p.type} color={p.color} />}
              </div>
            );
          })}
        </div>
        <div className="board-coords col-start-2 grid grid-cols-8 text-center text-muted">
          {FILES.split("").map((f) => (
            <div key={f}>{f}</div>
          ))}
        </div>
      </div>

      <aside className="w-[min(92vw,320px)] rounded-xl border border-line bg-surface p-5">
        <div className="text-[12px] uppercase tracking-wider text-muted">
          Attackers vs Defenders
        </div>
        <h3 className="mt-1 text-[1.15rem] font-bold">
          Is the piece on <span className="font-mono text-accent">{challenge.target.sq}</span>{" "}
          hanging / under-defended?
        </h3>
        <div className="mt-1 text-[12.5px] text-muted">
          From: {challenge.label}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!!answered}
            className="btn btn-primary"
            onClick={() => answer(true)}
          >
            Yes (Atk &gt; Def)
          </button>
          <button
            type="button"
            disabled={!!answered}
            className="btn"
            onClick={() => answer(false)}
          >
            No (Defended)
          </button>
        </div>
        {answered && (
          <div className="mt-3 rounded-lg border border-line bg-bg p-3 text-[13px]">
            <div>{answered}</div>
            <button
              type="button"
              className="btn btn-primary mt-3 w-full text-[13px]"
              onClick={() => {
                setAnswered(null);
                setChallenge(pickChallenge());
              }}
            >
              Next position
            </button>
          </div>
        )}
        <div className="mt-4 text-[13px] text-muted">
          Score: <strong className="text-ink">{score}</strong>
        </div>
      </aside>
    </div>
  );
}

export function KnightPathfinderDrill({ settings }: { settings: Settings }) {
  const newRound = () => {
    const start = randomSquare();
    let goal = randomSquare(start);
    let dist = bfsKnightDistance(start, goal);
    while (dist < 2 || dist > 4) {
      goal = randomSquare(start);
      dist = bfsKnightDistance(start, goal);
    }
    return { start, goal, optimal: dist };
  };

  const [round, setRound] = useState(newRound);
  const [pos, setPos] = useState(round.start);
  const [steps, setSteps] = useState(0);
  const [solved, setSolved] = useState(false);

  const legal = useMemo(() => new Set(knightMovesFrom(pos)), [pos]);

  const clickSq = (sq: string) => {
    if (solved || !legal.has(sq)) return;
    if (+settings.sound) playChessSound("move");
    const nextSteps = steps + 1;
    setPos(sq);
    setSteps(nextSteps);
    if (sq === round.goal) {
      setSolved(true);
      if (+settings.sound) playChessSound("complete");
    }
  };

  const reset = () => {
    const r = newRound();
    setRound(r);
    setPos(r.start);
    setSteps(0);
    setSolved(false);
  };

  return (
    <div className="mt-5 flex flex-wrap items-start justify-center gap-6">
      <div className="grid grid-cols-[20px_auto] gap-1 text-[14px] leading-none">
        <div className="board-coords grid grid-rows-8 items-center text-center text-muted">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i}>{8 - i}</div>
          ))}
        </div>
        <div className="board-grid play-board">
          {Array.from({ length: 64 }, (_, i) => {
            const r = i >> 3;
            const f = i % 8;
            const sq = `${FILES[f]}${8 - r}`;
            const isDark = (r + f) % 2 === 1;
            const isPos = sq === pos;
            const isGoal = sq === round.goal;
            const isLegal = !solved && legal.has(sq);
            return (
              <button
                key={sq}
                type="button"
                className={`sq${isDark ? " d" : ""}${isLegal ? " dot" : ""}`}
                style={
                  isGoal
                    ? { background: "var(--accent)", opacity: 0.9 }
                    : undefined
                }
                aria-label={sq}
                onClick={() => clickSq(sq)}
              >
                {isPos && <PieceIcon type="n" color="w" />}
                {isGoal && !isPos && (
                  <span className="font-mono text-[13px] font-bold text-[#111111]">
                    ★
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="board-coords col-start-2 grid grid-cols-8 text-center text-muted">
          {FILES.split("").map((f) => (
            <div key={f}>{f}</div>
          ))}
        </div>
      </div>

      <aside className="w-[min(92vw,300px)] rounded-xl border border-line bg-surface p-5">
        <div className="text-[12px] uppercase tracking-wider text-muted">
          Knight Pathfinder
        </div>
        <h3 className="mt-1 text-[1.15rem] font-bold">
          Move <span className="font-mono">{pos}</span> →{" "}
          <span className="font-mono text-accent">{round.goal}</span>
        </h3>
        <div className="mt-3 grid grid-cols-2 gap-2 text-center text-[13px]">
          <div className="rounded-lg border border-line bg-bg p-2">
            <div className="text-[11px] uppercase text-muted">Moves</div>
            <div className="text-[1.4rem] font-bold">{steps}</div>
          </div>
          <div className="rounded-lg border border-line bg-bg p-2">
            <div className="text-[11px] uppercase text-muted">Optimal</div>
            <div className="text-[1.4rem] font-bold text-accent">
              {round.optimal}
            </div>
          </div>
        </div>
        {solved && (
          <div className="mt-3 rounded-lg border border-line bg-bg p-3 text-[13px]">
            {steps === round.optimal
              ? "Perfect shortest path!"
              : `Reached in ${steps} moves (optimal was ${round.optimal}).`}
          </div>
        )}
        <button
          type="button"
          className="btn btn-primary mt-4 w-full text-[13.5px]"
          onClick={reset}
        >
          {solved ? "Next puzzle" : "New target"}
        </button>
      </aside>
    </div>
  );
}

interface VizQuizQuestion {
  startFen: string;
  moves: string[];
  endFen: string;
  prompt: string;
  options: string[];
  answer: string;
}

function buildVizQuestion(): VizQuizQuestion {
  const c = makeBoard("");
  const startFen = c.fen();
  const plies = 2 + Math.floor(Math.random() * 2);
  const moves: string[] = [];
  let lastVerbose = null;
  for (let i = 0; i < plies; i++) {
    const legal = c.moves({ verbose: true });
    if (!legal.length) break;
    const pick = legal[Math.floor(Math.random() * legal.length)];
    const moved = c.move(pick);
    if (!moved) break;
    lastVerbose = moved;
    moves.push(moved.san);
  }
  const endFen = c.fen();

  if (lastVerbose && lastVerbose.piece !== "p") {
    const wrongSquares = new Set<string>([lastVerbose.to]);
    const options = [lastVerbose.to];
    while (options.length < 4) {
      const sq = randomSquare();
      if (!wrongSquares.has(sq)) {
        wrongSquares.add(sq);
        options.push(sq);
      }
    }
    options.sort();
    return {
      startFen,
      moves,
      endFen,
      prompt: `After these moves, which square is the ${
        lastVerbose.color === "w" ? "White" : "Black"
      } ${PIECE_NAMES[lastVerbose.piece]} on?`,
      options,
      answer: lastVerbose.to,
    };
  }

  const isCheck = c.in_check();
  return {
    startFen,
    moves,
    endFen,
    prompt: "After these moves, is the side to move in check?",
    options: ["Yes", "No"],
    answer: isCheck ? "Yes" : "No",
  };
}

export function VisualizationQuiz({ settings }: { settings: Settings }) {
  const [q, setQ] = useState<VizQuizQuestion>(() => buildVizQuestion());
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);

  const displayedChess = useMemo(
    () => makeBoard(picked ? q.endFen : q.startFen),
    [picked, q.endFen, q.startFen],
  );
  const rows = displayedChess.board();

  const choose = (opt: string) => {
    if (picked) return;
    setPicked(opt);
    if (opt === q.answer) {
      if (+settings.sound) playChessSound("move");
      setScore((s) => s + 1);
    } else if (+settings.sound) {
      playChessSound("wrong");
    }
  };

  return (
    <div className="mt-5 flex flex-wrap items-start justify-center gap-6">
      <div className="grid grid-cols-[20px_auto] gap-1 text-[14px] leading-none">
        <div className="board-coords grid grid-rows-8 items-center text-center text-muted">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i}>{8 - i}</div>
          ))}
        </div>
        <div className="board-grid play-board">
          {Array.from({ length: 64 }, (_, i) => {
            const r = i >> 3;
            const f = i % 8;
            const sq = `${FILES[f]}${8 - r}`;
            const p = rows[r][f];
            const isDark = (r + f) % 2 === 1;
            return (
              <div key={sq} className={`sq${isDark ? " d" : ""}`}>
                {p && <PieceIcon type={p.type} color={p.color} />}
              </div>
            );
          })}
        </div>
        <div className="board-coords col-start-2 grid grid-cols-8 text-center text-muted">
          {FILES.split("").map((f) => (
            <div key={f}>{f}</div>
          ))}
        </div>
      </div>

      <aside className="w-[min(92vw,330px)] rounded-xl border border-line bg-surface p-5">
        <div className="text-[12px] uppercase tracking-wider text-muted">
          Blind Visualization ({picked ? "Final board" : "Starting board"})
        </div>
        <div className="mt-2 rounded-lg border border-line bg-bg px-3 py-2 font-mono text-[15px] font-semibold">
          {q.moves
            .map((san, i) => `${i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ""}${san}`)
            .join(" ")}
        </div>
        <p className="mt-3 text-[14px]">{q.prompt}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {q.options.map((opt) => {
            const isRight = picked && opt === q.answer;
            const isWrong = picked === opt && opt !== q.answer;
            return (
              <button
                key={opt}
                type="button"
                disabled={!!picked}
                className={`btn font-mono${isRight ? " btn-primary" : ""}`}
                style={
                  isWrong
                    ? { borderColor: "var(--blunder)", color: "var(--blunder)" }
                    : undefined
                }
                onClick={() => choose(opt)}
              >
                {opt}
              </button>
            );
          })}
        </div>
        {picked && (
          <button
            type="button"
            className="btn btn-primary mt-4 w-full text-[13.5px]"
            onClick={() => {
              setPicked(null);
              setQ(buildVizQuestion());
            }}
          >
            Next visualization
          </button>
        )}
        <div className="mt-3 text-[13px] text-muted">
          Score: <strong className="text-ink">{score}</strong>
        </div>
      </aside>
    </div>
  );
}
