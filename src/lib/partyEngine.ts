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
