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
    name: "Royal Golden Koi",
    shortLabel: "Imperial Wild · Jackpot",
    isWild: true,
    payout3: 5.5,
    payout4: 20,
    payout5: 60,
    weight: 9,
    accentHex: "#F5C451",
  },
  {
    id: "diamond",
    name: "Maharaja Blue Whale",
    shortLabel: "Ocean Sovereign",
    payout3: 4.2,
    payout4: 15,
    payout5: 42,
    weight: 10,
    accentHex: "#38BDF8",
  },
  {
    id: "mic",
    name: "Royal Pearl Clam",
    shortLabel: "Treasure Pearl",
    payout3: 3.4,
    payout4: 11,
    payout5: 30,
    weight: 11,
    accentHex: "#F472B6",
  },
  {
    id: "trophy",
    name: "Golden Seahorse",
    shortLabel: "Palace Crest",
    payout3: 2.8,
    payout4: 8,
    payout5: 22,
    weight: 13,
    accentHex: "#FB923C",
  },
  {
    id: "ruby",
    name: "Silver Marlin",
    shortLabel: "Swift Hunter",
    payout3: 2.2,
    payout4: 6,
    payout5: 16,
    weight: 14,
    accentHex: "#60A5FA",
  },
  {
    id: "star",
    name: "Ruby Starfish",
    shortLabel: "Coral Gem",
    payout3: 1.8,
    payout4: 4.8,
    payout5: 13,
    weight: 15,
    accentHex: "#FB7185",
  },
  {
    id: "ring",
    name: "Emerald Sea Turtle",
    shortLabel: "Lucky Shell",
    payout3: 1.5,
    payout4: 3.8,
    payout5: 9.5,
    weight: 14,
    accentHex: "#34D399",
  },
  {
    id: "clover",
    name: "Imperial Angelfish",
    shortLabel: "Golden Reef",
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
 * 9 clean, unmistakable classic casino paylines across the 5x3 cabinet:
 * 3 Straight Horizontal Rows + 2 Smooth V-Lines + 2 Clean Diagonal Slopes + 2 Gentle Arches.
 * Evaluation cleanly caps active winning lines to at most 1–3 crisp lines per spin (never messy 5–9 tangled overlaps).
 */
export const SLOT_PAYLINES: SlotPaylineDef[] = [
  { id: 1, name: "Center Straight", rows: [1, 1, 1, 1, 1], color: "#FACC15" },
  { id: 2, name: "Top Straight", rows: [0, 0, 0, 0, 0], color: "#22D3EE" },
  { id: 3, name: "Bottom Straight", rows: [2, 2, 2, 2, 2], color: "#34D399" },
  { id: 4, name: "Royal V-Line", rows: [0, 1, 2, 1, 0], color: "#38BDF8" },
  { id: 5, name: "Crown Arch V", rows: [2, 1, 0, 1, 2], color: "#FB923C" },
  { id: 6, name: "Diagonal Rising", rows: [2, 2, 1, 0, 0], color: "#4ADE80" },
  { id: 7, name: "Diagonal Falling", rows: [0, 0, 1, 2, 2], color: "#60A5FA" },
  { id: 8, name: "Upper Curve", rows: [1, 0, 0, 0, 1], color: "#F59E0B" },
  { id: 9, name: "Lower Curve", rows: [1, 2, 2, 2, 1], color: "#F472B6" },
];

export function getIndianWinTierLabel(tier: SlotWinTier): string {
  if (tier === "JACKPOT") return "MAHARAJA JACKPOT";
  if (tier === "MEGA") return "MAHARAJA MEGA WIN";
  if (tier === "BIG") return "ROYAL BIG WIN";
  if (tier === "NORMAL") return "ROYAL WIN";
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
 * when the opening reels align Royal Golden Koi Wilds or high-value marine symbols.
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
 * Evaluates the 9 clean casino paylines on a 5x3 (15-box) aquatic grid.
 * Prioritizes straight horizontal rows & highest-value matches, capping results to
 * 1, 2, or at most 3 crystal-clear winning lines per spin so squares glow cleanly together.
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
  const candidates: (SlotMatchedPayline & { isStraight: boolean })[] = [];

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
      const cells: [number, number][] = [];
      for (let col = 0; col < matchCount; col++) {
        cells.push([col, line.rows[col]]);
      }
      candidates.push({
        paylineId: line.id,
        paylineName: line.name,
        symbolId: target,
        matchCount: matchCount as 3 | 4 | 5,
        payoutCredits: linePayout,
        cells,
        color: line.color,
        isStraight: line.id <= 3,
      });
    }
  }

  // Sort: Straight rows & higher-payout/longer matches first
  candidates.sort((a, b) => {
    if (b.payoutCredits !== a.payoutCredits) return b.payoutCredits - a.payoutCredits;
    if (a.isStraight !== b.isStraight) return a.isStraight ? -1 : 1;
    if (b.matchCount !== a.matchCount) return b.matchCount - a.matchCount;
    return a.paylineId - b.paylineId;
  });

  // Select at most 3 crystal-clear winning lines (skip redundant curved lines that share the exact same cell footprint or crowd straight hits)
  const selected: SlotMatchedPayline[] = [];
  const seenSignatures = new Set<string>();

  for (const cand of candidates) {
    if (selected.length >= 3) break;
    const sig = cand.cells.map(([c, r]) => `${c}-${r}`).join("|");
    if (seenSignatures.has(sig)) continue;

    // If we already have a straight horizontal win, only add another line if it's also straight OR clearly distinct (shares <= 1 cell)
    if (selected.length > 0 && !cand.isStraight) {
      const candCellSet = new Set(cand.cells.map(([c, r]) => `${c}-${r}`));
      const heavilyOverlapsExisting = selected.some((existing) => {
        let shared = 0;
        for (const [c, r] of existing.cells) {
          if (candCellSet.has(`${c}-${r}`)) shared += 1;
        }
        return shared >= 2;
      });
      if (heavilyOverlapsExisting) continue;
    }

    seenSignatures.add(sig);
    selected.push({
      paylineId: cand.paylineId,
      paylineName: cand.paylineName,
      symbolId: cand.symbolId,
      matchCount: cand.matchCount,
      payoutCredits: cand.payoutCredits,
      cells: cand.cells,
      color: cand.color,
    });
  }

  const totalWinCredits = selected.reduce((sum, l) => sum + l.payoutCredits, 0);
  const hasFiveWilds = selected.some(
    (l) => l.symbolId === "crown" && l.matchCount === 5
  );

  let winTier: SlotWinTier = "NONE";
  if (totalWinCredits > 0) {
    const ratio = totalWinCredits / Math.max(1, betCredits);
    const has4Or5SingleLine = selected.some((line) => line.matchCount >= 4);
    const has5SingleLine = selected.some((line) => line.matchCount >= 5);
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
    matchedPaylines: selected,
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

    const entrySpins = typeof entry.spinsCount === "number" ? Math.round(entry.spinsCount) : 0;
    const entryBet = Math.max(0, Number(entry.betCredits || 0));
    if (entrySpins <= 0 && entryBet <= 0) continue;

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
    if (entrySpins > 0) {
      existing.spinsToday = Math.max(existing.spinsToday, entrySpins);
    } else if (entryBet > 0) {
      existing.spinsToday += 1;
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
