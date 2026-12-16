import type {
  PartyProfileFrameId,
  PartyReactionId,
} from "../types/party";

export type { PartyProfileFrameId, PartyReactionId };

export const OFFICIAL_PLATFORM_ADMIN_ID = "TP-501001";

export function normalizePartyIdInput(rawId: unknown): string {
  const clean = String(rawId || "").trim().toUpperCase();
  if (!clean) return "";
  if (/^\d{4,}$/.test(clean)) return `TP-${clean}`;
  if (/^TP\d{4,}$/.test(clean)) return `TP-${clean.slice(2)}`;
  return clean;
}

export function isOfficialPlatformId(partyId: unknown): boolean {
  const norm = normalizePartyIdInput(partyId);
  return norm === OFFICIAL_PLATFORM_ADMIN_ID;
}

export function resolvePlatformAdminIds(extraIds?: unknown): string[] {
  const set = new Set<string>([OFFICIAL_PLATFORM_ADMIN_ID]);
  if (Array.isArray(extraIds)) {
    for (const raw of extraIds) {
      const norm = normalizePartyIdInput(raw);
      if (norm) set.add(norm);
    }
  }
  return Array.from(set);
}

export interface PartyLevelMeta {
  level: number;
  xp: number;
  currentLevelFloorXp: number;
  nextLevelXp: number;
  progressPercent: number;
  tierKey: "bronze" | "silver" | "emerald" | "sapphire" | "ruby" | "amethyst" | "diamond";
  tierTitle: string;
  badgeTitle: string;
  accentHex: string;
  secondaryHex: string;
}

export interface CountryOption {
  code: string;
  name: string;
  flag: string;
}

export const PARTY_COUNTRIES: CountryOption[] = [
  { code: "IN", name: "India", flag: "🇮🇳" },
  { code: "AE", name: "United Arab Emirates", flag: "🇦🇪" },
  { code: "PK", name: "Pakistan", flag: "🇵🇰" },
  { code: "BD", name: "Bangladesh", flag: "🇧🇩" },
  { code: "NP", name: "Nepal", flag: "🇳🇵" },
  { code: "SA", name: "Saudi Arabia", flag: "🇸🇦" },
  { code: "QA", name: "Qatar", flag: "🇶🇦" },
  { code: "KW", name: "Kuwait", flag: "🇰🇼" },
  { code: "OM", name: "Oman", flag: "🇴🇲" },
  { code: "PH", name: "Philippines", flag: "🇵🇭" },
  { code: "ID", name: "Indonesia", flag: "🇮🇩" },
  { code: "MY", name: "Malaysia", flag: "🇲🇾" },
  { code: "SG", name: "Singapore", flag: "🇸🇬" },
  { code: "GB", name: "United Kingdom", flag: "🇬🇧" },
  { code: "US", name: "United States", flag: "🇺🇸" },
  { code: "CA", name: "Canada", flag: "🇨🇦" },
  { code: "AU", name: "Australia", flag: "🇦🇺" },
  { code: "LK", name: "Sri Lanka", flag: "🇱🇰" },
];

export function getCountryMeta(countryNameOrCode: string): CountryOption {
  const clean = String(countryNameOrCode || "").trim().toLowerCase();
  const matched = PARTY_COUNTRIES.find(
    (c) => c.name.toLowerCase() === clean || c.code.toLowerCase() === clean
  );
  return matched || { code: "IN", name: countryNameOrCode || "India", flag: "🌍" };
}

/**
 * Challenging Prestige XP Curve to reach `level` (1-indexed):
 * Lv 1: 0, Lv 2: 449, Lv 5: 4,016, Lv 10: 22,401, Lv 20: 1,43,481, Lv 50: 19,38,881, Lv 75: 63,26,556
 */
export function getXpThresholdForLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  if (lv <= 1) return 0;
  const n = lv - 1;
  return Math.round(320 * n + 115 * n * n + 14 * n * n * n);
}

export function calculatePartyLevel(rawXp: number): PartyLevelMeta {
  const xp = Math.max(0, Math.round(Number(rawXp || 0)));
  let level = 1;
  while (level < 120 && xp >= getXpThresholdForLevel(level + 1)) {
    level++;
  }
  const currentLevelFloorXp = getXpThresholdForLevel(level);
  const nextLevelXp = getXpThresholdForLevel(level + 1);
  const span = Math.max(1, nextLevelXp - currentLevelFloorXp);
  const progressPercent = Math.min(100, Math.max(0, Math.round(((xp - currentLevelFloorXp) / span) * 100)));

  if (level >= 75) {
    return {
      level,
      xp,
      currentLevelFloorXp,
      nextLevelXp,
      progressPercent,
      tierKey: "diamond",
      tierTitle: "Mythic Diamond Maharaja",
      badgeTitle: "Diamond Crown",
      accentHex: "#38BDF8",
      secondaryHex: "#FDE047",
    };
  }
  if (level >= 50) {
    return {
      level,
      xp,
      currentLevelFloorXp,
      nextLevelXp,
      progressPercent,
      tierKey: "amethyst",
      tierTitle: "Amethyst Star Emperor",
      badgeTitle: "Emperor Crest",
      accentHex: "#C084FC",
      secondaryHex: "#F59E0B",
    };
  }
  if (level >= 35) {
    return {
      level,
      xp,
      currentLevelFloorXp,
      nextLevelXp,
      progressPercent,
      tierKey: "ruby",
      tierTitle: "Imperial Ruby Phoenix",
      badgeTitle: "Ruby Phoenix",
      accentHex: "#FB7185",
      secondaryHex: "#FBBF24",
    };
  }
  if (level >= 20) {
    return {
      level,
      xp,
      currentLevelFloorXp,
      nextLevelXp,
      progressPercent,
      tierKey: "sapphire",
      tierTitle: "Sapphire Sovereign",
      badgeTitle: "Sapphire Crown",
      accentHex: "#60A5FA",
      secondaryHex: "#FCD34D",
    };
  }
  if (level >= 10) {
    return {
      level,
      xp,
      currentLevelFloorXp,
      nextLevelXp,
      progressPercent,
      tierKey: "emerald",
      tierTitle: "Emerald Royal Guard",
      badgeTitle: "Emerald Shield",
      accentHex: "#34D399",
      secondaryHex: "#FDE68A",
    };
  }
  if (level >= 5) {
    return {
      level,
      xp,
      currentLevelFloorXp,
      nextLevelXp,
      progressPercent,
      tierKey: "silver",
      tierTitle: "Silver Falcon Wing",
      badgeTitle: "Silver Wing",
      accentHex: "#CBD5E1",
      secondaryHex: "#94A3B8",
    };
  }
  return {
    level,
    xp,
    currentLevelFloorXp,
    nextLevelXp,
    progressPercent,
    tierKey: "bronze",
    tierTitle: "Bronze Spark Crest",
    badgeTitle: "Bronze Crest",
    accentHex: "#D97706",
    secondaryHex: "#FCD34D",
  };
}

/**
 * Calculates exact age in full years from YYYY-MM-DD DOB.
 */
export function calculateAgeFromDob(dob: string, now = new Date()): number | null {
  const clean = String(dob || "").trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1920 || year > now.getFullYear() || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  let age = now.getFullYear() - year;
  const mDiff = now.getMonth() + 1 - month;
  if (mDiff < 0 || (mDiff === 0 && now.getDate() < day)) {
    age--;
  }
  if (age < 13 || age > 110) return null;
  return age;
}

export function isTimeRestrictionActive(untilIso: string | undefined, nowMs = Date.now()): boolean {
  const raw = String(untilIso || "").trim();
  if (!raw) return false;
  if (raw.toUpperCase() === "PERMANENT") return true;
  const ts = Date.parse(raw);
  return !Number.isNaN(ts) && ts > nowMs;
}

export function formatRemainingRestriction(untilIso: string | undefined, nowMs = Date.now()): string {
  const raw = String(untilIso || "").trim();
  if (!raw) return "";
  if (raw.toUpperCase() === "PERMANENT") return "Permanent";
  const ts = Date.parse(raw);
  if (Number.isNaN(ts) || ts <= nowMs) return "";
  const diffMs = ts - nowMs;
  const totalMins = Math.max(1, Math.ceil(diffMs / 60000));
  const days = Math.floor(totalMins / (60 * 24));
  const hrs = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  if (days > 0) return `${days}d ${hrs}h left`;
  if (hrs > 0) return `${hrs}h ${mins}m left`;
  return `${mins}m left`;
}

export function getPartyDailyDateKey(nowMs = Date.now()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(nowMs));
  } catch {
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    return new Date(nowMs + istOffsetMs).toISOString().slice(0, 10);
  }
}

export function getDailyShareUsage(
  user?: { dailyShareDateKey?: string; dailyShareCount?: number } | null,
  nowMs = Date.now()
): {
  dateKey: string;
  usedToday: number;
  remainingToday: number;
  maxPerDay: number;
} {
  const maxPerDay = PARTY_XP_REWARDS.SHARE_MAX_PER_DAY;
  const dateKey = getPartyDailyDateKey(nowMs);
  const usedToday =
    user && user.dailyShareDateKey === dateKey
      ? Math.max(0, Math.min(maxPerDay, Math.floor(Number(user.dailyShareCount || 0))))
      : 0;
  return {
    dateKey,
    usedToday,
    remainingToday: Math.max(0, maxPerDay - usedToday),
    maxPerDay,
  };
}

export const PARTY_XP_REWARDS = {
  WATCH_PER_MINUTE: 6, // Strict audience watch XP
  LIVE_PER_MINUTE: 10, // Strict Host / Crown Seat live time XP
  SHARE_ROOM: 40, // Strict share reward
  SHARE_REFERRAL_JOIN: 60, // Strict referral bonus
  SHARE_MAX_PER_DAY: 4, // Max 4 shares per 24h cycle (resets daily 12:00 AM midnight IST)
  SHARE_COOLDOWN_MS: 5 * 60 * 1000, // 5-minute cooldown between rewarded shares
  WATCH_TICK_MIN_INTERVAL_MS: 58 * 1000, // Strict ~1 min server anti-cheat guard
} as const;

export type PartyEntryVehicleType =
  | "chariot"
  | "superbike"
  | "coupe"
  | "speedboat"
  | "hyperbike"
  | "helicopter"
  | "carriage"
  | "rolls"
  | "jet"
  | "yacht";

export interface PartyEntryBadgeSpec {
  id: string;
  minLevel: number;
  rangeLabel: string;
  title: string;
  vehicleType: PartyEntryVehicleType;
  vehicleName: string;
  domeLabel: string;
  domeAccentHex: string;
  icon: string;
  bannerGradient: string;
  borderClass: string;
  textClass: string;
  glowClass: string;
  grandEntrance: boolean;
}

export const PARTY_ENTRY_BADGES: PartyEntryBadgeSpec[] = [
  {
    id: "bronze-spark",
    minLevel: 1,
    rangeLabel: "Lv.1–4",
    title: "Bronze Spark Chariot",
    vehicleType: "chariot",
    vehicleName: "Bronze Spark Scooter",
    domeLabel: "Amber Ember Dome",
    domeAccentHex: "#F59E0B",
    icon: "🛵",
    bannerGradient: "from-[#451A03] via-[#92400E] to-[#B45309]",
    borderClass: "border-[#FCD34D]/75",
    textClass: "text-[#FEF3C7]",
    glowClass: "shadow-[0_0_14px_rgba(217,119,6,0.34)]",
    grandEntrance: false,
  },
  {
    id: "silver-wing",
    minLevel: 5,
    rangeLabel: "Lv.5–9",
    title: "Silver Falcon Bike",
    vehicleType: "superbike",
    vehicleName: "Silver Falcon Cruiser",
    domeLabel: "Lunar Chrome Dome",
    domeAccentHex: "#E2E8F0",
    icon: "🏍️",
    bannerGradient: "from-[#1E293B] via-[#475569] to-[#64748B]",
    borderClass: "border-[#CBD5E1]",
    textClass: "text-[#F1F5F9]",
    glowClass: "shadow-[0_0_16px_rgba(203,213,225,0.38)]",
    grandEntrance: false,
  },
  {
    id: "emerald-guard",
    minLevel: 10,
    rangeLabel: "Lv.10–14",
    title: "Emerald GT Coupe",
    vehicleType: "coupe",
    vehicleName: "Emerald Royal GT",
    domeLabel: "Jade Canopy Dome",
    domeAccentHex: "#34D399",
    icon: "🏎️",
    bannerGradient: "from-[#064E3B] via-[#059669] to-[#10B981]",
    borderClass: "border-[#6EE7B7]",
    textClass: "text-[#D1FAE5]",
    glowClass: "shadow-[0_0_18px_rgba(16,185,129,0.42)]",
    grandEntrance: true,
  },
  {
    id: "jade-knight",
    minLevel: 15,
    rangeLabel: "Lv.15–19",
    title: "Jade Sea Speedboat",
    vehicleType: "speedboat",
    vehicleName: "Jade Wave Speedboat",
    domeLabel: "Aqua Prism Dome",
    domeAccentHex: "#2DD4BF",
    icon: "🚤",
    bannerGradient: "from-[#064E3B] via-[#0F766E] to-[#CA8A04]",
    borderClass: "border-[#5EEAD4]",
    textClass: "text-[#CCFBF1]",
    glowClass: "shadow-[0_0_20px_rgba(20,184,166,0.45)]",
    grandEntrance: true,
  },
  {
    id: "sapphire-sovereign",
    minLevel: 20,
    rangeLabel: "Lv.20–29",
    title: "Sapphire Hyperbike",
    vehicleType: "hyperbike",
    vehicleName: "Sapphire Turbo Superbike",
    domeLabel: "Celestial Blue Dome",
    domeAccentHex: "#60A5FA",
    icon: "⚡",
    bannerGradient: "from-[#0F172A] via-[#1D4ED8] to-[#0891B2]",
    borderClass: "border-[#60A5FA]",
    textClass: "text-[#DBEAFE]",
    glowClass: "shadow-[0_0_22px_rgba(59,130,246,0.48)]",
    grandEntrance: true,
  },
  {
    id: "ruby-phoenix",
    minLevel: 30,
    rangeLabel: "Lv.30–39",
    title: "Ruby Flame Chopper",
    vehicleType: "helicopter",
    vehicleName: "Ruby Phoenix Helicopter",
    domeLabel: "Crimson Halo Dome",
    domeAccentHex: "#FB7185",
    icon: "🚁",
    bannerGradient: "from-[#4C0519] via-[#BE123C] to-[#EA580C]",
    borderClass: "border-[#FDA4AF]",
    textClass: "text-[#FFE4E6]",
    glowClass: "shadow-[0_0_24px_rgba(244,63,94,0.52)]",
    grandEntrance: true,
  },
  {
    id: "amethyst-warlord",
    minLevel: 40,
    rangeLabel: "Lv.40–49",
    title: "Amethyst Royal Carriage",
    vehicleType: "carriage",
    vehicleName: "Amethyst Imperial Carriage",
    domeLabel: "Royal Nebula Dome",
    domeAccentHex: "#E879F9",
    icon: "🎠",
    bannerGradient: "from-[#3B0764] via-[#7E22CE] to-[#C026D3]",
    borderClass: "border-[#E879F9]",
    textClass: "text-[#FAE8FF]",
    glowClass: "shadow-[0_0_26px_rgba(192,38,211,0.54)]",
    grandEntrance: true,
  },
  {
    id: "obsidian-emperor",
    minLevel: 50,
    rangeLabel: "Lv.50–59",
    title: "Obsidian Gold Phantom",
    vehicleType: "rolls",
    vehicleName: "Sovereign Gold Limousine",
    domeLabel: "Imperial Sun Dome",
    domeAccentHex: "#FACC15",
    icon: "🚘",
    bannerGradient: "from-[#1C1917] via-[#854D0E] to-[#EAB308]",
    borderClass: "border-[#FACC15]",
    textClass: "text-[#FEF08A]",
    glowClass: "shadow-[0_0_28px_rgba(234,179,8,0.58)]",
    grandEntrance: true,
  },
  {
    id: "celestial-maharaja",
    minLevel: 60,
    rangeLabel: "Lv.60–74",
    title: "Celestial Maharaja Jet",
    vehicleType: "jet",
    vehicleName: "Maharaja Private Jet",
    domeLabel: "Golden Star Dome",
    domeAccentHex: "#FDE047",
    icon: "🛩️",
    bannerGradient: "from-[#1E1B4B] via-[#4338CA] to-[#D97706]",
    borderClass: "border-[#FDE047]",
    textClass: "text-[#FEF9C3]",
    glowClass: "shadow-[0_0_30px_rgba(250,204,21,0.58)]",
    grandEntrance: true,
  },
  {
    id: "mythic-diamond",
    minLevel: 75,
    rangeLabel: "Lv.75+",
    title: "Mythic Diamond Yacht",
    vehicleType: "yacht",
    vehicleName: "Imperial Diamond Mega-Yacht",
    domeLabel: "Crystal Celestial Dome",
    domeAccentHex: "#7DD3FC",
    icon: "🛳️",
    bannerGradient: "from-[#0C4A6E] via-[#0284C7] to-[#EAB308]",
    borderClass: "border-[#7DD3FC]",
    textClass: "text-[#E0F2FE]",
    glowClass: "shadow-[0_0_34px_rgba(56,189,248,0.65)]",
    grandEntrance: true,
  },
];

/**
 * Returns user's chosen unlocked Entry Badge (from Baggage) or highest unlocked for their level.
 */
export function getPartyEntryBadge(rawLevel: number, preferredBadgeId?: string): PartyEntryBadgeSpec {
  const lv = Math.max(1, Math.floor(Number(rawLevel || 1)));
  if (preferredBadgeId) {
    const preferred = PARTY_ENTRY_BADGES.find((b) => b.id === preferredBadgeId);
    if (preferred && lv >= preferred.minLevel) {
      return preferred;
    }
  }
  for (let i = PARTY_ENTRY_BADGES.length - 1; i >= 0; i--) {
    if (lv >= PARTY_ENTRY_BADGES[i].minLevel) {
      return PARTY_ENTRY_BADGES[i];
    }
  }
  return PARTY_ENTRY_BADGES[0];
}

export interface PartyChatBubbleSpec {
  id: string;
  minLevel: number;
  rangeLabel: string;
  name: string;
  subtitle: string;
  containerClass: string;
  accentHex: string;
  gemEmoji: string;
  nameTextClass: string;
  bodyTextClass: string;
  topTrimClass: string;
}

export const PARTY_CHAT_BUBBLES: PartyChatBubbleSpec[] = [
  {
    id: "bubble-velvet-bronze",
    minLevel: 1,
    rangeLabel: "Lv.1–4",
    name: "Velvet Bronze Scroll",
    subtitle: "Warm copper glass bubble with hairline gold edge",
    containerClass:
      "border border-amber-400/35 bg-gradient-to-r from-[#2D140C]/88 via-[#431F10]/85 to-[#28120B]/88 shadow-[0_3px_12px_rgba(180,83,9,0.22)]",
    accentHex: "#F59E0B",
    gemEmoji: "✦",
    nameTextClass: "text-[#FDE68A]",
    bodyTextClass: "text-[#FFFBEB]",
    topTrimClass: "via-amber-300/65",
  },
  {
    id: "bubble-silver-falcon",
    minLevel: 5,
    rangeLabel: "Lv.5–9",
    name: "Silver Falcon Silk",
    subtitle: "Crisp platinum-slate sheen & lunar corner crest",
    containerClass:
      "border border-slate-300/45 bg-gradient-to-r from-[#1E293B]/90 via-[#334155]/88 to-[#1E293B]/90 shadow-[0_3px_14px_rgba(148,163,184,0.25)]",
    accentHex: "#E2E8F0",
    gemEmoji: "🪽",
    nameTextClass: "text-white",
    bodyTextClass: "text-slate-100",
    topTrimClass: "via-white/75",
  },
  {
    id: "bubble-emerald-lotus",
    minLevel: 10,
    rangeLabel: "Lv.10–19",
    name: "Emerald Jade Palace",
    subtitle: "Gilded jade crystal surface & emerald corner shimmer",
    containerClass:
      "border border-emerald-300/55 bg-gradient-to-r from-[#042F24]/92 via-[#065F46]/88 to-[#053B2C]/92 shadow-[0_4px_16px_rgba(16,185,129,0.3)]",
    accentHex: "#34D399",
    gemEmoji: "❖",
    nameTextClass: "text-[#A7F3D0]",
    bodyTextClass: "text-emerald-50",
    topTrimClass: "via-emerald-300/80",
  },
  {
    id: "bubble-sapphire-darbar",
    minLevel: 20,
    rangeLabel: "Lv.20–29",
    name: "Sapphire Darbar Crest",
    subtitle: "Midnight royal blue ribbon with golden filigree",
    containerClass:
      "border border-sky-300/60 bg-gradient-to-r from-[#0C1D4A]/92 via-[#1E40AF]/88 to-[#0F2A5E]/92 shadow-[0_4px_18px_rgba(59,130,246,0.36)]",
    accentHex: "#60A5FA",
    gemEmoji: "💎",
    nameTextClass: "text-[#BAE6FD]",
    bodyTextClass: "text-sky-50",
    topTrimClass: "via-sky-200/85",
  },
  {
    id: "bubble-ruby-phoenix",
    minLevel: 30,
    rangeLabel: "Lv.30–39",
    name: "Ruby Phoenix Flame",
    subtitle: "Crimson velvet royal banner with rose-gold trim",
    containerClass:
      "border border-rose-300/65 bg-gradient-to-r from-[#4C0519]/94 via-[#9F1239]/88 to-[#6B1220]/92 shadow-[0_4px_20px_rgba(244,63,94,0.4)]",
    accentHex: "#FB7185",
    gemEmoji: "🔥",
    nameTextClass: "text-[#FDE68A]",
    bodyTextClass: "text-rose-50",
    topTrimClass: "via-amber-300/85",
  },
  {
    id: "bubble-amethyst-imperial",
    minLevel: 40,
    rangeLabel: "Lv.40–49",
    name: "Amethyst Imperial Aura",
    subtitle: "Deep violet imperial casing & starlight sparkle rim",
    containerClass:
      "border border-fuchsia-300/65 bg-gradient-to-r from-[#2E0752]/94 via-[#6B21A8]/88 to-[#4A0D67]/92 shadow-[0_4px_22px_rgba(192,38,211,0.42)]",
    accentHex: "#E879F9",
    gemEmoji: "⚡",
    nameTextClass: "text-[#FAE8FF]",
    bodyTextClass: "text-fuchsia-50",
    topTrimClass: "via-fuchsia-200/90",
  },
  {
    id: "bubble-sovereign-gold",
    minLevel: 50,
    rangeLabel: "Lv.50–74",
    name: "Sovereign Maharaja Gold",
    subtitle: "24K sun-gold bezel with obsidian royal velvet fill",
    containerClass:
      "border-2 border-[#FACC15]/80 bg-gradient-to-r from-[#261404]/95 via-[#6B420B]/92 to-[#3A2006]/95 shadow-[0_5px_24px_rgba(234,179,8,0.45)]",
    accentHex: "#FACC15",
    gemEmoji: "👑",
    nameTextClass: "text-[#FEF08A]",
    bodyTextClass: "text-[#FFFBEB]",
    topTrimClass: "via-[#FEF08A]",
  },
  {
    id: "bubble-mythic-diamond",
    minLevel: 75,
    rangeLabel: "Lv.75+",
    name: "Mythic Diamond Prism",
    subtitle: "Celestial crystal bevel & imperial diamond glow",
    containerClass:
      "border-2 border-[#7DD3FC]/85 bg-gradient-to-r from-[#082F49]/95 via-[#0369A1]/90 to-[#3B1F0A]/94 shadow-[0_6px_28px_rgba(56,189,248,0.5)]",
    accentHex: "#7DD3FC",
    gemEmoji: "💠",
    nameTextClass: "text-[#FEF08A]",
    bodyTextClass: "text-white",
    topTrimClass: "via-[#E0F2FE]",
  },
];

export function getPartyChatBubble(
  rawLevel: number,
  preferredBubbleId?: string
): PartyChatBubbleSpec {
  const lv = Math.max(1, Math.floor(Number(rawLevel || 1)));
  if (preferredBubbleId) {
    const preferred = PARTY_CHAT_BUBBLES.find((b) => b.id === preferredBubbleId);
    if (preferred && lv >= preferred.minLevel) {
      return preferred;
    }
  }
  for (let i = PARTY_CHAT_BUBBLES.length - 1; i >= 0; i--) {
    if (lv >= PARTY_CHAT_BUBBLES[i].minLevel) {
      return PARTY_CHAT_BUBBLES[i];
    }
  }
  return PARTY_CHAT_BUBBLES[0];
}

export const PARTY_ROOM_THEMES = [
  {
    id: "vanijya-crown" as const,
    name: "Royal Velvet Gold",
    subtitle: "Classic Crown Chandelier Lounge",
    swatch: "from-[#7C1433] via-[#9F1239] to-[#C8923E]",
  },
  {
    id: "imperial-ruby" as const,
    name: "Imperial Ruby Palace",
    subtitle: "Crimson Velvet & Rose-Gold Gala",
    swatch: "from-[#4C0519] via-[#BE123C] to-[#FB7185]",
  },
  {
    id: "sapphire-darbar" as const,
    name: "Sapphire Darbar",
    subtitle: "Midnight Celestial Arches",
    swatch: "from-[#0C1D4A] via-[#1D4ED8] to-[#38BDF8]",
  },
  {
    id: "emerald-majlis" as const,
    name: "Emerald Majlis",
    subtitle: "Gilded Emerald Lantern Hall",
    swatch: "from-[#022C22] via-[#047857] to-[#D97706]",
  },
] as const;

export const PARTY_ROOM_MAPS = [
  {
    id: "royal-grid" as const,
    name: "Royal Darbar Grid",
    subtitle: "Host Throne top + 4×2 Crown Seats",
  },
  {
    id: "imperial-circle" as const,
    name: "Imperial Ring Arena",
    subtitle: "Host center + 8 Seats in golden orbit",
  },
  {
    id: "pk-duel" as const,
    name: "VS Palace Stage",
    subtitle: "Host top + Ruby Wing vs Sapphire Wing",
  },
  {
    id: "heart-stage" as const,
    name: "Heart Romance Stage",
    subtitle: "Host top cleft + 8 Seats in glowing ❤️ Heart",
  },
] as const;

export interface PartySeatReactionSpec {
  id: PartyReactionId;
  label: string;
  shortTag: string;
  accentHex: string;
  secondaryHex: string;
  glowRgba: string;
  effectStyle: "kiss" | "wave" | "crown" | "love" | "spark";
}

export const PARTY_SEAT_REACTIONS: PartySeatReactionSpec[] = [
  {
    id: "flying-kiss",
    label: "Kiss Dino",
    shortTag: "KISS",
    accentHex: "#FB7185",
    secondaryHex: "#FEF08A",
    glowRgba: "rgba(251,113,133,0.82)",
    effectStyle: "kiss",
  },
  {
    id: "hii-wave",
    label: "Hii Dino",
    shortTag: "HII!",
    accentHex: "#34D399",
    secondaryHex: "#FEF08A",
    glowRgba: "rgba(52,211,153,0.78)",
    effectStyle: "wave",
  },
  {
    id: "hello-salute",
    label: "Hello Dino",
    shortTag: "HELLO",
    accentHex: "#FBBF24",
    secondaryHex: "#FEF9C3",
    glowRgba: "rgba(251,191,36,0.82)",
    effectStyle: "crown",
  },
  {
    id: "dil-love",
    label: "Love Dino",
    shortTag: "LOVE",
    accentHex: "#38BDF8",
    secondaryHex: "#FDA4AF",
    glowRgba: "rgba(56,189,248,0.8)",
    effectStyle: "love",
  },
  {
    id: "warm-hug",
    label: "Hug Panda",
    shortTag: "HUG",
    accentHex: "#F97316",
    secondaryHex: "#FED7AA",
    glowRgba: "rgba(249,115,22,0.78)",
    effectStyle: "love",
  },
  {
    id: "wah-clap",
    label: "Wah Bunny",
    shortTag: "WAH!",
    accentHex: "#A855F7",
    secondaryHex: "#FDE047",
    glowRgba: "rgba(168,85,247,0.8)",
    effectStyle: "spark",
  },
  {
    id: "crown-salute",
    label: "Crown Cub",
    shortTag: "KING",
    accentHex: "#FACC15",
    secondaryHex: "#FEF08A",
    glowRgba: "rgba(250,204,21,0.86)",
    effectStyle: "crown",
  },
  {
    id: "fire-swag",
    label: "Dragon Swag",
    shortTag: "SWAG",
    accentHex: "#EA580C",
    secondaryHex: "#FDE047",
    glowRgba: "rgba(234,88,12,0.84)",
    effectStyle: "spark",
  },
  {
    id: "cute-wink",
    label: "Wink Kitty",
    shortTag: "WINK",
    accentHex: "#EC4899",
    secondaryHex: "#FDE68A",
    glowRgba: "rgba(236,72,153,0.8)",
    effectStyle: "kiss",
  },
  {
    id: "royal-rose",
    label: "Rose Dino",
    shortTag: "ROSE",
    accentHex: "#E11D48",
    secondaryHex: "#FDA4AF",
    glowRgba: "rgba(225,29,72,0.82)",
    effectStyle: "kiss",
  },
];

export interface PartyProfileFrameSpec {
  id: PartyProfileFrameId;
  minLevel: number;
  rangeLabel: string;
  name: string;
  subtitle: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  glowRgba: string;
  ringGradient: string;
}

export const PARTY_PROFILE_FRAMES: PartyProfileFrameSpec[] = [
  {
    id: "bronze-ember",
    minLevel: 1,
    rangeLabel: "Lv.1–4",
    name: "Royal Bronze Garland",
    subtitle: "Chiseled bronze laurel wreath & twin amber gems",
    primaryHex: "#D97706",
    secondaryHex: "#FDE68A",
    accentHex: "#92400E",
    glowRgba: "rgba(217,119,6,0.52)",
    ringGradient: "conic-gradient(from 0deg, #78350F, #F59E0B, #FEF3C7, #B45309, #78350F)",
  },
  {
    id: "silver-wing",
    minLevel: 5,
    rangeLabel: "Lv.5–9",
    name: "Silver Winged Crest",
    subtitle: "Sculpted falcon wings & platinum tiara jewel",
    primaryHex: "#CBD5E1",
    secondaryHex: "#FFFFFF",
    accentHex: "#64748B",
    glowRgba: "rgba(203,213,225,0.58)",
    ringGradient: "conic-gradient(from 0deg, #334155, #E2E8F0, #FFFFFF, #94A3B8, #334155)",
  },
  {
    id: "emerald-lotus",
    minLevel: 10,
    rangeLabel: "Lv.10–19",
    name: "Emerald Lotus Diadem",
    subtitle: "Gilded jade lotus petals, emerald crown & gold filigree",
    primaryHex: "#10B981",
    secondaryHex: "#A7F3D0",
    accentHex: "#FDE047",
    glowRgba: "rgba(16,185,129,0.62)",
    ringGradient: "conic-gradient(from 0deg, #064E3B, #10B981, #FDE047, #34D399, #064E3B)",
  },
  {
    id: "sapphire-crown",
    minLevel: 20,
    rangeLabel: "Lv.20–29",
    name: "Sapphire Sovereign Halo",
    subtitle: "Winged royal sapphire bezel & 3-spire golden crown",
    primaryHex: "#3B82F6",
    secondaryHex: "#93C5FD",
    accentHex: "#FCD34D",
    glowRgba: "rgba(59,130,246,0.7)",
    ringGradient: "conic-gradient(from 0deg, #1E3A8A, #38BDF8, #FEF08A, #2563EB, #1E3A8A)",
  },
  {
    id: "ruby-phoenix",
    minLevel: 30,
    rangeLabel: "Lv.30–39",
    name: "Ruby Phoenix Majesty",
    subtitle: "Sweeping golden phoenix wings & crimson crown crest",
    primaryHex: "#F43F5E",
    secondaryHex: "#FDA4AF",
    accentHex: "#F59E0B",
    glowRgba: "rgba(244,63,94,0.74)",
    ringGradient: "conic-gradient(from 0deg, #881337, #FB7185, #FDE047, #EA580C, #881337)",
  },
  {
    id: "amethyst-nebula",
    minLevel: 40,
    rangeLabel: "Lv.40–49",
    name: "Amethyst Imperial Crown",
    subtitle: "Baroque royal purple plumes, twin wings & gem crown",
    primaryHex: "#A855F7",
    secondaryHex: "#F0ABFC",
    accentHex: "#FACC15",
    glowRgba: "rgba(168,85,247,0.8)",
    ringGradient: "conic-gradient(from 0deg, #3B0764, #C084FC, #F472B6, #FDE047, #3B0764)",
  },
  {
    id: "sovereign-gold",
    minLevel: 50,
    rangeLabel: "Lv.50–74",
    name: "Sovereign Maharaja Aureole",
    subtitle: "24K sculpted sunburst wings & imperial 5-jewel crown",
    primaryHex: "#EAB308",
    secondaryHex: "#FEF08A",
    accentHex: "#F97316",
    glowRgba: "rgba(234,179,8,0.88)",
    ringGradient: "conic-gradient(from 0deg, #713F12, #FACC15, #FFFFFF, #F59E0B, #B45309, #713F12)",
  },
  {
    id: "mythic-diamond",
    minLevel: 75,
    rangeLabel: "Lv.75+",
    name: "Mythic Crystal Celestial",
    subtitle: "Prism diamond wings, orbital stars & imperial crystal tiara",
    primaryHex: "#38BDF8",
    secondaryHex: "#E0F2FE",
    accentHex: "#FDE047",
    glowRgba: "rgba(56,189,248,0.94)",
    ringGradient:
      "conic-gradient(from 0deg, #0284C7, #67E8F9, #FDE047, #E879F9, #FFFFFF, #38BDF8, #0284C7)",
  },
];

export function getPartyProfileFrame(
  rawLevel: number,
  preferredFrameId?: PartyProfileFrameId
): PartyProfileFrameSpec {
  const lv = Math.max(1, Math.floor(Number(rawLevel || 1)));
  if (preferredFrameId) {
    const preferred = PARTY_PROFILE_FRAMES.find((f) => f.id === preferredFrameId);
    if (preferred && lv >= preferred.minLevel) {
      return preferred;
    }
  }
  for (let i = PARTY_PROFILE_FRAMES.length - 1; i >= 0; i--) {
    if (lv >= PARTY_PROFILE_FRAMES[i].minLevel) {
      return PARTY_PROFILE_FRAMES[i];
    }
  }
  return PARTY_PROFILE_FRAMES[0];
}

export interface PartyLevelRuleRow {
  level: number;
  xpRequired: number;
  xpFromPrev: number;
  levelMeta: PartyLevelMeta;
  entryBadge: PartyEntryBadgeSpec;
  profileFrame: PartyProfileFrameSpec;
  chatBubble: PartyChatBubbleSpec;
  unlockNote: string;
}

export function getPartyLevelRuleRow(level: number): PartyLevelRuleRow {
  const lv = Math.max(1, Math.min(120, Math.floor(level)));
  const xpRequired = getXpThresholdForLevel(lv);
  const xpFromPrev = lv <= 1 ? 0 : xpRequired - getXpThresholdForLevel(lv - 1);
  const levelMeta = calculatePartyLevel(xpRequired);
  const entryBadge = getPartyEntryBadge(lv);
  const profileFrame = getPartyProfileFrame(lv);
  const chatBubble = getPartyChatBubble(lv);

  const unlocks: string[] = [];
  if (lv === 1) {
    unlocks.push("Bronze Crest", "Royal Bronze Frame", "Bronze Spark Entry", "Bronze Chat Bubble");
  } else {
    if (profileFrame.minLevel === lv) unlocks.push(`Frame: ${profileFrame.name}`);
    if (entryBadge.minLevel === lv) unlocks.push(`Vehicle & Dome: ${entryBadge.vehicleName}`);
    if (chatBubble.minLevel === lv) unlocks.push(`Bubble: ${chatBubble.name}`);
    if ([5, 10, 20, 35, 50, 75].includes(lv)) unlocks.push(`3D Crest: ${levelMeta.badgeTitle}`);
  }
  return {
    level: lv,
    xpRequired,
    xpFromPrev,
    levelMeta,
    entryBadge,
    profileFrame,
    chatBubble,
    unlockNote: unlocks.length > 0 ? unlocks.join(" • ") : `Level ${lv} Rank Upgrade`,
  };
}

export const PARTY_LEVEL_RULE_MILESTONES: PartyLevelRuleRow[] = [
  1, 5, 10, 15, 20, 30, 35, 40, 50, 60, 75, 100,
].map((lv) => getPartyLevelRuleRow(lv));


