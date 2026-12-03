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

    const hues = ["#22D3EE", "#67E8F9", "#A78BFA", "#FDE047", "#34D399"];
    const particles: OceanParticle[] = Array.from({ length: 44 }, (_, i) => {
      const isBubble = i < 20;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: isBubble ? 2.2 + Math.random() * 4.5 : 1.1 + Math.random() * 2.1,
        vy: isBubble ? -(0.35 + Math.random() * 0.55) : -(0.12 + Math.random() * 0.25),
        vx: (Math.random() - 0.5) * 0.28,
        phase: Math.random() * Math.PI * 2,
        kind: isBubble ? "bubble" : "plankton",
        hue: hues[i % hues.length],
        alpha: isBubble ? 0.22 + Math.random() * 0.28 : 0.28 + Math.random() * 0.45,
      };
    });

    let time = 0;
    let rafId = 0;

    const render = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(render);
        return;
      }
      time += 0.016;
      ctx.clearRect(0, 0, width, height);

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
          ctx.shadowBlur = 8;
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
      {/* Generated 3D Bioluminescent Reef Cavern Backdrop */}
      {!bgFailed && (
        <img
          src={BIOLUMINESCENT_REEF_BG_URL}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className="h-full w-full scale-105 object-cover object-center opacity-75"
        />
      )}

      {/* Measured contrast & depth vignette so the central cabinet stays razor sharp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 62% at 50% 48%, rgba(6,16,38,0.38) 0%, rgba(4,10,26,0.72) 68%, rgba(3,7,20,0.92) 100%)",
        }}
      />

      {/* Subtle volumetric turquoise & amethyst caustic light shafts */}
      <div
        className="absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            "radial-gradient(circle at 18% 12%, rgba(34,211,238,0.28), transparent 40%), radial-gradient(circle at 84% 16%, rgba(168,85,247,0.24), transparent 42%), radial-gradient(circle at 50% 94%, rgba(14,165,233,0.2), transparent 45%)",
        }}
      />

      {/* Lightweight Canvas: Gently Rising Ocean Bubbles & Glowing Bioluminescent Motes */}
      {!prefersReducedMotion && (
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      )}
    </div>
  );
}
