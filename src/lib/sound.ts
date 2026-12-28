import type { ChessInstance, VerboseMove } from "./chess/chess.js";
import type { SoundPack } from "../types";

export type ChessSoundKind =
  | "move"
  | "capture"
  | "castle"
  | "check"
  | "mate"
  | "wrong"
  | "complete";

interface ToneOptions {
  type?: OscillatorType;
  gain?: number;
  delay?: number;
  freqEnd?: number;
}

type WebkitAudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

let audioCtx: AudioContext | null = null;
let currentPack: SoundPack = "classic";

export function setSoundPack(pack: string): void {
  currentPack = pack === "wood" || pack === "retro" ? pack : "classic";
}

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext || (window as WebkitAudioWindow).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  { type = "triangle", gain = 0.08, delay = 0, freqEnd }: ToneOptions = {},
): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (typeof freqEnd === "number") {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, freqEnd),
      now + duration,
    );
  }

  vol.gain.setValueAtTime(0.0001, now);
  vol.gain.linearRampToValueAtTime(gain, now + 0.008);
  vol.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(vol);
  vol.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.01);
}

/**
 * Plays a lightweight offline synthesized chess sound effect in the active pack.
 */
export function playChessSound(
  kind: ChessSoundKind,
  pack: SoundPack = currentPack,
): void {
  if (pack === "wood") {
    switch (kind) {
      case "move":
        playTone(170, 0.055, { type: "sine", gain: 0.12, freqEnd: 85 });
        return;
      case "capture":
        playTone(230, 0.045, { type: "triangle", gain: 0.12, freqEnd: 70 });
        playTone(115, 0.065, {
          type: "sine",
          gain: 0.1,
          delay: 0.018,
          freqEnd: 55,
        });
        return;
      case "castle":
        playTone(175, 0.05, { type: "sine", gain: 0.1, freqEnd: 90 });
        playTone(205, 0.06, {
          type: "sine",
          gain: 0.1,
          delay: 0.085,
          freqEnd: 95,
        });
        return;
      default:
        break;
    }
  } else if (pack === "retro") {
    switch (kind) {
      case "move":
        playTone(340, 0.045, { type: "square", gain: 0.04, freqEnd: 220 });
        return;
      case "capture":
        playTone(460, 0.05, { type: "square", gain: 0.045, freqEnd: 140 });
        return;
      case "castle":
        playTone(300, 0.04, { type: "square", gain: 0.04 });
        playTone(420, 0.06, { type: "square", gain: 0.04, delay: 0.06 });
        return;
      case "check":
        playTone(620, 0.06, { type: "square", gain: 0.045 });
        playTone(880, 0.08, { type: "square", gain: 0.04, delay: 0.06 });
        return;
      case "wrong":
        playTone(180, 0.14, { type: "square", gain: 0.045, freqEnd: 90 });
        return;
      default:
        break;
    }
  }

  switch (kind) {
    case "move":
      playTone(210, 0.075, { type: "triangle", gain: 0.09, freqEnd: 110 });
      break;
    case "capture":
      playTone(300, 0.055, { type: "sawtooth", gain: 0.06, freqEnd: 95 });
      playTone(150, 0.09, {
        type: "triangle",
        gain: 0.08,
        delay: 0.02,
        freqEnd: 75,
      });
      break;
    case "castle":
      playTone(220, 0.065, { type: "triangle", gain: 0.08, freqEnd: 120 });
      playTone(260, 0.075, {
        type: "triangle",
        gain: 0.08,
        delay: 0.09,
        freqEnd: 140,
      });
      break;
    case "check":
      playTone(540, 0.09, { type: "sine", gain: 0.075, freqEnd: 480 });
      playTone(720, 0.12, {
        type: "sine",
        gain: 0.06,
        delay: 0.06,
        freqEnd: 620,
      });
      break;
    case "mate":
      playTone(440, 0.14, { type: "triangle", gain: 0.08 });
      playTone(554.37, 0.14, { type: "triangle", gain: 0.08, delay: 0.1 });
      playTone(659.25, 0.28, { type: "triangle", gain: 0.09, delay: 0.2 });
      break;
    case "wrong":
      playTone(165, 0.14, { type: "sawtooth", gain: 0.055, freqEnd: 120 });
      break;
    case "complete":
      playTone(523.25, 0.1, { type: "sine", gain: 0.07 });
      playTone(659.25, 0.12, { type: "sine", gain: 0.07, delay: 0.08 });
      playTone(783.99, 0.22, { type: "sine", gain: 0.08, delay: 0.16 });
      break;
  }
}

export function getMoveSoundKind(
  move: VerboseMove | null | undefined,
  chess: ChessInstance | null | undefined,
): ChessSoundKind {
  if (chess?.in_checkmate()) return "mate";
  if (chess?.in_check()) return "check";
  if (move?.flags?.includes("k") || move?.flags?.includes("q")) return "castle";
  if (move?.captured) return "capture";
  return "move";
}
