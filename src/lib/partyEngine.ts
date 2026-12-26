import type {
  PartyProfileFrameId,
  PartyReactionCategory,
  PartyReactionId,
  PartyRoomTheme,
} from "../types/party";

export type { PartyProfileFrameId, PartyReactionCategory, PartyReactionId, PartyRoomTheme };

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

export function normalizeCanonicalEmail(rawEmail: unknown): string {
  const clean = String(rawEmail || "").trim().replace(/^'+/, "").toLowerCase();
  const atIdx = clean.indexOf("@");
  if (atIdx <= 0) return clean;
  let local = clean.slice(0, atIdx);
  let domain = clean.slice(atIdx + 1);
  if (domain === "googlemail.com") {
    domain = "gmail.com";
  }
  if (domain === "gmail.com") {
    const plusIdx = local.indexOf("+");
    if (plusIdx >= 0) {
      local = local.slice(0, plusIdx);
    }
    local = local.replace(/\./g, "");
  }
  return `${local}@${domain}`;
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
 * High-Prestige Wealth Level XP Curve to reach `level` (1-indexed):
 * Lv 1: 0, Lv 2: 2,535, Lv 5: 23,040, Lv 10: 1,30,815, Lv 20: 8,51,865, Lv 50: 1,16,58,615, Lv 75: 3,81,42,240
 */
export function getXpThresholdForLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  if (lv <= 1) return 0;
  const n = lv - 1;
  return Math.round(1800 * n + 650 * n * n + 85 * n * n * n);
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

export function getDailyRoomTimeUsage(
  user?: { dailyRoomMinutesDateKey?: string; dailyRoomMinutesCount?: number } | null,
  nowMs = Date.now()
): {
  dateKey: string;
  usedToday: number;
  remainingToday: number;
  maxPerDay: number;
} {
  const maxPerDay = PARTY_XP_REWARDS.ROOM_MAX_MINUTES_PER_DAY;
  const dateKey = getPartyDailyDateKey(nowMs);
  const usedToday =
    user && user.dailyRoomMinutesDateKey === dateKey
      ? Math.max(0, Math.min(maxPerDay, Math.floor(Number(user.dailyRoomMinutesCount || 0))))
      : 0;
  return {
    dateKey,
    usedToday,
    remainingToday: Math.max(0, maxPerDay - usedToday),
    maxPerDay,
  };
}

function getLocalCalendarDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatSmartMessageTime(
  iso: string | undefined | null,
  opts?: { includeTimeForPast?: boolean }
): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const now = new Date();
    const todayKey = getLocalCalendarDateKey(now);
    const yesterdayDate = new Date(now);
    yesterdayDate.setDate(now.getDate() - 1);
    const yesterdayKey = getLocalCalendarDateKey(yesterdayDate);
    const targetKey = getLocalCalendarDateKey(d);
    const timeStr = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    if (targetKey === todayKey) {
      return timeStr;
    }
    if (targetKey === yesterdayKey) {
      return opts?.includeTimeForPast ? `Yesterday, ${timeStr}` : "Yesterday";
    }
    const dateStr = d.toLocaleDateString([], {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    return opts?.includeTimeForPast ? `${dateStr}, ${timeStr}` : dateStr;
  } catch {
    return "";
  }
}

export function formatRelativeAgo(iso?: string, nowMs = Date.now()): string {
  if (!iso) return "";
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts) || ts <= 0) return "";
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  const diffWeek = Math.floor(diffDay / 7);
  if (diffWeek < 5) return `${diffWeek}w ago`;
  try {
    return new Date(ts).toLocaleDateString([], {
      day: "numeric",
      month: "short",
    });
  } catch {
    return `${diffDay}d ago`;
  }
}

export function formatOnlinePresenceLabel(
  user?: {
    isOnline?: boolean;
    lastOnlineAtIso?: string;
    lastOfflineAtIso?: string;
  } | null,
  nowMs = Date.now()
): {
  isOnline: boolean;
  statusText: string;
  detailText: string;
  agoText: string;
  combinedText: string;
} {
  const online = Boolean(user?.isOnline);
  if (online) {
    return {
      isOnline: true,
      statusText: "Online",
      detailText: "Online",
      agoText: "",
      combinedText: "Online",
    };
  }
  const parseValidMs = (iso?: string): number => {
    if (!iso) return 0;
    const ms = new Date(iso).getTime();
    if (!Number.isFinite(ms) || ms <= 0) return 0;
    return Math.min(ms, nowMs);
  };
  const offMs = parseValidMs(user?.lastOfflineAtIso);
  const onMs = parseValidMs(user?.lastOnlineAtIso);
  const latestMs = Math.max(offMs, onMs);
  const ago = latestMs > 0 ? formatRelativeAgo(new Date(latestMs).toISOString(), nowMs) : "";
  return {
    isOnline: false,
    statusText: "Offline",
    detailText: ago || "Offline",
    agoText: ago,
    combinedText: ago ? `Offline · ${ago}` : "Offline",
  };
}

const WEEKLY_RECORD_RETENTION_DAYS = 14; // Auto-delete after 2 weeks

function getIstDayStartUtcMs(nowMs = Date.now()): number {
  const istMs = nowMs + 5.5 * 60 * 60 * 1000;
  const d = new Date(istMs);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

function formatUtcDayShort(utcMs: number): string {
  const d = new Date(utcMs);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]}`;
}

export function getWeeklyLiveRecordMeta(nowMs = Date.now()): {
  weekKey: string;
  weekStartDateKey: string;
  weekLabel: string;
} {
  const istDayUtcMs = getIstDayStartUtcMs(nowMs);
  const d = new Date(istDayUtcMs);
  const dow = d.getUTCDay(); // 0=Sun..6=Sat
  const offsetFromMonday = dow === 0 ? 6 : dow - 1;
  const mondayUtcMs = istDayUtcMs - offsetFromMonday * 86_400_000;
  const sundayUtcMs = mondayUtcMs + 6 * 86_400_000;
  const weekStartDateKey = new Date(mondayUtcMs).toISOString().slice(0, 10);
  const weekLabel = `${formatUtcDayShort(mondayUtcMs)} – ${formatUtcDayShort(sundayUtcMs)}`;
  return {
    weekKey: weekStartDateKey,
    weekStartDateKey,
    weekLabel,
  };
}

export function pruneWeeklyLiveRecords<
  T extends { weekStartDateKey?: string; weekKey?: string }
>(records: T[] | undefined, nowMs = Date.now()): T[] {
  if (!Array.isArray(records) || records.length === 0) return [];
  const currentWeekMondayMs = Date.parse(
    `${getWeeklyLiveRecordMeta(nowMs).weekStartDateKey}T00:00:00.000Z`
  );
  const maxAgeMs = WEEKLY_RECORD_RETENTION_DAYS * 86_400_000;
  return records
    .filter((rec) => {
      const startKey = String(rec.weekStartDateKey || rec.weekKey || "").trim();
      const startMs = Date.parse(`${startKey}T00:00:00.000Z`);
      if (Number.isNaN(startMs)) return false;
      return currentWeekMondayMs - startMs < maxAgeMs;
    })
    .slice(0, 4);
}

export function getWeeklyResetInfo(nowMs = Date.now()): {
  weekKey: string;
  weekLabel: string;
  nextResetLabel: string;
} {
  const meta = getWeeklyLiveRecordMeta(nowMs);
  return {
    weekKey: meta.weekStartDateKey,
    weekLabel: meta.weekLabel,
    nextResetLabel: "Clears every Monday 12:00 AM IST",
  };
}

export function pruneWeeklyTopGifters<
  T extends { partyId?: string; coins?: number; giftsCount?: number }
>(
  supporters: T[] | undefined,
  savedWeekKey: string | undefined,
  nowMs = Date.now(),
  limit = 3
): T[] {
  const currentWeekKey = getWeeklyLiveRecordMeta(nowMs).weekStartDateKey;
  if (!savedWeekKey || savedWeekKey !== currentWeekKey || !Array.isArray(supporters)) {
    return [];
  }
  return supporters
    .filter((entry) => Boolean(entry?.partyId) && Number(entry?.coins || 0) > 0)
    .sort((a, b) => Number(b.coins || 0) - Number(a.coins || 0))
    .slice(0, Math.max(1, Math.round(limit)));
}

export const PARTY_XP_REWARDS = {
  GIFT_SENT_XP_PER_COIN: 1, // Wealth Level XP: +1 XP per 1 Udan Coin gifted
  GIFT_RECEIVED_XP_PER_COIN: 1, // Wealth Level XP: +1 XP per 1 Udan Coin gift received
  ROOM_PER_MINUTE: 0, // Timing does NOT grant XP
  WATCH_PER_MINUTE: 0,
  LIVE_PER_MINUTE: 0,
  ROOM_MAX_MINUTES_PER_DAY: 0,
  SHARE_ROOM: 0,
  SHARE_REFERRAL_JOIN: 0,
  SHARE_MAX_PER_DAY: 0,
  SHARE_COOLDOWN_MS: 5 * 60 * 1000,
  WATCH_TICK_MIN_INTERVAL_MS: 58 * 1000,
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

export interface PartyRoomThemeSpec {
  id: PartyRoomTheme;
  minLevel: number;
  rangeLabel: string;
  name: string;
  subtitle: string;
  mood: string;
  swatch: string;
  accentHex: string;
  perkLabel: string;
}

export const PARTY_ROOM_THEMES: PartyRoomThemeSpec[] = [
  {
    id: "vanijya-crown",
    minLevel: 1,
    rangeLabel: "Lv.1–4",
    name: "Royal Velvet Gold",
    subtitle: "Royal Chandelier Lounge",
    mood: "Royal",
    swatch: "from-[#7C1433] via-[#9F1239] to-[#C8923E]",
    accentHex: "#F59E0B",
    perkLabel: "Starter royal chandelier stage & warm gold glow",
  },
  {
    id: "romantic-rose",
    minLevel: 5,
    rangeLabel: "Lv.5–9",
    name: "Romantic Rose Night",
    subtitle: "Candlelight Petals & Silk",
    mood: "Romantic",
    swatch: "from-[#500724] via-[#BE185D] to-[#FB7185]",
    accentHex: "#FB7185",
    perkLabel: "Candlelight rose velvet lounge for couple rooms",
  },
  {
    id: "emerald-majlis",
    minLevel: 10,
    rangeLabel: "Lv.10–19",
    name: "Emerald Majlis",
    subtitle: "Gilded Emerald Lantern Hall",
    mood: "Majlis",
    swatch: "from-[#022C22] via-[#047857] to-[#D97706]",
    accentHex: "#34D399",
    perkLabel: "Royal emerald lantern hall & VIP entrance glow",
  },
  {
    id: "sapphire-darbar",
    minLevel: 20,
    rangeLabel: "Lv.20–29",
    name: "Sapphire Darbar",
    subtitle: "Midnight Celestial Arches",
    mood: "Luxury",
    swatch: "from-[#0C1D4A] via-[#1D4ED8] to-[#38BDF8]",
    accentHex: "#60A5FA",
    perkLabel: "Midnight sapphire palace arches & royal blue aura",
  },
  {
    id: "imperial-ruby",
    minLevel: 30,
    rangeLabel: "Lv.30–39",
    name: "Imperial Ruby Palace",
    subtitle: "Crimson Velvet & Rose-Gold Gala",
    mood: "Royal",
    swatch: "from-[#4C0519] via-[#BE123C] to-[#FB7185]",
    accentHex: "#F43F5E",
    perkLabel: "Crimson gala palace backdrop & spotlight halo",
  },
  {
    id: "attitude-neon",
    minLevel: 40,
    rangeLabel: "Lv.40+",
    name: "Attitude Boss Club",
    subtitle: "Electric Obsidian & Gold VIP",
    mood: "Attitude",
    swatch: "from-[#0F172A] via-[#6D28D9] to-[#F59E0B]",
    accentHex: "#E879F9",
    perkLabel: "Boss obsidian VIP club with neon-gold prestige",
  },
];

export function getPartyRoomThemeSpec(themeId: string): PartyRoomThemeSpec | undefined {
  return PARTY_ROOM_THEMES.find((t) => t.id === themeId);
}

export function isPartyRoomThemeUnlocked(
  rawLevel: number,
  themeId: string,
  isAdmin = false
): boolean {
  if (isAdmin) return true;
  const spec = getPartyRoomThemeSpec(themeId);
  if (!spec) return false;
  const lv = Math.max(1, Math.floor(Number(rawLevel || 1)));
  return lv >= spec.minLevel;
}

export function getPartyRoomTheme(
  rawLevel: number,
  preferredThemeId?: PartyRoomTheme | string,
  isAdmin = false
): PartyRoomThemeSpec {
  const lv = Math.max(1, Math.floor(Number(rawLevel || 1)));
  if (preferredThemeId) {
    const preferred = getPartyRoomThemeSpec(preferredThemeId);
    if (preferred && (isAdmin || lv >= preferred.minLevel)) {
      return preferred;
    }
  }
  if (isAdmin) {
    return PARTY_ROOM_THEMES[0];
  }
  return PARTY_ROOM_THEMES[0];
}

export const PARTY_ROOM_MAPS = [
  {
    id: "square-grid" as const,
    name: "Poppo Chair Stage",
    subtitle: "Royal Chair seats (6 / 9 / 12 / 16 seats)",
  },
  {
    id: "royal-grid" as const,
    name: "Royal Darbar Grid",
    subtitle: "Host Throne top + symmetrical Crown Seats",
  },
  {
    id: "imperial-circle" as const,
    name: "Imperial Ring Arena",
    subtitle: "Host center + orbiting golden seats",
  },
  {
    id: "pk-duel" as const,
    name: "VS Palace Stage",
    subtitle: "Host top + Ruby Wing vs Sapphire Wing",
  },
  {
    id: "heart-stage" as const,
    name: "Heart Romance Stage",
    subtitle: "Host top cleft + seats in glowing ❤️ Heart",
  },
  {
    id: "vip-throne" as const,
    name: "Grand VIP Podium",
    subtitle: "Elevated King Throne + terraced Co-Host wings",
  },
] as const;

export const PARTY_REACTION_CATEGORIES: {
  id: "all" | PartyReactionCategory;
  label: string;
}[] = [
  { id: "all", label: "All" },
  { id: "romantic", label: "💋 Kiss" },
  { id: "love", label: "❤️ Dil" },
  { id: "attitude", label: "😎 Attitude" },
  { id: "angry", label: "😡 Angry" },
];

export interface PartySeatReactionSpec {
  id: PartyReactionId;
  category: PartyReactionCategory;
  label: string;
  shortTag: string;
  matchBanner: string;
  accentHex: string;
  secondaryHex: string;
  glowRgba: string;
  effectStyle: "kiss" | "wave" | "crown" | "love" | "spark";
}

export const PARTY_SEAT_REACTIONS: PartySeatReactionSpec[] = [
  {
    id: "kiss-lips",
    category: "romantic",
    label: "Hot Kiss",
    shortTag: "MUAAH!",
    matchBanner: "💋 KISS MATCH!",
    accentHex: "#F43F5E",
    secondaryHex: "#FECDD3",
    glowRgba: "rgba(244,63,94,0.85)",
    effectStyle: "kiss",
  },
  {
    id: "flying-kiss",
    category: "romantic",
    label: "Flying Kiss",
    shortTag: "KISS",
    matchBanner: "😘 FLYING KISS SYNC!",
    accentHex: "#FB7185",
    secondaryHex: "#FEF08A",
    glowRgba: "rgba(251,113,133,0.84)",
    effectStyle: "kiss",
  },
  {
    id: "rose-romance",
    category: "romantic",
    label: "Red Rose",
    shortTag: "ROSE",
    matchBanner: "🌹 ROMANTIC ROSE MATCH!",
    accentHex: "#E11D48",
    secondaryHex: "#FDA4AF",
    glowRgba: "rgba(225,29,72,0.85)",
    effectStyle: "kiss",
  },
  {
    id: "love-letter",
    category: "romantic",
    label: "I Love You",
    shortTag: "LOVE U",
    matchBanner: "💌 ROMANCE LOCKED!",
    accentHex: "#EC4899",
    secondaryHex: "#FDE68A",
    glowRgba: "rgba(236,72,153,0.84)",
    effectStyle: "kiss",
  },
  {
    id: "dil-love",
    category: "love",
    label: "Dil Love",
    shortTag: "DIL",
    matchBanner: "❤️ DIL CONNECTION!",
    accentHex: "#EF4444",
    secondaryHex: "#FECACA",
    glowRgba: "rgba(239,68,68,0.86)",
    effectStyle: "love",
  },
  {
    id: "twin-hearts",
    category: "love",
    label: "Twin Hearts",
    shortTag: "2 DIL",
    matchBanner: "💕 DOUBLE HEART SYNC!",
    accentHex: "#F472B6",
    secondaryHex: "#FEF08A",
    glowRgba: "rgba(244,114,182,0.84)",
    effectStyle: "love",
  },
  {
    id: "blush-heart",
    category: "love",
    label: "Heart Eyes",
    shortTag: "HAYE!",
    matchBanner: "😍 PYAR OVERLOAD!",
    accentHex: "#FB923C",
    secondaryHex: "#FDA4AF",
    glowRgba: "rgba(251,146,60,0.84)",
    effectStyle: "love",
  },
  {
    id: "hug-warm",
    category: "love",
    label: "Warm Hug",
    shortTag: "HUG",
    matchBanner: "🤗 JAADU KI JHAPPI!",
    accentHex: "#F59E0B",
    secondaryHex: "#FDE68A",
    glowRgba: "rgba(245,158,11,0.84)",
    effectStyle: "love",
  },
  {
    id: "attitude-shades",
    category: "attitude",
    label: "Attitude",
    shortTag: "SWAG",
    matchBanner: "😎 ATTITUDE SYNC!",
    accentHex: "#8B5CF6",
    secondaryHex: "#FDE047",
    glowRgba: "rgba(139,92,246,0.86)",
    effectStyle: "crown",
  },
  {
    id: "swag-crown",
    category: "attitude",
    label: "King Swag",
    shortTag: "KING",
    matchBanner: "👑 ROYAL BOSS CLASH!",
    accentHex: "#FACC15",
    secondaryHex: "#FEF9C3",
    glowRgba: "rgba(250,204,21,0.88)",
    effectStyle: "crown",
  },
  {
    id: "smirk-boss",
    category: "attitude",
    label: "Boss Smirk",
    shortTag: "BOSS",
    matchBanner: "😏 DON ATTITUDE!",
    accentHex: "#38BDF8",
    secondaryHex: "#BAE6FD",
    glowRgba: "rgba(56,189,248,0.85)",
    effectStyle: "wave",
  },
  {
    id: "diamond-flex",
    category: "attitude",
    label: "VIP Flex",
    shortTag: "VIP",
    matchBanner: "💎 VIP FLEX MATCH!",
    accentHex: "#22D3EE",
    secondaryHex: "#FDE047",
    glowRgba: "rgba(34,211,238,0.85)",
    effectStyle: "crown",
  },
  {
    id: "angry-rage",
    category: "angry",
    label: "Angry",
    shortTag: "GUSSA",
    matchBanner: "😡 ANGRY FACE-OFF!",
    accentHex: "#DC2626",
    secondaryHex: "#FDBA74",
    glowRgba: "rgba(220,38,38,0.88)",
    effectStyle: "spark",
  },
  {
    id: "thunder-fume",
    category: "angry",
    label: "Full Fume",
    shortTag: "GAYA!",
    matchBanner: "😤 HIGH VOLTAGE ANGER!",
    accentHex: "#EA580C",
    secondaryHex: "#FEF08A",
    glowRgba: "rgba(234,88,12,0.88)",
    effectStyle: "spark",
  },
  {
    id: "flame-roast",
    category: "angry",
    label: "Aag Fire",
    shortTag: "FIRE!",
    matchBanner: "🔥 AAG LAGA DI!",
    accentHex: "#F97316",
    secondaryHex: "#FDE047",
    glowRgba: "rgba(249,115,22,0.88)",
    effectStyle: "spark",
  },
  {
    id: "bomb-boom",
    category: "angry",
    label: "Dhamaka",
    shortTag: "BOOM!",
    matchBanner: "💣 DHAMAKA MATCH!",
    accentHex: "#E11D48",
    secondaryHex: "#FDE047",
    glowRgba: "rgba(225,29,72,0.88)",
    effectStyle: "spark",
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
    subtitle: "Chiseled bronze laurel wreath & twin amber embers",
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
    name: "Silver Falcon Wings",
    subtitle: "Sculpted falcon wing blades & platinum tiara jewel",
    primaryHex: "#CBD5E1",
    secondaryHex: "#FFFFFF",
    accentHex: "#64748B",
    glowRgba: "rgba(203,213,225,0.62)",
    ringGradient: "conic-gradient(from 0deg, #334155, #E2E8F0, #FFFFFF, #94A3B8, #334155)",
  },
  {
    id: "emerald-lotus",
    minLevel: 10,
    rangeLabel: "Lv.10–19",
    name: "Emerald Lotus Diadem",
    subtitle: "Dual jade lotus petals, golden filigree & emerald crown",
    primaryHex: "#10B981",
    secondaryHex: "#A7F3D0",
    accentHex: "#FDE047",
    glowRgba: "rgba(16,185,129,0.68)",
    ringGradient: "conic-gradient(from 0deg, #064E3B, #10B981, #FDE047, #34D399, #064E3B)",
  },
  {
    id: "sapphire-crown",
    minLevel: 20,
    rangeLabel: "Lv.20–29",
    name: "Sapphire Sovereign Crown",
    subtitle: "Swept royal sapphire wings, star runes & 3-spire gold crown",
    primaryHex: "#3B82F6",
    secondaryHex: "#93C5FD",
    accentHex: "#FCD34D",
    glowRgba: "rgba(59,130,246,0.74)",
    ringGradient: "conic-gradient(from 0deg, #1E3A8A, #38BDF8, #FEF08A, #2563EB, #1E3A8A)",
  },
  {
    id: "ruby-phoenix",
    minLevel: 30,
    rangeLabel: "Lv.30–39",
    name: "Ruby Phoenix Majesty",
    subtitle: "Blazing layered phoenix fire wings & crimson-gold crest",
    primaryHex: "#F43F5E",
    secondaryHex: "#FDA4AF",
    accentHex: "#F59E0B",
    glowRgba: "rgba(244,63,94,0.8)",
    ringGradient: "conic-gradient(from 0deg, #881337, #FB7185, #FDE047, #EA580C, #881337)",
  },
  {
    id: "amethyst-nebula",
    minLevel: 40,
    rangeLabel: "Lv.40–49",
    name: "Amethyst Imperial Crown",
    subtitle: "Twin counter-rotating starlight rings & imperial baroque plumes",
    primaryHex: "#A855F7",
    secondaryHex: "#F0ABFC",
    accentHex: "#FACC15",
    glowRgba: "rgba(168,85,247,0.84)",
    ringGradient: "conic-gradient(from 0deg, #3B0764, #C084FC, #F472B6, #FDE047, #3B0764)",
  },
  {
    id: "sovereign-gold",
    minLevel: 50,
    rangeLabel: "Lv.50–74",
    name: "Sovereign 24K Sunburst",
    subtitle: "Radiant 24K sunburst wings, orbiting gems & 5-jewel emperor crown",
    primaryHex: "#EAB308",
    secondaryHex: "#FEF08A",
    accentHex: "#F97316",
    glowRgba: "rgba(234,179,8,0.92)",
    ringGradient: "conic-gradient(from 0deg, #713F12, #FACC15, #FFFFFF, #F59E0B, #B45309, #713F12)",
  },
  {
    id: "mythic-diamond",
    minLevel: 75,
    rangeLabel: "Lv.75+",
    name: "Mythic Crystal Celestial",
    subtitle: "Multi-prism diamond wings, dual orbital crystal rings & floating diadem",
    primaryHex: "#38BDF8",
    secondaryHex: "#E0F2FE",
    accentHex: "#FDE047",
    glowRgba: "rgba(56,189,248,0.96)",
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
  roomTheme: PartyRoomThemeSpec;
  unlockedThemeHere: PartyRoomThemeSpec | null;
  perks: string[];
  unlockNote: string;
  maintenanceNote: string;
}

export function getPartyLevelRuleRow(level: number): PartyLevelRuleRow {
  const lv = Math.max(1, Math.min(120, Math.floor(level)));
  const xpRequired = getXpThresholdForLevel(lv);
  const xpFromPrev = lv <= 1 ? 0 : xpRequired - getXpThresholdForLevel(lv - 1);
  const levelMeta = calculatePartyLevel(xpRequired);
  const entryBadge = getPartyEntryBadge(lv);
  const profileFrame = getPartyProfileFrame(lv);
  const chatBubble = getPartyChatBubble(lv);
  const unlockedThemeHere = PARTY_ROOM_THEMES.find((t) => t.minLevel === lv) || null;
  let roomTheme = PARTY_ROOM_THEMES[0];
  for (let i = PARTY_ROOM_THEMES.length - 1; i >= 0; i--) {
    if (lv >= PARTY_ROOM_THEMES[i].minLevel) {
      roomTheme = PARTY_ROOM_THEMES[i];
      break;
    }
  }

  const unlocks: string[] = [];
  const perks: string[] = [];
  if (lv === 1) {
    unlocks.push("Bronze Crest", "Royal Bronze Frame", "Scooter Entry", "Bronze Bubble", "Royal Velvet Gold BG");
    perks.push("Audio Party Mic & Live Chat", "Starter Royal Velvet Gold room background");
  } else {
    if (profileFrame.minLevel === lv) {
      unlocks.push(`Frame: ${profileFrame.name}`);
      perks.push(`Animated DP Frame: ${profileFrame.name}`);
    }
    if (entryBadge.minLevel === lv) {
      unlocks.push(`Vehicle: ${entryBadge.vehicleName}`);
      perks.push(`Entry Ride: ${entryBadge.vehicleName} + ${entryBadge.domeLabel}`);
    }
    if (chatBubble.minLevel === lv) {
      unlocks.push(`Bubble: ${chatBubble.name}`);
      perks.push(`Styled Chat Bubble: ${chatBubble.name}`);
    }
    if (unlockedThemeHere) {
      unlocks.push(`BG: ${unlockedThemeHere.name}`);
      perks.push(`Room Background: ${unlockedThemeHere.name}`);
    }
    if (lv === 10) perks.push("Grand Entrance animated room banner");
    if (lv === 30) perks.push("VIP Phoenix room spotlight halo");
    if (lv === 50) perks.push("Emperor Priority Grand Entrance & 24K aura");
    if (lv === 75) perks.push("Mythic Celestial full-room diamond spotlight");
    if (lv === 100) perks.push("Legend Sovereign Crown prestige badge");
    if ([5, 10, 20, 35, 50, 75].includes(lv)) unlocks.push(`3D Crest: ${levelMeta.badgeTitle}`);
  }
  const maintenanceNote =
    lv >= 75
      ? "Mythic Wealth Crown · Full-room Celestial spotlight & top prestige"
      : lv >= 50
        ? "Emperor Wealth Tier · Priority Grand Entrance & 24K animated aura"
        : lv >= 30
          ? "VIP Wealth Tier · Sweeping room spotlight & Phoenix/Carriage showcase"
          : lv >= 10
            ? "Royal Wealth Tier · Grand Entrance unlocked & high-prestige ranks"
            : "Starter Wealth Tier · Send or receive gifts in live rooms to build Wealth XP";

  return {
    level: lv,
    xpRequired,
    xpFromPrev,
    levelMeta,
    entryBadge,
    profileFrame,
    chatBubble,
    roomTheme,
    unlockedThemeHere,
    perks,
    unlockNote: unlocks.length > 0 ? unlocks.join(" • ") : `Wealth Lv.${lv} Rank`,
    maintenanceNote,
  };
}

export const PARTY_LEVEL_RULE_MILESTONES: PartyLevelRuleRow[] = [
  1, 5, 10, 15, 20, 30, 35, 40, 50, 60, 75, 100,
].map((lv) => getPartyLevelRuleRow(lv));

export function getNextPrivilegeMilestone(rawLevel: number): PartyLevelRuleRow | null {
  const lv = Math.max(1, Math.floor(Number(rawLevel || 1)));
  return PARTY_LEVEL_RULE_MILESTONES.find((row) => row.level > lv) || null;
}


