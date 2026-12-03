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

interface SynthNote {
  freq: number;
  startSec: number;
  durationSec: number;
  gain: number;
  wave?: "sine" | "triangle" | "bell" | "coin" | "brass";
}

const SAMPLE_RATE = 22050;

/**
 * Renders a layered list of harmonic notes into a 16-bit mono PCM WAV Data URL
 * so Howler.js can play rich, zero-latency celebratory effects completely offline.
 */
function renderNotesToWavDataUri(notes: SynthNote[], totalDurationSec: number): string {
  const numSamples = Math.max(1, Math.ceil(totalDurationSec * SAMPLE_RATE));
  const mix = new Float32Array(numSamples);

  for (const note of notes) {
    const startIdx = Math.max(0, Math.floor(note.startSec * SAMPLE_RATE));
    const noteSamples = Math.max(1, Math.floor(note.durationSec * SAMPLE_RATE));
    const endIdx = Math.min(numSamples, startIdx + noteSamples);
    const wave = note.wave || "bell";
    const attackSamples = Math.max(1, Math.floor(0.012 * SAMPLE_RATE));

    for (let i = startIdx; i < endIdx; i++) {
      const localIdx = i - startIdx;
      const t = localIdx / SAMPLE_RATE;
      const progress = localIdx / noteSamples;

      // Smooth attack & exponential decay envelope
      const env =
        localIdx < attackSamples
          ? localIdx / attackSamples
          : Math.pow(1 - progress, wave === "coin" ? 3.2 : 1.75);

      const phase = 2 * Math.PI * note.freq * t;
      let sample = 0;

      if (wave === "sine") {
        sample = Math.sin(phase);
      } else if (wave === "triangle") {
        sample = (2 / Math.PI) * Math.asin(Math.sin(phase));
      } else if (wave === "bell") {
        // Warm studio chime: fundamental + octave shimmer + crisp 3rd partial
        sample =
          Math.sin(phase) * 0.62 +
          Math.sin(phase * 2) * 0.25 * Math.exp(-t * 5.5) +
          Math.sin(phase * 3) * 0.13 * Math.exp(-t * 9.0);
      } else if (wave === "brass") {
        // Celebratory warm fanfare harmonic blend
        sample =
          Math.sin(phase) * 0.54 +
          Math.sin(phase * 2) * 0.28 +
          Math.sin(phase * 3) * 0.12 +
          Math.sin(phase * 4) * 0.06;
      } else if (wave === "coin") {
        // Crisp metallic gold coin ring (high inharmonic shimmer)
        sample =
          Math.sin(phase) * 0.55 +
          Math.sin(phase * 2.41) * 0.3 * Math.exp(-t * 14) +
          Math.sin(phase * 3.87) * 0.15 * Math.exp(-t * 20);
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
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeAscii(36, "data");
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const limited = Math.tanh(mix[i] * 1.15);
    const int16 = Math.max(-32768, Math.min(32767, Math.round(limited * 32767)));
    view.setInt16(offset, int16, true);
    offset += 2;
  }

  // Convert ArrayBuffer to base64 Data URI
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

  // Celebratory gold coin shower sequence helper
  const coinShowerNotes = (startSec: number, count: number, spacing: number): SynthNote[] => {
    const pitches = [2093, 2349.32, 2637.02, 3135.96, 2793.83, 3520];
    return Array.from({ length: count }, (_, idx) => ({
      freq: pitches[idx % pitches.length],
      startSec: startSec + idx * spacing,
      durationSec: 0.19,
      gain: 0.18,
      wave: "coin" as const,
    }));
  };

  return {
    spinLaunch: makeHowl(
      [
        { freq: 330, startSec: 0, durationSec: 0.1, gain: 0.28, wave: "sine" },
        { freq: 493.88, startSec: 0.045, durationSec: 0.12, gain: 0.24, wave: "bell" },
      ],
      0.2,
      0.42
    ),

    reelLock0: makeHowl(
      [{ freq: 392.0, startSec: 0, durationSec: 0.12, gain: 0.34, wave: "bell" }],
      0.16,
      0.42
    ),
    reelLock1: makeHowl(
      [{ freq: 440.0, startSec: 0, durationSec: 0.12, gain: 0.34, wave: "bell" }],
      0.16,
      0.42
    ),
    reelLock2: makeHowl(
      [{ freq: 493.88, startSec: 0, durationSec: 0.12, gain: 0.34, wave: "bell" }],
      0.16,
      0.44
    ),
    reelLock3: makeHowl(
      [{ freq: 587.33, startSec: 0, durationSec: 0.14, gain: 0.36, wave: "bell" }],
      0.18,
      0.45
    ),
    reelLock4: makeHowl(
      [{ freq: 659.25, startSec: 0, durationSec: 0.16, gain: 0.4, wave: "bell" }],
      0.2,
      0.48
    ),

    // Rising bioluminescent tension shimmer for near-miss Reels 4 & 5
    anticipation: makeHowl(
      [
        { freq: 587.33, startSec: 0, durationSec: 0.18, gain: 0.24, wave: "bell" },
        { freq: 659.25, startSec: 0.12, durationSec: 0.18, gain: 0.26, wave: "bell" },
        { freq: 783.99, startSec: 0.24, durationSec: 0.22, gain: 0.28, wave: "bell" },
        { freq: 880.0, startSec: 0.36, durationSec: 0.26, gain: 0.3, wave: "bell" },
        { freq: 1046.5, startSec: 0.48, durationSec: 0.32, gain: 0.32, wave: "coin" },
      ],
      0.85,
      0.52
    ),

    // Sparkling treasure chest Lucky Drop fanfare
    luckyDrop: makeHowl(
      [
        { freq: 659.25, startSec: 0, durationSec: 0.16, gain: 0.32, wave: "bell" },
        { freq: 783.99, startSec: 0.08, durationSec: 0.18, gain: 0.34, wave: "bell" },
        { freq: 1046.5, startSec: 0.16, durationSec: 0.26, gain: 0.38, wave: "bell" },
        { freq: 1318.51, startSec: 0.24, durationSec: 0.38, gain: 0.36, wave: "bell" },
        ...coinShowerNotes(0.18, 6, 0.08),
      ],
      0.9,
      0.62
    ),

    normalWin: makeHowl(
      [
        { freq: 523.25, startSec: 0, durationSec: 0.22, gain: 0.32, wave: "bell" },
        { freq: 659.25, startSec: 0.09, durationSec: 0.24, gain: 0.34, wave: "bell" },
        { freq: 783.99, startSec: 0.18, durationSec: 0.34, gain: 0.38, wave: "bell" },
        { freq: 1046.5, startSec: 0.27, durationSec: 0.42, gain: 0.3, wave: "bell" },
      ],
      0.75,
      0.55
    ),

    // Short celebratory BIG WIN fanfare (~1.55s) with bright chord + coin sparkles
    bigWin: makeHowl(
      [
        // Warm champagne bass foundation
        { freq: 261.63, startSec: 0, durationSec: 0.9, gain: 0.24, wave: "brass" },
        { freq: 329.63, startSec: 0.12, durationSec: 0.85, gain: 0.2, wave: "brass" },
        // Ascending celebratory trumpet-chime arpeggio
        { freq: 523.25, startSec: 0, durationSec: 0.24, gain: 0.32, wave: "brass" },
        { freq: 659.25, startSec: 0.1, durationSec: 0.24, gain: 0.34, wave: "brass" },
        { freq: 783.99, startSec: 0.2, durationSec: 0.28, gain: 0.36, wave: "brass" },
        { freq: 1046.5, startSec: 0.32, durationSec: 0.72, gain: 0.42, wave: "bell" },
        { freq: 1318.51, startSec: 0.42, durationSec: 0.68, gain: 0.34, wave: "bell" },
        // Crisp gold coin burst
        ...coinShowerNotes(0.45, 7, 0.11),
      ],
      1.55,
      0.7
    ),

    // Grand celebratory MEGA WIN fanfare (~2.05s) with dual cadence + cascading coins
    megaWin: makeHowl(
      [
        { freq: 261.63, startSec: 0, durationSec: 0.6, gain: 0.24, wave: "brass" },
        { freq: 349.23, startSec: 0.52, durationSec: 0.55, gain: 0.24, wave: "brass" },
        { freq: 392.0, startSec: 0.92, durationSec: 0.95, gain: 0.28, wave: "brass" },
        // Rising brass + chime fanfare
        { freq: 523.25, startSec: 0, durationSec: 0.2, gain: 0.32, wave: "brass" },
        { freq: 659.25, startSec: 0.09, durationSec: 0.2, gain: 0.34, wave: "brass" },
        { freq: 783.99, startSec: 0.18, durationSec: 0.24, gain: 0.36, wave: "brass" },
        { freq: 1046.5, startSec: 0.28, durationSec: 0.36, gain: 0.38, wave: "bell" },
        { freq: 987.77, startSec: 0.52, durationSec: 0.22, gain: 0.32, wave: "brass" },
        { freq: 1174.66, startSec: 0.68, durationSec: 0.28, gain: 0.36, wave: "brass" },
        { freq: 1318.51, startSec: 0.88, durationSec: 0.85, gain: 0.4, wave: "bell" },
        { freq: 1567.98, startSec: 0.98, durationSec: 0.85, gain: 0.38, wave: "bell" },
        ...coinShowerNotes(0.55, 11, 0.1),
      ],
      2.05,
      0.74
    ),

    // Royal JACKPOT fanfare (~2.45s) with triumphant chord crescendo & coin waterfall
    jackpotWin: makeHowl(
      [
        // Deep royal brass chords
        { freq: 196.0, startSec: 0, durationSec: 0.55, gain: 0.22, wave: "brass" },
        { freq: 261.63, startSec: 0.48, durationSec: 0.65, gain: 0.24, wave: "brass" },
        { freq: 329.63, startSec: 1.05, durationSec: 1.25, gain: 0.24, wave: "brass" },
        { freq: 392.0, startSec: 1.05, durationSec: 1.25, gain: 0.24, wave: "brass" },
        // Triumphant studio melody
        { freq: 523.25, startSec: 0, durationSec: 0.18, gain: 0.34, wave: "brass" },
        { freq: 659.25, startSec: 0.12, durationSec: 0.18, gain: 0.34, wave: "brass" },
        { freq: 783.99, startSec: 0.24, durationSec: 0.22, gain: 0.36, wave: "brass" },
        { freq: 1046.5, startSec: 0.38, durationSec: 0.34, gain: 0.4, wave: "bell" },
        { freq: 880.0, startSec: 0.62, durationSec: 0.2, gain: 0.34, wave: "brass" },
        { freq: 1046.5, startSec: 0.78, durationSec: 0.22, gain: 0.36, wave: "brass" },
        { freq: 1318.51, startSec: 0.95, durationSec: 0.3, gain: 0.4, wave: "bell" },
        // Sparkling final chord shimmer
        { freq: 1046.5, startSec: 1.12, durationSec: 1.15, gain: 0.32, wave: "bell" },
        { freq: 1318.51, startSec: 1.16, durationSec: 1.12, gain: 0.32, wave: "bell" },
        { freq: 1567.98, startSec: 1.22, durationSec: 1.08, gain: 0.34, wave: "bell" },
        { freq: 2093.0, startSec: 1.3, durationSec: 1.0, gain: 0.28, wave: "bell" },
        ...coinShowerNotes(0.65, 14, 0.1),
      ],
      2.45,
      0.78
    ),

    // Short celebratory metallic coin cascade for roll-up & BigWinCelebration accent
    coinCascade: makeHowl(coinShowerNotes(0, 6, 0.085), 0.78, 0.5),

    coinReward: makeHowl(
      [
        { freq: 880, startSec: 0, durationSec: 0.15, gain: 0.32, wave: "coin" },
        { freq: 1174.66, startSec: 0.085, durationSec: 0.24, gain: 0.36, wave: "bell" },
        { freq: 1760, startSec: 0.16, durationSec: 0.28, gain: 0.26, wave: "coin" },
      ],
      0.5,
      0.55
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

export function setSlotAudioMuted(muted: boolean) {
  Howler.mute(muted);
  if (muted) {
    stopSlotCelebrationSound();
  }
}

export function unlockSlotAudio() {
  getSoundBank();
  if (Howler.ctx && Howler.ctx.state === "suspended") {
    void Howler.ctx.resume();
  }
}

export function stopSlotCelebrationSound() {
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
