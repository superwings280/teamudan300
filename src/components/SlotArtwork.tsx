import { useEffect, useState } from "react";
import { motion } from "motion/react";
import type { SlotSymbolId } from "../types/slot";
export const BIOLUMINESCENT_REEF_BG_URL = "/images/bg_casino_aquarium_palace.webp";

export const SYMBOL_3D_IMAGE_MAP: Record<SlotSymbolId, string> = {
  crown: "/images/sym_koi_wild.webp",
  diamond: "/images/sym_whale.webp",
  mic: "/images/sym_pearl_clam.webp",
  trophy: "/images/sym_seahorse.webp",
  ruby: "/images/sym_marlin.webp",
  star: "/images/sym_starfish.webp",
  ring: "/images/sym_turtle.webp",
  clover: "/images/sym_angelfish.webp",
};

export const SLOT_PRELOAD_IMAGE_URLS: string[] = [
  BIOLUMINESCENT_REEF_BG_URL,
  "/images/sym_koi_wild.webp",
  "/images/sym_whale.webp",
  "/images/sym_pearl_clam.webp",
  "/images/sym_seahorse.webp",
  "/images/sym_marlin.webp",
  "/images/sym_starfish.webp",
  "/images/sym_turtle.webp",
  "/images/sym_angelfish.webp",
];

const SYMBOL_ALT_TEXT: Record<SlotSymbolId, string> = {
  crown: "Sona Koi Wild",
  diamond: "Neela Royal Whale",
  mic: "Moti Seep Pearl",
  trophy: "Shahi Seahorse",
  ruby: "Bijli Marlin",
  star: "Laal Starfish",
  ring: "Hara Kachhua",
  clover: "Sunehri Angelfish",
};

export const SLOT_PRESET_AVATARS = [
  {
    id: "avatar:champagne-crown",
    label: "Golden Koi",
    bgFrom: "#0E2A47",
    bgTo: "#1E4E79",
    ring: "#F5C451",
    accent: "#FFE8A3",
    glyph: "crown" as const,
  },
  {
    id: "avatar:garnet-studio",
    label: "Pearl Clam",
    bgFrom: "#361248",
    bgTo: "#6D286B",
    ring: "#F472B6",
    accent: "#FCE7F3",
    glyph: "mic" as const,
  },
  {
    id: "avatar:emerald-crest",
    label: "Sea Turtle",
    bgFrom: "#072E33",
    bgTo: "#0F6D6E",
    ring: "#2DD4BF",
    accent: "#CCFBF1",
    glyph: "ring" as const,
  },
  {
    id: "avatar:sapphire-mic",
    label: "Royal Whale",
    bgFrom: "#081C3E",
    bgTo: "#154D8F",
    ring: "#38BDF8",
    accent: "#E0F2FE",
    glyph: "diamond" as const,
  },
  {
    id: "avatar:amber-star",
    label: "Coral Seahorse",
    bgFrom: "#3D1814",
    bgTo: "#9A3412",
    ring: "#FBBF24",
    accent: "#FEF3C7",
    glyph: "trophy" as const,
  },
  {
    id: "avatar:velvet-diamond",
    label: "Sapphire Marlin",
    bgFrom: "#101B4D",
    bgTo: "#1D4ED8",
    ring: "#60A5FA",
    accent: "#DBEAFE",
    glyph: "ruby" as const,
  },
] as const;

export function SlotSymbolGraphic({
  symbol,
  isWinning = false,
  size = "md",
  disableMotion = false,
}: {
  symbol: SlotSymbolId;
  isWinning?: boolean;
  size?: "sm" | "md" | "lg" | "xl" | "fill";
  disableMotion?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const dim =
    size === "fill"
      ? "h-full w-full"
      : size === "sm"
        ? "h-8 w-8"
        : size === "lg"
          ? "h-[86%] w-[86%] max-h-20 max-w-20"
          : size === "xl"
            ? "h-[90%] w-[90%] max-h-24 max-w-24"
            : "h-12 w-12 sm:h-14 sm:w-14";

  const imageSrc = SYMBOL_3D_IMAGE_MAP[symbol];
  const useRendered3DImage = Boolean(imageSrc) && !imgFailed;

  const innerContent = useRendered3DImage ? (
    <div className="relative h-full w-full overflow-hidden rounded-[10px]">
      <img
        src={imageSrc}
        alt={SYMBOL_ALT_TEXT[symbol]}
        referrerPolicy="no-referrer"
        decoding="async"
        loading="eager"
        draggable={false}
        onError={() => setImgFailed(true)}
        className={`h-full w-full object-cover object-center transition-transform duration-200 select-none ${
          isWinning ? "scale-[1.06]" : ""
        }`}
      />
      {/* Crisp luxury casino crystal glass edge glaze */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-[10px] ${
          isWinning
            ? "ring-2 ring-inset ring-[#FEF08A]/90"
            : "ring-1 ring-inset ring-amber-200/20"
        }`}
        style={{
          background: isWinning
            ? "linear-gradient(155deg, rgba(254,240,138,0.28) 0%, transparent 40%, rgba(245,158,11,0.22) 100%)"
            : "linear-gradient(155deg, rgba(255,255,255,0.16) 0%, transparent 38%, rgba(6,15,36,0.22) 100%)",
        }}
      />
      {/* Live Casino Golden Shimmer Sweep & Sparkle Bursts when this Fish Matches! */}
      {isWinning && !disableMotion && (
        <>
          <motion.span
            aria-hidden="true"
            initial={{ x: "-135%" }}
            animate={{ x: "185%" }}
            transition={{ duration: 1.05, repeat: Infinity, repeatDelay: 0.45, ease: "easeInOut" }}
            className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-20 bg-gradient-to-r from-transparent via-[#FEF08A]/65 to-transparent"
          />
          <motion.span
            aria-hidden="true"
            animate={{ scale: [0.4, 1.35, 0.4], opacity: [0.25, 1, 0.25], rotate: [0, 90, 180] }}
            transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
            className="pointer-events-none absolute top-1 left-1 h-2.5 w-2.5 rounded-full bg-[#FEF08A] shadow-[0_0_10px_#FACC15]"
          />
          <motion.span
            aria-hidden="true"
            animate={{ scale: [0.5, 1.4, 0.5], opacity: [0.3, 1, 0.3], rotate: [0, -90, -180] }}
            transition={{ duration: 0.85, delay: 0.3, repeat: Infinity, ease: "easeInOut" }}
            className="pointer-events-none absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#67E8F9] shadow-[0_0_10px_#22D3EE]"
          />
          <motion.span
            aria-hidden="true"
            animate={{ scale: [0.4, 1.3, 0.4], opacity: [0.2, 0.95, 0.2] }}
            transition={{ duration: 1.0, delay: 0.55, repeat: Infinity, ease: "easeInOut" }}
            className="pointer-events-none absolute bottom-1.5 left-1.5 h-2 w-2 rounded-full bg-white shadow-[0_0_8px_#FFFFFF]"
          />
        </>
      )}
    </div>
  ) : (
    <BioluminescentVectorSymbol symbol={symbol} />
  );

  if (disableMotion) {
    return (
      <div className={`relative flex items-center justify-center ${dim}`}>
        {innerContent}
      </div>
    );
  }

  return (
    <motion.div
      animate={
        isWinning
          ? {
              scale: [1, 1.13, 1.04, 1.11, 1],
              rotate: [0, -3.5, 3.5, -2, 0],
              y: [0, -3.5, 0.5, -2.5, 0],
              filter: [
                "brightness(1.06) saturate(1.12)",
                "brightness(1.32) saturate(1.28)",
                "brightness(1.12) saturate(1.15)",
                "brightness(1.28) saturate(1.25)",
                "brightness(1.06) saturate(1.12)",
              ],
            }
          : symbol === "crown"
            ? {
                scale: [1, 1.025, 1],
                filter: ["brightness(1)", "brightness(1.08)", "brightness(1)"],
              }
            : { scale: 1, rotate: 0, y: 0, filter: "brightness(1)" }
      }
      transition={
        isWinning
          ? { duration: 0.95, repeat: Infinity, ease: "easeInOut" }
          : symbol === "crown"
            ? { duration: 2.6, repeat: Infinity, ease: "easeInOut" }
            : { duration: 0.18 }
      }
      className={`relative flex items-center justify-center ${dim}`}
    >
      {innerContent}
    </motion.div>
  );
}

/**
 * Richly lit 3D-shaded bioluminescent SVG illustrations for the 3 coral-reef jewel symbols
 * (Starfish, Sea Turtle, Golden Angelfish) plus resilient high-craft fallbacks for all 5 3D image symbols.
 */
function BioluminescentVectorSymbol({ symbol }: { symbol: SlotSymbolId }) {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-[10px] bg-gradient-to-b from-[#071936] via-[#051026] to-[#020816] p-1 ring-1 ring-inset ring-cyan-300/15">
      {/* Subtle abyssal bioluminescent aura behind creature */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-65"
        style={{
          background:
            symbol === "star"
              ? "radial-gradient(circle at 50% 48%, rgba(251,113,133,0.45), rgba(34,211,238,0.14) 55%, transparent 78%)"
              : symbol === "ring"
                ? "radial-gradient(circle at 50% 48%, rgba(45,212,191,0.48), rgba(56,189,248,0.16) 55%, transparent 78%)"
                : symbol === "clover"
                  ? "radial-gradient(circle at 50% 48%, rgba(251,191,36,0.46), rgba(34,211,238,0.16) 55%, transparent 78%)"
                  : "radial-gradient(circle at 50% 48%, rgba(56,189,248,0.42), transparent 76%)",
        }}
      />

      {/* 6. 3D BIOLUMINESCENT RUBY REEF STARFISH */}
      {symbol === "star" && (
        <svg viewBox="0 0 96 96" className="relative z-10 h-full w-full drop-shadow-[0_6px_14px_rgba(244,63,94,0.65)]" aria-hidden="true">
          <defs>
            <radialGradient id="bioStar3d" cx="38%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#FFE4E6" />
              <stop offset="28%" stopColor="#FB7185" />
              <stop offset="68%" stopColor="#BE123C" />
              <stop offset="100%" stopColor="#4C0519" />
            </radialGradient>
            <radialGradient id="bioStarPearl" cx="32%" cy="28%" r="70%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="50%" stopColor="#67E8F9" />
              <stop offset="100%" stopColor="#0891B2" />
            </radialGradient>
          </defs>
          {/* Outer bioluminescent halo */}
          <path
            d="M48 8C52 8 56 26 60 32C67 34 86 32 88 37C90 42 73 53 70 60C71 67 79 84 74 88C69 92 55 77 48 76C41 77 27 92 22 88C17 84 25 67 26 60C23 53 6 42 8 37C10 32 29 34 36 32C40 26 44 8 48 8Z"
            fill="url(#bioStar3d)"
            stroke="#FDA4AF"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Sculpted 3D ridge highlights */}
          <path
            d="M48 15L53 38L77 40L58 55L66 79L48 66L30 79L38 55L19 40L43 38Z"
            fill="none"
            stroke="#FFF1F2"
            strokeWidth="1.5"
            opacity="0.55"
          />
          {/* Bioluminescent cyan-pearl center cabochon & arm gems */}
          <circle cx="48" cy="51" r="8.5" fill="url(#bioStarPearl)" stroke="#FDE047" strokeWidth="2.2" />
          <ellipse cx="45" cy="48" rx="3" ry="1.8" fill="#FFFFFF" opacity="0.92" transform="rotate(-25 45 48)" />
          <circle cx="48" cy="25" r="3.2" fill="#67E8F9" stroke="#FFF1F2" strokeWidth="1" />
          <circle cx="71" cy="41" r="3.2" fill="#67E8F9" stroke="#FFF1F2" strokeWidth="1" />
          <circle cx="64" cy="70" r="3.2" fill="#67E8F9" stroke="#FFF1F2" strokeWidth="1" />
          <circle cx="32" cy="70" r="3.2" fill="#67E8F9" stroke="#FFF1F2" strokeWidth="1" />
          <circle cx="25" cy="41" r="3.2" fill="#67E8F9" stroke="#FFF1F2" strokeWidth="1" />
          <circle cx="48" cy="35" r="2" fill="#FDE047" />
          <circle cx="61" cy="45" r="2" fill="#FDE047" />
          <circle cx="57" cy="62" r="2" fill="#FDE047" />
          <circle cx="39" cy="62" r="2" fill="#FDE047" />
          <circle cx="35" cy="45" r="2" fill="#FDE047" />
        </svg>
      )}

      {/* 7. 3D BIOLUMINESCENT EMERALD SEA TURTLE */}
      {symbol === "ring" && (
        <svg viewBox="0 0 96 96" className="relative z-10 h-full w-full drop-shadow-[0_6px_14px_rgba(45,212,191,0.6)]" aria-hidden="true">
          <defs>
            <radialGradient id="bioTurtleShell" cx="36%" cy="32%" r="72%">
              <stop offset="0%" stopColor="#A7F3D0" />
              <stop offset="32%" stopColor="#14B8A6" />
              <stop offset="72%" stopColor="#0F766E" />
              <stop offset="100%" stopColor="#042F2E" />
            </radialGradient>
            <linearGradient id="bioTurtleFin" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#67E8F9" />
              <stop offset="55%" stopColor="#0D9488" />
              <stop offset="100%" stopColor="#064E3B" />
            </linearGradient>
          </defs>
          {/* Glowing sculpted swimming flippers */}
          <path d="M30 39C14 28 7 35 12 45C17 52 25 51 32 48Z" fill="url(#bioTurtleFin)" stroke="#99F6E4" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M66 39C82 28 89 35 84 45C79 52 71 51 64 48Z" fill="url(#bioTurtleFin)" stroke="#99F6E4" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M34 67C24 77 24 86 32 84C38 82 41 75 42 69Z" fill="url(#bioTurtleFin)" stroke="#99F6E4" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M62 67C72 77 72 86 64 84C58 82 55 75 54 69Z" fill="url(#bioTurtleFin)" stroke="#99F6E4" strokeWidth="1.6" strokeLinejoin="round" />
          {/* Head with luminous eyes */}
          <ellipse cx="48" cy="21" rx="10" ry="12" fill="url(#bioTurtleFin)" stroke="#99F6E4" strokeWidth="1.8" />
          <circle cx="43.8" cy="18" r="2.5" fill="#042F2E" stroke="#67E8F9" strokeWidth="1.2" />
          <circle cx="52.2" cy="18" r="2.5" fill="#042F2E" stroke="#67E8F9" strokeWidth="1.2" />
          <circle cx="43.3" cy="17.2" r="0.9" fill="#FFFFFF" />
          <circle cx="51.7" cy="17.2" r="0.9" fill="#FFFFFF" />
          {/* Domed 3D emerald-gold carapace */}
          <ellipse cx="48" cy="53" rx="22" ry="25" fill="url(#bioTurtleShell)" stroke="#FDE047" strokeWidth="2.2" />
          {/* Glowing gold-cyan geometric shell inlay */}
          <polygon points="48,37 60,44 60,60 48,67 36,60 36,44" fill="rgba(103,232,249,0.22)" stroke="#FDE047" strokeWidth="2" />
          <polygon points="48,43 54,47 54,57 48,61 42,57 42,47" fill="rgba(253,224,71,0.35)" stroke="#A5F3FC" strokeWidth="1.3" />
          <path d="M48 28V37M48 67V78M36 44L27 40M60 44L69 40M36 60L27 64M60 60L69 64" stroke="#FDE047" strokeWidth="1.8" opacity="0.9" />
          {/* Specular dome sheen */}
          <ellipse cx="42" cy="43" rx="7" ry="4" fill="#FFFFFF" opacity="0.28" transform="rotate(-28 42 43)" />
        </svg>
      )}

      {/* 8. 3D BIOLUMINESCENT GOLDEN ANGELFISH */}
      {symbol === "clover" && (
        <svg viewBox="0 0 96 96" className="relative z-10 h-full w-full drop-shadow-[0_6px_14px_rgba(251,191,36,0.62)]" aria-hidden="true">
          <defs>
            <linearGradient id="bioAngelBody" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="35%" stopColor="#FACC15" />
              <stop offset="75%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#78350F" />
            </linearGradient>
            <linearGradient id="bioAngelFin" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#A5F3FC" />
              <stop offset="55%" stopColor="#22D3EE" />
              <stop offset="100%" stopColor="#0369A1" />
            </linearGradient>
          </defs>
          {/* Flowing bioluminescent aqua tail fin */}
          <path d="M64 48L87 31L79 48L87 65L64 48Z" fill="url(#bioAngelFin)" stroke="#E0F2FE" strokeWidth="1.7" strokeLinejoin="round" />
          {/* Sweeping 3D sculpted dorsal & ventral fins + body */}
          <path
            d="M11 48C22 36 39 19 54 9C57 20 59 31 70 43L73 48L70 53C59 65 57 76 54 87C39 77 22 60 11 48Z"
            fill="url(#bioAngelBody)"
            stroke="#FEF08A"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Luminous cyan fin streamers */}
          <path d="M54 9C59 17 65 25 71 31" fill="none" stroke="#67E8F9" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />
          <path d="M54 87C59 79 65 71 71 65" fill="none" stroke="#67E8F9" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />
          {/* Deep sapphire-cyan velvet stripes */}
          <path d="M39 24C42 39 42 57 39 72" fill="none" stroke="#0C4A6E" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M39 24C42 39 42 57 39 72" fill="none" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
          <path d="M53 21C56 38 56 58 53 75" fill="none" stroke="#0F766E" strokeWidth="5.2" strokeLinecap="round" />
          <path d="M53 21C56 38 56 58 53 75" fill="none" stroke="#5EEAD4" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
          {/* Specular sheen & jewel eye */}
          <ellipse cx="32" cy="40" rx="8" ry="3.5" fill="#FFFFFF" opacity="0.32" transform="rotate(-18 32 40)" />
          <circle cx="27" cy="46" r="4.2" fill="#0F172A" stroke="#FEF08A" strokeWidth="1.6" />
          <circle cx="25.8" cy="44.8" r="1.4" fill="#FFFFFF" />
        </svg>
      )}

      {/* Resilient fallback if any of the 5 3D image assets fail to load */}
      {(symbol === "crown" ||
        symbol === "diamond" ||
        symbol === "mic" ||
        symbol === "trophy" ||
        symbol === "ruby") && (
        <div className="relative z-10 flex flex-col items-center justify-center text-center">
          <span className="font-display text-xs font-black tracking-wide text-[#FFE57F] uppercase">
            {symbol === "crown"
              ? "KOI WILD"
              : symbol === "diamond"
                ? "WHALE"
                : symbol === "mic"
                  ? "PEARL"
                  : symbol === "trophy"
                    ? "SEAHORSE"
                    : "MARLIN"}
          </span>
        </div>
      )}
    </div>
  );
}

export function LeaderboardCrownGraphic({ rank }: { rank: 1 | 2 | 3 }) {
  const palette =
    rank === 1
      ? { top: "#FFF3B0", mid: "#F5C451", bot: "#9A6716", stroke: "#754A0F", gem: "#22D3EE" }
      : rank === 2
        ? { top: "#F8FAFC", mid: "#CBD5E1", bot: "#64748B", stroke: "#334155", gem: "#38BDF8" }
        : { top: "#FBE5C8", mid: "#D97706", bot: "#8C5427", stroke: "#6B3D1A", gem: "#2DD4BF" };

  return (
    <motion.div
      animate={{ y: [0, -2, 0] }}
      transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center"
      title={`Rank #${rank} Crown`}
    >
      <svg viewBox="0 0 48 48" className="h-8 w-8 drop-shadow-[0_3px_8px_rgba(245,196,81,0.45)]" aria-hidden="true">
        <defs>
          <linearGradient id={`crownRank-${rank}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={palette.top} />
            <stop offset="55%" stopColor={palette.mid} />
            <stop offset="100%" stopColor={palette.bot} />
          </linearGradient>
        </defs>
        <path
          d="M6 34L9 15L18 24L24 10L30 24L39 15L42 34H6Z"
          fill={`url(#crownRank-${rank})`}
          stroke={palette.stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <rect
          x="7"
          y="34"
          width="34"
          height="5.5"
          rx="2.75"
          fill={`url(#crownRank-${rank})`}
          stroke={palette.stroke}
          strokeWidth="1.5"
        />
        <circle cx="24" cy="9" r="2.6" fill={palette.top} stroke={palette.stroke} strokeWidth="1.2" />
        <circle cx="9" cy="14" r="2.1" fill={palette.top} stroke={palette.stroke} strokeWidth="1.2" />
        <circle cx="39" cy="14" r="2.1" fill={palette.top} stroke={palette.stroke} strokeWidth="1.2" />
        <circle cx="24" cy="27" r="3" fill={palette.gem} stroke="#FFFFFF" strokeWidth="1" />
      </svg>
    </motion.div>
  );
}

export function PlayerDpAvatar({
  dp,
  name,
  size = "md",
}: {
  dp: string;
  name: string;
  size?: "sm" | "md" | "lg";
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [dp]);
  const dim =
    size === "sm"
      ? "h-8 w-8 text-xs"
      : size === "lg"
        ? "h-14 w-14 text-base"
        : "h-9 w-9 text-xs";

  const isCustomDataImg = dp.startsWith("data:image/") && !imgError;

  if (isCustomDataImg) {
    return (
      <img
        src={dp}
        alt={`${name} avatar`}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${dim} shrink-0 rounded-full border-2 border-[#F5C451]/80 object-cover shadow-xs`}
      />
    );
  }

  const preset =
    SLOT_PRESET_AVATARS.find((item) => item.id === dp) || SLOT_PRESET_AVATARS[0];
  const initials = (name || "U")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  return (
    <div
      className={`${dim} relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 font-bold shadow-xs`}
      style={{
        background: `linear-gradient(135deg, ${preset.bgFrom}, ${preset.bgTo})`,
        borderColor: preset.ring,
        color: preset.accent,
      }}
      aria-label={`${name} avatar`}
    >
      <span className="font-display tracking-tight">{initials || "TU"}</span>
    </div>
  );
}
