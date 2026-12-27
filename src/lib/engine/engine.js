import Chess from "../chess/chess.js";
import { formatEval, getTerminalEval, uciToSanLine } from "./evaluation.js";

// Single-threaded lite Stockfish 19 WASM worker in public/stockfish/
// (excluded from the service-worker precache so it downloads lazily on first use).
export const STOCKFISH_WORKER_URL = "/stockfish/stockfish-19-lite-single.js";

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
          if (!uciOk) reject(new Error("Stockfish took too long to start."));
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
          for (const line of raw.split(/\r?\n/)) {
            if (!line) continue;
            if (line === "uciok") {
              uciOk = true;
              worker.postMessage("isready");
            } else if (line === "readyok") {
              clearTimeout(failTimer);
              resolve();
              while (this.readyResolvers.length) {
                this.readyResolvers.shift()();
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
      if (line.includes(" lowerbound") || line.includes(" upperbound")) return;
      const parsed = parseInfoLine(line, s.fen);
      if (!parsed) return;
      if (parsed.depth >= s.currentDepth) {
        if (parsed.depth > s.currentDepth) s.currentDepth = parsed.depth;
        s.linesByRank.set(parsed.rank, parsed);
        if (s.onUpdate) s.onUpdate(this._buildResult(s));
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

  _stopActive() {
    if (!this.activeSearch) return;
    const s = this.activeSearch;
    s.stopped = true;
    this.activeSearch = null;
    if (this.worker) this.worker.postMessage("stop");
    s.resolve({ ...this._buildResult(s), cancelled: true });
  }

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

  async _runSearch(fen, { multiPv, onUpdate, configure }) {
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
      configure(this.worker, clampedMultiPv);
    });
  }

  async analyze(fen, { depth = 12, movetime = null, multiPv = 1, onUpdate } = {}) {
    const term = getTerminalEval(fen);
    if (term) return term;

    return this._runSearch(fen, {
      multiPv,
      onUpdate,
      configure: (worker, mpv) => {
        worker.postMessage("setoption name UCI_LimitStrength value false");
        worker.postMessage("setoption name Skill Level value 20");
        worker.postMessage(`setoption name MultiPV value ${mpv}`);
        worker.postMessage(`position fen ${fen}`);
        worker.postMessage(
          movetime
            ? `go movetime ${Math.round(movetime)}`
            : `go depth ${Math.round(depth)}`,
        );
      },
    });
  }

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

    if (randomMoveChance > 0 && Math.random() < randomMoveChance) {
      const legal = new Chess(fen).moves({ verbose: true });
      if (legal.length > 0) {
        const pick = legal[Math.floor(Math.random() * legal.length)];
        return {
          uci: `${pick.from}${pick.to}${pick.promotion || ""}`,
          cancelled: false,
        };
      }
    }

    const useCustomSampling =
      !limitStrength &&
      (inaccuracyChance > 0 || blunderChance > 0) &&
      multiPv > 1;
    const effectiveMultiPv = useCustomSampling ? multiPv : 1;

    const result = await this._runSearch(fen, {
      multiPv: effectiveMultiPv,
      onUpdate: null,
      configure: (worker, mpv) => {
        if (limitStrength) {
          worker.postMessage("setoption name UCI_LimitStrength value true");
          worker.postMessage(`setoption name UCI_Elo value ${Math.round(uciElo)}`);
        } else {
          worker.postMessage("setoption name UCI_LimitStrength value false");
          worker.postMessage(
            `setoption name Skill Level value ${Math.round(skillLevel)}`,
          );
        }
        worker.postMessage(`setoption name MultiPV value ${mpv}`);
        worker.postMessage(`position fen ${fen}`);
        worker.postMessage(
          depth
            ? `go depth ${Math.round(depth)} movetime ${Math.round(movetime)}`
            : `go movetime ${Math.round(movetime)}`,
        );
      },
    });

    if (result?.cancelled) return { uci: null, cancelled: true };

    const lines = (result?.lines || []).filter((l) => l.bestMoveUci);
    if (useCustomSampling && lines.length > 1) {
      const roll = Math.random();
      if (roll < blunderChance) {
        const weak = lines.slice(Math.min(2, lines.length - 1));
        return {
          uci: weak[Math.floor(Math.random() * weak.length)].bestMoveUci,
          cancelled: false,
        };
      }
      if (roll < blunderChance + inaccuracyChance) {
        const mid = lines.slice(1, Math.min(3, lines.length));
        return {
          uci: mid[Math.floor(Math.random() * mid.length)].bestMoveUci,
          cancelled: false,
        };
      }
    }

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
