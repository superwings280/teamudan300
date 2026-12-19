import { useId, useLayoutEffect, useState, type RefObject } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { PartyReactionId } from "../types/party";
import { PartyAvatar } from "./PartyLevelBadge";

export interface PartyStageReactionBurst {
  id: string;
  reactionId: PartyReactionId | string;
  label: string;
  accentHex: string;
  secondaryHex: string;
  senderPartyId: string;
  senderName: string;
  senderDp: string;
  senderLevel: number;
  senderSeatIndex: number | null;
  targetSeatIndex: number | null;
  targetPartyId: string | null;
  targetName: string | null;
}

export interface PartyReactionMatchParticipant {
  partyId: string;
  name: string;
  dp: string;
  level: number;
  seatIndex: number;
}

export interface PartyReactionMatchEvent {
  id: string;
  reactionId: PartyReactionId | string;
  bannerText: string;
  accentHex: string;
  secondaryHex: string;
  participants: PartyReactionMatchParticipant[];
}

interface PartyReactionGraphicProps {
  reactionId: PartyReactionId | string;
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "fill";
  className?: string;
}

const SIZE_MAP = {
  xs: "h-6 w-6",
  sm: "h-8 w-8",
  md: "h-10 w-10",
  lg: "h-12 w-12",
  xl: "h-16 w-16",
  fill: "h-full w-full",
} as const;

export function PartyReactionGraphic({
  reactionId,
  size = "md",
  className = "",
}: PartyReactionGraphicProps) {
  const uid = useId().replace(/:/g, "");
  const cls = `${SIZE_MAP[size]} shrink-0 select-none overflow-visible drop-shadow-[0_3px_8px_rgba(0,0,0,0.45)] ${className}`;

  switch (reactionId) {
    /* 1. HOT KISS LIPS */
    case "kiss-lips":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-lipTop`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FB7185" />
              <stop offset="55%" stopColor="#E11D48" />
              <stop offset="100%" stopColor="#9F1239" />
            </linearGradient>
            <linearGradient id={`${uid}-lipBot`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F43F5E" />
              <stop offset="100%" stopColor="#881337" />
            </linearGradient>
          </defs>
          <g className="tp-mascot-body">
            <path
              d="M9 31 C16 20 26 20 32 25 C38 20 48 20 55 31 C47 33 40 34 32 32 C24 34 17 33 9 31 Z"
              fill={`url(#${uid}-lipTop)`}
              stroke="#FFE4E6"
              strokeWidth="1.2"
            />
            <path
              d="M11 32 C18 46 46 46 53 32 C44 35 38 35 32 33 C26 35 20 35 11 32 Z"
              fill={`url(#${uid}-lipBot)`}
              stroke="#FDA4AF"
              strokeWidth="1.2"
            />
            <path
              d="M21 38 Q32 42 43 38"
              fill="none"
              stroke="#FFE4E6"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.7"
            />
            <ellipse cx="22" cy="26" rx="4" ry="1.4" fill="#FFF" opacity="0.55" transform="rotate(-14 22 26)" />
          </g>
          <g className="tp-mascot-float">
            <path d="M49 12 C49 9 53 9 53 12 C53 9 57 9 57 12 C57 15.5 53 18 53 18 C53 18 49 15.5 49 12 Z" fill="#FDA4AF" />
            <path d="M10 14 C10 11.5 13.5 11.5 13.5 14 C13.5 11.5 17 11.5 17 14 C17 16.5 13.5 19 13.5 19 C13.5 19 10 16.5 10 14 Z" fill="#FDE047" />
          </g>
        </svg>
      );

    /* 2. FLYING KISS */
    case "flying-kiss":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-fk`} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="60%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#D97706" />
            </radialGradient>
          </defs>
          <g className="tp-mascot-body">
            <circle cx="29" cy="34" r="21" fill={`url(#${uid}-fk)`} stroke="#FEF9C3" strokeWidth="1.6" />
            <ellipse cx="18" cy="39" rx="4" ry="2.4" fill="#FB7185" opacity="0.7" />
            <ellipse cx="38" cy="39" rx="4" ry="2.4" fill="#FB7185" opacity="0.7" />
            {/* Winking left eye */}
            <path d="M18 28 Q22 24 26 28" fill="none" stroke="#451A03" strokeWidth="2.6" strokeLinecap="round" />
            {/* Open right eye */}
            <circle cx="35" cy="28" r="2.8" fill="#451A03" />
            <circle cx="34.1" cy="27" r="1" fill="#FFF" />
            {/* Kissy lips */}
            <path d="M29 36 C33 35 34 39 30 40 C34 41 33 45 29 44" fill="none" stroke="#9F1239" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <g className="tp-mascot-float">
            <path
              d="M44 26 C44 21 50 21 50 26 C50 21 56 21 56 26 C56 32 50 37 50 37 C50 37 44 32 44 26 Z"
              fill="#F43F5E"
              stroke="#FFE4E6"
              strokeWidth="1.3"
            />
          </g>
        </svg>
      );

    /* 3. ROMANTIC RED ROSE */
    case "rose-romance":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-rpetal`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FB7185" />
              <stop offset="55%" stopColor="#E11D48" />
              <stop offset="100%" stopColor="#881337" />
            </linearGradient>
          </defs>
          <g className="tp-mascot-body">
            {/* Stem & Leaves */}
            <path d="M32 34 L32 59" stroke="#16A34A" strokeWidth="4" strokeLinecap="round" />
            <path d="M32 45 C22 40 16 44 19 51 C24 52 29 49 32 45 Z" fill="#22C55E" stroke="#BBF7D0" strokeWidth="1" />
            <path d="M32 41 C42 36 48 40 45 47 C40 48 35 45 32 41 Z" fill="#16A34A" stroke="#BBF7D0" strokeWidth="1" />
            {/* Rose Bloom */}
            <path d="M17 22 C15 11 26 8 32 14 C38 8 49 11 47 22 C50 30 41 37 32 37 C23 37 14 30 17 22 Z" fill={`url(#${uid}-rpetal)`} stroke="#FFE4E6" strokeWidth="1.3" />
            <path d="M23 20 C24 14 32 13 36 17 C41 21 38 28 31 28 C25 28 22 24 26 20" fill="none" stroke="#FECDD3" strokeWidth="2" strokeLinecap="round" />
            <circle cx="31" cy="21" r="3" fill="#9F1239" />
          </g>
          <g className="tp-mascot-float">
            <circle cx="15" cy="14" r="2" fill="#FDE047" />
            <circle cx="50" cy="14" r="2.2" fill="#FDE047" />
          </g>
        </svg>
      );

    /* 4. LOVE LETTER / I LOVE U */
    case "love-letter":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <g className="tp-mascot-body">
            <rect x="8" y="21" width="48" height="33" rx="6" fill="#FFF1F2" stroke="#FB7185" strokeWidth="2" />
            <path d="M10 23 L32 40 L54 23" fill="none" stroke="#F43F5E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M10 52 L25 37 M54 52 L39 37" stroke="#FDA4AF" strokeWidth="1.8" strokeLinecap="round" />
            <path
              d="M24 36 C24 30.5 32 30.5 32 36 C32 30.5 40 30.5 40 36 C40 43 32 48 32 48 C32 48 24 43 24 36 Z"
              fill="#E11D48"
              stroke="#FFF"
              strokeWidth="1.4"
            />
          </g>
          <g className="tp-mascot-float">
            <path d="M27 12 C27 8.5 32 8.5 32 12 C32 8.5 37 8.5 37 12 C37 16 32 19 32 19 C32 19 27 16 27 12 Z" fill="#F43F5E" />
          </g>
        </svg>
      );

    /* 5. DIL LOVE (3D Ruby Beating Heart) */
    case "dil-love":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-heart3d`} cx="35%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#FDA4AF" />
              <stop offset="40%" stopColor="#F43F5E" />
              <stop offset="100%" stopColor="#881337" />
            </radialGradient>
          </defs>
          <g className="tp-mascot-float">
            <path
              d="M11 23 C11 12 25 10 32 19 C39 10 53 12 53 23 C53 38 32 54 32 54 C32 54 11 38 11 23 Z"
              fill={`url(#${uid}-heart3d)`}
              stroke="#FFE4E6"
              strokeWidth="1.8"
            />
            <ellipse cx="22" cy="21" rx="4.5" ry="2.2" fill="#FFF" opacity="0.6" transform="rotate(-28 22 21)" />
            <circle cx="51" cy="14" r="2.2" fill="#FDE047" />
            <circle cx="13" cy="13" r="1.8" fill="#FDE047" />
          </g>
        </svg>
      );

    /* 6. TWIN HEARTS */
    case "twin-hearts":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <g className="tp-mascot-body">
            <path
              d="M10 26 C10 17 21 16 26 22 C31 16 42 17 42 26 C42 37 26 49 26 49 C26 49 10 37 10 26 Z"
              fill="#F43F5E"
              stroke="#FFE4E6"
              strokeWidth="1.5"
            />
          </g>
          <g className="tp-mascot-float">
            <path
              d="M30 22 C30 15 39 14 43 19 C47 14 56 15 56 22 C56 31 43 40 43 40 C43 40 30 31 30 22 Z"
              fill="#EC4899"
              stroke="#FEF08A"
              strokeWidth="1.5"
            />
            <circle cx="24" cy="12" r="2" fill="#FDE047" />
          </g>
        </svg>
      );

    /* 7. BLUSH HEART EYES */
    case "blush-heart":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-bh`} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="65%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#EA580C" />
            </radialGradient>
          </defs>
          <g className="tp-mascot-body">
            <circle cx="32" cy="33" r="22" fill={`url(#${uid}-bh)`} stroke="#FEF9C3" strokeWidth="1.6" />
            <ellipse cx="18" cy="40" rx="4.2" ry="2.4" fill="#FB7185" opacity="0.7" />
            <ellipse cx="46" cy="40" rx="4.2" ry="2.4" fill="#FB7185" opacity="0.7" />
            <path d="M21 41 Q32 51 43 41" fill="none" stroke="#451A03" strokeWidth="2.8" strokeLinecap="round" />
          </g>
          <g className="tp-mascot-float">
            <path d="M17 26 C17 22 22 22 22 26 C22 22 27 22 27 26 C27 30 22 33 22 33 C22 33 17 30 17 26 Z" fill="#E11D48" stroke="#FFF" strokeWidth="1" />
            <path d="M37 26 C37 22 42 22 42 26 C42 22 47 22 47 26 C47 30 42 33 42 33 C42 33 37 30 37 26 Z" fill="#E11D48" stroke="#FFF" strokeWidth="1" />
          </g>
        </svg>
      );

    /* 8. WARM HUG */
    case "hug-warm":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-hug`} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="65%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </radialGradient>
          </defs>
          <g className="tp-mascot-body">
            <circle cx="32" cy="31" r="20" fill={`url(#${uid}-hug)`} stroke="#FEF3C7" strokeWidth="1.5" />
            <path d="M20 26 Q24 22 28 26" fill="none" stroke="#451A03" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M36 26 Q40 22 44 26" fill="none" stroke="#451A03" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M24 35 Q32 42 40 35" fill="none" stroke="#451A03" strokeWidth="2.6" strokeLinecap="round" />
          </g>
          <g className="tp-mascot-wave">
            <path d="M8 42 C10 34 18 35 20 42 C22 49 14 55 9 48 Z" fill="#FDE047" stroke="#92400E" strokeWidth="1.5" />
            <path d="M56 42 C54 34 46 35 44 42 C42 49 50 55 55 48 Z" fill="#FDE047" stroke="#92400E" strokeWidth="1.5" />
          </g>
        </svg>
      );

    /* 9. ATTITUDE SHADES */
    case "attitude-shades":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-att`} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="65%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#CA8A04" />
            </radialGradient>
          </defs>
          <g className="tp-mascot-body">
            <circle cx="32" cy="33" r="22" fill={`url(#${uid}-att)`} stroke="#FEF9C3" strokeWidth="1.6" />
            {/* Sleek Black-Gold Shades */}
            <path d="M12 25 H52 L49 35 C48 37 45 38 41 38 C36 38 34 34 32 31 C30 34 28 38 23 38 C19 38 16 37 15 35 Z" fill="#0F172A" stroke="#FDE047" strokeWidth="1.5" />
            <path d="M17 27 L22 33 M37 27 L42 33" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
            {/* Confident Smirk */}
            <path d="M23 44 Q33 48 43 40" fill="none" stroke="#451A03" strokeWidth="2.8" strokeLinecap="round" />
          </g>
          <g className="tp-mascot-float">
            <polygon points="53,10 55,15 60,17 55,19 53,24 51,19 46,17 51,15" fill="#FDE047" />
          </g>
        </svg>
      );

    /* 10. KING SWAG CROWN */
    case "swag-crown":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <g className="tp-mascot-body">
            <circle cx="32" cy="37" r="19" fill="#FACC15" stroke="#FEF9C3" strokeWidth="1.5" />
            <rect x="14" y="29" width="15" height="9" rx="3" fill="#0F172A" stroke="#FDE047" strokeWidth="1.3" />
            <rect x="35" y="29" width="15" height="9" rx="3" fill="#0F172A" stroke="#FDE047" strokeWidth="1.3" />
            <line x1="29" y1="32" x2="35" y2="32" stroke="#FDE047" strokeWidth="2" />
            <path d="M24 45 Q32 49 41 43" fill="none" stroke="#451A03" strokeWidth="2.6" strokeLinecap="round" />
          </g>
          <g className="tp-mascot-float">
            <path
              d="M15 21 L18 8 L26 15 L32 6 L38 15 L46 8 L49 21 Z"
              fill="#FDE047"
              stroke="#92400E"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="14" r="2.3" fill="#E11D48" />
          </g>
        </svg>
      );

    /* 11. BOSS SMIRK */
    case "smirk-boss":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <g className="tp-mascot-body">
            <circle cx="32" cy="33" r="22" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1.6" />
            {/* Raised eyebrow + cool brow */}
            <path d="M17 22 Q22 18 27 21" fill="none" stroke="#451A03" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M36 25 Q41 23 46 24" fill="none" stroke="#451A03" strokeWidth="2.5" strokeLinecap="round" />
            {/* Side-glance eyes */}
            <circle cx="24" cy="29" r="2.7" fill="#1E1B4B" />
            <circle cx="42" cy="29" r="2.7" fill="#1E1B4B" />
            {/* Boss Smirk */}
            <path d="M24 43 Q36 45 45 38" fill="none" stroke="#451A03" strokeWidth="2.8" strokeLinecap="round" />
          </g>
        </svg>
      );

    /* 12. DIAMOND VIP FLEX */
    case "diamond-flex":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-dia`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="50%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
          </defs>
          <g className="tp-mascot-float">
            <polygon
              points="18,14 46,14 56,28 32,54 8,28"
              fill={`url(#${uid}-dia)`}
              stroke="#FEF08A"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <polyline points="8,28 56,28" fill="none" stroke="#E0F2FE" strokeWidth="1.4" />
            <polyline points="18,14 25,28 32,54 39,28 46,14" fill="none" stroke="#BAE6FD" strokeWidth="1.3" />
            <circle cx="51" cy="11" r="2.4" fill="#FDE047" />
          </g>
        </svg>
      );

    /* 13. ANGRY RAGE */
    case "angry-rage":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-ang`} cx="35%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#FB7185" />
              <stop offset="55%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#991B1B" />
            </radialGradient>
          </defs>
          <g className="tp-mascot-body">
            <circle cx="32" cy="34" r="22" fill={`url(#${uid}-ang)`} stroke="#FECACA" strokeWidth="1.6" />
            {/* Sharp Furious Brows */}
            <path d="M16 23 L28 29 M48 23 L36 29" stroke="#2B0909" strokeWidth="3.2" strokeLinecap="round" />
            {/* Glowing Eyes */}
            <circle cx="22" cy="32" r="2.8" fill="#FEF08A" />
            <circle cx="42" cy="32" r="2.8" fill="#FEF08A" />
            <circle cx="22" cy="32" r="1.4" fill="#1F0808" />
            <circle cx="42" cy="32" r="1.4" fill="#1F0808" />
            {/* Grit Angry Mouth */}
            <path d="M21 46 Q32 39 43 46" fill="none" stroke="#2B0909" strokeWidth="3.2" strokeLinecap="round" />
          </g>
          <g className="tp-mascot-float">
            <path d="M48 11 L52 15 M52 11 L48 15" stroke="#FDE047" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        </svg>
      );

    /* 14. FULL FUME / STEAM ANGER */
    case "thunder-fume":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <g className="tp-mascot-body">
            <circle cx="32" cy="32" r="20" fill="#F97316" stroke="#FED7AA" strokeWidth="1.5" />
            <path d="M18 22 L28 27 M46 22 L36 27" stroke="#431407" strokeWidth="3" strokeLinecap="round" />
            <circle cx="23" cy="30" r="2.5" fill="#431407" />
            <circle cx="41" cy="30" r="2.5" fill="#431407" />
            <path d="M24 41 Q32 36 40 41" fill="none" stroke="#431407" strokeWidth="2.8" strokeLinecap="round" />
          </g>
          {/* Twin Steam Puffs */}
          <g className="tp-mascot-wave">
            <path d="M24 37 C17 40 12 48 17 53 C22 57 26 51 24 45 Z" fill="#F8FAFC" opacity="0.92" />
            <path d="M40 37 C47 40 52 48 47 53 C42 57 38 51 40 45 Z" fill="#F8FAFC" opacity="0.92" />
          </g>
        </svg>
      );

    /* 15. AAG FIRE ROAST */
    case "flame-roast":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <g className="tp-mascot-float">
            <path
              d="M32 6 C40 17 52 24 52 38 C52 50 43 58 32 58 C21 58 12 50 12 38 C12 28 19 20 22 15 C23 22 28 22 28 16 C28 11 30 8 32 6 Z"
              fill="#EA580C"
              stroke="#FED7AA"
              strokeWidth="1.5"
            />
            <path
              d="M32 18 C38 26 44 31 44 40 C44 48 39 54 32 54 C25 54 20 48 20 40 C20 33 25 27 29 22 Z"
              fill="#FACC15"
            />
            <path
              d="M32 30 C35 35 38 39 38 44 C38 49 35 52 32 52 C29 52 26 49 26 44 C26 39 29 35 32 30 Z"
              fill="#FEF9C3"
            />
          </g>
        </svg>
      );

    /* 16. BOMB DHAMAKA */
    case "bomb-boom":
    default:
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <g className="tp-mascot-body">
            <circle cx="28" cy="38" r="18" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.6" />
            <ellipse cx="21" cy="30" rx="5" ry="2.6" fill="#E2E8F0" opacity="0.45" transform="rotate(-30 21 30)" />
            <rect x="36" y="18" width="8" height="7" rx="2" fill="#475569" transform="rotate(42 40 21)" />
            <path d="M42 18 C47 12 52 13 54 10" fill="none" stroke="#D97706" strokeWidth="2.8" strokeLinecap="round" />
          </g>
          <g className="tp-mascot-float">
            <polygon points="54,5 56,10 61,11 56,13 54,18 52,13 47,11 52,10" fill="#FDE047" />
            <circle cx="54" cy="11" r="3" fill="#EF4444" />
          </g>
        </svg>
      );
  }
}

interface StageCoordBurst extends PartyStageReactionBurst {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  hasTargetFlight: boolean;
  fromAudience: boolean;
}

const PARTICLE_VECTORS = [
  { px: "0px", py: "-42px" },
  { px: "32px", py: "-28px" },
  { px: "42px", py: "0px" },
  { px: "30px", py: "30px" },
  { px: "0px", py: "42px" },
  { px: "-30px", py: "30px" },
  { px: "-42px", py: "0px" },
  { px: "-32px", py: "-28px" },
];

export function PartyStageReactionLayer({
  stageRef,
  bursts,
}: {
  stageRef: RefObject<HTMLDivElement | null>;
  bursts: PartyStageReactionBurst[];
}) {
  const [resolvedBursts, setResolvedBursts] = useState<StageCoordBurst[]>([]);

  useLayoutEffect(() => {
    const container = stageRef.current;
    if (!container || bursts.length === 0) {
      setResolvedBursts([]);
      return;
    }
    const cRect = container.getBoundingClientRect();
    const getCenterForSeat = (seatIdx: number | null) => {
      if (seatIdx === null || seatIdx < 0) return null;
      const el = container.querySelector<HTMLElement>(`[data-seat-dp-idx="${seatIdx}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: r.left - cRect.left + r.width / 2,
        y: r.top - cRect.top + r.height / 2,
      };
    };

    const next: StageCoordBurst[] = bursts.map((b) => {
      const fromPt = getCenterForSeat(b.senderSeatIndex);
      const toPt = getCenterForSeat(b.targetSeatIndex);
      const fallbackFrom = { x: cRect.width * 0.5, y: Math.max(40, cRect.height - 34) };
      const origin = fromPt || fallbackFrom;
      const isTargetedFlight = Boolean(
        toPt && (b.senderSeatIndex === null || b.senderSeatIndex !== b.targetSeatIndex)
      );
      const dest = isTargetedFlight && toPt ? toPt : origin;
      return {
        ...b,
        fromX: origin.x,
        fromY: origin.y,
        toX: dest.x,
        toY: dest.y,
        hasTargetFlight: isTargetedFlight,
        fromAudience: !fromPt,
      };
    });
    setResolvedBursts(next);
  }, [bursts, stageRef]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 overflow-visible"
    >
      <AnimatePresence>
        {resolvedBursts.map((b) => (
          <div key={b.id} className="contents">
            {/* 1. Circular Shockwave & Radial Sparks straight from Sender DP */}
            <div
              style={{
                left: `${b.fromX}px`,
                top: `${b.fromY}px`,
              }}
              className="absolute"
            >
              <span
                style={{ borderColor: b.accentHex, boxShadow: `0 0 24px ${b.accentHex}` }}
                className="tp-dp-shockwave absolute h-14 w-14 rounded-full border-2"
              />
              {b.fromAudience && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.55 }}
                  animate={{ opacity: [0, 1, 1, 0], scale: [0.55, 1.08, 1, 0.78] }}
                  transition={{ duration: 1.9 }}
                  className="relative -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[#FDE047] shadow-xl"
                >
                  <PartyAvatar
                    dp={b.senderDp}
                    name={b.senderName}
                    level={b.senderLevel}
                    size="sm"
                  />
                  {!b.hasTargetFlight && (
                    <div
                      style={{
                        background: `radial-gradient(circle, rgba(24,8,15,0.75) 30%, ${b.accentHex}55 100%)`,
                      }}
                      className="absolute inset-0 flex items-center justify-center rounded-full p-0.5"
                    >
                      <PartyReactionGraphic reactionId={b.reactionId} size="fill" />
                    </div>
                  )}
                </motion.div>
              )}
              {PARTICLE_VECTORS.map((vec, idx) => (
                <span
                  key={idx}
                  style={
                    {
                      backgroundColor: idx % 2 === 0 ? b.accentHex : b.secondaryHex,
                      "--px": vec.px,
                      "--py": vec.py,
                    } as React.CSSProperties
                  }
                  className="tp-dp-particle absolute h-2 w-2 rounded-full shadow-sm"
                />
              ))}
            </div>

            {/* 2. Targeted DP-to-DP Throw Arc + Target Impact Shockwave */}
            {b.hasTargetFlight && (
              <>
                <motion.div
                  initial={{
                    x: b.fromX,
                    y: b.fromY,
                    scale: 0.45,
                    opacity: 0,
                  }}
                  animate={{
                    x: [b.fromX, (b.fromX + b.toX) / 2, b.toX],
                    y: [b.fromY, Math.min(b.fromY, b.toY) - 42, b.toY],
                    scale: [0.5, 1.25, 0.92],
                    opacity: [0, 1, 1, 0],
                  }}
                  transition={{ duration: 0.78, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2"
                >
                  <div className="flex flex-col items-center">
                    <PartyReactionGraphic reactionId={b.reactionId} size="lg" />
                    <span
                      style={{
                        borderColor: b.accentHex,
                        backgroundColor: "rgba(24,8,15,0.92)",
                        color: b.secondaryHex,
                      }}
                      className="mt-0.5 rounded-md border px-1.5 py-0.5 text-[9px] font-black whitespace-nowrap shadow-lg"
                    >
                      {b.senderName.split(" ")[0]} → {b.targetName?.split(" ")[0] || "Seat"}
                    </span>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: [0, 1, 0], scale: [0.6, 1.85, 2.35] }}
                  transition={{ delay: 0.52, duration: 0.85, ease: "easeOut" }}
                  style={{
                    left: `${b.toX}px`,
                    top: `${b.toY}px`,
                    borderColor: b.secondaryHex,
                    boxShadow: `0 0 28px ${b.accentHex}`,
                  }}
                  className="absolute h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
                />
              </>
            )}
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/* Synchronized 2–3 Seated Users Match Celebration Overlay */
export function PartyReactionMatchOverlay({
  matchEvent,
}: {
  matchEvent: PartyReactionMatchEvent | null;
}) {
  return (
    <AnimatePresence>
      {matchEvent && (
        <motion.div
          key={matchEvent.id}
          initial={{ opacity: 0, scale: 0.72, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.84, y: -12 }}
          transition={{ type: "spring", stiffness: 280, damping: 20 }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center px-3"
        >
          <div
            style={{
              borderColor: matchEvent.accentHex,
              boxShadow: `0 0 42px ${matchEvent.accentHex}, 0 18px 40px rgba(0,0,0,0.72)`,
              background: `linear-gradient(135deg, rgba(22,6,14,0.95), rgba(45,10,24,0.92))`,
            }}
            className="relative flex max-w-sm flex-col items-center rounded-3xl border-2 px-5 py-3.5 text-center backdrop-blur-xl"
          >
            <div className="flex items-center justify-center gap-2">
              {matchEvent.participants.slice(0, 3).map((p, idx) => (
                <div key={p.partyId} className="flex items-center gap-1.5">
                  <div className="flex flex-col items-center">
                    <div
                      style={{ boxShadow: `0 0 18px ${matchEvent.accentHex}` }}
                      className="rounded-full ring-2 ring-[#FDE047]"
                    >
                      <PartyAvatar
                        dp={p.dp}
                        name={p.name}
                        level={p.level}
                        size="sm"
                      />
                    </div>
                    <span className="mt-1 max-w-[60px] truncate text-[9px] font-extrabold text-amber-100">
                      {p.name.split(" ")[0]}
                    </span>
                  </div>
                  {idx < matchEvent.participants.slice(0, 3).length - 1 && (
                    <PartyReactionGraphic reactionId={matchEvent.reactionId} size="sm" />
                  )}
                </div>
              ))}
            </div>

            <div className="mt-2 flex items-center gap-2">
              <PartyReactionGraphic reactionId={matchEvent.reactionId} size="md" />
              <div className="text-left">
                <p
                  style={{ color: matchEvent.secondaryHex }}
                  className="font-display text-sm font-black tracking-wide uppercase"
                >
                  {matchEvent.bannerText}
                </p>
                <p className="text-[10px] font-bold text-amber-100/85">
                  {matchEvent.participants.length} Seated VIPs Matched Live!
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
