import { useId, useState } from "react";
import {
  calculatePartyLevel,
  getPartyEntryBadge,
  getPartyProfileFrame,
  getXpThresholdForLevel,
  type PartyProfileFrameId,
} from "../lib/partyEngine";
import { PlayerDpAvatar } from "./SlotArtwork";

interface PartyLevelBadgeProps {
  level?: number;
  xp?: number;
  size?: "xs" | "sm" | "md" | "lg";
  showTitle?: boolean;
}

/**
 * 7-Tier 3D Sculpted Metallic & Gemstone Level Logo Badges.
 * Each level tier renders a distinct 3D crest (wings, shields, crowns, phoenix, diamond star)
 * with specular metallic bevels and crisp tabular level numeral.
 */
export function PartyLevelBadge({
  level: levelProp,
  xp,
  size = "sm",
  showTitle = false,
}: PartyLevelBadgeProps) {
  const meta =
    typeof xp === "number"
      ? calculatePartyLevel(xp)
      : calculatePartyLevel(levelProp && levelProp > 1 ? getXpThresholdForLevel(levelProp) : 0);
  const displayLevel = levelProp ?? meta.level;

  const palettes: Record<
    typeof meta.tierKey,
    {
      gradStart: string;
      gradMid: string;
      gradEnd: string;
      rim: string;
      gem: string;
      text: string;
      bgClass: string;
      borderClass: string;
      glow: string;
    }
  > = {
    bronze: {
      gradStart: "#FBBF24",
      gradMid: "#B45309",
      gradEnd: "#78350F",
      rim: "#FDE68A",
      gem: "#FEF3C7",
      text: "#FFFBEB",
      bgClass: "bg-gradient-to-r from-[#5C2B0C] via-[#92400E] to-[#78350F]",
      borderClass: "border-[#F59E0B]/70",
      glow: "shadow-[0_4px_12px_-3px_rgba(217,119,6,0.65)]",
    },
    silver: {
      gradStart: "#F8FAFC",
      gradMid: "#94A3B8",
      gradEnd: "#475569",
      rim: "#FFFFFF",
      gem: "#E2E8F0",
      text: "#F8FAFC",
      bgClass: "bg-gradient-to-r from-[#334155] via-[#64748B] to-[#334155]",
      borderClass: "border-slate-300/75",
      glow: "shadow-[0_4px_12px_-3px_rgba(148,163,184,0.6)]",
    },
    emerald: {
      gradStart: "#6EE7B7",
      gradMid: "#059669",
      gradEnd: "#064E3B",
      rim: "#A7F3D0",
      gem: "#FDE047",
      text: "#ECFDF5",
      bgClass: "bg-gradient-to-r from-[#064E3B] via-[#059669] to-[#047857]",
      borderClass: "border-emerald-300/75",
      glow: "shadow-[0_4px_14px_-3px_rgba(16,185,129,0.7)]",
    },
    sapphire: {
      gradStart: "#93C5FD",
      gradMid: "#2563EB",
      gradEnd: "#1E3A8A",
      rim: "#FDE68A",
      gem: "#38BDF8",
      text: "#EFF6FF",
      bgClass: "bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#0F172A]",
      borderClass: "border-sky-300/80",
      glow: "shadow-[0_4px_15px_-3px_rgba(59,130,246,0.75)]",
    },
    ruby: {
      gradStart: "#FDA4AF",
      gradMid: "#BE123C",
      gradEnd: "#4C0519",
      rim: "#FCD34D",
      gem: "#FEF08A",
      text: "#FFF1F2",
      bgClass: "bg-gradient-to-r from-[#6B0F26] via-[#BE123C] to-[#9F1239]",
      borderClass: "border-amber-300/85",
      glow: "shadow-[0_4px_16px_-3px_rgba(225,29,72,0.8)]",
    },
    amethyst: {
      gradStart: "#E9D5FF",
      gradMid: "#7E22CE",
      gradEnd: "#3B0764",
      rim: "#FDE047",
      gem: "#F472B6",
      text: "#FAF5FF",
      bgClass: "bg-gradient-to-r from-[#3B0764] via-[#7E22CE] to-[#581C87]",
      borderClass: "border-amber-300/90",
      glow: "shadow-[0_4px_18px_-3px_rgba(168,85,247,0.85)]",
    },
    diamond: {
      gradStart: "#E0F2FE",
      gradMid: "#0284C7",
      gradEnd: "#1E1B4B",
      rim: "#FEF08A",
      gem: "#FFFFFF",
      text: "#FFFFFF",
      bgClass: "bg-gradient-to-r from-[#0C4A6E] via-[#0284C7] to-[#7C2D12]",
      borderClass: "border-yellow-200",
      glow: "shadow-[0_4px_20px_-2px_rgba(56,189,248,0.9)]",
    },
  };

  const p = palettes[meta.tierKey];
  const uid = `lvl-${meta.tierKey}-${displayLevel}`;

  const iconDim = size === "xs" ? 14 : size === "sm" ? 17 : size === "md" ? 22 : 34;

  const render3DCrest = () => (
    <svg
      width={iconDim}
      height={iconDim}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_2px_3px_rgba(0,0,0,0.55)]"
    >
      <defs>
        <linearGradient id={`${uid}-g`} x1="4" y1="2" x2="32" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.gradStart} />
          <stop offset="52%" stopColor={p.gradMid} />
          <stop offset="100%" stopColor={p.gradEnd} />
        </linearGradient>
        <linearGradient id={`${uid}-shine`} x1="0" y1="0" x2="36" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Outer 3D Wing / Shield Silhouette varying by tier */}
      {meta.tierKey === "bronze" && (
        <path
          d="M18 3L31 10V21C31 27.5 24.5 31.8 18 34C11.5 31.8 5 27.5 5 21V10L18 3Z"
          fill={`url(#${uid}-g)`}
          stroke={p.rim}
          strokeWidth="1.8"
        />
      )}
      {meta.tierKey === "silver" && (
        <>
          <path d="M2 13L11 9L13 21L5 22L2 13Z" fill={`url(#${uid}-g)`} stroke={p.rim} strokeWidth="1.2" />
          <path d="M34 13L25 9L23 21L31 22L34 13Z" fill={`url(#${uid}-g)`} stroke={p.rim} strokeWidth="1.2" />
          <path
            d="M18 4L28 11V21L18 33L8 21V11L18 4Z"
            fill={`url(#${uid}-g)`}
            stroke={p.rim}
            strokeWidth="1.8"
          />
        </>
      )}
      {meta.tierKey === "emerald" && (
        <>
          <path
            d="M18 2L32 9L29 24L18 34L7 24L4 9L18 2Z"
            fill={`url(#${uid}-g)`}
            stroke={p.rim}
            strokeWidth="1.8"
          />
          <polygon points="18,8 25,17 18,27 11,17" fill={p.gem} fillOpacity="0.9" />
        </>
      )}
      {meta.tierKey === "sapphire" && (
        <>
          <path
            d="M4 13L10 21L18 5L26 21L32 13L29 28H7L4 13Z"
            fill={`url(#${uid}-g)`}
            stroke={p.rim}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="21" r="4.2" fill={p.gem} stroke="#FFF" strokeWidth="1.2" />
        </>
      )}
      {meta.tierKey === "ruby" && (
        <>
          <path d="M2 9L12 13L10 25L3 19L2 9Z" fill={p.rim} fillOpacity="0.85" />
          <path d="M34 9L24 13L26 25L33 19L34 9Z" fill={p.rim} fillOpacity="0.85" />
          <path
            d="M18 2L28 11L25 27L18 34L11 27L8 11L18 2Z"
            fill={`url(#${uid}-g)`}
            stroke={p.rim}
            strokeWidth="1.8"
          />
          <polygon points="18,9 23,17 18,26 13,17" fill={p.gem} />
        </>
      )}
      {meta.tierKey === "amethyst" && (
        <>
          <polygon
            points="18,2 22.8,11.5 33.5,13 25.8,20.5 27.6,31 18,26 8.4,31 10.2,20.5 2.5,13 13.2,11.5"
            fill={`url(#${uid}-g)`}
            stroke={p.rim}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="18" r="4.5" fill={p.gem} stroke="#FFF" strokeWidth="1.2" />
        </>
      )}
      {meta.tierKey === "diamond" && (
        <>
          <path
            d="M3 12L10 5H26L33 12L18 34L3 12Z"
            fill={`url(#${uid}-g)`}
            stroke={p.rim}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M10 5L14 14L18 34L22 14L26 5" stroke="#FFF" strokeOpacity="0.65" strokeWidth="1.2" />
          <path d="M3 12H33" stroke="#FFF" strokeOpacity="0.65" strokeWidth="1.2" />
        </>
      )}

      {/* Top 3D Specular Highlight Facet */}
      <path d="M9 10L18 4L27 10L18 15L9 10Z" fill={`url(#${uid}-shine)`} />
    </svg>
  );

  if (size === "lg") {
    return (
      <div
        className={`inline-flex items-center gap-2.5 rounded-2xl border px-3.5 py-2 ${p.bgClass} ${p.borderClass} ${p.glow}`}
      >
        {render3DCrest()}
        <div className="min-w-0 leading-tight">
          <p className="font-mono-tabular text-sm font-black tracking-tight text-white">
            Lv.{displayLevel}
          </p>
          <p className="truncate text-[10px] font-bold tracking-wide text-amber-100/95">
            {meta.tierTitle}
          </p>
        </div>
      </div>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border font-extrabold whitespace-nowrap ${p.bgClass} ${p.borderClass} ${p.glow} ${
        size === "xs"
          ? "px-1.5 py-0.5 text-[10px]"
          : size === "sm"
            ? "px-2 py-0.5 text-[11px]"
            : "px-2.5 py-1 text-xs"
      }`}
      style={{ color: p.text }}
      title={`${meta.tierTitle} · Level ${displayLevel}`}
    >
      {render3DCrest()}
      <span className="font-mono-tabular tracking-tight">Lv.{displayLevel}</span>
      {showTitle && <span className="ml-0.5 text-[10px] opacity-90">{meta.badgeTitle}</span>}
    </span>
  );
}

interface PartyAvatarProps {
  dp: string;
  name: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "seat-sm" | "seat-md" | "seat-lg";
  level?: number;
  showFrame?: boolean;
  frameId?: PartyProfileFrameId;
  className?: string;
}

export function PartyAvatar({
  dp,
  name,
  size = "md",
  level = 1,
  showFrame = false,
  frameId,
  className = "",
}: PartyAvatarProps) {
  const [imgError, setImgError] = useState(false);
  const reactUid = useId().replace(/:/g, "");

  const sizeClass =
    size === "xs"
      ? "h-7 w-7 text-[11px]"
      : size === "sm"
        ? "h-9 w-9 text-xs"
        : size === "seat-sm"
          ? "h-8 w-8 min-[390px]:h-9 min-[390px]:w-9 sm:h-10 sm:w-10 text-xs"
          : size === "seat-md"
            ? "h-10 w-10 min-[390px]:h-11 min-[390px]:w-11 sm:h-12 sm:w-12 text-xs sm:text-sm"
            : size === "seat-lg"
              ? "h-12 w-12 min-[390px]:h-[54px] min-[390px]:w-[54px] sm:h-16 sm:w-16 text-base sm:text-lg"
              : size === "md"
                ? "h-12 w-12 text-sm"
                : size === "lg"
                  ? "h-16 w-16 text-lg"
                  : "h-20 w-20 text-xl";

  const isUrlOrData =
    !imgError &&
    dp &&
    (dp.startsWith("https://") || dp.startsWith("data:image/"));

  const initials = (name || "U")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  const renderCoreAvatar = (extraBorderClass: string) => {
    if (isUrlOrData) {
      return (
        <div
          className={`relative shrink-0 overflow-hidden rounded-full bg-[#23151B] shadow-md ring-1 ring-inset ring-white/20 ${extraBorderClass} ${sizeClass}`}
        >
          <img
            key={dp}
            src={dp}
            alt={name}
            referrerPolicy="no-referrer"
            decoding="async"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover"
          />
        </div>
      );
    }

    if (dp && dp.startsWith("avatar:")) {
      return (
        <div
          className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ring-inset ring-white/15 ${extraBorderClass} ${sizeClass}`}
        >
          <PlayerDpAvatar
            dp={dp}
            name={name}
            size={
              size === "xs" || size === "sm" || size === "seat-sm"
                ? "sm"
                : size === "xl" || size === "lg" || size === "seat-lg"
                  ? "lg"
                  : "md"
            }
          />
        </div>
      );
    }

    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#8E1E3B] to-[#3B0A1A] font-display font-extrabold text-[#FEF3C7] shadow-md ${extraBorderClass} ${sizeClass}`}
      >
        {initials || "U"}
      </div>
    );
  };

  if (!showFrame) {
    return (
      <div className={`inline-flex shrink-0 ${className}`}>
        {renderCoreAvatar("border-2 border-[#E2B257]/80")}
      </div>
    );
  }

  const frame = getPartyProfileFrame(level, frameId);
  const padClass =
    size === "xs"
      ? "p-[3px]"
      : size === "seat-sm"
        ? "p-[3px] sm:p-[3.5px]"
        : size === "sm"
          ? "p-[4px]"
          : size === "seat-md"
            ? "p-[3.5px] sm:p-[4.5px]"
            : size === "md"
              ? "p-[5px]"
              : size === "seat-lg"
                ? "p-[4.5px] sm:p-[5.5px]"
                : size === "lg"
                  ? "p-[6px]"
                  : "p-[7px]";

  const rimPadClass =
    size === "seat-sm"
      ? "p-[1.5px] sm:p-[2px]"
      : size === "seat-md"
        ? "p-[2px]"
        : size === "seat-lg"
          ? "p-[2px] sm:p-[2.5px]"
          : "p-[2.5px]";

  const wingInsetClass =
    size === "seat-sm"
      ? "-inset-[15%] h-[130%] w-[130%]"
      : size === "seat-md"
        ? "-inset-[18%] h-[136%] w-[136%]"
        : size === "seat-lg"
          ? "-inset-[19%] h-[138%] w-[138%]"
          : "-inset-[20%] h-[140%] w-[140%]";

  const isWingedTier = frame.id !== "bronze-ember";
  const isRoyaltyTier =
    frame.id === "emerald-lotus" ||
    frame.id === "sapphire-crown" ||
    frame.id === "ruby-phoenix" ||
    frame.id === "amethyst-nebula" ||
    frame.id === "sovereign-gold" ||
    frame.id === "mythic-diamond";
  const isImperialTier =
    frame.id === "ruby-phoenix" ||
    frame.id === "amethyst-nebula" ||
    frame.id === "sovereign-gold" ||
    frame.id === "mythic-diamond";
  const fuid = `frm-${frame.id}-${size}-${reactUid}`;

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full select-none ${padClass} ${className}`}
      title={`${frame.name} (${frame.rangeLabel})`}
    >
      {/* Ambient radial aura halo */}
      <span
        aria-hidden="true"
        className="tp-frame-pulse pointer-events-none absolute -inset-1.5 rounded-full blur-[6px]"
        style={{ background: frame.glowRgba }}
      />

      {/* Primary rotating metallic/gem conic bezel */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_8px_rgba(255,255,255,0.45)] ${
          frame.id === "mythic-diamond" || frame.id === "sovereign-gold"
            ? "tp-frame-spin-fast"
            : "tp-frame-spin"
        }`}
        style={{ background: frame.ringGradient }}
      />

      {/* Secondary counter-rotating orbital jewels */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        fill="none"
        className="tp-frame-spin-rev pointer-events-none absolute -inset-[10%] h-[120%] w-[120%] overflow-visible"
      >
        <circle
          cx="60"
          cy="60"
          r="55.5"
          stroke={frame.secondaryHex}
          strokeOpacity="0.65"
          strokeWidth="1.3"
          strokeDasharray={isImperialTier ? "16 6 4 6" : "10 8"}
        />
        {[0, 90, 180, 270].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 60 60)`}>
            <polygon
              points="60,0.5 63.2,6.5 60,11 56.8,6.5"
              fill={frame.secondaryHex}
              stroke={frame.accentHex}
              strokeWidth="0.9"
            />
          </g>
        ))}
      </svg>

      {/* Static Sculpted Royal Wings, Laurel Wreath & Filigree Bezel (never blocks DP!) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 140 140"
        fill="none"
        className={`pointer-events-none absolute z-20 overflow-visible drop-shadow-[0_3px_5px_rgba(0,0,0,0.7)] ${wingInsetClass}`}
      >
        <defs>
          <linearGradient id={`${fuid}-metal`} x1="15" y1="15" x2="125" y2="125" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={frame.secondaryHex} />
            <stop offset="50%" stopColor={frame.primaryHex} />
            <stop offset="100%" stopColor={frame.accentHex} />
          </linearGradient>
        </defs>

        {/* Left & Right Sculpted Royal Wings / Laurel Flourishes */}
        {size !== "xs" && (
          <>
            {/* Lower curved metallic garland cradle */}
            <path
              d="M25 84 C32 108, 52 120, 70 120 C88 120, 108 108, 115 84"
              stroke={`url(#${fuid}-metal)`}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M31 92 C40 110, 56 116, 70 116 C84 116, 100 110, 109 92"
              stroke={frame.secondaryHex}
              strokeOpacity="0.7"
              strokeWidth="1.2"
              strokeLinecap="round"
            />

            {/* Symmetrical Wing / Plume Silhouettes at 3 & 9 o'clock */}
            {isWingedTier ? (
              <>
                <path
                  d="M20 72 C7 64, 3 52, 8 40 C13 48, 18 52, 24 55 C14 57, 13 64, 22 68 Z"
                  fill={`url(#${fuid}-metal)`}
                  stroke="#FFFFFF"
                  strokeOpacity="0.7"
                  strokeWidth="1"
                />
                <path
                  d="M120 72 C133 64, 137 52, 132 40 C127 48, 122 52, 116 55 C126 57, 127 64, 118 68 Z"
                  fill={`url(#${fuid}-metal)`}
                  stroke="#FFFFFF"
                  strokeOpacity="0.7"
                  strokeWidth="1"
                />
              </>
            ) : (
              <>
                <path
                  d="M21 76 C12 70, 10 58, 15 50 C18 57, 21 62, 24 67 Z"
                  fill={`url(#${fuid}-metal)`}
                />
                <path
                  d="M119 76 C128 70, 130 58, 125 50 C122 57, 119 62, 116 67 Z"
                  fill={`url(#${fuid}-metal)`}
                />
              </>
            )}

            {/* Extra Upper Imperial Feather Plumes for Lv.30+ */}
            {isImperialTier && (
              <>
                <path
                  d="M23 50 C13 38, 14 25, 24 20 C24 30, 27 38, 32 44 Z"
                  fill={frame.secondaryHex}
                  fillOpacity="0.92"
                  stroke={frame.accentHex}
                  strokeWidth="0.9"
                />
                <path
                  d="M117 50 C127 38, 126 25, 116 20 C116 30, 113 38, 108 44 Z"
                  fill={frame.secondaryHex}
                  fillOpacity="0.92"
                  stroke={frame.accentHex}
                  strokeWidth="0.9"
                />
              </>
            )}

            {/* Bottom Clasp Gemstone Ribbon at 6 o'clock */}
            <polygon
              points="70,113 77,120 70,127 63,120"
              fill={frame.primaryHex}
              stroke="#FFFFFF"
              strokeWidth="1.2"
            />
            <circle cx="70" cy="120" r="2.1" fill={frame.secondaryHex} />
          </>
        )}

        {/* Top Crown / Diadem Crest at 12 o'clock */}
        {size !== "xs" && (
          <g className="tp-frame-crown">
            {isRoyaltyTier ? (
              <>
                <path
                  d="M48 24 L54 9 L63 17 L70 4 L77 17 L86 9 L92 24 Z"
                  fill={`url(#${fuid}-metal)`}
                  stroke="#FFFFFF"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
                <circle cx="70" cy="16" r="3" fill={frame.accentHex} stroke="#FFFFFF" strokeWidth="1" />
                <circle cx="55" cy="18" r="1.8" fill={frame.secondaryHex} />
                <circle cx="85" cy="18" r="1.8" fill={frame.secondaryHex} />
              </>
            ) : (
              <>
                <path
                  d="M55 24 L62 12 L70 18 L78 12 L85 24 Z"
                  fill={`url(#${fuid}-metal)`}
                  stroke="#FFFFFF"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                <circle cx="70" cy="19" r="2.2" fill={frame.secondaryHex} />
              </>
            )}
          </g>
        )}
      </svg>

      {/* Inner Crisp Dark Rim Separator + Unobstructed Circular DP */}
      <div className={`relative z-10 rounded-full bg-[#160B10] shadow-inner ${rimPadClass}`}>
        {renderCoreAvatar("border border-white/30")}
      </div>
    </div>
  );
}

interface PartyEntryVehicleArtworkProps {
  level: number;
  entryBadgeId?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Custom Animated SVG Entry Vehicle + Glowing Royal Dome Canopy for each Level Tier.
 */
export function PartyEntryVehicleArtwork({
  level,
  entryBadgeId,
  size = "md",
  className = "",
}: PartyEntryVehicleArtworkProps) {
  const badge = getPartyEntryBadge(level, entryBadgeId);
  const wClass =
    size === "sm" ? "h-11 w-16" : size === "lg" ? "h-20 w-28" : "h-14 w-22";
  const vUid = `veh-${badge.id}-${size}`;

  return (
    <div className={`relative flex shrink-0 items-center justify-center ${wClass} ${className}`}>
      {/* Glowing Dome Aura Arch */}
      <svg
        viewBox="0 0 120 84"
        fill="none"
        aria-hidden="true"
        className="h-full w-full overflow-visible drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]"
      >
        <defs>
          <radialGradient id={`${vUid}-dome`} cx="50%" cy="62%" r="55%">
            <stop offset="0%" stopColor={badge.domeAccentHex} stopOpacity="0.45" />
            <stop offset="70%" stopColor={badge.domeAccentHex} stopOpacity="0.16" />
            <stop offset="100%" stopColor={badge.domeAccentHex} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${vUid}-arch`} x1="12" y1="8" x2="108" y2="68" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
            <stop offset="50%" stopColor={badge.domeAccentHex} stopOpacity="0.95" />
            <stop offset="100%" stopColor="#FDE047" stopOpacity="0.88" />
          </linearGradient>
        </defs>

        {/* Dome Floor Pedestal Glow */}
        <ellipse
          cx="60"
          cy="71"
          rx="49"
          ry="8.5"
          fill={badge.domeAccentHex}
          fillOpacity="0.28"
          stroke={`url(#${vUid}-arch)`}
          strokeWidth="1.2"
        />

        {/* Animated Shimmering Dome Canopy Arch */}
        <g className="tp-dome-shimmer">
          <path
            d="M12 68 C12 24, 34 8, 60 8 C86 8, 108 24, 108 68"
            fill={`url(#${vUid}-dome)`}
            stroke={`url(#${vUid}-arch)`}
            strokeWidth="1.8"
          />
          <path
            d="M23 68 C23 32, 40 16, 60 16 C80 16, 97 32, 97 68"
            stroke="#FFFFFF"
            strokeOpacity="0.32"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          {/* Dome Apex Gem */}
          <polygon
            points="60,2 64.5,8.5 60,14 55.5,8.5"
            fill="#FEF08A"
            stroke="#FFFFFF"
            strokeWidth="0.9"
          />
        </g>

        {/* Vehicle Illustration inside Dome */}
        <g className="tp-vehicle-glide">
          {/* Speed Trails */}
          <line x1="8" y1="54" x2="24" y2="54" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="4" y1="60" x2="21" y2="60" stroke={badge.domeAccentHex} strokeWidth="1.8" strokeLinecap="round" />

          {(badge.vehicleType === "chariot" ||
            badge.vehicleType === "superbike" ||
            badge.vehicleType === "hyperbike") && (
            <>
              {/* Sport Bike / Hyperbike */}
              <circle cx="38" cy="61" r="8.5" fill="#111827" stroke={badge.domeAccentHex} strokeWidth="2.4" />
              <circle cx="38" cy="61" r="3" fill="#FEF08A" />
              <circle cx="84" cy="61" r="8.5" fill="#111827" stroke={badge.domeAccentHex} strokeWidth="2.4" />
              <circle cx="84" cy="61" r="3" fill="#FEF08A" />
              <path
                d="M36 59 L50 44 L73 42 L86 55 L68 58 L46 61 Z"
                fill={`url(#${vUid}-arch)`}
                stroke="#FFFFFF"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              <path d="M70 42 L78 34 L86 38 L78 46 Z" fill="#1E293B" stroke="#FDE047" strokeWidth="1" />
              <polygon points="88,49 107,46 107,54" fill="#FEF08A" fillOpacity="0.45" />
            </>
          )}

          {(badge.vehicleType === "coupe" || badge.vehicleType === "rolls") && (
            <>
              {/* Luxury Sports Coupe / Sovereign Rolls-Royce */}
              <path
                d="M24 58 L28 46 L44 37 L74 37 L92 47 L96 58 Z"
                fill={`url(#${vUid}-arch)`}
                stroke="#FFFFFF"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path d="M45 39 L71 39 L81 47 L38 47 Z" fill="#0F172A" stroke="#FEF08A" strokeWidth="0.9" />
              {badge.vehicleType === "rolls" && (
                <rect x="89" y="45" width="6" height="10" rx="1" fill="#FEF08A" stroke="#78350F" strokeWidth="0.8" />
              )}
              <circle cx="39" cy="60" r="7.5" fill="#0F172A" stroke="#FDE047" strokeWidth="2.2" />
              <circle cx="39" cy="60" r="2.8" fill="#FFFFFF" />
              <circle cx="81" cy="60" r="7.5" fill="#0F172A" stroke="#FDE047" strokeWidth="2.2" />
              <circle cx="81" cy="60" r="2.8" fill="#FFFFFF" />
              <polygon points="96,50 112,47 112,56" fill="#FEF08A" fillOpacity="0.5" />
            </>
          )}

          {(badge.vehicleType === "speedboat" || badge.vehicleType === "yacht") && (
            <>
              {/* Luxury Speedboat / Diamond Mega-Yacht */}
              <path
                d="M20 53 L98 53 L86 65 L28 65 Z"
                fill={`url(#${vUid}-arch)`}
                stroke="#FFFFFF"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path
                d="M36 53 L44 40 L74 40 L83 53 Z"
                fill="#0F172A"
                stroke={badge.domeAccentHex}
                strokeWidth="1.3"
              />
              {badge.vehicleType === "yacht" && (
                <path d="M48 40 L53 32 L68 32 L72 40 Z" fill="#FEF08A" stroke="#FFFFFF" strokeWidth="1" />
              )}
              <path d="M18 66 Q40 62 60 66 T102 66" stroke="#7DD3FC" strokeWidth="1.8" fill="none" />
            </>
          )}

          {badge.vehicleType === "helicopter" && (
            <>
              {/* Crimson Phoenix Helicopter */}
              <line x1="25" y1="29" x2="95" y2="29" stroke="#FEF08A" strokeWidth="2.4" strokeLinecap="round" />
              <line x1="60" y1="29" x2="60" y2="37" stroke="#FFFFFF" strokeWidth="2" />
              <path
                d="M24 47 L42 47 L48 37 L77 37 L88 49 L76 58 L46 58 Z"
                fill={`url(#${vUid}-arch)`}
                stroke="#FFFFFF"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path d="M58 40 L75 40 L82 48 L58 48 Z" fill="#0F172A" stroke="#FEF08A" strokeWidth="0.9" />
              <line x1="46" y1="64" x2="80" y2="64" stroke="#FDE047" strokeWidth="2.2" strokeLinecap="round" />
            </>
          )}

          {badge.vehicleType === "carriage" && (
            <>
              {/* Imperial Royal Carriage */}
              <path
                d="M35 34 C35 26, 85 26, 85 34 L82 55 L38 55 Z"
                fill={`url(#${vUid}-arch)`}
                stroke="#FFFFFF"
                strokeWidth="1.4"
              />
              <rect x="49" y="36" width="22" height="12" rx="3" fill="#1E1B4B" stroke="#FEF08A" strokeWidth="1.1" />
              <circle cx="43" cy="60" r="8.5" fill="none" stroke="#FEF08A" strokeWidth="2.4" />
              <circle cx="43" cy="60" r="2.5" fill="#F472B6" />
              <circle cx="77" cy="60" r="8.5" fill="none" stroke="#FEF08A" strokeWidth="2.4" />
              <circle cx="77" cy="60" r="2.5" fill="#F472B6" />
            </>
          )}

          {badge.vehicleType === "jet" && (
            <>
              {/* Celestial Maharaja Private Jet */}
              <path
                d="M22 48 L30 34 L42 46 L82 44 L98 51 L80 56 L42 55 Z"
                fill={`url(#${vUid}-arch)`}
                stroke="#FFFFFF"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path d="M50 45 L66 36 L62 46 Z" fill="#FEF08A" stroke="#FFFFFF" strokeWidth="1" />
              <path d="M48 54 L64 64 L60 54 Z" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1" />
              <circle cx="57" cy="49" r="1.6" fill="#0F172A" />
              <circle cx="65" cy="49" r="1.6" fill="#0F172A" />
              <circle cx="73" cy="49" r="1.6" fill="#0F172A" />
            </>
          )}
        </g>
      </svg>
    </div>
  );
}

