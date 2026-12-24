import type {
  PartyCurrencyConfig,
  PartyGiftCatalogItem,
  PartyRechargePackTemplate,
  PartyServiceSettings,
  PartyWithdrawalScheduleStatus,
} from "../types/party";

export const PARTY_ROOM_TAG_OPTIONS = [
  "Music",
  "Chill",
  "PK Battle",
  "Talent",
  "Games",
  "Agency",
] as const;

export const PARTY_WALLET_CONFIG = {
  coinName: "Udan Coins",
  coinShortName: "Coins",
  diamondName: "Royal Diamonds",
  diamondShortName: "Diamonds",
  diamondRatioPerCoin: 0.75, // 75% to Host/Recipient
  hostDiamondSharePct: 0.75,
  platformBaseProfitPct: 0.25, // 25% platform share (split with Agent when Agent Program launches)
  agentProgramEnabled: true,
  defaultCoinInrPer1000: 100, // Rs 100 per 1,000 Udan Coins
  defaultDiamondInrPer1000: 75, // Rs 75 per 1,000 Royal Diamonds
  agentLevelCommissionRates: {
    1: 0.04, // Agent Lv.1 -> 4%
    2: 0.06, // Agent Lv.2 -> 6%
    3: 0.08, // Agent Lv.3 -> 8%
    4: 0.1, // Agent Lv.4 -> 10%
  } as Record<number, number>,
  minWithdrawalDiamonds: 1000,
  hostDiamondToCoinPct: 0.8, // Host: 1,000 Royal Diamonds -> 800 Udan Coins (80%)
  agentDiamondToCoinPct: 0.9, // Authorized Agent: 1,000 Royal Diamonds -> 900 Udan Coins (90%)
  minDiamondConvert: 100,
  minAgentCoinSell: 100,
  withdrawalScheduleDays: "Every Monday & Wednesday (IST)",
  trialSeedCoinsForAdmin: 500000,
  rechargeWhatsappNumber: "19295909344",
  rechargeWhatsappDisplay: "+1 9295909344",
  priceNotice:
    "1,000 Udan Coins = ₹100 · 1,000 Royal Diamonds = ₹75 · Recharge via WhatsApp (+1 9295909344) · Host earns 75% Royal Diamonds.",
} as const;

export const DEFAULT_PARTY_SERVICE_SETTINGS: PartyServiceSettings = {
  walletServiceEnabled: true,
  giftingServiceEnabled: true,
  gameWalletServiceEnabled: true,
};

export const DEFAULT_PARTY_CURRENCY_CONFIG: PartyCurrencyConfig = {
  coinInrPer1000: PARTY_WALLET_CONFIG.defaultCoinInrPer1000,
  diamondInrPer1000: PARTY_WALLET_CONFIG.defaultDiamondInrPer1000,
  agentProgramEnabled: PARTY_WALLET_CONFIG.agentProgramEnabled,
};

export const HOST_WEEKLY_TASK_TARGET_MINUTES = 480; // 8 hours live per week (Mon-Sun IST)
export const HOST_WEEKLY_TASK_REWARD_DIAMONDS = 3000;
export const ROLLING_AGENCY_CYCLE_DAYS = 15; // Rolling last 15 calendar days (today + previous 14 IST days)

export interface AgentAutoUpgradeTier {
  level: 1 | 2 | 3 | 4;
  tierName: string;
  ratePct: number;
  minWeeklyDiamonds: number; // Minimum rolling 15-day host Diamonds required for this tier
  platformNetProfitPct: number;
}

/**
 * Profit-safe Agent Commission Auto-Upgrade Schedule (Rolling Last 15 Days IST):
 * Host always keeps 75% Royal Diamonds.
 * Platform base gross margin is 25% -> Agent commission (4%-10%) comes out of platform pool.
 * Net Platform profit is ALWAYS strictly positive: 21% / 19% / 17% / 15%!
 */
export const AGENT_AUTO_UPGRADE_TIERS: readonly AgentAutoUpgradeTier[] = [
  { level: 1, tierName: "Starter Agent", ratePct: 0.04, minWeeklyDiamonds: 0, platformNetProfitPct: 0.21 },
  { level: 2, tierName: "Silver Agency", ratePct: 0.06, minWeeklyDiamonds: 50_000, platformNetProfitPct: 0.19 },
  { level: 3, tierName: "Gold Agency", ratePct: 0.08, minWeeklyDiamonds: 150_000, platformNetProfitPct: 0.17 },
  { level: 4, tierName: "Royal Diamond", ratePct: 0.1, minWeeklyDiamonds: 400_000, platformNetProfitPct: 0.15 },
] as const;

const IST_DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const SHORT_MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function getRolling15dDateKeys(
  todayKey: string,
  days: number = ROLLING_AGENCY_CYCLE_DAYS
): string[] {
  const safeDays = Math.max(1, Math.round(days));
  const endMs = IST_DATE_KEY_RE.test(todayKey)
    ? Date.parse(`${todayKey}T00:00:00.000Z`)
    : Date.now() + 5.5 * 60 * 60 * 1000;
  const baseMs = Number.isNaN(endMs) ? Date.now() + 5.5 * 60 * 60 * 1000 : endMs;
  const keys: string[] = [];
  for (let offset = safeDays - 1; offset >= 0; offset -= 1) {
    keys.push(new Date(baseMs - offset * 86_400_000).toISOString().slice(0, 10));
  }
  return keys;
}

export function getRolling15dLabel(
  todayKey: string,
  days: number = ROLLING_AGENCY_CYCLE_DAYS
): string {
  const keys = getRolling15dDateKeys(todayKey, days);
  const startKey = keys[0];
  const endKey = keys[keys.length - 1];
  const s = new Date(Date.parse(`${startKey}T00:00:00.000Z`));
  const e = new Date(Date.parse(`${endKey}T00:00:00.000Z`));
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) {
    return `Last ${days} Days`;
  }
  return `${s.getUTCDate()} ${SHORT_MONTH_NAMES[s.getUTCMonth()]} – ${e.getUTCDate()} ${SHORT_MONTH_NAMES[e.getUTCMonth()]}`;
}

export function pruneRolling15dStats(
  raw: Record<string, { d?: number; c?: number; m?: number }> | undefined | null,
  todayKey: string,
  days: number = ROLLING_AGENCY_CYCLE_DAYS
): {
  stats: Record<string, { d: number; c: number; m?: number }>;
  changed: boolean;
} {
  if (!raw || typeof raw !== "object") {
    return { stats: {}, changed: false };
  }
  const allowed = new Set(getRolling15dDateKeys(todayKey, days));
  const stats: Record<string, { d: number; c: number; m?: number }> = {};
  let changed = false;
  for (const [k, v] of Object.entries(raw)) {
    if (!allowed.has(k) || !v || typeof v !== "object") {
      changed = true;
      continue;
    }
    const d = Math.max(0, Math.round(Number(v.d || 0)));
    const c = Math.max(0, Math.round(Number(v.c || 0)));
    const m = Math.max(0, Math.round(Number(v.m || 0)));
    if (d === 0 && c === 0 && m === 0) {
      changed = true;
      continue;
    }
    stats[k] = m > 0 ? { d, c, m } : { d, c };
  }
  return { stats, changed };
}

export function sumRolling15dStats(
  raw: Record<string, { d?: number; c?: number; m?: number }> | undefined | null,
  todayKey: string,
  days: number = ROLLING_AGENCY_CYCLE_DAYS
): {
  diamonds: number;
  commissionDiamonds: number;
  liveMinutes: number;
} {
  if (!raw || typeof raw !== "object") {
    return { diamonds: 0, commissionDiamonds: 0, liveMinutes: 0 };
  }
  const allowed = new Set(getRolling15dDateKeys(todayKey, days));
  let diamonds = 0;
  let commissionDiamonds = 0;
  let liveMinutes = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (!allowed.has(k) || !v || typeof v !== "object") continue;
    diamonds += Math.max(0, Math.round(Number(v.d || 0)));
    commissionDiamonds += Math.max(0, Math.round(Number(v.c || 0)));
    liveMinutes += Math.max(0, Math.round(Number(v.m || 0)));
  }
  return { diamonds, commissionDiamonds, liveMinutes };
}

export function computeAgentTierFor15dDiamonds(rolling15dDiamonds: number): {
  level: 1 | 2 | 3 | 4;
  tierName: string;
  ratePct: number;
  platformNetProfitPct: number;
  rolling15dDiamonds: number;
  weeklyDiamonds: number;
  nextLevel: 2 | 3 | 4 | null;
  nextTierName: string | null;
  nextLevelPct: number | null;
  nextLevelMinDiamonds: number | null;
  remainingDiamonds: number;
  progressPct: number;
} {
  const clean = Math.max(0, Math.round(Number(rolling15dDiamonds || 0)));
  let active = AGENT_AUTO_UPGRADE_TIERS[0];
  for (const tier of AGENT_AUTO_UPGRADE_TIERS) {
    if (clean >= tier.minWeeklyDiamonds) {
      active = tier;
    }
  }
  const nextTier = AGENT_AUTO_UPGRADE_TIERS.find((t) => t.level === active.level + 1) || null;
  if (!nextTier) {
    return {
      level: active.level,
      tierName: active.tierName,
      ratePct: active.ratePct,
      platformNetProfitPct: active.platformNetProfitPct,
      rolling15dDiamonds: clean,
      weeklyDiamonds: clean,
      nextLevel: null,
      nextTierName: null,
      nextLevelPct: null,
      nextLevelMinDiamonds: null,
      remainingDiamonds: 0,
      progressPct: 100,
    };
  }
  const span = Math.max(1, nextTier.minWeeklyDiamonds - active.minWeeklyDiamonds);
  const progressPct = Math.max(
    0,
    Math.min(100, Math.round(((clean - active.minWeeklyDiamonds) / span) * 100))
  );
  return {
    level: active.level,
    tierName: active.tierName,
    ratePct: active.ratePct,
    platformNetProfitPct: active.platformNetProfitPct,
    rolling15dDiamonds: clean,
    weeklyDiamonds: clean,
    nextLevel: nextTier.level as 2 | 3 | 4,
    nextTierName: nextTier.tierName,
    nextLevelPct: nextTier.ratePct,
    nextLevelMinDiamonds: nextTier.minWeeklyDiamonds,
    remainingDiamonds: Math.max(0, nextTier.minWeeklyDiamonds - clean),
    progressPct,
  };
}

export function computeAgentTierForWeeklyDiamonds(rolling15dDiamonds: number) {
  return computeAgentTierFor15dDiamonds(rolling15dDiamonds);
}

export function getAgentCommissionPctForLevel(agentLevel?: number): number {
  const lv = Math.max(0, Math.min(4, Math.round(Number(agentLevel || 0))));
  if (lv <= 0) return 0;
  return PARTY_WALLET_CONFIG.agentLevelCommissionRates[lv] || 0.04;
}

export function generateAgentCodeFromPartyId(partyId: string): string {
  const digits = String(partyId || "")
    .toUpperCase()
    .replace(/[^0-9]/g, "");
  return digits ? `AG-${digits}` : `AG-${String(partyId || "").toUpperCase().replace(/[^A-Z0-9]/g, "")}`;
}

export function normalizeAgentCodeOrIdInput(raw: string): string {
  const cleaned = String(raw || "").trim().toUpperCase();
  if (!cleaned) return "";
  if (cleaned.startsWith("AG-")) return cleaned;
  if (/^AG\d+$/.test(cleaned)) return `AG-${cleaned.slice(2)}`;
  if (cleaned.startsWith("TP-")) return cleaned;
  if (/^\d{4,}$/.test(cleaned)) return cleaned;
  return cleaned;
}

export function computeDiamondToCoinConversion(
  diamonds: number,
  isAgent: boolean
): {
  diamonds: number;
  coinsOut: number;
  ratePct: number;
  rateLabel: string;
} {
  const cleanDiamonds = Math.max(0, Math.floor(Number(diamonds || 0)));
  const ratePct = isAgent
    ? PARTY_WALLET_CONFIG.agentDiamondToCoinPct
    : PARTY_WALLET_CONFIG.hostDiamondToCoinPct;
  const coinsOut = Math.floor(cleanDiamonds * ratePct);
  const rateLabel = isAgent
    ? "Agent Rate (90% · 1,000 Dia → 900 Coins)"
    : "Host Rate (80% · 1,000 Dia → 800 Coins)";
  return {
    diamonds: cleanDiamonds,
    coinsOut,
    ratePct,
    rateLabel,
  };
}

export function formatDiamondsInrValue(
  diamonds: number,
  diamondInrPer1000: number = PARTY_WALLET_CONFIG.defaultDiamondInrPer1000
): string {
  const cleanDiamonds = Math.max(0, Number(diamonds || 0));
  const rate = Math.max(1, Number(diamondInrPer1000 || PARTY_WALLET_CONFIG.defaultDiamondInrPer1000));
  const inr = Math.round(((cleanDiamonds / 1000) * rate) * 100) / 100;
  return `₹${inr.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

/**
 * Checks whether today in Asia/Kolkata (IST) is Monday or Wednesday for Host withdrawals.
 */
export function getWithdrawalScheduleStatus(nowMs = Date.now()): PartyWithdrawalScheduleStatus {
  const istMs = nowMs + 5.5 * 60 * 60 * 1000;
  const istDate = new Date(istMs);
  const dow = istDate.getUTCDay(); // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  const dayNames = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const currentIstDayName = dayNames[dow] || "Monday";
  const isOpenToday = dow === 1 || dow === 3;

  let nextWindowLabel = "Open Today (IST)";
  if (!isOpenToday) {
    if (dow === 0) nextWindowLabel = "Opens Tomorrow (Monday IST)";
    else if (dow === 2) nextWindowLabel = "Opens Tomorrow (Wednesday IST)";
    else nextWindowLabel = "Opens Next Monday (IST)";
  }

  return {
    isOpenToday,
    currentIstDayName,
    allowedDaysLabel: PARTY_WALLET_CONFIG.withdrawalScheduleDays,
    nextWindowLabel,
  };
}

export function computeGiftRevenueSplit(
  totalCoins: number,
  opts?: {
    agentProgramEnabled?: boolean;
    hasConnectedAgent?: boolean;
    agentLevel?: number;
    agentCommissionPct?: number;
  }
): {
  hostDiamonds: number;
  hostSharePct: number;
  agentCommissionCoins: number;
  agentCommissionPct: number;
  platformProfitCoins: number;
} {
  const cleanCoins = Math.max(0, Math.round(totalCoins));
  const hostSharePct = PARTY_WALLET_CONFIG.hostDiamondSharePct;
  const hostDiamonds = Math.floor(cleanCoins * hostSharePct);
  const agentLive =
    typeof opts?.agentProgramEnabled === "boolean"
      ? opts.agentProgramEnabled
      : PARTY_WALLET_CONFIG.agentProgramEnabled;

  let agentCommissionPct = 0;
  if (agentLive && opts?.hasConnectedAgent) {
    if (typeof opts.agentCommissionPct === "number" && opts.agentCommissionPct > 0) {
      agentCommissionPct = Math.min(0.2, opts.agentCommissionPct);
    } else if (opts.agentLevel && PARTY_WALLET_CONFIG.agentLevelCommissionRates[opts.agentLevel]) {
      agentCommissionPct = PARTY_WALLET_CONFIG.agentLevelCommissionRates[opts.agentLevel];
    } else {
      agentCommissionPct = PARTY_WALLET_CONFIG.agentLevelCommissionRates[1];
    }
  }

  const agentCommissionCoins =
    agentCommissionPct > 0 ? Math.floor(cleanCoins * agentCommissionPct) : 0;
  const platformProfitCoins = Math.max(0, cleanCoins - hostDiamonds - agentCommissionCoins);

  return {
    hostDiamonds,
    hostSharePct,
    agentCommissionCoins,
    agentCommissionPct,
    platformProfitCoins,
  };
}

const BASE_PACK_DEFINITIONS: ReadonlyArray<{
  id: string;
  title: string;
  coins: number;
  bonusLabel: string;
  popular?: boolean;
}> = [
  {
    id: "pack-starter-1k",
    title: "Starter Pouch",
    coins: 1000,
    bonusLabel: "1K Coins Pack",
  },
  {
    id: "pack-silver-5k",
    title: "Silver Chest",
    coins: 5000,
    bonusLabel: "Popular Choice",
    popular: true,
  },
  {
    id: "pack-gold-15k",
    title: "Gold Vault",
    coins: 15000,
    bonusLabel: "Live Supporter",
  },
  {
    id: "pack-ruby-50k",
    title: "Ruby Reserve",
    coins: 50000,
    bonusLabel: "VIP Gifter",
    popular: true,
  },
  {
    id: "pack-diamond-150k",
    title: "Royal Treasury",
    coins: 150000,
    bonusLabel: "High Roller",
  },
  {
    id: "pack-sovereign-500k",
    title: "Sovereign Crown",
    coins: 500000,
    bonusLabel: "Grand Patron",
  },
];

export function buildDynamicRechargePacks(
  coinInrPer1000: number = PARTY_WALLET_CONFIG.defaultCoinInrPer1000
): PartyRechargePackTemplate[] {
  const rate = Math.max(1, Number(coinInrPer1000 || PARTY_WALLET_CONFIG.defaultCoinInrPer1000));
  return BASE_PACK_DEFINITIONS.map((pack) => {
    const inr = Math.round((pack.coins / 1000) * rate);
    return {
      ...pack,
      priceLabel: `₹${inr.toLocaleString("en-IN")}`,
    };
  });
}

export const PARTY_RECHARGE_PACKS: readonly PartyRechargePackTemplate[] =
  buildDynamicRechargePacks(PARTY_WALLET_CONFIG.defaultCoinInrPer1000);

export function buildWhatsappRechargeUrl(params: {
  userName: string;
  partyId: string;
  email?: string;
  currentCoins?: number;
  pack?: PartyRechargePackTemplate | null;
}): string {
  const cleanName = String(params.userName || "Creator").trim() || "Creator";
  const cleanId = String(params.partyId || "").trim();
  const cleanEmail = String(params.email || "").trim() || "Google Sign-In";
  const currentCoins = Math.max(0, Math.round(Number(params.currentCoins || 0)));
  const lines = [
    "Hello TEAM PARTY Official Desk,",
    "I want to recharge Udan Coins in my wallet:",
    `• Name: ${cleanName}`,
    `• Team Party ID: ${cleanId}`,
    `• Gmail / Email: ${cleanEmail}`,
    `• Current Wallet Balance: ${currentCoins.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.coinName}`,
  ];
  if (params.pack) {
    lines.push(
      `• Selected Pack: ${params.pack.title} (${params.pack.coins.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.coinName})`,
      `• Pack Amount: ${params.pack.priceLabel}`
    );
  } else {
    lines.push("• Request: Custom Udan Coins Top-Up");
  }
  lines.push("Please confirm payment details so coins can be credited to my ID.");
  return `https://wa.me/${PARTY_WALLET_CONFIG.rechargeWhatsappNumber}?text=${encodeURIComponent(
    lines.join("\n")
  )}`;
}

export const PARTY_GIFT_CATALOG: readonly PartyGiftCatalogItem[] = [
  // ---- Mood & Emotions (Realistic Sad, Angry, Sorry, Jealous) ----
  {
    id: "pout-sorry",
    name: "Sorry Pout",
    coins: 29,
    tier: "classic",
    category: "mood",
    effectId: "pout_sorry",
    durationMs: 10000,
    accentHex: "#F472B6",
    subtitle: "Cute apology blush & tear",
  },
  {
    id: "sad-rain",
    name: "Rainy Tears",
    coins: 49,
    tier: "classic",
    category: "mood",
    effectId: "sad_rain",
    durationMs: 10500,
    accentHex: "#38BDF8",
    subtitle: "Slow rain & falling tears",
  },
  {
    id: "broken-heart",
    name: "Broken Heart",
    coins: 99,
    tier: "classic",
    category: "mood",
    effectId: "broken_heart",
    durationMs: 11000,
    accentHex: "#64748B",
    subtitle: "Shattered heart dusk storm",
  },
  {
    id: "tears-pillow",
    name: "Cry On Me",
    coins: 199,
    tier: "classic",
    category: "mood",
    effectId: "tears_pillow",
    durationMs: 11500,
    accentHex: "#0EA5E9",
    subtitle: "Midnight rain & misty glow",
  },
  {
    id: "angry-storm",
    name: "Angry Thunder",
    coins: 299,
    tier: "classic",
    category: "mood",
    effectId: "angry_storm",
    durationMs: 12000,
    accentHex: "#EF4444",
    subtitle: "Lightning rage & shake FX",
  },
  {
    id: "jealous-fire",
    name: "Jealous Fire",
    coins: 599,
    tier: "luxury",
    category: "mood",
    effectId: "jealous_fire",
    durationMs: 12500,
    accentHex: "#F97316",
    subtitle: "Blazing flame & thunder",
  },

  // ---- Kissing & Hug / Affection ----
  {
    id: "couple-blush",
    name: "Shy Blush",
    coins: 19,
    tier: "classic",
    category: "affection",
    effectId: "couple_blush",
    durationMs: 10000,
    accentHex: "#FB7185",
    subtitle: "Rosy cheeks & tiny hearts",
  },
  {
    id: "heartbeat-pair",
    name: "Twin Heartbeat",
    coins: 79,
    tier: "classic",
    category: "affection",
    effectId: "heartbeat_pair",
    durationMs: 10800,
    accentHex: "#E11D48",
    subtitle: "Synced couple pulse glow",
  },
  {
    id: "flying-lips",
    name: "Flying Kiss",
    coins: 149,
    tier: "classic",
    category: "affection",
    effectId: "flying_lips",
    durationMs: 11200,
    accentHex: "#F43F5E",
    subtitle: "Lip-print kisses across screen",
  },
  {
    id: "sweet-kiss",
    name: "Passionate Kiss",
    coins: 399,
    tier: "classic",
    category: "affection",
    effectId: "sweet_kiss",
    durationMs: 12000,
    accentHex: "#BE123C",
    subtitle: "Silk crimson kiss shower",
  },
  {
    id: "warm-hug",
    name: "Tight Hug",
    coins: 699,
    tier: "luxury",
    category: "affection",
    effectId: "warm_hug",
    durationMs: 12500,
    accentHex: "#EC4899",
    subtitle: "Golden embrace couple halo",
  },
  {
    id: "forehead-kiss",
    name: "Forehead Kiss",
    coins: 1299,
    tier: "luxury",
    category: "affection",
    effectId: "forehead_kiss",
    durationMs: 13000,
    accentHex: "#DB2777",
    subtitle: "Soft moonlight tender kiss",
  },

  // ---- Romantic Couple Moments ----
  {
    id: "rose-shower",
    name: "Rose Rain",
    coins: 499,
    tier: "classic",
    category: "romantic",
    effectId: "rose_shower",
    durationMs: 12000,
    accentHex: "#E11D48",
    subtitle: "Deep velvet rose petal rain",
  },
  {
    id: "love-letter",
    name: "Love Letter",
    coins: 999,
    tier: "luxury",
    category: "romantic",
    effectId: "love_letter",
    durationMs: 12800,
    accentHex: "#F43F5E",
    subtitle: "Wax-sealed floating confession",
  },
  {
    id: "promise-ring",
    name: "Promise Ring",
    coins: 2499,
    tier: "luxury",
    category: "romantic",
    effectId: "promise_ring",
    durationMs: 13500,
    accentHex: "#38BDF8",
    subtitle: "Diamond solitaire vow burst",
  },
  {
    id: "candle-dinner",
    name: "Candlelight Date",
    coins: 4999,
    tier: "luxury",
    category: "romantic",
    effectId: "candle_dinner",
    durationMs: 13800,
    accentHex: "#F59E0B",
    subtitle: "Golden rooftop romantic glow",
  },
  {
    id: "couple-swing",
    name: "Moonlight Swing",
    coins: 8888,
    tier: "royal",
    category: "romantic",
    effectId: "couple_swing",
    durationMs: 14000,
    accentHex: "#A855F7",
    subtitle: "Starlit couple fantasy aura",
  },

  // ---- Royal Couple Luxury Premieres ----
  {
    id: "honeymoon-yacht",
    name: "Honeymoon Yacht",
    coins: 19999,
    tier: "royal",
    category: "royal",
    effectId: "honeymoon_yacht",
    durationMs: 14500,
    accentHex: "#0EA5E9",
    subtitle: "Sunset ocean couple cruise",
  },
  {
    id: "proposal-fireworks",
    name: "Sky Proposal",
    coins: 39999,
    tier: "royal",
    category: "royal",
    effectId: "proposal_fireworks",
    durationMs: 14800,
    accentHex: "#F43F5E",
    subtitle: "Grand heart fireworks show",
  },
  {
    id: "royal-wedding-palace",
    name: "Wedding Palace",
    coins: 99999,
    tier: "royal",
    category: "royal",
    effectId: "royal_wedding_palace",
    durationMs: 15000,
    accentHex: "#F59E0B",
    subtitle: "Supreme royal couple finale",
  },
] as const;

export function getPartyGiftById(giftId: string): PartyGiftCatalogItem | undefined {
  return PARTY_GIFT_CATALOG.find((g) => g.id === giftId);
}

export function getRechargePackById(packId: string): PartyRechargePackTemplate | undefined {
  return PARTY_RECHARGE_PACKS.find((p) => p.id === packId);
}
