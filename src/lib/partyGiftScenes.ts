import type { PartyGiftEffectId, PartyGiftFxMode } from "../types/party";

export interface GiftSceneTarget {
  x: number;
  y: number;
  radius: number;
}

export interface GiftSceneRuntime {
  effectId: PartyGiftEffectId;
  fxMode: PartyGiftFxMode;
  durationMs: number;
  target: GiftSceneTarget;
  senderOrigin: { x: number; y: number };
  comboRef: { current: number };
  comboPulseAtRef: { current: number };
  accentHex: string;
  reducedMotion: boolean;
}

const TAU = Math.PI * 2;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  return 1 + (c1 + 1) * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const quad = (p0: number, p1: number, p2: number, t: number) => {
  const i = 1 - t;
  return i * i * p0 + 2 * i * t * p1 + t * t * p2;
};

/** Cardiac "lub-dub" pulse curve */
function lubDub(timeSec: number, hz = 1.35): number {
  const c = ((timeSec * hz) % 1 + 1) % 1;
  const d1 = (c - 0.13) / 0.048;
  const d2 = (c - 0.29) / 0.06;
  return 1 + Math.exp(-d1 * d1) * 0.2 + Math.exp(-d2 * d2) * 0.3;
}

/** Deterministic pseudo-random helper so frame shapes stay coherent */
function prand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/* ==================== SHARED HIGH-CRAFT VECTOR & LIGHTING PRIMITIVES ==================== */

function envelope(t: number, fadeIn = 0.08, fadeOut = 0.86): number {
  const i = clamp01(t / fadeIn);
  const o = 1 - clamp01((t - fadeOut) / (1 - fadeOut));
  return i * o;
}

function drawSoftGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  inner: string,
  mid: string,
  alpha = 1
) {
  if (r <= 1 || alpha <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, mid);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawSpotlightBeam(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  tx: number,
  ty: number,
  halfSpread: number,
  colorRgb: string,
  alpha: number
) {
  if (alpha <= 0.01) return;
  const dx = tx - ox;
  const dy = ty - oy;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const g = ctx.createLinearGradient(ox, oy, tx, ty);
  g.addColorStop(0, `rgba(${colorRgb}, ${alpha})`);
  g.addColorStop(0.65, `rgba(${colorRgb}, ${alpha * 0.25})`);
  g.addColorStop(1, `rgba(${colorRgb}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(tx + nx * halfSpread, ty + ny * halfSpread);
  ctx.lineTo(tx - nx * halfSpread, ty - ny * halfSpread);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHeartPath(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, r * 0.88);
  ctx.bezierCurveTo(-r * 1.18, r * 0.16, -r * 1.1, -r * 0.78, 0, -r * 0.24);
  ctx.bezierCurveTo(r * 1.1, -r * 0.78, r * 1.18, r * 0.16, 0, r * 0.88);
  ctx.closePath();
}

/** Realistic 3D-shaded glass ruby heart (multi-stop specular + inner subsurface rim) */
function drawGlassHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number,
  hue: "ruby" | "blush" | "ice" | "gold" = "ruby",
  rot = 0
) {
  if (r <= 1 || alpha <= 0.01) return;
  const palette =
    hue === "ice"
      ? { hi: "#E0F2FE", mid: "#38BDF8", lo: "#0369A1", rim: "#BAE6FD" }
      : hue === "gold"
        ? { hi: "#FEF3C7", mid: "#F59E0B", lo: "#92400E", rim: "#FDE68A" }
        : hue === "blush"
          ? { hi: "#FCE7F3", mid: "#F472B6", lo: "#9D174D", rim: "#FBCFE8" }
          : { hi: "#FFE4E6", mid: "#E11D48", lo: "#7F0D2A", rim: "#FDA4AF" };

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;

  // Soft back ambient bloom
  ctx.shadowColor = palette.mid;
  ctx.shadowBlur = r * 0.7;
  drawHeartPath(ctx, r);
  const body = ctx.createRadialGradient(-r * 0.28, -r * 0.32, r * 0.08, 0, r * 0.15, r * 1.15);
  body.addColorStop(0, palette.hi);
  body.addColorStop(0.28, palette.mid);
  body.addColorStop(0.82, palette.lo);
  body.addColorStop(1, "#2A0610");
  ctx.fillStyle = body;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Inner glass rim highlight
  ctx.strokeStyle = palette.rim;
  ctx.lineWidth = Math.max(1, r * 0.045);
  ctx.globalAlpha = alpha * 0.55;
  drawHeartPath(ctx, r * 0.94);
  ctx.stroke();

  // Left-lobe curved liquid specular reflection
  ctx.globalAlpha = alpha * 0.85;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.ellipse(-r * 0.36, -r * 0.26, r * 0.22, r * 0.11, -0.58, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = alpha * 0.45;
  ctx.beginPath();
  ctx.ellipse(r * 0.34, -r * 0.2, r * 0.12, r * 0.06, 0.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Realistic curved 3D satin rose petal with vein crease & lighting */
function drawVelvetPetal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rot: number,
  flipCos: number,
  colorDark: string,
  colorBright: string,
  alpha: number
) {
  if (alpha <= 0.01 || size <= 1) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(Math.max(0.14, Math.abs(flipCos)), 1);
  ctx.globalAlpha = alpha;

  const g = ctx.createLinearGradient(-size * 0.5, -size, size * 0.5, size);
  g.addColorStop(0, flipCos >= 0 ? colorBright : colorDark);
  g.addColorStop(0.55, flipCos >= 0 ? colorDark : colorBright);
  g.addColorStop(1, "#3A0412");

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.95);
  ctx.bezierCurveTo(-size * 0.95, size * 0.35, -size * 0.95, -size * 0.85, -size * 0.14, -size * 0.88);
  ctx.quadraticCurveTo(0, -size * 0.62, size * 0.14, -size * 0.88);
  ctx.bezierCurveTo(size * 0.95, -size * 0.85, size * 0.95, size * 0.35, 0, size * 0.95);
  ctx.closePath();
  ctx.fill();

  // Subtle silk edge shimmer
  ctx.strokeStyle = "rgba(255, 195, 208, 0.35)";
  ctx.lineWidth = Math.max(0.6, size * 0.05);
  ctx.stroke();

  // Center petal fold crease
  ctx.strokeStyle = "rgba(65, 4, 18, 0.28)";
  ctx.beginPath();
  ctx.moveTo(0, size * 0.72);
  ctx.quadraticCurveTo(size * 0.08, 0, 0, -size * 0.52);
  ctx.stroke();
  ctx.restore();
}

/** Realistic sculpted crimson velvet rose head on curved stem */
function drawFullRoseStem(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rot: number,
  bloom01: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  // Curved green stem
  const stemG = ctx.createLinearGradient(-4, 10, 4, 86);
  stemG.addColorStop(0, "#14532D");
  stemG.addColorStop(0.5, "#16A34A");
  stemG.addColorStop(1, "#052E16");
  ctx.strokeStyle = stemG;
  ctx.lineWidth = 4.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.quadraticCurveTo(-8, 46, 5, 86);
  ctx.stroke();

  // Two glossy emerald leaves
  const drawLeaf = (lx: number, ly: number, dir: number, lrot: number) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(lrot);
    const lg = ctx.createLinearGradient(0, -8, dir * 28, 6);
    lg.addColorStop(0, "#15803D");
    lg.addColorStop(0.6, "#22C55E");
    lg.addColorStop(1, "#052E16");
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(dir * 16, -12, dir * 29, 0);
    ctx.quadraticCurveTo(dir * 15, 11, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(187, 247, 208, 0.35)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(dir * 22, -1);
    ctx.stroke();
    ctx.restore();
  };
  drawLeaf(-3, 42, -1, -0.35);
  drawLeaf(2, 58, 1, 0.25);

  // Calyx base
  ctx.fillStyle = "#166534";
  ctx.beginPath();
  ctx.moveTo(-10, 12);
  ctx.quadraticCurveTo(0, 22, 10, 12);
  ctx.quadraticCurveTo(0, 4, -10, 12);
  ctx.fill();

  // Layered spiral velvet rose petals opening smoothly with bloom01
  const open = 0.55 + bloom01 * 0.65;
  const rings = [
    { count: 6, dist: 16 * open, sz: 16, c1: "#9F1239", c2: "#E11D48" },
    { count: 5, dist: 10 * open, sz: 13.5, c1: "#BE123C", c2: "#FB7185" },
    { count: 4, dist: 4.5 * open, sz: 10.5, c1: "#881337", c2: "#F43F5E" },
  ];
  rings.forEach((ring, ri) => {
    for (let i = 0; i < ring.count; i++) {
      const a = (i / ring.count) * TAU + ri * 0.65 + bloom01 * 0.3;
      const px = Math.cos(a) * ring.dist * 0.9;
      const py = Math.sin(a) * ring.dist * 0.52 - ri * 2.2;
      drawVelvetPetal(ctx, px, py, ring.sz, a + Math.PI / 2, 0.92, ring.c1, ring.c2, 0.96);
    }
  });
  // Tight silky crimson bud center
  const center = ctx.createRadialGradient(-2, -4, 1, 0, -2, 8);
  center.addColorStop(0, "#FDA4AF");
  center.addColorStop(0.5, "#BE123C");
  center.addColorStop(1, "#4C0519");
  ctx.fillStyle = center;
  ctx.beginPath();
  ctx.arc(0, -3, 7.2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Realistic glossy crimson lipstick lip-print stamp (cupid bow + silky grooves + liquid highlight) */
function drawGlossyLips(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  rot: number,
  alpha: number,
  glossPhase = 0
) {
  if (w <= 2 || alpha <= 0.01) return;
  const h = w * 0.58;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;

  // Soft warm bloom behind lips
  ctx.shadowColor = "rgba(225, 29, 72, 0.65)";
  ctx.shadowBlur = w * 0.3;

  // Upper lip with distinct Cupid's bow
  const upG = ctx.createLinearGradient(0, -h, 0, 0);
  upG.addColorStop(0, "#FB7185");
  upG.addColorStop(0.32, "#E11D48");
  upG.addColorStop(0.85, "#881337");
  upG.addColorStop(1, "#4C0519");
  ctx.fillStyle = upG;
  ctx.beginPath();
  ctx.moveTo(-w * 0.52, h * 0.02);
  ctx.bezierCurveTo(-w * 0.36, -h * 0.42, -w * 0.14, -h * 0.62, -w * 0.05, -h * 0.36);
  ctx.quadraticCurveTo(0, -h * 0.25, w * 0.05, -h * 0.36);
  ctx.bezierCurveTo(w * 0.14, -h * 0.62, w * 0.36, -h * 0.42, w * 0.52, h * 0.02);
  ctx.quadraticCurveTo(w * 0.18, -h * 0.06, 0, h * 0.03);
  ctx.quadraticCurveTo(-w * 0.18, -h * 0.06, -w * 0.52, h * 0.02);
  ctx.closePath();
  ctx.fill();

  // Lower fuller plump lip
  const lowG = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  lowG.addColorStop(0, "#4C0519");
  lowG.addColorStop(0.28, "#E11D48");
  lowG.addColorStop(0.7, "#F43F5E");
  lowG.addColorStop(1, "#9F1239");
  ctx.fillStyle = lowG;
  ctx.beginPath();
  ctx.moveTo(-w * 0.48, h * 0.08);
  ctx.quadraticCurveTo(-w * 0.15, h * 0.15, 0, h * 0.1);
  ctx.quadraticCurveTo(w * 0.15, h * 0.15, w * 0.48, h * 0.08);
  ctx.bezierCurveTo(w * 0.38, h * 0.58, w * 0.14, h * 0.68, 0, h * 0.64);
  ctx.bezierCurveTo(-w * 0.14, h * 0.68, -w * 0.38, h * 0.58, -w * 0.48, h * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;

  // Natural silk lip creases
  ctx.strokeStyle = "rgba(88, 6, 30, 0.35)";
  ctx.lineWidth = Math.max(0.7, w * 0.012);
  for (let i = -4; i <= 4; i++) {
    const lx = i * w * 0.085;
    ctx.beginPath();
    ctx.moveTo(lx, h * 0.15);
    ctx.quadraticCurveTo(lx * 0.9, h * 0.36, lx * 0.85, h * 0.5 - Math.abs(i) * h * 0.03);
    ctx.stroke();
  }

  // Animated liquid specular gloss sweep
  const gx = lerp(-w * 0.24, w * 0.24, 0.5 + 0.5 * Math.sin(glossPhase));
  ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
  ctx.beginPath();
  ctx.ellipse(gx, h * 0.34, w * 0.15, h * 0.085, -0.08, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.beginPath();
  ctx.ellipse(-w * 0.14, -h * 0.26, w * 0.075, h * 0.045, -0.35, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Realistic flapping butterfly */
function drawButterfly(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  flap01: number,
  angle: number,
  colorA: string,
  colorB: string,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  const wingScaleX = 0.28 + 0.72 * Math.abs(flap01);

  [-1, 1].forEach((side) => {
    ctx.save();
    ctx.scale(side * wingScaleX, 1);
    const wg = ctx.createRadialGradient(size * 0.35, -size * 0.25, 1, size * 0.45, 0, size * 1.15);
    wg.addColorStop(0, "#FFFFFF");
    wg.addColorStop(0.28, colorA);
    wg.addColorStop(1, colorB);
    ctx.fillStyle = wg;
    ctx.shadowColor = colorA;
    ctx.shadowBlur = size * 0.4;
    // Upper wing
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(size * 0.4, -size * 1.05, size * 1.25, -size * 0.85, size * 0.9, -size * 0.08);
    ctx.quadraticCurveTo(size * 0.4, size * 0.08, 0, 0);
    ctx.fill();
    // Lower wing
    ctx.beginPath();
    ctx.moveTo(0, size * 0.05);
    ctx.bezierCurveTo(size * 0.65, size * 0.05, size * 0.85, size * 0.75, size * 0.22, size * 0.82);
    ctx.quadraticCurveTo(0, size * 0.5, 0, size * 0.05);
    ctx.fill();
    ctx.restore();
  });

  // Body
  ctx.fillStyle = "#FEF3C7";
  ctx.beginPath();
  ctx.ellipse(0, size * 0.1, size * 0.08, size * 0.38, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Realistic dark brooding volumetric storm cloud bank */
function drawStormCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha: number,
  tint: "slate" | "crimson" | "mist" = "slate"
) {
  const puffs = [
    { ox: -0.34, oy: 0.08, rx: 0.26, ry: 0.46 },
    { ox: -0.15, oy: -0.16, rx: 0.3, ry: 0.6 },
    { ox: 0.1, oy: -0.2, rx: 0.32, ry: 0.62 },
    { ox: 0.34, oy: 0.04, rx: 0.25, ry: 0.48 },
    { ox: 0, oy: 0.14, rx: 0.44, ry: 0.4 },
  ];
  const colTop =
    tint === "crimson" ? "#451A1F" : tint === "mist" ? "#94A3B8" : "#334155";
  const colBot =
    tint === "crimson" ? "#1C080A" : tint === "mist" ? "#475569" : "#0F172A";
  ctx.save();
  ctx.globalAlpha = alpha;
  for (const p of puffs) {
    const px = x + p.ox * w;
    const py = y + p.oy * h;
    const r = Math.max(p.rx * w, p.ry * h);
    const g = ctx.createRadialGradient(px - r * 0.15, py - r * 0.28, r * 0.08, px, py + r * 0.1, r);
    g.addColorStop(0, colTop);
    g.addColorStop(0.62, colBot);
    g.addColorStop(1, "rgba(15,23,42,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(px, py, p.rx * w * 1.15, p.ry * h * 1.15, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** Realistic jagged multi-branch lightning strike */
function drawLightningBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
  colorGlow: string,
  alpha: number,
  width = 3.2
) {
  if (alpha <= 0.02) return;
  const segs = 12;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const spread = i === 0 || i === segs ? 0 : (1 - Math.abs(f - 0.5) * 1.3) * 44;
    const jx = (prand(seed * 31 + i * 7.3) - 0.5) * spread;
    pts.push([lerp(x1, x2, f) + jx, lerp(y1, y2, f)]);
  }

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const strokePts = (lw: number, col: string, a: number) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.globalAlpha = a;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();
  };
  strokePts(width * 5.2, colorGlow, alpha * 0.25);
  strokePts(width * 2.2, colorGlow, alpha * 0.65);
  strokePts(width, "#FFFFFF", alpha);

  // Side branches
  for (let b = 3; b < segs - 2; b += 3) {
    const [bx, by] = pts[b];
    const dir = prand(seed * 19 + b) > 0.5 ? 1 : -1;
    const ex = bx + dir * (28 + prand(seed + b * 2.1) * 34);
    const ey = by + 32 + prand(seed + b * 3.7) * 38;
    ctx.strokeStyle = colorGlow;
    ctx.lineWidth = width * 0.7;
    ctx.globalAlpha = alpha * 0.7;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo((bx + ex) * 0.5 + dir * 10, (by + ey) * 0.5 - 4);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }
  ctx.restore();
}

/** Realistic faceted brilliant-cut diamond ring with rotating metallic gold band & prism fire */
function drawDiamondRing3D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rotY: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;

  const bandRx = size * 0.42;
  const bandRy = size * 0.38;
  const tilt = Math.sin(rotY * 0.7) * 0.08;
  ctx.rotate(tilt);

  // Back arc of platinum/gold ring band
  const bandG = ctx.createLinearGradient(-bandRx, -bandRy, bandRx, bandRy);
  bandG.addColorStop(0, "#B45309");
  bandG.addColorStop(0.28, "#FDE68A");
  bandG.addColorStop(0.55, "#F59E0B");
  bandG.addColorStop(0.82, "#FEF3C7");
  bandG.addColorStop(1, "#92400E");

  ctx.strokeStyle = bandG;
  ctx.lineWidth = Math.max(4, size * 0.11);
  ctx.beginPath();
  ctx.ellipse(0, size * 0.16, bandRx, bandRy, 0, 0, TAU);
  ctx.stroke();

  // Inner metallic shadow bevel
  ctx.strokeStyle = "rgba(120, 53, 15, 0.5)";
  ctx.lineWidth = Math.max(1.5, size * 0.025);
  ctx.beginPath();
  ctx.ellipse(0, size * 0.16, bandRx * 0.87, bandRy * 0.87, 0, 0, TAU);
  ctx.stroke();

  // 4 metallic prongs holding the solitaire
  const dy = -size * 0.36;
  ctx.strokeStyle = "#FEF3C7";
  ctx.lineWidth = Math.max(2, size * 0.036);
  [-0.17, -0.06, 0.06, 0.17].forEach((px) => {
    ctx.beginPath();
    ctx.moveTo(px * size * 0.55, -size * 0.2);
    ctx.lineTo(px * size, dy);
    ctx.stroke();
  });

  // Brilliant-cut diamond crown + pavilion
  const dw = size * (0.34 + 0.04 * Math.cos(rotY * 2));
  const topY = dy - size * 0.2;
  const girdleY = dy - size * 0.05;
  const tipY = dy + size * 0.14;

  // Back pavilion glow
  drawSoftGlow(ctx, 0, girdleY, size * 0.72, "rgba(255,255,255,0.65)", "rgba(125,211,252,0.22)", alpha * 0.75);

  const f1 = Math.sin(rotY * 3.1) > 0 ? "#E0F2FE" : "#FFFFFF";
  const f2 = Math.cos(rotY * 2.7) > 0 ? "#F0ABFC" : "#BAE6FD";
  const f3 = Math.sin(rotY * 2.3 + 1) > 0 ? "#7DD3FC" : "#F8FAFC";

  // Facets
  const facets: Array<{ pts: Array<[number, number]>; fill: string }> = [
    { pts: [[-dw * 0.58, topY], [dw * 0.58, topY], [dw * 0.9, girdleY], [-dw * 0.9, girdleY]], fill: f1 },
    { pts: [[-dw * 0.58, topY], [0, girdleY], [-dw * 0.9, girdleY]], fill: f2 },
    { pts: [[dw * 0.58, topY], [dw * 0.9, girdleY], [0, girdleY]], fill: f3 },
    { pts: [[-dw * 0.9, girdleY], [0, girdleY], [0, tipY]], fill: "#93C5FD" },
    { pts: [[dw * 0.9, girdleY], [0, tipY], [0, girdleY]], fill: "#F0F9FF" },
    { pts: [[-dw * 0.3, topY], [dw * 0.3, topY], [0, girdleY]], fill: "#FFFFFF" },
  ];
  facets.forEach((f) => {
    ctx.fillStyle = f.fill;
    ctx.beginPath();
    f.pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(186, 230, 253, 0.8)";
    ctx.lineWidth = 0.8;
    ctx.stroke();
  });

  // Crisp rainbow chromatic star glint on crown
  const glintA = 0.5 + 0.5 * Math.sin(rotY * 5.2);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.translate(-dw * 0.22, topY + size * 0.04);
  ctx.rotate(rotY * 0.8);
  const gr = size * (0.18 + glintA * 0.16);
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-gr, 0);
  ctx.lineTo(gr, 0);
  ctx.moveTo(0, -gr);
  ctx.lineTo(0, gr);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/** Realistic 4-point star glint */
function drawStarGlint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number
) {
  if (r <= 0.5 || alpha <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.18;
    const a = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Realistic floating glowing sky lantern */
function drawSkyLantern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  sway: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway);
  ctx.globalAlpha = alpha;
  drawSoftGlow(ctx, 0, 0, s * 2.1, "rgba(254, 243, 199, 0.45)", "rgba(245, 158, 11, 0.15)", alpha * 0.8);
  const lg = ctx.createRadialGradient(0, s * 0.25, s * 0.1, 0, -s * 0.1, s * 1.1);
  lg.addColorStop(0, "#FFFFFF");
  lg.addColorStop(0.32, "#FDE68A");
  lg.addColorStop(0.75, "#F97316");
  lg.addColorStop(1, "#9A3412");
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(-s * 0.46, s * 0.56);
  ctx.quadraticCurveTo(-s * 0.68, -s * 0.2, -s * 0.38, -s * 0.64);
  ctx.lineTo(s * 0.38, -s * 0.64);
  ctx.quadraticCurveTo(s * 0.68, -s * 0.2, s * 0.46, s * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Realistic soaring white dove silhouette */
function drawDove(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  flap: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#FFFBEB";
  ctx.shadowColor = "rgba(254, 243, 199, 0.7)";
  ctx.shadowBlur = s * 0.8;
  const wy = Math.sin(flap) * s * 0.9;
  ctx.beginPath();
  ctx.moveTo(-s * 0.95, wy);
  ctx.quadraticCurveTo(-s * 0.35, -s * 0.45 + wy * 0.4, 0, 0);
  ctx.quadraticCurveTo(s * 0.35, -s * 0.45 + wy * 0.4, s * 0.95, wy);
  ctx.quadraticCurveTo(s * 0.32, s * 0.12, 0, s * 0.26);
  ctx.quadraticCurveTo(-s * 0.32, s * 0.12, -s * 0.95, wy);
  ctx.fill();
  ctx.restore();
}

/** Realistic glowing wax-sealed parchment envelope with 3D flap fold */
function drawLoveEnvelope(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  open01: number,
  alpha: number
) {
  const h = w * 0.66;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;

  // Drop shadow
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = w * 0.22;
  ctx.shadowOffsetY = w * 0.08;

  // Back parchment body
  const bg = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  bg.addColorStop(0, "#FFFBEB");
  bg.addColorStop(0.55, "#FEF3C7");
  bg.addColorStop(1, "#E7D5B4");
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 8);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Rising glowing vow letter inside when flap opens!
  if (open01 > 0.15) {
    const rise = clamp01((open01 - 0.15) / 0.85);
    const ly = -h * 0.18 - rise * h * 0.72;
    ctx.save();
    const cardG = ctx.createLinearGradient(0, ly - h * 0.4, 0, ly + h * 0.3);
    cardG.addColorStop(0, "#FFFFFF");
    cardG.addColorStop(1, "#FCE7F3");
    ctx.fillStyle = cardG;
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-w * 0.42, ly - h * 0.35, w * 0.84, h * 0.72, 6);
    ctx.fill();
    ctx.stroke();
    // Tiny golden heart seal on card
    drawGlassHeart(ctx, 0, ly - h * 0.02, w * 0.11, rise, "ruby");
    ctx.restore();
  }

  // Front envelope side & bottom folds
  ctx.fillStyle = "#F5E6C8";
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(0, h * 0.06);
  ctx.lineTo(-w / 2, h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w / 2, -h / 2);
  ctx.lineTo(0, h * 0.06);
  ctx.lineTo(w / 2, h / 2);
  ctx.closePath();
  ctx.fill();

  const botG = ctx.createLinearGradient(0, 0, 0, h / 2);
  botG.addColorStop(0, "#FDF6E7");
  botG.addColorStop(1, "#E5CFA8");
  ctx.fillStyle = botG;
  ctx.beginPath();
  ctx.moveTo(-w / 2, h / 2);
  ctx.lineTo(0, -h * 0.04);
  ctx.lineTo(w / 2, h / 2);
  ctx.closePath();
  ctx.fill();

  // Animated 3D hinged top flap
  const flapScaleY = Math.cos(open01 * Math.PI);
  ctx.save();
  ctx.translate(0, -h / 2);
  ctx.scale(1, flapScaleY);
  const flapG = ctx.createLinearGradient(0, 0, 0, h * 0.56);
  flapG.addColorStop(0, flapScaleY >= 0 ? "#FFF7E6" : "#E8D2AB");
  flapG.addColorStop(1, "#DFC59B");
  ctx.fillStyle = flapG;
  ctx.strokeStyle = "rgba(180, 130, 70, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  ctx.lineTo(0, h * 0.56);
  ctx.lineTo(w / 2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Crimson wax seal (cracks & fades when opened)
  if (open01 < 0.38) {
    const sealA = 1 - open01 / 0.38;
    ctx.save();
    ctx.globalAlpha = alpha * sealA;
    const sg = ctx.createRadialGradient(-3, -3, 2, 0, 0, w * 0.11);
    sg.addColorStop(0, "#F43F5E");
    sg.addColorStop(0.7, "#9F1239");
    sg.addColorStop(1, "#4C0519");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, h * 0.04, w * 0.105, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(254, 205, 211, 0.5)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/* ==================== MAIN 24-SCENE REAL-TIME CHOREOGRAPHY ENGINE ==================== */

interface ActivePetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  spin: number;
  flip: number;
  flipSpeed: number;
  c1: string;
  c2: string;
  alpha: number;
  swayPhase: number;
}

interface ActiveStreak {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  w: number;
  layer: number;
  alpha: number;
}

interface ActiveRipple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  color: string;
}

interface ActiveShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  sz: number;
  alpha: number;
}

interface ActiveSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  r: number;
  color: string;
}

/**
 * 24-Scene Cinema Gift Choreography Engine (Zero static JPGs · Zero generic firework blobs).
 * Each effectId renders its own unmistakable physical story, lighting, trajectory, and mood.
 */
export function startGiftSceneCanvas(
  canvas: HTMLCanvasElement,
  runtime: GiftSceneRuntime,
  onComplete: () => void
): () => void {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) {
    onComplete();
    return () => {};
  }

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

  const { effectId, target, senderOrigin, durationMs, reducedMotion } = runtime;
  const startMs = performance.now();
  let lastMs = startMs;
  let rafId = 0;
  let stopped = false;

  // Stateful physics pools (only allocated for the active effect!)
  const petals: ActivePetal[] = [];
  const streaks: ActiveStreak[] = [];
  const ripples: ActiveRipple[] = [];
  const shards: ActiveShard[] = [];
  const sparks: ActiveSpark[] = [];
  let triggeredCrack = false;
  let nextStrikeIdx = 0;
  let shakeAmp = 0;
  let flashAlpha = 0;
  let flashColor = "#FFFFFF";
  let roseShedDone = false;

  const spawnPetal = (x: number, y: number, vx: number, vy: number, sz = 9, blush = false) => {
    const r = Math.random();
    petals.push({
      x,
      y,
      vx,
      vy,
      size: sz + Math.random() * sz * 0.65,
      rot: Math.random() * TAU,
      spin: (Math.random() - 0.5) * 3.8,
      flip: Math.random() * TAU,
      flipSpeed: 2.2 + Math.random() * 2.8,
      c1: blush ? (r > 0.5 ? "#DB2777" : "#F472B6") : r > 0.5 ? "#9F1239" : "#BE123C",
      c2: blush ? (r > 0.5 ? "#FBCFE8" : "#FCE7F3") : r > 0.5 ? "#F43F5E" : "#FB7185",
      alpha: 0.92,
      swayPhase: Math.random() * TAU,
    });
  };

  // Pre-seed rain streaks for rain effects
  if (effectId === "tears_pillow" || effectId === "sad_rain") {
    const count = effectId === "tears_pillow" ? 78 : 26;
    const areaW = effectId === "tears_pillow" ? w : target.radius * 3.4;
    const startX = effectId === "tears_pillow" ? 0 : target.x - areaW / 2;
    const startY = effectId === "tears_pillow" ? -h * 0.2 : target.y - target.radius * 2.4;
    for (let i = 0; i < count; i++) {
      const layer = i % 3;
      streaks.push({
        x: startX + Math.random() * areaW,
        y: startY + Math.random() * (effectId === "tears_pillow" ? h : target.radius * 3.2),
        vx: -55 - layer * 28,
        vy: 380 + layer * 185,
        len: 16 + layer * 12,
        w: 0.9 + layer * 0.55,
        layer,
        alpha: 0.28 + layer * 0.22,
      });
    }
  }

  // Pre-seed rose storm petals sweeping diagonally across the room
  if (effectId === "rose_shower") {
    for (let i = 0; i < 62; i++) {
      spawnPetal(
        -w * 0.2 + Math.random() * w * 1.15,
        -h * 0.4 + Math.random() * h * 0.85,
        75 + Math.random() * 145,
        70 + Math.random() * 110,
        10,
        false
      );
    }
  }

  const renderFrame = (now: number) => {
    if (stopped) return;
    const dt = Math.min(0.05, Math.max(0.008, (now - lastMs) / 1000));
    lastMs = now;
    const elapsedMs = now - startMs;
    const timeSec = elapsedMs / 1000;
    const t = clamp01(elapsedMs / durationMs);
    const env = envelope(t, 0.06, 0.84);

    // Non-restarting combo pulse
    const comboAge = (now - runtime.comboPulseAtRef.current) / 1000;
    const comboPulse = comboAge >= 0 && comboAge < 0.42 ? Math.exp(-comboAge * 8) : 0;

    // Decay screen shake & impact flash
    shakeAmp = Math.max(0, shakeAmp - dt * 26);
    flashAlpha = Math.max(0, flashAlpha - dt * 3.2);

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    if (!reducedMotion && shakeAmp > 0.3) {
      ctx.translate(
        (Math.random() - 0.5) * shakeAmp * 2,
        (Math.random() - 0.5) * shakeAmp * 1.4
      );
    }

    // Dynamic projectile path for DP-targeted gifts (sender -> target DP)
    const tx = target.x;
    const ty = target.y;
    const tr = target.radius;
    const sx = senderOrigin.x;
    const sy = senderOrigin.y;
    const cx = w * 0.5;
    const cy = h * 0.48;

    const flyT = clamp01(t / 0.24);
    const easeFly = easeOutCubic(flyT);
    const midX = (sx + tx) * 0.5 + (tx > sx ? -36 : 36);
    const midY = Math.min(sy, ty) - 90;
    const flyX = quad(sx, midX, tx, easeFly);
    const flyY = quad(sy, midY, ty, easeFly);

    switch (effectId) {
      /* ================= 1. RED ROSE (5c) ================= */
      case "velvet_rose_mini": {
        if (flyT < 1) {
          drawFullRoseStem(ctx, flyX, flyY, lerp(0.55, 1.05, easeFly), lerp(-0.6, 0.15, easeFly), easeFly * 0.5, env);
        } else {
          const bloom = clamp01((t - 0.24) / 0.38);
          if (!roseShedDone && t > 0.46) {
            roseShedDone = true;
            for (let i = 0; i < 14; i++) {
              const a = (i / 14) * TAU;
              spawnPetal(tx, ty - 6, Math.cos(a) * (35 + Math.random() * 55), -25 + Math.sin(a) * 28, 7.5);
            }
          }
          const sway = Math.sin(timeSec * 3.2) * 0.12;
          drawSoftGlow(ctx, tx, ty - 4, tr * 1.8, "rgba(254,205,211,0.35)", "rgba(225,29,72,0.16)", env);
          drawFullRoseStem(ctx, tx, ty - 8, (1.02 + comboPulse * 0.18) * (1 - clamp01((t - 0.72) / 0.28) * 0.25), sway, bloom, env);
        }
        break;
      }

      /* ================= 2. SWEET HEART (5c) ================= */
      case "ruby_heart_mini": {
        if (flyT < 1) {
          drawGlassHeart(ctx, flyX, flyY, lerp(14, tr * 0.72, easeFly), env, "ruby", -0.15 * (1 - easeFly));
        } else {
          const beat = lubDub(timeSec, 1.5);
          const lift = easeOutCubic(clamp01((t - 0.65) / 0.35)) * 55;
          drawSoftGlow(ctx, tx, ty - lift, tr * (1.45 + (beat - 1) * 0.9), "rgba(255,228,230,0.45)", "rgba(244,63,94,0.22)", env);
          // Single subtle DP rim pulse
          ctx.save();
          ctx.strokeStyle = "#FB7185";
          ctx.lineWidth = 2.2;
          ctx.globalAlpha = env * Math.max(0, 1 - ((timeSec * 1.5) % 1));
          ctx.beginPath();
          ctx.arc(tx, ty, tr * (0.95 + ((timeSec * 1.5) % 1) * 0.65), 0, TAU);
          ctx.stroke();
          ctx.restore();
          drawGlassHeart(ctx, tx, ty - lift, tr * 0.78 * beat * (1 + comboPulse * 0.2), env, "ruby");
          // 3 tiny rising companion hearts
          for (let i = 0; i < 3; i++) {
            const p = clamp01((t - 0.3 - i * 0.12) / 0.65);
            if (p <= 0) continue;
            drawGlassHeart(ctx, tx + Math.sin(p * 6 + i * 2) * tr * 0.85, ty - p * 86, 8 + i * 2, env * (1 - p), "blush", Math.sin(p * 4) * 0.2);
          }
        }
        break;
      }

      /* ================= 3. AIR KISS (10c) ================= */
      case "air_kiss_mini": {
        if (flyT < 1) {
          drawGlossyLips(ctx, flyX, flyY, lerp(28, tr * 1.5, easeFly), lerp(-0.35, -0.1, easeFly), env, timeSec * 5);
        } else {
          const stampT = clamp01((t - 0.24) / 0.14);
          const sq = stampT < 1 ? lerp(1.5, 1, easeOutBack(stampT)) : 1;
          const fade = 1 - clamp01((t - 0.78) / 0.22);
          // Soft lipstick shock-ring directly on recipient DP
          if (stampT > 0) {
            ctx.save();
            ctx.strokeStyle = "#FB7185";
            ctx.lineWidth = 2.5;
            ctx.globalAlpha = (1 - clamp01((t - 0.24) / 0.35)) * 0.85;
            ctx.beginPath();
            ctx.arc(tx, ty, tr * (0.9 + clamp01((t - 0.24) / 0.35) * 0.8), 0, TAU);
            ctx.stroke();
            ctx.restore();
          }
          drawSoftGlow(ctx, tx, ty, tr * 1.6, "rgba(255,228,230,0.4)", "rgba(225,29,72,0.18)", fade * env);
          drawGlossyLips(ctx, tx, ty, tr * 1.55 * sq * (1 + comboPulse * 0.18), -0.12, fade * env, timeSec * 4.2);
          for (let i = 0; i < 2; i++) {
            const p = clamp01((t - 0.32 - i * 0.14) / 0.58);
            if (p <= 0) continue;
            drawGlassHeart(ctx, tx + (i === 0 ? -1 : 1) * tr * (0.65 + p * 0.55), ty - tr * 0.4 - p * 46, 9, (1 - p) * env, "ruby");
          }
        }
        break;
      }

      /* ================= 4. MISS YOU / RAINDROP (10c) ================= */
      case "rain_drop_mini": {
        drawStormCloud(ctx, tx, ty - tr * 1.5, tr * 2.2, tr * 0.82, env * 0.88, "mist");
        for (let i = 0; i < 3; i++) {
          const dropLocal = ((timeSec * 1.25 + i * 0.33) % 1);
          const dx = tx + (i - 1) * tr * 0.52;
          const dy = lerp(ty - tr * 1.15, ty + tr * 0.72, easeInOutCubic(dropLocal));
          if (dropLocal < 0.86) {
            ctx.save();
            ctx.globalAlpha = env * 0.92;
            const dg = ctx.createRadialGradient(dx - 2, dy - 3, 1, dx, dy, 7.5);
            dg.addColorStop(0, "#FFFFFF");
            dg.addColorStop(0.45, "#7DD3FC");
            dg.addColorStop(1, "#0284C7");
            ctx.fillStyle = dg;
            ctx.beginPath();
            ctx.moveTo(dx, dy - 10);
            ctx.bezierCurveTo(dx + 7, dy, dx + 6, dy + 8, dx, dy + 8);
            ctx.bezierCurveTo(dx - 6, dy + 8, dx - 7, dy, dx, dy - 10);
            ctx.fill();
            ctx.restore();
          } else {
            const rp = (dropLocal - 0.86) / 0.14;
            ctx.save();
            ctx.strokeStyle = "#BAE6FD";
            ctx.lineWidth = 1.8;
            ctx.globalAlpha = (1 - rp) * env;
            ctx.beginPath();
            ctx.ellipse(dx, ty + tr * 0.75, 6 + rp * 24, 3 + rp * 8, 0, 0, TAU);
            ctx.stroke();
            ctx.restore();
          }
        }
        break;
      }

      /* ================= 5. SHY BLUSH (19c) ================= */
      case "couple_blush": {
        drawSoftGlow(ctx, tx - tr * 0.58, ty + tr * 0.18, tr * 0.72, "rgba(251,113,133,0.48)", "rgba(244,114,182,0.18)", env);
        drawSoftGlow(ctx, tx + tr * 0.58, ty + tr * 0.18, tr * 0.72, "rgba(251,113,133,0.48)", "rgba(244,114,182,0.18)", env);
        // Twin fluttering glowing butterflies orbiting the recipient DP
        for (let i = 0; i < 2; i++) {
          const ang = timeSec * 2.8 + i * Math.PI;
          const bx = tx + Math.cos(ang) * tr * 1.48;
          const by = ty + Math.sin(ang * 1.2) * tr * 0.72 - tr * 0.15;
          drawButterfly(ctx, bx, by, 14 + i * 3, Math.sin(timeSec * 18 + i * 2), Math.cos(ang) * 0.35, "#F9A8D4", "#BE185D", env);
          drawStarGlint(ctx, bx - Math.cos(ang) * 14, by + 6, 4.5, "#FDE68A", env * 0.7);
        }
        break;
      }

      /* ================= 6. SORRY TEAR (29c) ================= */
      case "pout_sorry": {
        drawStormCloud(ctx, tx, ty - tr * 1.45, tr * 2.4, tr * 0.9, env * 0.9, "mist");
        // Gentle cool tears falling along both sides of DP rim
        for (let i = 0; i < 4; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const cyc = (timeSec * 0.9 + i * 0.25) % 1;
          const x = tx + side * (tr * 0.55 + Math.sin(cyc * Math.PI) * 8);
          const y = ty - tr * 0.35 + cyc * tr * 1.6;
          ctx.save();
          ctx.globalAlpha = env * (1 - cyc * 0.75);
          ctx.fillStyle = "#7DD3FC";
          ctx.beginPath();
          ctx.ellipse(x, y, 4.5, 7.5, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.arc(x - 1.4, y - 2.2, 1.6, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
        // Soft rising apology heart beside DP
        drawGlassHeart(ctx, tx + tr * 1.05, ty - tr * 0.2 - Math.sin(t * Math.PI) * 28, tr * 0.42, env * 0.92, "blush", 0.14);
        break;
      }

      /* ================= 7. RAINY HEART (49c) ================= */
      case "sad_rain": {
        drawStormCloud(ctx, tx, ty - tr * 1.55, tr * 3.1, tr * 1.05, env * 0.95, "slate");
        drawGlassHeart(ctx, tx, ty + tr * 0.08, tr * 0.7, env * 0.85, "ice");
        ctx.save();
        ctx.strokeStyle = "#93C5FD";
        streaks.forEach((s) => {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          if (s.y > ty + tr * 1.25) {
            ripples.push({ x: s.x, y: ty + tr * 1.15, r: 2, maxR: 16, alpha: 0.75, color: "#BAE6FD" });
            s.y = ty - tr * 1.25;
            s.x = tx + (Math.random() - 0.5) * tr * 2.8;
          }
          ctx.lineWidth = s.w;
          ctx.globalAlpha = s.alpha * env;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x + s.vx * 0.032, s.y + s.len);
          ctx.stroke();
        });
        ctx.restore();
        break;
      }

      /* ================= 8. HEARTBEAT ECG (79c) ================= */
      case "heartbeat_pair": {
        const beat = lubDub(timeSec, 1.38);
        drawSoftGlow(ctx, tx, ty, tr * 2.8, "rgba(251,113,133,0.42)", "rgba(225,29,72,0.12)", env * (0.65 + (beat - 1) * 1.4));
        // Real sweeping glowing ECG pulse trace right across the recipient's DP!
        const sweep = (timeSec * 0.52) % 1;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "#FB7185";
        ctx.shadowColor = "#E11D48";
        ctx.shadowBlur = 14;
        ctx.lineWidth = 3;
        ctx.globalAlpha = env * 0.92;
        const left = Math.max(12, tx - w * 0.44);
        const right = Math.min(w - 12, tx + w * 0.44);
        ctx.beginPath();
        const steps = 120;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          if (u > sweep && sweep > 0.06 && t < 0.85) break;
          const px = lerp(left, right, u);
          const d = (px - tx) / Math.max(32, tr * 1.15);
          let wave = 0;
          if (Math.abs(d) < 1.2) {
            if (d > -0.55 && d < -0.3) wave = -Math.sin(((d + 0.55) / 0.25) * Math.PI) * 12;
            else if (d >= -0.25 && d < -0.1) wave = ((d + 0.25) / 0.15) * 18;
            else if (d >= -0.1 && d < 0.06) wave = lerp(18, -58, (d + 0.1) / 0.16);
            else if (d >= 0.06 && d < 0.22) wave = lerp(-58, 28, (d - 0.06) / 0.16);
            else if (d >= 0.22 && d < 0.36) wave = lerp(28, 0, (d - 0.22) / 0.14);
            else if (d >= 0.45 && d < 0.85) wave = -Math.sin(((d - 0.45) / 0.4) * Math.PI) * 18;
          }
          const py = ty + wave * (0.9 + (beat - 1) * 0.6);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
        drawGlassHeart(ctx, tx, ty - tr * 0.05, tr * 0.92 * beat * (1 + comboPulse * 0.2), env, "ruby");
        break;
      }

      /* ================= 9. SHATTERED ICE HEART (99c) ================= */
      case "broken_heart": {
        const crackT = clamp01((t - 0.36) / 0.55);
        if (!triggeredCrack && t >= 0.36) {
          triggeredCrack = true;
          shakeAmp = reducedMotion ? 0 : 10;
          flashAlpha = 0.38;
          flashColor = "#BAE6FD";
          for (let i = 0; i < 24; i++) {
            const ang = Math.random() * TAU;
            const spd = 70 + Math.random() * 190;
            shards.push({
              x: tx + (Math.random() - 0.5) * 18,
              y: ty + (Math.random() - 0.5) * 28,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 60,
              rot: Math.random() * TAU,
              spin: (Math.random() - 0.5) * 9,
              sz: 5 + Math.random() * 11,
              alpha: 0.95,
            });
          }
        }
        if (t < 0.36) {
          const jitter = t > 0.24 ? (Math.random() - 0.5) * 5 : 0;
          drawGlassHeart(ctx, tx + jitter, ty, tr * 1.15, env, "ice");
          // Glowing frost crack preview right before shattering
          if (t > 0.2) {
            ctx.save();
            ctx.strokeStyle = "#FFFFFF";
            ctx.lineWidth = 2.6;
            ctx.globalAlpha = clamp01((t - 0.2) / 0.14);
            ctx.beginPath();
            ctx.moveTo(tx, ty - tr * 0.35);
            ctx.lineTo(tx - 10, ty - 6);
            ctx.lineTo(tx + 9, ty + 18);
            ctx.lineTo(tx - 4, ty + tr * 0.85);
            ctx.stroke();
            ctx.restore();
          }
        } else {
          // Two cracked halves splitting & tumbling downward separately!
          const hr = tr * 1.15;
          [-1, 1].forEach((side) => {
            ctx.save();
            ctx.translate(tx + side * crackT * tr * 1.35, ty + crackT * crackT * 135);
            ctx.rotate(side * crackT * 0.85);
            ctx.globalAlpha = env * (1 - crackT * 0.85);
            ctx.beginPath();
            if (side < 0) ctx.rect(-hr * 1.4, -hr * 1.2, hr * 1.42, hr * 2.4);
            else ctx.rect(-hr * 0.02, -hr * 1.2, hr * 1.42, hr * 2.4);
            ctx.clip();
            drawGlassHeart(ctx, 0, 0, hr, 1, "ice");
            ctx.restore();
          });
        }
        break;
      }

      /* ================= 10. FLYING KISS (149c) ================= */
      case "flying_lips": {
        const stamps = [
          { start: 0.0, ox: -tr * 1.0, oy: tr * 0.5, rot: -0.22, sz: tr * 1.25 },
          { start: 0.16, ox: tr * 0.9, oy: -tr * 0.45, rot: 0.18, sz: tr * 1.15 },
          { start: 0.32, ox: 0, oy: 0, rot: -0.06, sz: tr * 1.85 },
        ];
        stamps.forEach((st, idx) => {
          const lt = clamp01((t - st.start) / 0.58);
          if (lt <= 0) return;
          const arrive = clamp01(lt / 0.32);
          const lx = arrive < 1 ? quad(sx, w * 0.5 + (idx - 1) * 90, tx + st.ox, easeOutCubic(arrive)) : tx + st.ox;
          const ly = arrive < 1 ? quad(sy, lerp(sy, ty, 0.42), ty + st.oy, easeOutCubic(arrive)) : ty + st.oy;
          const scale = arrive < 1 ? lerp(0.45, 1.2, arrive) : lerp(1.32, 1, easeOutBack(clamp01((lt - 0.32) / 0.18)));
          const localA = env * (1 - clamp01((lt - 0.72) / 0.28));
          drawGlossyLips(ctx, lx, ly, st.sz * scale * (1 + comboPulse * 0.15), st.rot, localA, timeSec * 4.5 + idx);
          if (arrive >= 1 && lt < 0.48) {
            ctx.save();
            ctx.strokeStyle = "#FDA4AF";
            ctx.lineWidth = 2;
            ctx.globalAlpha = (1 - (lt - 0.32) / 0.16) * 0.85;
            ctx.beginPath();
            ctx.arc(lx, ly, st.sz * (0.45 + (lt - 0.32) * 2.2), 0, TAU);
            ctx.stroke();
            ctx.restore();
          }
        });
        break;
      }

      /* ================= 11. MIDNIGHT RAIN (199c) ================= */
      case "tears_pillow": {
        // Subtle moody slate sky tint across upper viewport
        const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
        sky.addColorStop(0, `rgba(15, 23, 42, ${0.65 * env})`);
        sky.addColorStop(1, "rgba(15, 23, 42, 0)");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h * 0.65);

        drawStormCloud(ctx, w * 0.25 + Math.sin(timeSec * 0.4) * 18, h * 0.11, w * 0.65, 88, env * 0.88, "slate");
        drawStormCloud(ctx, w * 0.78 - Math.sin(timeSec * 0.35) * 22, h * 0.12, w * 0.62, 92, env * 0.86, "slate");

        // 3 depth-layered rain curtains
        ctx.save();
        ctx.strokeStyle = "#BAE6FD";
        streaks.forEach((s) => {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          if (s.y > h * 0.84) {
            if (Math.random() < 0.35) {
              ripples.push({ x: s.x, y: h * (0.76 + Math.random() * 0.08), r: 2, maxR: 22 + s.layer * 10, alpha: 0.65, color: "#7DD3FC" });
            }
            s.y = -24;
            s.x = Math.random() * w * 1.25;
          }
          ctx.lineWidth = s.w;
          ctx.globalAlpha = s.alpha * env;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x + s.vx * 0.036, s.y + s.len);
          ctx.stroke();
        });
        ctx.restore();
        break;
      }

      /* ================= 12. THUNDER RAGE (299c) ================= */
      case "angry_storm": {
        // Light storm tint so room seats remain readable
        ctx.fillStyle = `rgba(28, 6, 10, ${0.24 * env})`;
        ctx.fillRect(0, 0, w, h * 0.52);
        drawStormCloud(ctx, tx, ty - tr * 1.7, tr * 4.6, tr * 1.45, env * 0.96, "crimson");
        const strikeTimes = [0.22, 0.48, 0.72];
        if (nextStrikeIdx < strikeTimes.length && t >= strikeTimes[nextStrikeIdx]) {
          nextStrikeIdx += 1;
          shakeAmp = reducedMotion ? 0 : 14;
          flashAlpha = 0.5;
          flashColor = "#FEE2E2";
          for (let i = 0; i < 16; i++) {
            const ang = Math.random() * TAU;
            sparks.push({
              x: tx,
              y: ty,
              vx: Math.cos(ang) * (80 + Math.random() * 190),
              vy: Math.sin(ang) * (60 + Math.random() * 150) - 50,
              life: 0,
              maxLife: 0.55,
              r: 2.5 + Math.random() * 3,
              color: i % 2 === 0 ? "#FEF08A" : "#EF4444",
            });
          }
        }
        strikeTimes.forEach((st, idx) => {
          const age = t - st;
          if (age >= 0 && age < 0.14) {
            const bA = 1 - age / 0.14;
            drawLightningBolt(ctx, tx + (idx - 1) * 44, ty - tr * 2.1, tx, ty, idx * 13 + 3, "#EF4444", bA, 3.8);
            drawLightningBolt(ctx, tx + (idx - 1) * 44, ty - tr * 2.1, tx, ty, idx * 17 + 9, "#93C5FD", bA * 0.7, 2.2);
          }
        });
        drawSoftGlow(ctx, tx, ty, tr * 2.2, "rgba(254,226,226,0.45)", "rgba(239,68,68,0.22)", env * 0.7);
        break;
      }

      /* ================= 13. RUBY KISS (399c) ================= */
      case "sweet_kiss": {
        // Romantic soft dark velvet vignette + bokeh circles
        const vig = ctx.createRadialGradient(tx, ty, tr * 0.5, cx, cy, Math.max(w, h) * 0.72);
        vig.addColorStop(0, "rgba(0,0,0,0)");
        vig.addColorStop(1, `rgba(60, 8, 24, ${0.52 * env})`);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < 16; i++) {
          const bx = prand(i * 11.3) * w;
          const by = ((prand(i * 23.7) * h - timeSec * 18) % h + h) % h;
          drawSoftGlow(ctx, bx, by, 18 + prand(i * 7.1) * 32, "rgba(254,205,211,0.25)", "rgba(225,29,72,0.08)", env * 0.7);
        }
        const zoom = lerp(0.5, 1.0, easeOutBack(clamp01(t / 0.25))) * (1 + Math.sin(timeSec * 2.6) * 0.05 + comboPulse * 0.16);
        drawSoftGlow(ctx, tx, ty + 6, tr * 2.9, "rgba(255,228,230,0.45)", "rgba(190,18,60,0.25)", env);
        drawGlossyLips(ctx, tx, ty + 4, Math.min(w * 0.56, tr * 3.1) * zoom, -0.06 + Math.sin(timeSec * 1.4) * 0.05, env, timeSec * 3.2);
        break;
      }

      /* ================= 14. ROSE STORM (499c) ================= */
      case "rose_shower": {
        drawSoftGlow(ctx, tx, ty, tr * 3.2, "rgba(254,205,211,0.35)", "rgba(225,29,72,0.12)", env * 0.85);
        // Sweeping satin petals handled by particle updater + replenish while active
        if (t < 0.76 && petals.length < 72 && Math.random() < 0.55) {
          spawnPetal(-24, Math.random() * h * 0.82, 95 + Math.random() * 140, 60 + Math.random() * 110, 9.5);
        }
        drawFullRoseStem(ctx, tx, ty - 6, 1.15 * easeOutBack(clamp01(t / 0.22)), Math.sin(timeSec * 1.8) * 0.1, clamp01(t / 0.35), env * 0.92);
        break;
      }

      /* ================= 15. INFERNO STORM (599c) ================= */
      case "jealous_fire": {
        const rise = easeOutCubic(clamp01(t / 0.28));
        // Billowing layered flame wall across lower viewport!
        const flameCount = 22;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < flameCount; i++) {
          const u = i / (flameCount - 1);
          const fx = u * w;
          const fh = (h * (0.28 + 0.14 * Math.sin(timeSec * 6.5 + i * 1.7) + 0.1 * prand(i * 5))) * rise;
          const fw = (w / flameCount) * 1.9;
          const fg = ctx.createRadialGradient(fx, h + 18, 6, fx, h - fh * 0.42, Math.max(fw, fh * 0.68));
          fg.addColorStop(0, `rgba(255, 250, 220, ${0.72 * env})`);
          fg.addColorStop(0.28, `rgba(249, 115, 22, ${0.65 * env})`);
          fg.addColorStop(0.68, `rgba(185, 28, 28, ${0.42 * env})`);
          fg.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.ellipse(fx + Math.sin(timeSec * 5 + i) * 12, h - fh * 0.24, fw * 0.72, fh * 0.68, 0, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
        if (Math.random() < 0.65) {
          sparks.push({
            x: Math.random() * w,
            y: h - 10,
            vx: (Math.random() - 0.5) * 65,
            vy: -130 - Math.random() * 190,
            life: 0,
            maxLife: 1.4 + Math.random() * 1.1,
            r: 2 + Math.random() * 3.5,
            color: Math.random() > 0.4 ? "#FDBA74" : "#FEF08A",
          });
        }
        drawSoftGlow(ctx, tx, ty, tr * 2.8, "rgba(253,186,116,0.32)", "rgba(220,38,38,0.14)", env * 0.8);
        break;
      }

      /* ================= 16. GOLDEN EMBRACE (699c) ================= */
      case "warm_hug": {
        drawSoftGlow(ctx, tx, ty, tr * 3.4, "rgba(254,243,199,0.42)", "rgba(236,72,153,0.18)", env);
        // Twin luminous 3D helical silk ribbons spiraling upward and embracing the DP!
        [-1, 1].forEach((side, sIdx) => {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.strokeStyle = sIdx === 0 ? "#FDE68A" : "#F472B6";
          ctx.shadowColor = sIdx === 0 ? "#F59E0B" : "#EC4899";
          ctx.shadowBlur = 18;
          ctx.lineCap = "round";
          ctx.globalAlpha = env * 0.92;
          const tail = clamp01(t / 0.72);
          ctx.beginPath();
          for (let i = 0; i <= 90; i++) {
            const u = (i / 90) * tail;
            const ang = u * TAU * 2.4 + timeSec * 2.4 + (side < 0 ? 0 : Math.PI);
            const rad = lerp(w * 0.34, tr * 1.25, Math.sin(u * Math.PI * 0.8));
            const rx = tx + Math.cos(ang) * rad;
            const ry = lerp(h * 0.86, h * 0.16, u) + Math.sin(ang) * 20;
            if (i === 0) ctx.moveTo(rx, ry);
            else ctx.lineTo(rx, ry);
          }
          ctx.lineWidth = 6.5;
          ctx.stroke();
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = "#FFFFFF";
          ctx.stroke();
          ctx.restore();
        });
        drawGlassHeart(ctx, tx, ty, tr * 0.75 * lubDub(timeSec, 1.15), env * 0.85, "gold");
        break;
      }

      /* ================= 17. SECRET VOW (999c) ================= */
      case "love_letter": {
        drawSoftGlow(ctx, cx, cy, Math.min(w, h) * 0.42, "rgba(254,243,199,0.38)", "rgba(244,63,94,0.16)", env);
        const glideT = clamp01(t / 0.24);
        const open01 = easeInOutCubic(clamp01((t - 0.28) / 0.36));
        const ex = lerp(-w * 0.25, cx, easeOutCubic(glideT));
        const ey = cy + Math.sin(timeSec * 2.1) * 7;
        drawLoveEnvelope(ctx, ex, ey, Math.min(w * 0.56, 230), open01, env);
        if (open01 > 0.35 && Math.random() < 0.38) {
          spawnPetal(cx + (Math.random() - 0.5) * 85, ey - 32, (Math.random() - 0.5) * 75, -55 - Math.random() * 65, 8.5, true);
        }
        break;
      }

      /* ================= 18. MOONLIGHT KISS (1299c) ================= */
      case "forehead_kiss": {
        const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
        sky.addColorStop(0, `rgba(15, 23, 42, ${0.36 * env})`);
        sky.addColorStop(1, "rgba(15, 23, 42, 0)");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h * 0.72);

        // Glowing crescent moon + volumetric silver moonbeam down onto DP
        const mx = w * 0.72;
        const my = h * 0.16;
        drawSpotlightBeam(ctx, mx, my, tx, ty + 20, tr * 2.4, "219, 234, 254", 0.32 * env);
        drawSoftGlow(ctx, mx, my, 120, "rgba(255,255,255,0.68)", "rgba(147,197,253,0.18)", env);
        ctx.save();
        ctx.globalAlpha = env;
        ctx.fillStyle = "#F8FAFC";
        ctx.beginPath();
        ctx.arc(mx, my, 38, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#0F172A";
        ctx.beginPath();
        ctx.arc(mx - 14, my - 8, 34, 0, TAU);
        ctx.fill();
        ctx.restore();

        // Twinkling starfield + silver butterflies fluttering through the moonbeam
        for (let i = 0; i < 24; i++) {
          const tw = 0.35 + 0.65 * Math.abs(Math.sin(timeSec * 2 + i * 1.9));
          drawStarGlint(ctx, prand(i * 19.3) * w, prand(i * 7.7) * h * 0.48, 3.5 + prand(i) * 4, "#E0F2FE", env * tw);
        }
        drawButterfly(ctx, tx - tr * 1.2 + Math.sin(timeSec * 1.8) * 18, ty - tr * 0.4, 16, Math.sin(timeSec * 12), -0.2, "#E0F2FE", "#6366F1", env);
        drawGlossyLips(ctx, tx, ty + 4, tr * 1.65, -0.08, env * clamp01((t - 0.18) / 0.25), timeSec * 3.5);
        break;
      }

      /* ================= 19. DIAMOND RING (2499c) ================= */
      case "promise_ring": {
        drawSpotlightBeam(ctx, w * 0.12, -20, cx, cy, 130, "186, 230, 253", 0.28 * env);
        drawSpotlightBeam(ctx, w * 0.88, -20, cx, cy, 130, "240, 171, 252", 0.28 * env);
        const rise = easeOutBack(clamp01(t / 0.3));
        const rSz = Math.min(w * 0.48, 195) * (0.45 + rise * 0.55) * (1 + comboPulse * 0.14);
        // Subtle sweeping rainbow prism light shafts
        for (let i = 0; i < 5; i++) {
          const a = timeSec * 0.55 + (i / 5) * TAU;
          drawSpotlightBeam(
            ctx,
            cx,
            cy - rSz * 0.42,
            cx + Math.cos(a) * w * 0.45,
            cy - rSz * 0.42 + Math.sin(a) * h * 0.35,
            34,
            i % 2 === 0 ? "186, 230, 253" : "245, 208, 254",
            0.16 * env
          );
        }
        drawDiamondRing3D(ctx, cx, cy - rSz * 0.05 + Math.sin(timeSec * 2) * 6, rSz, timeSec * 1.45, env);
        // Floating stardust glints
        for (let i = 0; i < 14; i++) {
          const ang = timeSec * 0.9 + (i / 14) * TAU;
          const dist = rSz * (0.72 + 0.16 * Math.sin(timeSec * 2 + i));
          drawStarGlint(ctx, cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist * 0.58, 5 + Math.sin(timeSec * 4 + i) * 3, "#E0F2FE", env * 0.85);
        }
        break;
      }

      /* ================= 20. GOLDEN DATE (4999c) ================= */
      case "candle_dinner": {
        const bg = ctx.createLinearGradient(0, h * 0.45, 0, h);
        bg.addColorStop(0, "rgba(0,0,0,0)");
        bg.addColorStop(1, `rgba(48, 22, 12, ${0.36 * env})`);
        ctx.fillStyle = bg;
        ctx.fillRect(0, h * 0.45, w, h * 0.55);

        // Warm golden bokeh evening orbs
        for (let i = 0; i < 18; i++) {
          const bx = prand(i * 13.7) * w;
          const by = prand(i * 9.3) * h * 0.72;
          drawSoftGlow(ctx, bx, by, 22 + prand(i * 3.1) * 36, "rgba(254,243,199,0.28)", "rgba(245,158,11,0.08)", env * 0.8);
        }

        // Twin flickering taper candles on left & right of lower stage
        [w * 0.24, w * 0.76].forEach((kx, idx) => {
          const baseY = h * 0.82;
          const flicker = Math.sin(timeSec * 14 + idx * 3) * 3;
          // Wax body
          ctx.save();
          ctx.globalAlpha = env;
          const wg = ctx.createLinearGradient(kx - 10, baseY, kx + 10, baseY);
          wg.addColorStop(0, "#D6D3D1");
          wg.addColorStop(0.5, "#FFFBEB");
          wg.addColorStop(1, "#A8A29E");
          ctx.fillStyle = wg;
          ctx.fillRect(kx - 9, baseY - 82, 18, 86);
          // Warm gold holder plate
          ctx.fillStyle = "#F59E0B";
          ctx.beginPath();
          ctx.ellipse(kx, baseY + 4, 24, 6, 0, 0, TAU);
          ctx.fill();
          ctx.restore();

          // Real animated teardrop flame + warm ambient pool
          drawSoftGlow(ctx, kx, baseY - 96, 86, "rgba(254,240,138,0.52)", "rgba(245,158,11,0.16)", env);
          ctx.save();
          ctx.globalAlpha = env;
          ctx.fillStyle = "#FEF08A";
          ctx.beginPath();
          ctx.moveTo(kx, baseY - 82);
          ctx.quadraticCurveTo(kx + 11, baseY - 96, kx + flicker * 0.6, baseY - 118);
          ctx.quadraticCurveTo(kx - 11, baseY - 96, kx, baseY - 82);
          ctx.fill();
          ctx.fillStyle = "#60A5FA";
          ctx.beginPath();
          ctx.arc(kx, baseY - 87, 3.2, 0, TAU);
          ctx.fill();
          ctx.restore();
        });

        // Champagne effervescent bubbles rising gently at center!
        if (Math.random() < 0.72) {
          sparks.push({
            x: cx + (Math.random() - 0.5) * 86,
            y: h * 0.82,
            vx: (Math.random() - 0.5) * 26,
            vy: -75 - Math.random() * 95,
            life: 0,
            maxLife: 2.2,
            r: 2.2 + Math.random() * 4,
            color: "#FDE68A",
          });
        }
        drawGlassHeart(ctx, cx, cy - 12, 46 * lubDub(timeSec, 1.05), env * 0.9, "gold");
        break;
      }

      /* ================= 21. STARLIGHT GALA (8888c · ZERO FIREWORKS!) ================= */
      case "couple_swing": {
        // Translucent starry vignette so room seats remain clearly visible
        const sky = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.14, cx, cy, Math.max(w, h) * 0.68);
        sky.addColorStop(0, `rgba(28, 16, 62, ${0.28 * env})`);
        sky.addColorStop(1, `rgba(15, 10, 34, ${0.12 * env})`);
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        // Sweeping violet & gold gala searchlights
        drawSpotlightBeam(ctx, w * 0.1, h, w * (0.35 + Math.sin(timeSec * 0.9) * 0.25), 0, 120, "168, 85, 247", 0.26 * env);
        drawSpotlightBeam(ctx, w * 0.9, h, w * (0.65 - Math.sin(timeSec * 0.8) * 0.25), 0, 120, "251, 191, 36", 0.24 * env);

        // Real pendulum-swinging crescent moon swing suspended by twin starlight chains!
        const swingAng = Math.sin(timeSec * 1.45) * 0.24;
        ctx.save();
        ctx.translate(cx, -12);
        ctx.rotate(swingAng);
        const chainLen = h * 0.42;
        ctx.strokeStyle = `rgba(253, 230, 138, ${0.65 * env})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.lineTo(-26, chainLen);
        ctx.moveTo(26, 0);
        ctx.lineTo(26, chainLen);
        ctx.stroke();

        // Glowing crescent moon seat
        drawSoftGlow(ctx, 0, chainLen + 14, 108, "rgba(254,243,199,0.52)", "rgba(168,85,247,0.22)", env);
        ctx.globalAlpha = env;
        ctx.fillStyle = "#FEF3C7";
        ctx.beginPath();
        ctx.arc(0, chainLen + 10, 56, 0.2, Math.PI - 0.2);
        ctx.quadraticCurveTo(0, chainLen + 46, Math.cos(0.2) * 56, chainLen + 10 + Math.sin(0.2) * 56);
        ctx.fill();
        ctx.restore();

        // Floating golden sky lanterns drifting smoothly upward + shooting star streak
        for (let i = 0; i < 6; i++) {
          const ly = ((h * 0.95 - timeSec * (28 + i * 6) - i * 110) % (h + 60) + (h + 60)) % (h + 60) - 30;
          const lx = prand(i * 19.7) * w + Math.sin(timeSec + i) * 14;
          drawSkyLantern(ctx, lx, ly, 12 + (i % 3) * 4, Math.sin(timeSec * 1.4 + i) * 0.08, env * 0.88);
        }
        const shoot = (timeSec * 0.45) % 1;
        if (shoot < 0.35) {
          const su = shoot / 0.35;
          const sx1 = lerp(w * 0.1, w * 0.88, su);
          const sy1 = lerp(h * 0.08, h * 0.32, su);
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const sg = ctx.createLinearGradient(sx1 - 90, sy1 - 30, sx1, sy1);
          sg.addColorStop(0, "rgba(255,255,255,0)");
          sg.addColorStop(1, `rgba(255,255,255,${env * 0.95})`);
          ctx.strokeStyle = sg;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(sx1 - 90, sy1 - 30);
          ctx.lineTo(sx1, sy1);
          ctx.stroke();
          ctx.restore();
        }
        break;
      }

      /* ================= 22. LUXURY CRUISE YACHT (19999c · ZERO FIREWORKS!) ================= */
      case "honeymoon_yacht": {
        const seaTop = h * 0.56;
        // Light translucent moonlit horizon so speaker seats remain readable behind the cruise
        const sky = ctx.createLinearGradient(0, seaTop - h * 0.34, 0, seaTop);
        sky.addColorStop(0, "rgba(7, 17, 36, 0)");
        sky.addColorStop(1, `rgba(14, 116, 144, ${0.28 * env})`);
        ctx.fillStyle = sky;
        ctx.fillRect(0, seaTop - h * 0.34, w, h * 0.34);

        const sea = ctx.createLinearGradient(0, seaTop, 0, seaTop + h * 0.28);
        sea.addColorStop(0, `rgba(8, 47, 73, ${0.44 * env})`);
        sea.addColorStop(0.75, `rgba(3, 18, 36, ${0.32 * env})`);
        sea.addColorStop(1, "rgba(3, 18, 36, 0)");
        ctx.fillStyle = sea;
        ctx.fillRect(0, seaTop, w, h * 0.28);

        // Glowing moon reflection path on ocean waves
        const mx = w * 0.78;
        const my = h * 0.2;
        drawSoftGlow(ctx, mx, my, 92, "rgba(254,243,199,0.7)", "rgba(56,189,248,0.16)", env);
        for (let i = 0; i < 12; i++) {
          const wy = seaTop + 10 + i * 16;
          const ww = 32 + i * 14 + Math.sin(timeSec * 4 + i) * 14;
          ctx.fillStyle = `rgba(254, 243, 199, ${(0.34 - i * 0.022) * env})`;
          ctx.fillRect(mx - ww * 0.5, wy, ww, 2.5);
        }

        // Sleek illuminated luxury multi-deck yacht gliding smoothly left -> right!
        const yx = lerp(-w * 0.28, w * 0.56, easeInOutSine(t));
        const bob = Math.sin(timeSec * 2.6) * 4.5;
        const yy = seaTop + 18 + bob;

        // White foaming bow wake trail
        ctx.save();
        ctx.globalAlpha = env * 0.6;
        const wakeG = ctx.createLinearGradient(yx - 190, yy, yx + 95, yy);
        wakeG.addColorStop(0, "rgba(224,242,254,0)");
        wakeG.addColorStop(1, "rgba(224,242,254,0.85)");
        ctx.strokeStyle = wakeG;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(yx - 190, yy + 22);
        ctx.quadraticCurveTo(yx - 40, yy + 10, yx + 115, yy + 16);
        ctx.stroke();
        ctx.restore();

        // Yacht hull + upper deck + illuminated golden cabin windows!
        ctx.save();
        ctx.translate(yx, yy);
        ctx.globalAlpha = env;
        const hullG = ctx.createLinearGradient(0, -18, 0, 26);
        hullG.addColorStop(0, "#FFFFFF");
        hullG.addColorStop(0.6, "#CBD5E1");
        hullG.addColorStop(1, "#0F172A");
        ctx.fillStyle = hullG;
        ctx.beginPath();
        ctx.moveTo(-108, 0);
        ctx.lineTo(96, 0);
        ctx.lineTo(132, -14);
        ctx.lineTo(86, 22);
        ctx.lineTo(-98, 22);
        ctx.closePath();
        ctx.fill();

        // Upper deck cabin
        ctx.fillStyle = "#F8FAFC";
        ctx.beginPath();
        ctx.moveTo(-72, 0);
        ctx.lineTo(-56, -24);
        ctx.lineTo(52, -24);
        ctx.lineTo(74, 0);
        ctx.closePath();
        ctx.fill();

        // Bridge crown
        ctx.fillStyle = "#E2E8F0";
        ctx.beginPath();
        ctx.moveTo(-42, -24);
        ctx.lineTo(-26, -42);
        ctx.lineTo(28, -42);
        ctx.lineTo(42, -24);
        ctx.closePath();
        ctx.fill();

        // Illuminated golden windows
        ctx.fillStyle = "#FDE68A";
        ctx.shadowColor = "#F59E0B";
        ctx.shadowBlur = 12;
        for (let wx = -54; wx <= 36; wx += 18) {
          ctx.fillRect(wx, -14, 11, 6);
        }
        for (let wx = -26; wx <= 16; wx += 14) {
          ctx.fillRect(wx, -34, 9, 5);
        }
        // Bow headlight beam
        drawSpotlightBeam(ctx, 116, -12, 260, -18, 36, "254, 249, 195", 0.34);
        ctx.restore();

        // Twin white doves gliding ahead of yacht
        drawDove(ctx, yx + 125 + Math.sin(timeSec * 2) * 18, seaTop - 88, 12, timeSec * 7.5, env * 0.9);
        drawDove(ctx, yx + 92 + Math.cos(timeSec * 1.7) * 14, seaTop - 62, 10, timeSec * 8.2 + 1.2, env * 0.8);
        break;
      }

      /* ================= 23. GRAND PROPOSAL (39999c) ================= */
      case "proposal_fireworks": {
        // Soft center-stage velvet glow keeping seats readable behind the ring
        const bg = ctx.createRadialGradient(cx, cy, 24, cx, cy, Math.max(w, h) * 0.58);
        bg.addColorStop(0, `rgba(88, 18, 48, ${0.34 * env})`);
        bg.addColorStop(0.65, `rgba(24, 8, 28, ${0.22 * env})`);
        bg.addColorStop(1, "rgba(12, 6, 18, 0)");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Sweeping stage beams converging onto the solitaire ring
        drawSpotlightBeam(ctx, w * 0.08, h, cx, cy - 20, 115, "253, 224, 71", 0.25 * env);
        drawSpotlightBeam(ctx, w * 0.92, h, cx, cy - 20, 115, "251, 113, 133", 0.25 * env);

        // Subtle falling golden willow trails in the background (NOT harsh exploding circles)
        if (t > 0.2 && Math.random() < 0.7) {
          sparks.push({
            x: w * (0.14 + Math.random() * 0.72),
            y: h * (0.08 + Math.random() * 0.25),
            vx: (Math.random() - 0.5) * 42,
            vy: 35 + Math.random() * 55,
            life: 0,
            maxLife: 1.5,
            r: 2.2 + Math.random() * 2.2,
            color: Math.random() > 0.35 ? "#FDE68A" : "#FDA4AF",
          });
        }

        // Expanding golden promise ribbon shockwave + floating sky lanterns
        const ringR = lerp(24, Math.min(w, h) * 0.48, ((timeSec * 0.45) % 1));
        ctx.save();
        ctx.strokeStyle = "#FDE68A";
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = env * (1 - ((timeSec * 0.45) % 1)) * 0.65;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, TAU);
        ctx.stroke();
        ctx.restore();

        for (let i = 0; i < 4; i++) {
          const ly = ((h * 0.85 - timeSec * (26 + i * 5) - i * 130) % h + h) % h;
          drawSkyLantern(ctx, w * (0.16 + i * 0.22), ly, 12, Math.sin(timeSec + i) * 0.08, env * 0.82);
        }

        const rSz = Math.min(w * 0.48, 210) * easeOutBack(clamp01(t / 0.28)) * (1 + comboPulse * 0.1);
        drawDiamondRing3D(ctx, cx, cy - 8 + Math.sin(timeSec * 1.8) * 6, rSz, timeSec * 1.25, env);
        break;
      }

      /* ================= 24. ROYAL PALACE FINALE (99999c) ================= */
      case "royal_wedding_palace": {
        const horizon = h * 0.62;
        // Translucent royal center-stage aura so speaker seats remain visible around the palace
        const bg = ctx.createRadialGradient(cx, horizon - 90, 28, cx, horizon - 70, Math.max(w, h) * 0.58);
        bg.addColorStop(0, `rgba(120, 32, 68, ${0.38 * env})`);
        bg.addColorStop(0.6, `rgba(38, 12, 52, ${0.24 * env})`);
        bg.addColorStop(1, "rgba(24, 6, 16, 0)");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Twin grand gilded theater spotlights sweeping above the palace
        drawSpotlightBeam(ctx, w * 0.08, horizon + 36, cx + Math.sin(timeSec * 0.7) * 90, h * 0.08, 128, "253, 224, 71", 0.22 * env);
        drawSpotlightBeam(ctx, w * 0.92, horizon + 36, cx - Math.sin(timeSec * 0.7) * 90, h * 0.08, 128, "253, 224, 71", 0.22 * env);

        // Illuminated golden Mughal/Royal Palace silhouette facade
        const rise = easeOutCubic(clamp01(t / 0.22));
        const palaceScale = Math.min(1, w / 420) * (1 + comboPulse * 0.06);
        ctx.save();
        ctx.translate(cx, horizon + (1 - rise) * 70);
        ctx.scale(palaceScale, palaceScale);
        ctx.globalAlpha = env;

        const goldG = ctx.createLinearGradient(0, -210, 0, 0);
        goldG.addColorStop(0, "#FEF3C7");
        goldG.addColorStop(0.45, "#F59E0B");
        goldG.addColorStop(1, "#78350F");
        ctx.fillStyle = goldG;
        ctx.shadowColor = "rgba(245, 158, 11, 0.55)";
        ctx.shadowBlur = 22;

        // Main palace walls + central dome + twin flanking minarets
        ctx.fillRect(-132, -88, 264, 88);
        // Central grand onion dome
        ctx.beginPath();
        ctx.moveTo(-58, -88);
        ctx.bezierCurveTo(-68, -148, -16, -182, 0, -206);
        ctx.bezierCurveTo(16, -182, 68, -148, 58, -88);
        ctx.closePath();
        ctx.fill();
        // Flanking domes
        [-84, 84].forEach((dx) => {
          ctx.beginPath();
          ctx.moveTo(dx - 28, -88);
          ctx.bezierCurveTo(dx - 34, -124, dx - 8, -144, dx, -158);
          ctx.bezierCurveTo(dx + 8, -144, dx + 34, -124, dx + 28, -88);
          ctx.closePath();
          ctx.fill();
        });
        // Flanking tall minarets
        [-144, 128].forEach((mx) => {
          ctx.fillRect(mx, -162, 16, 162);
          ctx.beginPath();
          ctx.arc(mx + 8, -168, 10, 0, TAU);
          ctx.fill();
        });

        // Glowing grand palace archways
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#FFFBEB";
        [-84, 0, 84].forEach((ax, i) => {
          const aw = i === 1 ? 30 : 18;
          const ah = i === 1 ? 52 : 34;
          ctx.beginPath();
          ctx.moveTo(ax - aw, 0);
          ctx.lineTo(ax - aw, -ah * 0.55);
          ctx.quadraticCurveTo(ax, -ah * 1.18, ax + aw, -ah * 0.55);
          ctx.lineTo(ax + aw, 0);
          ctx.closePath();
          ctx.fill();
        });
        ctx.restore();

        // Red-gold royal carpet shimmer leading down from palace doors
        ctx.save();
        ctx.globalAlpha = env * 0.85;
        const carpG = ctx.createLinearGradient(0, horizon, 0, h);
        carpG.addColorStop(0, "#BE123C");
        carpG.addColorStop(1, "#4C0519");
        ctx.fillStyle = carpG;
        ctx.beginPath();
        ctx.moveTo(cx - 28, horizon);
        ctx.lineTo(cx + 28, horizon);
        ctx.lineTo(cx + 125, h);
        ctx.lineTo(cx - 125, h);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#FDE68A";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();

        // Cascading royal water fountain arcs shooting symmetrically left & right!
        [-1, 1].forEach((dir) => {
          const fx = cx + dir * 102;
          for (let j = 0; j < 7; j++) {
            const p = ((timeSec * 1.4 + j / 7) % 1);
            const px = fx + dir * p * 54;
            const py = horizon + 4 - Math.sin(p * Math.PI) * 58;
            ctx.fillStyle = `rgba(254, 249, 195, ${(1 - p * 0.7) * env * 0.85})`;
            ctx.beginPath();
            ctx.arc(px, py, 2.5 + p * 2, 0, TAU);
            ctx.fill();
          }
        });

        // Soaring white doves & fluttering golden rose confetti
        for (let i = 0; i < 4; i++) {
          const p = (timeSec * 0.22 + i * 0.25) % 1;
          const dx = lerp(-30, w + 30, i % 2 === 0 ? p : 1 - p);
          const dy = horizon - 125 - Math.sin(p * Math.PI) * 75 + i * 18;
          drawDove(ctx, dx, dy, 13, timeSec * 8 + i * 1.5, env * 0.92);
        }
        if (petals.length < 36 && Math.random() < 0.4) {
          spawnPetal(Math.random() * w, -16, (Math.random() - 0.5) * 45, 55 + Math.random() * 65, 8.5, false);
        }
        break;
      }

      default: {
        drawGlassHeart(ctx, tx, ty, tr * 0.95 * lubDub(timeSec, 1.35), env, "ruby");
        break;
      }
    }

    /* ================= UNIVERSAL NON-RESTARTING COMBO PULSE RING ================= */
    if (!reducedMotion && comboPulse > 0.04) {
      const px = runtime.fxMode === "quick" || runtime.fxMode === "spotlight" ? tx : cx;
      const py = runtime.fxMode === "quick" || runtime.fxMode === "spotlight" ? ty : cy;
      const baseR =
        runtime.fxMode === "quick"
          ? tr * 0.9
          : runtime.fxMode === "spotlight"
            ? tr * 1.35
            : Math.min(w, h) * 0.16;
      const ringRadius = baseR + (1 - comboPulse) * (runtime.fxMode === "quick" ? 56 : 130);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = runtime.accentHex || "#FDE68A";
      ctx.lineWidth = runtime.fxMode === "quick" ? 2.4 : 3.4;
      ctx.globalAlpha = comboPulse * env * 0.85;
      ctx.beginPath();
      ctx.arc(px, py, ringRadius, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    /* ================= SHARED PHYSICS UPDATERS ================= */

    // 3D tumbling velvet petals
    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.swayPhase += dt * 3.1;
      p.x += (p.vx + Math.sin(p.swayPhase) * 28) * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      p.flip += p.flipSpeed * dt;
      if (p.y > h + 40 || p.x > w + 60) {
        petals.splice(i, 1);
        continue;
      }
      drawVelvetPetal(ctx, p.x, p.y, p.size, p.rot, Math.cos(p.flip), p.c1, p.c2, p.alpha * env);
    }

    // Expanding water/impact ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += dt * 38;
      rp.alpha -= dt * 1.15;
      if (rp.alpha <= 0 || rp.r >= rp.maxR) {
        ripples.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = rp.alpha * env;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.38, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // Shattered icy glass shards (gravity + tumbling)
    for (let i = shards.length - 1; i >= 0; i--) {
      const sh = shards[i];
      sh.vy += 420 * dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.rot += sh.spin * dt;
      sh.alpha -= dt * 0.72;
      if (sh.alpha <= 0 || sh.y > h + 30) {
        shards.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      ctx.globalAlpha = sh.alpha * env;
      ctx.fillStyle = i % 2 === 0 ? "#E0F2FE" : "#7DD3FC";
      ctx.beginPath();
      ctx.moveTo(0, -sh.sz);
      ctx.lineTo(sh.sz * 0.65, 0);
      ctx.lineTo(-sh.sz * 0.25, sh.sz);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Floating embers / lightning sparks / champagne bubbles
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        sparks.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      const a = (1 - sp.life / sp.maxLife) * env;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = a;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Screen impact flash (lightning / shattered crystal)
    if (!reducedMotion && flashAlpha > 0.01) {
      ctx.fillStyle = flashColor;
      ctx.globalAlpha = flashAlpha;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();

    if (elapsedMs >= durationMs) {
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
