import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Coins,
  Crown,
  Gem,
  Gift,
  Lock,
  Sparkles,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { sendPartyRoomGift } from "../lib/partyApi";
import {
  preloadGiftStudioSprites,
  resolveLiveAvatarTarget,
  resolveSenderOrigin,
  startGiftCinemaCanvas,
} from "../lib/partyGiftCinemaEngine";
import { startGiftWebGLCanvas } from "../lib/partyGiftWebGL";
import { playGiftTierSound } from "../lib/partySoundEffects";
import { PARTY_GIFT_CATALOG, PARTY_WALLET_CONFIG } from "../lib/partyWalletCatalog";
import type {
  PartyGiftCatalogItem,
  PartyGiftCategory,
  PartyGiftEffectId,
  PartyGiftFxMode,
  PartyGiftSendEvent,
  PartyRoomSnapshot,
  PartyUserProfile,
  PartyWalletTransaction,
} from "../types/party";
import { PartyAvatar } from "./PartyLevelBadge";

/* ==================== PHOTOREALISTIC 3D STUDIO GIFT ASSETS ==================== */

type CanvasFxMode = "petals" | "rain" | "lightning" | "bokeh" | "prism" | "fireworks";

interface Gift3dVisualMeta {
  src: string;
  filter: string;
  accent: string;
  canvasMode: CanvasFxMode;
  sceneLabel: string;
}

const GIFT_3D_ASSETS = {
  rose: "/assets/gifts/gift_rose_3d.jpg",
  kiss: "/assets/gifts/gift_kiss_3d.jpg",
  ring: "/assets/gifts/gift_diamond_ring_3d.jpg",
  storm: "/assets/gifts/gift_storm_orb_3d.jpg",
  rainHeart: "/assets/gifts/gift_rain_heart_3d.jpg",
  palace: "/assets/gifts/gift_royal_palace_3d.jpg",
} as const;

export function getGift3dVisualMeta(effectId: PartyGiftEffectId): Gift3dVisualMeta {
  switch (effectId) {
    // ---- Quick Micro & Romantic Roses ----
    case "velvet_rose_mini":
      return {
        src: GIFT_3D_ASSETS.rose,
        filter: "saturate(1.18) contrast(1.06)",
        accent: "#E11D48",
        canvasMode: "petals",
        sceneLabel: "RED ROSE",
      };
    case "rose_shower":
      return {
        src: GIFT_3D_ASSETS.rose,
        filter: "saturate(1.25) contrast(1.08) brightness(1.06)",
        accent: "#F43F5E",
        canvasMode: "petals",
        sceneLabel: "VELVET ROSE STORM",
      };
    case "love_letter":
      return {
        src: GIFT_3D_ASSETS.rose,
        filter: "hue-rotate(-8deg) saturate(1.22) brightness(1.08)",
        accent: "#FB7185",
        canvasMode: "petals",
        sceneLabel: "SECRET VOW",
      };
    case "candle_dinner":
      return {
        src: GIFT_3D_ASSETS.rose,
        filter: "sepia(0.28) saturate(1.35) brightness(1.1)",
        accent: "#F59E0B",
        canvasMode: "bokeh",
        sceneLabel: "GOLDEN DATE",
      };

    // ---- Kiss, Hug, Heartbeat & Affection ----
    case "ruby_heart_mini":
      return {
        src: GIFT_3D_ASSETS.kiss,
        filter: "saturate(1.12) brightness(1.05)",
        accent: "#F43F5E",
        canvasMode: "bokeh",
        sceneLabel: "SWEET HEART",
      };
    case "air_kiss_mini":
    case "flying_lips":
      return {
        src: GIFT_3D_ASSETS.kiss,
        filter: "saturate(1.2) contrast(1.06)",
        accent: "#FB7185",
        canvasMode: "bokeh",
        sceneLabel: "FLYING CRYSTAL KISS",
      };
    case "couple_blush":
      return {
        src: GIFT_3D_ASSETS.kiss,
        filter: "hue-rotate(10deg) saturate(1.18) brightness(1.06)",
        accent: "#F472B6",
        canvasMode: "bokeh",
        sceneLabel: "SHY BLUSH",
      };
    case "heartbeat_pair":
      return {
        src: GIFT_3D_ASSETS.kiss,
        filter: "hue-rotate(-6deg) saturate(1.32) contrast(1.08)",
        accent: "#E11D48",
        canvasMode: "bokeh",
        sceneLabel: "HEARTBEAT PULSE",
      };
    case "sweet_kiss":
      return {
        src: GIFT_3D_ASSETS.kiss,
        filter: "saturate(1.32) contrast(1.1) brightness(1.08)",
        accent: "#BE123C",
        canvasMode: "bokeh",
        sceneLabel: "RUBY KISS PREMIERE",
      };
    case "warm_hug":
      return {
        src: GIFT_3D_ASSETS.kiss,
        filter: "sepia(0.18) saturate(1.3) brightness(1.12)",
        accent: "#EC4899",
        canvasMode: "petals",
        sceneLabel: "GOLDEN EMBRACE",
      };
    case "forehead_kiss":
      return {
        src: GIFT_3D_ASSETS.kiss,
        filter: "hue-rotate(18deg) saturate(1.22) brightness(1.1)",
        accent: "#DB2777",
        canvasMode: "prism",
        sceneLabel: "MOONLIGHT KISS",
      };

    // ---- Sad, Rain, Broken Crystal Heart ----
    case "rain_drop_mini":
    case "pout_sorry":
    case "sad_rain":
      return {
        src: GIFT_3D_ASSETS.rainHeart,
        filter: "saturate(1.08) brightness(1.05)",
        accent: "#38BDF8",
        canvasMode: "rain",
        sceneLabel: "CRYSTAL RAIN",
      };
    case "broken_heart":
      return {
        src: GIFT_3D_ASSETS.rainHeart,
        filter: "saturate(1.25) contrast(1.12)",
        accent: "#60A5FA",
        canvasMode: "rain",
        sceneLabel: "SHATTERED ICE HEART",
      };
    case "tears_pillow":
      return {
        src: GIFT_3D_ASSETS.rainHeart,
        filter: "hue-rotate(12deg) saturate(1.18) contrast(1.08)",
        accent: "#0EA5E9",
        canvasMode: "rain",
        sceneLabel: "MIDNIGHT RAIN",
      };

    // ---- Angry Lightning & Molten Storm ----
    case "angry_storm":
      return {
        src: GIFT_3D_ASSETS.storm,
        filter: "saturate(1.22) contrast(1.1)",
        accent: "#EF4444",
        canvasMode: "lightning",
        sceneLabel: "THUNDER RAGE STORM",
      };
    case "jealous_fire":
      return {
        src: GIFT_3D_ASSETS.storm,
        filter: "hue-rotate(-10deg) saturate(1.32) brightness(1.1)",
        accent: "#F97316",
        canvasMode: "lightning",
        sceneLabel: "INFERNO STORM",
      };

    // ---- Luxury Solitaire Diamond Ring ----
    case "promise_ring":
      return {
        src: GIFT_3D_ASSETS.ring,
        filter: "saturate(1.15) contrast(1.08) brightness(1.06)",
        accent: "#38BDF8",
        canvasMode: "prism",
        sceneLabel: "SOLITAIRE DIAMOND RING",
      };
    case "proposal_fireworks":
      return {
        src: GIFT_3D_ASSETS.ring,
        filter: "saturate(1.22) brightness(1.1)",
        accent: "#F43F5E",
        canvasMode: "fireworks",
        sceneLabel: "GRAND PROPOSAL",
      };

    // ---- Royal Grand Palaces & Luxury Premieres ----
    case "couple_swing":
      return {
        src: GIFT_3D_ASSETS.palace,
        filter: "hue-rotate(24deg) saturate(1.2) brightness(1.06)",
        accent: "#A855F7",
        canvasMode: "prism",
        sceneLabel: "STARLIGHT GALA",
      };
    case "honeymoon_yacht":
      return {
        src: GIFT_3D_ASSETS.palace,
        filter: "hue-rotate(-14deg) saturate(1.18) brightness(1.08)",
        accent: "#0EA5E9",
        canvasMode: "fireworks",
        sceneLabel: "LUXURY CRUISE GALA",
      };
    case "royal_wedding_palace":
    default:
      return {
        src: GIFT_3D_ASSETS.palace,
        filter: "saturate(1.2) contrast(1.08) brightness(1.08)",
        accent: "#F59E0B",
        canvasMode: "fireworks",
        sceneLabel: "ROYAL WEDDING PALACE",
      };
  }
}

export function GiftEmblemArtwork({
  effectId,
  className = "h-10 w-10",
  blendScreen = true,
}: {
  effectId: PartyGiftEffectId;
  className?: string;
  blendScreen?: boolean;
}) {
  const meta = getGift3dVisualMeta(effectId);
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl ${className}`}
        style={{
          background: `radial-gradient(circle, ${meta.accent}55 0%, #140f17 85%)`,
        }}
        aria-hidden="true"
      >
        <Gem className="h-1/2 w-1/2 text-white/90" />
      </div>
    );
  }

  return (
    <img
      src={meta.src}
      alt={meta.sceneLabel}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} select-none object-contain ${blendScreen ? "mix-blend-screen" : ""}`}
      style={{ filter: meta.filter }}
      draggable={false}
    />
  );
}

/* ==================== 60FPS HTML5 CANVAS PHYSICS PARTICLE ENGINE ==================== */

interface PetalParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  tilt: number;
  tiltSpeed: number;
  hue: string;
  alpha: number;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
  thickness: number;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  gravity: number;
}

interface FireworkShell {
  x: number;
  y: number;
  vy: number;
  targetY: number;
  color: string;
}

interface BokehOrb {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  phase: number;
  color: string;
}

function PartyGiftCanvasFX({
  mode,
  accentHex,
  intensity = "medium",
}: {
  mode: CanvasFxMode;
  accentHex: string;
  intensity?: "light" | "medium" | "high";
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", handleResize);

    const scale = intensity === "high" ? 1.35 : intensity === "light" ? 0.65 : 1;
    let rafId = 0;
    let frame = 0;

    // Scene state containers
    const petals: PetalParticle[] = [];
    const drops: RainDrop[] = [];
    const ripples: Ripple[] = [];
    const sparks: Spark[] = [];
    const shells: FireworkShell[] = [];
    const orbs: BokehOrb[] = [];

    const drawLightningBolt = (x1: number, y1: number, x2: number, y2: number, depth: number) => {
      if (depth <= 0) {
        ctx.lineTo(x2, y2);
        return;
      }
      const midX = (x1 + x2) / 2 + (Math.random() - 0.5) * depth * 22;
      const midY = (y1 + y2) / 2 + (Math.random() - 0.5) * 14;
      drawLightningBolt(x1, y1, midX, midY, depth - 1);
      drawLightningBolt(midX, midY, x2, y2, depth - 1);
    };

    if (mode === "petals") {
      const count = Math.round(38 * scale);
      const colors = ["#E11D48", "#BE123C", "#FB7185", "#9F1239", "#FDE047"];
      for (let i = 0; i < count; i++) {
        petals.push({
          x: Math.random() * width,
          y: -Math.random() * height,
          vx: (Math.random() - 0.5) * 1.4,
          vy: 1.8 + Math.random() * 2.4,
          size: 8 + Math.random() * 11,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.045,
          tilt: Math.random() * Math.PI * 2,
          tiltSpeed: 0.03 + Math.random() * 0.045,
          hue: colors[i % colors.length],
          alpha: 0.72 + Math.random() * 0.28,
        });
      }
    } else if (mode === "rain") {
      const count = Math.round(85 * scale);
      for (let i = 0; i < count; i++) {
        drops.push({
          x: Math.random() * (width + 140),
          y: Math.random() * height,
          len: 20 + Math.random() * 28,
          speed: 13 + Math.random() * 9,
          alpha: 0.25 + Math.random() * 0.55,
          thickness: 1 + Math.random() * 1.2,
        });
      }
    } else if (mode === "bokeh" || mode === "prism") {
      const count = Math.round(30 * scale);
      const palette =
        mode === "prism"
          ? ["#FFFFFF", "#BAE6FD", "#FDE047", "#FBCFE8", accentHex]
          : ["#FDE047", "#FB7185", "#F43F5E", "#FDE68A", accentHex];
      for (let i = 0; i < count; i++) {
        orbs.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: mode === "prism" ? 3 + Math.random() * 9 : 10 + Math.random() * 28,
          vy: -0.45 - Math.random() * 1.15,
          vx: (Math.random() - 0.5) * 0.55,
          alpha: 0.25 + Math.random() * 0.5,
          phase: Math.random() * Math.PI * 2,
          color: palette[i % palette.length],
        });
      }
    }

    const spawnFireworkBurst = (bx: number, by: number, color: string) => {
      const count = Math.round(52 * scale);
      for (let i = 0; i < count; i++) {
        const theta = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
        const speed = 2 + Math.random() * 5.2;
        sparks.push({
          x: bx,
          y: by,
          vx: Math.cos(theta) * speed,
          vy: Math.sin(theta) * speed,
          life: 0,
          maxLife: 45 + Math.random() * 38,
          color: i % 5 === 0 ? "#FFFFFF" : color,
          size: 1.8 + Math.random() * 2.2,
          gravity: 0.085,
        });
      }
    };

    const fwColors = ["#FDE047", "#FB7185", "#38BDF8", "#F59E0B", "#FFFFFF"];

    if (mode === "fireworks") {
      // Launch instant opening volley so there is zero empty wait
      spawnFireworkBurst(width * 0.28, height * 0.26, "#FDE047");
      spawnFireworkBurst(width * 0.72, height * 0.24, "#FB7185");
    }

    const render = () => {
      frame += 1;
      ctx.clearRect(0, 0, width, height);

      if (mode === "petals") {
        for (const p of petals) {
          p.y += p.vy;
          p.x += p.vx + Math.sin(p.tilt) * 0.9;
          p.angle += p.spin;
          p.tilt += p.tiltSpeed;
          if (p.y > height + 30) {
            p.y = -25;
            p.x = Math.random() * width;
          }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          const scaleX = Math.max(0.22, Math.abs(Math.cos(p.tilt)));
          ctx.scale(scaleX, 1);
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.hue;
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.bezierCurveTo(p.size * 0.95, -p.size * 0.5, p.size * 0.85, p.size * 0.85, 0, p.size);
          ctx.bezierCurveTo(-p.size * 0.85, p.size * 0.85, -p.size * 0.95, -p.size * 0.5, 0, -p.size);
          ctx.fill();
          ctx.restore();
        }
      } else if (mode === "rain") {
        ctx.strokeStyle = "rgba(186, 230, 253, 0.7)";
        ctx.lineCap = "round";
        for (const d of drops) {
          d.x -= d.speed * 0.22;
          d.y += d.speed;
          if (d.y > height - 20) {
            if (Math.random() < 0.28) {
              ripples.push({ x: d.x, y: height - 12 - Math.random() * 60, r: 2, maxR: 18 + Math.random() * 14, alpha: 0.45 });
            }
            d.y = -30;
            d.x = Math.random() * (width + 140);
          }
          ctx.globalAlpha = d.alpha;
          ctx.lineWidth = d.thickness;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + d.len * 0.22, d.y - d.len);
          ctx.stroke();
        }
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.r += 0.9;
          rp.alpha -= 0.015;
          if (rp.alpha <= 0 || rp.r >= rp.maxR) {
            ripples.splice(i, 1);
            continue;
          }
          ctx.globalAlpha = rp.alpha;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.35, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (mode === "lightning") {
        // Rising fiery embers
        if (sparks.length < Math.round(70 * scale)) {
          sparks.push({
            x: Math.random() * width,
            y: height + 10,
            vx: (Math.random() - 0.5) * 1.8,
            vy: -(2.4 + Math.random() * 4.5),
            life: 0,
            maxLife: 70 + Math.random() * 55,
            color: Math.random() < 0.4 ? "#FDE047" : Math.random() < 0.7 ? "#F97316" : "#EF4444",
            size: 1.6 + Math.random() * 2.8,
            gravity: -0.02,
          });
        }
        // Periodic dramatic branching lightning bolt
        if (frame % 38 === 0 || frame % 67 === 0) {
          const startX = width * (0.18 + Math.random() * 0.64);
          const endX = startX + (Math.random() - 0.5) * 180;
          ctx.save();
          ctx.fillStyle = "rgba(255, 220, 190, 0.14)";
          ctx.fillRect(0, 0, width, height);
          ctx.strokeStyle = "#FEF08A";
          ctx.lineWidth = 2.6;
          ctx.shadowColor = "#F97316";
          ctx.shadowBlur = 20;
          ctx.beginPath();
          ctx.moveTo(startX, 0);
          drawLightningBolt(startX, 0, endX, height * 0.68, 4);
          ctx.stroke();
          ctx.restore();
        }
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.x += s.vx + Math.sin(frame * 0.05 + i) * 0.4;
          s.y += s.vy;
          s.vy += s.gravity;
          s.life += 1;
          if (s.life >= s.maxLife) {
            sparks.splice(i, 1);
            continue;
          }
          const alpha = 1 - s.life / s.maxLife;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = s.color;
          ctx.shadowColor = s.color;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (mode === "bokeh" || mode === "prism") {
        for (const o of orbs) {
          o.y += o.vy;
          o.x += o.vx + Math.sin(frame * 0.02 + o.phase) * 0.35;
          if (o.y < -40) {
            o.y = height + 40;
            o.x = Math.random() * width;
          }
          const pulse = 0.65 + 0.35 * Math.sin(frame * 0.07 + o.phase);
          ctx.save();
          ctx.globalAlpha = o.alpha * pulse;
          if (mode === "prism") {
            // Crisp 4-point diamond star flare
            ctx.translate(o.x, o.y);
            ctx.rotate(frame * 0.015 + o.phase);
            ctx.fillStyle = o.color;
            ctx.shadowColor = o.color;
            ctx.shadowBlur = 12;
            const len = o.r * 2.1;
            ctx.beginPath();
            ctx.moveTo(0, -len);
            ctx.quadraticCurveTo(0, 0, len, 0);
            ctx.quadraticCurveTo(0, 0, 0, len);
            ctx.quadraticCurveTo(0, 0, -len, 0);
            ctx.quadraticCurveTo(0, 0, 0, -len);
            ctx.fill();
          } else {
            const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r);
            g.addColorStop(0, o.color);
            g.addColorStop(1, "transparent");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      } else if (mode === "fireworks") {
        if (frame % 32 === 0 && shells.length < 4) {
          shells.push({
            x: width * (0.14 + Math.random() * 0.72),
            y: height,
            vy: -(9.5 + Math.random() * 3.5),
            targetY: height * (0.16 + Math.random() * 0.3),
            color: fwColors[Math.floor(Math.random() * fwColors.length)],
          });
        }
        for (let i = shells.length - 1; i >= 0; i--) {
          const sh = shells[i];
          sh.y += sh.vy;
          sh.vy += 0.08;
          ctx.save();
          ctx.fillStyle = sh.color;
          ctx.shadowColor = sh.color;
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(sh.x, sh.y, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          if (sh.y <= sh.targetY || sh.vy >= 0) {
            spawnFireworkBurst(sh.x, sh.y, sh.color);
            shells.splice(i, 1);
          }
        }
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.x += s.vx;
          s.y += s.vy;
          s.vy += s.gravity;
          s.vx *= 0.985;
          s.life += 1;
          if (s.life >= s.maxLife) {
            sparks.splice(i, 1);
            continue;
          }
          const alpha = 1 - s.life / s.maxLife;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = s.color;
          ctx.shadowColor = s.color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * alpha + 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
    };
  }, [mode, accentHex, intensity]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 h-full w-full"
      aria-hidden="true"
    />
  );
}

/* ==================== DARK LUXURY 3D GIFT DRAWER ==================== */

const GIFT_CATEGORY_TABS: { id: "all" | PartyGiftCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "romantic", label: "Romantic" },
  { id: "affection", label: "Kiss & Hug" },
  { id: "mood", label: "Mood" },
  { id: "royal", label: "Royal" },
];

function formatDurationBadge(gift: PartyGiftCatalogItem): string {
  if (gift.fxMode === "quick") return "Direct";
  return `${Math.round(gift.durationMs / 1000)}s`;
}

function resolveEventFxMode(ev: PartyGiftSendEvent): PartyGiftFxMode {
  if (ev.fxMode) return ev.fxMode;
  if (ev.unitCoins >= 8000) return "premiere";
  if (ev.unitCoins >= 599) return "cinematic";
  if (ev.unitCoins >= 79) return "spotlight";
  return "quick";
}

interface PartyGiftDrawerModalProps {
  room: PartyRoomSnapshot;
  profile: PartyUserProfile;
  sessionToken?: string;
  initialTargetPartyId?: string;
  canUseGifting: boolean;
  onWalletUpdated: (next: {
    walletCoins: number;
    withdrawalDiamonds: number;
    walletTransactions: PartyWalletTransaction[];
  }) => void;
  onProfileUpdated?: (profile: PartyUserProfile) => void;
  onGiftSentLocal?: (event: PartyGiftSendEvent) => void;
  onOpenWallet: () => void;
  onToast: (message: string) => void;
  onClose: () => void;
}

export function PartyGiftDrawerModal({
  room,
  profile,
  sessionToken,
  initialTargetPartyId,
  canUseGifting,
  onWalletUpdated,
  onProfileUpdated,
  onGiftSentLocal,
  onOpenWallet,
  onToast,
  onClose,
}: PartyGiftDrawerModalProps) {
  const recipients = useMemo(() => {
    const map = new Map<
      string,
      { partyId: string; name: string; dp: string; roleLabel: string }
    >();
    const hostIsMe = room.hostPartyId === profile.partyId;
    map.set(room.hostPartyId, {
      partyId: room.hostPartyId,
      name: room.hostName,
      dp: room.hostDp,
      roleLabel: hostIsMe ? "Host · You" : "Host",
    });
    for (const seat of room.seats) {
      if (seat.occupantPartyId && seat.occupant) {
        if (!map.has(seat.occupantPartyId)) {
          const isMe = seat.occupantPartyId === profile.partyId;
          map.set(seat.occupantPartyId, {
            partyId: seat.occupantPartyId,
            name: seat.occupant.name,
            dp: seat.occupant.dp,
            roleLabel: isMe ? `Seat ${seat.seatIndex + 1} · You` : `Seat ${seat.seatIndex + 1}`,
          });
        }
      }
    }
    if (!map.has(profile.partyId)) {
      map.set(profile.partyId, {
        partyId: profile.partyId,
        name: profile.name,
        dp: profile.dp,
        roleLabel: "Self · You",
      });
    }
    return Array.from(map.values());
  }, [profile.dp, profile.name, profile.partyId, room.hostDp, room.hostName, room.hostPartyId, room.seats]);

  const otherSeatedCount = useMemo(() => {
    const unique = new Set<string>();
    for (const seat of room.seats) {
      if (seat.occupantPartyId && seat.occupantPartyId !== profile.partyId) {
        unique.add(seat.occupantPartyId);
      }
    }
    return unique.size;
  }, [profile.partyId, room.seats]);

  const [targetMode, setTargetMode] = useState<"single" | "all_seated">("single");
  const [selectedRecipientId, setSelectedRecipientId] = useState<string>(
    initialTargetPartyId || room.hostPartyId
  );
  const [categoryFilter, setCategoryFilter] = useState<"all" | PartyGiftCategory>("all");
  const [selectedGift, setSelectedGift] = useState<PartyGiftCatalogItem>(PARTY_GIFT_CATALOG[0]);
  const [quantity, setQuantity] = useState<1 | 5 | 10 | 66>(1);
  const [sendingGiftId, setSendingGiftId] = useState<string | null>(null);

  useEffect(() => {
    preloadGiftStudioSprites();
  }, []);

  const visibleGifts = useMemo(
    () =>
      categoryFilter === "all"
        ? PARTY_GIFT_CATALOG
        : PARTY_GIFT_CATALOG.filter((g) => g.category === categoryFilter),
    [categoryFilter]
  );

  const walletCoins = Math.max(0, Math.round(profile.walletCoins || 0));
  const multiplierCount = targetMode === "all_seated" ? Math.max(1, otherSeatedCount) : 1;
  const totalCost = selectedGift.coins * quantity * multiplierCount;
  const canAfford = walletCoins >= totalCost;
  const recipientDiamonds = Math.floor(totalCost * PARTY_WALLET_CONFIG.hostDiamondSharePct);

  const dispatchGift = useCallback(
    async (giftToSend: PartyGiftCatalogItem, qtyToSend: 1 | 5 | 10 | 66) => {
      if (!canUseGifting) {
        onToast("Live gifting service is not started yet (Admin trial only).");
        return;
      }
      if (targetMode === "all_seated" && otherSeatedCount === 0) {
        onToast("No other seated speakers on mic to send All-Seated gift.");
        return;
      }
      const mult = targetMode === "all_seated" ? Math.max(1, otherSeatedCount) : 1;
      const cost = giftToSend.coins * qtyToSend * mult;
      if (walletCoins < cost) {
        onToast(`Need ${cost.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.coinName} in Wallet.`);
        return;
      }
      setSendingGiftId(giftToSend.id);
      try {
        const res = await sendPartyRoomGift(
          room.roomId,
          {
            giftId: giftToSend.id,
            quantity: qtyToSend,
            targetMode,
            targetPartyId: targetMode === "single" ? selectedRecipientId : undefined,
          },
          sessionToken
        );
        onWalletUpdated({
          walletCoins: res.walletCoins,
          withdrawalDiamonds: res.withdrawalDiamonds,
          walletTransactions: res.walletTransactions,
        });
        if (res.profile) {
          onProfileUpdated?.(res.profile);
        }
        onGiftSentLocal?.({
          ...res.giftEvent,
          fxMode: res.giftEvent.fxMode || giftToSend.fxMode,
        });
      } catch (err) {
        onToast(err instanceof Error ? err.message : "Could not send gift.");
      } finally {
        setSendingGiftId(null);
      }
    },
    [
      canUseGifting,
      onGiftSentLocal,
      onProfileUpdated,
      onToast,
      onWalletUpdated,
      otherSeatedCount,
      room.roomId,
      selectedRecipientId,
      sessionToken,
      targetMode,
      walletCoins,
    ]
  );

  // Small 5 & 10 coin gifts support instant 1-tap Direct Send!
  const handleGiftCardTap = (gift: PartyGiftCatalogItem) => {
    setSelectedGift(gift);
    if (gift.coins <= 10 && canUseGifting && sendingGiftId !== gift.id) {
      void dispatchGift(gift, quantity);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[185] flex items-end justify-center bg-black/30"
    >
      <motion.div
        initial={{ y: 52, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 52, opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        className="flex h-[54dvh] max-h-[500px] min-h-[360px] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border-t border-x border-white/10 bg-[#0D0A10] text-white shadow-[0_-18px_50px_rgba(0,0,0,0.65)]"
      >
        {/* Top Bar + Recipients + Categories */}
        <div className="shrink-0 border-b border-white/10 bg-[#120E16] px-3 pt-2.5 pb-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-rose-500/20 text-rose-400">
                <Gift className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-extrabold text-white">3D Luxury Gifts</h3>
                <p className="truncate text-[10px] text-white/55">
                  Tap 5 &amp; 10 Coin gifts to send directly · Realistic 3D FX
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWallet();
                }}
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-amber-400/35 bg-amber-500/15 px-2.5 text-[11px] font-extrabold text-amber-200 hover:bg-amber-500/25"
              >
                <Coins className="h-3 w-3 text-amber-400" />
                <span className="font-mono-tabular">{walletCoins.toLocaleString("en-IN")}</span>
                <Wallet className="h-3 w-3 text-amber-300" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Gift Drawer"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setTargetMode("all_seated")}
              className={`flex h-8 shrink-0 items-center gap-1 rounded-xl border px-2 text-[10px] font-extrabold whitespace-nowrap transition-colors ${
                targetMode === "all_seated"
                  ? "border-rose-500 bg-rose-500/25 text-rose-200"
                  : "border-white/12 bg-white/5 text-white/75 hover:bg-white/10"
              }`}
            >
              <Users className="h-3 w-3" />
              <span>All ({otherSeatedCount})</span>
            </button>

            {recipients.map((rec) => {
              const selected = targetMode === "single" && selectedRecipientId === rec.partyId;
              return (
                <button
                  key={rec.partyId}
                  type="button"
                  onClick={() => {
                    setTargetMode("single");
                    setSelectedRecipientId(rec.partyId);
                  }}
                  className={`flex h-8 shrink-0 items-center gap-1.5 rounded-xl border px-2 transition-colors ${
                    selected
                      ? "border-rose-500 bg-rose-500/25 text-white"
                      : "border-white/12 bg-white/5 text-white/75 hover:bg-white/10"
                  }`}
                >
                  <PartyAvatar dp={rec.dp} name={rec.name} size="xs" />
                  <div className="text-left leading-none">
                    <p className="max-w-[68px] truncate text-[10px] font-extrabold">{rec.name}</p>
                    <p className="text-[8px] font-semibold text-white/50">{rec.roleLabel}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-1.5 flex items-center gap-1 overflow-x-auto">
            {GIFT_CATEGORY_TABS.map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setCategoryFilter(tabItem.id)}
                className={`h-7 shrink-0 rounded-lg px-2.5 text-[11px] font-extrabold whitespace-nowrap transition-colors ${
                  categoryFilter === tabItem.id
                    ? "bg-white text-stone-950"
                    : "bg-white/8 text-white/70 hover:bg-white/15"
                }`}
              >
                {tabItem.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Dark Studio 3D Gift Grid */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-[#09070B] p-2.5">
          {!canUseGifting && (
            <div className="mb-2 flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200">
              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>Gifting paused for public users — preview catalog below.</span>
            </div>
          )}

          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {visibleGifts.map((gift) => {
              const isSelected = selectedGift.id === gift.id;
              const isDirectQuick = gift.coins <= 10;
              return (
                <button
                  key={gift.id}
                  type="button"
                  onClick={() => handleGiftCardTap(gift)}
                  className={`group relative flex flex-col items-center rounded-2xl border px-1.5 pt-2 pb-2 text-center transition-all active:scale-95 ${
                    isSelected
                      ? "border-rose-500 bg-gradient-to-b from-rose-500/20 to-[#140D18] shadow-[0_0_20px_rgba(244,63,94,0.28)]"
                      : "border-white/8 bg-[#120E16] hover:border-white/20"
                  }`}
                >
                  {isDirectQuick && (
                    <span className="absolute top-1 right-1 inline-flex items-center text-[8px] font-black text-amber-300">
                      <Zap className="h-2.5 w-2.5" />
                    </span>
                  )}
                  <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-black">
                    <GiftEmblemArtwork
                      effectId={gift.effectId}
                      className="h-11 w-11 transition-transform duration-200 group-hover:scale-110"
                    />
                  </div>
                  <p className="mt-1 w-full truncate text-[10px] font-extrabold text-white/95">
                    {gift.name}
                  </p>
                  <p className="font-mono-tabular mt-0.5 inline-flex items-center gap-0.5 text-[10px] font-black text-amber-300">
                    <Coins className="h-2.5 w-2.5 text-amber-400" />
                    <span>{gift.coins.toLocaleString("en-IN")}</span>
                  </p>
                  <p className="text-[8px] font-bold text-white/40">
                    {formatDurationBadge(gift)}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sticky Bottom Combo & Send Bar */}
        <div className="shrink-0 border-t border-white/10 bg-[#120E16] px-3 py-2 pb-[calc(env(safe-area-inset-bottom)+8px)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {([1, 5, 10, 66] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuantity(q)}
                  className={`font-mono-tabular h-9 min-w-[36px] rounded-lg border px-2 text-[11px] font-extrabold transition-colors ${
                    quantity === q
                      ? "border-amber-400 bg-amber-400 text-stone-950"
                      : "border-white/15 bg-white/5 text-white/80 hover:bg-white/10"
                  }`}
                >
                  ×{q}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={!canUseGifting || !canAfford || Boolean(sendingGiftId)}
              onClick={() => void dispatchGift(selectedGift, quantity)}
              className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-colors sm:max-w-[245px] ${
                !canUseGifting
                  ? "cursor-not-allowed bg-white/10 text-white/40"
                  : !canAfford
                    ? "bg-amber-500/20 text-amber-200 border border-amber-400/40"
                    : "bg-gradient-to-r from-[#E11D48] to-amber-500 text-white hover:brightness-110 disabled:opacity-60"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {!canUseGifting
                  ? "Coming Soon"
                  : sendingGiftId
                    ? "Sending..."
                    : !canAfford
                      ? `Need ${totalCost.toLocaleString("en-IN")} Coins`
                      : `Send · ${totalCost.toLocaleString("en-IN")} (+${recipientDiamonds.toLocaleString("en-IN")} 💎)`}
              </span>
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ==================== COMPACT LOWER-STAGE GIFT TICKER (NEVER COVERS HOST DP) ==================== */

export function PartyStickyGiftBanner({
  events,
  onClearExpired,
}: {
  events: PartyGiftSendEvent[];
  onClearExpired?: (eventId: string) => void;
}) {
  const latest = events[events.length - 1] || null;
  const onClearRef = useRef(onClearExpired);
  onClearRef.current = onClearExpired;

  useEffect(() => {
    if (!latest || !onClearRef.current) return;
    const fxMode = resolveEventFxMode(latest);
    const ttl = fxMode === "quick" ? 3_800 : 6_000;
    const t = window.setTimeout(() => {
      onClearRef.current?.(latest.eventId);
    }, ttl);
    return () => window.clearTimeout(t);
  }, [latest?.eventId, latest?.quantity]);

  if (!latest) return null;

  return (
    <AnimatePresence mode="popLayout">
      <motion.div
        key={latest.eventId}
        initial={{ opacity: 0, x: -24, scale: 0.92 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        exit={{ opacity: 0, x: 24, scale: 0.92 }}
        className="pointer-events-none flex w-fit max-w-[92vw] items-center gap-2 rounded-2xl border border-amber-300/40 bg-[#0E0A12]/90 px-2.5 py-1.5 text-white shadow-xl backdrop-blur-md"
      >
        <PartyAvatar dp={latest.senderDp} name={latest.senderName} level={latest.senderLevel} size="xs" />
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1 text-[10px] font-extrabold">
            <span className="max-w-[76px] truncate text-amber-300">{latest.senderName}</span>
            <ArrowRight className="h-2.5 w-2.5 shrink-0 text-white/50" />
            <span className="max-w-[76px] truncate text-rose-300">{latest.recipientName}</span>
          </div>
          <p className="font-mono-tabular flex items-center gap-1 text-[9px] font-bold text-white/75">
            <span className="truncate">{latest.giftName}</span>
            <span className="inline-flex items-center gap-0.5 text-sky-300">
              · +{latest.diamondsCredited.toLocaleString("en-IN")} <Gem className="h-2.5 w-2.5" />
            </span>
          </p>
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black/80">
          <GiftEmblemArtwork effectId={latest.effectId} className="h-8 w-8" />
        </div>
        <motion.span
          key={`qty-${latest.quantity}`}
          initial={{ scale: 1.45 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.2 }}
          className="font-mono-tabular rounded-xl bg-gradient-to-r from-[#E11D48] to-amber-500 px-2 py-0.5 text-xs font-black text-white shadow-xs"
        >
          ×{latest.quantity}
        </motion.span>
      </motion.div>
    </AnimatePresence>
  );
}

/* ==================== REAL VIDEO / GPU WEBGL 3D SHADER GIFT ENGINE ==================== */

export function PartyFullScreenGiftOverlay({
  queue,
  muted,
  onConsumeHead,
}: {
  queue: PartyGiftSendEvent[];
  muted?: boolean;
  onConsumeHead: (eventId: string) => void;
}) {
  const activeEvent = queue[0] || null;
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [videoErrorEventId, setVideoErrorEventId] = useState<string | null>(null);
  const [webglFailedEventId, setWebglFailedEventId] = useState<string | null>(null);
  const onConsumeHeadRef = useRef(onConsumeHead);
  onConsumeHeadRef.current = onConsumeHead;

  // Live combo counter ref — increments smoothly WITHOUT restarting the active shader/video!
  const comboRef = useRef(1);
  const comboPulseAtRef = useRef(0);
  if (activeEvent) {
    if (activeEvent.quantity !== comboRef.current) {
      comboRef.current = activeEvent.quantity;
      comboPulseAtRef.current = performance.now();
    }
  } else {
    comboRef.current = 0;
  }

  const fxMode: PartyGiftFxMode = activeEvent ? resolveEventFxMode(activeEvent) : "quick";
  const hasRealVideo = Boolean(
    activeEvent?.videoUrl &&
      activeEvent.videoUrl.trim().length > 0 &&
      videoErrorEventId !== activeEvent.eventId
  );
  const useFallback2d = Boolean(activeEvent && webglFailedEventId === activeEvent.eventId);

  useEffect(() => {
    if (!activeEvent) return;
    const mode = resolveEventFxMode(activeEvent);
    const meta = getGift3dVisualMeta(activeEvent.effectId);
    playGiftTierSound(activeEvent.unitCoins, muted, activeEvent.effectId);

    const fallbackMs =
      mode === "premiere" ? 11500 : mode === "cinematic" ? 6800 : mode === "spotlight" ? 3900 : 2100;
    const minMs = mode === "quick" ? 1650 : 2900;
    const maxMs = mode === "premiere" ? 14000 : mode === "cinematic" ? 8600 : mode === "spotlight" ? 5400 : 2800;
    const durationMs = Math.max(minMs, Math.min(maxMs, activeEvent.durationMs || fallbackMs));

    comboRef.current = activeEvent.quantity;
    comboPulseAtRef.current = performance.now();

    // If a real MP4/WebM video gift asset is provided, <video onEnded> + safety timer handles finish
    if (hasRealVideo) {
      const vt = window.setTimeout(() => {
        onConsumeHeadRef.current(activeEvent.eventId);
      }, durationMs + 500);
      return () => window.clearTimeout(vt);
    }

    const targetArea = mode === "quick" || mode === "spotlight" ? "dp" : "stage";
    const target = resolveLiveAvatarTarget(activeEvent.recipientPartyId, targetArea);
    const senderOrigin = resolveSenderOrigin(activeEvent.senderPartyId);

    let stopFx: (() => void) | null = null;
    if (glCanvasRef.current) {
      stopFx = startGiftWebGLCanvas(
        glCanvasRef.current,
        {
          effectId: activeEvent.effectId,
          fxMode: mode,
          durationMs,
          target,
          senderOrigin,
          comboRef,
          comboPulseAtRef,
          accentHex: meta.accent,
        },
        () => {
          onConsumeHeadRef.current(activeEvent.eventId);
        }
      );
    }

    // Fallback to 2D canvas only if WebGL context is unavailable on device
    if (!stopFx) {
      setWebglFailedEventId(activeEvent.eventId);
    }

    const safetyTimer = window.setTimeout(() => {
      onConsumeHeadRef.current(activeEvent.eventId);
    }, durationMs + 450);

    return () => {
      stopFx?.();
      window.clearTimeout(safetyTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEvent?.eventId, hasRealVideo]);

  useEffect(() => {
    if (!useFallback2d || !activeEvent || !fallbackCanvasRef.current || hasRealVideo) return;
    const mode = resolveEventFxMode(activeEvent);
    const meta = getGift3dVisualMeta(activeEvent.effectId);
    const fallbackMs =
      mode === "premiere" ? 11500 : mode === "cinematic" ? 6800 : mode === "spotlight" ? 3900 : 2100;
    const durationMs = Math.max(1650, Math.min(14000, activeEvent.durationMs || fallbackMs));
    const targetArea = mode === "quick" || mode === "spotlight" ? "dp" : "stage";
    const reducedMotion =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    const stop2d = startGiftCinemaCanvas(
      fallbackCanvasRef.current,
      {
        effectId: activeEvent.effectId,
        fxMode: mode,
        durationMs,
        target: resolveLiveAvatarTarget(activeEvent.recipientPartyId, targetArea),
        senderOrigin: resolveSenderOrigin(activeEvent.senderPartyId),
        comboRef,
        comboPulseAtRef,
        accentHex: meta.accent,
        reducedMotion,
      },
      () => onConsumeHeadRef.current(activeEvent.eventId)
    );
    return () => stop2d();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useFallback2d, activeEvent?.eventId, hasRealVideo]);

  if (!activeEvent) return null;

  const meta = getGift3dVisualMeta(activeEvent.effectId);
  const isPremiere = fxMode === "premiere";
  const isCinematic = fxMode === "cinematic";
  const isQuick = fxMode === "quick";
  const isAngry = meta.canvasMode === "lightning";
  const isRain = meta.canvasMode === "rain";

  return (
    <div className="pointer-events-none fixed inset-0 z-[220] overflow-hidden">
      {hasRealVideo ? (
        <video
          key={`vid-${activeEvent.eventId}`}
          src={activeEvent.videoUrl}
          autoPlay
          playsInline
          muted={Boolean(muted)}
          onEnded={() => onConsumeHeadRef.current(activeEvent.eventId)}
          onError={() => setVideoErrorEventId(activeEvent.eventId)}
          className={`pointer-events-none fixed mix-blend-screen ${
            isPremiere
              ? "inset-0 h-full w-full object-cover"
              : isCinematic
                ? "top-1/2 left-1/2 h-[64vh] w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 object-contain"
                : "top-1/4 left-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 object-contain"
          }`}
        />
      ) : useFallback2d ? (
        <canvas
          key={`c2d-${activeEvent.eventId}`}
          ref={fallbackCanvasRef}
          className="pointer-events-none fixed inset-0 h-full w-full"
        />
      ) : (
        <canvas
          key={`gl-${activeEvent.eventId}`}
          ref={glCanvasRef}
          className="pointer-events-none fixed inset-0 h-full w-full"
        />
      )}

      {/* Value-Scaled Caption Banner — NONE for quick 5–49c gifts (sticky top pill already shows it!) */}
      {!isQuick && (
        <AnimatePresence mode="wait">
          <motion.div
            key={`banner-${activeEvent.eventId}`}
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.94 }}
            transition={{ duration: 0.28 }}
            className={`fixed inset-x-0 z-[225] flex flex-col items-center px-3 ${
              isPremiere || isCinematic ? "bottom-28 sm:bottom-32" : "bottom-24 sm:bottom-28"
            }`}
          >
            <div
              className={`flex max-w-[92vw] items-center gap-2.5 rounded-3xl px-3.5 py-2 text-white shadow-2xl backdrop-blur-md ${
                isPremiere
                  ? "border border-amber-300/75 bg-gradient-to-r from-[#1A0826]/90 via-[#3F1336]/90 to-[#1A0826]/90"
                  : isAngry
                    ? "border border-red-400/60 bg-[#220608]/88"
                    : isRain
                      ? "border border-sky-300/45 bg-[#081222]/85"
                      : "border border-white/20 bg-[#120C16]/82"
              }`}
            >
              <div className="flex shrink-0 items-center -space-x-2">
                <div className="rounded-full ring-2 ring-amber-300">
                  <PartyAvatar dp={activeEvent.senderDp} name={activeEvent.senderName} size="xs" />
                </div>
                <div className="rounded-full ring-2 ring-rose-300">
                  <PartyAvatar dp={activeEvent.recipientDp} name={activeEvent.recipientName} size="xs" />
                </div>
              </div>

              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1 text-[11px] font-extrabold">
                  <span className="max-w-[88px] truncate text-amber-300">{activeEvent.senderName}</span>
                  <ArrowRight className="h-2.5 w-2.5 shrink-0 text-white/55" />
                  <span className="max-w-[88px] truncate text-rose-300">{activeEvent.recipientName}</span>
                </div>
                <p className="font-mono-tabular mt-0.5 text-[10px] font-bold text-white/80">
                  {activeEvent.giftName} · +{activeEvent.diamondsCredited.toLocaleString("en-IN")}{" "}
                  {PARTY_WALLET_CONFIG.diamondShortName}
                </p>
              </div>

              <motion.div
                key={`combo-${activeEvent.quantity}`}
                initial={{ scale: 0.65 }}
                animate={{ scale: [0.65, 1.35, 1] }}
                transition={{ duration: 0.28 }}
                className={`font-mono-tabular rounded-2xl px-2.5 py-0.5 text-xs font-black shadow-lg ${
                  isPremiere ? "bg-amber-400 text-stone-950" : "bg-[#E11D48] text-white"
                }`}
              >
                ×{activeEvent.quantity}
              </motion.div>
            </div>

            {(isPremiere || isCinematic) && (
              <div className="mt-1.5 inline-flex items-center gap-1 text-[9.5px] font-extrabold tracking-widest text-amber-200/90 uppercase drop-shadow">
                {isPremiere ? (
                  <Crown className="h-3 w-3 text-amber-300" />
                ) : (
                  <Sparkles className="h-3 w-3 text-amber-300" />
                )}
                <span>{meta.sceneLabel}</span>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}
