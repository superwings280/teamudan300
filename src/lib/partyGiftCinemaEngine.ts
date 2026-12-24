import type { PartyGiftEffectId, PartyGiftFxMode } from "../types/party";

export interface GiftCanvasTarget {
  x: number;
  y: number;
  radius: number;
}

export interface GiftCanvasRuntime {
  effectId: PartyGiftEffectId;
  fxMode: PartyGiftFxMode;
  durationMs: number;
  target: GiftCanvasTarget;
  senderOrigin: { x: number; y: number };
  comboRef: { current: number };
  comboPulseAtRef: { current: number };
  accentHex: string;
  reducedMotion: boolean;
}

/* ==================== PRELOADED PHOTOREALISTIC 3D STUDIO SPRITES ==================== */
const STUDIO_SPRITE_URLS = {
  rose: "/assets/gifts/gift_rose_3d.jpg",
  kiss: "/assets/gifts/gift_kiss_3d.jpg",
  ring: "/assets/gifts/gift_diamond_ring_3d.jpg",
  storm: "/assets/gifts/gift_storm_orb_3d.jpg",
  rainHeart: "/assets/gifts/gift_rain_heart_3d.jpg",
  palace: "/assets/gifts/gift_royal_palace_3d.jpg",
} as const;

type SpriteKey = keyof typeof STUDIO_SPRITE_URLS;
const spriteCache: Partial<Record<SpriteKey, HTMLImageElement>> = {};

function getStudioSprite(key: SpriteKey): HTMLImageElement | null {
  if (typeof Image === "undefined") return null;
  let img = spriteCache[key];
  if (!img) {
    img = new Image();
    img.crossOrigin = "anonymous";
    img.referrerPolicy = "no-referrer";
    img.src = STUDIO_SPRITE_URLS[key];
    spriteCache[key] = img;
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/** Eagerly warm the 6 photorealistic black-studio textures so zero frame pops */
export function preloadGiftStudioSprites(): void {
  (Object.keys(STUDIO_SPRITE_URLS) as SpriteKey[]).forEach((k) => {
    getStudioSprite(k);
  });
}

function getSpriteKeyForEffect(effectId: PartyGiftEffectId): SpriteKey {
  switch (effectId) {
    case "velvet_rose_mini":
    case "rose_shower":
    case "love_letter":
    case "candle_dinner":
      return "rose";
    case "ruby_heart_mini":
    case "air_kiss_mini":
    case "flying_lips":
    case "sweet_kiss":
    case "forehead_kiss":
    case "heartbeat_pair":
    case "warm_hug":
    case "couple_blush":
    case "pout_sorry":
      return "kiss";
    case "rain_drop_mini":
    case "sad_rain":
    case "tears_pillow":
    case "broken_heart":
      return "rainHeart";
    case "angry_storm":
    case "jealous_fire":
      return "storm";
    case "promise_ring":
    case "honeymoon_yacht":
      return "ring";
    case "couple_swing":
    case "proposal_fireworks":
    case "royal_wedding_palace":
      return "palace";
    default:
      return "kiss";
  }
}

/**
 * Finds the live on-screen DP coordinates for a recipient.
 */
export function resolveLiveAvatarTarget(
  recipientPartyId: string | undefined,
  fallbackArea: "dp" | "stage" = "dp"
): GiftCanvasTarget {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  if (recipientPartyId) {
    const escaped =
      typeof CSS !== "undefined" && typeof CSS.escape === "function"
        ? CSS.escape(recipientPartyId)
        : recipientPartyId.replace(/"/g, "");
    const seatEl =
      document.querySelector(`[data-party-avatar-id="${escaped}"]`) ||
      document.querySelector(`[data-party-host-avatar="${escaped}"]`);
    if (seatEl instanceof HTMLElement) {
      const r = seatEl.getBoundingClientRect();
      if (r.width > 8 && r.height > 8 && r.bottom > 0 && r.top < vh) {
        return {
          x: r.left + r.width / 2,
          y: r.top + r.height / 2,
          radius: Math.max(26, Math.min(54, Math.min(r.width, r.height) * 0.52)),
        };
      }
    }
  }

  const hostSeat = document.querySelector(`[data-seat-dp-idx="0"]`);
  if (hostSeat instanceof HTMLElement && fallbackArea === "dp") {
    const r = hostSeat.getBoundingClientRect();
    if (r.width > 12 && r.height > 12 && r.bottom > 0 && r.top < vh) {
      return {
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
        radius: Math.max(28, Math.min(56, Math.min(r.width, r.height) * 0.52)),
      };
    }
  }

  return {
    x: vw * 0.5,
    y: fallbackArea === "dp" ? vh * 0.24 : vh * 0.44,
    radius: Math.max(32, Math.min(52, vw * 0.1)),
  };
}

export function resolveSenderOrigin(senderPartyId: string | undefined): { x: number; y: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (senderPartyId) {
    const escaped =
      typeof CSS !== "undefined" && typeof CSS.escape === "function"
        ? CSS.escape(senderPartyId)
        : senderPartyId.replace(/"/g, "");
    const el = document.querySelector(`[data-party-avatar-id="${escaped}"]`);
    if (el instanceof HTMLElement) {
      const r = el.getBoundingClientRect();
      if (r.width > 8 && r.height > 8 && r.bottom > 0 && r.top < vh) {
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }
    }
  }
  return { x: vw * 0.5, y: vh - 76 };
}

/* ==================== EASING & MATH ==================== */
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  return 1 + (c1 + 1) * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

function quadBezier(p0: number, p1: number, p2: number, t: number): number {
  const inv = 1 - t;
  return inv * inv * p0 + 2 * inv * t * p1 + t * t * p2;
}

function heartbeatScale(cycle01: number): number {
  if (cycle01 < 0.13) return 1 + 0.34 * Math.sin((cycle01 / 0.13) * Math.PI);
  if (cycle01 < 0.21) return 1.05;
  if (cycle01 < 0.37) return 1 + 0.46 * Math.sin(((cycle01 - 0.21) / 0.16) * Math.PI);
  return 1 + 0.04 * Math.sin(cycle01 * Math.PI * 2);
}

/* ==================== HOLLYWOOD ADDITIVE VFX PRIMITIVES ==================== */

/** Seamless screen-blended photorealistic 3D studio render (black bg disappears completely!) */
function drawStudioTexture(
  ctx: CanvasRenderingContext2D,
  key: SpriteKey,
  x: number,
  y: number,
  size: number,
  alpha: number,
  rot = 0,
  scaleX = 1,
  scaleY = 1,
  filterStr = ""
) {
  const img = getStudioSprite(key);
  if (!img || alpha <= 0.01) return false;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scaleX, scaleY);
  if (filterStr && "filter" in ctx) {
    ctx.filter = filterStr;
  }
  const half = size * 0.5;
  ctx.drawImage(img, -half, -half, size, size);
  ctx.restore();
  return true;
}

/** Anamorphic cinematic horizontal lens flare + core bloom */
function drawAnamorphicFlare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colorHex: string,
  alpha: number,
  streakMult = 3.2
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = alpha;

  // Core radial bloom
  const core = ctx.createRadialGradient(x, y, 0, x, y, radius);
  core.addColorStop(0, "#FFFFFF");
  core.addColorStop(0.18, colorHex);
  core.addColorStop(0.5, `${colorHex}44`);
  core.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  // Horizontal anamorphic streak
  const sw = radius * streakMult;
  const sh = Math.max(2.5, radius * 0.14);
  const streak = ctx.createLinearGradient(x - sw, y, x + sw, y);
  streak.addColorStop(0, "rgba(0,0,0,0)");
  streak.addColorStop(0.32, `${colorHex}44`);
  streak.addColorStop(0.5, "#FFFFFF");
  streak.addColorStop(0.68, `${colorHex}44`);
  streak.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = streak;
  ctx.beginPath();
  ctx.ellipse(x, y, sw, sh, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Chromatic shockwave ring (RGB split edge like cinema VFX!) */
function drawShockwaveRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  thickness: number,
  primaryHex: string,
  alpha: number
) {
  if (alpha <= 0.01 || radius <= 2) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  // Outer cyan chromatic fringe
  ctx.strokeStyle = "#38BDF8";
  ctx.globalAlpha = alpha * 0.45;
  ctx.lineWidth = thickness * 0.65;
  ctx.beginPath();
  ctx.arc(x, y, radius + 3.5, 0, Math.PI * 2);
  ctx.stroke();

  // Primary bright wave
  ctx.strokeStyle = primaryHex;
  ctx.globalAlpha = alpha * 0.9;
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Inner white hot crest
  ctx.strokeStyle = "#FFFFFF";
  ctx.globalAlpha = alpha * 0.72;
  ctx.lineWidth = Math.max(1.2, thickness * 0.35);
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1, radius - 2), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Volumetric god-rays fan rotating behind focal point */
function drawGodRays(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerRadius: number,
  rayCount: number,
  spin: number,
  colorHex: string,
  alpha: number
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(spin);
  for (let i = 0; i < rayCount; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / rayCount);
    const rg = ctx.createLinearGradient(0, 0, outerRadius, 0);
    rg.addColorStop(0, `${colorHex}AA`);
    rg.addColorStop(0.35, `${colorHex}28`);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg;
    const spread = 12 + (i % 3) * 7;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(outerRadius, -spread);
    ctx.lineTo(outerRadius, spread);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** Optical out-of-focus bokeh disc (realistic lens aperture ring) */
function drawBokehDisc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  colorHex: string,
  alpha: number
) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
  g.addColorStop(0, `${colorHex}18`);
  g.addColorStop(0.76, `${colorHex}35`);
  g.addColorStop(0.92, `${colorHex}AA`);
  g.addColorStop(1, `${colorHex}00`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Multi-octave crackling plasma lightning with white-hot core + atmospheric bloom */
function drawPlasmaLightning(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
  alpha: number,
  colorHex = "#38BDF8"
) {
  if (alpha <= 0.01) return;
  const pts: Array<[number, number]> = [[x1, y1]];
  const steps = 12;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const envelope = Math.sin(t * Math.PI);
    const j = (Math.sin(seed * 31.7 + i * 9.3) + Math.cos(seed * 13.1 + i * 17.7) * 0.5) * 28 * envelope;
    pts.push([lerp(x1, x2, t) + j, lerp(y1, y2, t) + (Math.sin(seed * 11 + i * 5) * 4)]);
  }
  pts.push([x2, y2]);

  const trace = () => {
    ctx.beginPath();
    pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  };

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 14;
  ctx.globalAlpha = alpha * 0.25;
  trace();
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.globalAlpha = alpha * 0.6;
  trace();
  ctx.stroke();

  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2.0;
  ctx.globalAlpha = alpha;
  trace();
  ctx.stroke();

  // Two secondary forks
  for (const forkIdx of [3, 6]) {
    const p = pts[forkIdx];
    const dir = Math.sin(seed * 7.3 + forkIdx) > 0 ? 1 : -1;
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = alpha * 0.65;
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(p[0] + dir * 24, p[1] + 22);
    ctx.lineTo(p[0] + dir * 48, p[1] + 54);
    ctx.stroke();
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 1.0;
    ctx.stroke();
  }
  ctx.restore();
}

/** Realistic luminous glossy kiss imprint overlay (adds authentic lipstick stamp texture!) */
function drawPhotorealKissStamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  alpha: number,
  glow = true
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (glow) {
    drawAnamorphicFlare(ctx, 0, 0, 44, "#FF2E63", alpha * 0.55, 2.2);
  }

  // Soft feather glow behind imprint
  ctx.globalAlpha = alpha;
  ctx.shadowColor = "rgba(225,29,72,0.85)";
  ctx.shadowBlur = 18;

  // Textured lipstick upper lip
  const ug = ctx.createLinearGradient(0, -22, 0, 2);
  ug.addColorStop(0, "rgba(255,65,112,0.92)");
  ug.addColorStop(0.55, "rgba(190,18,60,0.88)");
  ug.addColorStop(1, "rgba(110,8,35,0.65)");
  ctx.fillStyle = ug;
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.bezierCurveTo(-22, -17, -9, -24, -2.5, -14);
  ctx.quadraticCurveTo(0, -10, 2.5, -14);
  ctx.bezierCurveTo(9, -24, 22, -17, 34, 0);
  ctx.bezierCurveTo(16, -2, 6, 3, 0, 0.5);
  ctx.bezierCurveTo(-6, 3, -16, -2, -34, 0);
  ctx.closePath();
  ctx.fill();

  // Textured fuller lower lip
  const lg = ctx.createLinearGradient(0, 0, 0, 22);
  lg.addColorStop(0, "rgba(110,8,35,0.7)");
  lg.addColorStop(0.4, "rgba(244,63,94,0.92)");
  lg.addColorStop(1, "rgba(136,19,55,0.78)");
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.bezierCurveTo(-17, 3, -7, 1.5, 0, 2);
  ctx.bezierCurveTo(7, 1.5, 17, 3, 34, 0);
  ctx.bezierCurveTo(21, 20, 9, 23, 0, 21);
  ctx.bezierCurveTo(-9, 23, -21, 20, -34, 0);
  ctx.closePath();
  ctx.fill();

  // Wet lip-gloss specular streaks
  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = "rgba(255,228,236,0.85)";
  ctx.beginPath();
  ctx.ellipse(-8, 10.5, 7, 2.4, -0.2, 0, Math.PI * 2);
  ctx.ellipse(9, 11.5, 4, 1.7, 0.22, 0, Math.PI * 2);
  ctx.ellipse(-9, -10, 4.5, 1.4, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Subtle vertical lip texture creases
  ctx.strokeStyle = "rgba(255,190,210,0.22)";
  ctx.lineWidth = 0.8;
  for (let i = -20; i <= 20; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 3);
    ctx.quadraticCurveTo(i * 0.9, 11, i * 0.78, 16);
    ctx.stroke();
  }

  ctx.restore();
}

/** Realistic additive glowing ECG line */
function drawNeonEcg(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  progress: number,
  alpha: number,
  colorHex = "#FF2E63"
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const left = cx - width * 0.5;
  const endX = left + width * progress;
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(left, cy);
    const segs: Array<[number, number]> = [
      [0.24, 0],
      [0.32, -9],
      [0.38, 14],
      [0.46, -38],
      [0.54, 24],
      [0.62, -7],
      [0.7, 0],
      [1.0, 0],
    ];
    for (const [fx, fy] of segs) {
      const px = left + width * fx;
      if (px <= endX) ctx.lineTo(px, cy + fy);
      else {
        ctx.lineTo(endX, cy);
        break;
      }
    }
  };
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 7;
  ctx.globalAlpha = alpha * 0.38;
  trace();
  ctx.stroke();

  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2.1;
  ctx.globalAlpha = alpha * 0.95;
  trace();
  ctx.stroke();
  ctx.restore();
}

/** Soft billowing volumetric mist/smoke puff */
function drawMistPuff(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rgbaInner: string,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const mg = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
  mg.addColorStop(0, rgbaInner);
  mg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 4-point optical star flare */
function drawStarSpark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number,
  rot = 0
) {
  if (alpha <= 0.01 || r <= 0.5) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.16;
    const ang = (i * Math.PI) / 4;
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Curved velvet petal with specular edge highlight */
function drawVelvetPetal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rot: number,
  tilt: number,
  hueHex: string,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, Math.max(0.24, Math.abs(Math.cos(tilt))));
  const grad = ctx.createRadialGradient(-size * 0.25, -size * 0.22, size * 0.06, 0, 0, size);
  grad.addColorStop(0, "#FFE4EC");
  grad.addColorStop(0.26, hueHex);
  grad.addColorStop(0.8, "#7F0B2D");
  grad.addColorStop(1, "#2A030E");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.78);
  ctx.bezierCurveTo(size * 0.85, -size * 0.35, size * 0.68, size * 0.76, 0, size * 0.6);
  ctx.bezierCurveTo(-size * 0.68, size * 0.76, -size * 0.85, -size * 0.35, 0, -size * 0.78);
  ctx.fill();
  ctx.restore();
}

/* ==================== PARTICLES & PROJECTILES ==================== */
interface VfxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: "spark" | "petal" | "ember" | "shard" | "bokeh" | "mist" | "lantern" | "rain" | "trail";
  rot: number;
  vrot: number;
  tilt: number;
  prevX?: number;
  prevY?: number;
}

interface FireworkShell {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  shape: "chrysanthemum" | "willow" | "heart";
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

/* ==================== MAIN 60FPS HOLLYWOOD VFX ENGINE ==================== */
export function startGiftCinemaCanvas(
  canvas: HTMLCanvasElement,
  runtime: GiftCanvasRuntime,
  onComplete: () => void
): () => void {
  preloadGiftStudioSprites();
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    const t = window.setTimeout(onComplete, runtime.durationMs);
    return () => window.clearTimeout(t);
  }

  let rafId = 0;
  let stopped = false;
  let w = window.innerWidth;
  let h = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);

  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  const particles: VfxParticle[] = [];
  const shells: FireworkShell[] = [];
  const shockwaves: Shockwave[] = [];
  const trailPts: Array<{ x: number; y: number; life: number }> = [];

  let lastComboSeen = runtime.comboRef.current;
  let lastFrameMs = performance.now();
  const startMs = lastFrameMs;
  let nextShellMs = startMs + 220;
  let spawnTimer = 0;
  let rainTimer = 0;
  let emberTimer = 0;
  const flags = { hit: false, hit2: false, hit3: false, crack: false, open: false, clink: false };

  const addShockwave = (x: number, y: number, maxR: number, color: string, maxLife = 0.65) => {
    shockwaves.push({ x, y, r: 8, maxR, life: 0, maxLife, color });
  };

  const spawnBurst = (
    cx: number,
    cy: number,
    count: number,
    palette: string[],
    speedMin: number,
    speedMax: number,
    kind: VfxParticle["kind"] = "spark",
    sizeMin = 3,
    sizeMax = 8,
    lifeMin = 0.55,
    lifeMax = 1.35
  ) => {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.42;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      particles.push({
        x: cx,
        y: cy,
        prevX: cx,
        prevY: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0,
        maxLife: lifeMin + Math.random() * (lifeMax - lifeMin),
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        color: palette[Math.floor(Math.random() * palette.length)],
        kind,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
        tilt: Math.random() * Math.PI,
      });
    }
  };

  const spawnFireworkBurst = (sx: number, sy: number, color: string, shape: FireworkShell["shape"]) => {
    addShockwave(sx, sy, 145, color, 0.7);
    const count = shape === "heart" ? 64 : shape === "willow" ? 82 : 76;
    const palette = [color, "#FEF08A", "#FFFFFF", "#FB7185"];
    for (let i = 0; i < count; i++) {
      let vx = 0;
      let vy = 0;
      if (shape === "heart") {
        const a = (i / count) * Math.PI * 2;
        vx = 16 * Math.pow(Math.sin(a), 3) * (7.2 + Math.random() * 1.4);
        vy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * (7.2 + Math.random() * 1.4);
      } else {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
        const spd = shape === "willow" ? 65 + Math.random() * 120 : 95 + Math.random() * 195;
        vx = Math.cos(ang) * spd;
        vy = Math.sin(ang) * spd;
      }
      particles.push({
        x: sx,
        y: sy,
        prevX: sx,
        prevY: sy,
        vx,
        vy,
        life: 0,
        maxLife: shape === "willow" ? 2.1 + Math.random() * 0.9 : 1.25 + Math.random() * 0.65,
        size: shape === "willow" ? 2.8 + Math.random() * 2.5 : 3.4 + Math.random() * 3.8,
        color: palette[Math.floor(Math.random() * palette.length)],
        kind: "spark",
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 6,
        tilt: 0,
      });
    }
  };

  const launchShell = (minX = 0.14, maxX = 0.86, maxH = 0.36) => {
    const colors = ["#FDE047", "#FB7185", "#38BDF8", "#E879F9", "#34D399", "#FB923C"];
    const shapes: FireworkShell["shape"][] = ["chrysanthemum", "willow", "heart"];
    shells.push({
      x: w * (minX + Math.random() * (maxX - minX)),
      y: h + 16,
      vx: (Math.random() - 0.5) * 48,
      vy: -(h * (0.64 + Math.random() * 0.25)),
      targetY: h * (0.14 + Math.random() * maxH),
      color: colors[Math.floor(Math.random() * colors.length)],
      shape: shapes[Math.floor(Math.random() * shapes.length)],
    });
  };

  const renderFrame = (now: number) => {
    if (stopped) return;
    const dt = Math.min(0.05, Math.max(0.008, (now - lastFrameMs) / 1000));
    lastFrameMs = now;
    const elapsedMs = now - startMs;
    const t = clamp01(elapsedMs / runtime.durationMs);
    const { effectId, fxMode, target, senderOrigin, accentHex } = runtime;
    const tx = target.x;
    const ty = target.y;
    const tr = target.radius;
    const cx = w * 0.5;
    const cy = h * 0.44;
    const exitAlpha = t > 0.85 ? clamp01((1 - t) / 0.15) : 1;
    const spriteKey = getSpriteKeyForEffect(effectId);

    // Rapid combo tap injects fresh shockwave + additive sparks WITHOUT restarting scene!
    if (runtime.comboRef.current > lastComboSeen) {
      lastComboSeen = runtime.comboRef.current;
      const bx = fxMode === "quick" || fxMode === "spotlight" ? tx : cx;
      const by = fxMode === "quick" || fxMode === "spotlight" ? ty : cy;
      addShockwave(bx, by, tr * 2.8, accentHex, 0.55);
      spawnBurst(bx, by, 18, [accentHex, "#FEF08A", "#FFFFFF"], 65, 220, "spark", 3.5, 8.5, 0.42, 0.9);
    }

    ctx.clearRect(0, 0, w, h);

    // Micro camera shake on explosive / thunder / fire impacts
    let shakeX = 0;
    let shakeY = 0;
    if (!runtime.reducedMotion) {
      if (effectId === "angry_storm" && Math.sin(elapsedMs * 0.016) > 0.65) {
        shakeX = (Math.random() - 0.5) * 9;
        shakeY = (Math.random() - 0.5) * 7;
      } else if (effectId === "jealous_fire" && t > 0.12 && t < 0.85) {
        shakeX = (Math.random() - 0.5) * 2.6;
        shakeY = (Math.random() - 0.5) * 2.2;
      } else if (effectId === "broken_heart" && t > 0.32 && t < 0.46) {
        shakeX = (Math.random() - 0.5) * 8;
        shakeY = (Math.random() - 0.5) * 8;
      }
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);
    ctx.globalAlpha = exitAlpha;

    /* ========== VALUE-SCALED ATMOSPHERIC STAGE BACKDROP ========== */
    if (fxMode === "spotlight") {
      const sp = ctx.createRadialGradient(tx, ty, tr * 0.3, tx, ty, tr * 4.8);
      sp.addColorStop(0, `${accentHex}55`);
      sp.addColorStop(0.45, `${accentHex}20`);
      sp.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = sp;
      ctx.beginPath();
      ctx.arc(tx, ty, tr * 4.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (fxMode === "cinematic") {
      const cGrad = ctx.createRadialGradient(cx, cy, 45, cx, cy, Math.max(w, h) * 0.52);
      cGrad.addColorStop(0, `${accentHex}44`);
      cGrad.addColorStop(0.55, "rgba(10,5,16,0.58)");
      cGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = cGrad;
      ctx.fillRect(0, 0, w, h);
    } else if (fxMode === "premiere") {
      const pGrad = ctx.createRadialGradient(cx, cy * 0.88, 55, cx, cy, Math.max(w, h) * 0.82);
      pGrad.addColorStop(0, `${accentHex}52`);
      pGrad.addColorStop(0.5, "rgba(8,4,18,0.78)");
      pGrad.addColorStop(1, "rgba(3,2,7,0.92)");
      ctx.fillStyle = pGrad;
      ctx.fillRect(0, 0, w, h);
    }

    // Update & render glowing bezier trail ribbon for flying projectiles
    for (let i = trailPts.length - 1; i >= 0; i--) {
      trailPts[i].life += dt;
      if (trailPts[i].life > 0.36) trailPts.splice(i, 1);
    }
    if (trailPts.length > 1) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (let i = 1; i < trailPts.length; i++) {
        const a = trailPts[i - 1];
        const b = trailPts[i];
        const ta = (1 - b.life / 0.36) * exitAlpha;
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = (1 - b.life / 0.36) * 14;
        ctx.globalAlpha = ta * 0.45;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = (1 - b.life / 0.36) * 4;
        ctx.globalAlpha = ta * 0.85;
        ctx.stroke();
      }
      ctx.restore();
    }

    /* ========== 24 HOLLYWOOD VFX SEQUENCES (STUDIO TEXTURE + HEAVY ADDITIVE FX) ========== */
    switch (effectId) {
      /* 1. RED ROSE (5c) — Photoreal 3D Rose flies to DP, blooms w/ lens flare & petal burst */
      case "velvet_rose_mini": {
        const flyT = clamp01(t / 0.28);
        const rx = flyT < 1 ? quadBezier(senderOrigin.x, (senderOrigin.x + tx) * 0.5 - 48, tx, easeOutCubic(flyT)) : tx;
        const ry = flyT < 1 ? quadBezier(senderOrigin.y, Math.min(senderOrigin.y, ty) - 90, ty, easeOutCubic(flyT)) : ty;
        if (flyT < 1) trailPts.push({ x: rx, y: ry, life: 0 });
        if (flyT >= 1 && !flags.hit) {
          flags.hit = true;
          addShockwave(tx, ty, tr * 2.4, "#F43F5E", 0.65);
          spawnBurst(tx, ty, 12, ["#E11D48", "#FB7185", "#FDA4AF"], 35, 115, "petal", 7, 13, 0.9, 1.6);
          spawnBurst(tx, ty, 16, ["#FEF08A", "#FFFFFF", "#FB7185"], 55, 175, "spark", 3, 7, 0.45, 0.95);
        }
        const sz = tr * lerp(1.15, 2.75, easeOutBack(clamp01(t / 0.42)));
        drawAnamorphicFlare(ctx, rx, ry, sz * 0.48, "#E11D48", 0.62 * exitAlpha, 2.5);
        drawStudioTexture(ctx, "rose", rx, ry, sz, exitAlpha, (t - 0.28) * 0.28, 1, 1, "saturate(1.3) contrast(1.1)");
        break;
      }

      /* 2. SWEET HEART (5c) — Studio glow heart flies to DP, BEATS lub-dub + shockwaves + ECG */
      case "ruby_heart_mini": {
        const flyT = clamp01(t / 0.24);
        const hx = flyT < 1 ? quadBezier(senderOrigin.x, (senderOrigin.x + tx) * 0.5 + 42, tx, easeOutCubic(flyT)) : tx;
        const hy = flyT < 1 ? quadBezier(senderOrigin.y, Math.min(senderOrigin.y, ty) - 75, ty, easeOutCubic(flyT)) : ty;
        if (flyT < 1) trailPts.push({ x: hx, y: hy, life: 0 });
        const bp = ((elapsedMs - 340) % 680) / 680;
        const beat = flyT < 1 ? 0.72 + flyT * 0.28 : heartbeatScale(clamp01(bp));
        if (flyT >= 1) {
          drawShockwaveRing(ctx, tx, ty, tr * (0.85 + bp * 1.9), 3.2, "#FF2E63", (1 - bp) * 0.85 * exitAlpha);
          drawNeonEcg(ctx, tx, ty + tr * 0.82, tr * 2.9, clamp01((t - 0.22) / 0.55), exitAlpha * 0.92);
        }
        drawAnamorphicFlare(ctx, hx, hy, tr * 1.25 * beat, "#F43F5E", 0.72 * exitAlpha, 2.4);
        drawStudioTexture(ctx, "kiss", hx, hy, tr * 2.35 * beat, exitAlpha * 0.95, Math.sin(elapsedMs * 0.008) * 0.05, 1, 1, "saturate(1.35) brightness(1.12)");
        break;
      }

      /* 3. AIR KISS (10c) — Blazing trail -> Glossy kiss stamp + shockwave + anamorphic flare on DP! */
      case "air_kiss_mini": {
        const flyT = clamp01(t / 0.34);
        const lx = quadBezier(senderOrigin.x, lerp(senderOrigin.x, tx, 0.45) - 60, tx, easeOutCubic(flyT));
        const ly = quadBezier(senderOrigin.y, Math.min(senderOrigin.y, ty) - 96, ty, easeOutCubic(flyT));
        if (flyT < 1) {
          trailPts.push({ x: lx, y: ly, life: 0 });
          drawAnamorphicFlare(ctx, lx, ly, tr * 0.9, "#FF2E63", 0.65 * exitAlpha, 2.2);
          drawStudioTexture(ctx, "kiss", lx, ly, tr * lerp(1.1, 2.4, flyT), exitAlpha, Math.sin(flyT * Math.PI) * 0.14);
        } else {
          if (!flags.hit) {
            flags.hit = true;
            addShockwave(tx, ty, tr * 2.6, "#FF2E63", 0.7);
            spawnBurst(tx, ty, 24, ["#FF2E63", "#FDA4AF", "#FEF08A", "#FFFFFF"], 45, 175, "spark", 3.5, 9, 0.5, 1.05);
          }
          const st = clamp01((t - 0.34) / 0.66);
          const sc = st < 0.16 ? lerp(1.48, 0.98, easeOutCubic(st / 0.16)) : lerp(0.98, 1.08, easeInOutSine(st));
          drawPhotorealKissStamp(ctx, tx, ty, sc * (tr / 30), exitAlpha, true);
          drawAnamorphicFlare(ctx, tx, ty, tr * 1.15 * (1 - st * 0.5), "#FF2E63", (1 - st * 0.6) * 0.75 * exitAlpha, 2.9);
        }
        break;
      }

      /* 4. MISS YOU / RAIN DROP (10c) — Mist plume + reflective rain + glowing puddle ripples */
      case "rain_drop_mini": {
        drawMistPuff(ctx, tx, ty - tr * 1.55, tr * 1.7, "rgba(148,163,184,0.72)", exitAlpha * 0.85);
        drawStudioTexture(ctx, "rainHeart", tx, ty, tr * 2.15, exitAlpha * 0.82, 0, 1, 1, "brightness(1.12) saturate(1.2)");
        rainTimer += dt;
        if (rainTimer > 0.03) {
          rainTimer = 0;
          particles.push({
            x: tx + (Math.random() - 0.5) * tr * 2.1,
            y: ty - tr * 1.7,
            vx: -26,
            vy: 310 + Math.random() * 110,
            life: 0,
            maxLife: 0.55,
            size: 16 + Math.random() * 12,
            color: "#BAE6FD",
            kind: "rain",
            rot: 0,
            vrot: 0,
            tilt: 0,
          });
        }
        const rip = (elapsedMs % 750) / 750;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "#7DD3FC";
        ctx.globalAlpha = (1 - rip) * 0.78 * exitAlpha;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(tx, ty + tr * 0.92, tr * (0.4 + rip * 1.1), tr * (0.12 + rip * 0.28), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        break;
      }

      /* 5. BLUSH GLOW (19c) — Bokeh glow aura + shimmering studio kiss orb + sakura petals */
      case "couple_blush": {
        drawBokehDisc(ctx, tx - tr * 0.7, ty + tr * 0.1, tr * 0.95, "#FB7185", exitAlpha * 0.72);
        drawBokehDisc(ctx, tx + tr * 0.7, ty + tr * 0.1, tr * 0.95, "#F472B6", exitAlpha * 0.72);
        drawStudioTexture(ctx, "kiss", tx, ty, tr * 2.05, exitAlpha * 0.65, Math.sin(elapsedMs * 0.004) * 0.08);
        spawnTimer += dt;
        if (spawnTimer > 0.08) {
          spawnTimer = 0;
          particles.push({
            x: tx + (Math.random() - 0.5) * tr * 2.2,
            y: ty + tr * 0.4,
            vx: (Math.random() - 0.5) * 35,
            vy: -(40 + Math.random() * 55),
            life: 0,
            maxLife: 1.2,
            size: 7 + Math.random() * 5,
            color: "#FDA4AF",
            kind: "petal",
            rot: Math.random() * Math.PI * 2,
            vrot: 4,
            tilt: 0,
          });
        }
        break;
      }

      /* 6. SORRY POUT (29c) — Mist + iridescent rain heart + glowing drifting teardrops */
      case "pout_sorry": {
        drawMistPuff(ctx, tx, ty, tr * 1.9, "rgba(125,211,252,0.42)", exitAlpha * 0.78);
        drawStudioTexture(ctx, "rainHeart", tx, ty, tr * 2.4, exitAlpha * 0.92, Math.sin(elapsedMs * 0.006) * 0.06);
        drawAnamorphicFlare(ctx, tx, ty - tr * 0.2, tr * 0.9, "#7DD3FC", 0.55 * exitAlpha, 2.2);
        break;
      }

      /* 7. SAD RAIN (49c) — Heavy mist storm + streaking rain + glowing sapphire aura */
      case "sad_rain": {
        drawMistPuff(ctx, tx, ty - tr * 1.65, tr * 2.2, "rgba(71,85,105,0.88)", exitAlpha * 0.9);
        drawStudioTexture(ctx, "rainHeart", tx, ty, tr * 2.65, exitAlpha * 0.9, 0, 1, 1, "contrast(1.12) brightness(1.08)");
        rainTimer += dt;
        if (rainTimer > 0.018) {
          rainTimer = 0;
          for (let k = 0; k < 2; k++) {
            particles.push({
              x: tx + (Math.random() - 0.5) * tr * 2.8,
              y: ty - tr * 1.8,
              vx: -38,
              vy: 360 + Math.random() * 140,
              life: 0,
              maxLife: 0.58,
              size: 18 + Math.random() * 14,
              color: "#BAE6FD",
              kind: "rain",
              rot: 0,
              vrot: 0,
              tilt: 0,
            });
          }
        }
        break;
      }

      /* 8. HEARTBEAT PAIR (79c) — God rays + twin glowing flares + ECG + lub-dub studio crystal */
      case "heartbeat_pair": {
        const bp = ((elapsedMs - 260) % 660) / 660;
        const beat = heartbeatScale(clamp01(bp));
        drawGodRays(ctx, tx, ty, tr * 3.1, 10, elapsedMs * 0.0008, "#FB7185", 0.45 * exitAlpha);
        drawNeonEcg(ctx, tx, ty, tr * 4.4, clamp01(bp * 1.2), exitAlpha * 0.95, "#FF2E63");
        drawShockwaveRing(ctx, tx, ty, tr * (0.9 + bp * 2.2), 3.6, "#FB7185", (1 - bp) * 0.85 * exitAlpha);
        drawStudioTexture(ctx, "kiss", tx, ty, tr * 2.9 * beat, exitAlpha, 0, 1, 1, "saturate(1.38) brightness(1.14)");
        if (!flags.hit) {
          flags.hit = true;
          spawnBurst(tx, ty, 24, ["#FF2E63", "#FEF08A", "#FFFFFF"], 65, 195, "spark", 4, 8, 0.6, 1.15);
        }
        break;
      }

      /* 9. BROKEN HEART (99c) — Studio crystal heart + plasma fracture + chromatic explosion + shards */
      case "broken_heart": {
        const crackPhase = clamp01((t - 0.25) / 0.16);
        const split = easeOutCubic(clamp01((t - 0.34) / 0.56));
        drawAnamorphicFlare(ctx, tx, ty, tr * 1.6 * (crackPhase > 0 ? 1.25 : 0.8), "#38BDF8", 0.72 * exitAlpha, 3.0);
        if (split < 0.1) {
          drawStudioTexture(ctx, "rainHeart", tx, ty, tr * 2.9, exitAlpha);
        } else {
          // Split glowing texture halves drifting apart!
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, tx - split * 18, h);
          ctx.clip();
          drawStudioTexture(ctx, "rainHeart", tx - split * 26, ty + split * 12, tr * 2.9, exitAlpha, -split * 0.18);
          ctx.restore();
          ctx.save();
          ctx.beginPath();
          ctx.rect(tx + split * 18, 0, w, h);
          ctx.clip();
          drawStudioTexture(ctx, "rainHeart", tx + split * 26, ty + split * 12, tr * 2.9, exitAlpha, split * 0.18);
          ctx.restore();
        }
        if (crackPhase > 0 && split < 0.45) {
          drawPlasmaLightning(ctx, tx, ty - tr * 1.1, tx, ty + tr * 1.0, 2.7, exitAlpha, "#7DD3FC");
        }
        if (t > 0.32 && !flags.crack) {
          flags.crack = true;
          addShockwave(tx, ty, tr * 3.8, "#7DD3FC", 0.72);
          spawnBurst(tx, ty, 32, ["#E0F2FE", "#38BDF8", "#FFFFFF", "#FB7185"], 70, 240, "shard", 4.5, 11, 0.85, 1.65);
        }
        break;
      }

      /* 10. FLYING LIPS (149c) — 3 blazing kiss projectiles stamp photoreal lips + shockwaves on DP! */
      case "flying_lips": {
        const stamps = [
          { start: 0.0, ox: -tr * 0.5, oy: -tr * 0.35, s: 0.9, key: "hit" as const },
          { start: 0.22, ox: tr * 0.52, oy: -tr * 0.1, s: 0.96, key: "hit2" as const },
          { start: 0.42, ox: 0, oy: tr * 0.18, s: 1.22, key: "hit3" as const },
        ];
        stamps.forEach((st, idx) => {
          const lt = clamp01((t - st.start) / 0.26);
          const destX = tx + st.ox;
          const destY = ty + st.oy;
          const sx0 = idx === 0 ? w * 0.12 : idx === 1 ? w * 0.88 : cx;
          const sy0 = h * 0.74;
          if (t >= st.start && lt < 1) {
            const lx = quadBezier(sx0, (sx0 + destX) * 0.5, destX, easeOutCubic(lt));
            const ly = quadBezier(sy0, Math.min(sy0, destY) - 110, destY, easeOutCubic(lt));
            trailPts.push({ x: lx, y: ly, life: 0 });
            drawStudioTexture(ctx, "kiss", lx, ly, tr * 2.2 * st.s, exitAlpha);
          } else if (lt >= 1) {
            if (!flags[st.key]) {
              flags[st.key] = true;
              addShockwave(destX, destY, tr * 2.4, "#FF2E63", 0.58);
              spawnBurst(destX, destY, 18, ["#FF2E63", "#FEF08A", "#FFFFFF"], 45, 160, "spark", 3.5, 8.5, 0.5, 1.0);
            }
            drawPhotorealKissStamp(ctx, destX, destY, st.s * (tr / 29), exitAlpha, true);
          }
        });
        break;
      }

      /* 11. TEARS PILLOW (199c) — Dramatic indigo mist + studio heart + heavy rain + lens bokeh */
      case "tears_pillow": {
        drawMistPuff(ctx, tx, ty - tr * 1.4, tr * 3.0, "rgba(30,58,138,0.68)", exitAlpha * 0.85);
        drawBokehDisc(ctx, tx - tr * 1.5, ty + tr * 0.3, tr * 0.65, "#38BDF8", exitAlpha * 0.5);
        drawBokehDisc(ctx, tx + tr * 1.4, ty - tr * 0.2, tr * 0.55, "#818CF8", exitAlpha * 0.45);
        drawStudioTexture(ctx, "rainHeart", tx, ty, tr * 3.1, exitAlpha * 0.95);
        rainTimer += dt;
        if (rainTimer > 0.015) {
          rainTimer = 0;
          for (let k = 0; k < 2; k++) {
            particles.push({
              x: tx + (Math.random() - 0.5) * tr * 3.8,
              y: ty - tr * 2.0,
              vx: -46,
              vy: 390 + Math.random() * 140,
              life: 0,
              maxLife: 0.62,
              size: 20 + Math.random() * 16,
              color: "#7DD3FC",
              kind: "rain",
              rot: 0,
              vrot: 0,
              tilt: 0,
            });
          }
        }
        break;
      }

      /* 12. ANGRY STORM (299c) — Molten studio orb + multi-octave lightning strikes + explosion embers! */
      case "angry_storm": {
        const cloudY = ty - tr * 2.0;
        drawMistPuff(ctx, tx, cloudY, tr * 2.8, "rgba(15,23,42,0.92)", exitAlpha * 0.95);
        drawStudioTexture(ctx, "storm", tx, ty, tr * 3.15, exitAlpha, elapsedMs * 0.0007, 1, 1, "saturate(1.38) contrast(1.15)");
        const flash = Math.sin(elapsedMs * 0.016);
        if (flash > 0.42) {
          const fa = (flash - 0.42) * 1.72 * exitAlpha;
          drawPlasmaLightning(ctx, tx - 24, cloudY + 10, tx, ty, Math.floor(elapsedMs / 75), fa, "#FDE047");
          drawPlasmaLightning(ctx, tx + 28, cloudY + 16, tx + tr * 0.35, ty + 10, Math.floor(elapsedMs / 65) + 3, fa * 0.85, "#FB923C");
          drawAnamorphicFlare(ctx, tx, ty, tr * 2.0, "#FDE047", fa * 0.82, 3.6);
        }
        emberTimer += dt;
        if (emberTimer > 0.025) {
          emberTimer = 0;
          spawnBurst(tx, ty, 3, ["#EF4444", "#F97316", "#FDE047"], 65, 220, "ember", 3, 6.5, 0.55, 1.05);
        }
        break;
      }

      /* 13. SWEET KISS (399c) — sweeping studio lips + huge kiss seal + god rays + rose bokeh */
      case "sweet_kiss": {
        const ap = easeOutCubic(clamp01(t / 0.35));
        const sx = lerp(w * 0.1, tx, ap);
        const sy = lerp(h * 0.54, ty, ap);
        drawGodRays(ctx, tx, ty, tr * 3.8, 12, elapsedMs * 0.0007, "#FF2E63", ap * 0.45 * exitAlpha);
        drawStudioTexture(ctx, "kiss", sx, sy, tr * lerp(2.0, 3.6, ap), exitAlpha, Math.sin(elapsedMs * 0.004) * 0.08);
        if (ap >= 1) {
          if (!flags.hit) {
            flags.hit = true;
            addShockwave(tx, ty, tr * 3.6, "#FF2E63", 0.75);
            spawnBurst(tx, ty, 34, ["#FF2E63", "#FDE047", "#FDA4AF", "#FFFFFF"], 65, 240, "spark", 4, 9, 0.7, 1.35);
          }
          drawPhotorealKissStamp(ctx, tx, ty, 1.25 * (tr / 28), exitAlpha * 0.92, true);
        }
        break;
      }

      /* 14. ROSE SHOWER (499c) — Huge studio crimson rose + lush diagonal 3D petal storm + lens flare */
      case "rose_shower": {
        drawGodRays(ctx, tx, ty, tr * 4.2, 12, elapsedMs * 0.0005, "#FB7185", 0.42 * exitAlpha);
        drawStudioTexture(ctx, "rose", tx, ty, tr * 3.45, exitAlpha, Math.sin(elapsedMs * 0.0014) * 0.1, 1, 1, "saturate(1.35) brightness(1.1)");
        drawAnamorphicFlare(ctx, tx, ty - tr * 0.35, tr * 1.4, "#FB7185", 0.58 * exitAlpha, 3.0);
        spawnTimer += dt;
        if (spawnTimer > 0.025) {
          spawnTimer = 0;
          for (let k = 0; k < 3; k++) {
            particles.push({
              x: Math.random() * w,
              y: -18,
              vx: -38 + Math.random() * 76,
              vy: 95 + Math.random() * 110,
              life: 0,
              maxLife: 2.8 + Math.random() * 1.4,
              size: 8 + Math.random() * 10,
              color: Math.random() > 0.35 ? "#E11D48" : "#FB7185",
              kind: "petal",
              rot: Math.random() * Math.PI * 2,
              vrot: (Math.random() - 0.5) * 5.2,
              tilt: Math.random() * Math.PI,
            });
          }
        }
        break;
      }

      /* 15–20. MID-STAGE CINEMATIC SCENES (599–4,999c) — Studio Texture + Heavy Additive VFX */
      case "jealous_fire":
      case "warm_hug":
      case "love_letter":
      case "forehead_kiss":
      case "promise_ring":
      case "candle_dinner": {
        const enter = easeOutBack(clamp01(t / 0.22));
        const baseSz = Math.min(w * 0.72, h * 0.44, 340) * lerp(0.65, 1.04, enter);
        const spin = effectId === "promise_ring" ? elapsedMs * 0.0012 : Math.sin(elapsedMs * 0.0016) * 0.08;

        // Rotating volumetric god rays behind hero texture
        drawGodRays(ctx, cx, cy, baseSz * 1.15, effectId === "promise_ring" ? 16 : 12, elapsedMs * 0.0007, accentHex, 0.52 * exitAlpha);

        // Optical floating bokeh discs for depth of field
        for (let b = 0; b < 8; b++) {
          const bx = cx + Math.sin(elapsedMs * 0.0006 + b * 2.1) * baseSz * 0.85;
          const by = cy + Math.cos(elapsedMs * 0.0005 + b * 1.7) * baseSz * 0.58;
          drawBokehDisc(ctx, bx, by, 18 + (b % 4) * 11, b % 2 === 0 ? accentHex : "#FDE047", 0.36 * exitAlpha);
        }

        // Studio photorealistic hero sprite seamlessly screen-blended!
        const pulse = effectId === "jealous_fire" ? 1 + 0.06 * Math.sin(elapsedMs * 0.015) : 1 + 0.03 * Math.sin(elapsedMs * 0.004);
        drawStudioTexture(
          ctx,
          spriteKey,
          cx,
          cy,
          baseSz * pulse,
          exitAlpha,
          spin,
          1,
          1,
          "saturate(1.32) contrast(1.1) brightness(1.08)"
        );

        // Center anamorphic optical flare
        drawAnamorphicFlare(ctx, cx, cy - baseSz * 0.14, baseSz * 0.38, effectId === "promise_ring" ? "#BAE6FD" : accentHex, 0.72 * exitAlpha, 3.8);

        if (!flags.hit) {
          flags.hit = true;
          addShockwave(cx, cy, baseSz * 0.95, accentHex, 0.85);
          spawnBurst(cx, cy, 38, [accentHex, "#FEF08A", "#FFFFFF"], 75, 280, "spark", 4, 10, 0.7, 1.55);
        }

        // Effect-specific secondary physics
        if (effectId === "jealous_fire") {
          emberTimer += dt;
          if (emberTimer > 0.022) {
            emberTimer = 0;
            particles.push({
              x: cx + (Math.random() - 0.5) * baseSz * 0.95,
              y: cy + baseSz * 0.35,
              vx: (Math.random() - 0.5) * 90,
              vy: -(130 + Math.random() * 190),
              life: 0,
              maxLife: 1.2 + Math.random() * 0.9,
              size: 3.5 + Math.random() * 5.5,
              color: Math.random() > 0.4 ? "#FDE047" : "#F97316",
              kind: "ember",
              rot: 0,
              vrot: 0,
              tilt: 0,
            });
          }
          if (Math.sin(elapsedMs * 0.014) > 0.65) {
            drawPlasmaLightning(ctx, cx - baseSz * 0.4, cy - baseSz * 0.4, cx + baseSz * 0.25, cy + baseSz * 0.25, Math.floor(elapsedMs / 90), 0.75 * exitAlpha, "#F97316");
          }
        } else {
          spawnTimer += dt;
          if (spawnTimer > 0.05) {
            spawnTimer = 0;
            particles.push({
              x: cx + (Math.random() - 0.5) * w * 0.7,
              y: effectId === "love_letter" ? cy : -16,
              vx: (Math.random() - 0.5) * 65,
              vy: effectId === "love_letter" ? -(65 + Math.random() * 90) : 75 + Math.random() * 95,
              life: 0,
              maxLife: 2.2 + Math.random() * 1.1,
              size: 7 + Math.random() * 8,
              color: effectId === "promise_ring" ? "#7DD3FC" : accentHex,
              kind: effectId === "promise_ring" || effectId === "candle_dinner" ? "spark" : "petal",
              rot: Math.random() * Math.PI * 2,
              vrot: 4.5,
              tilt: Math.random() * Math.PI,
            });
          }
        }
        break;
      }

      /* 21–24. PANORAMIC PREMIERE FINALES (8,888–99,999c) — Full-Stage Studio Cinema + Fireworks + Lanterns! */
      case "couple_swing":
      case "honeymoon_yacht":
      case "proposal_fireworks":
      case "royal_wedding_palace": {
        const enter = easeOutCubic(clamp01(t / 0.2));
        const heroSz = Math.min(w * 0.88, h * 0.58, 460) * lerp(0.7, 1.06, enter);

        // Panoramic sweeping golden searchlights
        for (let b = 0; b < 4; b++) {
          const ang = -Math.PI * 0.5 + Math.sin(elapsedMs * 0.0014 + b * 1.4) * 0.55;
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.translate(w * (0.18 + b * 0.21), h);
          ctx.rotate(ang);
          const bg = ctx.createLinearGradient(0, 0, h * 0.95, 0);
          bg.addColorStop(0, `${accentHex}44`);
          bg.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(h * 0.95, -48);
          ctx.lineTo(h * 0.95, 48);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Giant god-ray halo behind centerpiece
        drawGodRays(ctx, cx, cy * 0.95, heroSz * 1.35, 18, elapsedMs * 0.00045, "#FDE047", 0.48 * exitAlpha);

        // Yacht glides horizontally across panoramic water!
        const hx = effectId === "honeymoon_yacht" ? lerp(w * 0.16, w * 0.84, easeInOutSine(t)) : cx;
        const hy = effectId === "couple_swing" ? cy + Math.sin(elapsedMs * 0.0022) * 18 : cy * 0.98;
        drawStudioTexture(
          ctx,
          spriteKey,
          hx,
          hy,
          heroSz,
          exitAlpha,
          effectId === "couple_swing" ? Math.sin(elapsedMs * 0.0022) * 0.08 : 0,
          1,
          1,
          "saturate(1.36) contrast(1.1) brightness(1.1)"
        );

        drawAnamorphicFlare(ctx, hx, hy - heroSz * 0.16, heroSz * 0.42, "#FEF08A", 0.78 * exitAlpha, 4.4);

        if (!flags.hit) {
          flags.hit = true;
          addShockwave(cx, cy, heroSz * 1.1, "#FDE047", 0.95);
        }

        // Continuous synchronized ballistic fireworks!
        if (now >= nextShellMs && t < 0.86) {
          launchShell(0.12, 0.88, 0.34);
          if (effectId === "proposal_fireworks" || effectId === "royal_wedding_palace") {
            launchShell(0.16, 0.84, 0.38);
          }
          nextShellMs = now + (effectId === "proposal_fireworks" ? 420 : 620) + Math.random() * 420;
        }

        // Rising golden sky lanterns + velvet petals
        spawnTimer += dt;
        if (spawnTimer > 0.055 && t < 0.88) {
          spawnTimer = 0;
          particles.push({
            x: Math.random() * w,
            y: h + 14,
            vx: (Math.random() - 0.5) * 32,
            vy: -(52 + Math.random() * 58),
            life: 0,
            maxLife: 4.2,
            size: 8 + Math.random() * 8,
            color: "#FDE047",
            kind: "lantern",
            rot: 0,
            vrot: 0,
            tilt: 0,
          });
          particles.push({
            x: Math.random() * w,
            y: -18,
            vx: -30 + Math.random() * 60,
            vy: 85 + Math.random() * 90,
            life: 0,
            maxLife: 3.0,
            size: 8 + Math.random() * 9,
            color: Math.random() > 0.4 ? "#FB7185" : "#FDE047",
            kind: "petal",
            rot: Math.random() * Math.PI * 2,
            vrot: 4.5,
            tilt: Math.random() * Math.PI,
          });
        }
        break;
      }
    }

    /* ========== SHOCKWAVES ========== */
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        shockwaves.splice(i, 1);
        continue;
      }
      const p = sw.life / sw.maxLife;
      drawShockwaveRing(ctx, sw.x, sw.y, lerp(10, sw.maxR, easeOutCubic(p)), lerp(6, 1.5, p), sw.color, (1 - p) * 0.9 * exitAlpha);
    }

    /* ========== FIREWORK ROCKETS ========== */
    for (let i = shells.length - 1; i >= 0; i--) {
      const sh = shells[i];
      const px = sh.x;
      const py = sh.y;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.vy += 125 * dt;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = sh.color;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(sh.x, sh.y);
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(sh.x, sh.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (sh.y <= sh.targetY || sh.vy >= -15) {
        spawnFireworkBurst(sh.x, sh.y, sh.color, sh.shape);
        shells.splice(i, 1);
      }
    }

    /* ========== PHYSICS PARTICLES (WITH MOTION STREAKS & ADDITIVE BLOOM!) ========== */
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      p.prevX = p.x;
      p.prevY = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      p.tilt += dt * 3.4;
      const pa = (1 - p.life / p.maxLife) * exitAlpha;

      if (p.kind === "rain") {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = pa * 0.85;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.vx * 0.048, p.y + p.size);
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === "petal") {
        p.vx += Math.sin(p.life * 4.5 + i) * 20 * dt;
        drawVelvetPetal(ctx, p.x, p.y, p.size, p.rot, p.tilt, p.color, pa);
      } else if (p.kind === "shard") {
        p.vy += 340 * dt;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = pa * 0.92;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.65, p.size * 0.85);
        ctx.lineTo(-p.size * 0.55, p.size * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.kind === "lantern") {
        drawAnamorphicFlare(ctx, p.x, p.y, p.size * 1.9, p.color, pa * 0.85, 1.5);
      } else if (p.kind === "ember") {
        p.vy -= 48 * dt;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.7;
        ctx.lineCap = "round";
        ctx.globalAlpha = pa;
        ctx.beginPath();
        ctx.moveTo(p.prevX, p.prevY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.restore();
      } else {
        // spark with crisp motion-blur streak + star glint
        p.vy += 105 * dt;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, p.size * 0.42);
        ctx.globalAlpha = pa * 0.72;
        ctx.beginPath();
        ctx.moveTo(p.prevX, p.prevY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.restore();
        drawStarSpark(ctx, p.x, p.y, p.size * 1.15, p.color, pa, p.rot);
      }
    }

    ctx.restore();

    if (elapsedMs >= runtime.durationMs) {
      stopped = true;
      window.removeEventListener("resize", resize);
      onComplete();
      return;
    }
    rafId = window.requestAnimationFrame(renderFrame);
  };

  rafId = window.requestAnimationFrame(renderFrame);

  return () => {
    stopped = true;
    window.cancelAnimationFrame(rafId);
    window.removeEventListener("resize", resize);
  };
}
