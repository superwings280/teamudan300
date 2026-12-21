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

export interface PartyRoomSeatedPreview {
  partyId: string;
  name: string;
  dp: string;
  level: number;
  seatIndex: number;
  isHost: boolean;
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
  watchMinutesTotal: number;
  liveMinutesTotal?: number;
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
  type: "chat" | "system" | "entry" | "share" | "reaction";
  senderPartyId: string;
  senderName: string;
  senderDp: string;
  senderLevel: number;
  senderCountry: string;
  senderIsHost?: boolean;
  senderIsRoomAdmin?: boolean;
  senderIsPlatformAdmin?: boolean;
  senderIsOfficialAdmin?: boolean;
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
  viewerCount: number;
  seatedCount: number;
  seatedUsers?: PartyRoomSeatedPreview[];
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
}
