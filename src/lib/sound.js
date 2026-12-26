let audioCtx = null;

function getCtx() {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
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

function playTone(freq, duration, { type = "triangle", gain = 0.08, delay = 0, freqEnd } = {}) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (typeof freqEnd === "number") {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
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
 * Plays a lightweight offline synthesized chess sound effect.
 */
export function playChessSound(kind) {
  switch (kind) {
    case "move":
      playTone(210, 0.075, { type: "triangle", gain: 0.09, freqEnd: 110 });
      break;
    case "capture":
      playTone(300, 0.055, { type: "sawtooth", gain: 0.06, freqEnd: 95 });
      playTone(150, 0.09, { type: "triangle", gain: 0.08, delay: 0.02, freqEnd: 75 });
      break;
    case "castle":
      playTone(220, 0.065, { type: "triangle", gain: 0.08, freqEnd: 120 });
      playTone(260, 0.075, { type: "triangle", gain: 0.08, delay: 0.09, freqEnd: 140 });
      break;
    case "check":
      playTone(540, 0.09, { type: "sine", gain: 0.075, freqEnd: 480 });
      playTone(720, 0.12, { type: "sine", gain: 0.06, delay: 0.06, freqEnd: 620 });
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
    default:
      break;
  }
}

export function getMoveSoundKind(move, chess) {
  if (chess?.in_checkmate()) return "mate";
  if (chess?.in_check()) return "check";
  if (move?.flags?.includes("k") || move?.flags?.includes("q")) return "castle";
  if (move?.captured) return "capture";
  return "move";
}
