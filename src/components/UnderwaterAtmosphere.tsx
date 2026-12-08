import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { BIOLUMINESCENT_REEF_BG_URL } from "./SlotArtwork";

interface OceanParticle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  kind: "bubble" | "plankton";
  hue: string;
  alpha: number;
}

/**
 * Dynamic Bioluminescent Deep-Sea Aquarium Atmosphere:
 * Layers the generated 3D reef cavern backdrop with drifting volumetric light shafts
 * and a lightweight 60 FPS canvas of softly rising ocean bubbles & bioluminescent motes.
 */
export function UnderwaterAtmosphere({
  isSpinning = false,
}: {
  isSpinning?: boolean;
}) {
  const prefersReducedMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spinningRef = useRef(isSpinning);
  const [bgFailed, setBgFailed] = useState(false);

  useEffect(() => {
    spinningRef.current = isSpinning;
  }, [isSpinning]);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(320, rect.width);
      height = Math.max(320, rect.height);
      const dpr = Math.min(1.25, window.devicePixelRatio || 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const hues = ["#FDE047", "#F59E0B", "#22D3EE", "#67E8F9", "#34D399"];
    const particles: OceanParticle[] = Array.from({ length: 28 }, (_, i) => {
      const isBubble = i < 14;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: isBubble ? 2.4 + Math.random() * 4.2 : 1.5 + Math.random() * 2.2,
        vy: isBubble ? -(0.42 + Math.random() * 0.52) : -(0.16 + Math.random() * 0.28),
        vx: (Math.random() - 0.5) * 0.28,
        phase: Math.random() * Math.PI * 2,
        kind: isBubble ? "bubble" : "plankton",
        hue: hues[i % hues.length],
        alpha: isBubble ? 0.25 + Math.random() * 0.28 : 0.36 + Math.random() * 0.42,
      };
    });

    const ambientFish = Array.from({ length: 3 }, (_, i) => ({
      x: (i / 3) * width,
      y: height * (0.22 + i * 0.24),
      dir: (i % 2 === 0 ? 1 : -1) as 1 | -1,
      speed: 0.48 + i * 0.16,
      scale: 0.72 + (i % 2) * 0.24,
      phase: i * 1.8,
      color: i % 2 === 0 ? "rgba(253, 224, 71, 0.16)" : "rgba(56, 189, 248, 0.15)",
    }));

    let time = 0;
    let frameTick = 0;
    let rafId = 0;

    const render = () => {
      rafId = requestAnimationFrame(render);
      if (document.hidden) return;

      frameTick += 1;
      // Keep canvas feather-light: 30 FPS idle, 15 FPS while reels spin so reels stay locked at 60 FPS
      const stride = spinningRef.current ? 4 : 2;
      if (frameTick % stride !== 0) return;

      const dt = stride * 0.016;
      time += dt;
      ctx.clearRect(0, 0, width, height);

      // Softly swimming golden/aqua fish silhouettes behind the cabinet
      for (const f of ambientFish) {
        f.x += f.speed * f.dir * stride * 0.55;
        if (f.dir === 1 && f.x > width + 80) f.x = -80;
        if (f.dir === -1 && f.x < -80) f.x = width + 80;
        const fy = f.y + Math.sin(time * 1.1 + f.phase) * 14;
        const wag = Math.sin(time * 5.2 + f.phase) * 0.28;
        ctx.save();
        ctx.translate(f.x, fy);
        ctx.scale(f.dir * f.scale, f.scale);
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.quadraticCurveTo(6, -11, -16, 0);
        ctx.quadraticCurveTo(6, 11, 22, 0);
        ctx.fill();
        ctx.translate(-15, 0);
        ctx.rotate(wag);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-14, -9);
        ctx.lineTo(-10, 0);
        ctx.lineTo(-14, 9);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Lightweight zero-shadowBlur bubbles & golden glow motes
      for (const p of particles) {
        p.y += p.vy * stride * 0.55;
        p.x += (p.vx + Math.sin(time * 1.3 + p.phase) * 0.2) * stride * 0.55;

        if (p.y < -14) {
          p.y = height + 14;
          p.x = Math.random() * width;
        }
        if (p.x < -14) p.x = width + 14;
        if (p.x > width + 14) p.x = -14;

        if (p.kind === "bubble") {
          ctx.globalAlpha = p.alpha;
          ctx.strokeStyle = "rgba(165, 243, 252, 0.72)";
          ctx.fillStyle = "rgba(34, 211, 238, 0.12)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
          ctx.beginPath();
          ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.3, Math.max(0.7, p.r * 0.25), 0, Math.PI * 2);
          ctx.fill();
        } else {
          const pulse = 0.55 + 0.45 * Math.sin(time * 2.2 + p.phase);
          // Outer soft halo (100x faster than ctx.shadowBlur)
          ctx.globalAlpha = p.alpha * pulse * 0.28;
          ctx.fillStyle = p.hue;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 2.4, 0, Math.PI * 2);
          ctx.fill();
          // Bright core
          ctx.globalAlpha = p.alpha * pulse;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [prefersReducedMotion]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#040B1B]"
    >
      {/* Opulent Royal Underwater Casino Palace Hall Backdrop */}
      {!bgFailed && (
        <img
          src={BIOLUMINESCENT_REEF_BG_URL}
          alt=""
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setBgFailed(true)}
          className="h-full w-full scale-[1.03] object-cover object-center opacity-85"
        />
      )}

      {/* Measured royal casino contrast vignette so the central golden cabinet commands focus */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 72% 66% at 50% 48%, rgba(6,16,38,0.26) 0%, rgba(4,10,26,0.68) 68%, rgba(3,7,20,0.92) 100%)",
        }}
      />

      {/* Warm Macau gold chandelier top glow + turquoise aquarium depth caustics */}
      <div
        className="absolute inset-0 opacity-55"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 0%, rgba(250,204,21,0.24), transparent 44%), radial-gradient(circle at 16% 18%, rgba(34,211,238,0.24), transparent 42%), radial-gradient(circle at 84% 18%, rgba(245,158,11,0.22), transparent 42%)",
        }}
      />

      {/* Ultra-Lightweight Aquarium Canvas (Zero shadowBlur, spin-throttled) */}
      {!prefersReducedMotion && (
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      )}
    </div>
  );
}
