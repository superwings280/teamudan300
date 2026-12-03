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
    const duration = 1150;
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
  }, [visible, amount, prefersReducedMotion]);

  // Dual High-End 2D Canvas Effects:
  // 1) Raining 3D Spinning Gold Coins
  // 2) Swimming Golden Koi Celebration Wave with luminous water ripples & pearl bubbles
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

    // Effect 1: Raining 3D Gold Coins
    const coinCount = tier === "JACKPOT" ? 78 : tier === "MEGA" ? 60 : 46;
    const coins: RainCoin[] = Array.from({ length: coinCount }, () => {
      const depth = 0.65 + Math.random() * 0.7;
      return {
        x: Math.random() * width,
        y: -Math.random() * height * 1.15 - 20,
        vx: (Math.random() - 0.5) * 1.3,
        vy: (3.0 + Math.random() * 3.8) * depth,
        radius: (9 + Math.random() * 7) * depth,
        spinPhase: Math.random() * Math.PI * 2,
        spinSpeed: 0.09 + Math.random() * 0.13,
        tilt: (Math.random() - 0.5) * 0.55,
        depth,
      };
    });

    // Effect 2: Swimming Golden Koi Celebration Wave
    const koiCount = tier === "JACKPOT" ? 7 : tier === "MEGA" ? 5 : 4;
    const kois: SwimmingKoi[] = Array.from({ length: koiCount }, (_, i) => {
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const lane = (i + 0.7) / (koiCount + 0.4);
      return {
        x: dir === 1 ? -90 - i * 110 : width + 90 + i * 110,
        baseY: height * (0.14 + lane * 0.72),
        speed: 2.5 + (i % 3) * 0.65,
        direction: dir,
        scale: 0.9 + (i % 3) * 0.22,
        waveAmp: 22 + (i % 3) * 10,
        waveFreq: 0.011 + (i % 2) * 0.004,
        phase: i * 1.4,
        bodyColor: i % 3 === 0 ? "#FBBF24" : i % 3 === 1 ? "#F59E0B" : "#FB7185",
        accentColor: i % 2 === 0 ? "#E11D74" : "#FFF7D6",
      };
    });

    const bubbles: PearlBubble[] = [];

    let time = 0;
    let rafId = 0;

    const drawSwimmingKoi = (koi: SwimmingKoi, t: number) => {
      const y = koi.baseY + Math.sin(t * 0.045 + koi.phase + koi.x * koi.waveFreq) * koi.waveAmp;
      const dy = Math.cos(t * 0.045 + koi.phase + koi.x * koi.waveFreq) * koi.waveAmp * koi.waveFreq;
      const angle = Math.atan2(dy * koi.direction, 1);
      const wag = Math.sin(t * 0.22 + koi.phase) * 0.34;

      if (Math.random() < 0.24 && bubbles.length < 75) {
        bubbles.push({
          x: koi.x - koi.direction * 24 * koi.scale,
          y: y + (Math.random() - 0.5) * 12,
          r: 2 + Math.random() * 3.5,
          vy: -0.7 - Math.random() * 0.9,
          vx: (Math.random() - 0.5) * 0.5,
          alpha: 0.8,
        });
      }

      ctx.save();
      ctx.translate(koi.x, y);
      ctx.scale(koi.direction * koi.scale, koi.scale);
      ctx.rotate(angle);

      ctx.strokeStyle = "rgba(250, 204, 21, 0.26)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-18, -14);
      ctx.quadraticCurveTo(-48, -18 + wag * 14, -74, -8);
      ctx.moveTo(-18, 14);
      ctx.quadraticCurveTo(-48, 18 + wag * 14, -74, 8);
      ctx.stroke();

      ctx.save();
      ctx.translate(-24, 0);
      ctx.rotate(wag);
      const tailGrad = ctx.createLinearGradient(0, 0, -28, 0);
      tailGrad.addColorStop(0, koi.bodyColor);
      tailGrad.addColorStop(1, "rgba(255, 248, 220, 0.85)");
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-16, -18, -28, -13);
      ctx.quadraticCurveTo(-18, 0, -28, 13);
      ctx.quadraticCurveTo(-16, 18, 0, 0);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = "rgba(254, 240, 184, 0.88)";
      ctx.beginPath();
      ctx.ellipse(2, -13, 12, 5.5, -0.55 + wag * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(2, 13, 12, 5.5, 0.55 - wag * 0.35, 0, Math.PI * 2);
      ctx.fill();

      const bodyGrad = ctx.createLinearGradient(-26, -12, 26, 12);
      bodyGrad.addColorStop(0, "#FFF7C2");
      bodyGrad.addColorStop(0.45, koi.bodyColor);
      bodyGrad.addColorStop(1, "#9A3412");
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(27, 0);
      ctx.bezierCurveTo(22, -13, -6, -14, -26, 0);
      ctx.bezierCurveTo(-6, 14, 22, 13, 27, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = koi.accentColor;
      ctx.globalAlpha = 0.82;
      ctx.beginPath();
      ctx.ellipse(3, 0, 10, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = "#1C1917";
      ctx.beginPath();
      ctx.arc(17, -4.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(17.7, -5.1, 0.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const draw3DGoldCoin = (coin: RainCoin) => {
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
        ctx.strokeStyle = "rgba(255, 251, 235, 0.8)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(0, 0, coin.radius * scaleX * 0.7, coin.radius * 0.7, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    };

    const render = () => {
      time += 1;
      ctx.clearRect(0, 0, width, height);

      // Sunburst golden-violet ocean waves across backdrop
      ctx.save();
      ctx.strokeStyle = "rgba(250, 204, 21, 0.22)";
      ctx.lineWidth = 2;
      for (let w = 0; w < 3; w++) {
        ctx.beginPath();
        const baseY = height * (0.25 + w * 0.25);
        for (let x = 0; x <= width; x += 28) {
          const y = baseY + Math.sin(x * 0.012 + time * 0.05 + w * 2) * 16;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();

      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        b.x += b.vx;
        b.y += b.vy;
        b.alpha -= 0.012;
        if (b.alpha <= 0) {
          bubbles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = b.alpha;
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        ctx.strokeStyle = "#FDE047";
        ctx.lineWidth = 1;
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
        coin.spinPhase += coin.spinSpeed;
        if (coin.y > height + 30) {
          coin.y = -24 - Math.random() * 80;
          coin.x = Math.random() * width;
        }
        draw3DGoldCoin(coin);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [visible, tier, prefersReducedMotion]);

  const title =
    tier === "JACKPOT"
      ? "JACKPOT"
      : tier === "MEGA"
        ? "MEGA WIN"
        : "BIG WIN";

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onDismiss}
          className="fixed inset-0 z-[135] flex items-center justify-center overflow-hidden bg-[#040B1B]/82 backdrop-blur-xs"
        >
          {/* Full-Viewport Dual Canvas: Raining 3D Gold Coins + Swimming Golden Koi Wave */}
          <canvas
            ref={canvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />

          <motion.div
            initial={{ scale: 0.82, y: 18 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 21 }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 mx-4 flex w-full max-w-sm flex-col items-center rounded-3xl border-2 border-[#F5C451] bg-gradient-to-b from-[#0E244D]/96 via-[#081533]/98 to-[#040B1D]/98 px-6 pt-6 pb-6 text-center shadow-[0_0_70px_rgba(34,211,238,0.35),0_0_40px_rgba(250,204,21,0.3),0_28px_70px_-16px_rgba(0,0,0,0.8)]"
          >
            {/* Glowing Treasure Crest + 3D Golden Koi Emblem */}
            <div className="relative mb-2 flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-[#FDE047] bg-[#06122A] p-1.5 shadow-[0_0_32px_rgba(34,211,238,0.5),0_0_24px_rgba(250,204,21,0.45)]">
              <div className="h-full w-full overflow-hidden rounded-full">
                <SlotSymbolGraphic
                  symbol={tier === "JACKPOT" ? "crown" : tier === "MEGA" ? "diamond" : "mic"}
                  isWinning
                  size="fill"
                />
              </div>
            </div>

            {jackpotBonus > 0 && (
              <p className="mb-1 rounded-full border border-[#67E8F9]/75 bg-cyan-500/20 px-3 py-0.5 text-[10px] font-black tracking-[0.16em] text-[#67E8F9] uppercase">
                Progressive Reef Jackpot Won (+{formatIndianCredits(jackpotBonus)})
              </p>
            )}

            {/* Sculpted Metallic Gold BIG WIN Headline */}
            <h3
              className="font-display bg-gradient-to-b from-[#FFF7C2] via-[#FACC15] to-[#D97706] bg-clip-text text-4xl font-black tracking-wider text-transparent drop-shadow-[0_4px_12px_rgba(0,0,0,0.75)] sm:text-5xl"
            >
              {title}
            </h3>

            {/* Deep-Abyssal Gold Rolling Counter Bar */}
            <div className="mt-3 w-full rounded-2xl border-2 border-[#F5C451]/90 bg-gradient-to-b from-[#102B5C] via-[#0A1B3D] to-[#050E24] px-5 py-3 shadow-[inset_0_2px_12px_rgba(0,0,0,0.6)]">
              <p className="font-mono-tabular text-3xl font-black tracking-tight text-[#FFE787] sm:text-4xl">
                {formatIndianCredits(displayAmount)}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold tracking-wide text-cyan-200/85">
                Fun Credits Added to Wallet
              </p>
            </div>

            {/* Glossy Gold-Cyan COLLECT Pill CTA */}
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={onDismiss}
              className="mt-5 inline-flex h-12 min-w-[200px] items-center justify-center rounded-full border-2 border-[#FDE047] bg-gradient-to-b from-[#22D3EE] via-[#0284C7] to-[#0B3B6E] px-8 text-base font-black tracking-widest text-white uppercase shadow-[0_10px_28px_-6px_rgba(34,211,238,0.65),inset_0_2px_0_rgba(255,255,255,0.45)] transition-all hover:brightness-110"
            >
              COLLECT
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
