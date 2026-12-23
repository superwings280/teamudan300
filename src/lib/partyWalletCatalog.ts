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
  {
    id: "lucky-clover",
    name: "Lucky Clover",
    coins: 10,
    tier: "classic",
    category: "classic",
    effectId: "lucky_clover",
    durationMs: 2400,
    accentHex: "#10B981",
    subtitle: "Emerald good luck charm",
  },
  {
    id: "heart-pop",
    name: "Sweet Heart",
    coins: 25,
    tier: "classic",
    category: "romance",
    effectId: "heart_pop",
    durationMs: 2500,
    accentHex: "#F43F5E",
    subtitle: "Warm glowing love pop",
  },
  {
    id: "rose-bouquet",
    name: "Velvet Rose",
    coins: 50,
    tier: "classic",
    category: "romance",
    effectId: "rose_petals",
    durationMs: 2900,
    accentHex: "#E11D48",
    subtitle: "Crimson petal shower",
  },
  {
    id: "neon-mic",
    name: "Golden Mic",
    coins: 99,
    tier: "classic",
    category: "classic",
    effectId: "neon_mic",
    durationMs: 2800,
    accentHex: "#F59E0B",
    subtitle: "Stage star spotlight",
  },
  {
    id: "champagne-toast",
    name: "Champagne",
    coins: 199,
    tier: "classic",
    category: "classic",
    effectId: "champagne_toast",
    durationMs: 3000,
    accentHex: "#D97706",
    subtitle: "Golden fizz celebration",
  },
  {
    id: "crystal-perfume",
    name: "Crystal Perfume",
    coins: 299,
    tier: "classic",
    category: "romance",
    effectId: "crystal_perfume",
    durationMs: 3200,
    accentHex: "#8B5CF6",
    subtitle: "Sparkling crystal mist",
  },
  {
    id: "velvet-teddy",
    name: "Love Teddy",
    coins: 499,
    tier: "classic",
    category: "romance",
    effectId: "velvet_teddy",
    durationMs: 3300,
    accentHex: "#EC4899",
    subtitle: "Plush heart cuddle",
  },
  {
    id: "firework-burst",
    name: "Star Firework",
    coins: 799,
    tier: "luxury",
    category: "classic",
    effectId: "firework_burst",
    durationMs: 3600,
    accentHex: "#F97316",
    subtitle: "Skyburst celebration",
  },
  {
    id: "diamond-ring",
    name: "Solitaire Ring",
    coins: 999,
    tier: "luxury",
    category: "romance",
    effectId: "solitaire_ring",
    durationMs: 3800,
    accentHex: "#0284C7",
    subtitle: "Brilliant platinum sparkle",
  },
  {
    id: "royal-scepter",
    name: "Royal Scepter",
    coins: 1999,
    tier: "luxury",
    category: "luxury",
    effectId: "royal_scepter",
    durationMs: 4000,
    accentHex: "#B45309",
    subtitle: "Ruby-crowned authority",
  },
  {
    id: "royal-tiara",
    name: "Empress Crown",
    coins: 2500,
    tier: "luxury",
    category: "luxury",
    effectId: "empress_crown",
    durationMs: 4200,
    accentHex: "#D97706",
    subtitle: "24K coronation halo",
  },
  {
    id: "diamond-chandelier",
    name: "Crystal Gala",
    coins: 3999,
    tier: "luxury",
    category: "luxury",
    effectId: "diamond_chandelier",
    durationMs: 4400,
    accentHex: "#38BDF8",
    subtitle: "Diamond chandelier rain",
  },
  {
    id: "neon-supercar",
    name: "Golden Supercar",
    coins: 5999,
    tier: "royal",
    category: "luxury",
    effectId: "golden_supercar",
    durationMs: 5000,
    accentHex: "#EA580C",
    subtitle: "Full-screen turbo drift",
  },
  {
    id: "luxury-yacht",
    name: "Royal Yacht",
    coins: 8888,
    tier: "royal",
    category: "luxury",
    effectId: "luxury_yacht",
    durationMs: 5200,
    accentHex: "#0EA5E9",
    subtitle: "Oceanic diamond cruise",
  },
  {
    id: "private-jet",
    name: "Royal Private Jet",
    coins: 12999,
    tier: "royal",
    category: "royal",
    effectId: "private_jet",
    durationMs: 5400,
    accentHex: "#0F766E",
    subtitle: "Supersonic gold flyby",
  },
  {
    id: "royal-throne",
    name: "Emperor Throne",
    coins: 19999,
    tier: "royal",
    category: "royal",
    effectId: "royal_throne",
    durationMs: 5600,
    accentHex: "#CA8A04",
    subtitle: "Sovereign gold majesty",
  },
  {
    id: "imperial-phoenix",
    name: "Imperial Phoenix",
    coins: 24999,
    tier: "royal",
    category: "royal",
    effectId: "imperial_phoenix",
    durationMs: 5800,
    accentHex: "#DC2626",
    subtitle: "Blazing golden wings",
  },
  {
    id: "cosmic-dragon",
    name: "Cosmic Dragon",
    coins: 34999,
    tier: "royal",
    category: "royal",
    effectId: "cosmic_dragon",
    durationMs: 6000,
    accentHex: "#9333EA",
    subtitle: "Celestial flame roar",
  },
  {
    id: "galaxy-castle",
    name: "Galaxy Castle",
    coins: 49999,
    tier: "royal",
    category: "royal",
    effectId: "galaxy_castle",
    durationMs: 6500,
    accentHex: "#6D28D9",
    subtitle: "Grand celestial fireworks",
  },
  {
    id: "sovereign-universe",
    name: "Universe Crown",
    coins: 99999,
    tier: "royal",
    category: "royal",
    effectId: "sovereign_universe",
    durationMs: 7000,
    accentHex: "#F59E0B",
    subtitle: "Supreme nebula coronation",
  },
] as const;

export function getPartyGiftById(giftId: string): PartyGiftCatalogItem | undefined {
  return PARTY_GIFT_CATALOG.find((g) => g.id === giftId);
}

export function getRechargePackById(packId: string): PartyRechargePackTemplate | undefined {
  return PARTY_RECHARGE_PACKS.find((p) => p.id === packId);
}
