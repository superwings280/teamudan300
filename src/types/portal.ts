import type { PartyDatabaseSlice, PartyRoomSummary } from "./party.ts";
import type { SlotDatabaseSlice } from "./slot.ts";

export type LanguageCode = "en" | "hi" | "hinglish";

export interface PortalConfig {
  APP_NAME: string;
  AGENCY_NAME: string;
  AGENCY_ID: string;
  ADMIN_USER?: string;
  ADMIN_PASS?: string;
  ADMIN_PASS_HASH?: string;
  ADMIN_PASS_UPDATED_AT?: string;
  CERT_SIGNATORY: string;
  LOGO_TYPE: "IMAGE" | "ICON";
  LOGO_URL: string;
  LOGO_ICON: string;
  DOWNLOAD_URL: string;
  SUPPORT_URL: string;
  GALLERY_URL: string;
  THEME_BG: string;
  THEME_ACCENT: string;
  THEME_SECONDARY: string;
  THEME_GOLD: string;
  TICKER_TEXT: string;
  STAT_1_VAL: string;
  STAT_1_LBL: string;
  STAT_2_VAL: string;
  STAT_2_LBL: string;
  STAT_3_VAL: string;
  STAT_3_LBL: string;
  STAT_4_VAL: string;
  STAT_4_LBL: string;
  SHOW_NEWS: "YES" | "NO";
  SHOW_DOWNLOAD: "YES" | "NO";
  SHOW_AGENCY: "YES" | "NO";
  SHOW_NOC: "YES" | "NO";
  SHOW_FEEDBACK: "YES" | "NO";
  SHOW_FAQ: "YES" | "NO";
  SHOW_SUPPORT: "YES" | "NO";
  GOOGLE_SHEET_ID?: string;
  GOOGLE_SHEET_WEBHOOK_URL?: string;
  CREATOR_DASHBOARD_SOURCE_URL?: string;
  PREVIOUS_RECORDS_SHEET_URL?: string;
  DEFAULT_LANG: LanguageCode;
  [key: string]: string | undefined;
}

export type CreatorFeedbackCategory = "SUGGESTION" | "COMPLAINT" | "SUPPORT" | "APPRECIATION";
export type CreatorFeedbackStatus = "NEW" | "REVIEWED" | "RESOLVED";

export interface CreatorFeedbackRecord {
  feedback_id: string;
  submitted_at: string;
  created_at_iso?: string;
  category: CreatorFeedbackCategory;
  rating: number;
  host_id: string;
  host_name: string;
  anonymous: boolean;
  message: string;
  status: CreatorFeedbackStatus;
  admin_note: string;
  sheet_synced: boolean;
  sheet_sync_error?: string;
}

export type AgencyApplicationStatus = "NEW" | "CONTACTED" | "APPROVED";

export interface AgencyApplicationRecord {
  application_id: string;
  submitted_at: string;
  created_at_iso?: string;
  agency_name: string;
  whatsapp_number: string;
  host_count: number;
  recipient_email: string;
  email_status: "SENT" | "PENDING_ACTIVATION" | "QUEUED" | "PORTAL_ONLY";
  email_provider?: string;
  email_note?: string;
  sheet_synced?: boolean;
  status: AgencyApplicationStatus;
  admin_note: string;
}

export interface NocPolicyTier {
  tier_id: string;
  level_range: string;
  fee_usd: string;
  guarantee_en: string;
  guarantee_hi: string;
  guarantee_hinglish: string;
  active: "YES" | "NO";
}

export type NocStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface NocRequestRecord {
  request_id: string;
  submitted_at: string;
  host_id: string;
  host_name: string;
  level_range: string;
  fee_usd: string;
  contact: string;
  reason: string;
  payment_ref: string;
  status: NocStatus;
  certificate_no: string;
  approved_at: string;
  approved_by: string;
  admin_note: string;
  agency_name?: string;
  agency_id?: string;
}

export interface NewsItem {
  id: string;
  tag: string;
  title_en: string;
  title_hi: string;
  title_hinglish: string;
  date: string;
  link: string;
  content: string;
  pinned: boolean;
}

export interface HubButtonItem {
  id: string;
  icon: string;
  title_en: string;
  title_hi: string;
  title_hinglish: string;
  sub_en: string;
  sub_hi: string;
  sub_hinglish: string;
  url: string;
  badge: string;
  active: "YES" | "NO";
}

export interface FaqItem {
  id: string;
  q_en: string;
  q_hi: string;
  q_hinglish: string;
  a_en: string;
  a_hi: string;
  a_hinglish: string;
  active: "YES" | "NO";
}

export type TranslationsMap = Record<
  string,
  {
    en: string;
    hi: string;
    hinglish: string;
  }
>;

export interface PublicPortalData {
  config: PortalConfig;
  nocPolicy: NocPolicyTier[];
  news: NewsItem[];
  buttons: HubButtonItem[];
  faqs: FaqItem[];
  translations: TranslationsMap;
  generatedAt: number;
}

export interface AdminSecurityInfo {
  username: string;
  envManaged: boolean;
  passwordUpdatedAt: string;
}

export interface SheetSyncStatus {
  active: boolean;
  intervalSeconds: number;
  spreadsheetId: string;
  webhookConfigured: boolean;
  inFlight: boolean;
  lastSyncAtIso: string;
  nextSyncAtIso: string;
  lastError: string;
  syncCount: number;
  lastPulledChanges: number;
}

export interface AdminDashboardData {
  config: PortalConfig;
  security: AdminSecurityInfo;
  nocPolicy: NocPolicyTier[];
  nocRequests: NocRequestRecord[];
  feedback: CreatorFeedbackRecord[];
  agencyApplications?: AgencyApplicationRecord[];
  news: NewsItem[];
  buttons: HubButtonItem[];
  faqs: FaqItem[];
  slotData: SlotDatabaseSlice;
  partyData?: PartyDatabaseSlice;
  activePartyRooms?: PartyRoomSummary[];
  sheetSyncStatus?: SheetSyncStatus;
  publicData: PublicPortalData;
}

export interface SheetSyncTombstones {
  profiles: Record<string, number>;
  nocRequests: Record<string, number>;
  feedback: Record<string, number>;
  redemptions: Record<string, number>;
  archive?: Record<string, number>;
  agencyApplications?: Record<string, number>;
  partyUsers?: Record<string, number>;
  partyRooms?: Record<string, number>;
  partyMessages?: Record<string, number>;
  partySystemMessages?: Record<string, number>;
  partyReports?: Record<string, number>;
}

export interface SheetPartyUserSyncBaseline {
  name: string;
  gender: string;
  dob: string;
  country: string;
  dpLabel: string;
  bio: string;
  xp: number;
  level?: number;
  bannedUntilIso: string;
  banReason: string;
  globalCommentMutedUntilIso: string;
  globalMuteReason: string;
  globalMicBannedUntilIso?: string;
  globalMicBanReason?: string;
  blacklistCsv: string;
  followersCsv?: string;
  followingCsv?: string;
  liveMinutesTotal?: number;
  equippedFrameId?: string;
  equippedEntryBadgeId?: string;
  privacyAccepted?: boolean;
}

export interface SheetPartyRoomSyncBaseline {
  title: string;
  notice: string;
  theme: string;
  isActive: boolean;
  seenActiveInSheet?: boolean;
  createdAtIso?: string;
}

export interface SheetSyncSnapshot {
  initialized: boolean;
  syncedAtIso: string;
  settings: Record<string, string>;
  nocPolicyJson: string;
  profileIds: string[];
  rankingEntryKeys?: string[];
  nocRequestIds: string[];
  feedbackIds: string[];
  redemptionIds: string[];
  archiveIds: string[];
  agencyApplicationIds?: string[];
  partyUserIds?: string[];
  partyRoomIds?: string[];
  partyMessageIds?: string[];
  partySystemMessageIds?: string[];
  partyReportIds?: string[];
  nocRequestBaselines: Record<
    string,
    { status: string; admin_note: string; certificate_no: string }
  >;
  feedbackBaselines: Record<string, { status: string; admin_note: string }>;
  redemptionBaselines: Record<string, { status: string; adminNote: string }>;
  partyUserBaselines?: Record<string, SheetPartyUserSyncBaseline>;
  partyRoomBaselines?: Record<string, SheetPartyRoomSyncBaseline>;
  closedRoomTimestamps?: Record<string, number>;
  deletedTombstones: SheetSyncTombstones;
}

export interface StoredPortalDatabase {
  config: PortalConfig;
  nocPolicy: NocPolicyTier[];
  nocRequests: NocRequestRecord[];
  feedback: CreatorFeedbackRecord[];
  agencyApplications?: AgencyApplicationRecord[];
  news: NewsItem[];
  buttons: HubButtonItem[];
  faqs: FaqItem[];
  translations: TranslationsMap;
  slotData?: SlotDatabaseSlice;
  partyData?: PartyDatabaseSlice;
  sheetSyncSnapshot?: SheetSyncSnapshot;
}

export interface CreatorTaskRecord {
  hostName: string;
  userId: string;
  last6DayGifting: string;
  last6DayLiveTime: string;
  tomorrowTask: string;
  taskHour: string;
  forNextTask: string;
  currentRank: string;
  taskDate: string;
  lastUpdate: string;
}

export interface CreatorMonthlyRecord {
  hostName: string;
  userId: string;
  totalLiveDuration: string;
  totalGiftReceived: string;
  totalGameTipsGuardian: string;
  totalPlatformReward: string;
  totalReceivedPoints: string;
  totalINREarned: string;
  inrNumeric: number;
  pointsNumeric: number;
  month: string;
  tabName?: string;
  gid?: string;
  lastUpdate: string;
}

export interface CreatorDashboardResponse {
  success: boolean;
  found: boolean;
  hostId: string;
  hostName: string;
  tomorrowTask: CreatorTaskRecord | null;
  currentMonth: CreatorMonthlyRecord[];
  generatedAt: string;
  source: "live" | "fallback";
  message?: string;
}

export interface PreviousRecordTab {
  name: string;
  label: string;
  gid: string;
  year: number;
  month: number;
}

export interface PreviousRecordsResponse {
  success: boolean;
  found: boolean;
  hostId: string;
  hostName: string;
  selectedGid: string;
  tabs: PreviousRecordTab[];
  records: CreatorMonthlyRecord[];
  summary: {
    monthsCount: number;
    totalInrNumeric: number;
    totalPointsNumeric: number;
    latestMonth: string;
  };
  syncedAt: string;
  message?: string;
}
