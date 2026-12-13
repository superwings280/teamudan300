import { useState } from "react";
import {
  calculatePartyLevel,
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
  size?: "xs" | "sm" | "md" | "lg" | "xl";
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

  const sizeClass =
    size === "xs"
      ? "h-7 w-7 text-[11px]"
      : size === "sm"
        ? "h-9 w-9 text-xs"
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
          className={`relative shrink-0 overflow-hidden rounded-full bg-[#23151B] shadow-md ${extraBorderClass} ${sizeClass}`}
        >
          <img
            src={dp}
            alt={name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover"
          />
        </div>
      );
    }

    if (dp && dp.startsWith("avatar:")) {
      return (
        <div
          className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full ${extraBorderClass} ${sizeClass}`}
        >
          <PlayerDpAvatar
            dp={dp}
            name={name}
            size={size === "xs" || size === "sm" ? "sm" : size === "xl" || size === "lg" ? "lg" : "md"}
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
      : size === "sm"
        ? "p-[3.5px]"
        : size === "md"
          ? "p-[4px]"
          : size === "lg"
            ? "p-[5px]"
            : "p-[6px]";

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full select-none ${padClass} ${className}`}
      title={`${frame.name} (${frame.rangeLabel})`}
    >
      {/* Ambient pulsing halo glow */}
      <span
        aria-hidden="true"
        className="tp-frame-pulse pointer-events-none absolute -inset-1 rounded-full blur-[5px]"
        style={{ background: frame.glowRgba }}
      />

      {/* Primary spinning conic metallic/gem ring */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-full ${
          frame.id === "mythic-diamond" || frame.id === "sovereign-gold"
            ? "tp-frame-spin-fast"
            : "tp-frame-spin"
        }`}
        style={{ background: frame.ringGradient }}
      />

      {/* Secondary counter-rotating ornate SVG ring per frame tier */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        fill="none"
        className={`pointer-events-none absolute -inset-[10%] h-[120%] w-[120%] overflow-visible ${
          frame.id === "bronze-ember"
            ? "tp-frame-spin"
            : frame.id === "silver-wing" || frame.id === "sapphire-crown"
              ? "tp-frame-spin-rev"
              : "tp-frame-spin-rev"
        }`}
      >
        {/* Lv.1-4 Bronze Ember: dotted spark orbit + 4 copper embers */}
        {frame.id === "bronze-ember" && (
          <>
            <circle
              cx="60"
              cy="60"
              r="54"
              stroke={frame.secondaryHex}
              strokeOpacity="0.6"
              strokeWidth="1.4"
              strokeDasharray="6 8"
            />
            <circle cx="60" cy="6" r="3.4" fill="#FDE68A" />
            <circle cx="114" cy="60" r="2.4" fill="#F59E0B" />
            <circle cx="60" cy="114" r="3.4" fill="#FDE68A" />
            <circle cx="6" cy="60" r="2.4" fill="#F59E0B" />
          </>
        )}

        {/* Lv.5-9 Silver Wing: dual crescent arcs + chrome wing nodes */}
        {frame.id === "silver-wing" && (
          <>
            <path
              d="M14 40 A50 50 0 0 1 40 14"
              stroke="#FFFFFF"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M106 80 A50 50 0 0 1 80 106"
              stroke="#FFFFFF"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <polygon points="60,3 64,10 60,15 56,10" fill="#FFFFFF" />
            <polygon points="60,117 64,110 60,105 56,110" fill="#CBD5E1" />
          </>
        )}

        {/* Lv.10-19 Emerald Lotus: 8 scalloped jade jewels */}
        {frame.id === "emerald-lotus" && (
          <>
            <circle
              cx="60"
              cy="60"
              r="54"
              stroke="#6EE7B7"
              strokeOpacity="0.7"
              strokeWidth="1.8"
              strokeDasharray="10 6"
            />
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 60 60)`}>
                <polygon points="60,2 64,9 60,14 56,9" fill="#FDE047" stroke="#065F46" strokeWidth="0.9" />
              </g>
            ))}
          </>
        )}

        {/* Lv.20-29 Sapphire Crown: celestial starlight orbit */}
        {frame.id === "sapphire-crown" && (
          <>
            <circle
              cx="60"
              cy="60"
              r="55"
              stroke="#93C5FD"
              strokeOpacity="0.8"
              strokeWidth="1.6"
              strokeDasharray="14 6 3 6"
            />
            {[0, 90, 180, 270].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 60 60)`}>
                <polygon
                  points="60,2 62.5,7.5 68,10 62.5,12.5 60,18 57.5,12.5 52,10 57.5,7.5"
                  fill="#FEF08A"
                />
              </g>
            ))}
          </>
        )}

        {/* Lv.30-39 Ruby Phoenix: sweeping flame plumes + golden sparks */}
        {frame.id === "ruby-phoenix" && (
          <>
            <circle
              cx="60"
              cy="60"
              r="54.5"
              stroke="#FDA4AF"
              strokeWidth="2.2"
              strokeDasharray="20 8"
              strokeLinecap="round"
            />
            {[0, 72, 144, 216, 288].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 60 60)`}>
                <path d="M60 1 C64 6, 65 11, 60 15 C55 11, 56 6, 60 1 Z" fill="#FDE047" />
                <circle cx="60" cy="9" r="2.2" fill="#F43F5E" />
              </g>
            ))}
          </>
        )}

        {/* Lv.40-49 Amethyst Nebula: prismatic hex facets & twin stars */}
        {frame.id === "amethyst-nebula" && (
          <>
            <circle
              cx="60"
              cy="60"
              r="55"
              stroke="#F0ABFC"
              strokeWidth="2"
              strokeDasharray="12 5 4 5"
            />
            {[30, 90, 150, 210, 270, 330].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 60 60)`}>
                <polygon points="60,2 65,8 60,14 55,8" fill="#E879F9" stroke="#FEF08A" strokeWidth="1" />
              </g>
            ))}
          </>
        )}

        {/* Lv.50-74 Sovereign Gold: imperial sunburst rays */}
        {frame.id === "sovereign-gold" && (
          <>
            <circle
              cx="60"
              cy="60"
              r="55"
              stroke="#FEF08A"
              strokeWidth="2.4"
              strokeDasharray="16 5"
            />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 60 60)`}>
                <polygon points="60,0 63.5,8.5 60,13 56.5,8.5" fill="#FDE047" stroke="#92400E" strokeWidth="0.8" />
              </g>
            ))}
          </>
        )}

        {/* Lv.75+ Mythic Diamond: cosmic triple prism facets */}
        {frame.id === "mythic-diamond" && (
          <>
            <circle
              cx="60"
              cy="60"
              r="56"
              stroke="#BAE6FD"
              strokeWidth="2.2"
              strokeDasharray="18 5 4 5"
            />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 60 60)`}>
                <polygon
                  points="60,0 64.5,7.5 60,15 55.5,7.5"
                  fill={deg % 90 === 0 ? "#FEF08A" : "#7DD3FC"}
                  stroke="#FFFFFF"
                  strokeWidth="0.9"
                />
              </g>
            ))}
          </>
        )}
      </svg>

      {/* Top Static Floating Crest for Lv.20+ (Sapphire, Ruby, Amethyst, Sovereign Gold, Mythic Diamond) */}
      {(frame.id === "sapphire-crown" ||
        frame.id === "ruby-phoenix" ||
        frame.id === "amethyst-nebula" ||
        frame.id === "sovereign-gold" ||
        frame.id === "mythic-diamond") &&
        size !== "xs" && (
          <svg
            aria-hidden="true"
            viewBox="0 0 36 22"
            fill="none"
            className={`tp-frame-crown pointer-events-none absolute -top-2.5 left-1/2 z-20 -translate-x-1/2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.75)] ${
              size === "sm" ? "h-3.5 w-5" : size === "md" ? "h-4 w-6" : "h-5 w-8"
            }`}
          >
            <path
              d="M3 18L7 6L14 12L18 2L22 12L29 6L33 18H3Z"
              fill={frame.accentHex}
              stroke="#FFFFFF"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <circle cx="18" cy="12" r="2.6" fill={frame.primaryHex} stroke="#FFF" strokeWidth="1" />
          </svg>
        )}

      {/* Inner Dark Rim Separator + Crisp Unobstructed Circular DP */}
      <div className="relative z-10 rounded-full bg-[#160B10] p-[2px]">
        {renderCoreAvatar("border border-white/25")}
      </div>
    </div>
  );
}

