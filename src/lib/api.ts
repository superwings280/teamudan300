import type {
  AdminDashboardData,
  AgencyApplicationRecord,
  AgencyApplicationStatus,
  CreatorFeedbackCategory,
  CreatorFeedbackRecord,
  CreatorFeedbackStatus,
  FaqItem,
  HubButtonItem,
  NewsItem,
  NocPolicyTier,
  NocRequestRecord,
  NocStatus,
  PortalConfig,
  PublicPortalData,
} from "../types/portal";
import type {
  SlotGameConfig,
  SlotLeaderboardRow,
  SlotLuckyDropResponse,
  SlotOverviewResponse,
  SlotPlayerProfile,
  SlotRedemptionRecord,
  SlotRedemptionStatus,
  SlotSpinResponse,
} from "../types/slot";

export class ApiError extends Error {
  status: number;
  authRequired?: boolean;
  needsPasswordSetup?: boolean;
  field?: string;

  constructor(
    message: string,
    status: number,
    meta?: { authRequired?: boolean; needsPasswordSetup?: boolean; field?: string }
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.authRequired = meta?.authRequired;
    this.needsPasswordSetup = meta?.needsPasswordSetup;
    this.field = meta?.field;
  }
}

async function apiRequest<T>(url: string, options: RequestInit = {}, token?: string): Promise<T> {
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
    needsPasswordSetup?: boolean;
    field?: string;
  };
  if (!res.ok) {
    throw new ApiError(data.message || `Request failed (${res.status})`, res.status, {
      authRequired: data.authRequired,
      needsPasswordSetup: data.needsPasswordSetup,
      field: data.field,
    });
  }
  return data;
}

export async function fetchPublicPortalData(forceSheetRefresh = false): Promise<PublicPortalData> {
  const url = forceSheetRefresh ? "/api/portal?refresh=1" : "/api/portal";
  const res = await apiRequest<{ success: boolean; data: PublicPortalData }>(url);
  return res.data;
}

export async function submitCreatorFeedback(payload: {
  category: CreatorFeedbackCategory;
  rating: number;
  hostId: string;
  hostName: string;
  anonymous: boolean;
  message: string;
}): Promise<{ success: boolean; record: CreatorFeedbackRecord; message: string }> {
  return apiRequest("/api/feedback/submit", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function submitAgencyApplication(payload: {
  agencyName: string;
  whatsappNumber: string;
  hostCount: number;
}): Promise<{ success: boolean; record: AgencyApplicationRecord; message: string }> {
  return apiRequest("/api/agency-apply", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function submitNocLeaveRequest(payload: {
  hostId: string;
  hostName: string;
  levelRange: string;
  feeUsd: string;
  contact: string;
  paymentRef: string;
  reason: string;
}): Promise<{ success: boolean; request: NocRequestRecord }> {
  return apiRequest("/api/noc/submit", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function lookupNocByQuery(
  query: string
): Promise<{ success: boolean; records: NocRequestRecord[] }> {
  return apiRequest(`/api/noc/lookup?q=${encodeURIComponent(query)}`);
}

export async function fetchCreatorDashboard(
  hostId: string,
  refresh = false
): Promise<import("../types/portal").CreatorDashboardResponse> {
  const qs = new URLSearchParams({ hostId: hostId.trim() });
  if (refresh) qs.set("refresh", "1");
  return apiRequest(`/api/creator-dashboard?${qs.toString()}`);
}

export async function fetchPreviousRecordTabs(
  refresh = false
): Promise<{
  success: boolean;
  sheetId: string;
  tabs: import("../types/portal").PreviousRecordTab[];
  totalTabsInSheet: number;
  syncedAt: string;
}> {
  const url = refresh ? "/api/creator-records/tabs?refresh=1" : "/api/creator-records/tabs";
  return apiRequest(url);
}

export async function fetchPreviousRecords(
  hostId: string,
  gid = "all",
  refresh = false
): Promise<import("../types/portal").PreviousRecordsResponse> {
  const qs = new URLSearchParams({
    hostId: hostId.trim(),
    gid: gid || "all",
  });
  if (refresh) qs.set("refresh", "1");
  return apiRequest(`/api/creator-records?${qs.toString()}`);
}

export async function fetchAdminAuthStatus(): Promise<{
  success: boolean;
  setupRequired: boolean;
  envManaged: boolean;
  usernameHint: string;
}> {
  return apiRequest("/api/admin/status", { method: "GET" });
}

export async function setupAdminCredentials(
  username: string,
  password: string
): Promise<{ success: boolean; token: string; message: string; adminData: AdminDashboardData }> {
  return apiRequest("/api/admin/setup", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export async function adminLoginRequest(
  username: string,
  password: string
): Promise<{ success: boolean; token: string; adminData: AdminDashboardData }> {
  return apiRequest("/api/admin/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export async function adminLogoutRequest(token: string): Promise<{ success: boolean; message: string }> {
  return apiRequest("/api/admin/logout", { method: "POST" }, token);
}

export async function updateAdminCredentials(
  token: string,
  payload: { currentPassword: string; newUsername: string; newPassword?: string }
): Promise<{ success: boolean; token: string; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    "/api/admin/credentials",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function fetchAdminDashboard(
  token: string,
  forceSheetRefresh = false,
  skipSync = false
): Promise<{ success: boolean; adminData: AdminDashboardData }> {
  const url = forceSheetRefresh
    ? "/api/admin/dashboard?refresh=1"
    : skipSync
      ? "/api/admin/dashboard?skipSync=1"
      : "/api/admin/dashboard";
  return apiRequest(url, { method: "GET" }, token);
}

export async function updateFeedbackAdmin(
  token: string,
  payload: { feedback_id: string; status: CreatorFeedbackStatus; admin_note: string }
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    "/api/admin/feedback/update",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function deleteFeedbackAdmin(
  token: string,
  feedbackId: string
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    `/api/admin/feedback/${encodeURIComponent(feedbackId)}`,
    { method: "DELETE" },
    token
  );
}

export async function syncFeedbackSheetAdmin(
  token: string,
  webhookUrl?: string
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    "/api/admin/feedback/sync-sheet",
    {
      method: "POST",
      body: JSON.stringify({ webhookUrl }),
    },
    token
  );
}

export async function updateAgencyApplicationAdmin(
  token: string,
  payload: { application_id: string; status: AgencyApplicationStatus; admin_note: string }
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    "/api/admin/agency-apply/update",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function deleteAgencyApplicationAdmin(
  token: string,
  applicationId: string
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    `/api/admin/agency-apply/${encodeURIComponent(applicationId)}`,
    { method: "DELETE" },
    token
  );
}

export async function updateNocRequestAdmin(
  token: string,
  payload: { request_id: string; status: NocStatus; admin_note: string }
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    "/api/admin/noc/update",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function deleteNocRequestAdmin(
  token: string,
  requestId: string
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(`/api/admin/noc/${encodeURIComponent(requestId)}`, { method: "DELETE" }, token);
}

export async function saveAdminSettings(
  token: string,
  settings: Partial<PortalConfig>
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    "/api/admin/settings",
    {
      method: "POST",
      body: JSON.stringify(settings),
    },
    token
  );
}

export async function saveAdminNocPolicy(
  token: string,
  tiers: NocPolicyTier[]
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    "/api/admin/policy",
    {
      method: "POST",
      body: JSON.stringify({ tiers }),
    },
    token
  );
}

export async function saveAdminNews(
  token: string,
  news: NewsItem[]
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    "/api/admin/news",
    {
      method: "POST",
      body: JSON.stringify({ news }),
    },
    token
  );
}

export async function saveAdminButtons(
  token: string,
  buttons: HubButtonItem[]
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    "/api/admin/buttons",
    {
      method: "POST",
      body: JSON.stringify({ buttons }),
    },
    token
  );
}

export async function saveAdminFaqs(
  token: string,
  faqs: FaqItem[]
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    "/api/admin/faqs",
    {
      method: "POST",
      body: JSON.stringify({ faqs }),
    },
    token
  );
}

export async function resetPortalDefaultsAdmin(
  token: string
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest("/api/admin/reset", { method: "POST" }, token);
}

/* ======================== 3D SLOT ARCADE PLAYER API ======================== */

export async function fetchSlotOverview(
  playerToken?: string,
  forceSheetRefresh = false
): Promise<SlotOverviewResponse> {
  const url = forceSheetRefresh ? "/api/slot/overview?refresh=1" : "/api/slot/overview";
  return apiRequest<SlotOverviewResponse>(url, { method: "GET" }, playerToken);
}

export async function registerSlotProfile(payload: {
  poppoId: string;
  name: string;
  phone: string;
  password: string;
  dp: string;
}): Promise<{
  success: boolean;
  isNew: boolean;
  sessionToken: string;
  message: string;
  profile: SlotPlayerProfile;
  overview: SlotOverviewResponse;
}> {
  return apiRequest("/api/slot/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function loginSlotProfile(payload: {
  identifier: string;
  password: string;
  verifyPhone?: string;
}): Promise<{
  success: boolean;
  sessionToken: string;
  message: string;
  profile: SlotPlayerProfile;
  overview: SlotOverviewResponse;
}> {
  return apiRequest("/api/slot/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function logoutSlotProfile(
  playerToken?: string
): Promise<{ success: boolean; message: string }> {
  return apiRequest("/api/slot/logout", { method: "POST" }, playerToken);
}

export async function saveSlotProfile(
  payload: {
    name: string;
    dp: string;
  },
  playerToken?: string
): Promise<{
  success: boolean;
  isNew: boolean;
  message: string;
  profile: SlotPlayerProfile;
  overview: SlotOverviewResponse;
}> {
  return apiRequest(
    "/api/slot/profile",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    playerToken
  );
}

export async function claimSlotDailyReward(playerToken?: string): Promise<{
  success: boolean;
  message: string;
  grantedCredits: number;
  profile: SlotPlayerProfile;
  leaderboard?: SlotLeaderboardRow[];
}> {
  return apiRequest("/api/slot/daily-claim", { method: "POST" }, playerToken);
}

export async function claimSlotLuckyDrop(playerToken?: string): Promise<SlotLuckyDropResponse> {
  return apiRequest<SlotLuckyDropResponse>(
    "/api/slot/lucky-drop",
    { method: "POST" },
    playerToken
  );
}

export async function spinSlotReels(
  betCredits: number,
  playerToken?: string
): Promise<SlotSpinResponse> {
  return apiRequest<SlotSpinResponse>(
    "/api/slot/spin",
    {
      method: "POST",
      body: JSON.stringify({ betCredits }),
    },
    playerToken
  );
}

export async function redeemSlotPoppoCoins(
  payload: {
    targetPoppoId: string;
    coins: number;
  },
  playerToken?: string
): Promise<{
  success: boolean;
  message: string;
  redemption: SlotRedemptionRecord;
  profile: SlotPlayerProfile;
  redemptions: SlotRedemptionRecord[];
}> {
  return apiRequest(
    "/api/slot/redeem",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    playerToken
  );
}

export async function convertSlotCoinsToCredits(
  payload: {
    coins: number;
  },
  playerToken?: string
): Promise<{
  success: boolean;
  message: string;
  addedCredits: number;
  profile: SlotPlayerProfile;
  leaderboard?: SlotLeaderboardRow[];
}> {
  return apiRequest(
    "/api/slot/convert",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    playerToken
  );
}

/* ======================== 3D SLOT ARCADE ADMIN API ======================== */

export async function saveAdminSlotConfig(
  token: string,
  config: Partial<SlotGameConfig>
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    "/api/admin/slot/config",
    {
      method: "POST",
      body: JSON.stringify(config),
    },
    token
  );
}

export async function updateAdminSlotRedemption(
  token: string,
  payload: { redemptionId: string; status: SlotRedemptionStatus; adminNote: string }
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    "/api/admin/slot/redemption/update",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function deleteAdminSlotRedemption(
  token: string,
  redemptionId: string
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    `/api/admin/slot/redemption/${encodeURIComponent(redemptionId)}`,
    { method: "DELETE" },
    token
  );
}

export async function awardAdminSlotLeaderboard(
  token: string
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest("/api/admin/slot/award-leaderboard", { method: "POST" }, token);
}

export async function pruneAdminSlotRankings(
  token: string
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest("/api/admin/slot/prune-rankings", { method: "POST" }, token);
}

export async function adjustAdminSlotPlayer(
  token: string,
  payload: {
    poppoId: string;
    addCoins?: number;
    addCredits?: number;
    setCoins?: number;
    setCredits?: number;
    setName?: string;
    resetName?: boolean;
    removeDp?: boolean;
    setDp?: string;
  }
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    "/api/admin/slot/adjust-player",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function createAdminSlotPlayer(
  token: string,
  payload: {
    poppoId: string;
    name: string;
    phone: string;
    password: string;
    credits?: number;
    poppoCoins?: number;
    dp?: string;
  }
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    "/api/admin/slot/player/create",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function deleteAdminSlotPlayer(
  token: string,
  poppoId: string
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    `/api/admin/slot/player/${encodeURIComponent(poppoId)}`,
    { method: "DELETE" },
    token
  );
}

export async function snapshotAdminSlotTop3Archive(
  token: string
): Promise<{ success: boolean; message: string; archivedCount: number; adminData: AdminDashboardData }> {
  return apiRequest("/api/admin/slot/archive-top3", { method: "POST" }, token);
}

export async function payAdminSlotArchiveWinner(
  token: string,
  payload: { archiveId?: string; istDayKey?: string; adminNote?: string }
): Promise<{ success: boolean; message: string; paidCount: number; adminData: AdminDashboardData }> {
  return apiRequest(
    "/api/admin/slot/archive-top3/pay",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    token
  );
}

export async function syncAdminSlotSheet(
  token: string,
  webhookUrl?: string
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    "/api/admin/slot/sync-sheet",
    {
      method: "POST",
      body: JSON.stringify({ webhookUrl }),
    },
    token
  );
}

export async function connectAdminSheetWebhook(
  token: string,
  webhookUrl: string
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest(
    "/api/admin/sheet/connect",
    {
      method: "POST",
      body: JSON.stringify({ webhookUrl }),
    },
    token
  );
}

export async function triggerAdminSheetSyncNow(
  token: string
): Promise<{ success: boolean; message: string; adminData: AdminDashboardData }> {
  return apiRequest("/api/admin/sheet/sync-now", { method: "POST" }, token);
}
