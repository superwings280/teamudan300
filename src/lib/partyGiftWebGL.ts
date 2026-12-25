import type { PartyGiftEffectId, PartyGiftFxMode } from "../types/party";

export interface WebGLGiftTarget {
  x: number;
  y: number;
  radius: number;
}

export interface WebGLGiftRuntime {
  effectId: PartyGiftEffectId;
  fxMode: PartyGiftFxMode;
  durationMs: number;
  target: WebGLGiftTarget;
  senderOrigin: { x: number; y: number };
  comboRef: { current: number };
  comboPulseAtRef: { current: number };
  accentHex: string;
}

export type GiftShaderKind =
  | "heart"
  | "kiss"
  | "rose"
  | "fire_storm"
  | "rain_crystal"
  | "diamond_prism"
  | "palace_ocean";

function mapEffectToShaderKind(effectId: PartyGiftEffectId): { kindId: number; kind: GiftShaderKind } {
  switch (effectId) {
    case "ruby_heart_mini":
    case "heartbeat_pair":
    case "couple_blush":
    case "warm_hug":
    case "love_letter":
      return { kindId: 0, kind: "heart" };
    case "air_kiss_mini":
    case "flying_lips":
    case "sweet_kiss":
    case "forehead_kiss":
      return { kindId: 1, kind: "kiss" };
    case "velvet_rose_mini":
    case "rose_shower":
    case "candle_dinner":
      return { kindId: 2, kind: "rose" };
    case "angry_storm":
    case "jealous_fire":
      return { kindId: 3, kind: "fire_storm" };
    case "rain_drop_mini":
    case "pout_sorry":
    case "sad_rain":
    case "broken_heart":
    case "tears_pillow":
      return { kindId: 4, kind: "rain_crystal" };
    case "promise_ring":
      return { kindId: 5, kind: "diamond_prism" };
    case "couple_swing":
    case "honeymoon_yacht":
    case "proposal_fireworks":
    case "royal_wedding_palace":
    default:
      return { kindId: 6, kind: "palace_ocean" };
  }
}

function hexToRgbVec3(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return [r, g, b];
    }
  }
  return [0.95, 0.25, 0.42];
}

const VERT_SRC = `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

/**
 * Pure GPU WebGL 1.0 Fragment Shader Suite (Zero Static Images!)
 * Renders real-time volumetric FBM fire/clouds/water, raymarched 3D PBR ruby heart,
 * glossy 3D lipstick kiss aura, rotating prismatic diamond with RGB dispersion,
 * spiral velvet rose blossom, and golden palace ocean aurora + fireworks.
 */
const FRAG_SRC = `
precision mediump float;

uniform vec2 uRes;
uniform float uTime;
uniform float uProgress;
uniform vec2 uTarget;
uniform vec2 uSender;
uniform float uRadius;
uniform vec3 uAccent;
uniform int uKind;
uniform int uMode; // 0=quick, 1=spotlight, 2=cinematic, 3=premiere
uniform float uComboPulse;

const float PI = 3.14159265;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

float heartbeat(float t) {
  float c = fract(t * 1.45);
  float d1 = (c - 0.14) / 0.045;
  float d2 = (c - 0.30) / 0.055;
  float p1 = exp(-(d1 * d1)) * 0.24;
  float p2 = exp(-(d2 * d2)) * 0.36;
  return 1.0 + p1 + p2;
}

// Smooth 2D signed distance to glossy heart
float sdHeart(vec2 p) {
  p.x = abs(p.x);
  if (p.y + p.x > 1.0) {
    return sqrt(dot(p - vec2(0.25, 0.75), p - vec2(0.25, 0.75))) - 0.35355339;
  }
  return sqrt(min(
    dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)),
    dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0))
  )) * sign(p.x - p.y);
}

// Smooth 3D puffy heart heightfield normal lighting (true PBR glassy sheen!)
vec4 shade3DHeart(vec2 uv, float scale, float pulse, vec3 baseCol) {
  vec2 p = uv / scale;
  p.y += 0.45;
  float d = sdHeart(p);
  float glow = exp(-max(d, 0.0) * 6.0) * (0.65 + 0.35 * pulse);
  if (d > 0.0) {
    // Subsurface crimson scatter halo
    float rd = (d - fract(uTime * 1.45) * 0.9) / 0.045;
    float ring = exp(-(rd * rd)) * (1.0 - fract(uTime * 1.45));
    vec3 hCol = mix(baseCol, vec3(1.0, 0.65, 0.75), ring * 0.7) * (glow * 0.85 + ring * 1.1);
    return vec4(hCol, clamp(glow * 0.62 + ring * 0.75, 0.0, 1.0));
  }
  // Real 3D puffed hemisphere elevation inside SDF
  float h = sqrt(max(0.0, -d * 1.85));
  float eps = 0.015;
  float hx = sqrt(max(0.0, -sdHeart(p + vec2(eps, 0.0)) * 1.85));
  float hy = sqrt(max(0.0, -sdHeart(p + vec2(0.0, eps)) * 1.85));
  vec3 n = normalize(vec3((h - hx) / eps, (h - hy) / eps, 0.85));

  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  vec3 light1 = normalize(vec3(-0.45, 0.65, 0.82));
  vec3 light2 = normalize(vec3(0.55, -0.35, 0.6));
  float diff = max(dot(n, light1), 0.0);
  float spec1 = pow(max(dot(reflect(-light1, n), viewDir), 0.0001), 42.0);
  float spec2 = pow(max(dot(reflect(-light2, n), viewDir), 0.0001), 22.0);
  float fresnel = pow(max(1.0 - max(dot(n, viewDir), 0.0), 0.0001), 2.8);
  // Caustic inner shimmer
  float vein = fbm(p * 4.5 - vec2(0.0, uTime * 0.8));

  vec3 col = baseCol * (0.35 + diff * 0.95 + vein * 0.35);
  col += vec3(1.0, 0.92, 0.95) * (spec1 * 1.35 + spec2 * 0.45);
  col += vec3(1.0, 0.55, 0.72) * fresnel * 0.95;
  col += vec3(1.0, 0.12, 0.32) * smoothstep(0.0, 0.25, -d) * 0.28;
  return vec4(col, 0.96);
}

// Smooth volumetric glossy lipstick kiss SDF + liquid specular highlight
vec4 shade3DKiss(vec2 uv, float scale, float pucker) {
  vec2 p = uv / scale;
  p.x *= (1.0 + pucker * 0.24);
  // Upper cupid-bow lobe
  float kx = p.x / 0.14;
  float arch = -0.18 * cos(p.x * 3.1) + 0.06 * exp(-(kx * kx));
  float dTop = abs(p.y - arch - 0.14) - max(0.0, 0.22 * (1.0 - p.x * p.x * 1.15));
  // Lower fuller lobe
  float dBot = abs(p.y + 0.17) - max(0.0, 0.27 * (1.0 - p.x * p.x * 1.05));
  float d = min(dTop, dBot);
  if (abs(p.x) > 0.95) d = max(d, abs(p.x) - 0.95);

  float halo = exp(-max(d, 0.0) * 6.5);
  // Sparkling lipstick dust around kiss
  float glint = pow(max(noise(uv * 16.0 - vec2(0.0, uTime * 2.5)), 0.0001), 18.0) * halo * 2.4;
  if (d > 0.0) {
    vec3 gCol = vec3(1.0, 0.22, 0.45) * halo * 0.65 + vec3(1.0, 0.92, 0.72) * glint;
    return vec4(gCol, clamp(halo * 0.5 + glint, 0.0, 1.0));
  }
  float h = sqrt(max(0.0, -d * 3.4));
  float crease = smoothstep(0.0, 0.055, abs(p.y - 0.01 + 0.03 * sin(p.x * 2.2)));
  float spec = pow(max(0.0001, sin((p.x + 0.25) * 4.5) * (1.0 - abs(p.y + 0.14) * 5.0)), 6.0);
  float rim = pow(max(1.0 - clamp(h, 0.0, 1.0), 0.0001), 2.2);
  // Natural silk lip groove texture
  float groove = 0.9 + 0.1 * sin(p.x * 52.0 + fbm(p * 12.0) * 3.0);

  vec3 col = mix(vec3(0.45, 0.02, 0.14), vec3(0.98, 0.16, 0.38), h * 0.92) * groove * (0.45 + 0.55 * crease);
  col += vec3(1.0, 0.85, 0.92) * spec * 1.15;
  col += vec3(1.0, 0.42, 0.58) * rim * 0.75;
  return vec4(col, 0.94);
}

// Volumetric domain-warped FBM blackbody fire + plasma lightning
vec4 shadeFireStorm(vec2 uv, float intensity) {
  vec2 q = uv * vec2(1.8, 1.35);
  q.y -= uTime * 1.4;
  float warp = fbm(q + vec2(uTime * 0.35, -uTime * 0.8));
  float f = fbm(q * 1.55 + vec2(warp * 2.1, -uTime * 1.2));
  float radial = length(uv * vec2(1.0, 0.75));
  float mask = (1.0 - smoothstep(0.12, max(0.13, 1.15 * intensity), radial)) * smoothstep(-0.2, 0.55, f - radial * 0.38);

  // Blackbody temperature ramp (smoke -> deep red -> orange -> white-yellow)
  vec3 c = mix(vec3(0.28, 0.02, 0.05), vec3(0.95, 0.25, 0.04), smoothstep(0.05, 0.42, mask));
  c = mix(c, vec3(1.0, 0.82, 0.22), smoothstep(0.38, 0.72, mask));
  c = mix(c, vec3(1.0, 0.99, 0.92), smoothstep(0.72, 0.96, mask));

  // Periodic plasma lightning arc flashing inside storm cloud
  float flash = pow(max(0.0001, sin(uTime * 11.5) * sin(uTime * 23.0)), 6.0);
  float bolt = exp(-abs(uv.x - (fbm(vec2(uv.y * 5.0, uTime * 14.0)) - 0.5) * 0.55) * 34.0) * (1.0 - smoothstep(0.1, 1.1, abs(uv.y)));
  c += vec3(0.85, 0.92, 1.0) * bolt * (0.45 + flash * 2.2);

  return vec4(c * (1.25 + flash * 0.4), clamp(mask * 0.95 + bolt * (0.4 + flash), 0.0, 1.0));
}

// Rotating 3D volumetric diamond crystal with RGB chromatic dispersion
vec4 shadeDiamondPrism(vec2 uv) {
  float ang = uTime * 0.95;
  vec2 p = vec2(uv.x * cos(ang) - uv.y * sin(ang) * 0.35, uv.y);
  float facet = abs(p.x) * 1.15 + abs(p.y) * 0.92;
  float glow = exp(-max(facet - 0.38, 0.0) * 5.0);
  float a = atan(uv.y, uv.x);
  float rays = pow(max(abs(cos(a * 6.0 - uTime * 0.65)), 0.0001), 8.0) * exp(-length(uv) * 1.25);

  // RGB chromatic dispersion shimmer!
  float r = rays * (0.8 + 0.2 * sin(a * 3.0 + uTime * 2.0));
  float g = rays * (0.8 + 0.2 * sin(a * 3.0 + uTime * 2.0 + 2.1));
  float b = rays * (0.8 + 0.2 * sin(a * 3.0 + uTime * 2.0 + 4.2));
  vec3 col = vec3(r, g, b) * 1.35;

  if (facet < 0.42) {
    float spark = fbm(p * 14.0 + vec2(uTime * 1.2, -uTime * 0.9));
    vec3 internal = mix(vec3(0.28, 0.72, 1.0), vec3(1.0, 0.45, 0.92), spark);
    internal += vec3(1.0) * pow(max(0.0001, 1.0 - abs(p.x - p.y * 0.6) * 6.0), 4.0) * 1.1;
    internal += vec3(1.0, 0.95, 0.75) * smoothstep(0.36, 0.42, facet) * 1.4;
    col = mix(col, internal, 0.92);
    return vec4(col, 0.96);
  }
  return vec4(col + vec3(0.45, 0.85, 1.0) * glow * 0.55, clamp(glow * 0.65 + rays * 0.85, 0.0, 1.0));
}

// Volumetric spiral velvet rose blossom with golden dewdrop shimmer
vec4 shadeRoseBloom(vec2 uv, float bloom) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float spiral = sin(a * 5.0 - log(max(r, 0.02)) * 6.5 + uTime * 0.45);
  float petals = sin(r * 18.0 - spiral * 2.2 - bloom * 4.5);
  float mask = 1.0 - smoothstep(0.06, max(0.07, 0.78 * bloom + 0.14), r);
  float edge = smoothstep(-0.2, 0.85, petals);
  vec3 col = mix(vec3(0.32, 0.01, 0.10), vec3(0.95, 0.12, 0.34), edge);
  col = mix(col, vec3(1.0, 0.72, 0.78), pow(max(edge, 0.0001), 4.0) * 0.8);
  // Dewdrop gold sparkle highlights
  float dew = pow(max(noise(uv * 18.0 + uTime * 0.4), 0.0001), 16.0) * mask * 3.5;
  col += vec3(1.0, 0.94, 0.78) * dew;
  // Soft warm bokeh halo
  float halo = exp(-r * 2.6) * 0.55;
  return vec4(col * mask + vec3(1.0, 0.28, 0.45) * halo, clamp(mask * 0.95 + halo * 0.55, 0.0, 1.0));
}

// Volumetric moody rain streaks + rolling FBM storm mist + glistening water ripples
vec4 shadeRainCrystal(vec2 uv) {
  float mist = fbm(uv * 2.8 + vec2(uTime * 0.2, -uTime * 0.15));
  vec2 rainUv = uv * vec2(12.0, 3.2) + vec2(uv.y * 1.6, uTime * 5.5);
  float streak = pow(max(noise(rainUv), 0.0001), 11.0) * 1.9;
  float r = length(uv);
  float ripple = sin(r * 24.0 - uTime * 8.0) * exp(-r * 2.8) * smoothstep(0.05, 0.5, uProgress);
  float cloud = (1.0 - smoothstep(0.1, 0.85, length(vec2(uv.x * 0.65, uv.y - 0.52)))) * mist;
  vec3 col = vec3(0.45, 0.72, 0.98) * (streak * 0.95 + max(0.0, ripple) * 1.25);
  col += vec3(0.18, 0.26, 0.42) * cloud * 1.1;
  float a = clamp(streak * 0.7 + cloud * 0.65 + max(0.0, ripple) * 0.65, 0.0, 1.0);
  return vec4(col, a);
}

// Panoramic golden aurora + shimmering moonlight water waves + GPU radial fireworks
vec4 shadePalaceOcean(vec2 rawUv) {
  // Aurora sky waves
  float wave = fbm(vec2(rawUv.x * 1.8 + uTime * 0.22, rawUv.y * 2.2 - uTime * 0.18));
  float aurora = smoothstep(0.25, 0.85, wave) * smoothstep(-0.3, 0.6, rawUv.y);
  vec3 col = mix(vec3(0.12, 0.05, 0.25), vec3(0.98, 0.75, 0.22), aurora * 0.85);
  col += vec3(0.95, 0.28, 0.58) * smoothstep(0.5, 0.95, fbm(rawUv * 3.0 + uTime * 0.35)) * 0.38;

  // Shimmering animated water reflection below horizon
  if (rawUv.y < -0.1) {
    float wy = abs(rawUv.y + 0.1);
    float glint = pow(max(noise(vec2(rawUv.x * 14.0 / (wy + 0.18), 1.0 / (wy + 0.06) + uTime * 2.8)), 0.0001), 7.0);
    col += vec3(1.0, 0.90, 0.55) * glint * smoothstep(0.0, 0.3, wy) * 1.45;
  }

  // Three asynchronous GPU firework chrysanthemum bursts
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float phase = fract(uTime * (0.48 + fi * 0.11) + fi * 0.37);
    vec2 center = vec2((fi - 1.0) * 0.58 + sin(fi * 3.1) * 0.18, 0.25 + cos(fi * 2.3) * 0.16);
    vec2 d = rawUv - center;
    float r = length(d);
    float ang = atan(d.y, d.x);
    float sparks = pow(max(abs(cos(ang * 16.0 + fi * 2.0)), 0.0001), 14.0);
    float sr = (r - phase * 0.62) / 0.032;
    float shell = exp(-(sr * sr)) * (1.0 - phase);
    vec3 fCol = i == 0 ? vec3(1.0, 0.86, 0.28) : (i == 1 ? vec3(1.0, 0.32, 0.55) : vec3(0.32, 0.82, 1.0));
    col += fCol * shell * (0.65 + sparks * 2.4);
  }

  float alpha = clamp(aurora * 0.55 + length(col) * 0.35, 0.0, 0.94);
  return vec4(col, alpha);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  // Convert target to WebGL bottom-up coordinates
  vec2 targetGl = vec2(uTarget.x, uRes.y - uTarget.y);
  vec2 senderGl = vec2(uSender.x, uRes.y - uSender.y);

  // Flying projectile coordinate for quick/spotlight DP-targeted gifts
  float flyT = clamp(uProgress / 0.28, 0.0, 1.0);
  float easeFly = 1.0 - pow(max(1.0 - flyT, 0.0001), 3.0);
  vec2 midCtrl = mix(senderGl, targetGl, 0.5) + vec2(0.0, 95.0);
  vec2 pos = mix(mix(senderGl, midCtrl, easeFly), mix(midCtrl, targetGl, easeFly), easeFly);

  vec2 focal = (uMode <= 1) ? pos : (uRes * vec2(0.5, 0.56));
  float unit = (uMode == 0) ? (uRadius * 2.1)
             : (uMode == 1) ? (uRadius * 3.0)
             : (uMode == 2) ? min(uRes.x, uRes.y) * 0.42
             : min(uRes.x, uRes.y) * 0.68;

  vec2 uv = (frag - focal) / max(unit, 1.0);
  vec2 normUv = (frag - uRes * 0.5) / min(uRes.x, uRes.y);

  vec4 outCol = vec4(0.0);
  float pulse = 1.0 + uComboPulse * 0.22;

  if (uKind == 0) {
    float beat = heartbeat(uTime);
    outCol = shade3DHeart(uv, 0.62 * beat * pulse, beat - 1.0, uAccent);
  } else if (uKind == 1) {
    float pucker = sin(uTime * 3.5) * 0.5 + 0.5;
    outCol = shade3DKiss(uv, 0.74 * pulse, pucker);
  } else if (uKind == 2) {
    float bloom = smoothstep(0.0, 0.45, uProgress);
    outCol = shadeRoseBloom(uv, bloom * pulse);
  } else if (uKind == 3) {
    outCol = shadeFireStorm(uv, (uMode >= 2 ? 1.15 : 0.95) * pulse);
  } else if (uKind == 4) {
    outCol = shadeRainCrystal(uv);
  } else if (uKind == 5) {
    outCol = shadeDiamondPrism(uv);
  } else {
    outCol = shadePalaceOcean(normUv);
  }

  // Smooth fade-in and fade-out envelope
  float env = smoothstep(0.0, 0.08, uProgress) * (1.0 - smoothstep(0.84, 1.0, uProgress));
  // Subtle flying stardust flare during travel
  if (uMode <= 1 && flyT < 1.0) {
    float trailD = length(frag - pos);
    float flare = exp(-trailD * 0.045);
    outCol.rgb += vec3(1.0, 0.92, 0.75) * flare * 0.9;
    outCol.a = max(outCol.a, flare * 0.85);
  }

  outCol *= env;
  gl_FragColor = vec4(outCol.rgb * outCol.a, outCol.a);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

/**
 * Starts the pure GPU WebGL 1.0 volumetric gift shader engine.
 * Returns null if WebGL is unavailable so caller can safely fall back to lightweight particle FX.
 */
export function startGiftWebGLCanvas(
  canvas: HTMLCanvasElement,
  runtime: WebGLGiftRuntime,
  onComplete: () => void
): (() => void) | null {
  const gl =
    (canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false }) as WebGLRenderingContext | null) ||
    (canvas.getContext("experimental-webgl", { alpha: true, premultipliedAlpha: true }) as WebGLRenderingContext | null);
  if (!gl) return null;

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  if (!vs || !fs) return null;

  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW
  );
  const aPos = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  gl.useProgram(prog);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const uRes = gl.getUniformLocation(prog, "uRes");
  const uTime = gl.getUniformLocation(prog, "uTime");
  const uProgress = gl.getUniformLocation(prog, "uProgress");
  const uTarget = gl.getUniformLocation(prog, "uTarget");
  const uSender = gl.getUniformLocation(prog, "uSender");
  const uRadius = gl.getUniformLocation(prog, "uRadius");
  const uAccent = gl.getUniformLocation(prog, "uAccent");
  const uKind = gl.getUniformLocation(prog, "uKind");
  const uMode = gl.getUniformLocation(prog, "uMode");
  const uComboPulse = gl.getUniformLocation(prog, "uComboPulse");

  const { kindId } = mapEffectToShaderKind(runtime.effectId);
  const modeId =
    runtime.fxMode === "premiere"
      ? 3
      : runtime.fxMode === "cinematic"
        ? 2
        : runtime.fxMode === "spotlight"
          ? 1
          : 0;
  const accentRgb = hexToRgbVec3(runtime.accentHex);

  let w = window.innerWidth;
  let h = window.innerHeight;
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);

  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();
  window.addEventListener("resize", resize);

  const startMs = performance.now();
  let rafId = 0;
  let stopped = false;

  const frame = (now: number) => {
    if (stopped) return;
    const elapsedMs = now - startMs;
    const progress = Math.min(1, Math.max(0, elapsedMs / runtime.durationMs));
    const comboAgeSec = (now - runtime.comboPulseAtRef.current) / 1000;
    const comboPulse = comboAgeSec >= 0 && comboAgeSec < 0.45 ? Math.exp(-comboAgeSec * 7.5) : 0;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, elapsedMs / 1000);
    gl.uniform1f(uProgress, progress);
    gl.uniform2f(uTarget, runtime.target.x * dpr, runtime.target.y * dpr);
    gl.uniform2f(uSender, runtime.senderOrigin.x * dpr, runtime.senderOrigin.y * dpr);
    gl.uniform1f(uRadius, runtime.target.radius * dpr);
    gl.uniform3f(uAccent, accentRgb[0], accentRgb[1], accentRgb[2]);
    gl.uniform1i(uKind, kindId);
    gl.uniform1i(uMode, modeId);
    gl.uniform1f(uComboPulse, comboPulse);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    if (elapsedMs >= runtime.durationMs) {
      stopped = true;
      window.removeEventListener("resize", resize);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      onComplete();
      return;
    }
    rafId = window.requestAnimationFrame(frame);
  };

  rafId = window.requestAnimationFrame(frame);

  return () => {
    stopped = true;
    window.cancelAnimationFrame(rafId);
    window.removeEventListener("resize", resize);
    gl.deleteBuffer(buf);
    gl.deleteProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
  };
}
