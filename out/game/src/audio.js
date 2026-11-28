// Procedural WebAudio synthesizer: zero external files, crisp feedback for every event,
// combo-scaled pickup chimes, whooshes, gobble hits, level-up jingle, and a persisted mute toggle.
import { MUTE_KEY } from './config.js';

function readMuted() {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveMuted(muted) {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Storage unavailable in private windows; keep mute state for this visit only.
  }
}

export function createAudio() {
  let ctx = null;
  let noiseBuf = null;
  let muted = readMuted();

  function ensure() {
    if (muted) return null;
    try {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (!noiseBuf) {
        const len = Math.floor(ctx.sampleRate * 0.35);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      }
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freq, endFreq, dur, type, vol, delay = 0) {
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, freqStart, freqEnd, q, vol, delay = 0) {
    const ac = ensure();
    if (!ac || !noiseBuf) return;
    const t0 = ac.currentTime + delay;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd !== freqStart) filter.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), t0 + dur);
    filter.Q.value = q;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  return {
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      saveMuted(muted);
      if (!muted) tone(660, 880, 0.08, 'sine', 0.06);
      return muted;
    },
    unlock() {
      ensure();
    },
    flap(pitchScale = 1) {
      noise(0.065, 520 * pitchScale, 280 * pitchScale, 1.8, 0.04);
    },
    corn(combo = 1) {
      const idx = Math.min(PENTATONIC.length - 1, Math.max(0, combo - 1));
      const base = PENTATONIC[idx];
      tone(base, base * 1.12, 0.11, 'sine', 0.075);
      tone(base * 1.5, base * 1.5, 0.08, 'triangle', 0.035, 0.03);
    },
    gold() {
      tone(784, 784, 0.09, 'sine', 0.07, 0);
      tone(987.77, 987.77, 0.09, 'sine', 0.07, 0.055);
      tone(1174.66, 1318.51, 0.16, 'triangle', 0.08, 0.11);
    },
    shield() {
      tone(440, 660, 0.14, 'triangle', 0.065, 0);
      tone(660, 990, 0.18, 'sine', 0.06, 0.07);
    },
    slowmo() {
      tone(980, 420, 0.22, 'sine', 0.07, 0);
      tone(740, 320, 0.25, 'triangle', 0.05, 0.06);
    },
    heart() {
      tone(523.25, 659.25, 0.11, 'sine', 0.07, 0);
      tone(659.25, 783.99, 0.16, 'sine', 0.07, 0.08);
    },
    nearMiss() {
      noise(0.11, 1400, 420, 2.2, 0.055);
      tone(680, 920, 0.07, 'sine', 0.04, 0.03);
    },
    hide() {
      noise(0.22, 900, 300, 1.1, 0.05);
      tone(300, 190, 0.16, 'sine', 0.05, 0.02);
    },
    feint() {
      tone(880, 880, 0.07, 'square', 0.045, 0);
      tone(1318.5, 1318.5, 0.09, 'square', 0.045, 0.08);
    },
    blocked() {
      noise(0.14, 1800, 600, 1.2, 0.07);
      tone(520, 260, 0.18, 'triangle', 0.08);
    },
    hit() {
      tone(175, 68, 0.22, 'sawtooth', 0.09);
      tone(340, 210, 0.14, 'square', 0.04, 0.02);
      noise(0.14, 480, 160, 1.0, 0.07);
    },
    levelUp() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < notes.length; i += 1) {
        tone(notes[i], notes[i], 0.12, 'triangle', 0.065, i * 0.07);
      }
    },
    milestone() {
      tone(659.25, 659.25, 0.09, 'sine', 0.06, 0);
      tone(880, 1174.66, 0.18, 'triangle', 0.07, 0.07);
    },
    over() {
      tone(293.66, 246.94, 0.16, 'sawtooth', 0.075, 0);
      tone(246.94, 196.0, 0.18, 'sawtooth', 0.075, 0.14);
      tone(196.0, 110.0, 0.34, 'sawtooth', 0.085, 0.28);
    },
  };
}
