import Chess from "./chess.js";

// Points to the single-threaded lite Stockfish WASM worker in public/stockfish/
// (kept outside the service-worker precache so it downloads lazily on first use).
export const STOCKFISH_WORKER_URL = "/stockfish/stockfish-19-lite-single.js";

export const MOVE_BADGES = {
  brilliant: { symbol: "!!", label: "Brilliant", color: "#1baca6", nag: "$3" },
  incredible: { symbol: "✦", label: "Incredible", color: "#2c98f0", nag: "$1" },
  great: { symbol: "!", label: "Great", color: "#5c8bb0", nag: "$1" },
  best: { symbol: "★", label: "Best", color: "#81b64c", nag: "" },
  good: { symbol: "", label: "Good", color: "#81b64c", nag: "" },
  inaccuracy: { symbol: "?!", label: "Inaccuracy", color: "#e5a93c", nag: "$6" },
  mistake: { symbol: "?", label: "Mistake", color: "#e07b39", nag: "$2" },
  blunder: { symbol: "??", label: "Blunder", color: "#e0524d", nag: "$4" },
};

const MATERIAL_VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function countSideMaterial(chess, color) {
  let total = 0;
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell && cell.color === color && cell.type !== "k") {
        total += MATERIAL_VAL[cell.type] || 0;
      }
    }
  }
  return total;
}

/**
 * Classifies game phase using material remaining + ply count.
 */
export function getGamePhase(fen, ply) {
  if (ply <= 18) return "opening";
  try {
    const c = new Chess(fen);
    const totalMat = countSideMaterial(c, "w") + countSideMaterial(c, "b");
    if (totalMat <= 26 || ply > 60) return "endgame";
  } catch {
    if (ply > 60) return "endgame";
  }
  return "middlegame";
}

/**
 * Detects whether a move offered a real non-pawn piece sacrifice.
 */
function detectsPieceSacrifice(fenBefore, fenAfter, movedColor, movedPiece) {
  if (!fenBefore || !fenAfter || movedPiece === "p" || movedPiece === "k") {
    return false;
  }
  try {
    const before = new Chess(fenBefore);
    const after = new Chess(fenAfter);
    const moverMatBefore = countSideMaterial(before, movedColor);
    const moverMatAfter = countSideMaterial(after, movedColor);
    const oppColor = movedColor === "w" ? "b" : "w";
    const oppMatBefore = countSideMaterial(before, oppColor);
    const oppMatAfter = countSideMaterial(after, oppColor);

    // Did the opponent just capture nothing bigger, AND can they now capture a piece worth >= 3?
    const netDelta = (moverMatAfter - oppMatAfter) - (moverMatBefore - oppMatBefore);
    if (netDelta > 0) return false;

    const oppMoves = after.moves({ verbose: true });
    const hangingHigh = oppMoves.some(
      (m) => m.captured && (MATERIAL_VAL[m.captured] || 0) >= 3 && (MATERIAL_VAL[m.piece] || 0) < (MATERIAL_VAL[m.captured] || 0),
    );
    const gaveUpMaterial = oppMoves.some(
      (m) => m.captured && m.captured === movedPiece && (MATERIAL_VAL[m.captured] || 0) >= 3,
    );
    return hangingHigh || (gaveUpMaterial && netDelta <= 0);
  } catch {
    return false;
  }
}

/**
 * Builds an annotated PGN string containing NAGs, comments, and `%cal` arrows.
 */
export function buildAnnotatedPgn(parsedGame, moveReviews) {
  const g = parsedGame?.game || {};
  const headers = [
    `[Event "${(g.vari || "Reviewed Game").replace(/"/g, '\\"')}"]`,
    `[White "${(g.white || "White").replace(/"/g, '\\"')}"]`,
    `[Black "${(g.black || "Black").replace(/"/g, '\\"')}"]`,
  ];
  if (g.year) headers.push(`[Date "${g.year}.??.??"]`);
  if (g.fen) {
    headers.push(`[SetUp "1"]`);
    headers.push(`[FEN "${g.fen}"]`);
  }

  const parts = [];
  const startTurn = (parsedGame?.baseFen || "").split(" ")[1] === "b" ? "b" : "w";
  let moveNum = parseInt((parsedGame?.baseFen || "").split(" ")[5] || "1", 10) || 1;
  let turn = startTurn;

  for (let i = 0; i < (parsedGame?.moves?.length || 0); i++) {
    const san = parsedGame.moves[i];
    const rv = moveReviews[i];
    if (turn === "w") {
      parts.push(`${moveNum}. ${san}`);
    } else {
      parts.push(i === 0 ? `${moveNum}... ${san}` : san);
    }

    if (rv) {
      const badge = MOVE_BADGES[rv.kind];
      if (badge?.nag) parts.push(badge.nag);
      const commentParts = [];
      if (rv.bestUci && rv.kind !== "best" && rv.kind !== "brilliant" && rv.kind !== "incredible" && rv.kind !== "great" && rv.kind !== "good") {
        commentParts.push(`[%cal G${rv.bestUci.slice(0, 4)}]`);
      }
      if (rv.kind === "brilliant" || rv.kind === "incredible" || rv.kind === "great") {
        commentParts.push(`${badge.label} move (${formatEval(rv.nextEval)})`);
      } else if (rv.kind === "inaccuracy" || rv.kind === "mistake" || rv.kind === "blunder") {
        const bestNote = rv.bestSan ? ` Best was ${rv.bestSan}.` : "";
        commentParts.push(
          `${badge.label} (${formatEval(rv.prevEval)} -> ${formatEval(rv.nextEval)}).${bestNote}`,
        );
      }
      if (commentParts.length) parts.push(`{ ${commentParts.join(" ")} }`);
    }

    if (turn === "b") {
      moveNum++;
      turn = "w";
    } else {
      turn = "b";
    }
  }
  parts.push("*");
  return `${headers.join("\n")}\n\n${parts.join(" ")}`;
}

/**
 * Converts a normalized (White-perspective) engine score into a compact string.
 * @param {{ cp?: number|null, mate?: number|null } | null | undefined} score
 */
export function formatEval(score) {
  if (!score) return "—";
  if (score.mate !== null && score.mate !== undefined) {
    if (score.mate === 0) return "#";
    if (score.terminal) return score.mate > 0 ? "1-0" : "0-1";
    return `${score.mate > 0 ? "" : "-"}M${Math.abs(score.mate)}`;
  }
  if (score.cp === null || score.cp === undefined) return "—";
  const pawns = score.cp / 100;
  if (Math.abs(pawns) < 0.005) return "0.00";
  return `${pawns > 0 ? "+" : ""}${pawns.toFixed(2)}`;
}

/**
 * Converts a White-perspective score to White's expected winning chance (0..100).
 * Uses the standard logistic mapping popularized by Lichess.
 */
export function evalToWhiteWinPct(score) {
  if (!score) return 50;
  if (score.mate !== null && score.mate !== undefined) {
    return score.mate > 0 ? 100 : score.mate < 0 ? 0 : 50;
  }
  const cp = Math.max(-1000, Math.min(1000, score.cp || 0));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

/**
 * Converts a White-perspective score to a 0..100 bar fill percentage for White.
 */
export function evalToBarPct(score) {
  return Math.max(4, Math.min(96, evalToWhiteWinPct(score)));
}

/**
 * Converts a sequence of UCI moves (e.g. ["e2e4", "e7e5"]) into SAN strings
 * starting from `fen`.
 */
export function uciToSanLine(fen, uciMoves) {
  const chess = new Chess(fen);
  const sanMoves = [];
  for (const uci of uciMoves) {
    if (!uci || uci.length < 4) break;
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4].toLowerCase() : undefined;
    const mv = chess.move({ from, to, promotion });
    if (!mv) break;
    sanMoves.push(mv.san);
  }
  return sanMoves;
}

/**
 * Formats a SAN PV line with move numbers starting from `fen`.
 */
export function formatPvLine(fen, sanMoves, maxPlies = 8) {
  const parts = String(fen || "").split(" ");
  let moveNum = Math.max(1, parseInt(parts[5] || "1", 10) || 1);
  let turn = parts[1] === "b" ? "b" : "w";
  const out = [];
  const slice = sanMoves.slice(0, maxPlies);
  for (let i = 0; i < slice.length; i++) {
    if (turn === "w") {
      out.push(`${moveNum}. ${slice[i]}`);
      turn = "b";
    } else {
      out.push(i === 0 ? `${moveNum}... ${slice[i]}` : slice[i]);
      turn = "w";
      moveNum++;
    }
  }
  return out.join(" ");
}

/**
 * Classifies a played move by comparing the position evaluation before and after.
 * Both scores must be normalized to White's perspective.
 */
export function classifyMove(
  prevEval,
  nextEval,
  movedColor,
  playedUci,
  bestUci,
  ctx = {},
) {
  if (!prevEval || !nextEval) {
    return { kind: "good", cpLoss: 0, winDrop: 0, winGain: 0 };
  }

  const prevWin = evalToWhiteWinPct(prevEval);
  const nextWin = evalToWhiteWinPct(nextEval);
  const sign = movedColor === "w" ? 1 : -1;
  const winDrop = Math.max(0, sign * (prevWin - nextWin));
  const winGain = Math.max(0, sign * (nextWin - prevWin));
  const moverWinAfter = movedColor === "w" ? nextWin : 100 - nextWin;
  const moverWinBefore = movedColor === "w" ? prevWin : 100 - prevWin;
  const isTopMove = Boolean(playedUci && bestUci && playedUci === bestUci);

  const toClampedCp = (s) => {
    if (s.mate !== null && s.mate !== undefined) {
      return s.mate > 0 ? 1000 : s.mate < 0 ? -1000 : 0;
    }
    return Math.max(-1000, Math.min(1000, s.cp || 0));
  };
  const cpLoss = isTopMove
    ? 0
    : Math.max(0, sign * (toClampedCp(prevEval) - toClampedCp(nextEval)));

  // Detect blunder into forced mate
  const prevMateForMover =
    prevEval.mate !== null &&
    prevEval.mate !== undefined &&
    Math.sign(prevEval.mate) === sign;
  const nextMateForMover =
    nextEval.mate !== null &&
    nextEval.mate !== undefined &&
    Math.sign(nextEval.mate) === sign;
  const nextMateAgainstMover =
    nextEval.mate !== null &&
    nextEval.mate !== undefined &&
    Math.sign(nextEval.mate) === -sign;

  // Negative labels take priority when a move clearly lost advantage
  if (!isTopMove) {
    if (nextMateAgainstMover && !prevMateForMover && winDrop >= 15) {
      return { kind: "blunder", cpLoss: Math.round(cpLoss), winDrop, winGain };
    }
    if (winDrop >= 22) {
      return { kind: "blunder", cpLoss: Math.round(cpLoss), winDrop, winGain };
    }
    if (winDrop >= 12) {
      return { kind: "mistake", cpLoss: Math.round(cpLoss), winDrop, winGain };
    }
    if (winDrop >= 5) {
      return { kind: "inaccuracy", cpLoss: Math.round(cpLoss), winDrop, winGain };
    }
  }

  // Positive Chess.com-style highlights for top / near-top moves
  const isNearBest = isTopMove || winDrop < 2;
  const ply = ctx.ply ?? 99;
  const secondBestGapWin = ctx.secondBestGapWin ?? 0;

  if (isNearBest && ply > 6) {
    const isSac =
      ctx.fenBefore &&
      ctx.fenAfter &&
      detectsPieceSacrifice(ctx.fenBefore, ctx.fenAfter, movedColor, ctx.movedPiece);

    // Brilliant (!!): sound piece sacrifice keeping a competitive or winning position
    if (isSac && moverWinAfter >= 45) {
      return { kind: "brilliant", cpLoss: Math.round(cpLoss), winDrop, winGain };
    }

    // Incredible (✦): extraordinary forcing shot (found forced mate from non-mate,
    // dramatic comeback >= 18% win swing, or huge gap over 2nd best >= 20% win)
    if (
      (nextMateForMover && !prevMateForMover) ||
      (winGain >= 18 && moverWinAfter >= 50) ||
      (secondBestGapWin >= 20 && moverWinAfter >= 45)
    ) {
      return { kind: "incredible", cpLoss: Math.round(cpLoss), winDrop, winGain };
    }

    // Great (!): sole strong move or sharp turning-point move
    if (
      (secondBestGapWin >= 10 && moverWinAfter >= 45) ||
      (moverWinBefore < 40 && moverWinAfter >= 52) ||
      (winGain >= 9 && moverWinAfter >= 55)
    ) {
      return { kind: "great", cpLoss: Math.round(cpLoss), winDrop, winGain };
    }
  }

  return {
    kind: isTopMove ? "best" : "good",
    cpLoss: Math.round(cpLoss),
    winDrop,
    winGain,
  };
}

/**
 * Estimates per-side accuracy (0..100) from average win% loss per move.
 */
export function computeAccuracy(winDrops) {
  if (!winDrops.length) return null;
  const avg = winDrops.reduce((a, b) => a + b, 0) / winDrops.length;
  // Lichess-inspired accuracy curve mapped cleanly to 0..100
  const raw = 103.1668 * Math.exp(-0.04354 * avg) - 3.1669;
  return Math.round(Math.max(0, Math.min(100, raw)) * 10) / 10;
}

/**
 * Evaluates a terminal position without invoking Stockfish.
 */
export function getTerminalEval(fen) {
  const chess = new Chess(fen);
  if (chess.in_checkmate()) {
    // Side to move is checkmated, so the other side wins
    const whiteWins = chess.turn() === "b";
    return {
      fen,
      depth: 0,
      terminal: true,
      lines: [
        {
          rank: 1,
          cp: null,
          mate: whiteWins ? 0 : -0,
          whiteWins,
          scoreLabel: whiteWins ? "1-0" : "0-1",
          pvUci: [],
          pvSan: [],
          bestMoveUci: null,
          bestMoveSan: null,
        },
      ],
      score: { cp: null, mate: whiteWins ? 100 : -100, terminal: true },
      isCheckmate: true,
      isDraw: false,
    };
  }
  if (chess.in_draw() || chess.in_stalemate()) {
    return {
      fen,
      depth: 0,
      terminal: true,
      lines: [
        {
          rank: 1,
          cp: 0,
          mate: null,
          scoreLabel: "0.00",
          pvUci: [],
          pvSan: [],
          bestMoveUci: null,
          bestMoveSan: null,
        },
      ],
      score: { cp: 0, mate: null },
      isCheckmate: false,
      isDraw: true,
    };
  }
  return null;
}

function parseInfoLine(line, fen) {
  const turn = String(fen || "").split(" ")[1] === "b" ? -1 : 1;
  const depthMatch = line.match(/\bdepth (\d+)/);
  const multipvMatch = line.match(/\bmultipv (\d+)/);
  const scoreMatch = line.match(/\bscore (cp|mate) (-?\d+)/);
  const pvMatch = line.match(/\bpv (.+)$/);
  if (!depthMatch || !scoreMatch) return null;

  const depth = parseInt(depthMatch[1], 10);
  const rank = multipvMatch ? parseInt(multipvMatch[1], 10) : 1;
  const scoreType = scoreMatch[1];
  const rawVal = parseInt(scoreMatch[2], 10);
  // Normalize from side-to-move perspective to White's perspective
  const normalized = rawVal * turn;

  const cp = scoreType === "cp" ? normalized : null;
  const mate = scoreType === "mate" ? normalized : null;
  const pvUci = pvMatch ? pvMatch[1].trim().split(/\s+/).filter(Boolean) : [];
  const pvSan = pvUci.length ? uciToSanLine(fen, pvUci) : [];

  return {
    rank,
    depth,
    cp,
    mate,
    scoreLabel: formatEval({ cp, mate }),
    pvUci,
    pvSan,
    bestMoveUci: pvUci[0] || null,
    bestMoveSan: pvSan[0] || null,
  };
}

/**
 * Single-instance UCI Stockfish Web Worker controller.
 */
export class StockfishEngine {
  constructor(workerUrl = STOCKFISH_WORKER_URL) {
    this.workerUrl = workerUrl;
    this.worker = null;
    this.initPromise = null;
    this.readyResolvers = [];
    this.activeSearch = null;
    this.searchSeq = 0;
    this.disposed = false;
  }

  init() {
    if (this.disposed) {
      return Promise.reject(new Error("Engine has been disposed."));
    }
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise((resolve, reject) => {
      try {
        const worker = new Worker(this.workerUrl);
        this.worker = worker;

        let uciOk = false;
        const failTimer = setTimeout(() => {
          if (!uciOk) {
            reject(new Error("Stockfish took too long to start."));
          }
        }, 30000);

        worker.onerror = (err) => {
          clearTimeout(failTimer);
          const message =
            err?.message ||
            "Could not load Stockfish engine. Check your connection and try again.";
          if (!uciOk) {
            this.initPromise = null;
            reject(new Error(message));
          }
          if (this.activeSearch) {
            const s = this.activeSearch;
            this.activeSearch = null;
            s.reject(new Error(message));
          }
        };

        worker.onmessage = (event) => {
          const raw = typeof event.data === "string" ? event.data : "";
          const lines = raw.split(/\r?\n/);
          for (const line of lines) {
            if (!line) continue;
            if (line === "uciok") {
              uciOk = true;
              worker.postMessage("isready");
            } else if (line === "readyok") {
              clearTimeout(failTimer);
              resolve();
              while (this.readyResolvers.length) {
                const fn = this.readyResolvers.shift();
                fn();
              }
            } else if (this.activeSearch) {
              this._handleSearchLine(line);
            }
          }
        };

        worker.postMessage("uci");
      } catch (err) {
        this.initPromise = null;
        reject(err);
      }
    });

    return this.initPromise;
  }

  _handleSearchLine(line) {
    const s = this.activeSearch;
    if (!s || s.stopped) return;

    if (line.startsWith("info ") && line.includes(" score ")) {
      // Ignore lowerbound/upperbound interim lines when possible
      if (line.includes(" lowerbound") || line.includes(" upperbound")) return;
      const parsed = parseInfoLine(line, s.fen);
      if (!parsed) return;
      if (parsed.depth >= s.currentDepth) {
        if (parsed.depth > s.currentDepth) {
          s.currentDepth = parsed.depth;
        }
        s.linesByRank.set(parsed.rank, parsed);
        if (s.onUpdate) {
          s.onUpdate(this._buildResult(s));
        }
      }
    } else if (line.startsWith("bestmove")) {
      const m = line.match(/^bestmove\s+(\S+)/);
      const bestMove = m && m[1] !== "(none)" ? m[1] : null;
      const result = { ...this._buildResult(s), bestMove };
      this.activeSearch = null;
      s.resolve(result);
    }
  }

  _buildResult(s) {
    const lines = [...s.linesByRank.values()].sort((a, b) => a.rank - b.rank);
    const top = lines[0];
    return {
      fen: s.fen,
      depth: s.currentDepth,
      lines,
      score: top ? { cp: top.cp, mate: top.mate } : { cp: 0, mate: null },
      terminal: false,
      isCheckmate: false,
      isDraw: false,
    };
  }

  // Stop any currently running search without invalidating a caller's token
  _stopActive() {
    if (!this.activeSearch) return;
    const s = this.activeSearch;
    s.stopped = true;
    this.activeSearch = null;
    if (this.worker) {
      this.worker.postMessage("stop");
    }
    s.resolve({ ...this._buildResult(s), cancelled: true });
  }

  // Ensure the next queued search invalidates any in-flight `analyze()` awaiting init/ready
  stop() {
    this.searchSeq++;
    this._stopActive();
  }

  async _waitReady() {
    if (!this.worker) return;
    return new Promise((resolve) => {
      this.readyResolvers.push(resolve);
      this.worker.postMessage("isready");
    });
  }

  /**
   * Analyzes `fen` up to `depth` (or `movetime` ms) with `multiPv` candidate lines.
   */
  async analyze(fen, { depth = 12, movetime = null, multiPv = 1, onUpdate } = {}) {
    const term = getTerminalEval(fen);
    if (term) return term;

    const token = ++this.searchSeq;
    await this.init();
    if (this.disposed || token !== this.searchSeq) {
      return { fen, depth: 0, lines: [], score: null, cancelled: true };
    }
    this._stopActive();
    await this._waitReady();

    if (this.disposed || token !== this.searchSeq) {
      return { fen, depth: 0, lines: [], score: null, cancelled: true };
    }

    const clampedMultiPv = Math.max(1, Math.min(5, multiPv));

    return new Promise((resolve, reject) => {
      this.activeSearch = {
        token,
        fen,
        multiPv: clampedMultiPv,
        currentDepth: 0,
        linesByRank: new Map(),
        onUpdate,
        stopped: false,
        resolve,
        reject,
      };
      this.worker.postMessage("setoption name UCI_LimitStrength value false");
      this.worker.postMessage("setoption name Skill Level value 20");
      this.worker.postMessage(`setoption name MultiPV value ${clampedMultiPv}`);
      this.worker.postMessage(`position fen ${fen}`);
      if (movetime) {
        this.worker.postMessage(`go movetime ${Math.round(movetime)}`);
      } else {
        this.worker.postMessage(`go depth ${Math.round(depth)}`);
      }
    });
  }

  /**
   * Computes a bot move for `fen` using strength settings from `bots.js`.
   * Returns `{ uci, cancelled }` (or `null` for terminal positions).
   */
  async pickBotMove(fen, botConfig = {}) {
    const term = getTerminalEval(fen);
    if (term) return null;

    const {
      limitStrength = false,
      uciElo = 1500,
      skillLevel = 20,
      depth = null,
      movetime = 400,
      multiPv = 1,
      inaccuracyChance = 0,
      blunderChance = 0,
      randomMoveChance = 0,
    } = botConfig;

    // For beginner bots (1000–1200), occasionally pick a genuinely human-like random legal move
    if (randomMoveChance > 0 && Math.random() < randomMoveChance) {
      const chess = new Chess(fen);
      const legal = chess.moves({ verbose: true });
      if (legal.length > 0) {
        const pick = legal[Math.floor(Math.random() * legal.length)];
        const uci = `${pick.from}${pick.to}${pick.promotion || ""}`;
        return { uci, cancelled: false };
      }
    }

    const token = ++this.searchSeq;
    await this.init();
    if (this.disposed || token !== this.searchSeq) {
      return { uci: null, cancelled: true };
    }
    this._stopActive();
    await this._waitReady();
    if (this.disposed || token !== this.searchSeq) {
      return { uci: null, cancelled: true };
    }

    // IMPORTANT: when using Stockfish's native calibrated UCI_LimitStrength / UCI_Elo,
    // keep MultiPV = 1 and always return `result.bestMove` so Stockfish's internal
    // Elo weakening model is NOT bypassed by reading `info multipv 1`.
    const useCustomSampling =
      !limitStrength &&
      (inaccuracyChance > 0 || blunderChance > 0) &&
      multiPv > 1;
    const effectiveMultiPv = useCustomSampling
      ? Math.max(1, Math.min(5, multiPv))
      : 1;

    const result = await new Promise((resolve, reject) => {
      this.activeSearch = {
        token,
        fen,
        multiPv: effectiveMultiPv,
        currentDepth: 0,
        linesByRank: new Map(),
        onUpdate: null,
        stopped: false,
        resolve,
        reject,
      };

      if (limitStrength) {
        this.worker.postMessage("setoption name UCI_LimitStrength value true");
        this.worker.postMessage(`setoption name UCI_Elo value ${Math.round(uciElo)}`);
      } else {
        this.worker.postMessage("setoption name UCI_LimitStrength value false");
        this.worker.postMessage(`setoption name Skill Level value ${Math.round(skillLevel)}`);
      }
      this.worker.postMessage(`setoption name MultiPV value ${effectiveMultiPv}`);
      this.worker.postMessage(`position fen ${fen}`);

      if (depth) {
        this.worker.postMessage(`go depth ${Math.round(depth)} movetime ${Math.round(movetime)}`);
      } else {
        this.worker.postMessage(`go movetime ${Math.round(movetime)}`);
      }
    });

    if (result?.cancelled || token !== this.searchSeq) {
      return { uci: null, cancelled: true };
    }

    const lines = (result?.lines || []).filter((l) => l.bestMoveUci);

    if (useCustomSampling && lines.length > 1) {
      const roll = Math.random();
      if (roll < blunderChance) {
        // Pick among the weaker candidate lines (ranks 3..N, or last available)
        const weak = lines.slice(Math.min(2, lines.length - 1));
        const pick = weak[Math.floor(Math.random() * weak.length)];
        return { uci: pick.bestMoveUci, cancelled: false };
      }
      if (roll < blunderChance + inaccuracyChance) {
        // Pick a slightly suboptimal line (rank 2 or 3)
        const mid = lines.slice(1, Math.min(3, lines.length));
        const pick = mid[Math.floor(Math.random() * mid.length)];
        return { uci: pick.bestMoveUci, cancelled: false };
      }
    }

    // Always prefer Stockfish's own `bestmove` (respects UCI_Elo / Skill Level!)
    return {
      uci: result?.bestMove || lines[0]?.bestMoveUci || null,
      cancelled: false,
    };
  }

  dispose() {
    this.disposed = true;
    if (this.activeSearch) {
      const s = this.activeSearch;
      this.activeSearch = null;
      s.resolve({ ...this._buildResult(s), cancelled: true });
    }
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.initPromise = null;
    this.readyResolvers = [];
  }
}
