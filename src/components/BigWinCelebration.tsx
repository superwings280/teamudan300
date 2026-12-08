import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  playCelebrationCoinCascade,
  stopSlotCelebrationSound,
} from "../lib/slotAudio";
import { formatIndianCredits } from "../lib/slotEngine";
import type { SlotWinTier } from "../types/slot";
import { SlotSymbolGraphic } from "./SlotArtwork";

interface BigWinCelebrationProps {
  tier: SlotWinTier;
  amount: number;
  jackpotBonus?: number;
  visible: boolean;
  muted?: boolean;
  onDismiss: () => void;
}

interface RainCoin {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  spinPhase: number;
  spinSpeed: number;
  tilt: number;
  depth: number;
  isPearl?: boolean;
}

interface SwimmingKoi {
  x: number;
  baseY: number;
  speed: number;
  direction: 1 | -1;
  scale: number;
  waveAmp: number;
  waveFreq: number;
  phase: number;
  bodyColor: string;
  accentColor: string;
}

interface PearlBubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  strokeColor: string;
}

interface SplashRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

interface TierVisualTheme {
  title: string;
  subtitle: string;
  eyebrow: string;
  cardBorder: string;
  cardBg: string;
  cardGlow: string;
  crestBorder: string;
  crestGlow: string;
  titleGradient: string;
  counterBorder: string;
  counterBg: string;
  counterText: string;
  ctaClass: string;
  backdropBg: string;
  symbol: "crown" | "diamond" | "mic";
}

function getTierTheme(tier: SlotWinTier): TierVisualTheme {
  if (tier === "JACKPOT") {
    return {
      title: "MAHARAJA JACKPOT",
      subtitle: "GRAND JACKPOT · OCEAN KING",
      eyebrow: "ROYAL TREASURE",
      cardBorder: "border-[#FEF08A]",
      cardBg: "from-[#321802]/96 via-[#1E0D02]/98 to-[#0B0501]/98",
      cardGlow:
        "shadow-[0_0_110px_rgba(251,191,36,0.62),0_0_50px_rgba(254,240,138,0.5),0_28px_70px_-14px_rgba(0,0,0,0.9)]",
      crestBorder: "border-[#FEF08A]",
      crestGlow: "shadow-[0_0_46px_rgba(251,191,36,0.85),0_0_24px_rgba(255,255,255,0.45)]",
      titleGradient: "from-[#FFFFFF] via-[#FEF08A] to-[#F59E0B]",
      counterBorder: "border-[#FBBF24]",
      counterBg: "from-[#451A03] via-[#2A1002] to-[#130701]",
      counterText: "text-[#FEF08A]",
      ctaClass:
        "border-[#FEF08A] bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#B45309] text-[#1C0F02] shadow-[0_12px_30px_-6px_rgba(251,191,36,0.78),inset_0_2px_0_rgba(255,255,255,0.7)]",
      backdropBg: "bg-[#120801]/84",
      symbol: "crown",
    };
  }

  if (tier === "MEGA") {
    return {
      title: "MAHARAJA MEGA WIN",
      subtitle: "MEGA WIN · GOLDEN CROWN",
      eyebrow: "IMPERIAL SURGE",
      cardBorder: "border-[#FDE047]",
      cardBg: "from-[#2D0A3E]/96 via-[#160B36]/98 to-[#07071A]/98",
      cardGlow:
        "shadow-[0_0_95px_rgba(232,121,249,0.52),0_0_44px_rgba(253,224,71,0.42),0_28px_70px_-14px_rgba(0,0,0,0.88)]",
      crestBorder: "border-[#FDE047]",
      crestGlow: "shadow-[0_0_42px_rgba(56,189,248,0.75),0_0_26px_rgba(253,224,71,0.45)]",
      titleGradient: "from-[#FFFBEB] via-[#FDE047] to-[#F97316]",
      counterBorder: "border-[#F59E0B]/90",
      counterBg: "from-[#35114A] via-[#1C0A36] to-[#0B061D]",
      counterText: "text-[#FEF08A]",
      ctaClass:
        "border-[#FEF08A] bg-gradient-to-b from-[#F59E0B] via-[#EA580C] to-[#9A3412] text-white shadow-[0_12px_30px_-6px_rgba(249,115,22,0.72),inset_0_2px_0_rgba(255,255,255,0.55)]",
      backdropBg: "bg-[#0A0419]/84",
      symbol: "diamond",
    };
  }

  return {
    title: "ROYAL BIG WIN",
    subtitle: "BIG WIN · GOLDEN REEF",
    eyebrow: "GOLDEN WAVE",
    cardBorder: "border-[#34D399]",
    cardBg: "from-[#063832]/96 via-[#05242A]/98 to-[#031219]/98",
    cardGlow:
      "shadow-[0_0_82px_rgba(16,185,129,0.48),0_0_38px_rgba(255,213,79,0.36),0_28px_70px_-16px_rgba(0,0,0,0.84)]",
    crestBorder: "border-[#FFD54F]",
    crestGlow: "shadow-[0_0_36px_rgba(16,185,129,0.65),0_0_22px_rgba(255,213,79,0.5)]",
    titleGradient: "from-[#FEF9C3] via-[#FDE047] to-[#34D399]",
    counterBorder: "border-[#34D399]/90",
    counterBg: "from-[#0A3E42] via-[#06272E] to-[#03141B]",
    counterText: "text-[#FFE787]",
    ctaClass:
      "border-[#FDE047] bg-gradient-to-b from-[#10B981] via-[#0D9488] to-[#0F514C] text-white shadow-[0_10px_28px_-6px_rgba(16,185,129,0.68),inset_0_2px_0_rgba(255,255,255,0.5)]",
    backdropBg: "bg-[#021216]/82",
    symbol: "mic",
  };
}

export function BigWinCelebration({
  tier,
  amount,
  jackpotBonus = 0,
  visible,
  muted = false,
  onDismiss,
}: BigWinCelebrationProps) {
  const prefersReducedMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [displayAmount, setDisplayAmount] = useState(0);

  const theme = getTierTheme(tier);

  // Sync Howler coin cascade with the roll-up climax & stop cleanly on dismiss
  useEffect(() => {
    if (!visible) {
      stopSlotCelebrationSound();
      return;
    }
    if (muted) return;
    const cascadeTimer = window.setTimeout(() => {
      playCelebrationCoinCascade(muted);
    }, 420);
    return () => {
      window.clearTimeout(cascadeTimer);
    };
  }, [visible, muted, tier]);

  // Smooth cubic-eased roll-up win counter
  useEffect(() => {
    if (!visible || amount <= 0) {
      setDisplayAmount(0);
      return;
    }
    if (prefersReducedMotion) {
      setDisplayAmount(amount);
      return;
    }
    const start = performance.now();
    const duration = tier === "JACKPOT" ? 1450 : tier === "MEGA" ? 1300 : 1120;
    let frameId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayAmount(Math.round(amount * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [visible, amount, tier, prefersReducedMotion]);

  // Distinct Tier-Specific 2D Canvas Visual Effects:
  // - BIG CATCH: Emerald ocean splash ripples + leaping golden marlin/koi + gold coin shower
  // - TSUNAMI MEGA: Multi-layered crashing cyan tidal wave surge + fast koi school + bubble foam + dual bursts
  // - TREASURE KING JACKPOT: Rotating radiant sunburst beams + glowing treasure eruption + gold coins & luminous pearls
  useEffect(() => {
    if (!visible || prefersReducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(320, rect.width);
      height = Math.max(240, rect.height);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const coinCount = tier === "JACKPOT" ? 96 : tier === "MEGA" ? 72 : 48;
    const coins: RainCoin[] = Array.from({ length: coinCount }, (_, idx) => {
      const depth = 0.62 + Math.random() * 0.72;
      const isBurst = tier !== "BIG" && idx < coinCount * 0.35;
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
      const burstSpeed = 6 + Math.random() * 6.5;
      return {
        x: isBurst ? width * 0.5 + (Math.random() - 0.5) * 60 : Math.random() * width,
        y: isBurst ? height * 0.52 : -Math.random() * height * 1.15 - 20,
        vx: isBurst ? Math.cos(angle) * burstSpeed : (Math.random() - 0.5) * 1.45,
        vy: isBurst ? Math.sin(angle) * burstSpeed - 1.5 : (3.1 + Math.random() * 3.8) * depth,
        radius: (8.5 + Math.random() * 7) * depth,
        spinPhase: Math.random() * Math.PI * 2,
        spinSpeed: 0.09 + Math.random() * 0.14,
        tilt: (Math.random() - 0.5) * 0.55,
        depth,
        isPearl: tier === "JACKPOT" && idx % 5 === 0,
      };
    });

    const koiCount = tier === "JACKPOT" ? 7 : tier === "MEGA" ? 6 : 4;
    const kois: SwimmingKoi[] = Array.from({ length: koiCount }, (_, i) => {
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const lane = (i + 0.65) / (koiCount + 0.35);
      const bodyPalette =
        tier === "MEGA"
          ? ["#38BDF8", "#00E5C4", "#FDE047"]
          : tier === "JACKPOT"
            ? ["#FDE047", "#F59E0B", "#FFF7C2"]
            : ["#00E5C4", "#FFD54F", "#FB923C"];
      return {
        x: dir === 1 ? -90 - i * 95 : width + 90 + i * 95,
        baseY: height * (0.14 + lane * 0.72),
        speed: (tier === "MEGA" ? 3.8 : 2.7) + (i % 3) * 0.7,
        direction: dir,
        scale: 0.88 + (i % 3) * 0.22,
        waveAmp: (tier === "MEGA" ? 30 : 22) + (i % 3) * 10,
        waveFreq: 0.011 + (i % 2) * 0.004,
        phase: i * 1.35,
        bodyColor: bodyPalette[i % bodyPalette.length],
        accentColor: i % 2 === 0 ? "#FFFBEB" : "#0EA5E9",
      };
    });

    const bubbles: PearlBubble[] = [];
    const ripples: SplashRipple[] = [];

    // Seed initial dramatic ripples
    for (let r = 0; r < 3; r++) {
      ripples.push({
        x: width * 0.5,
        y: height * 0.5,
        radius: 36 + r * 55,
        maxRadius: Math.max(width, height) * 0.65,
        alpha: 0.52 - r * 0.12,
        color:
          tier === "JACKPOT"
            ? "#FDE047"
            : tier === "MEGA"
              ? "#00C8FF"
              : "#00E5C4",
      });
    }

    let time = 0;
    let rafId = 0;

    const drawSwimmingKoi = (koi: SwimmingKoi, t: number) => {
      const y = koi.baseY + Math.sin(t * 0.05 + koi.phase + koi.x * koi.waveFreq) * koi.waveAmp;
      const dy = Math.cos(t * 0.05 + koi.phase + koi.x * koi.waveFreq) * koi.waveAmp * koi.waveFreq;
      const angle = Math.atan2(dy * koi.direction, 1);
      const wag = Math.sin(t * 0.24 + koi.phase) * 0.36;

      if (Math.random() < (tier === "MEGA" ? 0.36 : 0.24) && bubbles.length < 110) {
        bubbles.push({
          x: koi.x - koi.direction * 24 * koi.scale,
          y: y + (Math.random() - 0.5) * 14,
          r: 2 + Math.random() * 4,
          vy: -0.9 - Math.random() * 1.2,
          vx: (Math.random() - 0.5) * 0.7,
          alpha: 0.85,
          strokeColor: tier === "JACKPOT" ? "#FDE047" : "#67E8F9",
        });
      }

      ctx.save();
      ctx.translate(koi.x, y);
      ctx.scale(koi.direction * koi.scale, koi.scale);
      ctx.rotate(angle);

      ctx.strokeStyle =
        tier === "MEGA"
          ? "rgba(56, 189, 248, 0.36)"
          : tier === "JACKPOT"
            ? "rgba(253, 224, 71, 0.34)"
            : "rgba(0, 229, 196, 0.32)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-18, -14);
      ctx.quadraticCurveTo(-48, -18 + wag * 14, -76, -8);
      ctx.moveTo(-18, 14);
      ctx.quadraticCurveTo(-48, 18 + wag * 14, -76, 8);
      ctx.stroke();

      ctx.save();
      ctx.translate(-24, 0);
      ctx.rotate(wag);
      const tailGrad = ctx.createLinearGradient(0, 0, -28, 0);
      tailGrad.addColorStop(0, koi.bodyColor);
      tailGrad.addColorStop(1, "rgba(255, 251, 235, 0.88)");
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-16, -18, -28, -13);
      ctx.quadraticCurveTo(-18, 0, -28, 13);
      ctx.quadraticCurveTo(-16, 18, 0, 0);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = "rgba(255, 250, 220, 0.88)";
      ctx.beginPath();
      ctx.ellipse(2, -13, 12, 5.5, -0.55 + wag * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(2, 13, 12, 5.5, 0.55 - wag * 0.35, 0, Math.PI * 2);
      ctx.fill();

      const bodyGrad = ctx.createLinearGradient(-26, -12, 26, 12);
      bodyGrad.addColorStop(0, "#FFFBEB");
      bodyGrad.addColorStop(0.45, koi.bodyColor);
      bodyGrad.addColorStop(1, tier === "MEGA" ? "#0369A1" : "#9A3412");
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(27, 0);
      ctx.bezierCurveTo(22, -13, -6, -14, -26, 0);
      ctx.bezierCurveTo(-6, 14, 22, 13, 27, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = koi.accentColor;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.ellipse(3, 0, 10, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = "#0F172A";
      ctx.beginPath();
      ctx.arc(17, -4.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(17.7, -5.1, 0.85, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawCoinOrPearl = (coin: RainCoin) => {
      if (coin.isPearl) {
        ctx.save();
        ctx.translate(coin.x, coin.y);
        const pearlGrad = ctx.createRadialGradient(
          -coin.radius * 0.3,
          -coin.radius * 0.3,
          1,
          0,
          0,
          coin.radius
        );
        pearlGrad.addColorStop(0, "#FFFFFF");
        pearlGrad.addColorStop(0.55, "#E0F2FE");
        pearlGrad.addColorStop(1, "#FDE047");
        ctx.fillStyle = pearlGrad;
        ctx.beginPath();
        ctx.arc(0, 0, coin.radius * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      const cosSpin = Math.cos(coin.spinPhase);
      const scaleX = Math.max(0.16, Math.abs(cosSpin));
      const edgeThickness = (1 - scaleX) * 4.5 * coin.depth;

      ctx.save();
      ctx.translate(coin.x, coin.y);
      ctx.rotate(coin.tilt);

      ctx.fillStyle = "#9A6716";
      ctx.beginPath();
      ctx.ellipse(
        cosSpin >= 0 ? edgeThickness * 0.5 : -edgeThickness * 0.5,
        0,
        coin.radius * scaleX,
        coin.radius,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      const faceGrad = ctx.createLinearGradient(-coin.radius, -coin.radius, coin.radius, coin.radius);
      faceGrad.addColorStop(0, "#FFFBEB");
      faceGrad.addColorStop(0.4, "#FACC15");
      faceGrad.addColorStop(0.82, "#CA8A04");
      faceGrad.addColorStop(1, "#78350F");

      ctx.fillStyle = faceGrad;
      ctx.strokeStyle = "#78350F";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, coin.radius * scaleX, coin.radius, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (scaleX > 0.35) {
        ctx.strokeStyle = "rgba(255, 251, 235, 0.82)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(0, 0, coin.radius * scaleX * 0.7, coin.radius * 0.7, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    };

    const drawJackpotSunburst = (t: number) => {
      const cx = width * 0.5;
      const cy = height * 0.5;
      const maxLen = Math.hypot(width, height) * 0.75;
      const rayCount = 16;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.008);
      for (let i = 0; i < rayCount; i++) {
        const a0 = (i / rayCount) * Math.PI * 2;
        const a1 = a0 + (Math.PI / rayCount) * 0.75;
        const grad = ctx.createRadialGradient(0, 0, 20, 0, 0, maxLen);
        grad.addColorStop(0, "rgba(254, 240, 138, 0.28)");
        grad.addColorStop(0.5, "rgba(245, 158, 11, 0.11)");
        grad.addColorStop(1, "rgba(245, 158, 11, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, maxLen, a0, a1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    };

    const drawTsunamiWaves = (t: number) => {
      const layers = [
        { base: 0.76, amp: 24, speed: 0.075, fill: "rgba(0, 200, 255, 0.16)", stroke: "rgba(186, 230, 253, 0.45)" },
        { base: 0.84, amp: 32, speed: 0.105, fill: "rgba(14, 165, 233, 0.22)", stroke: "rgba(125, 211, 252, 0.55)" },
        { base: 0.91, amp: 20, speed: 0.135, fill: "rgba(2, 132, 199, 0.28)", stroke: "rgba(253, 224, 71, 0.45)" },
      ];
      for (let l = 0; l < layers.length; l++) {
        const layer = layers[l];
        ctx.save();
        ctx.beginPath();
        const baseY = height * layer.base;
        ctx.moveTo(0, height);
        for (let x = 0; x <= width + 24; x += 24) {
          const y =
            baseY +
            Math.sin(x * 0.011 + t * layer.speed + l * 1.9) * layer.amp +
            Math.cos(x * 0.023 - t * (layer.speed * 0.7)) * (layer.amp * 0.35);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = layer.fill;
        ctx.fill();
        ctx.strokeStyle = layer.stroke;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.restore();
      }
    };

    const render = () => {
      time += 1;
      ctx.clearRect(0, 0, width, height);

      // Tier-distinct backdrop layer
      if (tier === "JACKPOT") {
        drawJackpotSunburst(time);
      } else if (tier === "MEGA") {
        drawTsunamiWaves(time);
      } else {
        // BIG CATCH: Gentle sunlit emerald reef wave ribbons
        ctx.save();
        ctx.strokeStyle = "rgba(0, 229, 196, 0.24)";
        ctx.lineWidth = 2.2;
        for (let w = 0; w < 3; w++) {
          ctx.beginPath();
          const baseY = height * (0.24 + w * 0.26);
          for (let x = 0; x <= width; x += 26) {
            const y = baseY + Math.sin(x * 0.012 + time * 0.055 + w * 2) * 16;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // Periodically spawn expanding ocean splash / golden shockwave ripples
      if (time % (tier === "BIG" ? 36 : 24) === 0 && ripples.length < 7) {
        ripples.push({
          x: width * 0.5 + (Math.random() - 0.5) * 80,
          y: height * 0.5 + (Math.random() - 0.5) * 60,
          radius: 26,
          maxRadius: Math.max(width, height) * 0.62,
          alpha: 0.45,
          color:
            tier === "JACKPOT"
              ? "#FEF08A"
              : tier === "MEGA"
                ? "#38BDF8"
                : "#00E5C4",
        });
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.radius += tier === "MEGA" ? 6.4 : 4.5;
        rp.alpha *= 0.968;
        if (rp.alpha <= 0.02 || rp.radius >= rp.maxRadius) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = rp.alpha;
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Rising underwater bubbles
      if (tier === "MEGA" && Math.random() < 0.45 && bubbles.length < 110) {
        bubbles.push({
          x: Math.random() * width,
          y: height + 10,
          r: 2.5 + Math.random() * 5.5,
          vy: -2.2 - Math.random() * 2.4,
          vx: (Math.random() - 0.5) * 1.1,
          alpha: 0.78,
          strokeColor: "#7DD3FC",
        });
      }

      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        b.x += b.vx;
        b.y += b.vy;
        b.alpha -= 0.011;
        if (b.alpha <= 0 || b.y < -20) {
          bubbles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = b.alpha;
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.strokeStyle = b.strokeColor;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      for (const koi of kois) {
        koi.x += koi.speed * koi.direction;
        if (koi.direction === 1 && koi.x > width + 110) {
          koi.x = -110;
        } else if (koi.direction === -1 && koi.x < -110) {
          koi.x = width + 110;
        }
        drawSwimmingKoi(koi, time);
      }

      for (const coin of coins) {
        coin.x += coin.vx;
        coin.y += coin.vy;
        if (tier !== "BIG") {
          coin.vy = Math.min(8.5, coin.vy + 0.14);
        }
        coin.spinPhase += coin.spinSpeed;
        if (coin.y > height + 36) {
          coin.y = -24 - Math.random() * 80;
          coin.x = Math.random() * width;
          coin.vx = (Math.random() - 0.5) * 1.45;
          coin.vy = (3.1 + Math.random() * 3.8) * coin.depth;
        }
        drawCoinOrPearl(coin);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [visible, tier, prefersReducedMotion]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onDismiss}
          className={`fixed inset-0 z-[135] flex items-center justify-center overflow-hidden ${theme.backdropBg} backdrop-blur-xs`}
        >
          {/* Full-Viewport Tier-Specific Aquatic Celebration Canvas */}
          <canvas
            ref={canvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />

          <motion.div
            initial={{ scale: 0.8, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: "spring", stiffness: 310, damping: 20 }}
            onClick={(e) => e.stopPropagation()}
            className={`relative z-10 mx-4 flex w-full max-w-sm flex-col items-center rounded-3xl border-2 bg-gradient-to-b px-6 pt-6 pb-6 text-center ${theme.cardBorder} ${theme.cardBg} ${theme.cardGlow}`}
          >
            {/* Subtle top glass reflection bar */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-8 top-1.5 h-3 rounded-full bg-gradient-to-b from-white/25 to-transparent"
            />

            {/* Eyebrow badge */}
            <p className="mb-2 text-[10px] font-black tracking-[0.22em] text-amber-200/90 uppercase">
              {theme.eyebrow}
            </p>

            {/* Glowing Treasure Crest Emblem */}
            <motion.div
              animate={prefersReducedMotion ? undefined : { scale: [1, 1.05, 1] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
              className={`relative mb-2.5 flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 bg-[#06122A] p-1.5 ${theme.crestBorder} ${theme.crestGlow}`}
            >
              <div className="h-full w-full overflow-hidden rounded-full">
                <SlotSymbolGraphic symbol={theme.symbol} isWinning size="fill" />
              </div>
            </motion.div>

            {jackpotBonus > 0 && (
              <p className="mb-1.5 rounded-full border border-[#FEF08A]/80 bg-amber-500/20 px-3 py-0.5 text-[10px] font-black tracking-[0.14em] text-[#FEF08A] uppercase">
                Maharaja Jackpot Pool +{formatIndianCredits(jackpotBonus)}
              </p>
            )}

            {/* Grand Universal Indian-English Headline: ROYAL BIG WIN | MAHARAJA MEGA WIN | MAHARAJA JACKPOT */}
            <h3
              className={`font-display bg-gradient-to-b ${theme.titleGradient} bg-clip-text text-3xl leading-none font-black tracking-wider text-transparent drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)] sm:text-[38px]`}
            >
              {theme.title}
            </h3>
            <p className="mt-1.5 text-[11px] font-extrabold tracking-[0.18em] text-amber-100/90 uppercase">
              {theme.subtitle}
            </p>

            {/* Tabular Rolling Payout Counter */}
            <div
              className={`mt-3.5 w-full rounded-2xl border-2 bg-gradient-to-b px-5 py-3 shadow-[inset_0_2px_14px_rgba(0,0,0,0.65)] ${theme.counterBorder} ${theme.counterBg}`}
            >
              <p
                className={`font-mono-tabular text-3xl font-black tracking-tight sm:text-4xl ${theme.counterText}`}
              >
                +{formatIndianCredits(displayAmount)}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold tracking-wide text-cyan-100/80">
                Added to Your Fun Credits Wallet
              </p>
            </div>

            {/* Glossy Sculpted COLLECT CTA */}
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={onDismiss}
              className={`relative mt-5 inline-flex h-12 min-w-[220px] items-center justify-center overflow-hidden rounded-full border-2 px-8 text-sm font-black tracking-widest uppercase transition-all hover:brightness-110 ${theme.ctaClass}`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 top-1 h-2.5 rounded-full bg-white/35"
              />
              <span className="relative z-10">COLLECT WIN</span>
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
