import { ApiError } from "./api";
import type {
  PartyAgencyHostRecord,
  PartyCurrencyConfig,
  PartyDirectMessage,
  PartyDmThreadSummary,
  PartyGender,
  PartyGiftCatalogItem,
  PartyGiftSendEvent,
  PartyNotification,
  PartyPlatformProfitSummary,
  PartyProfileFrameId,
  PartyPublicUserCard,
  PartyRechargeOrder,
  PartyRechargeOrderStatus,
  PartyRechargePackTemplate,
  PartyReportPenaltyType,
  PartyReportRecord,
  PartyRoomMap,
  PartyRoomSeatCount,
  PartyRoomSnapshot,
  PartyRoomSummary,
  PartyRoomTheme,
  PartyServiceSettings,
  PartySystemMessage,
  PartyUserProfile,
  PartyVerifiedBadgeColor,
  PartyVerifiedBadgeConfig,
  PartyWalletTransaction,
  PartyWithdrawalRequest,
  PartyWithdrawalScheduleStatus,
  PartyWithdrawalStatus,
} from "../types/party";
import type { AdminDashboardData } from "../types/portal";

async function partyRequest<T>(
  url: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Requested-With": "XMLHttpRequest",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, {
    ...options,
    credentials: "same-origin",
    cache: "no-store",
    headers,
  });
  const data = (await res.json()) as T & {
    success?: boolean;
    message?: string;
    authRequired?: boolean;
  };
  if (!res.ok) {
    throw new ApiError(data.message || `Request failed (${res.status})`, res.status, {
      authRequired: data.authRequired,
    });
  }
  return data;
}

let inFlightGoogleAuthPromise: Promise<{
  success: boolean;
  isNew: boolean;
  sessionToken: string;
  profile: PartyUserProfile;
  rooms: PartyRoomSummary[];
  systemMessages?: PartySystemMessage[];
  message: string;
}> | null = null;

export async function authPartyWithGoogle(
  idToken: string,
  privacyAccepted = true
): Promise<{
  success: boolean;
  isNew: boolean;
  sessionToken: string;
  profile: PartyUserProfile;
  rooms: PartyRoomSummary[];
  systemMessages?: PartySystemMessage[];
  message: string;
}> {
  if (inFlightGoogleAuthPromise) {
    return inFlightGoogleAuthPromise;
  }
  const req = partyRequest<{
    success: boolean;
    isNew: boolean;
    sessionToken: string;
    profile: PartyUserProfile;
    rooms: PartyRoomSummary[];
    systemMessages?: PartySystemMessage[];
    message: string;
  }>("/api/party/auth/google", {
    method: "POST",
    body: JSON.stringify({ idToken, privacyAccepted }),
  }).finally(() => {
    if (inFlightGoogleAuthPromise === req) {
      inFlightGoogleAuthPromise = null;
    }
  });
  inFlightGoogleAuthPromise = req;
  return req;
}

export async function fetchPartyMe(token?: string): Promise<{
  success: boolean;
  sessionToken?: string;
  profile: PartyUserProfile | null;
  rooms: PartyRoomSummary[];
  blacklistedUsers: PartyPublicUserCard[];
  systemMessages?: PartySystemMessage[];
}> {
  return partyRequest("/api/party/me", { method: "GET" }, token);
}

export async function logoutPartySession(token?: string): Promise<{
  success: boolean;
  message: string;
}> {
  return partyRequest("/api/party/logout", { method: "POST" }, token);
}

export async function updatePartyProfile(
  payload: {
    name: string;
    gender: PartyGender;
    dob: string;
    country?: string;
    dp: string;
    bio: string;
  },
  token?: string
): Promise<{
  success: boolean;
  profile: PartyUserProfile;
  message: string;
}> {
  return partyRequest(
    "/api/party/profile",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function equipPartyBaggage(
  payload: {
    frameId?: PartyProfileFrameId | "";
    entryBadgeId?: string;
    chatBubbleId?: string;
    bgId?: string;
  },
  token?: string
): Promise<{
  success: boolean;
  profile: PartyUserProfile;
  message: string;
}> {
  return partyRequest(
    "/api/party/baggage/equip",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function searchPartyUsers(
  query: string,
  token?: string
): Promise<{
  success: boolean;
  users: PartyPublicUserCard[];
}> {
  return partyRequest(`/api/party/search?q=${encodeURIComponent(query)}`, { method: "GET" }, token);
}

export async function fetchPartyUserCard(
  partyId: string,
  token?: string
): Promise<{
  success: boolean;
  user: PartyPublicUserCard;
}> {
  return partyRequest(`/api/party/user/${encodeURIComponent(partyId)}`, { method: "GET" }, token);
}

export async function togglePartyBlacklist(
  targetPartyId: string,
  action: "add" | "remove",
  token?: string
): Promise<{
  success: boolean;
  profile: PartyUserProfile;
  blacklistedUsers: PartyPublicUserCard[];
  rooms: PartyRoomSummary[];
  message: string;
}> {
  return partyRequest(
    "/api/party/blacklist",
    {
      method: "POST",
      body: JSON.stringify({ targetPartyId, action }),
    },
    token
  );
}

export async function fetchPartyConnections(
  partyId: string,
  token?: string
): Promise<{
  success: boolean;
  targetPartyId: string;
  targetName: string;
  friends: PartyPublicUserCard[];
  followers: PartyPublicUserCard[];
  following: PartyPublicUserCard[];
}> {
  return partyRequest(
    `/api/party/user/${encodeURIComponent(partyId)}/connections`,
    { method: "GET" },
    token
  );
}

export async function createPartyRoom(
  payload: {
    title: string;
    notice: string;
    pin?: string;
    theme: PartyRoomTheme;
    roomMap?: PartyRoomMap;
    seatCount?: PartyRoomSeatCount;
    tags?: string[];
  },
  token?: string
): Promise<{
  success: boolean;
  room: PartyRoomSnapshot;
  message: string;
}> {
  return partyRequest(
    "/api/party/rooms/create",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function closePartyRoomApi(
  roomId: string,
  token?: string
): Promise<{
  success: boolean;
  rooms: PartyRoomSummary[];
  message: string;
}> {
  return partyRequest(
    `/api/party/rooms/${encodeURIComponent(roomId)}/close`,
    { method: "POST" },
    token
  );
}

export async function togglePartyFollow(
  targetPartyId: string,
  action: "follow" | "unfollow",
  token?: string
): Promise<{
  success: boolean;
  profile: PartyUserProfile;
  targetUser: PartyPublicUserCard;
  message: string;
}> {
  return partyRequest(
    "/api/party/follow",
    {
      method: "POST",
      body: JSON.stringify({ targetPartyId, action }),
    },
    token
  );
}

export async function syncPartyFollowsWithServer(
  payload: { followingIds: string[]; followerIds: string[] },
  token?: string
): Promise<{
  success: boolean;
  changed: boolean;
  profile: PartyUserProfile;
}> {
  return partyRequest(
    "/api/party/follows/sync",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function fetchPartyNotifications(token?: string): Promise<{
  success: boolean;
  notifications: PartyNotification[];
  unreadCount: number;
}> {
  return partyRequest("/api/party/notifications", { method: "GET" }, token);
}

export async function markPartyNotificationsRead(
  notificationId?: string,
  token?: string
): Promise<{
  success: boolean;
  notifications: PartyNotification[];
  unreadCount: number;
}> {
  return partyRequest(
    "/api/party/notifications/read",
    {
      method: "POST",
      body: JSON.stringify({ notificationId }),
    },
    token
  );
}

export async function clearPartyNotifications(
  notificationId?: string,
  token?: string
): Promise<{
  success: boolean;
  notifications: PartyNotification[];
  unreadCount: number;
  clearedAtIso?: string;
  message: string;
}> {
  return partyRequest(
    "/api/party/notifications/clear",
    {
      method: "POST",
      body: JSON.stringify({ notificationId }),
    },
    token
  );
}

export async function fetchPartyDmThreads(token?: string): Promise<{
  success: boolean;
  threads: PartyDmThreadSummary[];
  totalUnread: number;
}> {
  return partyRequest("/api/party/dm/threads", { method: "GET" }, token);
}

export async function fetchPartyDmMessages(
  partnerPartyId: string,
  token?: string
): Promise<{
  success: boolean;
  conversationId: string;
  partner: PartyPublicUserCard;
  messages: PartyDirectMessage[];
  totalUnread: number;
}> {
  return partyRequest(
    `/api/party/dm/messages/${encodeURIComponent(partnerPartyId)}`,
    { method: "GET" },
    token
  );
}

export async function sendPartyDmMessage(
  toPartyId: string,
  text: string,
  token?: string
): Promise<{
  success: boolean;
  message: PartyDirectMessage;
  partner: PartyPublicUserCard;
}> {
  return partyRequest(
    "/api/party/dm/send",
    {
      method: "POST",
      body: JSON.stringify({ toPartyId, text }),
    },
    token
  );
}

export async function clearPartyDmConversation(
  partnerPartyId: string,
  token?: string
): Promise<{
  success: boolean;
  totalUnread: number;
  message: string;
}> {
  return partyRequest(
    `/api/party/dm/clear/${encodeURIComponent(partnerPartyId)}`,
    { method: "POST" },
    token
  );
}

export async function deletePartyDmMessage(
  messageId: string,
  partnerPartyId?: string,
  token?: string
): Promise<{
  success: boolean;
  messageId: string;
  conversationId: string;
  nextLastMessage: PartyDirectMessage | null;
  totalUnread: number;
  message: string;
}> {
  return partyRequest(
    "/api/party/dm/delete-message",
    {
      method: "POST",
      body: JSON.stringify({ messageId, partnerPartyId }),
    },
    token
  );
}

export async function reactToPartyDmMessage(
  messageId: string,
  emoji: string,
  token?: string
): Promise<{
  success: boolean;
  messageId: string;
  conversationId: string;
  reactions: Record<string, string>;
}> {
  return partyRequest(
    "/api/party/dm/react",
    {
      method: "POST",
      body: JSON.stringify({ messageId, emoji }),
    },
    token
  );
}

export async function markPartyDmRead(
  partnerPartyId: string,
  token?: string
): Promise<{
  success: boolean;
  readMessageIds: string[];
  totalUnread: number;
}> {
  return partyRequest(
    `/api/party/dm/read/${encodeURIComponent(partnerPartyId)}`,
    { method: "POST" },
    token
  );
}

export async function syncPartyDmsWithServer(
  messages: PartyDirectMessage[],
  token?: string
): Promise<{
  success: boolean;
  changed: boolean;
  totalUnread: number;
}> {
  return partyRequest(
    "/api/party/dm/sync",
    {
      method: "POST",
      body: JSON.stringify({ messages }),
    },
    token
  );
}

export async function claimPartyWatchXp(
  roomId: string,
  token?: string
): Promise<{
  success: boolean;
  grantedXp: number;
  mode?: "live" | "watch" | "none" | "cap_reached";
  dailyLimitReached?: boolean;
  dailyMinutesUsed?: number;
  dailyMinutesMax?: number;
  leveledUp?: boolean;
  newLevel?: number;
  profile: PartyUserProfile;
}> {
  return partyRequest(
    "/api/party/xp/watch",
    {
      method: "POST",
      body: JSON.stringify({ roomId }),
    },
    token
  );
}

export async function claimPartyShareXp(
  roomId: string,
  token?: string
): Promise<{
  success: boolean;
  grantedXp: number;
  cooldownSec?: number;
  dailyLimitReached?: boolean;
  usedToday?: number;
  remainingToday?: number;
  maxPerDay?: number;
  leveledUp?: boolean;
  newLevel?: number;
  profile: PartyUserProfile;
  message: string;
}> {
  return partyRequest(
    "/api/party/xp/share",
    {
      method: "POST",
      body: JSON.stringify({ roomId }),
    },
    token
  );
}

export async function claimPartyReferralXp(
  roomId: string,
  refPartyId: string,
  token?: string
): Promise<{ success: boolean; awarded?: boolean }> {
  return partyRequest(
    "/api/party/xp/referral",
    {
      method: "POST",
      body: JSON.stringify({ roomId, refPartyId }),
    },
    token
  );
}

export async function fetchPartySystemMessages(token?: string): Promise<{
  success: boolean;
  systemMessages: PartySystemMessage[];
}> {
  return partyRequest("/api/party/system-messages", { method: "GET" }, token);
}

export async function submitPartyReport(
  payload: {
    reportType: "account" | "comment";
    targetPartyId: string;
    reason: string;
    details?: string;
    evidenceMessageId?: string;
    evidenceCommentText?: string;
    evidenceCommentAtIso?: string;
    evidenceRoomId?: string;
    evidenceRoomTitle?: string;
  },
  token?: string
): Promise<{
  success: boolean;
  report: PartyReportRecord;
  message: string;
}> {
  return partyRequest(
    "/api/party/report",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

/* ==================== ADMIN PARTY CONTROL API ==================== */

export async function adminBanPartyUser(
  adminToken: string,
  payload: {
    partyId: string;
    duration: "unban" | "6h" | "12h" | "24h" | "7d" | "10d" | "custom" | "permanent" | string;
    customHours?: number;
    customDays?: number;
    reason?: string;
  }
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return partyRequest(
    "/api/admin/party/user/ban",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

export async function adminMutePartyUser(
  adminToken: string,
  payload: {
    partyId: string;
    duration: "unmute" | "1h" | "6h" | "12h" | "24h" | "7d" | "10d" | "custom" | "permanent" | string;
    customHours?: number;
    customDays?: number;
    reason?: string;
  }
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return partyRequest(
    "/api/admin/party/user/mute",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

export async function adminMicBanPartyUser(
  adminToken: string,
  payload: {
    partyId: string;
    duration: "unban" | "1h" | "6h" | "12h" | "24h" | "7d" | "10d" | "custom" | "permanent" | string;
    customHours?: number;
    customDays?: number;
    reason?: string;
  }
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return partyRequest(
    "/api/admin/party/user/mic-ban",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

export async function adminCreatePartySystemMessage(
  adminToken: string,
  payload: {
    title?: string;
    message: string;
    priority?: "normal" | "important" | "urgent";
  }
): Promise<{
  success: boolean;
  systemMessage: PartySystemMessage;
  message: string;
  adminData: AdminDashboardData;
}> {
  return partyRequest(
    "/api/admin/party/system-message",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

export async function adminDeletePartySystemMessage(
  adminToken: string,
  id: string
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return partyRequest(
    "/api/admin/party/system-message/delete",
    {
      method: "POST",
      body: JSON.stringify({ id }),
    },
    adminToken
  );
}

export async function adminActOnPartyReport(
  adminToken: string,
  payload: {
    reportId: string;
    actionType: PartyReportPenaltyType | "dismiss";
    duration?: string;
    customHours?: number;
    customDays?: number;
    reason?: string;
  }
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return partyRequest(
    "/api/admin/party/report/action",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

export async function adminDeletePartyReport(
  adminToken: string,
  reportId: string
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return partyRequest(
    "/api/admin/party/report/delete",
    {
      method: "POST",
      body: JSON.stringify({ reportId }),
    },
    adminToken
  );
}

export async function adminUpdatePartyUserCountry(
  adminToken: string,
  payload: { partyId: string; country: string }
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return partyRequest(
    "/api/admin/party/user/country",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

export async function adminClosePartyRoom(
  adminToken: string,
  payload: { roomId: string; reason?: string }
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return partyRequest(
    "/api/admin/party/room/close",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

export async function adminUpdatePlatformAdmins(
  adminToken: string,
  payload: { partyId: string; action: "add" | "remove" }
): Promise<{
  success: boolean;
  platformAdminPartyIds: string[];
  message: string;
  adminData: AdminDashboardData;
}> {
  return partyRequest(
    "/api/admin/party/platform-admins",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

export async function adminSetPartyUserLevel(
  adminToken: string,
  payload: { partyId: string; level: number }
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return partyRequest(
    "/api/admin/party/user/level",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

export async function adminDeletePartyUser(
  adminToken: string,
  partyId: string
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return partyRequest(
    "/api/admin/party/user/delete",
    {
      method: "POST",
      body: JSON.stringify({ partyId }),
    },
    adminToken
  );
}

export async function adminSetPartyVerifiedBadge(
  adminToken: string,
  payload: {
    partyId: string;
    color: PartyVerifiedBadgeColor | null;
    tag?: string;
  }
): Promise<{
  success: boolean;
  verifiedBadge: PartyVerifiedBadgeConfig | null;
  message: string;
  adminData: AdminDashboardData;
}> {
  return partyRequest(
    "/api/admin/party/user/verified-badge",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

/* ==================== IN-APP OFFICIAL / PLATFORM ADMIN CONSOLE API ==================== */

export async function platformAdminFetchOverview(partyToken?: string): Promise<{
  success: boolean;
  platformAdminPartyIds: string[];
  users: PartyUserProfile[];
  activeRooms: PartyRoomSummary[];
  reports: PartyReportRecord[];
  systemMessages: PartySystemMessage[];
  serviceSettings?: PartyServiceSettings;
  currencyConfig?: PartyCurrencyConfig;
  platformProfitSummary?: PartyPlatformProfitSummary;
  rechargeOrders?: PartyRechargeOrder[];
  withdrawalRequests?: PartyWithdrawalRequest[];
}> {
  return partyRequest("/api/party/platform-admin/overview", { method: "GET" }, partyToken);
}

export async function platformAdminBanUser(
  payload: {
    partyId: string;
    duration: string;
    customHours?: number;
    customDays?: number;
    reason?: string;
  },
  partyToken?: string
): Promise<{ success: boolean; message: string }> {
  return partyRequest(
    "/api/party/platform-admin/user/ban",
    { method: "POST", body: JSON.stringify(payload) },
    partyToken
  );
}

export async function platformAdminMicBanUser(
  payload: {
    partyId: string;
    duration: string;
    customHours?: number;
    customDays?: number;
    reason?: string;
  },
  partyToken?: string
): Promise<{ success: boolean; message: string }> {
  return partyRequest(
    "/api/party/platform-admin/user/mic-ban",
    { method: "POST", body: JSON.stringify(payload) },
    partyToken
  );
}

export async function platformAdminMuteUser(
  payload: {
    partyId: string;
    duration: string;
    customHours?: number;
    customDays?: number;
    reason?: string;
  },
  partyToken?: string
): Promise<{ success: boolean; message: string }> {
  return partyRequest(
    "/api/party/platform-admin/user/mute",
    { method: "POST", body: JSON.stringify(payload) },
    partyToken
  );
}

export async function platformAdminCloseRoom(
  payload: { roomId: string; reason?: string },
  partyToken?: string
): Promise<{ success: boolean; message: string }> {
  return partyRequest(
    "/api/party/platform-admin/room/close",
    { method: "POST", body: JSON.stringify(payload) },
    partyToken
  );
}

export async function platformAdminSendSystemMessage(
  payload: { title?: string; message: string; priority?: "normal" | "important" | "urgent" },
  partyToken?: string
): Promise<{ success: boolean; message: string; systemMessage: PartySystemMessage }> {
  return partyRequest(
    "/api/party/platform-admin/system-message",
    { method: "POST", body: JSON.stringify(payload) },
    partyToken
  );
}

export async function platformAdminActOnReport(
  payload: {
    reportId: string;
    actionType: PartyReportPenaltyType | "dismiss";
    duration?: string;
    customHours?: number;
    customDays?: number;
    reason?: string;
  },
  partyToken?: string
): Promise<{ success: boolean; message: string }> {
  return partyRequest(
    "/api/party/platform-admin/report/action",
    { method: "POST", body: JSON.stringify(payload) },
    partyToken
  );
}

export async function platformAdminUpdatePlatformAdmins(
  payload: { partyId: string; action: "add" | "remove" },
  partyToken?: string
): Promise<{ success: boolean; platformAdminPartyIds: string[]; message: string }> {
  return partyRequest(
    "/api/party/platform-admin/admins",
    { method: "POST", body: JSON.stringify(payload) },
    partyToken
  );
}

export async function platformAdminSetUserLevel(
  payload: { partyId: string; level: number },
  partyToken?: string
): Promise<{ success: boolean; level: number; xp: number; message: string }> {
  return partyRequest(
    "/api/party/platform-admin/user/level",
    { method: "POST", body: JSON.stringify(payload) },
    partyToken
  );
}

export async function platformAdminDeleteUser(
  partyId: string,
  partyToken?: string
): Promise<{ success: boolean; message: string }> {
  return partyRequest(
    "/api/party/platform-admin/user/delete",
    { method: "POST", body: JSON.stringify({ partyId }) },
    partyToken
  );
}

export async function platformAdminSetVerifiedBadge(
  payload: {
    partyId: string;
    color: PartyVerifiedBadgeColor | null;
    tag?: string;
  },
  partyToken?: string
): Promise<{
  success: boolean;
  verifiedBadge: PartyVerifiedBadgeConfig | null;
  message: string;
}> {
  return partyRequest(
    "/api/party/platform-admin/user/verified-badge",
    { method: "POST", body: JSON.stringify(payload) },
    partyToken
  );
}

/* ==================== WALLET, WITHDRAWALS, GIFTING & SERVICES API ==================== */

export interface PartyWalletOverviewResponse {
  success: boolean;
  walletCoins: number;
  withdrawalDiamonds: number;
  walletTransactions: PartyWalletTransaction[];
  serviceSettings: PartyServiceSettings;
  currencyConfig?: PartyCurrencyConfig;
  diamondRateLabel?: string;
  isTrialAdmin: boolean;
  canUseWallet: boolean;
  canUseGifting: boolean;
  canUseGameWallet: boolean;
  packs: PartyRechargePackTemplate[];
  gifts: PartyGiftCatalogItem[];
  rechargeOrders?: PartyRechargeOrder[];
  withdrawalRequests: PartyWithdrawalRequest[];
  minWithdrawalDiamonds: number;
  hostDiamondSharePct?: number;
  agentProgramEnabled?: boolean;
  withdrawalSchedule?: PartyWithdrawalScheduleStatus;
}

export async function fetchPartyWallet(token?: string): Promise<PartyWalletOverviewResponse> {
  return partyRequest("/api/party/wallet", { method: "GET" }, token);
}

export async function submitPartyRechargeOrder(
  payload: { packId: string; utrRef: string; paymentNote?: string },
  token?: string
): Promise<{
  success: boolean;
  order: PartyRechargeOrder;
  rechargeOrders: PartyRechargeOrder[];
  message: string;
}> {
  return partyRequest(
    "/api/party/wallet/recharge-order",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function trialRechargePartyWallet(
  payload: { packId?: string; customCoins?: number },
  token?: string
): Promise<{
  success: boolean;
  walletCoins: number;
  withdrawalDiamonds: number;
  walletTransactions: PartyWalletTransaction[];
  message: string;
}> {
  return partyRequest(
    "/api/party/wallet/trial-recharge",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function requestPartyDiamondWithdrawal(
  payload: { diamonds: number; payoutMethod: string; payoutAccount: string },
  token?: string
): Promise<{
  success: boolean;
  request: PartyWithdrawalRequest;
  walletCoins: number;
  withdrawalDiamonds: number;
  walletTransactions: PartyWalletTransaction[];
  message: string;
}> {
  return partyRequest(
    "/api/party/wallet/withdraw-request",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function sendPartyRoomGift(
  roomId: string,
  payload: {
    giftId: string;
    quantity: 1 | 5 | 10 | 66;
    targetMode: "single" | "all_seated";
    targetPartyId?: string;
  },
  token?: string
): Promise<{
  success: boolean;
  giftEvent: PartyGiftSendEvent;
  walletCoins: number;
  withdrawalDiamonds: number;
  walletTransactions: PartyWalletTransaction[];
  profile?: PartyUserProfile;
  message: string;
}> {
  return partyRequest(
    `/api/party/rooms/${encodeURIComponent(roomId)}/gift`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function platformAdminUpdateServices(
  payload: Partial<PartyServiceSettings>,
  partyToken?: string
): Promise<{
  success: boolean;
  serviceSettings: PartyServiceSettings;
  message: string;
}> {
  return partyRequest(
    "/api/party/platform-admin/services",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    partyToken
  );
}

export async function platformAdminAdjustWallet(
  payload: {
    partyId: string;
    coinsDelta?: number;
    diamondsDelta?: number;
    note?: string;
  },
  partyToken?: string
): Promise<{
  success: boolean;
  user: PartyUserProfile;
  message: string;
}> {
  return partyRequest(
    "/api/party/platform-admin/wallet/adjust",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    partyToken
  );
}

export async function platformAdminActOnWithdrawal(
  payload: {
    requestId: string;
    status: PartyWithdrawalStatus;
    adminNote?: string;
    payoutRef?: string;
  },
  partyToken?: string
): Promise<{
  success: boolean;
  request: PartyWithdrawalRequest;
  message: string;
}> {
  return partyRequest(
    "/api/party/platform-admin/withdrawals/action",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    partyToken
  );
}

export async function platformAdminActOnRechargeOrder(
  payload: {
    orderId: string;
    status: Exclude<PartyRechargeOrderStatus, "PENDING">;
    adminNote?: string;
  },
  partyToken?: string
): Promise<{
  success: boolean;
  order: PartyRechargeOrder;
  message: string;
}> {
  return partyRequest(
    "/api/party/platform-admin/recharge-orders/action",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    partyToken
  );
}

/* ==================== LUDO UNIFIED UDAN COINS WALLET & SOLO BETTING ==================== */

export async function fetchPartyLudoWallet(token?: string): Promise<{
  success: boolean;
  credits: number;
  walletCoins?: number;
  withdrawalDiamonds?: number;
  gameWalletServiceEnabled?: boolean;
  canPlayCoinGames?: boolean;
  poppoCoins: number;
}> {
  return partyRequest("/api/party/ludo/wallet", { method: "GET" }, token);
}

export async function startSoloLudoBet(
  payload: { betCredits: number; playerCount: number },
  token?: string
): Promise<{
  success: boolean;
  credits: number;
  potCredits: number;
  matchToken: string;
  message?: string;
}> {
  return partyRequest(
    "/api/party/ludo/solo/start",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function settleSoloLudoBet(
  payload: { matchToken: string; humanWon: boolean },
  token?: string
): Promise<{
  success: boolean;
  credits: number;
  wonCredits: number;
  message?: string;
}> {
  return partyRequest(
    "/api/party/ludo/solo/settle",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

/* ==================== AGENCY PROGRAM & PLATFORM PRICING API ==================== */

export interface PartyAgencyOverviewResponse {
  success: boolean;
  agentProgramEnabled: boolean;
  currencyConfig: PartyCurrencyConfig;
  profile: PartyUserProfile;
  connectedAgent: PartyPublicUserCard | null;
  agentTier: number;
  agentCode?: string;
  agentCommissionPct: number;
  agentEarningsDiamonds: number;
  presentWeekKey?: string;
  presentWeekLabel?: string;
  lastWeekKey?: string;
  lastWeekLabel?: string;
  rolling15dLabel?: string;
  rolling15dTotalDiamonds?: number;
  rolling15dTotalMinutes?: number;
  autoUpgradeInfo?: {
    level: 1 | 2 | 3 | 4;
    tierName: string;
    ratePct: number;
    platformNetProfitPct: number;
    rolling15dDiamonds?: number;
    weeklyDiamonds: number;
    nextLevel: 2 | 3 | 4 | null;
    nextTierName: string | null;
    nextLevelPct: number | null;
    nextLevelMinDiamonds: number | null;
    remainingDiamonds: number;
    progressPct: number;
  };
  weeklyTaskInfo?: {
    eligible: boolean;
    weekKey: string;
    weekLabel: string;
    targetMinutes: number;
    rewardDiamonds: number;
    progressMinutes: number;
    completed: boolean;
    claimed: boolean;
    canClaim: boolean;
  };
  linkedHosts: PartyAgencyHostRecord[];
  agentCoinTrades?: import("../types/party").PartyCoinTradeRecord[];
  diamondConversionConfig?: {
    hostPct: number;
    agentPct: number;
    minDiamonds: number;
    minAgentCoinSell: number;
  };
}

export async function claimWeeklyHostTask(token?: string): Promise<{
  success: boolean;
  rewardDiamonds: number;
  walletCoins: number;
  withdrawalDiamonds: number;
  walletTransactions: import("../types/party").PartyWalletTransaction[];
  profile: PartyUserProfile;
  message: string;
}> {
  return partyRequest("/api/party/agency/claim-weekly-task", { method: "POST" }, token);
}

export async function fetchPartyAgency(token?: string): Promise<PartyAgencyOverviewResponse> {
  return partyRequest("/api/party/agency", { method: "GET" }, token);
}

export async function bindPartyAgent(
  agentCodeOrPartyId: string,
  token?: string
): Promise<{
  success: boolean;
  connectedAgent: PartyPublicUserCard;
  profile: PartyUserProfile;
  message: string;
}> {
  return partyRequest(
    "/api/party/agency/bind",
    {
      method: "POST",
      body: JSON.stringify({ agentCode: agentCodeOrPartyId, agentPartyId: agentCodeOrPartyId }),
    },
    token
  );
}

export async function lookupAgencyBuyer(
  partyId: string,
  token?: string
): Promise<{
  success: boolean;
  buyer: PartyPublicUserCard;
}> {
  return partyRequest(
    `/api/party/agency/lookup-buyer?partyId=${encodeURIComponent(partyId)}`,
    { method: "GET" },
    token
  );
}

export async function convertDiamondsToCoins(
  diamonds: number,
  token?: string
): Promise<{
  success: boolean;
  diamondsConverted: number;
  coinsCredited: number;
  ratePct: number;
  walletCoins: number;
  withdrawalDiamonds: number;
  walletTransactions: import("../types/party").PartyWalletTransaction[];
  profile: PartyUserProfile;
  message: string;
}> {
  return partyRequest(
    "/api/party/agency/convert-diamonds",
    {
      method: "POST",
      body: JSON.stringify({ diamonds }),
    },
    token
  );
}

export async function sellCoinsAsAgent(
  payload: { buyerPartyId: string; coins: number; note?: string },
  token?: string
): Promise<{
  success: boolean;
  trade: import("../types/party").PartyCoinTradeRecord;
  walletCoins: number;
  withdrawalDiamonds: number;
  walletTransactions: import("../types/party").PartyWalletTransaction[];
  profile: PartyUserProfile;
  message: string;
}> {
  return partyRequest(
    "/api/party/agency/sell-coins",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function platformAdminUpdateCurrency(
  payload: Partial<PartyCurrencyConfig>,
  partyToken?: string
): Promise<{
  success: boolean;
  currencyConfig: PartyCurrencyConfig;
  message: string;
}> {
  return partyRequest(
    "/api/party/platform-admin/currency",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    partyToken
  );
}

export async function platformAdminSetAgent(
  payload: {
    partyId?: string;
    agentLevel?: number;
    hostPartyId?: string;
    agentPartyId?: string;
  },
  partyToken?: string
): Promise<{
  success: boolean;
  user: PartyUserProfile;
  message: string;
}> {
  return partyRequest(
    "/api/party/platform-admin/agent/set",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    partyToken
  );
}
