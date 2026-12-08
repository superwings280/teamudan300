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
export function UnderwaterAtmosphere() {
  const prefersReducedMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [bgFailed, setBgFailed] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(320, rect.width);
      height = Math.max(320, rect.height);
      const dpr = Math.min(1.75, window.devicePixelRatio || 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const hues = ["#FDE047", "#F59E0B", "#22D3EE", "#67E8F9", "#34D399"];
    const particles: OceanParticle[] = Array.from({ length: 58 }, (_, i) => {
      const isBubble = i < 24;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: isBubble ? 2.2 + Math.random() * 4.5 : 1.3 + Math.random() * 2.4,
        vy: isBubble ? -(0.38 + Math.random() * 0.58) : -(0.14 + Math.random() * 0.3),
        vx: (Math.random() - 0.5) * 0.32,
        phase: Math.random() * Math.PI * 2,
        kind: isBubble ? "bubble" : "plankton",
        hue: hues[i % hues.length],
        alpha: isBubble ? 0.24 + Math.random() * 0.3 : 0.34 + Math.random() * 0.48,
      };
    });

    const ambientFish = Array.from({ length: 5 }, (_, i) => ({
      x: (i / 5) * width,
      y: height * (0.18 + (i % 4) * 0.2),
      dir: (i % 2 === 0 ? 1 : -1) as 1 | -1,
      speed: 0.45 + (i % 3) * 0.22,
      scale: 0.65 + (i % 3) * 0.25,
      phase: i * 1.4,
      color: i % 2 === 0 ? "rgba(253, 224, 71, 0.18)" : "rgba(56, 189, 248, 0.16)",
    }));

    let time = 0;
    let rafId = 0;

    const render = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(render);
        return;
      }
      time += 0.016;
      ctx.clearRect(0, 0, width, height);

      // Slowly sweeping golden VIP casino spotlights
      for (let s = 0; s < 2; s++) {
        const originX = s === 0 ? width * 0.14 : width * 0.86;
        const sweep = Math.sin(time * 0.45 + s * 2.4) * 0.18;
        const baseAngle = s === 0 ? 0.52 + sweep : Math.PI - 0.52 + sweep;
        const beamLen = Math.max(width, height) * 0.95;
        ctx.save();
        ctx.translate(originX, -10);
        ctx.rotate(baseAngle);
        const beamGrad = ctx.createLinearGradient(0, 0, beamLen, 0);
        beamGrad.addColorStop(0, "rgba(254, 240, 138, 0.14)");
        beamGrad.addColorStop(0.55, "rgba(34, 211, 238, 0.05)");
        beamGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(beamLen, -beamLen * 0.12);
        ctx.lineTo(beamLen, beamLen * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Softly swimming golden/aqua fish silhouettes behind the cabinet
      for (const f of ambientFish) {
        f.x += f.speed * f.dir;
        if (f.dir === 1 && f.x > width + 80) f.x = -80;
        if (f.dir === -1 && f.x < -80) f.x = width + 80;
        const fy = f.y + Math.sin(time * 1.1 + f.phase) * 14;
        const wag = Math.sin(time * 4.8 + f.phase) * 0.25;
        ctx.save();
        ctx.translate(f.x, fy);
        ctx.scale(f.dir * f.scale, f.scale);
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.quadraticCurveTo(6, -11, -16, 0);
        ctx.quadraticCurveTo(6, 11, 22, 0);
        ctx.fill();
        ctx.save();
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
        ctx.restore();
      }

      for (const p of particles) {
        p.y += p.vy;
        p.x += p.vx + Math.sin(time * 1.4 + p.phase) * 0.22;

        if (p.y < -16) {
          p.y = height + 16;
          p.x = Math.random() * width;
        }
        if (p.x < -16) p.x = width + 16;
        if (p.x > width + 16) p.x = -16;

        ctx.save();
        if (p.kind === "bubble") {
          ctx.globalAlpha = p.alpha;
          ctx.strokeStyle = "rgba(165, 243, 252, 0.72)";
          ctx.fillStyle = "rgba(34, 211, 238, 0.12)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
          ctx.beginPath();
          ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.3, Math.max(0.7, p.r * 0.25), 0, Math.PI * 2);
          ctx.fill();
        } else {
          const pulse = 0.55 + 0.45 * Math.sin(time * 2.4 + p.phase);
          ctx.globalAlpha = p.alpha * pulse;
          ctx.fillStyle = p.hue;
          ctx.shadowColor = p.hue;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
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
            "radial-gradient(ellipse 72% 66% at 50% 48%, rgba(6,16,38,0.28) 0%, rgba(4,10,26,0.68) 68%, rgba(3,7,20,0.92) 100%)",
        }}
      />

      {/* Warm Macau gold chandelier top glow + turquoise aquarium depth caustics */}
      <div
        className="absolute inset-0 opacity-55"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 0%, rgba(250,204,21,0.24), transparent 44%), radial-gradient(circle at 16% 18%, rgba(34,211,238,0.25), transparent 42%), radial-gradient(circle at 84% 18%, rgba(245,158,11,0.22), transparent 42%)",
        }}
      />

      {/* Live Casino Canvas: Golden Spotlights, Swimming Aquarium Fish & Rising Bubbles */}
      {!prefersReducedMotion && (
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      )}
    </div>
  );
}
