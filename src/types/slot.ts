export type SlotSymbolId =
  | "crown"
  | "diamond"
  | "mic"
  | "star"
  | "ruby"
  | "trophy"
  | "ring"
  | "clover";

export type SlotWinTier = "NONE" | "NORMAL" | "BIG" | "MEGA" | "JACKPOT";

export type SlotRedemptionStatus = "PENDING" | "PAID" | "REJECTED";

export interface SlotSymbolMeta {
  id: SlotSymbolId;
  name: string;
  shortLabel: string;
  isWild?: boolean;
  payout3: number; // multiplier of total bet for 3 matching on a payline
  payout4: number; // multiplier of total bet for 4 matching on a payline
  payout5: number; // multiplier of total bet for 5 matching on a payline
  weight: number; // strict random reel strip weight
  accentHex: string;
}

export interface SlotPaylineDef {
  id: number; // 1..12
  name: string;
  rows: [number, number, number, number, number]; // row index (0..2) for columns 0..4
  color: string;
}

export interface SlotMatchedPayline {
  paylineId: number;
  paylineName: string;
  symbolId: SlotSymbolId;
  matchCount: 3 | 4 | 5;
  payoutCredits: number;
  cells: [number, number][]; // [col, row]
  color: string;
}

export interface SlotGameConfig {
  dailyRewardCredits: number;
  top1Coins: number;
  top2Coins: number;
  top3Coins: number;
  top4To10Coins: number;
  coinsPerConversionUnit: number;
  creditsPerConversionUnit: number;
  minRedeemCoins: number;
  rankingRetentionDays: number;
}

export interface SlotPlayerProfile {
  poppoId: string;
  name: string;
  phone: string;
  dp: string; // preset avatar id (e.g. "avatar:champagne-crown") or validated safe data URL
  passwordHash?: string; // server-only salted scrypt hash; never exposed to clients
  credits: number;
  poppoCoins: number;
  totalSpins: number;
  totalWonCredits: number;
  biggestWin: number;
  lastDailyClaimIso: string;
  lastLuckyDropIso?: string;
  lastSpinAtIso?: string;
  lastSpinDayIst?: string;
  createdAtIso: string;
  updatedAtIso: string;
  sheetSynced?: boolean;
}

export interface SlotRankingEntry {
  entryId: string;
  poppoId: string;
  name: string;
  dp: string;
  scoreDelta: number;
  winCredits: number;
  betCredits: number;
  spinsCount?: number;
  winTier: SlotWinTier;
  istDayKey?: string; // YYYY-MM-DD in Asia/Kolkata (IST) for exact 12:00 AM IST reset
  createdAtIso: string;
}

export interface SlotLeaderboardRow {
  rank: number;
  poppoId: string;
  name: string;
  dp: string;
  currentCredits: number; // Primary ranking metric: live Fun Credit wallet balance
  totalScore: number; // Mirrors currentCredits for display/sheet compatibility
  spinsToday: number;
  bestWinToday: number;
  rewardCoins: number;
}

export interface SlotRedemptionRecord {
  redemptionId: string;
  poppoId: string;
  playerName: string;
  targetPoppoId: string;
  coins: number;
  status: SlotRedemptionStatus;
  requestedAt: string;
  requestedAtIso: string;
  processedAt: string;
  adminNote: string;
  sheetSynced: boolean;
}

export type SlotDailyTop3PayoutStatus = "PENDING" | "PAID";

export interface SlotDailyTop3ArchiveRecord {
  archiveId: string; // e.g. TOP3-2026-12-01-R1
  istDayKey: string; // YYYY-MM-DD in Asia/Kolkata (IST)
  rank: 1 | 2 | 3;
  poppoId: string;
  name: string;
  phone: string;
  dp: string;
  walletCredits: number;
  bestWinToday: number;
  rewardCoins: number;
  payoutStatus: SlotDailyTop3PayoutStatus;
  archivedAtIso: string;
  paidAtIso: string;
  adminNote: string;
}

export interface SheetProfileSyncBaseline {
  name: string;
  phone?: string;
  credits: number;
  poppoCoins: number;
  dpLabel: string;
  syncedAtIso: string;
}

export interface SlotDatabaseSlice {
  config: SlotGameConfig;
  profiles: SlotPlayerProfile[];
  rankingHistory: SlotRankingEntry[];
  redemptions: SlotRedemptionRecord[];
  dailyTop3Archive?: SlotDailyTop3ArchiveRecord[];
  sheetProfileBaselines?: Record<string, SheetProfileSyncBaseline>;
  progressiveJackpotCredits?: number;
}

export interface SlotSpinResponse {
  success: boolean;
  roundId: string;
  grid: SlotSymbolId[][]; // 5 columns x 3 rows = 15 boxes
  betCredits: number;
  totalWinCredits: number;
  jackpotWonCredits: number;
  progressiveJackpotCredits: number;
  nearMissCols: number[];
  matchedPaylines: SlotMatchedPayline[];
  winTier: SlotWinTier;
  profile: SlotPlayerProfile;
  leaderboard: SlotLeaderboardRow[];
  config: SlotGameConfig;
  istDayKey: string;
  nextResetIso: string;
}

export interface SlotPublicTop3WinnerRecord {
  archiveId: string;
  istDayKey: string;
  rank: 1 | 2 | 3;
  poppoId: string;
  name: string;
  dp: string;
  walletCredits: number;
  bestWinToday: number;
  rewardCoins: number;
  payoutStatus: SlotDailyTop3PayoutStatus;
  paidAtIso: string;
}

export interface SlotOverviewResponse {
  success: boolean;
  config: SlotGameConfig;
  profile: SlotPlayerProfile | null;
  sessionToken?: string;
  leaderboard: SlotLeaderboardRow[];
  recentTop3Winners?: SlotPublicTop3WinnerRecord[];
  redemptions: SlotRedemptionRecord[];
  activePlayersCount: number;
  progressiveJackpotCredits: number;
  luckyDropCooldownSec: number;
  istDayKey: string;
  nextResetIso: string;
  prunedCount?: number;
  gameWalletServiceEnabled?: boolean;
  canPlayCoinGames?: boolean;
  walletCoins?: number;
}

export interface SlotLuckyDropResponse {
  success: boolean;
  grantedCredits: number;
  message: string;
  profile: SlotPlayerProfile;
  leaderboard: SlotLeaderboardRow[];
  nextLuckyDropIso: string;
  progressiveJackpotCredits: number;
}
