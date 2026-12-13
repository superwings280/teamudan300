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
 * XP required to reach `level` (1-indexed).
 * Smooth progression:
 * Lv 1: 0, Lv 2: 120, Lv 3: 290, Lv 5: 800, Lv 10: 3,200, Lv 20: 12,800, Lv 50: 82,000+
 */
export function getXpThresholdForLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  if (lv <= 1) return 0;
  const n = lv - 1;
  return Math.round(95 * n + 30 * n * n);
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
  if (raw === "PERMANENT") return true;
  const ts = Date.parse(raw);
  return !Number.isNaN(ts) && ts > nowMs;
}

export function formatRemainingRestriction(untilIso: string | undefined, nowMs = Date.now()): string {
  const raw = String(untilIso || "").trim();
  if (!raw) return "";
  if (raw === "PERMANENT") return "Permanent";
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

export const PARTY_XP_REWARDS = {
  WATCH_PER_MINUTE: 15,
  SHARE_ROOM: 80,
  SHARE_REFERRAL_JOIN: 120,
  SHARE_COOLDOWN_MS: 3 * 60 * 1000, // 3 minutes between share XP awards
  WATCH_TICK_MIN_INTERVAL_MS: 52 * 1000, // ~1 min server anti-cheat guard
} as const;

export interface PartyEntryBadgeSpec {
  id: string;
  minLevel: number;
  rangeLabel: string;
  title: string;
  icon: string;
  bannerGradient: string;
  borderClass: string;
  textClass: string;
  glowClass: string;
  grandEntrance: boolean;
}

/**
 * Distinct Room Entry Badges unlocked every 5-10 levels:
 * Lv 1-4, Lv 5-9, Lv 10-14, Lv 15-19, Lv 20-29, Lv 30-39, Lv 40-49, Lv 50-59, Lv 60-74, Lv 75+
 */
export function getPartyEntryBadge(rawLevel: number): PartyEntryBadgeSpec {
  const lv = Math.max(1, Math.floor(Number(rawLevel || 1)));
  if (lv >= 75) {
    return {
      id: "mythic-diamond",
      minLevel: 75,
      rangeLabel: "Lv.75+",
      title: "Mythic Diamond Legend",
      icon: "💠",
      bannerGradient: "from-[#0C4A6E] via-[#0284C7] to-[#EAB308]",
      borderClass: "border-[#7DD3FC]",
      textClass: "text-[#E0F2FE]",
      glowClass: "shadow-[0_0_32px_rgba(56,189,248,0.6)]",
      grandEntrance: true,
    };
  }
  if (lv >= 60) {
    return {
      id: "celestial-maharaja",
      minLevel: 60,
      rangeLabel: "Lv.60–74",
      title: "Celestial Maharaja",
      icon: "🌟",
      bannerGradient: "from-[#1E1B4B] via-[#4338CA] to-[#D97706]",
      borderClass: "border-[#FDE047]",
      textClass: "text-[#FEF9C3]",
      glowClass: "shadow-[0_0_28px_rgba(250,204,21,0.5)]",
      grandEntrance: true,
    };
  }
  if (lv >= 50) {
    return {
      id: "obsidian-emperor",
      minLevel: 50,
      rangeLabel: "Lv.50–59",
      title: "Obsidian Emperor",
      icon: "👑",
      bannerGradient: "from-[#1C1917] via-[#854D0E] to-[#EAB308]",
      borderClass: "border-[#FACC15]",
      textClass: "text-[#FEF08A]",
      glowClass: "shadow-[0_0_26px_rgba(234,179,8,0.5)]",
      grandEntrance: true,
    };
  }
  if (lv >= 40) {
    return {
      id: "amethyst-warlord",
      minLevel: 40,
      rangeLabel: "Lv.40–49",
      title: "Amethyst Warlord",
      icon: "⚡",
      bannerGradient: "from-[#3B0764] via-[#7E22CE] to-[#C026D3]",
      borderClass: "border-[#E879F9]",
      textClass: "text-[#FAE8FF]",
      glowClass: "shadow-[0_0_24px_rgba(192,38,211,0.48)]",
      grandEntrance: true,
    };
  }
  if (lv >= 30) {
    return {
      id: "ruby-phoenix",
      minLevel: 30,
      rangeLabel: "Lv.30–39",
      title: "Ruby Phoenix",
      icon: "🔥",
      bannerGradient: "from-[#4C0519] via-[#BE123C] to-[#EA580C]",
      borderClass: "border-[#FDA4AF]",
      textClass: "text-[#FFE4E6]",
      glowClass: "shadow-[0_0_22px_rgba(244,63,94,0.48)]",
      grandEntrance: true,
    };
  }
  if (lv >= 20) {
    return {
      id: "sapphire-sovereign",
      minLevel: 20,
      rangeLabel: "Lv.20–29",
      title: "Sapphire Sovereign",
      icon: "💎",
      bannerGradient: "from-[#0F172A] via-[#1D4ED8] to-[#0891B2]",
      borderClass: "border-[#60A5FA]",
      textClass: "text-[#DBEAFE]",
      glowClass: "shadow-[0_0_20px_rgba(59,130,246,0.45)]",
      grandEntrance: true,
    };
  }
  if (lv >= 15) {
    return {
      id: "jade-knight",
      minLevel: 15,
      rangeLabel: "Lv.15–19",
      title: "Jade Star Knight",
      icon: "⭐",
      bannerGradient: "from-[#064E3B] via-[#0F766E] to-[#CA8A04]",
      borderClass: "border-[#5EEAD4]",
      textClass: "text-[#CCFBF1]",
      glowClass: "shadow-[0_0_18px_rgba(20,184,166,0.4)]",
      grandEntrance: true,
    };
  }
  if (lv >= 10) {
    return {
      id: "emerald-guard",
      minLevel: 10,
      rangeLabel: "Lv.10–14",
      title: "Emerald Vanguard",
      icon: "🛡️",
      bannerGradient: "from-[#064E3B] via-[#059669] to-[#10B981]",
      borderClass: "border-[#6EE7B7]",
      textClass: "text-[#D1FAE5]",
      glowClass: "shadow-[0_0_16px_rgba(16,185,129,0.38)]",
      grandEntrance: true,
    };
  }
  if (lv >= 5) {
    return {
      id: "silver-wing",
      minLevel: 5,
      rangeLabel: "Lv.5–9",
      title: "Silver Wing Rider",
      icon: "🪽",
      bannerGradient: "from-[#1E293B] via-[#475569] to-[#64748B]",
      borderClass: "border-[#CBD5E1]",
      textClass: "text-[#F1F5F9]",
      glowClass: "shadow-[0_0_14px_rgba(203,213,225,0.32)]",
      grandEntrance: false,
    };
  }
  return {
    id: "bronze-spark",
    minLevel: 1,
    rangeLabel: "Lv.1–4",
    title: "Bronze Spark",
    icon: "✦",
    bannerGradient: "from-[#451A03] via-[#92400E] to-[#B45309]",
    borderClass: "border-[#FCD34D]/70",
    textClass: "text-[#FEF3C7]",
    glowClass: "shadow-[0_0_12px_rgba(217,119,6,0.28)]",
    grandEntrance: false,
  };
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
] as const;

