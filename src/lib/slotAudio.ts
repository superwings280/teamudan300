import { Howl, Howler } from "howler";
import type { SlotWinTier } from "../types/slot";

type SoundKey =
  | "spinLaunch"
  | "reelLock0"
  | "reelLock1"
  | "reelLock2"
  | "reelLock3"
  | "reelLock4"
  | "anticipation"
  | "luckyDrop"
  | "normalWin"
  | "bigWin"
  | "megaWin"
  | "jackpotWin"
  | "coinCascade"
  | "coinReward";

type SynthWave =
  | "sine"
  | "triangle"
  | "bell"
  | "coin"
  | "brass"
  | "bubble"
  | "drop"
  | "splash"
  | "sonar";

interface SynthNote {
  freq: number;
  endFreq?: number;
  startSec: number;
  durationSec: number;
  gain: number;
  wave?: SynthWave;
}

const SAMPLE_RATE = 22050;

/**
 * Deterministic fast PRNG so underwater splash noise renders consistently
 * with zero runtime overhead and clean spectral texture.
 */
function createNoiseGen(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return (state / 0xffffffff) * 2 - 1;
  };
}

/**
 * Renders layered aquatic & celebratory notes into a 16-bit mono PCM WAV Data URL
 * so Howler.js can play rich, zero-latency underwater fishing SFX completely offline.
 */
function renderNotesToWavDataUri(notes: SynthNote[], totalDurationSec: number): string {
  const numSamples = Math.max(1, Math.ceil(totalDurationSec * SAMPLE_RATE));
  const mix = new Float32Array(numSamples);

  for (let nIdx = 0; nIdx < notes.length; nIdx++) {
    const note = notes[nIdx];
    const startIdx = Math.max(0, Math.floor(note.startSec * SAMPLE_RATE));
    const noteSamples = Math.max(1, Math.floor(note.durationSec * SAMPLE_RATE));
    const endIdx = Math.min(numSamples, startIdx + noteSamples);
    const wave: SynthWave = note.wave || "bell";
    const attackSec =
      wave === "splash" ? 0.025 : wave === "bubble" || wave === "drop" ? 0.004 : 0.011;
    const attackSamples = Math.max(1, Math.floor(attackSec * SAMPLE_RATE));

    const rand = createNoiseGen(1337 + nIdx * 7919);
    let lp1 = 0;
    let lp2 = 0;
    let phase = 0;

    for (let i = startIdx; i < endIdx; i++) {
      const localIdx = i - startIdx;
      const t = localIdx / SAMPLE_RATE;
      const progress = localIdx / noteSamples;

      let env = 0;
      if (localIdx < attackSamples) {
        env = localIdx / attackSamples;
      } else if (wave === "coin") {
        env = Math.pow(1 - progress, 3.1);
      } else if (wave === "bubble") {
        env = Math.sin(Math.min(1, progress) * Math.PI) * Math.pow(1 - progress, 0.7);
      } else if (wave === "drop") {
        env = Math.pow(1 - progress, 2.35);
      } else if (wave === "splash") {
        env = Math.pow(1 - progress, 1.55);
      } else if (wave === "sonar") {
        env = Math.pow(1 - progress, 2.0);
      } else {
        env = Math.pow(1 - progress, 1.65);
      }

      let sample = 0;

      if (wave === "bubble") {
        // Authentic rising underwater bubble pop (rapid upward frequency chirp)
        const targetFreq = note.endFreq ?? note.freq * 2.35;
        const instFreq = note.freq + (targetFreq - note.freq) * Math.pow(progress, 1.35);
        phase += (2 * Math.PI * instFreq) / SAMPLE_RATE;
        sample = Math.sin(phase) * 0.82 + Math.sin(phase * 2) * 0.18 * (1 - progress);
      } else if (wave === "drop") {
        // Tactile aquatic water-drop plop + bright marimba resonance for reel stops
        const targetFreq = note.endFreq ?? note.freq * 1.48;
        const chirpProgress = Math.min(1, progress * 2.4);
        const instFreq = note.freq + (targetFreq - note.freq) * chirpProgress;
        phase += (2 * Math.PI * instFreq) / SAMPLE_RATE;
        sample =
          Math.sin(phase) * 0.68 +
          Math.sin(phase * 2) * 0.22 * Math.exp(-t * 14) +
          Math.sin(phase * 3) * 0.1 * Math.exp(-t * 22);
      } else if (wave === "splash") {
        // Band-shaped ocean water splash / wave swoosh using dual-pole lowpass noise + subtle shimmer
        const white = rand();
        const cutoff = Math.min(
          0.42,
          Math.max(0.03, (note.freq / (SAMPLE_RATE * 0.5)) * (1.2 - progress * 0.75))
        );
        lp1 += cutoff * (white - lp1);
        lp2 += cutoff * 0.85 * (lp1 - lp2);
        // Subtle foam sparkle modulation
        const foam = (lp1 - lp2) * 2.4;
        sample = (lp2 * 0.62 + foam * 0.55) * 1.35;
      } else if (wave === "sonar") {
        // Deep luminous reef sonar ping with harmonic shimmer
        const p = 2 * Math.PI * note.freq * t;
        sample =
          Math.sin(p) * 0.72 +
          Math.sin(p * 2.0) * 0.18 * Math.exp(-t * 7) +
          Math.sin(p * 3.01) * 0.1 * Math.exp(-t * 11);
      } else if (wave === "sine") {
        const instFreq = note.endFreq
          ? note.freq + (note.endFreq - note.freq) * progress
          : note.freq;
        phase += (2 * Math.PI * instFreq) / SAMPLE_RATE;
        sample = Math.sin(phase);
      } else if (wave === "triangle") {
        const p = 2 * Math.PI * note.freq * t;
        sample = (2 / Math.PI) * Math.asin(Math.sin(p));
      } else if (wave === "bell") {
        const p = 2 * Math.PI * note.freq * t;
        sample =
          Math.sin(p) * 0.6 +
          Math.sin(p * 2) * 0.26 * Math.exp(-t * 5.2) +
          Math.sin(p * 3) * 0.14 * Math.exp(-t * 8.8);
      } else if (wave === "brass") {
        // Warm celebratory horn harmonic blend with gentle shimmer
        const p = 2 * Math.PI * note.freq * t;
        sample =
          Math.sin(p) * 0.52 +
          Math.sin(p * 2) * 0.28 +
          Math.sin(p * 3) * 0.13 +
          Math.sin(p * 4) * 0.07;
      } else if (wave === "coin") {
        // Crisp metallic gold coin ring (bright inharmonic shimmer)
        const p = 2 * Math.PI * note.freq * t;
        sample =
          Math.sin(p) * 0.54 +
          Math.sin(p * 2.41) * 0.31 * Math.exp(-t * 13) +
          Math.sin(p * 3.87) * 0.15 * Math.exp(-t * 19);
      }

      mix[i] += sample * env * note.gain;
    }
  }

  // Soft-clip limiter & 16-bit PCM WAV encoding
  const dataBytes = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const limited = Math.tanh(mix[i] * 1.18);
    const int16 = Math.max(-32768, Math.min(32767, Math.round(limited * 32767)));
    view.setInt16(offset, int16, true);
    offset += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function buildCelebratoryBank(): Record<SoundKey, Howl> {
  const makeHowl = (notes: SynthNote[], durationSec: number, volume: number): Howl =>
    new Howl({
      src: [renderNotesToWavDataUri(notes, durationSec)],
      format: ["wav"],
      volume,
      preload: true,
    });

  // Sparkling gold coin waterfall sequence
  const coinShowerNotes = (
    startSec: number,
    count: number,
    spacing: number,
    gain = 0.2
  ): SynthNote[] => {
    const pitches = [2093, 2349.32, 2637.02, 3135.96, 2793.83, 3520, 3951.07];
    return Array.from({ length: count }, (_, idx) => ({
      freq: pitches[idx % pitches.length],
      startSec: startSec + idx * spacing,
      durationSec: 0.19,
      gain,
      wave: "coin" as const,
    }));
  };

  // Rising underwater ocean bubble stream
  const bubbleStreamNotes = (
    startSec: number,
    count: number,
    spacing: number,
    baseFreq = 320
  ): SynthNote[] =>
    Array.from({ length: count }, (_, idx) => {
      const f = baseFreq + (idx % 4) * 95 + idx * 24;
      return {
        freq: f,
        endFreq: f * 2.2,
        startSec: startSec + idx * spacing,
        durationSec: 0.085,
        gain: 0.22,
        wave: "bubble" as const,
      };
    });

  return {
    // Aquatic fishing cast: water splash plunge + effervescent rising bubbles
    spinLaunch: makeHowl(
      [
        { freq: 1850, startSec: 0, durationSec: 0.22, gain: 0.24, wave: "splash" },
        { freq: 270, endFreq: 680, startSec: 0.02, durationSec: 0.095, gain: 0.28, wave: "bubble" },
        { freq: 380, endFreq: 920, startSec: 0.075, durationSec: 0.095, gain: 0.26, wave: "bubble" },
        { freq: 523.25, startSec: 0.11, durationSec: 0.14, gain: 0.2, wave: "bell" },
      ],
      0.27,
      0.48
    ),

    // Crisp ascending water-drop plops as each of the 5 reels locks in
    reelLock0: makeHowl(
      [
        { freq: 295, endFreq: 440, startSec: 0, durationSec: 0.11, gain: 0.36, wave: "drop" },
        { freq: 1100, startSec: 0, durationSec: 0.06, gain: 0.1, wave: "splash" },
      ],
      0.15,
      0.46
    ),
    reelLock1: makeHowl(
      [
        { freq: 340, endFreq: 510, startSec: 0, durationSec: 0.11, gain: 0.36, wave: "drop" },
        { freq: 1200, startSec: 0, durationSec: 0.06, gain: 0.1, wave: "splash" },
      ],
      0.15,
      0.46
    ),
    reelLock2: makeHowl(
      [
        { freq: 392, endFreq: 587.33, startSec: 0, durationSec: 0.12, gain: 0.38, wave: "drop" },
        { freq: 1320, startSec: 0, durationSec: 0.065, gain: 0.11, wave: "splash" },
      ],
      0.16,
      0.48
    ),
    reelLock3: makeHowl(
      [
        { freq: 440, endFreq: 659.25, startSec: 0, durationSec: 0.13, gain: 0.4, wave: "drop" },
        { freq: 1450, startSec: 0, durationSec: 0.07, gain: 0.12, wave: "splash" },
      ],
      0.17,
      0.5
    ),
    reelLock4: makeHowl(
      [
        { freq: 523.25, endFreq: 783.99, startSec: 0, durationSec: 0.15, gain: 0.42, wave: "drop" },
        { freq: 783.99, startSec: 0.03, durationSec: 0.13, gain: 0.22, wave: "bell" },
        { freq: 1600, startSec: 0, durationSec: 0.08, gain: 0.13, wave: "splash" },
      ],
      0.2,
      0.52
    ),

    // Deep underwater sonar ping + accelerating rising bubble stream for bonus anticipation
    anticipation: makeHowl(
      [
        { freq: 880, startSec: 0, durationSec: 0.34, gain: 0.3, wave: "sonar" },
        { freq: 1046.5, startSec: 0.32, durationSec: 0.38, gain: 0.32, wave: "sonar" },
        { freq: 1318.51, startSec: 0.62, durationSec: 0.32, gain: 0.34, wave: "sonar" },
        ...bubbleStreamNotes(0.06, 7, 0.11, 340),
        { freq: 1900, startSec: 0.1, durationSec: 0.72, gain: 0.12, wave: "splash" },
      ],
      0.96,
      0.56
    ),

    // Sunken treasure chest & daily 1L gift claim: aquatic splash + effervescent bubbles + golden coins
    luckyDrop: makeHowl(
      [
        { freq: 2100, startSec: 0, durationSec: 0.28, gain: 0.24, wave: "splash" },
        ...bubbleStreamNotes(0.03, 5, 0.065, 380),
        { freq: 659.25, startSec: 0.08, durationSec: 0.18, gain: 0.32, wave: "bell" },
        { freq: 783.99, startSec: 0.16, durationSec: 0.2, gain: 0.34, wave: "bell" },
        { freq: 1046.5, startSec: 0.24, durationSec: 0.28, gain: 0.38, wave: "bell" },
        { freq: 1318.51, startSec: 0.32, durationSec: 0.42, gain: 0.36, wave: "bell" },
        ...coinShowerNotes(0.24, 7, 0.075, 0.2),
      ],
      0.98,
      0.66
    ),

    // Crisp standard catch chime with playful aquatic bubble sparkle
    normalWin: makeHowl(
      [
        { freq: 420, endFreq: 960, startSec: 0, durationSec: 0.09, gain: 0.24, wave: "bubble" },
        { freq: 523.25, startSec: 0.02, durationSec: 0.2, gain: 0.32, wave: "bell" },
        { freq: 659.25, startSec: 0.1, durationSec: 0.22, gain: 0.34, wave: "bell" },
        { freq: 783.99, startSec: 0.18, durationSec: 0.32, gain: 0.38, wave: "bell" },
        { freq: 1046.5, startSec: 0.27, durationSec: 0.4, gain: 0.32, wave: "bell" },
        ...coinShowerNotes(0.22, 3, 0.09, 0.16),
      ],
      0.78,
      0.58
    ),

    // BIG CATCH fanfare (~1.65s): leaping fish splash + upbeat ocean brass + sparkling coin shower
    bigWin: makeHowl(
      [
        { freq: 2400, startSec: 0, durationSec: 0.36, gain: 0.28, wave: "splash" },
        ...bubbleStreamNotes(0.04, 6, 0.07, 360),
        { freq: 261.63, startSec: 0.06, durationSec: 0.9, gain: 0.24, wave: "brass" },
        { freq: 329.63, startSec: 0.16, durationSec: 0.85, gain: 0.2, wave: "brass" },
        { freq: 523.25, startSec: 0.06, durationSec: 0.22, gain: 0.34, wave: "brass" },
        { freq: 659.25, startSec: 0.16, durationSec: 0.22, gain: 0.36, wave: "brass" },
        { freq: 783.99, startSec: 0.26, durationSec: 0.26, gain: 0.38, wave: "brass" },
        { freq: 1046.5, startSec: 0.38, durationSec: 0.72, gain: 0.42, wave: "bell" },
        { freq: 1318.51, startSec: 0.48, durationSec: 0.68, gain: 0.34, wave: "bell" },
        ...coinShowerNotes(0.45, 9, 0.095, 0.22),
      ],
      1.65,
      0.74
    ),

    // TSUNAMI MEGA fanfare (~2.15s): crashing tidal wave swell + soaring dual cadence + dense coin surge
    megaWin: makeHowl(
      [
        { freq: 2600, startSec: 0, durationSec: 0.58, gain: 0.34, wave: "splash" },
        { freq: 1800, startSec: 0.55, durationSec: 0.55, gain: 0.24, wave: "splash" },
        ...bubbleStreamNotes(0.05, 8, 0.075, 310),
        { freq: 261.63, startSec: 0.05, durationSec: 0.6, gain: 0.25, wave: "brass" },
        { freq: 349.23, startSec: 0.55, durationSec: 0.55, gain: 0.26, wave: "brass" },
        { freq: 392.0, startSec: 0.96, durationSec: 1.0, gain: 0.3, wave: "brass" },
        { freq: 523.25, startSec: 0.06, durationSec: 0.2, gain: 0.34, wave: "brass" },
        { freq: 659.25, startSec: 0.15, durationSec: 0.2, gain: 0.36, wave: "brass" },
        { freq: 783.99, startSec: 0.24, durationSec: 0.24, gain: 0.38, wave: "brass" },
        { freq: 1046.5, startSec: 0.34, durationSec: 0.36, gain: 0.4, wave: "bell" },
        { freq: 987.77, startSec: 0.58, durationSec: 0.22, gain: 0.34, wave: "brass" },
        { freq: 1174.66, startSec: 0.74, durationSec: 0.28, gain: 0.38, wave: "brass" },
        { freq: 1318.51, startSec: 0.94, durationSec: 0.88, gain: 0.42, wave: "bell" },
        { freq: 1567.98, startSec: 1.04, durationSec: 0.88, gain: 0.4, wave: "bell" },
        ...coinShowerNotes(0.58, 13, 0.095, 0.22),
      ],
      2.15,
      0.78
    ),

    // TREASURE KING JACKPOT fanfare (~2.65s): royal ocean swell + triumphant brass crescendo + grand coin waterfall
    jackpotWin: makeHowl(
      [
        { freq: 2900, startSec: 0, durationSec: 0.65, gain: 0.34, wave: "splash" },
        { freq: 2100, startSec: 0.85, durationSec: 0.7, gain: 0.22, wave: "splash" },
        ...bubbleStreamNotes(0.03, 10, 0.08, 300),
        // Royal deep brass chord progression
        { freq: 196.0, startSec: 0.04, durationSec: 0.58, gain: 0.24, wave: "brass" },
        { freq: 261.63, startSec: 0.52, durationSec: 0.65, gain: 0.26, wave: "brass" },
        { freq: 329.63, startSec: 1.1, durationSec: 1.35, gain: 0.26, wave: "brass" },
        { freq: 392.0, startSec: 1.1, durationSec: 1.35, gain: 0.26, wave: "brass" },
        // Triumphant crown fanfare
        { freq: 523.25, startSec: 0.04, durationSec: 0.18, gain: 0.36, wave: "brass" },
        { freq: 659.25, startSec: 0.16, durationSec: 0.18, gain: 0.36, wave: "brass" },
        { freq: 783.99, startSec: 0.28, durationSec: 0.22, gain: 0.38, wave: "brass" },
        { freq: 1046.5, startSec: 0.42, durationSec: 0.34, gain: 0.42, wave: "bell" },
        { freq: 880.0, startSec: 0.66, durationSec: 0.2, gain: 0.36, wave: "brass" },
        { freq: 1046.5, startSec: 0.82, durationSec: 0.22, gain: 0.38, wave: "brass" },
        { freq: 1318.51, startSec: 0.98, durationSec: 0.32, gain: 0.42, wave: "bell" },
        // Radiant final royal chord shimmer
        { freq: 1046.5, startSec: 1.16, durationSec: 1.25, gain: 0.34, wave: "bell" },
        { freq: 1318.51, startSec: 1.2, durationSec: 1.22, gain: 0.34, wave: "bell" },
        { freq: 1567.98, startSec: 1.26, durationSec: 1.18, gain: 0.36, wave: "bell" },
        { freq: 2093.0, startSec: 1.34, durationSec: 1.1, gain: 0.3, wave: "bell" },
        ...coinShowerNotes(0.68, 17, 0.095, 0.23),
      ],
      2.65,
      0.82
    ),

    // Crisp metallic coin cascade with light water bubbles for celebration roll-up
    coinCascade: makeHowl(
      [
        ...bubbleStreamNotes(0, 3, 0.11, 440),
        ...coinShowerNotes(0.02, 7, 0.08, 0.21),
      ],
      0.85,
      0.54
    ),

    coinReward: makeHowl(
      [
        { freq: 440, endFreq: 980, startSec: 0, durationSec: 0.08, gain: 0.22, wave: "bubble" },
        { freq: 880, startSec: 0.02, durationSec: 0.15, gain: 0.32, wave: "coin" },
        { freq: 1174.66, startSec: 0.1, durationSec: 0.24, gain: 0.36, wave: "bell" },
        { freq: 1760, startSec: 0.18, durationSec: 0.28, gain: 0.28, wave: "coin" },
      ],
      0.54,
      0.58
    ),
  };
}

let soundBank: Record<SoundKey, Howl> | null = null;

function getSoundBank(): Record<SoundKey, Howl> | null {
  if (typeof window === "undefined") return null;
  if (!soundBank) {
    try {
      soundBank = buildCelebratoryBank();
    } catch {
      return null;
    }
  }
  return soundBank;
}

/* ========================================================================== */
/* NATIVE WEB AUDIO API SYNTHESIZER (REEL SPINNING LOOP & BUTTON CLICKS)      */
/* ========================================================================== */

let webAudioCtx: AudioContext | null = null;
let spinLoopIntervalId: number | null = null;
let spinHumOsc: OscillatorNode | null = null;
let spinHumGain: GainNode | null = null;
let spinTickStep = 0;

function getWebAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!webAudioCtx || webAudioCtx.state === "closed") {
    try {
      webAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (webAudioCtx.state === "suspended") {
    void webAudioCtx.resume().catch(() => {});
  }
  return webAudioCtx;
}

export type SlotClickVariant = "tap" | "betUp" | "betDown" | "toggle" | "spin";

/**
 * Crisp zero-latency Web Audio API button click sound effect for casino console controls.
 */
export function playSlotButtonClick(
  muted: boolean,
  variant: SlotClickVariant = "tap"
): void {
  if (muted) return;
  const ctx = getWebAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    filter.type = "bandpass";
    filter.Q.setValueAtTime(1.8, now);

    if (variant === "spin") {
      // Tactile emerald plunger thump + rising crystal click
      osc.type = "triangle";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(560, now + 0.07);
      harmonic.type = "sine";
      harmonic.frequency.setValueAtTime(780, now);
      harmonic.frequency.exponentialRampToValueAtTime(1240, now + 0.08);
      filter.frequency.setValueAtTime(1400, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);
    } else if (variant === "betUp") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.055);
      harmonic.type = "sine";
      harmonic.frequency.setValueAtTime(1320, now);
      filter.frequency.setValueAtTime(1800, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);
    } else if (variant === "betDown") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.055);
      harmonic.type = "sine";
      harmonic.frequency.setValueAtTime(840, now);
      filter.frequency.setValueAtTime(1200, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.13, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);
    } else if (variant === "toggle") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.06);
      harmonic.type = "triangle";
      harmonic.frequency.setValueAtTime(1040, now);
      filter.frequency.setValueAtTime(1600, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);
    } else {
      // Crisp mechanical glass tap
      osc.type = "triangle";
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.04);
      harmonic.type = "sine";
      harmonic.frequency.setValueAtTime(1520, now);
      filter.frequency.setValueAtTime(1900, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
    }

    osc.connect(filter);
    harmonic.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    harmonic.start(now);
    const stopAt = now + (variant === "spin" ? 0.12 : 0.09);
    osc.stop(stopAt);
    harmonic.stop(stopAt);
  } catch {
    // Ignore transient Web Audio error
  }
}

function triggerSingleReelTick(ctx: AudioContext, step: number): void {
  try {
    const now = ctx.currentTime;
    // Rhythmic mechanical reel cog tick with subtle alternating tonal contour
    const basePitch = 340 + (step % 5) * 42;
    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = "square";
    osc.frequency.setValueAtTime(basePitch, now);
    osc.frequency.exponentialRampToValueAtTime(basePitch * 0.55, now + 0.028);

    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1150 + (step % 4) * 140, now);
    bp.Q.setValueAtTime(2.4, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.036);

    osc.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.042);
  } catch {
    // Ignore transient tick failure
  }
}

/**
 * Starts a continuous Web Audio API mechanical reel-spinning whir & rhythmic click loop
 * while the 5 slot machine reels are spinning.
 */
export function startReelSpinLoop(muted: boolean, turboMode = false): void {
  stopReelSpinLoop();
  if (muted) return;
  const ctx = getWebAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    // Subtle warm motor whir beneath the mechanical ticks
    const hum = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const humGain = ctx.createGain();

    hum.type = "sawtooth";
    hum.frequency.setValueAtTime(turboMode ? 128 : 96, now);
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(280, now);

    humGain.gain.setValueAtTime(0.001, now);
    humGain.gain.linearRampToValueAtTime(0.032, now + 0.12);

    hum.connect(lp);
    lp.connect(humGain);
    humGain.connect(ctx.destination);
    hum.start(now);

    spinHumOsc = hum;
    spinHumGain = humGain;
    spinTickStep = 0;

    triggerSingleReelTick(ctx, spinTickStep++);
    const cadenceMs = turboMode ? 54 : 74;
    spinLoopIntervalId = window.setInterval(() => {
      if (!webAudioCtx || webAudioCtx.state !== "running") return;
      triggerSingleReelTick(webAudioCtx, spinTickStep++);
    }, cadenceMs);
  } catch {
    stopReelSpinLoop();
  }
}

/**
 * Cleanly fades out and stops the Web Audio API slot reel spinning loop.
 */
export function stopReelSpinLoop(): void {
  if (spinLoopIntervalId !== null) {
    window.clearInterval(spinLoopIntervalId);
    spinLoopIntervalId = null;
  }
  if (spinHumGain && webAudioCtx && webAudioCtx.state === "running") {
    try {
      const now = webAudioCtx.currentTime;
      spinHumGain.gain.cancelScheduledValues(now);
      spinHumGain.gain.setTargetAtTime(0.0001, now, 0.025);
    } catch {
      // ignore
    }
  }
  const oscToStop = spinHumOsc;
  spinHumOsc = null;
  spinHumGain = null;
  if (oscToStop) {
    try {
      oscToStop.stop(webAudioCtx ? webAudioCtx.currentTime + 0.06 : 0);
    } catch {
      try {
        oscToStop.disconnect();
      } catch {
        // ignore
      }
    }
  }
}

export function setSlotAudioMuted(muted: boolean) {
  Howler.mute(muted);
  if (muted) {
    stopReelSpinLoop();
    stopSlotCelebrationSound();
  }
}

export function unlockSlotAudio() {
  getSoundBank();
  getWebAudioContext();
  if (Howler.ctx && Howler.ctx.state === "suspended") {
    void Howler.ctx.resume();
  }
}

export function stopSlotCelebrationSound() {
  stopReelSpinLoop();
  if (!soundBank) return;
  soundBank.bigWin.stop();
  soundBank.megaWin.stop();
  soundBank.jackpotWin.stop();
  soundBank.coinCascade.stop();
}

export function playSpinLaunchSound(muted: boolean) {
  Howler.mute(muted);
  if (muted) return;
  const bank = getSoundBank();
  bank?.spinLaunch.play();
}

export function playReelLockSound(colIndex: number, muted: boolean) {
  Howler.mute(muted);
  if (muted) return;
  const bank = getSoundBank();
  if (!bank) return;
  const keys: SoundKey[] = ["reelLock0", "reelLock1", "reelLock2", "reelLock3", "reelLock4"];
  bank[keys[colIndex % keys.length]].play();
}

export function playAnticipationSound(muted: boolean) {
  Howler.mute(muted);
  if (muted) return;
  const bank = getSoundBank();
  bank?.anticipation.play();
}

export function playLuckyDropSound(muted: boolean) {
  Howler.mute(muted);
  if (muted) return;
  const bank = getSoundBank();
  bank?.luckyDrop.play();
}

export function playSlotWinSound(tier: SlotWinTier, muted: boolean) {
  Howler.mute(muted);
  if (muted || tier === "NONE") return;
  const bank = getSoundBank();
  if (!bank) return;

  stopSlotCelebrationSound();

  if (tier === "NORMAL") {
    bank.normalWin.play();
    return;
  }

  if (tier === "BIG") {
    bank.bigWin.play();
    return;
  }

  if (tier === "MEGA") {
    bank.megaWin.play();
    return;
  }

  bank.jackpotWin.play();
}

export function playCelebrationCoinCascade(muted: boolean) {
  Howler.mute(muted);
  if (muted) return;
  const bank = getSoundBank();
  bank?.coinCascade.play();
}

export function playCoinRewardSound(muted: boolean) {
  Howler.mute(muted);
  if (muted) return;
  const bank = getSoundBank();
  bank?.coinReward.play();
}
