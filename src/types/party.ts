export type PartyGender = "male" | "female" | "other";

export type PartyRoomTheme =
  | "vanijya-crown"
  | "romantic-rose"
  | "attitude-neon"
  | "imperial-ruby"
  | "sapphire-darbar"
  | "emerald-majlis";

export type PartyRoomMap =
  | "square-grid"
  | "royal-grid"
  | "imperial-circle"
  | "pk-duel"
  | "heart-stage"
  | "vip-throne";

export type PartyRoomSeatCount = 6 | 9 | 12 | 16;

export type PartyReactionCategory = "romantic" | "love" | "attitude" | "angry";

export type PartyReactionId =
  | "kiss-lips"
  | "flying-kiss"
  | "rose-romance"
  | "love-letter"
  | "dil-love"
  | "twin-hearts"
  | "blush-heart"
  | "hug-warm"
  | "attitude-shades"
  | "swag-crown"
  | "smirk-boss"
  | "diamond-flex"
  | "angry-rage"
  | "thunder-fume"
  | "flame-roast"
  | "bomb-boom";

export type PartyVerifiedBadgeColor = "black" | "blue" | "pink" | "green";

export interface PartyVerifiedBadgeConfig {
  color: PartyVerifiedBadgeColor;
  tag: string;
  activatedAtIso?: string;
  activatedByPartyId?: string;
}

export interface PartyRoomSeatedPreview {
  partyId: string;
  name: string;
  dp: string;
  level: number;
  seatIndex: number;
  isHost: boolean;
  verifiedBadge?: PartyVerifiedBadgeConfig | null;
}

export type PartyProfileFrameId =
  | "bronze-ember"
  | "silver-wing"
  | "emerald-lotus"
  | "sapphire-crown"
  | "ruby-phoenix"
  | "amethyst-nebula"
  | "sovereign-gold"
  | "mythic-diamond";

export interface PartyNotification {
  id: string;
  type: "follow" | "seat_invite" | "room_live" | "dm" | "system";
  fromPartyId: string;
  fromName: string;
  fromDp: string;
  fromLevel: number;
  roomId?: string;
  roomTitle?: string;
  roomLocked?: boolean;
  seatIndex?: number;
  message: string;
  read: boolean;
  createdAtIso: string;
}

export interface PartyDirectMessage {
  id: string;
  conversationId: string;
  fromPartyId: string;
  toPartyId: string;
  text: string;
  createdAtIso: string;
  read: boolean;
  /** Map of partyId -> single emoji reaction */
  reactions?: Record<string, string>;
}

export interface PartyDmThreadSummary {
  conversationId: string;
  partner: PartyPublicUserCard;
  lastMessage: PartyDirectMessage;
  unreadCount: number;
}

export interface PartySeatInvite {
  inviteId: string;
  roomId: string;
  roomTitle: string;
  seatIndex: number;
  fromPartyId: string;
  fromName: string;
  fromDp: string;
  fromLevel: number;
  createdAtIso: string;
  expiresAtMs: number;
}

export interface PartyWeeklyLiveRecord {
  weekKey: string; // e.g. "2026-12-21" (IST Monday start date)
  weekLabel: string; // e.g. "21 Dec – 27 Dec"
  weekStartDateKey: string; // YYYY-MM-DD (Monday IST)
  liveMinutes: number; // Live Host / seated mic time
  watchMinutes: number; // Listener / room time
  totalMinutes: number;
  updatedAtIso: string;
}

export interface PartyWeeklyTopSupporter {
  partyId: string;
  name: string;
  dp: string;
  level: number;
  equippedFrameId?: PartyProfileFrameId;
  coins: number;
  giftsCount: number;
}

export interface PartyUserProfile {
  partyId: string; // Unique platform ID e.g. TP-501001
  googleUid: string;
  email?: string; // Sanitized out for non-self/non-admin clients
  name: string;
  gender: PartyGender;
  dob: string; // YYYY-MM-DD
  country: string; // Locked for users after initial setup; editable ONLY by Admin
  dp: string;
  bio: string;
  xp: number;
  level: number;
  watchMinutesTotal: number;
  liveMinutesTotal?: number;
  dailyRoomMinutesDateKey?: string;
  dailyRoomMinutesCount?: number;
  weeklyLiveRecords?: PartyWeeklyLiveRecord[];
  weeklyTopGifters?: PartyWeeklyTopSupporter[];
  weeklyTopGiftersWeekKey?: string;
  sharesCount: number;
  dailyShareDateKey?: string;
  dailyShareCount?: number;
  lastWatchXpAtIso?: string;
  lastShareXpAtIso?: string;
  lastOnlineAtIso?: string;
  lastOfflineAtIso?: string;
  notificationsClearedAtIso?: string;
  dismissedNotificationIds?: string[];
  equippedFrameId?: PartyProfileFrameId;
  equippedEntryBadgeId?: string;
  equippedChatBubbleId?: string;
  equippedBgId?: PartyRoomTheme;
  privacyAccepted?: boolean;
  profileCompleted: boolean;
  bannedUntilIso: string; // "" | "PERMANENT" | ISO timestamp
  banReason: string;
  globalCommentMutedUntilIso: string; // "" | "PERMANENT" | ISO timestamp
  globalMuteReason: string;
  globalMicBannedUntilIso?: string; // "" | "PERMANENT" | ISO timestamp
  globalMicBanReason?: string;
  blacklist: string[]; // Array of partyIds blacklisted by this user
  followers?: string[]; // Array of partyIds following this user
  following?: string[]; // Array of partyIds this user follows
  notifications?: PartyNotification[];
  createdAtIso: string;
  updatedAtIso: string;
  sheetSynced?: boolean;
  isOfficialAdmin?: boolean;
  isPlatformAdmin?: boolean;
  officialTitle?: string;
  verifiedBadge?: PartyVerifiedBadgeConfig | null;
  walletCoins?: number; // Udan Coins (spendable for Gifts & Games)
  withdrawalDiamonds?: number; // Royal Diamonds (earned from received gifts; withdrawal virtual currency)
  walletTransactions?: PartyWalletTransaction[];
  connectedAgentPartyId?: string; // Agent Party ID binding
  agentLevel?: number; // Agent tier level (1..4 -> 4%, 6%, 8%, 10%)
  agentCode?: string; // Auto-assigned official Agent Code e.g. AG-501002
  agentCommissionPct?: number; // Cached agent commission rate
  agentEarningsDiamonds?: number; // Total Agent commissions earned in Diamonds
  todayLiveMinutes?: number; // Host live minutes today (IST)
  liveMinutesDateKey?: string; // YYYY-MM-DD (IST)
  weeklyLiveMinutes?: number; // Host live minutes this week (Mon-Sun IST)
  weeklyLiveWeekKey?: string; // Monday YYYY-MM-DD (IST)
  weeklyHostDiamonds?: number; // Diamonds earned by host this week (Mon-Sun IST)
  weeklyHostDiamondsWeekKey?: string; // Monday YYYY-MM-DD (IST)
  weeklyHostAgentCommissionDiamonds?: number; // Commission earned by bound agent from this host this week
  lastWeekKey?: string; // Previous Monday YYYY-MM-DD (IST) — strictly Present + Last Week kept, older auto-cleared
  lastWeekLiveMinutes?: number; // Host live minutes during last week
  lastWeekHostDiamonds?: number; // Diamonds earned by host during last week
  lastWeekHostAgentCommissionDiamonds?: number; // Agent commission from host during last week
  claimedWeeklyTaskWeekKey?: string; // IST Monday weekKey when Host claimed 8h -> 3,000 Diamonds task
  rolling15dStats?: Record<string, PartyDailyAgencyStat>; // Keyed by YYYY-MM-DD (IST), auto-pruned to last 15 days
}

export interface PartyDailyAgencyStat {
  d: number; // Host Royal Diamonds earned that IST day
  c: number; // Agent commission Diamonds generated that IST day
  m?: number; // Host live minutes that IST day
}

export type PartyWalletCurrency = "coins" | "diamonds";

export type PartyWalletTxType =
  | "trial_recharge"
  | "admin_adjust"
  | "gift_sent"
  | "gift_received"
  | "withdrawal_request"
  | "withdrawal_refund"
  | "diamond_to_coin"
  | "coin_trade_out"
  | "coin_trade_in"
  | "game_bet"
  | "game_win"
  | "weekly_task_reward";

export interface PartyWalletTransaction {
  id: string;
  type: PartyWalletTxType;
  currency: PartyWalletCurrency;
  amount: number; // positive credit, negative debit
  balanceAfter: number;
  note: string;
  counterpartyPartyId?: string;
  counterpartyName?: string;
  giftId?: string;
  createdAtIso: string;
}

export interface PartyCoinTradeRecord {
  tradeId: string;
  agentPartyId: string;
  agentName: string;
  buyerPartyId: string;
  buyerName: string;
  coins: number;
  note: string;
  createdAtIso: string;
}

export interface PartyServiceSettings {
  walletServiceEnabled: boolean;
  giftingServiceEnabled: boolean;
  gameWalletServiceEnabled: boolean;
}

export interface PartyCurrencyConfig {
  coinInrPer1000: number;
  diamondInrPer1000: number;
  agentProgramEnabled: boolean;
}

export interface PartyPlatformProfitEntry {
  id: string;
  giftName: string;
  senderPartyId: string;
  senderName: string;
  recipientPartyId: string;
  recipientName: string;
  totalCoins: number;
  hostDiamonds: number;
  agentPartyId?: string;
  agentCommissionDiamonds: number;
  platformProfitCoins: number;
  createdAtIso: string;
}

export interface PartyPlatformProfitSummary {
  totalCoinsGifted: number;
  totalHostDiamondsCredited: number;
  totalAgentCommissionDiamonds: number;
  totalPlatformProfitCoins: number;
  entries: PartyPlatformProfitEntry[];
}

export interface PartyAgencyHostRecord {
  partyId: string;
  name: string;
  dp: string;
  level: number;
  withdrawalDiamonds: number;
  todayLiveMinutes: number;
  weeklyLiveMinutes: number;
  weeklyDiamondsEarned: number;
  agentCommissionEarnedDiamonds: number;
  lastWeekLiveMinutes?: number;
  lastWeekDiamondsEarned?: number;
  lastWeekAgentCommissionDiamonds?: number;
  rolling15dLiveMinutes?: number;
  rolling15dDiamondsEarned?: number;
  rolling15dAgentCommissionDiamonds?: number;
  weeklyTaskCompleted?: boolean;
  weeklyTaskClaimed?: boolean;
  isOnline: boolean;
  isLiveNow?: boolean;
}

export interface PartyRechargePackTemplate {
  id: string;
  title: string;
  coins: number;
  bonusLabel: string;
  priceLabel: string; // e.g. "Price TBD"
  popular?: boolean;
}

export type PartyRechargeOrderStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface PartyRechargeOrder {
  orderId: string;
  partyId: string;
  userName: string;
  packId: string;
  packTitle: string;
  coins: number;
  amountInr: number;
  utrRef: string;
  paymentNote: string;
  status: PartyRechargeOrderStatus;
  adminNote: string;
  createdAtIso: string;
  processedAtIso: string;
}

export type PartyWithdrawalStatus = "PENDING" | "APPROVED" | "PAID" | "REJECTED";

export interface PartyWithdrawalRequest {
  requestId: string;
  partyId: string;
  userName: string;
  diamonds: number;
  rateLabel: string;
  payoutMethod: string;
  payoutAccount: string;
  payoutRef?: string;
  status: PartyWithdrawalStatus;
  adminNote: string;
  createdAtIso: string;
  processedAtIso: string;
}

export interface PartyWithdrawalScheduleStatus {
  isOpenToday: boolean;
  currentIstDayName: string;
  allowedDaysLabel: string;
  nextWindowLabel: string;
}

export type PartyGiftCategory = "affection" | "romantic" | "mood" | "royal";

export type PartyGiftFxMode = "quick" | "spotlight" | "cinematic" | "premiere";

export type PartyGiftEffectId =
  | "velvet_rose_mini"
  | "ruby_heart_mini"
  | "air_kiss_mini"
  | "rain_drop_mini"
  | "pout_sorry"
  | "couple_blush"
  | "sad_rain"
  | "broken_heart"
  | "angry_storm"
  | "tears_pillow"
  | "jealous_fire"
  | "heartbeat_pair"
  | "sweet_kiss"
  | "warm_hug"
  | "flying_lips"
  | "forehead_kiss"
  | "rose_shower"
  | "love_letter"
  | "promise_ring"
  | "candle_dinner"
  | "couple_swing"
  | "honeymoon_yacht"
  | "proposal_fireworks"
  | "royal_wedding_palace";

export interface PartyGiftCatalogItem {
  id: string;
  name: string;
  coins: number;
  tier: "classic" | "luxury" | "royal";
  fxMode: PartyGiftFxMode;
  category: PartyGiftCategory;
  effectId: PartyGiftEffectId;
  durationMs: number;
  accentHex: string;
  subtitle: string;
  videoUrl?: string;
}

export interface PartyGiftSendEvent {
  eventId: string;
  roomId: string;
  giftId: string;
  giftName: string;
  effectId: PartyGiftEffectId;
  tier: "classic" | "luxury" | "royal";
  fxMode?: PartyGiftFxMode;
  accentHex: string;
  quantity: number;
  unitCoins: number;
  totalCoins: number;
  diamondsCredited: number;
  hostSharePct?: number;
  agentCommissionCoins?: number;
  agentCommissionPct?: number;
  platformProfitCoins?: number;
  senderPartyId: string;
  senderName: string;
  senderDp: string;
  senderLevel: number;
  targetMode: "single" | "all_seated";
  recipientPartyId: string;
  recipientName: string;
  recipientDp: string;
  recipientCount: number;
  durationMs: number;
  videoUrl?: string;
  createdAtIso: string;
}

export interface PartyPublicUserCard {
  partyId: string;
  name: string;
  gender: PartyGender;
  dob: string;
  age: number | null;
  country: string;
  dp: string;
  bio: string;
  xp: number;
  level: number;
  equippedFrameId?: PartyProfileFrameId;
  equippedEntryBadgeId?: string;
  equippedChatBubbleId?: string;
  equippedBgId?: PartyRoomTheme;
  watchMinutesTotal: number;
  liveMinutesTotal?: number;
  weeklyLiveRecords?: PartyWeeklyLiveRecord[];
  weeklyTopGifters?: PartyWeeklyTopSupporter[];
  weeklyTopGiftersWeekKey?: string;
  sharesCount: number;
  isOnline?: boolean;
  lastOnlineAtIso?: string;
  lastOfflineAtIso?: string;
  isBanned: boolean;
  isGlobalCommentMuted: boolean;
  isGlobalMicBanned?: boolean;
  isOfficialAdmin?: boolean;
  isPlatformAdmin?: boolean;
  officialTitle?: string;
  verifiedBadge?: PartyVerifiedBadgeConfig | null;
  liveRoomId?: string | null;
  liveRoomTitle?: string | null;
  liveRoomLocked?: boolean;
  isBlacklistedByMe?: boolean;
  followersCount?: number;
  followingCount?: number;
  friendsCount?: number;
  isFollowingByMe?: boolean;
  followsMe?: boolean;
  isFriendWithMe?: boolean;
}

export interface PartySeatState {
  seatIndex: number; // 0 = Host Royal Crown Throne, 1..8 = Crown Seats
  occupantPartyId: string | null;
  isLocked: boolean;
  isMutedByHost: boolean;
  isSelfMuted: boolean;
  isSpeaking: boolean;
  occupant?: PartyPublicUserCard | null;
}

export interface PartyChatMessage {
  id: string;
  roomId: string;
  type: "chat" | "system" | "entry" | "share" | "reaction" | "gift";
  senderPartyId: string;
  senderName: string;
  senderDp: string;
  senderLevel: number;
  senderCountry: string;
  senderIsHost?: boolean;
  senderIsRoomAdmin?: boolean;
  senderIsPlatformAdmin?: boolean;
  senderIsOfficialAdmin?: boolean;
  senderVerifiedBadge?: PartyVerifiedBadgeConfig | null;
  text: string;
  entryBadgeTitle?: string;
  entryBadgeId?: string;
  senderChatBubbleId?: string;
  createdAtIso: string;
}

export type PartyLudoColor = "red" | "green" | "yellow" | "blue";

export interface PartyLudoPlayerState {
  partyId: string;
  name: string;
  dp: string;
  color: PartyLudoColor;
  tokens: number[]; // -1 = yard, 0..50 = outer loop progress, 51..55 = home lane, 56 = finished home center
  finishedCount: number;
  isBot?: boolean;
  paidStakeCredits?: number;
}

export interface PartyLudoGameState {
  phase: "lobby" | "playing" | "finished";
  players: PartyLudoPlayerState[];
  turnIndex: number;
  diceValue: number | null;
  hasRolled: boolean;
  consecutiveSixes: number;
  winnerPartyId: string | null;
  winnerName: string | null;
  lastEvent: string;
  updatedAtMs: number;
  betCredits?: number;
  potCredits?: number;
  payoutSettled?: boolean;
  payoutWinnerCredits?: number;
  roomCode?: string;
  maxPlayers?: 2 | 4;
  tableSource?: "room" | "code";
}

export interface PartyLudoInvite {
  inviteId: string;
  roomId: string;
  roomTitle: string;
  fromPartyId: string;
  fromName: string;
  fromDp: string;
  betCredits: number;
  createdAtIso: string;
  expiresAtMs: number;
}

export interface PartyRoomMuteRecord {
  untilIso: string; // "PERMANENT" | ISO timestamp
  reason: string;
  mutedBy: string;
}

export interface PartyRoomContributor {
  partyId: string;
  name: string;
  dp: string;
  level: number;
  equippedFrameId?: PartyProfileFrameId;
  coins: number;
  giftsCount: number;
}

export interface PartyRoomPkState {
  pkId: string;
  title: string;
  status: "active" | "ended";
  durationSec: number;
  startedAtMs: number;
  endsAtMs: number;
  leftTeamName: string;
  rightTeamName: string;
  leftScore: number;
  rightScore: number;
  leftTopSupporter?: { partyId: string; name: string; coins: number };
  rightTopSupporter?: { partyId: string; name: string; coins: number };
  mvpSupporter?: { partyId: string; name: string; dp?: string; coins: number };
  winnerSide?: "left" | "right" | "draw" | null;
}

export interface PartyRoomSummary {
  roomId: string;
  title: string;
  notice: string;
  hostPartyId: string;
  hostName: string;
  hostDp: string;
  hostLevel: number;
  hostCountry: string;
  isLocked: boolean;
  theme: PartyRoomTheme;
  roomMap: PartyRoomMap;
  seatCount?: PartyRoomSeatCount;
  tags?: string[];
  trendingScore?: number;
  viewerCount: number;
  seatedCount: number;
  seatedUsers?: PartyRoomSeatedPreview[];
  roomContributionCoins?: number;
  createdAtIso: string;
  isActive: boolean;
}

export interface PartySeatRequest {
  partyId: string;
  name: string;
  dp: string;
  level: number;
  equippedFrameId?: PartyProfileFrameId;
  country: string;
  requestedAtIso: string;
  preferredSeatIndex?: number;
}

export interface PartyRoomSnapshot extends PartyRoomSummary {
  seats: PartySeatState[];
  viewers: PartyPublicUserCard[];
  messages: PartyChatMessage[];
  mutedUsers: Record<string, PartyRoomMuteRecord>;
  roomAdmins: string[];
  seatRequests?: PartySeatRequest[];
  ludoGame?: PartyLudoGameState | null;
  topContributors?: PartyRoomContributor[];
  roomAnnouncement?: string;
  pkBattle?: PartyRoomPkState | null;
}

export interface StoredPartyRoomRecord {
  roomId: string;
  title: string;
  notice: string;
  hostPartyId: string;
  isLocked: boolean;
  pinHash?: string;
  theme: PartyRoomTheme;
  roomMap?: PartyRoomMap;
  seatCount?: PartyRoomSeatCount;
  tags?: string[];
  seatLocks: number[]; // locked seat indices
  roomAdmins?: string[]; // partyIds promoted by host to Room Admin
  mutedUsers: Record<string, PartyRoomMuteRecord>;
  createdAtIso: string;
  isActive: boolean;
  sheetSynced?: boolean;
}

export interface PartySystemMessage {
  id: string;
  title: string;
  message: string;
  priority: "normal" | "important" | "urgent";
  createdAtIso: string;
}

export type PartyReportPenaltyType = "none" | "mic_ban" | "comment_ban" | "account_suspend";

export interface PartyReportRecord {
  id: string;
  reportType: "account" | "comment";
  reporterPartyId: string;
  reporterName: string;
  reporterDp: string;
  targetPartyId: string;
  targetName: string;
  targetDp: string;
  reason: string;
  details: string;
  evidenceMessageId?: string;
  evidenceCommentText?: string;
  evidenceCommentAtIso?: string;
  evidenceRoomId?: string;
  evidenceRoomTitle?: string;
  status: "pending" | "action_taken" | "dismissed";
  adminPenaltyType?: PartyReportPenaltyType;
  adminPenaltyDurationLabel?: string;
  adminActionNote?: string;
  resolvedAtIso?: string;
  createdAtIso: string;
}

export interface PartyDatabaseSlice {
  nextIdSeq: number;
  users: PartyUserProfile[];
  rooms: StoredPartyRoomRecord[];
  directMessages?: PartyDirectMessage[];
  systemMessages?: PartySystemMessage[];
  reports?: PartyReportRecord[];
  platformAdminPartyIds?: string[];
  serviceSettings?: PartyServiceSettings;
  currencyConfig?: PartyCurrencyConfig;
  platformProfitSummary?: PartyPlatformProfitSummary;
  rechargeOrders?: PartyRechargeOrder[];
  withdrawalRequests?: PartyWithdrawalRequest[];
  coinTrades?: PartyCoinTradeRecord[];
  walletZeroResetV1?: boolean;
  servicesLiveLaunchV1?: boolean;
}
