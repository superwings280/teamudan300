import type { PartyVerifiedBadgeColor, PartyVerifiedBadgeConfig } from "../types/party";

export interface PartyVBadgePresetMeta {
  color: PartyVerifiedBadgeColor;
  label: string;
  defaultTag: string;
  styleName: string;
  tagLightClass: string;
  tagDarkClass: string;
  previewRingClass: string;
}

export const PARTY_V_BADGE_PRESETS: Record<PartyVerifiedBadgeColor, PartyVBadgePresetMeta> = {
  black: {
    color: "black",
    label: "Black",
    defaultTag: "Verified",
    styleName: "Obsidian Crest",
    tagLightClass:
      "bg-gradient-to-r from-[#141418] via-[#23232B] to-[#0E0E12] text-[#FDE68A] border border-amber-400/45 shadow-[0_2px_8px_rgba(15,15,20,0.28)]",
    tagDarkClass:
      "bg-gradient-to-r from-[#0B0B0F] via-[#1C1C24] to-[#09090D] text-[#FDE68A] border border-amber-300/50 shadow-[0_2px_10px_rgba(0,0,0,0.5)]",
    previewRingClass: "border-stone-900 bg-stone-950/5 ring-stone-900/20",
  },
  blue: {
    color: "blue",
    label: "Blue",
    defaultTag: "Official",
    styleName: "Sapphire Star",
    tagLightClass:
      "bg-gradient-to-r from-[#0284C7] via-[#1D4ED8] to-[#1E3A8A] text-white border border-sky-300/55 shadow-[0_2px_8px_rgba(29,78,216,0.3)]",
    tagDarkClass:
      "bg-gradient-to-r from-[#0EA5E9] via-[#2563EB] to-[#1E40AF] text-white border border-sky-200/55 shadow-[0_2px_10px_rgba(14,165,233,0.4)]",
    previewRingClass: "border-blue-600 bg-blue-50 ring-blue-500/20",
  },
  pink: {
    color: "pink",
    label: "Pink",
    defaultTag: "VIP",
    styleName: "Rose Jewel",
    tagLightClass:
      "bg-gradient-to-r from-[#EC4899] via-[#E11D48] to-[#9D174D] text-white border border-pink-200/60 shadow-[0_2px_8px_rgba(225,29,72,0.3)]",
    tagDarkClass:
      "bg-gradient-to-r from-[#F472B6] via-[#E11D48] to-[#BE123C] text-white border border-pink-200/60 shadow-[0_2px_10px_rgba(244,114,182,0.4)]",
    previewRingClass: "border-pink-500 bg-pink-50 ring-pink-500/20",
  },
  green: {
    color: "green",
    label: "Green",
    defaultTag: "Partner",
    styleName: "Emerald Seal",
    tagLightClass:
      "bg-gradient-to-r from-[#10B981] via-[#059669] to-[#065F46] text-white border border-emerald-200/60 shadow-[0_2px_8px_rgba(5,150,105,0.3)]",
    tagDarkClass:
      "bg-gradient-to-r from-[#34D399] via-[#059669] to-[#047857] text-[#ECFDF5] border border-emerald-200/60 shadow-[0_2px_10px_rgba(16,185,129,0.4)]",
    previewRingClass: "border-emerald-600 bg-emerald-50 ring-emerald-500/20",
  },
};

export const PARTY_V_BADGE_COLORS: PartyVerifiedBadgeColor[] = [
  "black",
  "blue",
  "pink",
  "green",
];

/**
 * 4 distinct sculpted SVG V-emblem crests (Black Shield, Blue Star Rosette,
 * Pink Faceted Diamond-Hex Jewel, Green Octagonal Medallion).
 */
export function PartyVLogoGlyph({
  color,
  sizePx = 18,
  className = "",
}: {
  color: PartyVerifiedBadgeColor;
  sizePx?: number;
  className?: string;
}) {
  if (color === "black") {
    return (
      <svg
        width={sizePx}
        height={sizePx}
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`shrink-0 ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="vb-blk-bg" x1="2" y1="2" x2="26" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3F3F46" />
            <stop offset="48%" stopColor="#121216" />
            <stop offset="100%" stopColor="#050507" />
          </linearGradient>
          <linearGradient id="vb-blk-rim" x1="4" y1="1" x2="24" y2="27" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="50%" stopColor="#D4AF37" />
            <stop offset="100%" stopColor="#78350F" />
          </linearGradient>
          <linearGradient id="vb-blk-v" x1="8" y1="7" x2="20" y2="21" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="55%" stopColor="#FCD34D" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
        </defs>
        {/* Heraldic Shield */}
        <path
          d="M14 1.8L24.5 5.4V13.6C24.5 19.8 19.8 24.3 14 26.3C8.2 24.3 3.5 19.8 3.5 13.6V5.4L14 1.8Z"
          fill="url(#vb-blk-bg)"
          stroke="url(#vb-blk-rim)"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        {/* Inner Facet Highlight */}
        <path
          d="M14 4.1L22.2 6.9V13.4C22.2 18.2 18.5 21.8 14 23.6"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1"
          strokeLinecap="round"
        />
        {/* Sharp Metallic V */}
        <path
          d="M8.6 8.8H11.6L14 16.4L16.4 8.8H19.4L15.3 20.4H12.7L8.6 8.8Z"
          fill="url(#vb-blk-v)"
        />
      </svg>
    );
  }

  if (color === "blue") {
    return (
      <svg
        width={sizePx}
        height={sizePx}
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`shrink-0 ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="vb-blu-bg" x1="3" y1="2" x2="25" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="45%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>
          <linearGradient id="vb-blu-glint" x1="5" y1="3" x2="22" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="rgba(255,255,255,0.65)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
        </defs>
        {/* 10-Point Scalloped Royal Star Seal */}
        <path
          d="M14 1.4L17.1 3.7L20.9 3.4L22.3 7L25.6 9.1L24.9 12.9L26.6 16.3L23.8 19L23.2 22.8L19.4 23.4L16.8 26.2L14 24.4L11.2 26.2L8.6 23.4L4.8 22.8L4.2 19L1.4 16.3L3.1 12.9L2.4 9.1L5.7 7L7.1 3.4L10.9 3.7L14 1.4Z"
          fill="url(#vb-blu-bg)"
          stroke="#BAE6FD"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <circle cx="14" cy="14" r="9.4" stroke="url(#vb-blu-glint)" strokeWidth="1" />
        {/* Crisp Ice-White V */}
        <path
          d="M8.7 9.1H11.8L14 16.2L16.2 9.1H19.3L15.4 20.1H12.6L8.7 9.1Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (color === "pink") {
    return (
      <svg
        width={sizePx}
        height={sizePx}
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`shrink-0 ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="vb-pnk-bg" x1="2" y1="2" x2="26" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F9A8D4" />
            <stop offset="40%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#9D174D" />
          </linearGradient>
          <linearGradient id="vb-pnk-rim" x1="4" y1="2" x2="24" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FCE7F3" />
            <stop offset="100%" stopColor="#F43F5E" />
          </linearGradient>
        </defs>
        {/* Cut Heart-Crown Diamond Hex Jewel */}
        <path
          d="M14 1.6L24.8 7.8V20.2L14 26.4L3.2 20.2V7.8L14 1.6Z"
          fill="url(#vb-pnk-bg)"
          stroke="url(#vb-pnk-rim)"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M14 4.2L22.3 9V14.5L14 9.5L5.7 14.5V9L14 4.2Z"
          fill="rgba(255,255,255,0.22)"
        />
        {/* Pearl-White Sculpted V */}
        <path
          d="M8.9 9.1H11.9L14 16.3L16.1 9.1H19.1L15.3 20.2H12.7L8.9 9.1Z"
          fill="#FFF1F2"
        />
        {/* Top Jewel Sparkle Dot */}
        <circle cx="14" cy="5.7" r="1.15" fill="#FFFFFF" />
      </svg>
    );
  }

  return (
    <svg
      width={sizePx}
      height={sizePx}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="vb-grn-bg" x1="3" y1="2" x2="25" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="42%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#065F46" />
        </linearGradient>
        <linearGradient id="vb-grn-rim" x1="2" y1="2" x2="26" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ECFDF5" />
          <stop offset="55%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
      </defs>
      {/* Octagonal Emerald Medallion */}
      <path
        d="M9.6 2.2H18.4L25.8 9.6V18.4L18.4 25.8H9.6L2.2 18.4V9.6L9.6 2.2Z"
        fill="url(#vb-grn-bg)"
        stroke="url(#vb-grn-rim)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M10.4 4.4H17.6L23.6 10.4V17.6L17.6 23.6H10.4L4.4 17.6V10.4L10.4 4.4Z"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="0.9"
      />
      {/* Luminous Ivory-Gold V */}
      <path
        d="M8.7 9H11.8L14 16.4L16.2 9H19.3L15.4 20.2H12.6L8.7 9Z"
        fill="#FFFBEB"
      />
    </svg>
  );
}

/**
 * Renders the Admin-activated V Logo together with its styled Tag.
 * Hidden completely when `badge` is null/undefined.
 */
export function PartyVerifiedVBadge({
  badge,
  size = "sm",
  showTag = true,
  variant = "light",
  className = "",
}: {
  badge?: PartyVerifiedBadgeConfig | null;
  size?: "xs" | "sm" | "md";
  showTag?: boolean;
  variant?: "light" | "dark";
  className?: string;
}) {
  if (!badge || !badge.color) return null;
  const preset = PARTY_V_BADGE_PRESETS[badge.color];
  if (!preset) return null;

  const safeTag = (badge.tag || preset.defaultTag).trim().slice(0, 18) || preset.defaultTag;
  const glyphSize = size === "xs" ? 15 : size === "md" ? 22 : 18;
  const tagSizeClass =
    size === "xs"
      ? "px-1.5 py-[1px] text-[8.5px] leading-tight"
      : size === "md"
        ? "px-2.5 py-0.5 text-[11px] leading-tight"
        : "px-2 py-[2px] text-[9.5px] leading-tight";
  const tagTone = variant === "dark" ? preset.tagDarkClass : preset.tagLightClass;

  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap ${showTag ? "gap-1" : ""} ${className}`}
      title={`${preset.label} V · ${safeTag}`}
    >
      <PartyVLogoGlyph
        color={badge.color}
        sizePx={glyphSize}
        className="drop-shadow-[0_1px_3px_rgba(0,0,0,0.28)]"
      />
      {showTag && (
        <span
          className={`inline-flex items-center rounded-md font-extrabold tracking-wide ${tagSizeClass} ${tagTone}`}
        >
          {safeTag}
        </span>
      )}
    </span>
  );
}
