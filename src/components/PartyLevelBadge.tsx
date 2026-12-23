import { useEffect, useId, useState } from "react";
import {
  calculatePartyLevel,
  getPartyEntryBadge,
  getPartyProfileFrame,
  getXpThresholdForLevel,
  type PartyEntryVehicleType,
  type PartyProfileFrameId,
} from "../lib/partyEngine";
import { PlayerDpAvatar } from "./SlotArtwork";
import entrySuperbikeImg from "../assets/images/entry_superbike_studio_1797777747151.jpg";
import entryGtSupercarImg from "../assets/images/entry_gt_supercar_1797777751415.jpg";
import entrySpeedboatYachtImg from "../assets/images/entry_speedboat_yacht_1797777749309.jpg";
import entryPhoenixChopperImg from "../assets/images/entry_phoenix_chopper_1797777749751.jpg";
import entrySovereignLimoImg from "../assets/images/entry_sovereign_limo_1797777751940.jpg";
import entryMaharajaJetImg from "../assets/images/entry_maharaja_jet_1797777748870.jpg";

const REALISTIC_VEHICLE_IMAGES: Record<PartyEntryVehicleType, string> = {
  chariot: entrySuperbikeImg,
  superbike: entrySuperbikeImg,
  hyperbike: entrySuperbikeImg,
  coupe: entryGtSupercarImg,
  speedboat: entrySpeedboatYachtImg,
  yacht: entrySpeedboatYachtImg,
  helicopter: entryPhoenixChopperImg,
  carriage: entrySovereignLimoImg,
  rolls: entrySovereignLimoImg,
  jet: entryMaharajaJetImg,
};

interface PartyLevelBadgeProps {
  level?: number;
  xp?: number;
  size?: "xs" | "sm" | "md" | "lg";
  showTitle?: boolean;
}

/**
 * 7-Tier 3D Sculpted Metallic & Gemstone Level Logo Badges.
 * Each tier renders a progressively richer crest (shield -> falcon wings -> emerald star ->
 * sapphire crown -> fiery ruby phoenix -> amethyst imperial starburst -> diamond prism crown)
 * so every level milestone looks unmistakably prestigious.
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
      gradStart: "#FCD34D",
      gradMid: "#D97706",
      gradEnd: "#78350F",
      rim: "#FEF3C7",
      gem: "#FFFBEB",
      text: "#FFFBEB",
      bgClass: "bg-gradient-to-r from-[#451A03] via-[#92400E] to-[#B45309]",
      borderClass: "border-[#F59E0B]/75",
      glow: "shadow-[0_3px_10px_-2px_rgba(217,119,6,0.65)]",
    },
    silver: {
      gradStart: "#FFFFFF",
      gradMid: "#94A3B8",
      gradEnd: "#334155",
      rim: "#F8FAFC",
      gem: "#38BDF8",
      text: "#F8FAFC",
      bgClass: "bg-gradient-to-r from-[#1E293B] via-[#64748B] to-[#334155]",
      borderClass: "border-slate-200/80",
      glow: "shadow-[0_3px_12px_-2px_rgba(148,163,184,0.65)]",
    },
    emerald: {
      gradStart: "#A7F3D0",
      gradMid: "#10B981",
      gradEnd: "#064E3B",
      rim: "#FDE68A",
      gem: "#FEF08A",
      text: "#ECFDF5",
      bgClass: "bg-gradient-to-r from-[#022C22] via-[#059669] to-[#047857]",
      borderClass: "border-emerald-300/85",
      glow: "shadow-[0_3px_14px_-2px_rgba(16,185,129,0.75)]",
    },
    sapphire: {
      gradStart: "#BAE6FD",
      gradMid: "#2563EB",
      gradEnd: "#172554",
      rim: "#FDE047",
      gem: "#7DD3FC",
      text: "#EFF6FF",
      bgClass: "bg-gradient-to-r from-[#0F172A] via-[#1D4ED8] to-[#0284C7]",
      borderClass: "border-sky-300/90",
      glow: "shadow-[0_3px_16px_-2px_rgba(56,189,248,0.8)]",
    },
    ruby: {
      gradStart: "#FECDD3",
      gradMid: "#E11D48",
      gradEnd: "#4C0519",
      rim: "#FDE047",
      gem: "#FEF08A",
      text: "#FFF1F2",
      bgClass: "bg-gradient-to-r from-[#500724] via-[#BE123C] to-[#EA580C]",
      borderClass: "border-amber-300/90",
      glow: "shadow-[0_3px_18px_-2px_rgba(244,63,94,0.85)]",
    },
    amethyst: {
      gradStart: "#F5D0FE",
      gradMid: "#9333EA",
      gradEnd: "#3B0764",
      rim: "#FDE047",
      gem: "#F472B6",
      text: "#FAF5FF",
      bgClass: "bg-gradient-to-r from-[#2E1065] via-[#7E22CE] to-[#C026D3]",
      borderClass: "border-amber-200/95",
      glow: "shadow-[0_4px_20px_-2px_rgba(192,38,211,0.9)]",
    },
    diamond: {
      gradStart: "#FFFFFF",
      gradMid: "#38BDF8",
      gradEnd: "#0F172A",
      rim: "#FEF08A",
      gem: "#E879F9",
      text: "#FFFFFF",
      bgClass: "bg-gradient-to-r from-[#082F49] via-[#0284C7] to-[#B45309]",
      borderClass: "border-[#FEF08A]",
      glow: "shadow-[0_4px_22px_-1px_rgba(56,189,248,0.95)]",
    },
  };

  const p = palettes[meta.tierKey];
  const rawId = useId().replace(/:/g, "");
  const uid = `lvl-${meta.tierKey}-${displayLevel}-${rawId}`;
  const iconDim = size === "xs" ? 15 : size === "sm" ? 18 : size === "md" ? 24 : 36;
  const isHighTier =
    meta.tierKey === "ruby" || meta.tierKey === "amethyst" || meta.tierKey === "diamond";

  const render3DCrest = () => (
    <svg
      width={iconDim}
      height={iconDim}
      viewBox="0 0 38 38"
      fill="none"
      aria-hidden="true"
      className="shrink-0 overflow-visible drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
    >
      <defs>
        <linearGradient id={`${uid}-g`} x1="4" y1="2" x2="34" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.gradStart} />
          <stop offset="50%" stopColor={p.gradMid} />
          <stop offset="100%" stopColor={p.gradEnd} />
        </linearGradient>
        <linearGradient id={`${uid}-shine`} x1="0" y1="0" x2="38" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {meta.tierKey === "bronze" && (
        <>
          <path
            d="M19 4L32 10V21C32 27.8 25.4 32.2 19 35C12.6 32.2 6 27.8 6 21V10L19 4Z"
            fill={`url(#${uid}-g)`}
            stroke={p.rim}
            strokeWidth="1.8"
          />
          <polygon points="19,11 23,19 19,27 15,19" fill={p.gem} fillOpacity="0.85" />
        </>
      )}

      {meta.tierKey === "silver" && (
        <>
          <path d="M1 12L11 8L13 21L4 23L1 12Z" fill={`url(#${uid}-g)`} stroke={p.rim} strokeWidth="1.2" />
          <path d="M37 12L27 8L25 21L34 23L37 12Z" fill={`url(#${uid}-g)`} stroke={p.rim} strokeWidth="1.2" />
          <path
            d="M19 4L29 11V22L19 34L9 22V11L19 4Z"
            fill={`url(#${uid}-g)`}
            stroke={p.rim}
            strokeWidth="1.8"
          />
          <circle cx="19" cy="18" r="3.4" fill={p.gem} stroke="#FFF" strokeWidth="1" />
        </>
      )}

      {meta.tierKey === "emerald" && (
        <>
          <path d="M3 16L10 9L12 24L4 25Z" fill={p.rim} fillOpacity="0.88" />
          <path d="M35 16L28 9L26 24L34 25Z" fill={p.rim} fillOpacity="0.88" />
          <path
            d="M19 2L32 10L29 25L19 35L9 25L6 10L19 2Z"
            fill={`url(#${uid}-g)`}
            stroke={p.rim}
            strokeWidth="1.8"
          />
          <polygon points="19,9 25.5,18 19,28 12.5,18" fill={p.gem} stroke="#FFF" strokeWidth="0.9" />
        </>
      )}

      {meta.tierKey === "sapphire" && (
        <>
          <path d="M2 14L9 8L12 22L4 24Z" fill={p.rim} fillOpacity="0.9" />
          <path d="M36 14L29 8L26 22L34 24Z" fill={p.rim} fillOpacity="0.9" />
          <path
            d="M6 12L12 20L19 4L26 20L32 12L29 30H9L6 12Z"
            fill={`url(#${uid}-g)`}
            stroke={p.rim}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="19" cy="21" r="4.2" fill={p.gem} stroke="#FFF" strokeWidth="1.2" />
        </>
      )}

      {meta.tierKey === "ruby" && (
        <>
          <path d="M1 8L12 12L10 26L2 19L1 8Z" fill={p.rim} fillOpacity="0.92" />
          <path d="M37 8L26 12L28 26L36 19L37 8Z" fill={p.rim} fillOpacity="0.92" />
          <path
            d="M19 2L29 11L26 28L19 36L12 28L9 11L19 2Z"
            fill={`url(#${uid}-g)`}
            stroke={p.rim}
            strokeWidth="1.9"
          />
          <polygon points="19,9 24.5,18 19,27 13.5,18" fill={p.gem} stroke="#FFF" strokeWidth="1" />
        </>
      )}

      {meta.tierKey === "amethyst" && (
        <>
          <path d="M2 9L12 14L9 26L1 19Z" fill={p.rim} />
          <path d="M36 9L26 14L29 26L37 19Z" fill={p.rim} />
          <polygon
            points="19,2 23.8,11.5 34.5,13 26.8,20.5 28.6,31 19,26 9.4,31 11.2,20.5 3.5,13 14.2,11.5"
            fill={`url(#${uid}-g)`}
            stroke={p.rim}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="19" cy="18" r="4.5" fill={p.gem} stroke="#FFF" strokeWidth="1.2" />
        </>
      )}

      {meta.tierKey === "diamond" && (
        <>
          <path d="M1 10L10 14L9 26L1 20Z" fill="#FEF08A" />
          <path d="M37 10L28 14L29 26L37 20Z" fill="#FEF08A" />
          <path
            d="M4 13L11 4H27L34 13L19 36L4 13Z"
            fill={`url(#${uid}-g)`}
            stroke={p.rim}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M11 4L15 14L19 36L23 14L27 4" stroke="#FFF" strokeOpacity="0.8" strokeWidth="1.2" />
          <path d="M4 13H34" stroke="#FFF" strokeOpacity="0.8" strokeWidth="1.2" />
          <circle cx="19" cy="13" r="2.6" fill="#FFFFFF" />
        </>
      )}

      <path d="M10 10L19 4L28 10L19 15L10 10Z" fill={`url(#${uid}-shine)`} />
    </svg>
  );

  if (size === "lg") {
    return (
      <div
        className={`relative inline-flex items-center gap-2.5 overflow-hidden rounded-2xl border px-3.5 py-2 ${p.bgClass} ${p.borderClass} ${p.glow}`}
      >
        {isHighTier && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-2 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/85 to-transparent"
          />
        )}
        {render3DCrest()}
        <div className="min-w-0 leading-tight">
          <p className="font-mono-tabular text-sm font-black tracking-tight text-white">
            Wealth Lv.{displayLevel}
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
      className={`relative inline-flex shrink-0 items-center gap-1 overflow-hidden rounded-lg border font-extrabold whitespace-nowrap ${p.bgClass} ${p.borderClass} ${p.glow} ${
        size === "xs"
          ? "px-1.5 py-0.5 text-[10px]"
          : size === "sm"
            ? "px-2 py-0.5 text-[11px]"
            : "px-2.5 py-1 text-xs"
      }`}
      style={{ color: p.text }}
      title={`${meta.tierTitle} · Wealth Level ${displayLevel}`}
    >
      {isHighTier && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-1 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/85 to-transparent"
        />
      )}
      {render3DCrest()}
      <span className="font-mono-tabular tracking-tight">Lv.{displayLevel}</span>
      {showTitle && <span className="ml-0.5 text-[10px] opacity-90">{meta.badgeTitle}</span>}
    </span>
  );
}

interface PartyAvatarProps {
  dp: string;
  name: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | "seat-sm" | "seat-md" | "seat-lg";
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

  useEffect(() => {
    setImgError(false);
  }, [dp]);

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
                  : size === "xl"
                    ? "h-20 w-20 text-xl"
                    : "h-24 w-24 text-2xl";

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
            className="h-full w-full object-cover object-center"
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
                : size === "2xl" || size === "xl" || size === "lg" || size === "seat-lg"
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
                  : size === "xl"
                    ? "p-[7px]"
                    : "p-[8px]";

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
      ? "-inset-[16%] h-[132%] w-[132%]"
      : size === "seat-md"
        ? "-inset-[18%] h-[136%] w-[136%]"
        : size === "seat-lg"
          ? "-inset-[20%] h-[140%] w-[140%]"
          : "-inset-[21%] h-[142%] w-[142%]";

  const fid = frame.id;
  const isFastTier = fid === "sovereign-gold" || fid === "mythic-diamond" || fid === "amethyst-nebula";
  const isDiamondOrGold = fid === "sovereign-gold" || fid === "mythic-diamond";
  const fuid = `frm-${fid}-${size}-${reactUid}`;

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

      {/* High-Tier Extra Shimmering Prism Ring for Lv.50+ */}
      {isDiamondOrGold && (
        <span
          aria-hidden="true"
          className="tp-frame-prism pointer-events-none absolute -inset-[5px] rounded-full opacity-75 blur-[3px]"
          style={{ background: frame.ringGradient }}
        />
      )}

      {/* Primary rotating metallic/gem conic bezel */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_8px_rgba(255,255,255,0.48)] ${
          isFastTier ? "tp-frame-spin-fast" : "tp-frame-spin"
        }`}
        style={{ background: frame.ringGradient }}
      />

      {/* Secondary counter-rotating orbital jewels (distinct count/style per tier) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        fill="none"
        className="tp-frame-spin-rev pointer-events-none absolute -inset-[11%] h-[122%] w-[122%] overflow-visible"
      >
        <circle
          cx="60"
          cy="60"
          r="55.5"
          stroke={frame.secondaryHex}
          strokeOpacity="0.7"
          strokeWidth={isDiamondOrGold ? "1.6" : "1.2"}
          strokeDasharray={
            fid === "mythic-diamond"
              ? "12 4 3 4"
              : fid === "sovereign-gold" || fid === "amethyst-nebula"
                ? "16 6 4 6"
                : "10 8"
          }
        />
        {(fid === "mythic-diamond" || fid === "sovereign-gold"
          ? [0, 45, 90, 135, 180, 225, 270, 315]
          : fid === "ruby-phoenix" || fid === "amethyst-nebula"
            ? [0, 60, 120, 180, 240, 300]
            : [0, 90, 180, 270]
        ).map((deg) => (
          <g key={deg} transform={`rotate(${deg} 60 60)`}>
            <polygon
              points={
                isDiamondOrGold
                  ? "60,-1 63.8,6.5 60,12 56.2,6.5"
                  : "60,0.5 63.2,6.5 60,11 56.8,6.5"
              }
              fill={deg % 90 === 0 ? frame.secondaryHex : frame.accentHex}
              stroke="#FFFFFF"
              strokeOpacity="0.85"
              strokeWidth="0.8"
            />
          </g>
        ))}
      </svg>

      {/* Tier-Specific Sculpted Wings, Crown, Lotus Petals or Crystal Diadem */}
      <svg
        aria-hidden="true"
        viewBox="0 0 140 140"
        fill="none"
        className={`pointer-events-none absolute z-20 overflow-visible drop-shadow-[0_3px_6px_rgba(0,0,0,0.75)] ${wingInsetClass}`}
      >
        <defs>
          <linearGradient id={`${fuid}-metal`} x1="15" y1="15" x2="125" y2="125" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={frame.secondaryHex} />
            <stop offset="50%" stopColor={frame.primaryHex} />
            <stop offset="100%" stopColor={frame.accentHex} />
          </linearGradient>
        </defs>

        {size !== "xs" && (
          <>
            {/* Lower Metallic Garland Cradle */}
            <path
              d="M25 84 C32 108, 52 120, 70 120 C88 120, 108 108, 115 84"
              stroke={`url(#${fuid}-metal)`}
              strokeWidth={isDiamondOrGold ? "3.8" : "3"}
              strokeLinecap="round"
            />

            {/* Lv.1-4 Bronze: Crisp Laurel Leaf Flanks */}
            {fid === "bronze-ember" && (
              <>
                <path d="M21 76 C12 70, 10 58, 15 50 C18 57, 21 62, 24 67 Z" fill={`url(#${fuid}-metal)`} />
                <path d="M119 76 C128 70, 130 58, 125 50 C122 57, 119 62, 116 67 Z" fill={`url(#${fuid}-metal)`} />
              </>
            )}

            {/* Lv.5-9 Silver: Sleek Falcon Wing Blades */}
            {fid === "silver-wing" && (
              <>
                <path d="M20 73 C6 64, 2 50, 8 36 C13 46, 18 51, 24 55 C14 58, 13 65, 22 69 Z" fill={`url(#${fuid}-metal)`} stroke="#FFF" strokeWidth="1" />
                <path d="M120 73 C134 64, 138 50, 132 36 C127 46, 122 51, 116 55 C126 58, 127 65, 118 69 Z" fill={`url(#${fuid}-metal)`} stroke="#FFF" strokeWidth="1" />
              </>
            )}

            {/* Lv.10-19 Emerald: Dual Sculpted Jade Lotus Petals */}
            {fid === "emerald-lotus" && (
              <>
                <path d="M22 80 C6 72, 2 54, 10 40 C15 50, 19 56, 25 60 Z" fill={`url(#${fuid}-metal)`} stroke={frame.accentHex} strokeWidth="1.1" />
                <path d="M118 80 C134 72, 138 54, 130 40 C125 50, 121 56, 115 60 Z" fill={`url(#${fuid}-metal)`} stroke={frame.accentHex} strokeWidth="1.1" />
                <path d="M17 58 C10 48, 13 35, 22 30 C21 40, 23 48, 27 52 Z" fill={frame.accentHex} fillOpacity="0.88" />
                <path d="M123 58 C130 48, 127 35, 118 30 C119 40, 117 48, 113 52 Z" fill={frame.accentHex} fillOpacity="0.88" />
              </>
            )}

            {/* Lv.20-29 Sapphire: Swept Royal Sapphire Wings + Star Medallions */}
            {fid === "sapphire-crown" && (
              <>
                <path d="M20 74 C4 63, 1 46, 10 31 C15 43, 19 50, 26 54 C14 58, 13 66, 22 70 Z" fill={`url(#${fuid}-metal)`} stroke="#FFFFFF" strokeWidth="1.1" />
                <path d="M120 74 C136 63, 139 46, 130 31 C125 43, 121 50, 114 54 C126 58, 127 66, 118 70 Z" fill={`url(#${fuid}-metal)`} stroke="#FFFFFF" strokeWidth="1.1" />
                <circle cx="14" cy="54" r="3" fill={frame.accentHex} stroke="#FFF" strokeWidth="0.9" />
                <circle cx="126" cy="54" r="3" fill={frame.accentHex} stroke="#FFF" strokeWidth="0.9" />
              </>
            )}

            {/* Lv.30-39 Ruby: Fiery Phoenix Swept Wing Feathers */}
            {fid === "ruby-phoenix" && (
              <>
                <path d="M21 76 C4 66, -1 46, 9 28 C14 41, 19 49, 27 53 C14 57, 13 66, 23 71 Z" fill={`url(#${fuid}-metal)`} stroke="#FEF08A" strokeWidth="1.1" />
                <path d="M119 76 C136 66, 141 46, 131 28 C126 41, 121 49, 113 53 C126 57, 127 66, 117 71 Z" fill={`url(#${fuid}-metal)`} stroke="#FEF08A" strokeWidth="1.1" />
                <path d="M23 48 C12 34, 15 19, 26 14 C25 26, 28 35, 33 42 Z" fill={frame.accentHex} stroke="#FFF" strokeWidth="0.9" />
                <path d="M117 48 C128 34, 125 19, 114 14 C115 26, 112 35, 107 42 Z" fill={frame.accentHex} stroke="#FFF" strokeWidth="0.9" />
              </>
            )}

            {/* Lv.40-49 Amethyst: Baroque Imperial Plumes & Starlight Accents */}
            {fid === "amethyst-nebula" && (
              <>
                <path d="M20 77 C2 64, -2 42, 10 24 C15 39, 20 48, 28 53 C14 58, 13 67, 23 72 Z" fill={`url(#${fuid}-metal)`} stroke="#FFFFFF" strokeWidth="1.2" />
                <path d="M120 77 C138 64, 142 42, 130 24 C125 39, 120 48, 112 53 C126 58, 127 67, 117 72 Z" fill={`url(#${fuid}-metal)`} stroke="#FFFFFF" strokeWidth="1.2" />
                <polygon points="10,44 13,50 19,52 13,54 10,60 7,54 1,52 7,50" fill="#FDE047" />
                <polygon points="130,44 133,50 139,52 133,54 130,60 127,54 121,52 127,50" fill="#FDE047" />
              </>
            )}

            {/* Lv.50-74 Sovereign Gold: Grand 24K Sunburst Wings */}
            {fid === "sovereign-gold" && (
              <>
                <path d="M22 82 C2 69, -4 44, 11 21 C16 38, 21 47, 29 53 C14 58, 14 68, 24 74 Z" fill={`url(#${fuid}-metal)`} stroke="#FFFFFF" strokeWidth="1.3" />
                <path d="M118 82 C138 69, 144 44, 129 21 C124 38, 119 47, 111 53 C126 58, 126 68, 116 74 Z" fill={`url(#${fuid}-metal)`} stroke="#FFFFFF" strokeWidth="1.3" />
                <path d="M24 46 C12 30, 17 14, 29 10 C27 24, 30 34, 36 41 Z" fill="#FEF08A" stroke="#D97706" strokeWidth="1" />
                <path d="M116 46 C128 30, 123 14, 111 10 C113 24, 110 34, 104 41 Z" fill="#FEF08A" stroke="#D97706" strokeWidth="1" />
              </>
            )}

            {/* Lv.75+ Mythic Diamond: Triple-Feather Crystal Celestial Wings & Star Spikes */}
            {fid === "mythic-diamond" && (
              <>
                <path d="M22 84 C1 70, -5 42, 12 18 C17 37, 22 47, 30 53 C14 59, 14 69, 25 75 Z" fill={`url(#${fuid}-metal)`} stroke="#FFFFFF" strokeWidth="1.4" />
                <path d="M118 84 C139 70, 145 42, 128 18 C123 37, 118 47, 110 53 C126 59, 126 69, 115 75 Z" fill={`url(#${fuid}-metal)`} stroke="#FFFFFF" strokeWidth="1.4" />
                <path d="M25 46 C12 28, 18 11, 31 7 C28 22, 31 33, 37 40 Z" fill="#E0F2FE" stroke="#FDE047" strokeWidth="1.1" />
                <path d="M115 46 C128 28, 122 11, 109 7 C112 22, 109 33, 103 40 Z" fill="#E0F2FE" stroke="#FDE047" strokeWidth="1.1" />
                <polygon points="10,74 13,80 19,82 13,84 10,90 7,84 1,82 7,80" fill="#FFFFFF" />
                <polygon points="130,74 133,80 139,82 133,84 130,90 127,84 121,82 127,80" fill="#FFFFFF" />
              </>
            )}

            {/* Bottom Clasp Gemstone Ribbon at 6 o'clock */}
            <polygon
              points="70,112 78,120 70,128 62,120"
              fill={frame.primaryHex}
              stroke="#FFFFFF"
              strokeWidth="1.2"
            />
            <circle cx="70" cy="120" r="2.2" fill={frame.secondaryHex} />
          </>
        )}

        {/* Top Crown / Diadem Crest at 12 o'clock */}
        {size !== "xs" && (
          <g className="tp-frame-crown">
            {isDiamondOrGold ? (
              <>
                <path
                  d="M44 25 L50 7 L60 16 L70 1 L80 16 L90 7 L96 25 Z"
                  fill={`url(#${fuid}-metal)`}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <polygon points="70,9 74,16 70,22 66,16" fill="#FFFFFF" stroke={frame.accentHex} strokeWidth="0.9" />
                <circle cx="53" cy="17" r="2.1" fill={frame.accentHex} />
                <circle cx="87" cy="17" r="2.1" fill={frame.accentHex} />
              </>
            ) : fid === "emerald-lotus" || fid === "sapphire-crown" || fid === "ruby-phoenix" || fid === "amethyst-nebula" ? (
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
  size?: "sm" | "md" | "lg" | "stage";
  className?: string;
}

/**
 * Photorealistic Luxury Vehicle Studio Showcase for Entry & Level Rules.
 * Renders real automotive/aviation/superyacht photography framed with glowing accent rim & speed sheen.
 */
export function PartyEntryVehicleArtwork({
  level,
  entryBadgeId,
  size = "md",
  className = "",
}: PartyEntryVehicleArtworkProps) {
  const badge = getPartyEntryBadge(level, entryBadgeId);
  const imgSrc = REALISTIC_VEHICLE_IMAGES[badge.vehicleType] || entrySuperbikeImg;
  const sizeClass =
    size === "sm"
      ? "h-12 w-20 rounded-xl"
      : size === "lg"
        ? "h-20 w-36 rounded-2xl"
        : size === "stage"
          ? "h-24 w-44 sm:h-32 sm:w-60 rounded-2xl"
          : "h-14 w-24 rounded-xl";

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border bg-[#09060D] shadow-[0_8px_24px_rgba(0,0,0,0.65)] ${sizeClass} ${className}`}
      style={{
        borderColor: `${badge.domeAccentHex}88`,
        boxShadow: `0 0 22px -4px ${badge.domeAccentHex}66`,
      }}
    >
      <img
        src={imgSrc}
        alt={badge.vehicleName}
        referrerPolicy="no-referrer"
        decoding="async"
        className={`h-full w-full object-cover object-center ${
          size === "stage" ? "tp-entry-vehicle-drive" : ""
        }`}
      />
      {/* Edge vignette so dark studio seamlessly melts into the room backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,transparent_48%,rgba(9,6,13,0.85)_100%)]"
      />
      {/* Animated headlight / studio spotlight sweep */}
      {size === "stage" && (
        <div
          aria-hidden="true"
          className="tp-entry-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent"
        />
      )}
    </div>
  );
}
