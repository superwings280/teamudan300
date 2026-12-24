/**
 * Web Audio API synthesizer for Team Party room vehicle entry SFX
 * and 5-tier value-scaled royal gift audio productions.
 * Zero external audio assets needed; safely respects mute state and browser autoplay policies.
 */

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new Ctx();
    }
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function playTone(
  ctx: AudioContext,
  opts: {
    type: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    startOffset: number;
    duration: number;
    gainPeak: number;
    filterFreq?: number;
  }
) {
  const now = ctx.currentTime + opts.startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type;
  osc.frequency.setValueAtTime(Math.max(20, opts.freqStart), now);
  if (typeof opts.freqEnd === "number") {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + opts.duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(opts.gainPeak, now + Math.min(0.04, opts.duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  if (opts.filterFreq) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(opts.filterFreq, now);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + opts.duration + 0.03);
}

function playFilteredNoise(
  ctx: AudioContext,
  opts: {
    startOffset: number;
    duration: number;
    filterType: BiquadFilterType;
    freqStart: number;
    freqEnd: number;
    q?: number;
    gainPeak: number;
  }
) {
  const now = ctx.currentTime + opts.startOffset;
  const src = ctx.createBufferSource();
  src.buffer = createNoiseBuffer(ctx, opts.duration + 0.05);

  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType;
  filter.Q.setValueAtTime(opts.q ?? 2.2, now);
  filter.frequency.setValueAtTime(Math.max(40, opts.freqStart), now);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), now + opts.duration);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(opts.gainPeak, now + opts.duration * 0.35);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
  src.stop(now + opts.duration + 0.04);
}

function playBikeRev(ctx: AudioContext, highSpec = false) {
  const base = highSpec ? 92 : 76;
  const peak = highSpec ? 340 : 265;
  playTone(ctx, {
    type: "sawtooth",
    freqStart: base,
    freqEnd: peak,
    startOffset: 0,
    duration: 0.55,
    gainPeak: 0.08,
    filterFreq: highSpec ? 1150 : 880,
  });
  playTone(ctx, {
    type: "sawtooth",
    freqStart: peak * 0.82,
    freqEnd: peak * 1.18,
    startOffset: 0.52,
    duration: 0.72,
    gainPeak: 0.095,
    filterFreq: highSpec ? 1450 : 1050,
  });
  playFilteredNoise(ctx, {
    startOffset: 0.15,
    duration: 1.05,
    filterType: "bandpass",
    freqStart: 420,
    freqEnd: 1600,
    q: 1.4,
    gainPeak: 0.055,
  });
}

function playSupercarRoar(ctx: AudioContext) {
  playTone(ctx, {
    type: "sawtooth",
    freqStart: 58,
    freqEnd: 195,
    startOffset: 0,
    duration: 0.85,
    gainPeak: 0.1,
    filterFreq: 760,
  });
  playTone(ctx, {
    type: "triangle",
    freqStart: 116,
    freqEnd: 390,
    startOffset: 0.05,
    duration: 0.8,
    gainPeak: 0.055,
  });
  playFilteredNoise(ctx, {
    startOffset: 0.2,
    duration: 1.25,
    filterType: "bandpass",
    freqStart: 280,
    freqEnd: 1900,
    q: 1.1,
    gainPeak: 0.075,
  });
  // Quick crisp turbo shift chime
  playTone(ctx, {
    type: "sine",
    freqStart: 1100,
    freqEnd: 620,
    startOffset: 0.85,
    duration: 0.22,
    gainPeak: 0.035,
  });
}

function playYachtHorn(ctx: AudioContext) {
  // Deep maritime twin-horn + ocean wake wash
  playTone(ctx, {
    type: "sawtooth",
    freqStart: 98,
    freqEnd: 94,
    startOffset: 0,
    duration: 0.72,
    gainPeak: 0.075,
    filterFreq: 420,
  });
  playTone(ctx, {
    type: "sawtooth",
    freqStart: 147,
    freqEnd: 142,
    startOffset: 0,
    duration: 0.72,
    gainPeak: 0.06,
    filterFreq: 520,
  });
  playTone(ctx, {
    type: "sawtooth",
    freqStart: 98,
    freqEnd: 92,
    startOffset: 0.82,
    duration: 0.95,
    gainPeak: 0.085,
    filterFreq: 440,
  });
  playFilteredNoise(ctx, {
    startOffset: 0,
    duration: 1.8,
    filterType: "lowpass",
    freqStart: 620,
    freqEnd: 240,
    q: 0.9,
    gainPeak: 0.045,
  });
}

function playHelicopterRotor(ctx: AudioContext) {
  // Pulsing low rotor blades + turbine hum
  for (let i = 0; i < 11; i++) {
    const startOffset = i * 0.145;
    playFilteredNoise(ctx, {
      startOffset,
      duration: 0.11,
      filterType: "bandpass",
      freqStart: 140,
      freqEnd: 220,
      q: 1.8,
      gainPeak: i < 3 ? 0.065 : i > 8 ? 0.05 : 0.095,
    });
  }
  playTone(ctx, {
    type: "triangle",
    freqStart: 65,
    freqEnd: 82,
    startOffset: 0,
    duration: 1.65,
    gainPeak: 0.05,
    filterFreq: 260,
  });
}

function playRoyalLimoFanfare(ctx: AudioContext) {
  // Smooth V12 arrival rumble + warm brass royal chord
  playTone(ctx, {
    type: "triangle",
    freqStart: 52,
    freqEnd: 92,
    startOffset: 0,
    duration: 0.95,
    gainPeak: 0.08,
    filterFreq: 280,
  });
  const chord = [261.63, 329.63, 392.0, 523.25];
  chord.forEach((freq, idx) => {
    playTone(ctx, {
      type: "sine",
      freqStart: freq,
      startOffset: 0.18 + idx * 0.08,
      duration: 0.95,
      gainPeak: 0.042,
    });
  });
}

function playJetFlyby(ctx: AudioContext) {
  // Afterburner supersonic sweep + high metallic sparkle
  playFilteredNoise(ctx, {
    startOffset: 0,
    duration: 1.85,
    filterType: "bandpass",
    freqStart: 320,
    freqEnd: 2800,
    q: 1.5,
    gainPeak: 0.11,
  });
  playTone(ctx, {
    type: "sawtooth",
    freqStart: 180,
    freqEnd: 68,
    startOffset: 0.15,
    duration: 1.55,
    gainPeak: 0.06,
    filterFreq: 680,
  });
  playTone(ctx, {
    type: "sine",
    freqStart: 880,
    freqEnd: 1320,
    startOffset: 0.55,
    duration: 0.5,
    gainPeak: 0.04,
  });
}

/**
 * Plays a realistic synthesized vehicle SFX when a user enters the room.
 * Safe no-op if room speakers are muted or browser blocks audio before user gesture.
 */
export function playVehicleEntrySound(entryBadgeId?: string, muted = false): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const id = String(entryBadgeId || "bronze-spark").toLowerCase();
  try {
    if (id.includes("jet") || id.includes("celestial-maharaja")) {
      playJetFlyby(ctx);
    } else if (id.includes("yacht") || id.includes("jade-knight") || id.includes("mythic-diamond")) {
      playYachtHorn(ctx);
    } else if (id.includes("helicopter") || id.includes("ruby-phoenix")) {
      playHelicopterRotor(ctx);
    } else if (id.includes("rolls") || id.includes("carriage") || id.includes("obsidian-emperor") || id.includes("amethyst-warlord")) {
      playRoyalLimoFanfare(ctx);
    } else if (id.includes("coupe") || id.includes("emerald-guard")) {
      playSupercarRoar(ctx);
    } else if (id.includes("sapphire-sovereign") || id.includes("hyperbike")) {
      playBikeRev(ctx, true);
    } else {
      playBikeRev(ctx, false);
    }
  } catch {
    // Ignore transient Web Audio errors
  }
}

/**
 * Plays a value-scaled & emotion-matched gift sound production.
 * Tier 1: <100 | Tier 2: 100–499 | Tier 3: 500–4,999 | Tier 4: 5,000–19,999 | Tier 5: 20,000+ Coins
 */
export function playGiftTierSound(totalCoins: number, muted = false, effectId?: string): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const coins = Math.max(0, Number(totalCoins || 0));
  const fx = String(effectId || "").toLowerCase();
  try {
    // Quick micro gifts (5–49 coins): crisp, instant non-intrusive pop chime
    if (coins < 50) {
      playTone(ctx, {
        type: "sine",
        freqStart: 784,
        freqEnd: 1175,
        startOffset: 0,
        duration: 0.14,
        gainPeak: 0.055,
      });
      playTone(ctx, {
        type: "sine",
        freqStart: 1318.5,
        startOffset: 0.06,
        duration: 0.18,
        gainPeak: 0.04,
      });
      return;
    }

    // Angry / Thunder / Jealous Flame cue
    if (fx === "angry_storm" || fx === "jealous_fire") {
      playFilteredNoise(ctx, {
        startOffset: 0,
        duration: 1.5,
        filterType: "lowpass",
        freqStart: 480,
        freqEnd: 95,
        q: 1.0,
        gainPeak: 0.14,
      });
      playTone(ctx, {
        type: "sawtooth",
        freqStart: 120,
        freqEnd: 46,
        startOffset: 0.06,
        duration: 1.25,
        gainPeak: 0.085,
        filterFreq: 340,
      });
      playFilteredNoise(ctx, {
        startOffset: 0.72,
        duration: 0.9,
        filterType: "bandpass",
        freqStart: 900,
        freqEnd: 180,
        q: 1.3,
        gainPeak: 0.09,
      });
      return;
    }

    // Sad / Rainy Tears / Broken Heart cue
    if (fx === "sad_rain" || fx === "broken_heart" || fx === "tears_pillow") {
      playFilteredNoise(ctx, {
        startOffset: 0,
        duration: 2.2,
        filterType: "bandpass",
        freqStart: 1400,
        freqEnd: 820,
        q: 0.8,
        gainPeak: 0.04,
      });
      [440, 392, 349.23, 293.66].forEach((freq, i) => {
        playTone(ctx, {
          type: "sine",
          freqStart: freq,
          startOffset: 0.08 + i * 0.24,
          duration: 0.85,
          gainPeak: 0.06,
        });
      });
      return;
    }

    // Kissing / Romantic gentle harp shimmer for lower/mid coins
    if (
      (fx.includes("kiss") || fx.includes("hug") || fx.includes("blush") || fx === "heartbeat_pair") &&
      coins < 5000
    ) {
      [523.25, 659.25, 783.99, 987.77, 1174.66].forEach((freq, i) => {
        playTone(ctx, {
          type: "sine",
          freqStart: freq,
          startOffset: i * 0.11,
          duration: 0.75,
          gainPeak: 0.065,
        });
      });
      // Soft double heartbeat pulse
      playTone(ctx, { type: "sine", freqStart: 95, freqEnd: 55, startOffset: 0.02, duration: 0.18, gainPeak: 0.09 });
      playTone(ctx, { type: "sine", freqStart: 88, freqEnd: 50, startOffset: 0.24, duration: 0.2, gainPeak: 0.075 });
      return;
    }

    if (coins < 100) {
      // Tier 1: Crisp sparkling chime
      [659.25, 987.77].forEach((freq, i) => {
        playTone(ctx, {
          type: "sine",
          freqStart: freq,
          startOffset: i * 0.09,
          duration: 0.36,
          gainPeak: 0.065,
        });
      });
      return;
    }

    if (coins < 500) {
      // Tier 2: Rising celebratory arpeggio
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        playTone(ctx, {
          type: "triangle",
          freqStart: freq,
          startOffset: i * 0.075,
          duration: 0.45,
          gainPeak: 0.07,
        });
      });
      return;
    }

    if (coins < 5000) {
      // Tier 3: Grand harmonic shimmer + warm bass bloom
      playTone(ctx, {
        type: "sine",
        freqStart: 130.81,
        freqEnd: 98,
        startOffset: 0,
        duration: 0.9,
        gainPeak: 0.1,
      });
      [523.25, 659.25, 783.99, 987.77, 1318.5].forEach((freq, i) => {
        playTone(ctx, {
          type: "sine",
          freqStart: freq,
          startOffset: 0.05 + i * 0.08,
          duration: 0.72,
          gainPeak: 0.075,
        });
      });
      playFilteredNoise(ctx, {
        startOffset: 0.1,
        duration: 0.55,
        filterType: "highpass",
        freqStart: 2200,
        freqEnd: 5200,
        gainPeak: 0.032,
      });
      return;
    }

    if (coins < 20000) {
      // Tier 4: Royal fanfare + dual firework bursts
      playTone(ctx, {
        type: "sawtooth",
        freqStart: 110,
        freqEnd: 55,
        startOffset: 0,
        duration: 1.2,
        gainPeak: 0.085,
        filterFreq: 380,
      });
      [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66].forEach((freq, i) => {
        playTone(ctx, {
          type: i < 2 ? "triangle" : "sine",
          freqStart: freq,
          startOffset: 0.06 + i * 0.09,
          duration: 1.1,
          gainPeak: 0.075,
        });
      });
      playFilteredNoise(ctx, {
        startOffset: 0.18,
        duration: 0.45,
        filterType: "bandpass",
        freqStart: 1600,
        freqEnd: 4600,
        q: 1.2,
        gainPeak: 0.065,
      });
      playFilteredNoise(ctx, {
        startOffset: 0.78,
        duration: 0.55,
        filterType: "bandpass",
        freqStart: 2000,
        freqEnd: 5400,
        q: 1.1,
        gainPeak: 0.065,
      });
      return;
    }

    // Tier 5 (20,000+ Coins): Sovereign Palace Symphony + Triple Fireworks + Sub Drop
    playTone(ctx, {
      type: "sine",
      freqStart: 130,
      freqEnd: 42,
      startOffset: 0,
      duration: 1.75,
      gainPeak: 0.14,
    });
    const fanfareNotes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    fanfareNotes.forEach((freq, i) => {
      playTone(ctx, {
        type: i < 3 ? "sawtooth" : "sine",
        freqStart: freq,
        startOffset: 0.04 + i * 0.085,
        duration: 1.45,
        gainPeak: i < 3 ? 0.05 : 0.08,
        filterFreq: i < 3 ? 980 : undefined,
      });
    });
    [0.15, 0.72, 1.35].forEach((offset) => {
      playFilteredNoise(ctx, {
        startOffset: offset,
        duration: 0.58,
        filterType: "bandpass",
        freqStart: 1400,
        freqEnd: 5800,
        q: 1.0,
        gainPeak: 0.075,
      });
    });
  } catch {
    // Ignore transient Web Audio errors
  }
}
