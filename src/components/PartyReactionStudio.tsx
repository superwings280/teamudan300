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
    /* 1. KISS DINO — Rosy Chibi Dino blowing a glowing winged heart kiss */
    case "flying-kiss":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-kbody`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FDA4AF" />
              <stop offset="55%" stopColor="#FB7185" />
              <stop offset="100%" stopColor="#BE123C" />
            </linearGradient>
          </defs>
          <g className="tp-mascot-body">
            {/* Dorsal Dino Spikes */}
            <path
              d="M14 23 L8 20 L13 28 L7 31 L14 35 L9 40 L16 42 Z"
              fill="#FDE047"
              stroke="#9F1239"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Chibi Dino Tail */}
            <path
              d="M15 44 C7 45 5 39 10 36"
              fill={`url(#${uid}-kbody)`}
              stroke="#881337"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {/* Dino Body & Round Snout Head */}
            <path
              d="M15 39 C12 24 20 14 32 14 C42 14 48 20 48 27 C48 31 45 34 41 35 C42 40 41 49 32 51 C21 53 16 48 15 39 Z"
              fill={`url(#${uid}-kbody)`}
              stroke="#FFF1F2"
              strokeWidth="1.7"
            />
            {/* Cream Belly Patch */}
            <ellipse cx="30" cy="43" rx="9" ry="6.5" fill="#FFF1F2" fillOpacity="0.92" />
            {/* Sparkling Big Eye */}
            <circle cx="31" cy="23" r="4.2" fill="#2A0815" />
            <circle cx="32.4" cy="21.6" r="1.5" fill="#FFFFFF" />
            <circle cx="29.8" cy="24.2" r="0.8" fill="#FDE047" />
            {/* Rosy Blush Cheek */}
            <ellipse cx="24" cy="28.5" rx="3.4" ry="2" fill="#F43F5E" fillOpacity="0.65" />
            {/* Puckered Kiss Mouth */}
            <path
              d="M44 26 C46 25 47 27 45 28 C47 29 46 31 44 30"
              fill="none"
              stroke="#881337"
              strokeWidth="2"
              strokeLinecap="round"
            />
            {/* Cute Little Dino Claw */}
            <path
              d="M35 37 C40 35 43 38 39 41"
              fill="#FDA4AF"
              stroke="#881337"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>
          {/* Floating Animated Kiss Heart */}
          <g className="tp-mascot-prop">
            <path
              d="M54 19 C52 15 47 16 47 20 C47 24 54 29 54 29 C54 29 61 24 61 20 C61 16 56 15 54 19 Z"
              fill="#F43F5E"
              stroke="#FFF"
              strokeWidth="1.4"
            />
            <circle cx="44" cy="14" r="1.5" fill="#FDE047" />
          </g>
        </svg>
      );

    /* 2. HII DINO — Cute Mint Baby Dino waving paw & tail with "HII!" speech badge */
    case "hii-wave":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-hbody`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6EE7B7" />
              <stop offset="55%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#047857" />
            </linearGradient>
          </defs>
          <g className="tp-mascot-body">
            {/* Golden Dorsal Spikes */}
            <path
              d="M21 15 L24 9 L28 14 L33 9 L35 15 L41 12 L40 19 Z"
              fill="#FDE047"
              stroke="#065F46"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Tail */}
            <path
              d="M17 44 C8 46 6 38 12 34 L19 39 Z"
              fill={`url(#${uid}-hbody)`}
              stroke="#ECFDF5"
              strokeWidth="1.4"
            />
            {/* Baby Dino Round Body & Head */}
            <path
              d="M17 37 C16 23 23 15 34 15 C45 15 51 22 50 32 C49 44 43 51 32 51 C21 51 17 45 17 37 Z"
              fill={`url(#${uid}-hbody)`}
              stroke="#ECFDF5"
              strokeWidth="1.7"
            />
            {/* Cream Tummy */}
            <ellipse cx="33" cy="42" rx="10" ry="7" fill="#FEF9C3" />
            {/* Big Kawaii Eyes */}
            <circle cx="28" cy="26" r="3.6" fill="#022C22" />
            <circle cx="29.1" cy="24.8" r="1.3" fill="#FFFFFF" />
            <circle cx="41" cy="26" r="3.6" fill="#022C22" />
            <circle cx="42.1" cy="24.8" r="1.3" fill="#FFFFFF" />
            {/* Cute Cheeks & Smile */}
            <ellipse cx="23.5" cy="30.5" rx="2.6" ry="1.5" fill="#FB7185" fillOpacity="0.7" />
            <ellipse cx="45.5" cy="30.5" rx="2.6" ry="1.5" fill="#FB7185" fillOpacity="0.7" />
            <path d="M31 31 C33 34 36 34 38 31" fill="none" stroke="#022C22" strokeWidth="2" strokeLinecap="round" />
            {/* Animated Waving Dino Claw */}
            <g className="tp-mascot-arm">
              <path
                d="M46 34 C53 29 58 24 55 20 C53 18 49 22 46 27"
                fill="#34D399"
                stroke="#ECFDF5"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </g>
          </g>
          {/* Floating HII! Bubble */}
          <g className="tp-mascot-prop">
            <rect x="4" y="4" width="24" height="12" rx="6" fill="#0284C7" stroke="#E0F2FE" strokeWidth="1.3" />
            <text x="16" y="12.5" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="900" fontFamily="Outfit, sans-serif">
              HII!
            </text>
          </g>
        </svg>
      );

    /* 3. HELLO DINO — Golden-Emerald Royal Dino tipping a jeweled crown */
    case "hello-salute":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-hedino`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="55%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          <g className="tp-mascot-body">
            {/* Royal Spikes */}
            <path
              d="M15 26 L9 24 L14 31 L8 35 L15 39 Z"
              fill="#FB7185"
              stroke="#78350F"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Golden Dino Head & Body */}
            <path
              d="M16 38 C16 24 23 16 34 16 C45 16 51 23 50 34 C49 46 42 52 32 52 C21 52 16 46 16 38 Z"
              fill={`url(#${uid}-hedino)`}
              stroke="#FFFBEB"
              strokeWidth="1.7"
            />
            <ellipse cx="34" cy="43" rx="10" ry="6.5" fill="#FEF3C7" />
            {/* Happy Joyful Eyes */}
            <path d="M24 27 C26 24 29 24 31 27" fill="none" stroke="#451A03" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M38 27 C40 24 43 24 45 27" fill="none" stroke="#451A03" strokeWidth="2.6" strokeLinecap="round" />
            <ellipse cx="23" cy="31" rx="2.7" ry="1.6" fill="#F43F5E" fillOpacity="0.6" />
            <ellipse cx="45" cy="31" rx="2.7" ry="1.6" fill="#F43F5E" fillOpacity="0.6" />
            {/* Big Cheerful Grin */}
            <path d="M29 31 C32 37 37 37 40 31 Z" fill="#9F1239" stroke="#451A03" strokeWidth="1.2" />
            {/* Crown on Dino Head */}
            <g className="tp-mascot-prop">
              <path
                d="M23 17 L25 8 L31 13 L34 6 L37 13 L43 8 L45 17 Z"
                fill="#FEF08A"
                stroke="#9F1239"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              <circle cx="34" cy="6" r="2" fill="#E11D48" />
            </g>
          </g>
          {/* Crisp HELLO Banner */}
          <rect x="13" y="48" width="38" height="12" rx="6" fill="#881337" stroke="#FDE047" strokeWidth="1.4" />
          <text x="32" y="56.5" textAnchor="middle" fill="#FEF08A" fontSize="8" fontWeight="900" fontFamily="Outfit, sans-serif" letterSpacing="0.7">
            HELLO
          </text>
        </svg>
      );

    /* 4. LOVE DINO — Sky-Blue Cute Dino with Heart Eyes hugging a Ruby Heart */
    case "dil-love":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-ldino`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#7DD3FC" />
              <stop offset="55%" stopColor="#0EA5E9" />
              <stop offset="100%" stopColor="#0369A1" />
            </linearGradient>
          </defs>
          <g className="tp-mascot-body">
            {/* Cute Dorsal Crest */}
            <path
              d="M21 15 L25 9 L30 14 L35 9 L39 14 L44 11 L43 18 Z"
              fill="#F472B6"
              stroke="#075985"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Sky Dino Body */}
            <path
              d="M15 38 C15 24 22 15 33 15 C44 15 50 23 50 35 C50 47 43 54 32 54 C21 54 15 47 15 38 Z"
              fill={`url(#${uid}-ldino)`}
              stroke="#E0F2FE"
              strokeWidth="1.7"
            />
            {/* Heart Eyes! */}
            <path d="M26 26 C24.5 24 22 24.5 22 26.5 C22 28.5 26 31 26 31 C26 31 30 28.5 30 26.5 C30 24.5 27.5 24 26 26 Z" fill="#F43F5E" stroke="#FFF" strokeWidth="0.9" />
            <path d="M39 26 C37.5 24 35 24.5 35 26.5 C35 28.5 39 31 39 31 C39 31 43 28.5 43 26.5 C43 24.5 40.5 24 39 26 Z" fill="#F43F5E" stroke="#FFF" strokeWidth="0.9" />
            <ellipse cx="21" cy="31" rx="2.6" ry="1.5" fill="#FB7185" fillOpacity="0.65" />
            <ellipse cx="44" cy="31" rx="2.6" ry="1.5" fill="#FB7185" fillOpacity="0.65" />
            {/* Hugged Ruby Heart */}
            <g className="tp-mascot-prop">
              <path
                d="M32 53 C23 47 19 42 19 37 C19 33 22.5 30.5 26 30.5 C28.5 30.5 30.8 32 32 34 C33.2 32 35.5 30.5 38 30.5 C41.5 30.5 45 33 45 37 C45 42 41 47 32 53 Z"
                fill="#E11D48"
                stroke="#FFE4E6"
                strokeWidth="1.5"
              />
              <path d="M24 36 C25 34 27 34 28 35" fill="none" stroke="#FFF" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      );

    /* 5. HUG PANDA — Chibi Plush Panda opening arms wide for a warm hug */
    case "warm-hug":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <g className="tp-mascot-body">
            {/* Panda Ears */}
            <circle cx="19" cy="17" r="6.5" fill="#1E1B24" stroke="#FFF7ED" strokeWidth="1.4" />
            <circle cx="45" cy="17" r="6.5" fill="#1E1B24" stroke="#FFF7ED" strokeWidth="1.4" />
            {/* Body */}
            <ellipse cx="32" cy="45" rx="15" ry="11" fill="#FFFDF9" stroke="#1E1B24" strokeWidth="1.6" />
            {/* Panda Head */}
            <ellipse cx="32" cy="27" rx="16.5" ry="13.5" fill="#FFFDF9" stroke="#1E1B24" strokeWidth="1.6" />
            {/* Eye Patches */}
            <ellipse cx="25" cy="27" rx="4.6" ry="5.5" transform="rotate(-14 25 27)" fill="#1E1B24" />
            <ellipse cx="39" cy="27" rx="4.6" ry="5.5" transform="rotate(14 39 27)" fill="#1E1B24" />
            <circle cx="25.5" cy="25.8" r="1.6" fill="#FFFFFF" />
            <circle cx="38.5" cy="25.8" r="1.6" fill="#FFFFFF" />
            {/* Rosy Cheeks & Nose */}
            <ellipse cx="19.5" cy="31" rx="2.8" ry="1.6" fill="#FB7185" fillOpacity="0.7" />
            <ellipse cx="44.5" cy="31" rx="2.8" ry="1.6" fill="#FB7185" fillOpacity="0.7" />
            <ellipse cx="32" cy="30.5" rx="2.3" ry="1.5" fill="#1E1B24" />
            <path d="M29 33 C31 35 33 35 35 33" fill="none" stroke="#1E1B24" strokeWidth="1.6" strokeLinecap="round" />
            {/* Animated Hugging Paws */}
            <g className="tp-mascot-arm">
              <ellipse cx="14" cy="42" rx="6" ry="4.2" transform="rotate(-25 14 42)" fill="#1E1B24" stroke="#FFF" strokeWidth="1.2" />
              <ellipse cx="50" cy="42" rx="6" ry="4.2" transform="rotate(25 50 42)" fill="#1E1B24" stroke="#FFF" strokeWidth="1.2" />
            </g>
            {/* Glowing Warm Heart on Chest */}
            <g className="tp-mascot-prop">
              <path
                d="M32 49 C27 45 25 42 25 39.5 C25 37.5 26.8 36 28.8 36 C30.2 36 31.3 36.8 32 38 C32.7 36.8 33.8 36 35.2 36 C37.2 36 39 37.5 39 39.5 C39 42 37 45 32 49 Z"
                fill="#F97316"
                stroke="#FEF08A"
                strokeWidth="1.2"
              />
            </g>
          </g>
        </svg>
      );

    /* 6. WAH BUNNY — Cheerful Chibi Bunny clapping paws with floppy ears */
    case "wah-clap":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bunny`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FAF5FF" />
              <stop offset="100%" stopColor="#E9D5FF" />
            </linearGradient>
          </defs>
          <g className="tp-mascot-body">
            {/* Bunny Ears */}
            <g className="tp-mascot-arm">
              <ellipse cx="24" cy="14" rx="4.5" ry="11" transform="rotate(-12 24 14)" fill={`url(#${uid}-bunny)`} stroke="#6B21A8" strokeWidth="1.5" />
              <ellipse cx="24" cy="14" rx="2.2" ry="7" transform="rotate(-12 24 14)" fill="#F472B6" />
              <ellipse cx="40" cy="14" rx="4.5" ry="11" transform="rotate(12 40 14)" fill={`url(#${uid}-bunny)`} stroke="#6B21A8" strokeWidth="1.5" />
              <ellipse cx="40" cy="14" rx="2.2" ry="7" transform="rotate(12 40 14)" fill="#F472B6" />
            </g>
            {/* Bunny Head & Body */}
            <ellipse cx="32" cy="45" rx="13" ry="10" fill={`url(#${uid}-bunny)`} stroke="#6B21A8" strokeWidth="1.5" />
            <ellipse cx="32" cy="29" rx="15" ry="12" fill={`url(#${uid}-bunny)`} stroke="#6B21A8" strokeWidth="1.6" />
            {/* Joyful Eyes */}
            <circle cx="26" cy="28" r="2.8" fill="#3B0764" />
            <circle cx="26.8" cy="27" r="1" fill="#FFFFFF" />
            <circle cx="38" cy="28" r="2.8" fill="#3B0764" />
            <circle cx="38.8" cy="27" r="1" fill="#FFFFFF" />
            <ellipse cx="21.5" cy="31.5" rx="2.5" ry="1.4" fill="#F472B6" fillOpacity="0.7" />
            <ellipse cx="42.5" cy="31.5" rx="2.5" ry="1.4" fill="#F472B6" fillOpacity="0.7" />
            <path d="M29.5 32.5 C31 35 33 35 34.5 32.5" fill="none" stroke="#3B0764" strokeWidth="1.8" strokeLinecap="round" />
          </g>
          {/* WAH! Star Tag */}
          <g className="tp-mascot-prop">
            <rect x="16" y="47" width="32" height="12" rx="6" fill="#7E22CE" stroke="#FDE047" strokeWidth="1.4" />
            <text x="32" y="55.5" textAnchor="middle" fill="#FEF08A" fontSize="8" fontWeight="900" fontFamily="Outfit, sans-serif">
              WAH!
            </text>
          </g>
        </svg>
      );

    /* 7. CROWN CUB — Majestic Chibi Lion Cub wearing sparkling Royal Crown */
    case "crown-salute":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-mane`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F97316" />
              <stop offset="100%" stopColor="#9F1239" />
            </linearGradient>
          </defs>
          <g className="tp-mascot-body">
            {/* Fluffy Lion Mane */}
            <path
              d="M32 14 L38 17 L45 16 L47 23 L53 27 L50 34 L53 41 L46 45 L44 52 L37 51 L32 56 L27 51 L20 52 L18 45 L11 41 L14 34 L11 27 L17 23 L19 16 L26 17 Z"
              fill={`url(#${uid}-mane)`}
              stroke="#FEF08A"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Lion Face */}
            <circle cx="32" cy="35" r="13.5" fill="#FDE047" stroke="#92400E" strokeWidth="1.4" />
            {/* Confident Eyes */}
            <circle cx="27" cy="33" r="2.7" fill="#451A03" />
            <circle cx="27.8" cy="32" r="1" fill="#FFF" />
            <circle cx="37" cy="33" r="2.7" fill="#451A03" />
            <circle cx="37.8" cy="32" r="1" fill="#FFF" />
            {/* Nose & Proud Smile */}
            <polygon points="30,36 34,36 32,38.5" fill="#9F1239" />
            <path d="M28 40 C30 42.5 34 42.5 36 40" fill="none" stroke="#78350F" strokeWidth="1.8" strokeLinecap="round" />
          </g>
          {/* Floating Jeweled Crown */}
          <g className="tp-mascot-prop">
            <path
              d="M21 17 L23 7 L29 12 L32 5 L35 12 L41 7 L43 17 Z"
              fill="#FACC15"
              stroke="#FFFBEB"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="5" r="2.1" fill="#E11D48" stroke="#FFF" strokeWidth="0.8" />
          </g>
        </svg>
      );

    /* 8. DRAGON SWAG — Cool Fire Dragon Dino wearing dark shades & breathing flame */
    case "fire-swag":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-drg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FB923C" />
              <stop offset="55%" stopColor="#EA580C" />
              <stop offset="100%" stopColor="#9F1239" />
            </linearGradient>
          </defs>
          <g className="tp-mascot-body">
            {/* Dragon Horns & Spikes */}
            <path d="M18 19 L12 10 L23 16 Z" fill="#FDE047" stroke="#7C2D12" strokeWidth="1.2" />
            <path d="M36 16 L41 8 L41 18 Z" fill="#FDE047" stroke="#7C2D12" strokeWidth="1.2" />
            {/* Dragon Head & Body */}
            <path
              d="M12 37 C12 24 19 15 30 15 C40 15 46 22 45 33 C44 45 38 52 28 52 C17 52 12 46 12 37 Z"
              fill={`url(#${uid}-drg)`}
              stroke="#FEF08A"
              strokeWidth="1.6"
            />
            <ellipse cx="26" cy="43" rx="8.5" ry="6" fill="#FEF08A" />
            {/* Cool Swag Shades */}
            <rect x="20" y="23" width="10" height="6" rx="2" fill="#111827" stroke="#FDE047" strokeWidth="1.1" />
            <rect x="33" y="23" width="10" height="6" rx="2" fill="#111827" stroke="#FDE047" strokeWidth="1.1" />
            <line x1="30" y1="25.5" x2="33" y2="25.5" stroke="#FDE047" strokeWidth="1.4" />
            <line x1="22" y1="24.5" x2="25" y2="27.5" stroke="#FFFFFF" strokeWidth="1" strokeOpacity="0.65" />
            {/* Smirk */}
            <path d="M27 34 C31 36 36 35 39 32" fill="none" stroke="#450A0A" strokeWidth="2" strokeLinecap="round" />
          </g>
          {/* Animated Flame Puff */}
          <g className="tp-mascot-flame">
            <path
              d="M44 33 C50 28 58 29 60 35 C57 41 50 42 44 37 Z"
              fill="#F97316"
              stroke="#FEF08A"
              strokeWidth="1.2"
            />
            <path d="M47 34 C51 31 55 32 56 35 C54 38 50 38 47 36 Z" fill="#FDE047" />
          </g>
        </svg>
      );

    /* 9. WINK KITTY — Playful Peach-Gold Chibi Cat winking with floating heart */
    case "cute-wink":
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-kitty`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
          </defs>
          <g className="tp-mascot-body">
            {/* Kitty Ears */}
            <path d="M16 24 L15 9 L28 17 Z" fill={`url(#${uid}-kitty)`} stroke="#FFFBEB" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M18 21 L17.5 13 L25 18 Z" fill="#FB7185" />
            <path d="M48 24 L49 9 L36 17 Z" fill={`url(#${uid}-kitty)`} stroke="#FFFBEB" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M46 21 L46.5 13 L39 18 Z" fill="#FB7185" />
            {/* Kitty Round Face */}
            <ellipse cx="32" cy="35" rx="18" ry="15.5" fill={`url(#${uid}-kitty)`} stroke="#FFFBEB" strokeWidth="1.7" />
            {/* Left Open Eye + Right Wink */}
            <circle cx="24" cy="32" r="3.4" fill="#3B0A1E" />
            <circle cx="25" cy="30.8" r="1.2" fill="#FFFFFF" />
            <path d="M36 32 C38 29 42 29 44 32" fill="none" stroke="#3B0A1E" strokeWidth="2.6" strokeLinecap="round" />
            {/* Blush & Whiskers */}
            <ellipse cx="19" cy="37" rx="3" ry="1.7" fill="#FB7185" fillOpacity="0.7" />
            <ellipse cx="45" cy="37" rx="3" ry="1.7" fill="#FB7185" fillOpacity="0.7" />
            <path d="M27 39 C29 42 32 41 32 39 C32 41 35 42 37 39" fill="none" stroke="#3B0A1E" strokeWidth="2" strokeLinecap="round" />
          </g>
          {/* Floating Pink Heart */}
          <g className="tp-mascot-prop">
            <path
              d="M54 19 C52 16 48 17 48 20 C48 23 54 27 54 27 C54 27 60 23 60 20 C60 17 56 16 54 19 Z"
              fill="#EC4899"
              stroke="#FFF"
              strokeWidth="1.3"
            />
          </g>
        </svg>
      );

    /* 10. ROSE DINO — Charming Violet-Rose Chibi Dino presenting a glowing ruby rose */
    case "royal-rose":
    default:
      return (
        <svg viewBox="0 0 64 64" className={cls} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-rdino`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F0ABFC" />
              <stop offset="55%" stopColor="#C026D3" />
              <stop offset="100%" stopColor="#701A75" />
            </linearGradient>
          </defs>
          <g className="tp-mascot-body">
            {/* Dorsal Crest */}
            <path
              d="M15 24 L9 22 L14 29 L8 33 L14 38 Z"
              fill="#FDE047"
              stroke="#4A044E"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Charming Dino Body */}
            <path
              d="M14 38 C14 24 21 15 31 15 C41 15 47 22 46 34 C45 45 39 52 29 52 C19 52 14 46 14 38 Z"
              fill={`url(#${uid}-rdino)`}
              stroke="#FDF4FF"
              strokeWidth="1.6"
            />
            <ellipse cx="28" cy="43" rx="8.5" ry="6" fill="#FAE8FF" />
            {/* Sweet Eye & Smile */}
            <circle cx="31" cy="26" r="3.6" fill="#2E1065" />
            <circle cx="32.1" cy="24.8" r="1.3" fill="#FFFFFF" />
            <ellipse cx="24" cy="30" rx="2.7" ry="1.6" fill="#FB7185" fillOpacity="0.68" />
            <path d="M36 31 C38 33 41 33 43 31" fill="none" stroke="#2E1065" strokeWidth="1.9" strokeLinecap="round" />
          </g>
          {/* Presented Blooming Rose */}
          <g className="tp-mascot-prop">
            <path d="M51 31 L46 50" stroke="#10B981" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M48 42 C43 41 41 38 42 35 C45 36 47 38 48 42 Z" fill="#059669" />
            <circle cx="52" cy="25" r="8.5" fill="#E11D48" stroke="#FFE4E6" strokeWidth="1.4" />
            <circle cx="52" cy="24" r="4.5" fill="#FB7185" />
            <circle cx="14" cy="12" r="1.8" fill="#FDE047" />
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
  { px: "-38px", py: "-40px" },
  { px: "40px", py: "-36px" },
  { px: "-46px", py: "8px" },
  { px: "46px", py: "10px" },
  { px: "0px", py: "-54px" },
  { px: "26px", py: "-52px" },
  { px: "-26px", py: "42px" },
  { px: "28px", py: "40px" },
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
    const getCenterForSeat = (seatIdx: number | null): { x: number; y: number } | null => {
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
            {/* 1. Circular Shockwave & Radial Sparks straight from Sender DP Circle */}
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
              {/* Audience User Mini DP Circle Takeover when not seated on stage */}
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

            {/* 2. Targeted DP-to-DP Throw Arc + Target DP Ring Explosion */}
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

                {/* Target DP Circle Impact Shockwave & Radial Sparks */}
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
