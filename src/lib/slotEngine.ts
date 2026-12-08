import type {
  SlotGameConfig,
  SlotLeaderboardRow,
  SlotMatchedPayline,
  SlotPaylineDef,
  SlotPlayerProfile,
  SlotRankingEntry,
  SlotSymbolId,
  SlotSymbolMeta,
  SlotWinTier,
} from "../types/slot.ts";

export const SLOT_BET_OPTIONS = [
  500,
  1000,
  2500,
  5000,
  10000,
  25000,
  50000,
  100000,
  150000,
  200000,
  240000,
] as const;

export const PROGRESSIVE_JACKPOT_SEED = 250000;
export const LUCKY_DROP_COOLDOWN_MS = 3 * 60 * 1000; // 3 minutes between Lucky Drop bonus chests

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Returns the exact calendar date key (YYYY-MM-DD) in India Standard Time (UTC+05:30).
 */
export function getIstDateKey(nowMs = Date.now()): string {
  const ist = new Date(nowMs + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Returns the exact ISO timestamp of the upcoming 12:00:00 AM IST midnight rollover.
 */
export function getNextIstMidnightIso(nowMs = Date.now()): string {
  const istMs = nowMs + IST_OFFSET_MS;
  const currentIstDayIndex = Math.floor(istMs / DAY_MS);
  const nextMidnightUtcMs = (currentIstDayIndex + 1) * DAY_MS - IST_OFFSET_MS;
  return new Date(nextMidnightUtcMs).toISOString();
}

/**
 * Reef Treasures 8-symbol bioluminescent 3D marine roster for the compact 5x3 (15-box) cabinet.
 * Golden Imperial Koi ("crown") acts as Wild, substituting for any marine symbol.
 * Tuned weights balance frequent satisfying hits with thrilling BIG/MEGA/JACKPOT surges.
 */
export const SLOT_SYMBOLS: SlotSymbolMeta[] = [
  {
    id: "crown",
    name: "Sona Koi (Wild)",
    shortLabel: "Shahi Wild · Jackpot",
    isWild: true,
    payout3: 5.5,
    payout4: 20,
    payout5: 60,
    weight: 9,
    accentHex: "#F5C451",
  },
  {
    id: "diamond",
    name: "Neela Royal Whale",
    shortLabel: "Samundra Raja",
    payout3: 4.2,
    payout4: 15,
    payout5: 42,
    weight: 10,
    accentHex: "#38BDF8",
  },
  {
    id: "mic",
    name: "Moti Seep (Pearl)",
    shortLabel: "Khazana Seep",
    payout3: 3.4,
    payout4: 11,
    payout5: 30,
    weight: 11,
    accentHex: "#F472B6",
  },
  {
    id: "trophy",
    name: "Shahi Seahorse",
    shortLabel: "Rajshahi Ghoda",
    payout3: 2.8,
    payout4: 8,
    payout5: 22,
    weight: 13,
    accentHex: "#FB923C",
  },
  {
    id: "ruby",
    name: "Bijli Marlin",
    shortLabel: "Tez Raftaar",
    payout3: 2.2,
    payout4: 6,
    payout5: 16,
    weight: 14,
    accentHex: "#60A5FA",
  },
  {
    id: "star",
    name: "Laal Starfish",
    shortLabel: "Moti Sitara",
    payout3: 1.8,
    payout4: 4.8,
    payout5: 13,
    weight: 15,
    accentHex: "#FB7185",
  },
  {
    id: "ring",
    name: "Hara Kachhua",
    shortLabel: "Panna Turtle",
    payout3: 1.5,
    payout4: 3.8,
    payout5: 9.5,
    weight: 14,
    accentHex: "#34D399",
  },
  {
    id: "clover",
    name: "Sunehri Angelfish",
    shortLabel: "Sona Machhli",
    payout3: 1.2,
    payout4: 3.0,
    payout5: 7.5,
    weight: 14,
    accentHex: "#FBBF24",
  },
];

export const SLOT_SYMBOL_MAP: Record<SlotSymbolId, SlotSymbolMeta> = SLOT_SYMBOLS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<SlotSymbolId, SlotSymbolMeta>
);

export const SLOT_TOTAL_WEIGHT = SLOT_SYMBOLS.reduce((sum, s) => sum + s.weight, 0);

/**
 * 20 live casino paylines across the 5x3 (15-box) cabinet:
 * Covers all straight lines, V/inverted-V diagonals, zigzag (teda-meda), arches, and step patterns.
 */
export const SLOT_PAYLINES: SlotPaylineDef[] = [
  { id: 1, name: "Beech Sona Line", rows: [1, 1, 1, 1, 1], color: "#FACC15" },
  { id: 2, name: "Upar Seedhi Line", rows: [0, 0, 0, 0, 0], color: "#22D3EE" },
  { id: 3, name: "Neeche Seedhi Line", rows: [2, 2, 2, 2, 2], color: "#34D399" },
  { id: 4, name: "Tirchi V Line", rows: [0, 1, 2, 1, 0], color: "#38BDF8" },
  { id: 5, name: "Ulti V Shikhar", rows: [2, 1, 0, 1, 2], color: "#FB923C" },
  { id: 6, name: "Upar Mehraab", rows: [0, 0, 1, 0, 0], color: "#A78BFA" },
  { id: 7, name: "Neeche Mehraab", rows: [2, 2, 1, 2, 2], color: "#2DD4BF" },
  { id: 8, name: "Moti Jharna", rows: [1, 0, 0, 0, 1], color: "#F59E0B" },
  { id: 9, name: "Sagar Lahar", rows: [1, 2, 2, 2, 1], color: "#F472B6" },
  { id: 10, name: "Teda-Meda Upar", rows: [1, 0, 1, 2, 1], color: "#60A5FA" },
  { id: 11, name: "Teda-Meda Neeche", rows: [1, 2, 1, 0, 1], color: "#C084FC" },
  { id: 12, name: "Upar Zig-Zag", rows: [0, 1, 0, 1, 0], color: "#FDE047" },
  { id: 13, name: "Neeche Zig-Zag", rows: [2, 1, 2, 1, 2], color: "#FB7185" },
  { id: 14, name: "Seedhi Chadhai", rows: [2, 2, 1, 0, 0], color: "#4ADE80" },
  { id: 15, name: "Seedhi Utrai", rows: [0, 0, 1, 2, 2], color: "#38BDF8" },
  { id: 16, name: "Tirchi Lahar Up", rows: [1, 1, 0, 1, 1], color: "#FBBF24" },
  { id: 17, name: "Tirchi Lahar Down", rows: [1, 1, 2, 1, 1], color: "#F472B6" },
  { id: 18, name: "Double Peak M", rows: [2, 0, 1, 0, 2], color: "#22D3EE" },
  { id: 19, name: "Double Valley W", rows: [0, 2, 1, 2, 0], color: "#F59E0B" },
  { id: 20, name: "Shahi Cross Zig-Zag", rows: [0, 1, 1, 1, 2], color: "#E879F9" },
];

export function getIndianWinTierLabel(tier: SlotWinTier): string {
  if (tier === "JACKPOT") return "MAHA JACKPOT";
  if (tier === "MEGA") return "MAHA DHAMAKA";
  if (tier === "BIG") return "BADA DHAMAKA";
  if (tier === "NORMAL") return "SHAANDAAR JEET";
  return "";
}

const HIGH_TIER_SYMBOLS = new Set<SlotSymbolId>(["crown", "diamond", "mic", "trophy"]);

export function pickWeightedSymbol(randomRoll: number): SlotSymbolId {
  let cursor = ((randomRoll % SLOT_TOTAL_WEIGHT) + SLOT_TOTAL_WEIGHT) % SLOT_TOTAL_WEIGHT;
  for (const sym of SLOT_SYMBOLS) {
    if (cursor < sym.weight) {
      return sym.id;
    }
    cursor -= sym.weight;
  }
  return SLOT_SYMBOLS[SLOT_SYMBOLS.length - 1].id;
}

/**
 * Detects dramatic near-miss / bonus-anticipation columns (Reel 4 and/or Reel 5)
 * when the opening reels align Golden Koi Wilds or high-value marine symbols.
 */
export function detectNearMissColumns(grid: SlotSymbolId[][]): number[] {
  if (!Array.isArray(grid) || grid.length < 5) return [];

  let wildsInFirst3 = 0;
  for (let c = 0; c < 3; c++) {
    for (let r = 0; r < 3; r++) {
      if (grid[c][r] === "crown") wildsInFirst3 += 1;
    }
  }
  if (wildsInFirst3 >= 2) {
    return [3, 4];
  }

  let has3HighMatch = false;
  let has4HighMatch = false;

  for (const line of SLOT_PAYLINES) {
    const seq = [
      grid[0][line.rows[0]],
      grid[1][line.rows[1]],
      grid[2][line.rows[2]],
      grid[3][line.rows[3]],
    ];
    let target: SlotSymbolId = "crown";
    for (const s of seq.slice(0, 3)) {
      if (s !== "crown") {
        target = s;
        break;
      }
    }
    if (!HIGH_TIER_SYMBOLS.has(target)) continue;

    let count = 0;
    for (const s of seq) {
      if (s === target || s === "crown") count += 1;
      else break;
    }
    if (count >= 4) {
      has4HighMatch = true;
    } else if (count >= 3) {
      has3HighMatch = true;
    }
  }

  if (has4HighMatch) return [4];
  if (has3HighMatch) return [3, 4];
  return [];
}

/**
 * Evaluates all 12 paylines on a 5x3 (5 columns, 3 rows = 15 boxes) aquatic fish grid.
 * Golden Imperial Koi ("crown") acts as Wild, substituting for any marine symbol.
 */
export function evaluateSlotGrid(
  grid: SlotSymbolId[][],
  betCredits: number
): {
  matchedPaylines: SlotMatchedPayline[];
  totalWinCredits: number;
  winTier: SlotWinTier;
  hasFiveWilds: boolean;
} {
  const matchedPaylines: SlotMatchedPayline[] = [];
  let totalWinCredits = 0;
  let hasFiveWilds = false;

  for (const line of SLOT_PAYLINES) {
    const seq: SlotSymbolId[] = [
      grid[0][line.rows[0]],
      grid[1][line.rows[1]],
      grid[2][line.rows[2]],
      grid[3][line.rows[3]],
      grid[4][line.rows[4]],
    ];

    let target: SlotSymbolId = "crown";
    for (const s of seq) {
      if (s !== "crown") {
        target = s;
        break;
      }
    }

    let matchCount = 0;
    for (const s of seq) {
      if (s === target || s === "crown") {
        matchCount += 1;
      } else {
        break;
      }
    }

    if (matchCount >= 3) {
      const meta = SLOT_SYMBOL_MAP[target];
      const mult =
        matchCount === 5 ? meta.payout5 : matchCount === 4 ? meta.payout4 : meta.payout3;
      const linePayout = Math.round((betCredits * mult) / 3);
      if (target === "crown" && matchCount === 5) {
        hasFiveWilds = true;
      }
      totalWinCredits += linePayout;
      const cells: [number, number][] = [];
      for (let col = 0; col < matchCount; col++) {
        cells.push([col, line.rows[col]]);
      }
      matchedPaylines.push({
        paylineId: line.id,
        paylineName: line.name,
        symbolId: target,
        matchCount: matchCount as 3 | 4 | 5,
        payoutCredits: linePayout,
        cells,
        color: line.color,
      });
    }
  }

  let winTier: SlotWinTier = "NONE";
  if (totalWinCredits > 0) {
    const ratio = totalWinCredits / Math.max(1, betCredits);
    const has4Or5SingleLine = matchedPaylines.some((line) => line.matchCount >= 4);
    const has5SingleLine = matchedPaylines.some((line) => line.matchCount >= 5);
    if (hasFiveWilds || ratio >= 11) {
      winTier = "JACKPOT";
    } else if (has5SingleLine || ratio >= 5.5) {
      winTier = "MEGA";
    } else if (has4Or5SingleLine || ratio >= 2.2) {
      winTier = "BIG";
    } else {
      winTier = "NORMAL";
    }
  }

  return {
    matchedPaylines,
    totalWinCredits,
    winTier,
    hasFiveWilds,
  };
}

export function getLeaderboardPrizeForRank(rank: number, config: SlotGameConfig): number {
  if (rank === 1) return Math.max(0, Math.round(config.top1Coins));
  if (rank === 2) return Math.max(0, Math.round(config.top2Coins));
  if (rank === 3) return Math.max(0, Math.round(config.top3Coins));
  if (rank >= 4 && rank <= 10) return Math.max(0, Math.round(config.top4To10Coins));
  return 0;
}

/**
 * Builds the IST Leaderboard for a specific IST calendar day (`YYYY-MM-DD`):
 * - Includes ONLY players active on that IST day
 * - Ranks players STRICTLY by their live Fun Credit wallet balance (net holdings),
 *   NEVER by cumulative credits wagered/played.
 */
export function buildIstLeaderboardForDay(
  profiles: SlotPlayerProfile[],
  rankingHistory: SlotRankingEntry[],
  config: SlotGameConfig,
  targetIstDayKey: string
): SlotLeaderboardRow[] {
  const profileById = new Map<string, SlotPlayerProfile>();
  for (const p of profiles) {
    profileById.set(p.poppoId, p);
  }

  const agg = new Map<
    string,
    {
      poppoId: string;
      name: string;
      dp: string;
      currentCredits: number;
      totalScore: number;
      spinsToday: number;
      bestWinToday: number;
      totalWonCredits: number;
    }
  >();

  for (const entry of rankingHistory) {
    const entryDayKey =
      entry.istDayKey ||
      (!Number.isNaN(Date.parse(entry.createdAtIso))
        ? getIstDateKey(Date.parse(entry.createdAtIso))
        : "");
    if (entryDayKey !== targetIstDayKey) continue;

    const currentProfile = profileById.get(entry.poppoId);
    const liveWalletCredits = currentProfile
      ? Math.max(0, Math.round(currentProfile.credits || 0))
      : Math.max(0, Math.round(entry.scoreDelta || 0));

    const existing = agg.get(entry.poppoId) || {
      poppoId: entry.poppoId,
      name: currentProfile?.name || entry.name,
      dp: currentProfile?.dp || entry.dp,
      currentCredits: liveWalletCredits,
      totalScore: liveWalletCredits,
      spinsToday: 0,
      bestWinToday: 0,
      totalWonCredits: Math.max(0, Math.round(currentProfile?.totalWonCredits || 0)),
    };

    existing.currentCredits = liveWalletCredits;
    existing.totalScore = liveWalletCredits;
    if (typeof entry.spinsCount === "number" && entry.spinsCount > 0) {
      existing.spinsToday = Math.max(existing.spinsToday, Math.round(entry.spinsCount));
    } else if (Number(entry.betCredits || 0) > 0) {
      existing.spinsToday += 1;
    } else if (existing.spinsToday === 0) {
      existing.spinsToday = 1;
    }
    existing.bestWinToday = Math.max(
      existing.bestWinToday,
      Math.max(0, Number(entry.winCredits || 0))
    );
    if (currentProfile) {
      existing.name = currentProfile.name;
      existing.dp = currentProfile.dp;
      existing.totalWonCredits = Math.max(0, Math.round(currentProfile.totalWonCredits || 0));
    }
    agg.set(entry.poppoId, existing);
  }

  const sorted = Array.from(agg.values()).sort((a, b) => {
    if (b.currentCredits !== a.currentCredits) return b.currentCredits - a.currentCredits;
    if (b.bestWinToday !== a.bestWinToday) return b.bestWinToday - a.bestWinToday;
    return b.totalWonCredits - a.totalWonCredits;
  });

  return sorted.slice(0, 50).map((row, idx) => ({
    rank: idx + 1,
    poppoId: row.poppoId,
    name: row.name,
    dp: row.dp,
    currentCredits: row.currentCredits,
    totalScore: row.currentCredits,
    spinsToday: row.spinsToday,
    bestWinToday: row.bestWinToday,
    rewardCoins: getLeaderboardPrizeForRank(idx + 1, config),
  }));
}

/**
 * Builds the Daily 12:00 AM IST Leaderboard for today.
 */
export function buildDailyIstLeaderboard(
  profiles: SlotPlayerProfile[],
  rankingHistory: SlotRankingEntry[],
  config: SlotGameConfig,
  nowMs = Date.now()
): SlotLeaderboardRow[] {
  return buildIstLeaderboardForDay(profiles, rankingHistory, config, getIstDateKey(nowMs));
}

export function formatIndianCredits(value: number): string {
  return new Intl.NumberFormat("en-IN").format(Math.max(0, Math.round(value)));
}
