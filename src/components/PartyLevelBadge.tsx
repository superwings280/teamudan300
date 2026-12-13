import { useState } from "react";
import { calculatePartyLevel } from "../lib/partyEngine";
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
      : calculatePartyLevel(
          levelProp && levelProp > 1 ? Math.round(95 * (levelProp - 1) + 30 * (levelProp - 1) ** 2) : 0
        );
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
  className?: string;
}

export function PartyAvatar({ dp, name, size = "md", className = "" }: PartyAvatarProps) {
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

  if (isUrlOrData) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden rounded-full border-2 border-[#E2B257]/80 bg-[#23151B] shadow-md ${sizeClass} ${className}`}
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
      <div className={`shrink-0 ${className}`}>
        <PlayerDpAvatar
          dp={dp}
          name={name}
          size={size === "xs" || size === "sm" ? "sm" : size === "xl" || size === "lg" ? "lg" : "md"}
        />
      </div>
    );
  }

  const initials = (name || "U")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full border-2 border-[#E2B257]/80 bg-gradient-to-br from-[#8E1E3B] to-[#3B0A1A] font-display font-extrabold text-[#FEF3C7] shadow-md ${sizeClass} ${className}`}
    >
      {initials || "U"}
    </div>
  );
}
