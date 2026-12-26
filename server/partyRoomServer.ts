import crypto from "crypto";
import fs from "fs";
import type http from "http";
import path from "path";
import type { Express, NextFunction, Request, Response } from "express";
import { WebSocket, WebSocketServer } from "ws";
import {
  OFFICIAL_PLATFORM_ADMIN_ID,
  PARTY_CHAT_BUBBLES,
  PARTY_ENTRY_BADGES,
  PARTY_PROFILE_FRAMES,
  PARTY_ROOM_THEMES,
  PARTY_SEAT_REACTIONS,
  PARTY_XP_REWARDS,
  calculateAgeFromDob,
  calculatePartyLevel,
  formatRemainingRestriction,
  getDailyRoomTimeUsage,
  getDailyShareUsage,
  getPartyChatBubble,
  getPartyDailyDateKey,
  getPartyEntryBadge,
  getPartyRoomThemeSpec,
  getWeeklyLiveRecordMeta,
  getXpThresholdForLevel,
  isOfficialPlatformId,
  isPartyRoomThemeUnlocked,
  isTimeRestrictionActive,
  normalizeCanonicalEmail,
  normalizePartyIdInput,
  pruneWeeklyLiveRecords,
  pruneWeeklyTopGifters,
  resolvePlatformAdminIds,
} from "../src/lib/partyEngine.ts";
import {
  LUDO_COLORS,
  applyLudoDiceRoll,
  applyLudoTokenMove,
  chooseSmartBotTokenIndex,
} from "../src/lib/partyLudoEngine.ts";
import {
  DEFAULT_PARTY_CURRENCY_CONFIG,
  DEFAULT_PARTY_SERVICE_SETTINGS,
  HOST_WEEKLY_TASK_REWARD_DIAMONDS,
  HOST_WEEKLY_TASK_TARGET_MINUTES,
  PARTY_GIFT_CATALOG,
  PARTY_RECHARGE_PACKS,
  PARTY_ROOM_TAG_OPTIONS,
  PARTY_WALLET_CONFIG,
  buildDynamicRechargePacks,
  computeAgentTierFor15dDiamonds,
  computeDiamondToCoinConversion,
  computeGiftRevenueSplit,
  formatDiamondsInrValue,
  generateAgentCodeFromPartyId,
  getAgentCommissionPctForLevel,
  getPartyGiftById,
  getRechargePackById,
  getRolling15dLabel,
  getWithdrawalScheduleStatus,
  normalizeAgentCodeOrIdInput,
  pruneRolling15dStats,
  sumRolling15dStats,
} from "../src/lib/partyWalletCatalog.ts";
import type {
  PartyAgencyHostRecord,
  PartyChatMessage,
  PartyCoinTradeRecord,
  PartyCurrencyConfig,
  PartyDatabaseSlice,
  PartyDirectMessage,
  PartyDmThreadSummary,
  PartyGender,
  PartyGiftSendEvent,
  PartyLudoColor,
  PartyLudoGameState,
  PartyLudoInvite,
  PartyNotification,
  PartyPlatformProfitEntry,
  PartyPlatformProfitSummary,
  PartyProfileFrameId,
  PartyPublicUserCard,
  PartyRechargeOrder,
  PartyRechargeOrderStatus,
  PartyReportPenaltyType,
  PartyReportRecord,
  PartyRoomContributor,
  PartyRoomMap,
  PartyRoomMuteRecord,
  PartyRoomPkState,
  PartyRoomSeatCount,
  PartyRoomSeatedPreview,
  PartyRoomSnapshot,
  PartyRoomSummary,
  PartyRoomTheme,
  PartySeatInvite,
  PartySeatState,
  PartyServiceSettings,
  PartySystemMessage,
  PartyUserProfile,
  PartyVerifiedBadgeColor,
  PartyVerifiedBadgeConfig,
  PartyWalletTransaction,
  PartyWalletTxType,
  PartyWeeklyTopSupporter,
  PartyWithdrawalRequest,
  PartyWithdrawalStatus,
  StoredPartyRoomRecord,
} from "../src/types/party.ts";
import type { AdminDashboardData, StoredPortalDatabase } from "../src/types/portal.ts";

interface PartyServerDeps {
  app: Express;
  httpServer: http.Server;
  sessionSecret: string;
  legacySessionSecret?: string;
  ensureDatabase: () => StoredPortalDatabase;
  saveDatabase: (db: StoredPortalDatabase) => void;
  requireAdminAuth: (req: Request, res: Response, next: NextFunction) => void;
  buildAdminDashboardData: (db: StoredPortalDatabase) => AdminDashboardData;
  pushFullStateToSheetNow?: (db: StoredPortalDatabase) => Promise<unknown>;
  broadcastPortalUpdate?: (db: StoredPortalDatabase) => void;
  ensureInitialSheetHydrated?: () => Promise<void>;
  markPartyMessageDeletedTombstone?: (db: StoredPortalDatabase, messageId: string) => void;
  isPartyMessageTombstoned?: (db: StoredPortalDatabase, messageId: string) => boolean;
  markPartyUserDeletedTombstone?: (db: StoredPortalDatabase, partyId: string) => void;
  isPartyUserTombstoned?: (db: StoredPortalDatabase, partyId: string) => boolean;
  markSystemMessageDeletedTombstone?: (db: StoredPortalDatabase, sysId: string) => void;
  markReportDeletedTombstone?: (db: StoredPortalDatabase, reportId: string) => void;
  markPartyRoomClosedState?: (
    db: StoredPortalDatabase,
    roomId: string,
    meta?: { title: string; notice: string; theme: string; closedAtMs?: number }
  ) => void;
  clearPartyRoomClosedState?: (db: StoredPortalDatabase, roomId: string) => void;
  getPartySlotCredits?: (db: StoredPortalDatabase, user: PartyUserProfile) => number;
  adjustPartySlotCredits?: (
    db: StoredPortalDatabase,
    user: PartyUserProfile,
    delta: number
  ) => { ok: boolean; credits: number; message?: string };
}

const PARTY_COOKIE_NAME = "udan_party_session";
const PARTY_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const MAX_ROOM_MESSAGES = 120;
const DEFAULT_SEAT_COUNT: PartyRoomSeatCount = 9;
const ALLOWED_LUDO_BETS = new Set([0, 100, 500, 1000, 5000, 10000, 25000, 50000]);

const revokedPartySessionIds = new Set<string>();

interface LiveSeatRuntime {
  seatIndex: number;
  occupantPartyId: string | null;
  isLocked: boolean;
  isMutedByHost: boolean;
  isSelfMuted: boolean;
  isSpeaking: boolean;
}

interface LiveRoomRuntime {
  roomId: string;
  title: string;
  notice: string;
  hostPartyId: string;
  isLocked: boolean;
  pinHash?: string;
  theme: PartyRoomTheme;
  roomMap: PartyRoomMap;
  seatCount: PartyRoomSeatCount;
  tags: string[];
  seats: LiveSeatRuntime[];
  viewers: Set<string>;
  roomAdmins: Set<string>;
  mutedUsers: Record<string, PartyRoomMuteRecord>;
  messages: PartyChatMessage[];
  seatRequests: Array<{ partyId: string; requestedAtIso: string; preferredSeatIndex?: number }>;
  createdAtIso: string;
  isActive: boolean;
  referralAwardedPairs: Set<string>;
  ludoGame: PartyLudoGameState | null;
  contributionCoins: number;
  contributorMap: Map<string, { coins: number; giftsCount: number }>;
  roomAnnouncement: string;
  pkBattle: PartyRoomPkState | null;
}

interface PartySocketClient {
  ws: WebSocket;
  partyId: string;
  roomId: string | null;
  lastChatAtMs: number;
}

// Cache Google's Firebase X.509 signing certificates for real cryptographic ID token verification
let cachedGoogleCerts: Record<string, string> = {};
let cachedGoogleCertsExpiryMs = 0;

function readFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, "utf8")) as { projectId?: string };
      if (parsed.projectId) return String(parsed.projectId).trim();
    }
  } catch {
    // Ignore read error
  }
  return String(process.env.FIREBASE_PROJECT_ID || "").trim();
}

async function getGoogleCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (Object.keys(cachedGoogleCerts).length > 0 && now < cachedGoogleCertsExpiryMs) {
    return cachedGoogleCerts;
  }
  const res = await fetch(
    "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com"
  );
  if (!res.ok) {
    throw new Error("Unable to fetch Google Auth verification certificates.");
  }
  const cacheControl = res.headers.get("cache-control") || "";
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSec = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) : 3600;
  cachedGoogleCerts = (await res.json()) as Record<string, string>;
  cachedGoogleCertsExpiryMs = now + maxAgeSec * 1000;
  return cachedGoogleCerts;
}

interface VerifiedGoogleToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string;
}

function cleanPartyIdentityField(raw: unknown): string {
  return String(raw || "").trim().replace(/^'+/, "");
}

function normalizePartyEmail(raw: unknown): string {
  return normalizeCanonicalEmail(cleanPartyIdentityField(raw));
}

async function verifyFirebaseGoogleIdToken(idToken: string): Promise<VerifiedGoogleToken> {
  const parts = String(idToken || "").trim().split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid Google authentication token format.");
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8")) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as {
    aud?: string;
    iss?: string;
    sub?: string;
    user_id?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
    exp?: number;
    iat?: number;
  };

  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Unsupported Google token signature algorithm.");
  }
  const projectId = readFirebaseProjectId();
  if (!projectId) {
    throw new Error("Firebase project configuration is missing on server.");
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec - 60) {
    throw new Error("Google sign-in token expired. Please try again.");
  }
  if (payload.aud !== projectId) {
    throw new Error("Google token project mismatch.");
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error("Google token issuer mismatch.");
  }
  const uid = cleanPartyIdentityField(payload.sub || payload.user_id || "");
  if (!uid) {
    throw new Error("Google account UID missing.");
  }

  let certs = await getGoogleCerts();
  let cert = certs[header.kid];
  if (!cert) {
    // Force refresh once in case Google rotated signing keys
    cachedGoogleCertsExpiryMs = 0;
    certs = await getGoogleCerts();
    cert = certs[header.kid];
  }
  if (!cert) {
    throw new Error("Google signing certificate not found.");
  }

  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signatureBuf = Buffer.from(sigB64, "base64url");
  if (!verifier.verify(cert, signatureBuf)) {
    throw new Error("Google token signature verification failed.");
  }

  return {
    uid,
    email: normalizePartyEmail(payload.email || ""),
    emailVerified: payload.email_verified !== false,
    name: String(payload.name || "").trim().slice(0, 48),
    picture: String(payload.picture || "").trim(),
  };
}

export function createDefaultPartyData(): PartyDatabaseSlice {
  return {
    nextIdSeq: 501001,
    users: [],
    rooms: [],
    directMessages: [],
    systemMessages: [],
    reports: [],
    platformAdminPartyIds: [OFFICIAL_PLATFORM_ADMIN_ID],
    serviceSettings: { ...DEFAULT_PARTY_SERVICE_SETTINGS },
    rechargeOrders: [],
    withdrawalRequests: [],
  };
}

const OFFICIAL_PLATFORM_ADMIN_EMAIL = "kishoranand390@gmail.com";

export function ensureOfficialPlatformAccount(db: StoredPortalDatabase): PartyUserProfile {
  const partyData = db.partyData || createDefaultPartyData();
  db.partyData = partyData;
  partyData.platformAdminPartyIds = resolvePlatformAdminIds(partyData.platformAdminPartyIds);

  let official = partyData.users.find((u) => isOfficialPlatformId(u.partyId));
  const nowIso = new Date().toISOString();

  if (!official) {
    official = {
      partyId: OFFICIAL_PLATFORM_ADMIN_ID,
      googleUid: "",
      email: OFFICIAL_PLATFORM_ADMIN_EMAIL,
      name: "TEAM PARTY Official",
      gender: "male",
      dob: "1996-01-01",
      country: "India",
      dp: "avatar:champagne-crown",
      bio: "Official Founder & Platform Administrator of TEAM PARTY · Verified HQ ID (501001).",
      xp: getXpThresholdForLevel(51),
      level: 51,
      watchMinutesTotal: 0,
      liveMinutesTotal: 0,
      weeklyLiveRecords: [],
      sharesCount: 0,
      dailyShareDateKey: getPartyDailyDateKey(),
      dailyShareCount: 0,
      equippedFrameId: "sovereign-gold",
      equippedEntryBadgeId: "obsidian-emperor",
      privacyAccepted: true,
      profileCompleted: true,
      bannedUntilIso: "",
      banReason: "",
      globalCommentMutedUntilIso: "",
      globalMuteReason: "",
      blacklist: [],
      followers: [],
      following: [],
      notifications: [],
      walletCoins: PARTY_WALLET_CONFIG.trialSeedCoinsForAdmin,
      withdrawalDiamonds: 0,
      walletTransactions: [],
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
      sheetSynced: false,
      isOfficialAdmin: true,
      isPlatformAdmin: true,
    };
    partyData.users.unshift(official);
  } else {
    official.partyId = OFFICIAL_PLATFORM_ADMIN_ID;
    official.email = OFFICIAL_PLATFORM_ADMIN_EMAIL;
    official.isOfficialAdmin = true;
    official.isPlatformAdmin = true;
    official.bannedUntilIso = "";
    official.banReason = "";
    official.globalCommentMutedUntilIso = "";
    official.globalMuteReason = "";
    official.globalMicBannedUntilIso = "";
    official.globalMicBanReason = "";
    if (!official.bio) {
      official.bio = "Official Founder & Platform Administrator of TEAM PARTY · Verified HQ ID (501001).";
    }
    if (!official.country) {
      official.country = "India";
    }
    if (!official.dob) {
      official.dob = "1996-01-01";
    }
    if (!official.equippedFrameId) {
      official.equippedFrameId = "sovereign-gold";
    }
    if (typeof official.walletCoins !== "number" || !Number.isFinite(official.walletCoins)) {
      official.walletCoins = PARTY_WALLET_CONFIG.trialSeedCoinsForAdmin;
    } else {
      official.walletCoins = Math.max(0, Math.round(official.walletCoins));
    }
    official.withdrawalDiamonds = Math.max(0, Math.round(official.withdrawalDiamonds || 0));
    if (!Array.isArray(official.walletTransactions)) {
      official.walletTransactions = [];
    }
    if ((official.agentLevel || 0) >= 1 && !official.agentCode) {
      official.agentCode = generateAgentCodeFromPartyId(official.partyId);
    }
    const minOfficialXp = getXpThresholdForLevel(51);
    if ((official.xp || 0) < minOfficialXp) {
      official.xp = minOfficialXp;
    }
    official.weeklyLiveRecords = pruneWeeklyLiveRecords(official.weeklyLiveRecords);
    official.profileCompleted = true;
    official.privacyAccepted = true;
    official.level = Math.max(1, calculatePartyLevel(official.xp).level);
  }

  if (typeof partyData.nextIdSeq !== "number" || partyData.nextIdSeq <= 501001) {
    partyData.nextIdSeq = 501002;
  }

  return official;
}

function extractTpSequenceNumber(partyId: unknown): number {
  const m = /^TP-(\d+)$/i.exec(String(partyId || "").trim());
  if (!m) return 0;
  const num = Number(m[1]);
  return Number.isFinite(num) ? num : 0;
}

function rankPartyCandidate(a: PartyUserProfile, b: PartyUserProfile): number {
  const aOfficial = isOfficialPlatformId(a.partyId) ? 1 : 0;
  const bOfficial = isOfficialPlatformId(b.partyId) ? 1 : 0;
  if (aOfficial !== bOfficial) return bOfficial - aOfficial;
  const aCompleted = a.profileCompleted ? 1 : 0;
  const bCompleted = b.profileCompleted ? 1 : 0;
  if (aCompleted !== bCompleted) return bCompleted - aCompleted;
  const xpDiff = (Number(b.xp) || 0) - (Number(a.xp) || 0);
  if (xpDiff !== 0) return xpDiff;
  const aCreated = Date.parse(a.createdAtIso || "") || Number.MAX_SAFE_INTEGER;
  const bCreated = Date.parse(b.createdAtIso || "") || Number.MAX_SAFE_INTEGER;
  if (aCreated !== bCreated) return aCreated - bCreated;
  const aSeq = extractTpSequenceNumber(a.partyId) || Number.MAX_SAFE_INTEGER;
  const bSeq = extractTpSequenceNumber(b.partyId) || Number.MAX_SAFE_INTEGER;
  return aSeq - bSeq;
}

export function deduplicatePartyUsersByIdentity(
  db: StoredPortalDatabase,
  onMergedRemove?: (removedPartyId: string) => void
): boolean {
  const partyData = getPartySlice(db);
  if (!Array.isArray(partyData.users) || partyData.users.length <= 1) return false;

  const unionSet = (a?: string[], b?: string[]): string[] => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of [...(a || []), ...(b || [])]) {
      const id = String(raw || "").trim();
      if (!id) continue;
      const low = id.toLowerCase();
      if (!seen.has(low)) {
        seen.add(low);
        out.push(id);
      }
    }
    return out;
  };

  let changed = false;
  const removedToSurvivor = new Map<string, string>();
  const removedIdsLower = new Set<string>();

  const mergeIntoSurvivor = (survivor: PartyUserProfile, dup: PartyUserProfile) => {
    if (dup.partyId === survivor.partyId) return;
    removedIdsLower.add(dup.partyId.toLowerCase());
    removedToSurvivor.set(dup.partyId.toLowerCase(), survivor.partyId);

    if (!cleanPartyIdentityField(survivor.googleUid) && cleanPartyIdentityField(dup.googleUid)) {
      survivor.googleUid = cleanPartyIdentityField(dup.googleUid);
    }
    if (!normalizePartyEmail(survivor.email) && normalizePartyEmail(dup.email)) {
      survivor.email = normalizePartyEmail(dup.email);
    }
    if ((!survivor.dp || survivor.dp.startsWith("avatar:")) && dup.dp && !dup.dp.startsWith("avatar:")) {
      survivor.dp = dup.dp;
    }
    if (!survivor.bio && dup.bio) survivor.bio = dup.bio;
    if (!survivor.dob && dup.dob) survivor.dob = dup.dob;
    if (!survivor.country && dup.country) survivor.country = dup.country;
    if (!survivor.equippedFrameId && dup.equippedFrameId) survivor.equippedFrameId = dup.equippedFrameId;
    if (!survivor.equippedEntryBadgeId && dup.equippedEntryBadgeId) {
      survivor.equippedEntryBadgeId = dup.equippedEntryBadgeId;
    }
    if (!survivor.equippedChatBubbleId && dup.equippedChatBubbleId) {
      survivor.equippedChatBubbleId = dup.equippedChatBubbleId;
    }
    if (!survivor.equippedBgId && dup.equippedBgId) {
      survivor.equippedBgId = dup.equippedBgId;
    }
    if ((Number(dup.xp) || 0) > (Number(survivor.xp) || 0)) {
      survivor.xp = Math.max(0, Math.round(Number(dup.xp) || 0));
      survivor.level = calculatePartyLevel(survivor.xp).level;
    }
    if ((Number(dup.walletCoins) || 0) > 0) {
      survivor.walletCoins = Math.max(0, Math.round(survivor.walletCoins || 0)) + Math.max(0, Math.round(dup.walletCoins || 0));
    }
    if ((Number(dup.withdrawalDiamonds) || 0) > 0) {
      survivor.withdrawalDiamonds = Math.max(0, Math.round(survivor.withdrawalDiamonds || 0)) + Math.max(0, Math.round(dup.withdrawalDiamonds || 0));
    }
    if ((Number(dup.agentEarningsDiamonds) || 0) > 0) {
      survivor.agentEarningsDiamonds = Math.max(0, Math.round(survivor.agentEarningsDiamonds || 0)) + Math.max(0, Math.round(dup.agentEarningsDiamonds || 0));
    }
    if ((dup.agentLevel || 0) > (survivor.agentLevel || 0)) {
      survivor.agentLevel = dup.agentLevel;
      survivor.agentCommissionPct = dup.agentCommissionPct || getAgentCommissionPctForLevel(dup.agentLevel);
      survivor.agentCode = dup.agentCode || generateAgentCodeFromPartyId(survivor.partyId);
    }
    if (!survivor.connectedAgentPartyId && dup.connectedAgentPartyId) {
      survivor.connectedAgentPartyId = dup.connectedAgentPartyId;
    }
    survivor.followers = unionSet(survivor.followers, dup.followers).filter(
      (id) => id.toLowerCase() !== survivor.partyId.toLowerCase()
    );
    survivor.following = unionSet(survivor.following, dup.following).filter(
      (id) => id.toLowerCase() !== survivor.partyId.toLowerCase()
    );
    survivor.blacklist = unionSet(survivor.blacklist, dup.blacklist).filter(
      (id) => id.toLowerCase() !== survivor.partyId.toLowerCase()
    );
    if (dup.profileCompleted) survivor.profileCompleted = true;
    if (dup.privacyAccepted) survivor.privacyAccepted = true;
    survivor.sheetSynced = false;
    onMergedRemove?.(dup.partyId);
    changed = true;
  };

  // Pass 1: Merge identical non-empty googleUid accounts
  const byUid = new Map<string, PartyUserProfile[]>();
  for (const u of partyData.users) {
    const uid = cleanPartyIdentityField(u.googleUid);
    if (!uid) continue;
    const list = byUid.get(uid) || [];
    list.push(u);
    byUid.set(uid, list);
  }
  for (const list of byUid.values()) {
    if (list.length <= 1) continue;
    const sorted = [...list].sort(rankPartyCandidate);
    const survivor = sorted[0];
    for (let i = 1; i < sorted.length; i++) {
      if (!isOfficialPlatformId(sorted[i].partyId)) {
        mergeIntoSurvivor(survivor, sorted[i]);
      }
    }
  }

  // Pass 2: Merge ANY duplicate accounts sharing the same canonical Gmail/Email (including Admin Gmail)
  const byEmail = new Map<string, PartyUserProfile[]>();
  for (const u of partyData.users) {
    if (removedIdsLower.has(u.partyId.toLowerCase())) continue;
    const email = normalizePartyEmail(u.email);
    if (!email || !email.includes("@")) continue;
    const list = byEmail.get(email) || [];
    list.push(u);
    byEmail.set(email, list);
  }
  for (const list of byEmail.values()) {
    if (list.length <= 1) continue;
    const sorted = [...list].sort(rankPartyCandidate);
    const survivor = sorted[0];
    for (let i = 1; i < sorted.length; i++) {
      const candidate = sorted[i];
      if (isOfficialPlatformId(candidate.partyId)) continue;
      mergeIntoSurvivor(survivor, candidate);
    }
  }

  if (!changed) return false;

  partyData.users = partyData.users.filter((u) => !removedIdsLower.has(u.partyId.toLowerCase()));

  const remapId = (raw: string): string => removedToSurvivor.get(raw.toLowerCase()) || raw;
  for (const u of partyData.users) {
    if (u.connectedAgentPartyId && removedIdsLower.has(u.connectedAgentPartyId.toLowerCase())) {
      u.connectedAgentPartyId = remapId(u.connectedAgentPartyId);
      u.sheetSynced = false;
    }
    if (Array.isArray(u.followers)) {
      u.followers = Array.from(
        new Set(u.followers.map(remapId).filter((id) => id.toLowerCase() !== u.partyId.toLowerCase()))
      );
    }
    if (Array.isArray(u.following)) {
      u.following = Array.from(
        new Set(u.following.map(remapId).filter((id) => id.toLowerCase() !== u.partyId.toLowerCase()))
      );
    }
    if (Array.isArray(u.blacklist)) {
      u.blacklist = Array.from(
        new Set(u.blacklist.map(remapId).filter((id) => id.toLowerCase() !== u.partyId.toLowerCase()))
      );
    }
  }
  for (const rm of partyData.rooms || []) {
    if (removedIdsLower.has(rm.hostPartyId.toLowerCase())) {
      rm.hostPartyId = remapId(rm.hostPartyId);
      rm.sheetSynced = false;
    }
    if (Array.isArray(rm.roomAdmins) && rm.roomAdmins.length > 0) {
      rm.roomAdmins = Array.from(new Set(rm.roomAdmins.map(remapId)));
    }
  }
  for (const trade of partyData.coinTrades || []) {
    if (removedIdsLower.has(trade.agentPartyId.toLowerCase())) {
      trade.agentPartyId = remapId(trade.agentPartyId);
    }
    if (removedIdsLower.has(trade.buyerPartyId.toLowerCase())) {
      trade.buyerPartyId = remapId(trade.buyerPartyId);
    }
  }
  if (Array.isArray(db.slotData?.profiles)) {
    db.slotData.profiles = db.slotData.profiles.filter(
      (p) => !removedIdsLower.has(String(p.poppoId || "").trim().toLowerCase())
    );
  }
  return true;
}

export function enforceProfessionalLaunchState(db: StoredPortalDatabase): boolean {
  const partyData = getPartySlice(db);
  const adminSet = new Set(
    resolvePlatformAdminIds(partyData.platformAdminPartyIds).map((id) => id.toLowerCase())
  );
  let changed = false;

  if (!partyData.walletZeroResetV1) {
    for (const u of partyData.users) {
      const isAdmin = isOfficialPlatformId(u.partyId) || adminSet.has(u.partyId.toLowerCase());
      if (!isAdmin) {
        if (
          (u.walletCoins || 0) !== 0 ||
          (u.withdrawalDiamonds || 0) !== 0 ||
          (u.agentEarningsDiamonds || 0) !== 0 ||
          (u.walletTransactions?.length || 0) > 0
        ) {
          u.walletCoins = 0;
          u.withdrawalDiamonds = 0;
          u.agentEarningsDiamonds = 0;
          u.walletTransactions = [];
          u.sheetSynced = false;
          changed = true;
        }
      }
      if (
        (u.watchMinutesTotal || 0) !== 0 ||
        (u.liveMinutesTotal || 0) !== 0 ||
        (u.weeklyLiveRecords?.length || 0) > 0 ||
        (u.dailyRoomMinutesCount || 0) !== 0
      ) {
        u.watchMinutesTotal = 0;
        u.liveMinutesTotal = 0;
        u.weeklyLiveRecords = [];
        u.dailyRoomMinutesCount = 0;
        u.sheetSynced = false;
        changed = true;
      }
    }
    if (Array.isArray(db.slotData?.profiles)) {
      for (const sp of db.slotData.profiles) {
        const pidLow = String(sp.poppoId || "").trim().toLowerCase();
        const isAdmin = isOfficialPlatformId(sp.poppoId) || adminSet.has(pidLow);
        if (!isAdmin && ((sp.credits || 0) !== 0 || (sp.poppoCoins || 0) !== 0)) {
          sp.credits = 0;
          sp.poppoCoins = 0;
          sp.sheetSynced = false;
          changed = true;
        }
      }
    }
    partyData.walletZeroResetV1 = true;
    changed = true;
  }

  if (!partyData.servicesLiveLaunchV1) {
    partyData.serviceSettings = {
      walletServiceEnabled: true,
      giftingServiceEnabled: true,
      gameWalletServiceEnabled: true,
    };
    partyData.currencyConfig = {
      coinInrPer1000:
        partyData.currencyConfig?.coinInrPer1000 || DEFAULT_PARTY_CURRENCY_CONFIG.coinInrPer1000,
      diamondInrPer1000:
        partyData.currencyConfig?.diamondInrPer1000 || DEFAULT_PARTY_CURRENCY_CONFIG.diamondInrPer1000,
      agentProgramEnabled: true,
    };
    partyData.servicesLiveLaunchV1 = true;
    changed = true;
  }

  return changed;
}

export function getPartySlice(db: StoredPortalDatabase): PartyDatabaseSlice {
  if (!db.partyData) {
    db.partyData = createDefaultPartyData();
  }
  if (typeof db.partyData.nextIdSeq !== "number" || db.partyData.nextIdSeq < 501001) {
    db.partyData.nextIdSeq = 501001;
  }
  if (!Array.isArray(db.partyData.users)) {
    db.partyData.users = [];
  }
  if (!Array.isArray(db.partyData.rooms)) {
    db.partyData.rooms = [];
  }
  if (!Array.isArray(db.partyData.directMessages)) {
    db.partyData.directMessages = [];
  }
  if (!Array.isArray(db.partyData.systemMessages)) {
    db.partyData.systemMessages = [];
  }
  if (!Array.isArray(db.partyData.reports)) {
    db.partyData.reports = [];
  }
  if (!db.partyData.serviceSettings || typeof db.partyData.serviceSettings !== "object") {
    db.partyData.serviceSettings = { ...DEFAULT_PARTY_SERVICE_SETTINGS };
  } else {
    db.partyData.serviceSettings = {
      walletServiceEnabled: Boolean(db.partyData.serviceSettings.walletServiceEnabled),
      giftingServiceEnabled: Boolean(db.partyData.serviceSettings.giftingServiceEnabled),
      gameWalletServiceEnabled: Boolean(db.partyData.serviceSettings.gameWalletServiceEnabled),
    };
  }
  if (!Array.isArray(db.partyData.rechargeOrders)) {
    db.partyData.rechargeOrders = [];
  }
  if (!Array.isArray(db.partyData.withdrawalRequests)) {
    db.partyData.withdrawalRequests = [];
  }
  if (!Array.isArray(db.partyData.coinTrades)) {
    db.partyData.coinTrades = [];
  }
  db.partyData.platformAdminPartyIds = resolvePlatformAdminIds(
    db.partyData.platformAdminPartyIds
  );
  return db.partyData;
}

function getPrevWeekStartDateKey(weekStartKey: string): string {
  const startMs = Date.parse(`${weekStartKey}T00:00:00.000Z`);
  if (Number.isNaN(startMs)) return weekStartKey;
  return new Date(startMs - 7 * 86_400_000).toISOString().slice(0, 10);
}

function getWeekLabelForStartKey(weekStartKey: string): string {
  const startMs = Date.parse(`${weekStartKey}T00:00:00.000Z`);
  if (Number.isNaN(startMs)) return weekStartKey;
  const endMs = startMs + 6 * 86_400_000;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const s = new Date(startMs);
  const e = new Date(endMs);
  return `${s.getUTCDate()} ${months[s.getUTCMonth()]} – ${e.getUTCDate()} ${months[e.getUTCMonth()]}`;
}

/**
 * Seeds rolling 15-day stats once from current-week data if empty, and prunes any keys older than 15 IST days.
 */
function syncUserRolling15dStats(
  u: PartyUserProfile,
  todayKey: string,
  currentWeekKey: string
): boolean {
  const hasExistingMap =
    u.rolling15dStats &&
    typeof u.rolling15dStats === "object" &&
    Object.keys(u.rolling15dStats).length > 0;
  let changed = false;

  if (!hasExistingMap) {
    const seedDia =
      u.weeklyHostDiamondsWeekKey === currentWeekKey
        ? Math.max(0, Math.round(u.weeklyHostDiamonds || 0))
        : 0;
    const seedComm =
      u.weeklyHostDiamondsWeekKey === currentWeekKey
        ? Math.max(0, Math.round(u.weeklyHostAgentCommissionDiamonds || 0))
        : 0;
    const seedMins =
      u.weeklyLiveWeekKey === currentWeekKey
        ? Math.max(0, Math.round(u.weeklyLiveMinutes || 0))
        : 0;
    if (seedDia > 0 || seedComm > 0 || seedMins > 0) {
      u.rolling15dStats = {
        [todayKey]: seedMins > 0 ? { d: seedDia, c: seedComm, m: seedMins } : { d: seedDia, c: seedComm },
      };
      changed = true;
    }
  }

  const pruned = pruneRolling15dStats(u.rolling15dStats, todayKey);
  if (pruned.changed) {
    u.rolling15dStats = pruned.stats;
    changed = true;
  } else if (u.rolling15dStats && Object.keys(pruned.stats).length > 0) {
    u.rolling15dStats = pruned.stats;
  }

  return changed;
}

function addUserRolling15dStat(
  u: PartyUserProfile,
  todayKey: string,
  delta: { d?: number; c?: number; m?: number }
): void {
  const pruned = pruneRolling15dStats(u.rolling15dStats, todayKey);
  const next = pruned.stats;
  const cur = next[todayKey] || { d: 0, c: 0, m: 0 };
  const d = Math.max(0, Math.round((cur.d || 0) + (delta.d || 0)));
  const c = Math.max(0, Math.round((cur.c || 0) + (delta.c || 0)));
  const m = Math.max(0, Math.round((cur.m || 0) + (delta.m || 0)));
  if (d > 0 || c > 0 || m > 0) {
    next[todayKey] = m > 0 ? { d, c, m } : { d, c };
  }
  u.rolling15dStats = next;
}

/**
 * Keeps ONLY Present Week + Last Week records (for Host Weekly Task & weekly tabs)
 * and auto-prunes rolling 15-day agency daily buckets (NO monthly history!).
 */
function rolloverUserWeeklyRecords(
  u: PartyUserProfile,
  currentWeekKey: string,
  prevWeekKey: string,
  todayKey: string = getPartyDailyDateKey()
): boolean {
  let changed = false;

  // One-time seed from current week before weekly counters potentially reset, then prune >15 days
  if (syncUserRolling15dStats(u, todayKey, currentWeekKey)) {
    changed = true;
  }

  // Auto-clear any lastWeek record older than the immediate previous week
  if (u.lastWeekKey && u.lastWeekKey !== prevWeekKey) {
    u.lastWeekKey = "";
    u.lastWeekLiveMinutes = 0;
    u.lastWeekHostDiamonds = 0;
    u.lastWeekHostAgentCommissionDiamonds = 0;
    changed = true;
  }

  // Rollover weekly live minutes
  if (u.weeklyLiveWeekKey && u.weeklyLiveWeekKey !== currentWeekKey) {
    if (u.weeklyLiveWeekKey === prevWeekKey) {
      u.lastWeekKey = prevWeekKey;
      u.lastWeekLiveMinutes = Math.max(0, Math.round(u.weeklyLiveMinutes || 0));
    }
    u.weeklyLiveMinutes = 0;
    u.weeklyLiveWeekKey = currentWeekKey;
    changed = true;
  } else if (!u.weeklyLiveWeekKey) {
    u.weeklyLiveWeekKey = currentWeekKey;
  }

  // Rollover weekly host diamonds & agent commission
  if (u.weeklyHostDiamondsWeekKey && u.weeklyHostDiamondsWeekKey !== currentWeekKey) {
    if (u.weeklyHostDiamondsWeekKey === prevWeekKey) {
      u.lastWeekKey = prevWeekKey;
      u.lastWeekHostDiamonds = Math.max(0, Math.round(u.weeklyHostDiamonds || 0));
      u.lastWeekHostAgentCommissionDiamonds = Math.max(
        0,
        Math.round(u.weeklyHostAgentCommissionDiamonds || 0)
      );
    }
    u.weeklyHostDiamonds = 0;
    u.weeklyHostAgentCommissionDiamonds = 0;
    u.weeklyHostDiamondsWeekKey = currentWeekKey;
    changed = true;
  } else if (!u.weeklyHostDiamondsWeekKey) {
    u.weeklyHostDiamondsWeekKey = currentWeekKey;
  }

  // Auto-clear expired weekly task claim markers from older weeks
  if (u.claimedWeeklyTaskWeekKey && u.claimedWeeklyTaskWeekKey !== currentWeekKey) {
    u.claimedWeeklyTaskWeekKey = "";
    changed = true;
  }

  if (changed) {
    u.sheetSynced = false;
  }
  return changed;
}

/**
 * Computes total rolling last 15 days host Diamonds under an Agent and syncs their commission tier live
 * (4% fixed start -> 6% at 50K -> 8% at 150K -> 10% at 400K). Adjusts up OR down dynamically.
 * Platform ALWAYS keeps 15%-21% profit.
 */
function syncAgentAutoUpgradeTier(
  db: StoredPortalDatabase,
  agent: PartyUserProfile,
  todayKey: string = getPartyDailyDateKey()
): {
  upgraded: boolean;
  prevLevel: number;
  newLevel: number;
  totalRolling15dDiamonds: number;
  totalWeeklyDiamonds: number;
} {
  const prevLevel = Math.max(0, Math.round(agent.agentLevel || 0));
  if (prevLevel < 1) {
    return {
      upgraded: false,
      prevLevel,
      newLevel: prevLevel,
      totalRolling15dDiamonds: 0,
      totalWeeklyDiamonds: 0,
    };
  }
  const partyData = getPartySlice(db);
  const agentPidLower = agent.partyId.toLowerCase();
  let totalRolling15dDiamonds = 0;
  for (const h of partyData.users) {
    if (
      h.connectedAgentPartyId &&
      h.connectedAgentPartyId.toLowerCase() === agentPidLower
    ) {
      totalRolling15dDiamonds += sumRolling15dStats(h.rolling15dStats, todayKey).diamonds;
    }
  }
  const computed = computeAgentTierFor15dDiamonds(totalRolling15dDiamonds);
  const upgraded = computed.level > prevLevel;
  const shouldSync =
    computed.level !== prevLevel ||
    Math.abs((agent.agentCommissionPct || 0) - computed.ratePct) > 0.0001;
  if (shouldSync) {
    agent.agentLevel = computed.level;
    agent.agentCommissionPct = computed.ratePct;
    agent.agentCode = agent.agentCode || generateAgentCodeFromPartyId(agent.partyId);
    agent.updatedAtIso = new Date().toISOString();
    agent.sheetSynced = false;
  }
  return {
    upgraded,
    prevLevel,
    newLevel: computed.level,
    totalRolling15dDiamonds,
    totalWeeklyDiamonds: totalRolling15dDiamonds,
  };
}

function pruneExpiredHostAndAgencyRecords(
  db: StoredPortalDatabase,
  nowMs = Date.now()
): boolean {
  const partyData = getPartySlice(db);
  const todayKey = getPartyDailyDateKey(nowMs);
  const weekKey = getWeeklyLiveRecordMeta(nowMs).weekStartDateKey;
  const prevWeekKey = getPrevWeekStartDateKey(weekKey);
  let changed = false;

  for (const u of partyData.users) {
    if ((u.agentLevel || 0) >= 1 && !u.agentCode) {
      u.agentCode = generateAgentCodeFromPartyId(u.partyId);
      u.sheetSynced = false;
      changed = true;
    } else if ((u.agentLevel || 0) <= 0 && u.agentCode) {
      u.agentCode = "";
      u.sheetSynced = false;
      changed = true;
    }

    if (u.liveMinutesDateKey && u.liveMinutesDateKey !== todayKey) {
      u.todayLiveMinutes = 0;
      u.liveMinutesDateKey = todayKey;
      u.sheetSynced = false;
      changed = true;
    }
    if (rolloverUserWeeklyRecords(u, weekKey, prevWeekKey, todayKey)) {
      changed = true;
    }
    if (
      u.weeklyTopGiftersWeekKey &&
      u.weeklyTopGiftersWeekKey !== weekKey &&
      Array.isArray(u.weeklyTopGifters) &&
      u.weeklyTopGifters.length > 0
    ) {
      u.weeklyTopGifters = [];
      u.weeklyTopGiftersWeekKey = weekKey;
      u.sheetSynced = false;
      changed = true;
    }
  }

  // Re-sync auto-upgrade commission tiers live for all active agents based on rolling last 15 days host income
  for (const u of partyData.users) {
    if ((u.agentLevel || 0) >= 1) {
      const res = syncAgentAutoUpgradeTier(db, u, todayKey);
      if (res.upgraded || res.newLevel !== res.prevLevel) {
        changed = true;
      }
    }
  }

  // Keep only recent 14 days / max 100 Coin Trade logs (no monthly clutter)
  const cutoffMs = nowMs - 14 * 24 * 60 * 60 * 1000;
  const rawTrades = Array.isArray(partyData.coinTrades) ? partyData.coinTrades : [];
  const filteredTrades = rawTrades
    .filter((t) => {
      const ts = Date.parse(t.createdAtIso || "");
      return Number.isNaN(ts) || ts >= cutoffMs;
    })
    .slice(0, 100);
  if (filteredTrades.length !== rawTrades.length) {
    partyData.coinTrades = filteredTrades;
    changed = true;
  }

  return changed;
}

function resolveModerationDuration(
  rawDuration: string,
  customHours?: number,
  customDays?: number
): { ok: true; untilIso: string; label: string; isClear: boolean } | { ok: false; error: string } {
  const dur = String(rawDuration || "").trim().toLowerCase();
  if (dur === "unban" || dur === "unmute" || dur === "clear" || dur === "0") {
    return { ok: true, untilIso: "", label: "Lifted", isClear: true };
  }
  if (dur === "permanent" || dur === "perm") {
    return { ok: true, untilIso: "PERMANENT", label: "Permanent", isClear: false };
  }
  const fixedHoursMap: Record<string, { hours: number; label: string }> = {
    "1h": { hours: 1, label: "1 Hour" },
    "6h": { hours: 6, label: "6 Hours" },
    "12h": { hours: 12, label: "12 Hours" },
    "24h": { hours: 24, label: "24 Hours" },
    "7d": { hours: 168, label: "7 Days" },
    "10d": { hours: 240, label: "10 Days" },
  };
  if (fixedHoursMap[dur]) {
    const spec = fixedHoursMap[dur];
    return {
      ok: true,
      untilIso: new Date(Date.now() + spec.hours * 3600 * 1000).toISOString(),
      label: spec.label,
      isClear: false,
    };
  }
  const hrsFromCustom =
    Number(customHours || 0) > 0
      ? Number(customHours)
      : Number(customDays || 0) > 0
        ? Number(customDays) * 24
        : 0;
  if (!Number.isFinite(hrsFromCustom) || hrsFromCustom <= 0 || hrsFromCustom > 87600) {
    return {
      ok: false,
      error: "Provide a valid duration (24h, 7d, 10d, custom hours/days, or permanent).",
    };
  }
  const roundedHrs = Math.max(1, Math.round(hrsFromCustom));
  const label =
    roundedHrs % 24 === 0 && roundedHrs >= 24
      ? `${roundedHrs / 24} Day${roundedHrs / 24 === 1 ? "" : "s"}`
      : `${roundedHrs} Hour${roundedHrs === 1 ? "" : "s"}`;
  return {
    ok: true,
    untilIso: new Date(Date.now() + roundedHrs * 3600 * 1000).toISOString(),
    label,
    isClear: false,
  };
}

function hashRoomPin(pin: string, salt = crypto.randomBytes(12).toString("hex")): string {
  const derived = crypto.scryptSync(pin, salt, 32).toString("hex");
  return `pin$${salt}$${derived}`;
}

function verifyRoomPin(pin: string, storedHash?: string): boolean {
  if (!storedHash) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "pin") return false;
  const [, salt, expectedHex] = parts;
  const actualHex = crypto.scryptSync(pin, salt, 32).toString("hex");
  const a = Buffer.from(actualHex, "utf8");
  const b = Buffer.from(expectedHex, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function sanitizePartyDp(rawDp: unknown, fallback = "avatar:champagne-crown"): string {
  const dp = String(rawDp || "").trim();
  if (!dp) return fallback;
  if (dp.startsWith("avatar:") && /^avatar:[a-z0-9-]+$/i.test(dp)) {
    return dp;
  }
  if (dp.startsWith("data:image/")) {
    const compactDp = dp.replace(/\s+/g, "");
    if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(compactDp) && compactDp.length <= 220000) {
      return compactDp;
    }
  }
  // Allow verified Google & Firebase profile avatars cleanly
  if (
    /^https:\/\/([a-z0-9.-]*googleusercontent\.com|firebasestorage\.googleapis\.com)\/.+/i.test(dp) &&
    dp.length <= 512
  ) {
    return dp;
  }
  return fallback;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function extractBearer(req: Request): string {
  const auth = String(req.headers.authorization || "").trim();
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return "";
}

function isRequestHttps(req: Request): boolean {
  const proto = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
  return req.secure || proto.includes("https");
}

function sanitizeSeatCount(raw: unknown): PartyRoomSeatCount {
  const num = Number(raw);
  if (num === 6 || num === 9 || num === 12 || num === 16) return num;
  return DEFAULT_SEAT_COUNT;
}

function createInitialSeats(
  hostPartyId: string,
  lockedIndices: number[] = [],
  seatCount: PartyRoomSeatCount = DEFAULT_SEAT_COUNT
): LiveSeatRuntime[] {
  const lockSet = new Set(lockedIndices);
  const seats: LiveSeatRuntime[] = [];
  for (let i = 0; i < seatCount; i++) {
    seats.push({
      seatIndex: i,
      occupantPartyId: i === 0 ? hostPartyId : null,
      isLocked: i === 0 ? false : lockSet.has(i),
      isMutedByHost: false,
      isSelfMuted: true, // Start muted until user taps Mic ON
      isSpeaking: false,
    });
  }
  return seats;
}

export function registerPartyRoomServer(deps: PartyServerDeps): {
  getActivePartyRoomSummaries: (db: StoredPortalDatabase) => PartyRoomSummary[];
  reconcileLiveStateAfterSheetPull: (db: StoredPortalDatabase) => void;
} {
  const {
    app,
    httpServer,
    sessionSecret,
    legacySessionSecret,
    ensureDatabase,
    saveDatabase,
    requireAdminAuth,
    buildAdminDashboardData,
    pushFullStateToSheetNow,
    broadcastPortalUpdate,
    ensureInitialSheetHydrated,
    markPartyMessageDeletedTombstone,
    isPartyMessageTombstoned,
    markPartyUserDeletedTombstone,
    isPartyUserTombstoned,
    markSystemMessageDeletedTombstone,
    markReportDeletedTombstone,
    markPartyRoomClosedState,
    clearPartyRoomClosedState,
    getPartySlotCredits,
    adjustPartySlotCredits,
  } = deps;

  const liveRooms = new Map<string, LiveRoomRuntime>();
  const connectedClients = new Set<PartySocketClient>();

  // Per-Google-identity async serialization lock so concurrent /api/party/auth/google calls
  // (e.g. popup finish + window.focus/visibility auto-restore) NEVER mint duplicate TP-IDs.
  const googleAuthIdentityLocks = new Map<string, Promise<void>>();
  async function runWithGoogleAuthLock<T>(
    uid: string,
    email: string,
    task: () => Promise<T>
  ): Promise<T> {
    const keys = [
      uid ? `uid:${uid}` : "",
      email ? `email:${email}` : "",
    ].filter(Boolean);
    if (keys.length === 0) return task();

    while (keys.some((k) => googleAuthIdentityLocks.has(k))) {
      const pending = keys
        .map((k) => googleAuthIdentityLocks.get(k))
        .filter((p): p is Promise<void> => Boolean(p));
      if (pending.length > 0) {
        await Promise.allSettled(pending);
      }
    }

    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    for (const k of keys) {
      googleAuthIdentityLocks.set(k, gate);
    }
    try {
      return await task();
    } finally {
      for (const k of keys) {
        if (googleAuthIdentityLocks.get(k) === gate) {
          googleAuthIdentityLocks.delete(k);
        }
      }
      release();
    }
  }

  function extractNumericTpSequence(partyId: unknown): number {
    const m = /^TP-(\d+)$/i.exec(String(partyId || "").trim());
    if (!m) return 0;
    const num = Number(m[1]);
    return Number.isFinite(num) ? num : 0;
  }

  function allocateNextPartyId(db: StoredPortalDatabase): { seq: number; partyId: string } {
    const partyData = getPartySlice(db);
    const usedKeys = new Set<string>();
    let maxExisting = 501001;

    for (const u of partyData.users) {
      const key = String(u.partyId || "").trim().toLowerCase();
      if (key) usedKeys.add(key);
      const seq = extractNumericTpSequence(u.partyId);
      if (seq > maxExisting) maxExisting = seq;
    }
    for (const rm of partyData.rooms || []) {
      const seq = extractNumericTpSequence(rm.hostPartyId);
      if (seq > maxExisting) maxExisting = seq;
    }

    let nextSeq = Math.max(501002, Number(partyData.nextIdSeq) || 501002, maxExisting + 1);
    while (
      usedKeys.has(`tp-${nextSeq}`) ||
      Boolean(isPartyUserTombstoned?.(db, `TP-${nextSeq}`))
    ) {
      nextSeq += 1;
    }
    partyData.nextIdSeq = nextSeq + 1;
    return { seq: nextSeq, partyId: `TP-${nextSeq}` };
  }

  function pickCanonicalMatchedUser(candidates: PartyUserProfile[]): PartyUserProfile | undefined {
    if (candidates.length <= 1) return candidates[0];
    return [...candidates].sort((a, b) => {
      const aOfficial = isOfficialPlatformId(a.partyId) ? 1 : 0;
      const bOfficial = isOfficialPlatformId(b.partyId) ? 1 : 0;
      if (aOfficial !== bOfficial) return bOfficial - aOfficial;

      const aCompleted = a.profileCompleted ? 1 : 0;
      const bCompleted = b.profileCompleted ? 1 : 0;
      if (aCompleted !== bCompleted) return bCompleted - aCompleted;

      const xpDiff = (Number(b.xp) || 0) - (Number(a.xp) || 0);
      if (xpDiff !== 0) return xpDiff;

      const aCreated = Date.parse(a.createdAtIso || "") || Number.MAX_SAFE_INTEGER;
      const bCreated = Date.parse(b.createdAtIso || "") || Number.MAX_SAFE_INTEGER;
      if (aCreated !== bCreated) return aCreated - bCreated;

      const aSeq = extractNumericTpSequence(a.partyId) || Number.MAX_SAFE_INTEGER;
      const bSeq = extractNumericTpSequence(b.partyId) || Number.MAX_SAFE_INTEGER;
      return aSeq - bSeq;
    })[0];
  }

  interface PendingRoomReconnectGrace {
    partyId: string;
    roomId: string;
    seatIndex: number | null;
    isSelfMuted: boolean;
    isMutedByHost: boolean;
    timer: ReturnType<typeof setTimeout>;
  }
  const WS_RECONNECT_GRACE_MS = 45_000;
  const pendingRoomGrace = new Map<string, PendingRoomReconnectGrace>();

  function clearPendingRoomGrace(partyId: string): PendingRoomReconnectGrace | undefined {
    const key = String(partyId || "").trim().toLowerCase();
    if (!key) return undefined;
    const existing = pendingRoomGrace.get(key);
    if (existing) {
      clearTimeout(existing.timer);
      pendingRoomGrace.delete(key);
    }
    return existing;
  }

  // Coalesced background Sheet push so Party logins, profile edits, room opens, and moderation reflect in Sheet immediately
  let partySheetPushTimer: ReturnType<typeof setTimeout> | null = null;
  function schedulePartySheetPush(immediate = false): void {
    if (!pushFullStateToSheetNow) return;
    if (immediate) {
      if (partySheetPushTimer) {
        clearTimeout(partySheetPushTimer);
        partySheetPushTimer = null;
      }
      void pushFullStateToSheetNow(ensureDatabase());
      return;
    }
    if (partySheetPushTimer) return;
    partySheetPushTimer = setTimeout(() => {
      partySheetPushTimer = null;
      void pushFullStateToSheetNow(ensureDatabase());
    }, 1200);
  }

  function sanitizeRoomTheme(raw: unknown): PartyRoomTheme {
    if (
      raw === "romantic-rose" ||
      raw === "attitude-neon" ||
      raw === "imperial-ruby" ||
      raw === "sapphire-darbar" ||
      raw === "emerald-majlis" ||
      raw === "vanijya-crown"
    ) {
      return raw;
    }
    return "vanijya-crown";
  }

  function sanitizeRoomMap(raw: unknown): PartyRoomMap {
    if (
      raw === "square-grid" ||
      raw === "royal-grid" ||
      raw === "imperial-circle" ||
      raw === "pk-duel" ||
      raw === "heart-stage" ||
      raw === "vip-throne"
    ) {
      return raw;
    }
    return "square-grid";
  }

  function sanitizeRoomTags(rawTags: unknown): string[] {
    if (!Array.isArray(rawTags)) return [];
    const canonicalByLower = new Map<string, string>(
      PARTY_ROOM_TAG_OPTIONS.map((t) => [t.toLowerCase(), t])
    );
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of rawTags) {
      const cleaned = String(raw || "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 20);
      if (!cleaned) continue;
      const canonical = canonicalByLower.get(cleaned.toLowerCase()) || cleaned;
      const key = canonical.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(canonical);
      if (out.length >= 5) break;
    }
    return out;
  }

  function hydrateRoomIntoRuntime(stored: StoredPartyRoomRecord): void {
    if (!stored.isActive || liveRooms.has(stored.roomId)) return;
    const seatCount = sanitizeSeatCount(stored.seatCount);
    liveRooms.set(stored.roomId, {
      roomId: stored.roomId,
      title: stored.title,
      notice: stored.notice,
      hostPartyId: stored.hostPartyId,
      isLocked: Boolean(stored.isLocked && stored.pinHash),
      pinHash: stored.pinHash,
      theme: sanitizeRoomTheme(stored.theme),
      roomMap: sanitizeRoomMap(stored.roomMap),
      seatCount,
      tags: sanitizeRoomTags(stored.tags),
      seats: createInitialSeats(stored.hostPartyId, stored.seatLocks || [], seatCount),
      viewers: new Set<string>(),
      roomAdmins: new Set<string>(Array.isArray(stored.roomAdmins) ? stored.roomAdmins : []),
      mutedUsers: stored.mutedUsers ? { ...stored.mutedUsers } : {},
      messages: [
        {
          id: `SYS-${crypto.randomBytes(4).toString("hex")}`,
          roomId: stored.roomId,
          type: "system",
          senderPartyId: "SYSTEM",
          senderName: "TEAM UDAN Party",
          senderDp: "avatar:champagne-crown",
          senderLevel: 99,
          senderCountry: "India",
          text: stored.notice || "Welcome to the Royal Crown Party Room! Be respectful and enjoy.",
          createdAtIso: new Date().toISOString(),
        },
      ],
      seatRequests: [],
      createdAtIso: stored.createdAtIso,
      isActive: true,
      referralAwardedPairs: new Set<string>(),
      ludoGame: null,
      contributionCoins: 0,
      contributorMap: new Map<string, { coins: number; giftsCount: number }>(),
      roomAnnouncement: "",
      pkBattle: null,
    });
  }

  // Hydrate previously active rooms from persisted JSON on boot & ensure Official TP-501001 + deduplication + launch state
  const bootDb = ensureDatabase();
  const bootParty = getPartySlice(bootDb);
  ensureOfficialPlatformAccount(bootDb);
  const dedupedOnBoot = deduplicatePartyUsersByIdentity(bootDb, (removedId) => {
    markPartyUserDeletedTombstone?.(bootDb, removedId);
  });
  const prunedOnBoot = pruneExpiredHostAndAgencyRecords(bootDb);
  const launchedOnBoot = enforceProfessionalLaunchState(bootDb);
  if (dedupedOnBoot || prunedOnBoot || launchedOnBoot) {
    saveDatabase(bootDb);
  }
  for (const stored of bootParty.rooms) {
    hydrateRoomIntoRuntime(stored);
  }

  function signPartySessionToken(partyId: string): { token: string; sid: string } {
    const sid = crypto.randomBytes(12).toString("hex");
    const now = Date.now();
    const payload = {
      sid,
      partyId,
      iat: now,
      exp: now + PARTY_SESSION_TTL_MS,
    };
    const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
    const sig = crypto.createHmac("sha256", sessionSecret).update(encoded).digest("hex");
    return { token: `${encoded}.${sig}`, sid };
  }

  function verifyPartySessionToken(
    token: string
  ): { sid: string; partyId: string; isLegacySecret?: boolean } | null {
    const trimmed = String(token || "").trim();
    const dotIdx = trimmed.indexOf(".");
    if (dotIdx <= 0) return null;
    const encoded = trimmed.slice(0, dotIdx);
    const sig = trimmed.slice(dotIdx + 1);
    if (!encoded || sig.length !== 64) return null;
    const expected = crypto.createHmac("sha256", sessionSecret).update(encoded).digest("hex");
    const sigBuf = Buffer.from(sig, "utf8");
    const primaryBuf = Buffer.from(expected, "utf8");
    let matchedPrimary = sigBuf.length === primaryBuf.length && crypto.timingSafeEqual(sigBuf, primaryBuf);
    let matchedLegacy = false;
    if (!matchedPrimary && legacySessionSecret) {
      const expectedLegacy = crypto
        .createHmac("sha256", legacySessionSecret)
        .update(encoded)
        .digest("hex");
      const legacyBuf = Buffer.from(expectedLegacy, "utf8");
      matchedLegacy = sigBuf.length === legacyBuf.length && crypto.timingSafeEqual(sigBuf, legacyBuf);
    }
    if (!matchedPrimary && !matchedLegacy) return null;
    try {
      const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as {
        sid?: string;
        partyId?: string;
        exp?: number;
      };
      if (!parsed.sid || !parsed.partyId || typeof parsed.exp !== "number" || parsed.exp <= Date.now()) {
        return null;
      }
      if (revokedPartySessionIds.has(parsed.sid)) return null;
      return { sid: parsed.sid, partyId: parsed.partyId, isLegacySecret: matchedLegacy };
    } catch {
      return null;
    }
  }

  function setPartyCookie(req: Request, res: Response, token: string): void {
    const maxAgeSec = Math.floor(PARTY_SESSION_TTL_MS / 1000);
    const secureAttrs = isRequestHttps(req)
      ? "; Secure; SameSite=None; Partitioned"
      : "; SameSite=Lax";
    res.setHeader(
      "Set-Cookie",
      `${PARTY_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Max-Age=${maxAgeSec}${secureAttrs}`
    );
  }

  function clearPartyCookie(req: Request, res: Response): void {
    const secureAttrs = isRequestHttps(req)
      ? "; Secure; SameSite=None; Partitioned"
      : "; SameSite=Lax";
    res.setHeader("Set-Cookie", `${PARTY_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0${secureAttrs}`);
  }

  function resolvePartyAuth(
    req: Request,
    db: StoredPortalDatabase
  ): { user: PartyUserProfile; sid: string; token: string; isLegacySecret?: boolean } | null {
    let token = extractBearer(req);
    if (!token) {
      const cookies = parseCookies(req.headers.cookie);
      if (cookies[PARTY_COOKIE_NAME]) {
        token = cookies[PARTY_COOKIE_NAME];
      }
    }
    if (!token) return null;
    const verified = verifyPartySessionToken(token);
    if (!verified) return null;
    const partyData = getPartySlice(db);
    const user = partyData.users.find(
      (u) => u.partyId.toLowerCase() === verified.partyId.toLowerCase()
    );
    if (!user) return null;
    return { user, sid: verified.sid, token, isLegacySecret: verified.isLegacySecret };
  }

  function isBlacklistedEitherWay(
    userA: PartyUserProfile | undefined,
    userB: PartyUserProfile | undefined
  ): boolean {
    if (!userA || !userB) return false;
    const aList = Array.isArray(userA.blacklist) ? userA.blacklist : [];
    const bList = Array.isArray(userB.blacklist) ? userB.blacklist : [];
    return aList.includes(userB.partyId) || bList.includes(userA.partyId);
  }

  function findLiveRoomOfUser(partyId: string): LiveRoomRuntime | null {
    const key = String(partyId || "").trim().toLowerCase();
    if (!key) return null;
    for (const room of liveRooms.values()) {
      if (!room.isActive) continue;
      if (
        room.hostPartyId.toLowerCase() === key ||
        Array.from(room.viewers).some((pid) => pid.toLowerCase() === key)
      ) {
        return room;
      }
      if (room.seats.some((s) => (s.occupantPartyId || "").toLowerCase() === key)) {
        return room;
      }
    }
    return null;
  }

  function findHostedLiveRoomOfUser(partyId: string): LiveRoomRuntime | null {
    const key = String(partyId || "").trim().toLowerCase();
    if (!key) return null;
    for (const room of liveRooms.values()) {
      if (!room.isActive) continue;
      if (room.hostPartyId.toLowerCase() === key) {
        return room;
      }
    }
    return null;
  }

  function findAllLiveRoomsOfUser(partyId: string): LiveRoomRuntime[] {
    const key = String(partyId || "").trim().toLowerCase();
    if (!key) return [];
    const matched: LiveRoomRuntime[] = [];
    for (const room of liveRooms.values()) {
      if (!room.isActive) continue;
      const inRoom =
        room.hostPartyId.toLowerCase() === key ||
        Array.from(room.viewers).some((pid) => pid.toLowerCase() === key) ||
        room.seats.some((s) => (s.occupantPartyId || "").toLowerCase() === key) ||
        room.seatRequests.some((r) => r.partyId.toLowerCase() === key);
      if (inRoom) {
        matched.push(room);
      }
    }
    return matched;
  }

  function hasActiveSocketForParty(partyId: string, excludeClient?: PartySocketClient): boolean {
    const key = String(partyId || "").trim().toLowerCase();
    if (!key) return false;
    for (const c of connectedClients) {
      if (excludeClient && c === excludeClient) continue;
      if (c.partyId && c.partyId.toLowerCase() === key && c.ws.readyState === WebSocket.OPEN) {
        return true;
      }
    }
    return false;
  }

  const ONLINE_SAVE_THROTTLE_MS = 30_000;

  function buildUserMap(db: StoredPortalDatabase): Map<string, PartyUserProfile> {
    const map = new Map<string, PartyUserProfile>();
    const users = getPartySlice(db).users;
    for (let i = 0; i < users.length; i++) {
      const u = users[i];
      if (u && u.partyId) {
        map.set(u.partyId.toLowerCase(), u);
      }
    }
    return map;
  }

  function sanitizeFollowArraysForUser(
    db: StoredPortalDatabase,
    user: PartyUserProfile,
    userByLowerOverride?: Map<string, PartyUserProfile>
  ): {
    followers: string[];
    following: string[];
    friendsCount: number;
    changed: boolean;
  } {
    const userByLower = userByLowerOverride || buildUserMap(db);
    const selfLower = user.partyId.toLowerCase();
    const rawFollowers = Array.isArray(user.followers) ? user.followers : [];
    const rawFollowing = Array.isArray(user.following) ? user.following : [];

    const cleanList = (arr: string[]): string[] => {
      const seen = new Set<string>();
      const out: string[] = [];
      for (let i = 0; i < arr.length; i++) {
        const key = String(arr[i] || "").trim().toLowerCase();
        if (!key || key === selfLower || seen.has(key)) continue;
        const other = userByLower.get(key);
        if (!other) continue;
        if (isBlacklistedEitherWay(user, other)) continue;
        seen.add(key);
        out.push(other.partyId);
      }
      return out;
    };

    const followers = cleanList(rawFollowers);
    const following = cleanList(rawFollowing);
    const followingLowerSet = new Set(following.map((id) => id.toLowerCase()));
    let friendsCount = 0;
    for (let i = 0; i < followers.length; i++) {
      if (followingLowerSet.has(followers[i].toLowerCase())) {
        friendsCount++;
      }
    }

    const arraysDiffer = (a: string[], b: string[]): boolean => {
      if (a.length !== b.length) return true;
      for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) return true;
      }
      return false;
    };
    const changed = arraysDiffer(rawFollowers, followers) || arraysDiffer(rawFollowing, following);
    return { followers, following, friendsCount, changed };
  }

  function markPartyUserOnline(db: StoredPortalDatabase, partyId: string): void {
    const key = String(partyId || "").trim().toLowerCase();
    if (!key) return;
    const partyData = getPartySlice(db);
    const user = partyData.users.find((u) => u.partyId.toLowerCase() === key);
    if (!user) return;
    const nowMs = Date.now();
    const prevMs = user.lastOnlineAtIso ? Date.parse(user.lastOnlineAtIso) : 0;
    if (Number.isFinite(prevMs) && prevMs > 0 && nowMs - prevMs < ONLINE_SAVE_THROTTLE_MS) {
      return;
    }
    user.lastOnlineAtIso = new Date(nowMs).toISOString();
    user.sheetSynced = false;
    saveDatabase(db);
  }

  function markPartyUserOffline(
    db: StoredPortalDatabase,
    partyId: string,
    excludeClient?: PartySocketClient
  ): void {
    const key = String(partyId || "").trim().toLowerCase();
    if (!key) return;
    if (hasActiveSocketForParty(key, excludeClient)) return;
    const partyData = getPartySlice(db);
    const user = partyData.users.find((u) => u.partyId.toLowerCase() === key);
    if (!user) return;
    const nowIso = new Date().toISOString();
    user.lastOfflineAtIso = nowIso;
    user.sheetSynced = false;
    saveDatabase(db);
  }

  function isPartyPlatformAdmin(db: StoredPortalDatabase, partyId: string): boolean {
    const norm = normalizePartyIdInput(partyId);
    if (!norm) return false;
    const admins = resolvePlatformAdminIds(getPartySlice(db).platformAdminPartyIds);
    return admins.includes(norm);
  }

  function isTrialAdminUser(db: StoredPortalDatabase, partyId: string): boolean {
    return isOfficialPlatformId(partyId) || isPartyPlatformAdmin(db, partyId);
  }

  function getPartyServiceSettings(db: StoredPortalDatabase): PartyServiceSettings {
    return (
      getPartySlice(db).serviceSettings || {
        ...DEFAULT_PARTY_SERVICE_SETTINGS,
      }
    );
  }

  function getPartyCurrencyConfig(db: StoredPortalDatabase): PartyCurrencyConfig {
    const raw = getPartySlice(db).currencyConfig;
    return {
      coinInrPer1000:
        typeof raw?.coinInrPer1000 === "number" && Number.isFinite(raw.coinInrPer1000) && raw.coinInrPer1000 > 0
          ? Math.round(raw.coinInrPer1000 * 100) / 100
          : DEFAULT_PARTY_CURRENCY_CONFIG.coinInrPer1000,
      diamondInrPer1000:
        typeof raw?.diamondInrPer1000 === "number" &&
        Number.isFinite(raw.diamondInrPer1000) &&
        raw.diamondInrPer1000 > 0
          ? Math.round(raw.diamondInrPer1000 * 100) / 100
          : DEFAULT_PARTY_CURRENCY_CONFIG.diamondInrPer1000,
      agentProgramEnabled:
        typeof raw?.agentProgramEnabled === "boolean"
          ? raw.agentProgramEnabled
          : DEFAULT_PARTY_CURRENCY_CONFIG.agentProgramEnabled,
    };
  }

  function getPartyProfitSummary(db: StoredPortalDatabase): PartyPlatformProfitSummary {
    const partyData = getPartySlice(db);
    const existing = partyData.platformProfitSummary;
    if (!existing) {
      return {
        totalCoinsGifted: 0,
        totalHostDiamondsCredited: 0,
        totalAgentCommissionDiamonds: 0,
        totalPlatformProfitCoins: 0,
        entries: [],
      };
    }
    return {
      totalCoinsGifted: Math.max(0, Math.round(existing.totalCoinsGifted || 0)),
      totalHostDiamondsCredited: Math.max(0, Math.round(existing.totalHostDiamondsCredited || 0)),
      totalAgentCommissionDiamonds: Math.max(0, Math.round(existing.totalAgentCommissionDiamonds || 0)),
      totalPlatformProfitCoins: Math.max(0, Math.round(existing.totalPlatformProfitCoins || 0)),
      entries: Array.isArray(existing.entries) ? existing.entries.slice(0, 80) : [],
    };
  }

  function recordPlatformProfit(
    db: StoredPortalDatabase,
    entry: PartyPlatformProfitEntry
  ): void {
    const partyData = getPartySlice(db);
    const prev = getPartyProfitSummary(db);
    partyData.platformProfitSummary = {
      totalCoinsGifted: prev.totalCoinsGifted + Math.max(0, Math.round(entry.totalCoins)),
      totalHostDiamondsCredited:
        prev.totalHostDiamondsCredited + Math.max(0, Math.round(entry.hostDiamonds)),
      totalAgentCommissionDiamonds:
        prev.totalAgentCommissionDiamonds + Math.max(0, Math.round(entry.agentCommissionDiamonds)),
      totalPlatformProfitCoins:
        prev.totalPlatformProfitCoins + Math.max(0, Math.round(entry.platformProfitCoins)),
      entries: [entry, ...prev.entries].slice(0, 80),
    };
  }

  function syncRoomPkState(room: LiveRoomRuntime): boolean {
    if (!room.pkBattle || room.pkBattle.status !== "active") return false;
    if (Date.now() < room.pkBattle.endsAtMs) return false;
    const pk = room.pkBattle;
    pk.status = "ended";
    pk.winnerSide =
      pk.leftScore > pk.rightScore ? "left" : pk.rightScore > pk.leftScore ? "right" : "draw";
    const winnerLabel =
      pk.winnerSide === "draw"
        ? "It's a Draw!"
        : pk.winnerSide === "left"
          ? `${pk.leftTeamName} Wins!`
          : `${pk.rightTeamName} Wins!`;
    room.messages.push({
      id: `PKEND-${crypto.randomBytes(4).toString("hex")}`,
      roomId: room.roomId,
      type: "system",
      senderPartyId: "SYSTEM",
      senderName: "TEAM PARTY",
      senderDp: "avatar:champagne-crown",
      senderLevel: 99,
      senderCountry: "India",
      text: `⚔️ PK Battle "${pk.title}" Ended! ${pk.leftTeamName} ${pk.leftScore.toLocaleString("en-IN")} vs ${pk.rightScore.toLocaleString("en-IN")} ${pk.rightTeamName} — ${winnerLabel}`,
      createdAtIso: new Date().toISOString(),
    });
    if (room.messages.length > MAX_ROOM_MESSAGES) {
      room.messages = room.messages.slice(-MAX_ROOM_MESSAGES);
    }
    return true;
  }

  function ensureUserWalletFields(user: PartyUserProfile): {
    walletCoins: number;
    withdrawalDiamonds: number;
    walletTransactions: PartyWalletTransaction[];
  } {
    const walletCoins =
      typeof user.walletCoins === "number" && Number.isFinite(user.walletCoins)
        ? Math.max(0, Math.round(user.walletCoins))
        : isOfficialPlatformId(user.partyId)
          ? PARTY_WALLET_CONFIG.trialSeedCoinsForAdmin
          : 0;
    const withdrawalDiamonds =
      typeof user.withdrawalDiamonds === "number" && Number.isFinite(user.withdrawalDiamonds)
        ? Math.max(0, Math.round(user.withdrawalDiamonds))
        : 0;
    const walletTransactions = Array.isArray(user.walletTransactions)
      ? user.walletTransactions.slice(0, 40)
      : [];
    user.walletCoins = walletCoins;
    user.withdrawalDiamonds = withdrawalDiamonds;
    user.walletTransactions = walletTransactions;
    return { walletCoins, withdrawalDiamonds, walletTransactions };
  }

  function appendUserWalletTx(
    user: PartyUserProfile,
    meta: {
      currency: "coins" | "diamonds";
      type: PartyWalletTxType;
      amount: number;
      balanceAfter: number;
      note: string;
      counterpartyPartyId?: string;
      counterpartyName?: string;
      giftId?: string;
    }
  ): PartyWalletTransaction {
    ensureUserWalletFields(user);
    const tx: PartyWalletTransaction = {
      id: `WTX-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      currency: meta.currency,
      type: meta.type,
      amount: Math.round(meta.amount),
      balanceAfter: Math.max(0, Math.round(meta.balanceAfter)),
      note: String(meta.note || "").slice(0, 140),
      ...(meta.counterpartyPartyId ? { counterpartyPartyId: meta.counterpartyPartyId } : {}),
      ...(meta.counterpartyName ? { counterpartyName: meta.counterpartyName } : {}),
      ...(meta.giftId ? { giftId: meta.giftId } : {}),
      createdAtIso: new Date().toISOString(),
    };
    user.walletTransactions = [tx, ...(user.walletTransactions || [])].slice(0, 40);
    return tx;
  }

  function emitWalletUpdateToUser(
    db: StoredPortalDatabase,
    user: PartyUserProfile,
    extras?: { wonCredits?: number }
  ): void {
    const wallet = ensureUserWalletFields(user);
    sendToPartyUser(user.partyId, {
      type: "wallet_updated",
      walletCoins: wallet.walletCoins,
      withdrawalDiamonds: wallet.withdrawalDiamonds,
      walletTransactions: wallet.walletTransactions,
      serviceSettings: getPartyServiceSettings(db),
      ...(extras?.wonCredits ? { wonCredits: extras.wonCredits } : {}),
    });
    sendToPartyUser(user.partyId, {
      type: "wallet_credits_updated",
      credits: wallet.walletCoins,
      ...(extras?.wonCredits ? { wonCredits: extras.wonCredits } : {}),
    });
  }

  function resolvePrunedWeeklyTopGifters(
    db: StoredPortalDatabase,
    target: PartyUserProfile,
    nowMs = Date.now()
  ): {
    weekKey: string;
    topGifters: PartyWeeklyTopSupporter[];
    didClear: boolean;
  } {
    const currentWeekKey = getWeeklyLiveRecordMeta(nowMs).weekStartDateKey;
    const savedKey = String(target.weeklyTopGiftersWeekKey || "").trim();
    const rawList = Array.isArray(target.weeklyTopGifters) ? target.weeklyTopGifters : [];
    if (!savedKey || savedKey !== currentWeekKey) {
      const hadEntries = rawList.length > 0 || (savedKey !== "" && savedKey !== currentWeekKey);
      target.weeklyTopGifters = [];
      target.weeklyTopGiftersWeekKey = currentWeekKey;
      return { weekKey: currentWeekKey, topGifters: [], didClear: hadEntries };
    }
    const partyData = getPartySlice(db);
    const byId = new Map<string, PartyUserProfile>();
    for (const u of partyData.users) {
      byId.set(u.partyId.toLowerCase(), u);
    }
    const pruned = pruneWeeklyTopGifters(rawList, savedKey, nowMs, 50).map((entry) => {
      const sender = byId.get(String(entry.partyId || "").toLowerCase());
      return {
        partyId: sender?.partyId || entry.partyId,
        name: sender?.name || entry.name,
        dp: sender?.dp || entry.dp || "avatar:champagne-crown",
        level: sender ? calculatePartyLevel(sender.xp).level : Math.max(1, Number(entry.level || 1)),
        equippedFrameId: sender?.equippedFrameId ?? entry.equippedFrameId,
        coins: Math.max(0, Math.round(Number(entry.coins || 0))),
        giftsCount: Math.max(0, Math.round(Number(entry.giftsCount || 0))),
      };
    });
    return { weekKey: currentWeekKey, topGifters: pruned, didClear: false };
  }

  function enrichProfileForClient(
    db: StoredPortalDatabase,
    user: PartyUserProfile
  ): PartyUserProfile {
    const isOfficial = isOfficialPlatformId(user.partyId);
    const isPlatAdmin = isOfficial || isPartyPlatformAdmin(db, user.partyId);
    const wallet = ensureUserWalletFields(user);
    const topRes = resolvePrunedWeeklyTopGifters(db, user);
    const todayKey = getPartyDailyDateKey();
    const weekKey = getWeeklyLiveRecordMeta().weekStartDateKey;
    const prevWeekKey = getPrevWeekStartDateKey(weekKey);
    let mutated = topRes.didClear;

    if (user.liveMinutesDateKey && user.liveMinutesDateKey !== todayKey) {
      user.todayLiveMinutes = 0;
      user.liveMinutesDateKey = todayKey;
      mutated = true;
    }
    if (rolloverUserWeeklyRecords(user, weekKey, prevWeekKey, todayKey)) {
      mutated = true;
    }
    if ((user.agentLevel || 0) >= 1 && !user.agentCode) {
      user.agentCode = generateAgentCodeFromPartyId(user.partyId);
      mutated = true;
    }
    const cleanFollows = sanitizeFollowArraysForUser(db, user);
    if (cleanFollows.changed) {
      user.followers = cleanFollows.followers;
      user.following = cleanFollows.following;
      mutated = true;
    }
    if (mutated) {
      user.sheetSynced = false;
      saveDatabase(db);
    }

    user.weeklyLiveRecords = [];
    const levelMeta = calculatePartyLevel(user.xp);
    user.level = levelMeta.level;
    return {
      ...user,
      followers: cleanFollows.followers,
      following: cleanFollows.following,
      level: levelMeta.level,
      notifications: filterActiveNotifications(user),
      weeklyLiveRecords: [],
      weeklyTopGifters: topRes.topGifters,
      weeklyTopGiftersWeekKey: topRes.weekKey,
      walletCoins: wallet.walletCoins,
      withdrawalDiamonds: wallet.withdrawalDiamonds,
      walletTransactions: wallet.walletTransactions,
      agentCode: (user.agentLevel || 0) >= 1 ? user.agentCode || generateAgentCodeFromPartyId(user.partyId) : undefined,
      todayLiveMinutes: user.liveMinutesDateKey === todayKey ? Math.max(0, Math.round(user.todayLiveMinutes || 0)) : 0,
      weeklyLiveMinutes: user.weeklyLiveWeekKey === weekKey ? Math.max(0, Math.round(user.weeklyLiveMinutes || 0)) : 0,
      weeklyHostDiamonds: user.weeklyHostDiamondsWeekKey === weekKey ? Math.max(0, Math.round(user.weeklyHostDiamonds || 0)) : 0,
      weeklyHostAgentCommissionDiamonds:
        user.weeklyHostDiamondsWeekKey === weekKey ? Math.max(0, Math.round(user.weeklyHostAgentCommissionDiamonds || 0)) : 0,
      rolling15dStats: pruneRolling15dStats(user.rolling15dStats, todayKey).stats,
      isOfficialAdmin: isOfficial,
      isPlatformAdmin: isPlatAdmin,
      verifiedBadge: user.verifiedBadge || null,
    };
  }

  const V_BADGE_DEFAULT_TAGS: Record<PartyVerifiedBadgeColor, string> = {
    black: "Verified",
    blue: "Official",
    pink: "VIP",
    green: "Partner",
  };

  function normalizeVerifiedBadgeInput(
    rawColor: unknown,
    rawTag: unknown,
    actorPartyId: string
  ): { ok: true; badge: PartyVerifiedBadgeConfig | null } | { ok: false; message: string } {
    if (rawColor === null || rawColor === undefined || String(rawColor).trim() === "" || String(rawColor).trim().toLowerCase() === "none") {
      return { ok: true, badge: null };
    }
    const c = String(rawColor).trim().toLowerCase() as PartyVerifiedBadgeColor;
    if (c !== "black" && c !== "blue" && c !== "pink" && c !== "green") {
      return { ok: false, message: "Select a valid V-badge color: Black, Blue, Pink, or Green." };
    }
    const cleanedTag = String(rawTag || "")
      .replace(/[\r\n\t]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 18);
    const finalTag = cleanedTag || V_BADGE_DEFAULT_TAGS[c];
    return {
      ok: true,
      badge: {
        color: c,
        tag: finalTag,
        activatedAtIso: new Date().toISOString(),
        activatedByPartyId: actorPartyId,
      },
    };
  }

  function buildPublicUserCard(
    target: PartyUserProfile,
    viewer?: PartyUserProfile | null,
    dbOverride?: StoredPortalDatabase,
    userByLowerOverride?: Map<string, PartyUserProfile>
  ): PartyPublicUserCard {
    const db = dbOverride || ensureDatabase();
    const levelMeta = calculatePartyLevel(target.xp);
    const isTargetBanned = isTimeRestrictionActive(target.bannedUntilIso);
    const blocked = viewer ? isBlacklistedEitherWay(viewer, target) : false;
    const anyActiveRoom = blocked || isTargetBanned ? null : findLiveRoomOfUser(target.partyId);
    const hostedLiveRoom = blocked || isTargetBanned ? null : findHostedLiveRoomOfUser(target.partyId);
    const cleanFollows = sanitizeFollowArraysForUser(db, target, userByLowerOverride);
    const followers = cleanFollows.followers;
    const following = cleanFollows.following;
    const friendsCount = cleanFollows.friendsCount;
    const targetLower = target.partyId.toLowerCase();
    const viewerLower = viewer ? viewer.partyId.toLowerCase() : "";
    const viewerFollowing = viewer && Array.isArray(viewer.following) ? viewer.following : [];
    const isFollowingByMe = viewer ? viewerFollowing.some((id) => id.toLowerCase() === targetLower) : false;
    const followsMe = viewer ? following.some((id) => id.toLowerCase() === viewerLower) : false;
    const isOfficialAdmin = isOfficialPlatformId(target.partyId);
    const isPlatformAdmin = isOfficialAdmin || isPartyPlatformAdmin(db, target.partyId);
    const onlineNow = !isTargetBanned && (Boolean(anyActiveRoom) || hasActiveSocketForParty(target.partyId));
    const topRes = resolvePrunedWeeklyTopGifters(db, target);
    return {
      partyId: target.partyId,
      name: target.name,
      gender: target.gender,
      dob: target.dob,
      age: calculateAgeFromDob(target.dob),
      country: target.country || "India",
      dp: target.dp,
      bio: isTargetBanned ? "" : target.bio || "",
      xp: Math.max(0, Math.round(target.xp || 0)),
      level: levelMeta.level,
      equippedFrameId: isTargetBanned ? undefined : target.equippedFrameId,
      equippedEntryBadgeId: isTargetBanned ? undefined : target.equippedEntryBadgeId,
      equippedChatBubbleId: isTargetBanned ? undefined : target.equippedChatBubbleId,
      equippedBgId: isTargetBanned ? undefined : target.equippedBgId,
      watchMinutesTotal: 0,
      liveMinutesTotal: 0,
      weeklyLiveRecords: [],
      weeklyTopGifters: isTargetBanned ? [] : topRes.topGifters,
      weeklyTopGiftersWeekKey: topRes.weekKey,
      sharesCount: Math.max(0, Math.round(target.sharesCount || 0)),
      isOnline: onlineNow,
      lastOnlineAtIso: isTargetBanned ? "" : target.lastOnlineAtIso || "",
      lastOfflineAtIso: isTargetBanned ? "" : target.lastOfflineAtIso || "",
      isBanned: isTargetBanned,
      isGlobalCommentMuted: isTimeRestrictionActive(target.globalCommentMutedUntilIso),
      isGlobalMicBanned: isTimeRestrictionActive(target.globalMicBannedUntilIso),
      isOfficialAdmin: isTargetBanned ? false : isOfficialAdmin,
      isPlatformAdmin: isTargetBanned ? false : isPlatformAdmin,
      officialTitle: isTargetBanned
        ? undefined
        : isOfficialAdmin
          ? "Official Platform Admin · Founder (501001)"
          : isPlatformAdmin
            ? "Platform Admin"
            : undefined,
      verifiedBadge: isTargetBanned ? null : target.verifiedBadge || null,
      liveRoomId: hostedLiveRoom ? hostedLiveRoom.roomId : null,
      liveRoomTitle: hostedLiveRoom ? hostedLiveRoom.title : null,
      liveRoomLocked: hostedLiveRoom ? hostedLiveRoom.isLocked : false,
      isBlacklistedByMe: viewer
        ? (viewer.blacklist || []).some((id) => id.toLowerCase() === targetLower)
        : false,
      followersCount: followers.length,
      followingCount: following.length,
      friendsCount,
      isFollowingByMe,
      followsMe,
      isFriendWithMe: Boolean(isFollowingByMe && followsMe),
    };
  }

  function buildRoomSummary(
    room: LiveRoomRuntime,
    db: StoredPortalDatabase,
    userByLowerOverride?: Map<string, PartyUserProfile>
  ): PartyRoomSummary {
    const userByLower = userByLowerOverride || buildUserMap(db);
    const host = userByLower.get(room.hostPartyId.toLowerCase());
    const seatedCount = room.seats.filter((s) => Boolean(s.occupantPartyId)).length;
    const seatedUsers: PartyRoomSeatedPreview[] = room.isLocked
      ? []
      : room.seats
          .filter((s) => {
            if (!s.occupantPartyId) return false;
            const occ = userByLower.get(s.occupantPartyId.toLowerCase());
            return !occ || !isTimeRestrictionActive(occ.bannedUntilIso);
          })
          .map((s) => {
            const occ = userByLower.get(s.occupantPartyId!.toLowerCase());
            return {
              partyId: s.occupantPartyId!,
              name: occ?.name || s.occupantPartyId!,
              dp: occ?.dp || "avatar:champagne-crown",
              level: occ ? calculatePartyLevel(occ.xp).level : 1,
              seatIndex: s.seatIndex,
              isHost: s.occupantPartyId === room.hostPartyId,
              verifiedBadge: occ?.verifiedBadge || null,
            };
          })
          .sort((a, b) => {
            if (a.isHost && !b.isHost) return -1;
            if (!a.isHost && b.isHost) return 1;
            return a.seatIndex - b.seatIndex;
          });
    const audienceIds = new Set<string>();
    for (const pid of room.viewers) {
      if (pid !== room.hostPartyId) audienceIds.add(pid);
    }
    for (const s of room.seats) {
      if (s.occupantPartyId && s.occupantPartyId !== room.hostPartyId) {
        audienceIds.add(s.occupantPartyId);
      }
    }
    const contributionCoins = Math.max(0, Math.round(room.contributionCoins || 0));
    const trendingScore =
      audienceIds.size * 15 +
      seatedCount * 20 +
      Math.round(contributionCoins / 100) +
      (room.pkBattle && room.pkBattle.status === "active" ? 120 : 0);
    return {
      roomId: room.roomId,
      title: room.title,
      notice: room.notice,
      hostPartyId: room.hostPartyId,
      hostName: host?.name || room.hostPartyId,
      hostDp: host?.dp || "avatar:champagne-crown",
      hostLevel: host ? calculatePartyLevel(host.xp).level : 1,
      hostCountry: host?.country || "India",
      isLocked: room.isLocked,
      theme: room.theme,
      roomMap: room.roomMap,
      seatCount: room.seatCount,
      tags: room.tags || [],
      trendingScore,
      viewerCount: audienceIds.size,
      seatedCount,
      seatedUsers,
      roomContributionCoins: contributionCoins,
      createdAtIso: room.createdAtIso,
      isActive: room.isActive,
    };
  }

  function buildRoomSnapshot(
    room: LiveRoomRuntime,
    db: StoredPortalDatabase,
    viewerUser?: PartyUserProfile | null
  ): PartyRoomSnapshot {
    syncRoomPkState(room);
    const partyData = getPartySlice(db);
    const userById = new Map<string, PartyUserProfile>();
    for (const u of partyData.users) {
      userById.set(u.partyId, u);
    }
    const summary = buildRoomSummary(room, db);

    const seats: PartySeatState[] = room.seats.map((s) => {
      const occ = s.occupantPartyId ? userById.get(s.occupantPartyId) : null;
      return {
        seatIndex: s.seatIndex,
        occupantPartyId: s.occupantPartyId,
        isLocked: s.isLocked,
        isMutedByHost: s.isMutedByHost,
        isSelfMuted: s.isSelfMuted,
        isSpeaking: s.isSpeaking,
        occupant: occ ? buildPublicUserCard(occ, viewerUser) : null,
      };
    });

    const audienceIds = new Set<string>();
    for (const pid of room.viewers) {
      if (pid !== room.hostPartyId) audienceIds.add(pid);
    }
    for (const s of room.seats) {
      if (s.occupantPartyId && s.occupantPartyId !== room.hostPartyId) {
        audienceIds.add(s.occupantPartyId);
      }
    }

    const viewers: PartyPublicUserCard[] = [];
    for (const pid of audienceIds) {
      const u = userById.get(pid);
      if (u && !isTimeRestrictionActive(u.bannedUntilIso)) {
        viewers.push(buildPublicUserCard(u, viewerUser));
      }
    }
    viewers.sort((a, b) => b.level - a.level);

    // Clean expired room mutes on snapshot build
    const activeMutes: Record<string, PartyRoomMuteRecord> = {};
    for (const [pid, rec] of Object.entries(room.mutedUsers)) {
      if (isTimeRestrictionActive(rec.untilIso)) {
        activeMutes[pid] = rec;
      }
    }
    room.mutedUsers = activeMutes;

    const adminSetLower = new Set(Array.from(room.roomAdmins).map((id) => id.toLowerCase()));
    const enrichedMessages = room.messages.slice(-MAX_ROOM_MESSAGES).map((m) => {
      if (m.type === "system") return m;
      const pidLower = m.senderPartyId.toLowerCase();
      const senderUser = userById.get(m.senderPartyId);
      const isSenderBanned = Boolean(senderUser && isTimeRestrictionActive(senderUser.bannedUntilIso));
      return {
        ...m,
        senderName: senderUser ? senderUser.name : m.senderName,
        senderDp: senderUser ? senderUser.dp : m.senderDp,
        senderLevel: senderUser ? calculatePartyLevel(senderUser.xp).level : m.senderLevel,
        senderChatBubbleId: m.senderChatBubbleId || senderUser?.equippedChatBubbleId,
        senderIsHost: m.senderPartyId === room.hostPartyId,
        senderIsRoomAdmin: adminSetLower.has(pidLower),
        senderIsOfficialAdmin: isOfficialPlatformId(m.senderPartyId),
        senderIsPlatformAdmin: isPartyPlatformAdmin(db, m.senderPartyId),
        senderVerifiedBadge: isSenderBanned ? null : senderUser?.verifiedBadge || null,
      };
    });

    const seatedIdsLower = new Set(
      room.seats.filter((s) => Boolean(s.occupantPartyId)).map((s) => s.occupantPartyId!.toLowerCase())
    );
    room.seatRequests = room.seatRequests.filter((req) => {
      const low = req.partyId.toLowerCase();
      return !seatedIdsLower.has(low) && audienceIds.has(req.partyId);
    });
    const seatRequests = room.seatRequests
      .map((req) => {
        const u = userById.get(req.partyId);
        if (!u) return null;
        return {
          partyId: u.partyId,
          name: u.name,
          dp: u.dp,
          level: calculatePartyLevel(u.xp).level,
          equippedFrameId: u.equippedFrameId,
          country: u.country || "India",
          requestedAtIso: req.requestedAtIso,
          preferredSeatIndex: req.preferredSeatIndex,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const topContributors: PartyRoomContributor[] = Array.from(room.contributorMap.entries())
      .map(([pid, stats]) => {
        const u = userById.get(pid);
        return {
          partyId: pid,
          name: u?.name || pid,
          dp: u?.dp || "avatar:champagne-crown",
          level: u ? calculatePartyLevel(u.xp).level : 1,
          equippedFrameId: u?.equippedFrameId,
          coins: Math.max(0, Math.round(stats.coins)),
          giftsCount: Math.max(0, Math.round(stats.giftsCount)),
        };
      })
      .filter((entry) => entry.coins > 0)
      .sort((a, b) => b.coins - a.coins)
      .slice(0, 25);

    return {
      ...summary,
      seats,
      viewers,
      messages: enrichedMessages,
      mutedUsers: activeMutes,
      roomAdmins: Array.from(room.roomAdmins),
      seatRequests,
      ludoGame: room.ludoGame,
      topContributors,
      roomAnnouncement: room.roomAnnouncement || "",
      pkBattle: room.pkBattle || null,
    };
  }

  function persistRoomMetadata(room: LiveRoomRuntime, db: StoredPortalDatabase): void {
    const partyData = getPartySlice(db);
    const seatLocks = room.seats.filter((s) => s.isLocked).map((s) => s.seatIndex);
    const stored: StoredPartyRoomRecord = {
      roomId: room.roomId,
      title: room.title,
      notice: room.notice,
      hostPartyId: room.hostPartyId,
      isLocked: room.isLocked,
      pinHash: room.pinHash,
      theme: room.theme,
      roomMap: room.roomMap,
      seatCount: room.seatCount,
      tags: room.tags || [],
      seatLocks,
      roomAdmins: Array.from(room.roomAdmins),
      mutedUsers: room.mutedUsers,
      createdAtIso: room.createdAtIso,
      isActive: room.isActive,
      sheetSynced: false,
    };
    const idx = partyData.rooms.findIndex((r) => r.roomId === room.roomId);
    if (idx === -1) {
      partyData.rooms.unshift(stored);
    } else {
      partyData.rooms[idx] = stored;
    }
    saveDatabase(db);
    schedulePartySheetPush(false);
  }

  function sendWs(ws: WebSocket, payload: unknown): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function sendToPartyUser(targetPartyId: string, payload: unknown): number {
    const encoded = JSON.stringify(payload);
    let sent = 0;
    for (const client of connectedClients) {
      if (
        client.partyId.toLowerCase() === targetPartyId.toLowerCase() &&
        client.ws.readyState === WebSocket.OPEN
      ) {
        client.ws.send(encoded);
        sent++;
      }
    }
    return sent;
  }

  function pushNotificationToUser(
    db: StoredPortalDatabase,
    targetUser: PartyUserProfile,
    notif: Omit<PartyNotification, "id" | "read" | "createdAtIso">
  ): PartyNotification {
    const record: PartyNotification = {
      ...notif,
      id: `NTF-${crypto.randomBytes(4).toString("hex")}`,
      read: false,
      createdAtIso: new Date().toISOString(),
    };
    if (!Array.isArray(targetUser.notifications)) {
      targetUser.notifications = [];
    }
    targetUser.notifications.unshift(record);
    if (targetUser.notifications.length > 40) {
      targetUser.notifications = targetUser.notifications.slice(0, 40);
    }
    targetUser.sheetSynced = false;
    saveDatabase(db);
    schedulePartySheetPush(false);
    sendToPartyUser(targetUser.partyId, {
      type: "notification",
      notification: record,
    });
    return record;
  }

  function filterActiveNotifications(user: PartyUserProfile): PartyNotification[] {
    const raw = Array.isArray(user.notifications) ? user.notifications : [];
    const clearedTs = Date.parse(String(user.notificationsClearedAtIso || "").trim());
    const dismissedSet = new Set(
      (Array.isArray(user.dismissedNotificationIds) ? user.dismissedNotificationIds : [])
        .map((id) => String(id || "").trim())
        .filter(Boolean)
    );
    return raw.filter((n) => {
      if (!n?.id || dismissedSet.has(n.id)) return false;
      if (!Number.isNaN(clearedTs) && clearedTs > 0) {
        const nTs = Date.parse(String(n.createdAtIso || "").trim());
        if (!Number.isNaN(nTs) && nTs <= clearedTs) return false;
      }
      return true;
    });
  }

  // Active pending seat invites (inviteId -> { invite, inviterPartyId })
  const activeSeatInvites = new Map<
    string,
    { invite: PartySeatInvite; targetPartyId: string; inviterPartyId: string }
  >();

  function broadcastToRoom(roomId: string, payload: unknown, excludePartyId?: string): void {
    const encoded = JSON.stringify(payload);
    for (const client of connectedClients) {
      if (client.roomId === roomId && client.ws.readyState === WebSocket.OPEN) {
        if (excludePartyId && client.partyId === excludePartyId) continue;
        client.ws.send(encoded);
      }
    }
  }

  function broadcastRoomSnapshot(room: LiveRoomRuntime): void {
    const db = ensureDatabase();
    const partyData = getPartySlice(db);
    for (const client of connectedClients) {
      if (client.roomId === room.roomId && client.ws.readyState === WebSocket.OPEN) {
        const viewer = partyData.users.find((u) => u.partyId === client.partyId) || null;
        sendWs(client.ws, {
          type: "room_snapshot",
          room: buildRoomSnapshot(room, db, viewer),
        });
      }
    }
  }

  function broadcastRoomsUpdated(dbOverride?: StoredPortalDatabase): void {
    const db = dbOverride || ensureDatabase();
    const partyData = getPartySlice(db);
    for (const client of connectedClients) {
      if (client.partyId && client.ws.readyState === WebSocket.OPEN) {
        const viewer = partyData.users.find((u) => u.partyId === client.partyId) || null;
        sendWs(client.ws, {
          type: "rooms_updated",
          rooms: listVisibleRoomsForUser(db, viewer),
        });
      }
    }
  }

  function notifyFollowersHostWentLive(
    db: StoredPortalDatabase,
    hostUser: PartyUserProfile,
    runtime: LiveRoomRuntime
  ): void {
    if (!Array.isArray(hostUser.followers) || hostUser.followers.length === 0) return;
    const partyData = getPartySlice(db);
    const hostLevel = calculatePartyLevel(hostUser.xp).level;
    for (const followerId of hostUser.followers) {
      const follower = partyData.users.find(
        (u) => u.partyId.toLowerCase() === followerId.toLowerCase()
      );
      if (!follower || follower.partyId === hostUser.partyId) continue;
      if (isBlacklistedEitherWay(hostUser, follower)) continue;
      pushNotificationToUser(db, follower, {
        type: "room_live",
        fromPartyId: hostUser.partyId,
        fromName: hostUser.name,
        fromDp: hostUser.dp,
        fromLevel: hostLevel,
        roomId: runtime.roomId,
        roomTitle: runtime.title,
        roomLocked: runtime.isLocked,
        message: runtime.isLocked
          ? `🔒 ${hostUser.name} opened a Private Party Room: "${runtime.title}"`
          : `🔥 ${hostUser.name} is LIVE in Party Room: "${runtime.title}"`,
      });
    }
  }

  function appendRoomMessage(room: LiveRoomRuntime, msg: PartyChatMessage): void {
    room.messages.push(msg);
    if (room.messages.length > MAX_ROOM_MESSAGES) {
      room.messages = room.messages.slice(-MAX_ROOM_MESSAGES);
    }
    broadcastToRoom(room.roomId, { type: "chat_message", message: msg });
  }

  function finalizeUserDepartureFromRoom(
    partyId: string,
    roomId: string,
    notifyWs?: WebSocket,
    reason?: string
  ): void {
    const room = liveRooms.get(roomId);
    if (!room) return;

    // Only remove from viewers/seats if no other open tab of the same user is in this room
    const stillConnectedInRoom = Array.from(connectedClients).some(
      (c) => c.partyId === partyId && c.roomId === roomId
    );
    if (!stillConnectedInRoom) {
      room.viewers.delete(partyId);
      room.seatRequests = room.seatRequests.filter(
        (req) => req.partyId.toLowerCase() !== partyId.toLowerCase()
      );
      for (const seat of room.seats) {
        if (seat.occupantPartyId === partyId) {
          seat.occupantPartyId = null;
          seat.isSpeaking = false;
          seat.isMutedByHost = false;
          seat.isSelfMuted = true;
        }
      }
      if (room.ludoGame && room.ludoGame.phase === "lobby") {
        const beforeCount = room.ludoGame.players.length;
        room.ludoGame.players = room.ludoGame.players.filter(
          (p) => p.partyId.toLowerCase() !== partyId.toLowerCase()
        );
        if (room.ludoGame.players.length !== beforeCount) {
          if (room.ludoGame.players.length === 0) {
            room.ludoGame = null;
          }
          broadcastToRoom(roomId, { type: "ludo_state", ludoGame: room.ludoGame });
        }
      }
      broadcastToRoom(roomId, {
        type: "webrtc_peer_left",
        partyId,
      });
      if (reason && notifyWs) {
        sendWs(notifyWs, { type: "kicked", roomId, reason });
      }
      broadcastRoomSnapshot(room);
      broadcastRoomsUpdated();
    }
  }

  function removeUserFromRoom(client: PartySocketClient, reason?: string): void {
    clearPendingRoomGrace(client.partyId);
    const roomId = client.roomId;
    if (!roomId) return;
    client.roomId = null;
    finalizeUserDepartureFromRoom(client.partyId, roomId, client.ws, reason);
  }

  function deferUserDisconnectWithGrace(client: PartySocketClient): void {
    const roomId = client.roomId;
    const partyId = client.partyId;
    if (!roomId || !partyId) {
      client.roomId = null;
      return;
    }
    client.roomId = null;

    const stillConnectedInRoom = Array.from(connectedClients).some(
      (c) => c !== client && c.partyId === partyId && c.roomId === roomId
    );
    if (stillConnectedInRoom) return;

    const room = liveRooms.get(roomId);
    if (!room || !room.isActive) return;

    clearPendingRoomGrace(partyId);
    const occupiedSeat = room.seats.find((s) => s.occupantPartyId === partyId) || null;
    if (occupiedSeat) {
      occupiedSeat.isSpeaking = false;
    }

    const key = partyId.toLowerCase();
    const timer = setTimeout(() => {
      pendingRoomGrace.delete(key);
      finalizeUserDepartureFromRoom(partyId, roomId);
    }, WS_RECONNECT_GRACE_MS);

    pendingRoomGrace.set(key, {
      partyId,
      roomId,
      seatIndex: occupiedSeat ? occupiedSeat.seatIndex : null,
      isSelfMuted: occupiedSeat ? occupiedSeat.isSelfMuted : true,
      isMutedByHost: occupiedSeat ? occupiedSeat.isMutedByHost : false,
      timer,
    });
  }

  function kickUserFromAllRooms(targetPartyId: string, reason: string, onlyHostPartyId?: string): void {
    const grace = clearPendingRoomGrace(targetPartyId);
    if (grace) {
      const graceRoom = liveRooms.get(grace.roomId);
      if (!onlyHostPartyId || (graceRoom && graceRoom.hostPartyId === onlyHostPartyId)) {
        finalizeUserDepartureFromRoom(targetPartyId, grace.roomId);
      }
    }
    for (const client of connectedClients) {
      if (client.partyId !== targetPartyId || !client.roomId) continue;
      const room = liveRooms.get(client.roomId);
      if (onlyHostPartyId && room && room.hostPartyId !== onlyHostPartyId) continue;
      removeUserFromRoom(client, reason);
    }
  }

  const roomLudoBotTimers = new Map<string, ReturnType<typeof setTimeout>>();

  function clearRoomLudoBotTimer(roomId: string): void {
    const t = roomLudoBotTimers.get(roomId);
    if (t) {
      clearTimeout(t);
      roomLudoBotTimers.delete(roomId);
    }
  }

  interface PrivateLudoTable {
    code: string;
    game: PartyLudoGameState;
    timer?: ReturnType<typeof setTimeout>;
  }
  const privateLudoTables = new Map<string, PrivateLudoTable>();
  const userToLudoCode = new Map<string, string>();

  function clearPrivateLudoTimer(code: string): void {
    const tbl = privateLudoTables.get(code);
    if (tbl?.timer) {
      clearTimeout(tbl.timer);
      tbl.timer = undefined;
    }
  }

  function generateUniqueLudoCode(): string {
    for (let attempt = 0; attempt < 24; attempt++) {
      const code = String(crypto.randomInt(100000, 1000000));
      if (privateLudoTables.has(code)) continue;
      let usedByRoom = false;
      for (const r of liveRooms.values()) {
        if (r.ludoGame?.roomCode === code) {
          usedByRoom = true;
          break;
        }
      }
      if (!usedByRoom) return code;
    }
    return String(Date.now()).slice(-6);
  }

  function broadcastPrivateLudoTable(tbl: PrivateLudoTable | null, recipients: string[]): void {
    const seen = new Set<string>();
    for (const pid of recipients) {
      if (!pid || pid.startsWith("BOT-") || seen.has(pid)) continue;
      seen.add(pid);
      sendToPartyUser(pid, {
        type: "ludo_code_state",
        ludoGame: tbl ? tbl.game : null,
      });
    }
  }

  function findRoomByLudoCode(code: string): LiveRoomRuntime | null {
    const clean = String(code || "").replace(/\D/g, "").slice(0, 6);
    if (clean.length !== 6) return null;
    for (const candidateRoom of liveRooms.values()) {
      if (candidateRoom.isActive && candidateRoom.ludoGame?.roomCode === clean) {
        return candidateRoom;
      }
    }
    return null;
  }

  function broadcastRoomLudoUpdate(targetRoom: LiveRoomRuntime): void {
    const g = targetRoom.ludoGame ?? null;
    broadcastToRoom(targetRoom.roomId, { type: "ludo_state", ludoGame: g });
    if (!g) return;
    const seen = new Set<string>();
    for (const p of g.players) {
      if (!p.partyId || p.isBot || p.partyId.startsWith("BOT-") || seen.has(p.partyId)) continue;
      seen.add(p.partyId);
      if (!targetRoom.viewers.has(p.partyId)) {
        sendToPartyUser(p.partyId, {
          type: "ludo_code_state",
          ludoGame: { ...g, tableSource: "room" },
        });
      }
    }
  }

  function forceCloseRoom(roomId: string, reason: string): boolean {
    const cleanId = String(roomId || "").trim();
    if (!cleanId) return false;
    const cleanLower = cleanId.toLowerCase();
    clearRoomLudoBotTimer(cleanId);

    for (const [graceKey, grace] of Array.from(pendingRoomGrace.entries())) {
      if (grace.roomId.trim().toLowerCase() === cleanLower) {
        clearTimeout(grace.timer);
        pendingRoomGrace.delete(graceKey);
      }
    }

    const db = ensureDatabase();
    const partyData = getPartySlice(db);

    const matchedLiveEntries = Array.from(liveRooms.entries()).filter(
      ([rid]) => rid.trim().toLowerCase() === cleanLower
    );
    const matchedStoredRooms = partyData.rooms.filter(
      (r) => String(r.roomId || "").trim().toLowerCase() === cleanLower
    );

    if (matchedLiveEntries.length === 0 && matchedStoredRooms.length === 0) {
      return false;
    }

    const canonicalId =
      matchedLiveEntries[0]?.[1].roomId ||
      matchedStoredRooms[0]?.roomId ||
      cleanId;

    let latestTitle = matchedStoredRooms[0]?.title || "";
    let latestNotice = matchedStoredRooms[0]?.notice || "";
    let latestTheme = matchedStoredRooms[0]?.theme || "vanijya-crown";

    for (const [liveKey, live] of matchedLiveEntries) {
      live.isActive = false;
      latestTitle = live.title || latestTitle;
      latestNotice = live.notice || latestNotice;
      latestTheme = live.theme || latestTheme;
      broadcastToRoom(liveKey, { type: "room_closed", roomId: live.roomId, reason });
      for (const client of connectedClients) {
        if (client.roomId && client.roomId.toLowerCase() === cleanLower) {
          client.roomId = null;
        }
      }
      persistRoomMetadata(live, db);
      liveRooms.delete(liveKey);
    }

    for (const stored of matchedStoredRooms) {
      stored.isActive = false;
    }

    markPartyRoomClosedState?.(db, canonicalId, {
      title: latestTitle,
      notice: latestNotice,
      theme: latestTheme,
      closedAtMs: Date.now(),
    });
    saveDatabase(db);
    schedulePartySheetPush(false);
    broadcastRoomsUpdated(db);
    return true;
  }

  function deletePartyUserPermanently(
    db: StoredPortalDatabase,
    rawTargetPartyId: string,
    actorLabel: string,
    disallowedActorPartyId?: string
  ):
    | { ok: true; deletedUser: PartyUserProfile }
    | { ok: false; status: number; message: string } {
    const partyData = getPartySlice(db);
    const pid = normalizePartyIdInput(rawTargetPartyId);
    if (!pid) {
      return { ok: false, status: 400, message: "Valid Team Party ID is required." };
    }
    const targetUser = partyData.users.find(
      (u) => normalizePartyIdInput(u.partyId) === pid
    );
    if (!targetUser) {
      return { ok: false, status: 404, message: "Party user not found." };
    }
    if (isOfficialPlatformId(targetUser.partyId)) {
      return {
        ok: false,
        status: 403,
        message: `Official Platform Admin ID (${OFFICIAL_PLATFORM_ADMIN_ID}) is permanently protected and cannot be deleted.`,
      };
    }
    if (
      disallowedActorPartyId &&
      normalizePartyIdInput(disallowedActorPartyId) === normalizePartyIdInput(targetUser.partyId)
    ) {
      return {
        ok: false,
        status: 400,
        message: "You cannot delete your own active Platform Admin account.",
      };
    }

    const targetNorm = normalizePartyIdInput(targetUser.partyId);
    const targetLower = targetUser.partyId.trim().toLowerCase();
    const deletedSeq = extractNumericTpSequence(targetUser.partyId);
    if (deletedSeq > 0 && deletedSeq >= (partyData.nextIdSeq || 501001)) {
      partyData.nextIdSeq = deletedSeq + 1;
    }

    // 1. Kick user from any rooms and close all their active WebSocket connections cleanly
    kickUserFromAllRooms(
      targetUser.partyId,
      `Account (${targetUser.partyId}) permanently deleted by ${actorLabel}.`
    );
    for (const client of Array.from(connectedClients)) {
      if (client.partyId.trim().toLowerCase() === targetLower) {
        sendWs(client.ws, {
          type: "account_deleted",
          partyId: targetUser.partyId,
          reason: `Account (${targetUser.partyId}) permanently deleted by ${actorLabel}.`,
        });
        try {
          client.ws.close(4003, "Account deleted");
        } catch {
          // Ignore close errors
        }
      }
    }

    // 2. Force-close any active rooms hosted by this account
    for (const [roomId, live] of Array.from(liveRooms.entries())) {
      if (live.hostPartyId.trim().toLowerCase() === targetLower && live.isActive) {
        forceCloseRoom(roomId, `Room closed because host account was deleted by ${actorLabel}.`);
      } else if (live.isActive) {
        for (const adminId of Array.from(live.roomAdmins)) {
          if (normalizePartyIdInput(adminId) === targetNorm || adminId.toLowerCase() === targetLower) {
            live.roomAdmins.delete(adminId);
          }
        }
        broadcastRoomSnapshot(live);
      }
    }

    // 3. Remove user & clean all references across users, rooms, and platform admins
    partyData.users = partyData.users.filter(
      (u) => normalizePartyIdInput(u.partyId) !== targetNorm
    );
    partyData.platformAdminPartyIds = resolvePlatformAdminIds(
      (partyData.platformAdminPartyIds || []).filter(
        (id) => normalizePartyIdInput(id) !== targetNorm
      )
    );
    partyData.rooms = (partyData.rooms || [])
      .filter((rm) => normalizePartyIdInput(rm.hostPartyId) !== targetNorm)
      .map((rm) => ({
        ...rm,
        roomAdmins: Array.isArray(rm.roomAdmins)
          ? rm.roomAdmins.filter((id) => normalizePartyIdInput(id) !== targetNorm)
          : rm.roomAdmins,
      }));
    for (const other of partyData.users) {
      if (Array.isArray(other.followers) && other.followers.length > 0) {
        other.followers = other.followers.filter((id) => normalizePartyIdInput(id) !== targetNorm);
      }
      if (Array.isArray(other.following) && other.following.length > 0) {
        other.following = other.following.filter((id) => normalizePartyIdInput(id) !== targetNorm);
      }
      if (Array.isArray(other.blacklist) && other.blacklist.length > 0) {
        other.blacklist = other.blacklist.filter((id) => normalizePartyIdInput(id) !== targetNorm);
      }
    }

    // 4. Record permanent deletion tombstone so Sheet pull & reuse NEVER resurrect or recycle ID
    markPartyUserDeletedTombstone?.(db, targetUser.partyId);

    saveDatabase(db);
    broadcastRoomsUpdated(db);
    return { ok: true, deletedUser: targetUser };
  }

  function awardUserXp(user: PartyUserProfile, amount: number): {
    leveledUp: boolean;
    oldLevel: number;
    newLevel: number;
  } {
    const oldLevel = calculatePartyLevel(user.xp).level;
    user.xp = Math.max(0, Math.round((user.xp || 0) + amount));
    const newLevel = calculatePartyLevel(user.xp).level;
    user.level = newLevel;
    user.updatedAtIso = new Date().toISOString();
    return { leveledUp: newLevel > oldLevel, oldLevel, newLevel };
  }

  function getActivePartyRoomSummaries(db: StoredPortalDatabase): PartyRoomSummary[] {
    return Array.from(liveRooms.values())
      .filter((r) => r.isActive)
      .map((r) => buildRoomSummary(r, db))
      .sort((a, b) => b.viewerCount - a.viewerCount || b.createdAtIso.localeCompare(a.createdAtIso));
  }

  /**
   * Called right after Google Sheet two-way pull updates `db.partyData`.
   * Immediately enforces Sheet-side bans, room closures, room title/theme edits,
   * and broadcasts updated profiles (Country, Name, Level, DP) to live WebSocket viewers.
   */
  function reconcileLiveStateAfterSheetPull(db: StoredPortalDatabase): void {
    const partyData = getPartySlice(db);
    const storedById = new Map<string, StoredPartyRoomRecord>();
    const activeUserIds = new Set(partyData.users.map((u) => u.partyId.toLowerCase()));
    for (const sr of partyData.rooms) {
      storedById.set(sr.roomId, sr);
      if (sr.isActive && !liveRooms.has(sr.roomId)) {
        hydrateRoomIntoRuntime(sr);
      }
    }

    // 1. Enforce Sheet-side room deletions, closures & metadata updates
    for (const [roomId, live] of Array.from(liveRooms.entries())) {
      const stored = storedById.get(roomId);
      if (!stored || !stored.isActive) {
        live.isActive = false;
        broadcastToRoom(roomId, {
          type: "room_closed",
          roomId,
          reason: !stored
            ? "Room removed via Google Sheet Admin."
            : "Room closed via Google Sheet Admin.",
        });
        for (const client of connectedClients) {
          if (client.roomId === roomId) client.roomId = null;
        }
        liveRooms.delete(roomId);
        broadcastRoomsUpdated(db);
        continue;
      }
      live.title = stored.title || live.title;
      live.notice = stored.notice || live.notice;
      live.theme = stored.theme || live.theme;
      if (stored.mutedUsers) {
        live.mutedUsers = { ...stored.mutedUsers };
      }
    }

    // 2. Enforce Sheet-side user deletions & bans immediately on connected sockets and hosted rooms
    for (const client of Array.from(connectedClients)) {
      if (!activeUserIds.has(client.partyId.toLowerCase())) {
        sendWs(client.ws, {
          type: "account_deleted",
          partyId: client.partyId,
          reason: "Your Party account was removed by Agency Admin.",
        });
        if (client.roomId) {
          removeUserFromRoom(client, "Account removed by Admin.");
        }
        try {
          client.ws.close(4003, "Account deleted");
        } catch {
          // Ignore close error
        }
      }
    }

    for (const u of partyData.users) {
      if (isTimeRestrictionActive(u.bannedUntilIso)) {
        for (const client of connectedClients) {
          if (client.partyId === u.partyId) {
            sendWs(client.ws, {
              type: "banned",
              reason: u.banReason || "Your account has been suspended by Admin.",
              untilIso: u.bannedUntilIso,
            });
            if (client.roomId) {
              removeUserFromRoom(client, u.banReason || "Account suspended.");
            }
          }
        }
        for (const [roomId, live] of Array.from(liveRooms.entries())) {
          if (live.hostPartyId === u.partyId && live.isActive) {
            forceCloseRoom(roomId, "Room closed because host account was suspended.");
          }
        }
      } else if (isTimeRestrictionActive(u.globalMicBannedUntilIso)) {
        for (const live of liveRooms.values()) {
          if (!live.isActive) continue;
          for (const s of live.seats) {
            if (s.occupantPartyId === u.partyId) {
              s.isMutedByHost = true;
              s.isSelfMuted = true;
              s.isSpeaking = false;
            }
          }
        }
      }
      for (const client of connectedClients) {
        if (client.partyId === u.partyId) {
          sendWs(client.ws, {
            type: "user_moderation_updated",
            profile: enrichProfileForClient(db, u),
          });
        }
      }
    }

    for (const client of connectedClients) {
      if (client.partyId) {
        sendWs(client.ws, {
          type: "system_messages_sync",
          systemMessages: partyData.systemMessages || [],
        });
      }
    }

    // 3. Push fresh room snapshots so Country / Name / Level / DP / Title edits from Sheet appear live
    for (const live of liveRooms.values()) {
      if (live.isActive) {
        broadcastRoomSnapshot(live);
      }
    }
  }

  function listVisibleRoomsForUser(
    db: StoredPortalDatabase,
    viewerUser: PartyUserProfile | null
  ): PartyRoomSummary[] {
    const userByLower = buildUserMap(db);
    const out: PartyRoomSummary[] = [];
    for (const room of liveRooms.values()) {
      if (!room.isActive) continue;
      const host = userByLower.get(room.hostPartyId.toLowerCase());
      if (host && isTimeRestrictionActive(host.bannedUntilIso)) continue;
      if (viewerUser && host && isBlacklistedEitherWay(viewerUser, host)) continue;
      out.push(buildRoomSummary(room, db, userByLower));
    }
    return out.sort(
      (a, b) => b.viewerCount - a.viewerCount || b.createdAtIso.localeCompare(a.createdAtIso)
    );
  }

  /* ==================== PARTY ROOM REST API ==================== */

  app.post("/api/party/auth/google", async (req, res) => {
    try {
      const body = (req.body || {}) as { idToken?: string; privacyAccepted?: boolean };
      const idToken = String(body.idToken || "").trim();
      if (!idToken) {
        res.status(400).json({ success: false, message: "Google ID token is required." });
        return;
      }

      const verified = await verifyFirebaseGoogleIdToken(idToken);
      const verifiedUid = cleanPartyIdentityField(verified.uid);
      const verifiedEmail = normalizePartyEmail(verified.email);

      const authResult = await runWithGoogleAuthLock(verifiedUid, verifiedEmail, async () => {
        if (ensureInitialSheetHydrated) {
          await ensureInitialSheetHydrated();
        }
        const db = ensureDatabase();
        ensureOfficialPlatformAccount(db);
        const deduped = deduplicatePartyUsersByIdentity(db, (removedId) => {
          markPartyUserDeletedTombstone?.(db, removedId);
        });
        if (deduped) saveDatabase(db);
        const partyData = getPartySlice(db);

        let user: PartyUserProfile | undefined;

        // 1. Official Platform Admin Gmail ALWAYS maps exclusively to TP-501001 (prevents false duplicate accounts)
        if (verified.emailVerified && verifiedEmail === OFFICIAL_PLATFORM_ADMIN_EMAIL) {
          user = partyData.users.find((u) => isOfficialPlatformId(u.partyId));
        }

        // 2. Match existing Firebase googleUid
        if (!user) {
          const uidMatches = partyData.users.filter(
            (u) => cleanPartyIdentityField(u.googleUid) === verifiedUid
          );
          user = pickCanonicalMatchedUser(uidMatches);
        }

        // 3. Match verified canonical Gmail unconditionally so browser/remix/provider UID changes NEVER mint duplicates
        if (!user && verified.emailVerified && verifiedEmail) {
          const emailMatches = partyData.users.filter(
            (u) => normalizePartyEmail(u.email) === verifiedEmail
          );
          user = pickCanonicalMatchedUser(emailMatches);
        }

        let isNew = false;
        const nowIso = new Date().toISOString();
        const currentWeekKey = getWeeklyLiveRecordMeta().weekStartDateKey;

        if (!user) {
          isNew = true;
          const { seq: nextSeq, partyId } = allocateNextPartyId(db);
          const bodyPrivacyAccepted = Boolean(body.privacyAccepted);
          user = {
            partyId,
            googleUid: verifiedUid,
            email: verifiedEmail,
            name: verified.name || `Creator ${nextSeq}`,
            gender: "male",
            dob: "",
            country: "India",
            dp: sanitizePartyDp(verified.picture, "avatar:champagne-crown"),
            bio: "",
            xp: 0, // Wealth XP earned exclusively by sending & receiving gifts
            level: 1,
            watchMinutesTotal: 0,
            liveMinutesTotal: 0,
            weeklyLiveRecords: [],
            weeklyTopGifters: [],
            weeklyTopGiftersWeekKey: currentWeekKey,
            sharesCount: 0,
            dailyShareDateKey: getPartyDailyDateKey(),
            dailyShareCount: 0,
            privacyAccepted: bodyPrivacyAccepted,
            profileCompleted: false,
            bannedUntilIso: "",
            banReason: "",
            globalCommentMutedUntilIso: "",
            globalMuteReason: "",
            blacklist: [],
            followers: [],
            following: [],
            walletCoins: 0,
            withdrawalDiamonds: 0,
            walletTransactions: [],
            agentLevel: 0,
            agentCommissionPct: 0,
            agentEarningsDiamonds: 0,
            notifications: [
              {
                id: `NTF-WELCOME-${partyId}`,
                type: "system",
                fromPartyId: "TEAM-PARTY",
                fromName: "TEAM PARTY Official",
                fromDp: "avatar:champagne-crown",
                fromLevel: 75,
                message: `Welcome ${verified.name || "Creator"}! Your permanent ID ${partyId} is ready. Join live audio rooms or host your own, send & receive gifts to build your Wealth Level, and unlock Animated Frames & Entry Vehicles!`,
                read: false,
                createdAtIso: nowIso,
              },
            ],
            createdAtIso: nowIso,
            updatedAtIso: nowIso,
            sheetSynced: false,
          };
          partyData.users.unshift(user);
          saveDatabase(db);
          schedulePartySheetPush(false);
        } else {
          // Always sync UID for the verified Google identity (safe since emailVerified was checked above)
          if (verifiedUid && cleanPartyIdentityField(user.googleUid) !== verifiedUid) {
            user.googleUid = verifiedUid;
          }
          if (verifiedEmail && !normalizePartyEmail(user.email)) {
            user.email = verifiedEmail;
          }
          if (Boolean(body.privacyAccepted)) {
            user.privacyAccepted = true;
          }
          user.level = calculatePartyLevel(user.xp).level;
          user.lastOnlineAtIso = nowIso;
          user.updatedAtIso = nowIso;
          user.sheetSynced = false;
          saveDatabase(db);
          schedulePartySheetPush(false);
        }

        return { db, partyData, user, isNew };
      });

      const { db, partyData, user, isNew } = authResult;
      const { token } = signPartySessionToken(user.partyId);
      setPartyCookie(req, res, token);

      res.json({
        success: true,
        isNew,
        sessionToken: token,
        profile: enrichProfileForClient(db, user),
        rooms: listVisibleRoomsForUser(db, user),
        systemMessages: partyData.systemMessages || [],
        message: isNew
          ? `Welcome! Your unique Team Party ID is ${user.partyId}.`
          : `Welcome back, ${user.name}!`,
      });
    } catch (error) {
      res.status(401).json({
        success: false,
        message: error instanceof Error ? error.message : "Google Sign-In verification failed.",
      });
    }
  });

  app.get("/api/party/me", async (req, res) => {
    let db = ensureDatabase();
    let auth = resolvePartyAuth(req, db);
    if (!auth && ensureInitialSheetHydrated && !db.sheetSyncSnapshot?.initialized) {
      await ensureInitialSheetHydrated();
      db = ensureDatabase();
      auth = resolvePartyAuth(req, db);
    }
    ensureOfficialPlatformAccount(db);
    if (!auth) {
      res.json({
        success: true,
        profile: null,
        rooms: listVisibleRoomsForUser(db, null),
        blacklistedUsers: [],
      });
      return;
    }
    // Seamlessly upgrade legacy-secret tokens to the permanent deterministic secret so updates never log users out
    let sessionTokenOut = auth.token;
    if (auth.isLegacySecret) {
      const upgraded = signPartySessionToken(auth.user.partyId);
      sessionTokenOut = upgraded.token;
      setPartyCookie(req, res, sessionTokenOut);
    }
    const partyData = getPartySlice(db);
    auth.user.level = calculatePartyLevel(auth.user.xp).level;
    const blacklistedUsers: PartyPublicUserCard[] = (auth.user.blacklist || [])
      .map((pid) => partyData.users.find((u) => u.partyId === pid))
      .filter((u): u is PartyUserProfile => Boolean(u))
      .map((u) => buildPublicUserCard(u, auth.user));

    res.json({
      success: true,
      sessionToken: sessionTokenOut,
      profile: enrichProfileForClient(db, auth.user),
      rooms: listVisibleRoomsForUser(db, auth.user),
      blacklistedUsers,
      systemMessages: partyData.systemMessages || [],
    });
  });

  app.post("/api/party/logout", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (auth?.sid) {
      revokedPartySessionIds.add(auth.sid);
    }
    if (auth?.user) {
      markPartyUserOffline(db, auth.user.partyId);
    }
    clearPartyCookie(req, res);
    res.json({ success: true, message: "Signed out of Live Party Room." });
  });

  app.post("/api/party/profile", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Please sign in with Google first." });
      return;
    }
    const user = auth.user;
    if (isTimeRestrictionActive(user.bannedUntilIso)) {
      res.status(403).json({
        success: false,
        message: `Your account is suspended (${formatRemainingRestriction(user.bannedUntilIso)}).`,
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const name = String(body.name || "").trim().replace(/\s+/g, " ").slice(0, 42);
    const genderRaw = String(body.gender || user.gender || "male").toLowerCase();
    const gender: PartyGender =
      genderRaw === "female" || genderRaw === "other" ? genderRaw : "male";
    const dob = String(body.dob || "").trim();
    const bio = String(body.bio || "").trim().slice(0, 140);
    const dp = sanitizePartyDp(body.dp, user.dp || "avatar:champagne-crown");

    if (name.length < 2) {
      res.status(400).json({ success: false, message: "Display name must be at least 2 characters." });
      return;
    }
    if (dob) {
      const age = calculateAgeFromDob(dob);
      if (age === null) {
        res.status(400).json({
          success: false,
          message: "Please enter a valid Date of Birth (minimum age 13 years).",
        });
        return;
      }
      user.dob = dob;
    } else if (!user.profileCompleted) {
      res.status(400).json({ success: false, message: "Please select your Date of Birth." });
      return;
    }

    user.name = name;
    user.gender = gender;
    user.bio = bio;
    user.dp = dp;

    // Country can ONLY be chosen once during initial onboarding; afterwards ONLY Admin can change it!
    if (!user.profileCompleted && typeof body.country === "string" && body.country.trim()) {
      user.country = body.country.trim().slice(0, 40);
    }

    user.profileCompleted = true;
    user.level = calculatePartyLevel(user.xp).level;
    user.updatedAtIso = new Date().toISOString();
    user.sheetSynced = false;
    saveDatabase(db);
    schedulePartySheetPush(true);

    // Refresh EVERY live room this user hosts, occupies, or views + lobby cards + all user sockets immediately
    for (const liveRoom of findAllLiveRoomsOfUser(user.partyId)) {
      broadcastRoomSnapshot(liveRoom);
    }
    broadcastRoomsUpdated(db);
    const enriched = enrichProfileForClient(db, user);
    sendToPartyUser(user.partyId, {
      type: "profile_updated",
      profile: enriched,
    });

    res.json({
      success: true,
      profile: enriched,
      message: "Profile saved successfully!",
    });
  });

  app.post("/api/party/baggage/equip", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Please sign in first." });
      return;
    }
    const user = auth.user;
    if (isTimeRestrictionActive(user.bannedUntilIso)) {
      res.status(403).json({
        success: false,
        message: `Your account is suspended (${formatRemainingRestriction(user.bannedUntilIso)}).`,
      });
      return;
    }
    const body = (req.body || {}) as {
      frameId?: string;
      entryBadgeId?: string;
      chatBubbleId?: string;
      bgId?: string;
    };
    const myLevel = calculatePartyLevel(user.xp).level;
    const isAdminUser =
      isOfficialPlatformId(user.partyId) || isPartyPlatformAdmin(db, user.partyId);
    let label = "Baggage updated!";

    if (typeof body.frameId === "string") {
      const requestedFrame = body.frameId.trim();
      if (!requestedFrame) {
        delete user.equippedFrameId;
        label = "Profile frame set to auto tier.";
      } else {
        const frameSpec = PARTY_PROFILE_FRAMES.find((f) => f.id === requestedFrame);
        if (!frameSpec) {
          res.status(400).json({ success: false, message: "Invalid profile frame selected." });
          return;
        }
        if (!isAdminUser && myLevel < frameSpec.minLevel) {
          res.status(403).json({
            success: false,
            message: `Reach Lv.${frameSpec.minLevel} to unlock ${frameSpec.name}.`,
          });
          return;
        }
        user.equippedFrameId = frameSpec.id as PartyProfileFrameId;
        label = `Equipped frame: ${frameSpec.name}`;
      }
    }

    if (typeof body.entryBadgeId === "string") {
      const requestedBadge = body.entryBadgeId.trim();
      if (!requestedBadge) {
        delete user.equippedEntryBadgeId;
        label = "Entry vehicle set to auto tier.";
      } else {
        const badgeSpec = PARTY_ENTRY_BADGES.find((b) => b.id === requestedBadge);
        if (!badgeSpec) {
          res.status(400).json({ success: false, message: "Invalid entry vehicle selected." });
          return;
        }
        if (!isAdminUser && myLevel < badgeSpec.minLevel) {
          res.status(403).json({
            success: false,
            message: `Reach Lv.${badgeSpec.minLevel} to unlock ${badgeSpec.title}.`,
          });
          return;
        }
        user.equippedEntryBadgeId = badgeSpec.id;
        label = `Equipped entry vehicle: ${badgeSpec.vehicleName}`;
      }
    }

    if (typeof body.chatBubbleId === "string") {
      const requestedBubble = body.chatBubbleId.trim();
      if (!requestedBubble) {
        delete user.equippedChatBubbleId;
        label = "Chat bubble set to auto tier.";
      } else {
        const bubbleSpec = PARTY_CHAT_BUBBLES.find((b) => b.id === requestedBubble);
        if (!bubbleSpec) {
          res.status(400).json({ success: false, message: "Invalid chat bubble selected." });
          return;
        }
        if (!isAdminUser && myLevel < bubbleSpec.minLevel) {
          res.status(403).json({
            success: false,
            message: `Reach Lv.${bubbleSpec.minLevel} to unlock ${bubbleSpec.name}.`,
          });
          return;
        }
        user.equippedChatBubbleId = bubbleSpec.id;
        label = `Equipped chat bubble: ${bubbleSpec.name}`;
      }
    }

    if (typeof body.bgId === "string") {
      const requestedBg = body.bgId.trim();
      if (!requestedBg) {
        delete user.equippedBgId;
        label = "Room background set to default Royal Velvet Gold.";
      } else {
        const bgSpec = PARTY_ROOM_THEMES.find((t) => t.id === requestedBg);
        if (!bgSpec) {
          res.status(400).json({ success: false, message: "Invalid background selected." });
          return;
        }
        if (!isAdminUser && myLevel < bgSpec.minLevel) {
          res.status(403).json({
            success: false,
            message: `Reach Lv.${bgSpec.minLevel} to unlock ${bgSpec.name} background.`,
          });
          return;
        }
        user.equippedBgId = bgSpec.id;
        label = `Equipped background: ${bgSpec.name}`;
        // Immediately apply to host's own active room if currently live
        const hostRoom = liveRooms.get(user.partyId);
        if (hostRoom && hostRoom.isActive) {
          hostRoom.theme = bgSpec.id;
          broadcastRoomSnapshot(hostRoom);
        }
      }
    }

    user.level = myLevel;
    user.updatedAtIso = new Date().toISOString();
    user.sheetSynced = false;
    saveDatabase(db);
    schedulePartySheetPush(false);

    for (const liveRoom of findAllLiveRoomsOfUser(user.partyId)) {
      broadcastRoomSnapshot(liveRoom);
    }
    broadcastRoomsUpdated(db);
    const enrichedBaggageProfile = enrichProfileForClient(db, user);
    sendToPartyUser(user.partyId, {
      type: "profile_updated",
      profile: enrichedBaggageProfile,
    });

    res.json({
      success: true,
      profile: enrichedBaggageProfile,
      message: label,
    });
  });

  app.get("/api/party/search", async (req, res) => {
    let db = ensureDatabase();
    if (ensureInitialSheetHydrated && !db.sheetSyncSnapshot?.initialized) {
      await ensureInitialSheetHydrated();
      db = ensureDatabase();
    }
    ensureOfficialPlatformAccount(db);
    const auth = resolvePartyAuth(req, db);
    const viewer = auth?.user || null;
    const rawQ = String(req.query.q || "").trim();
    const q = rawQ.toLowerCase();
    const qAlnum = q.replace(/[^a-z0-9]/g, "");
    if (!q) {
      res.json({ success: true, users: [] });
      return;
    }
    const partyData = getPartySlice(db);
    const scored = partyData.users
      .filter((u) => {
        // Suspended accounts must NEVER appear in platform search anywhere
        if (isTimeRestrictionActive(u.bannedUntilIso)) {
          return false;
        }
        if (viewer && (u.blacklist || []).includes(viewer.partyId)) {
          // If target blacklisted requester, do not surface their room or presence
          return false;
        }
        const idLower = u.partyId.toLowerCase();
        const idDigits = u.partyId.replace(/^tp-/i, "").toLowerCase();
        const idAlnum = idLower.replace(/[^a-z0-9]/g, "");
        const nameLower = u.name.toLowerCase();
        return (
          idLower.includes(q) ||
          idDigits.includes(q) ||
          (qAlnum.length >= 2 && (idAlnum.includes(qAlnum) || idDigits.includes(qAlnum))) ||
          nameLower.includes(q)
        );
      })
      .sort((a, b) => {
        const aId = a.partyId.toLowerCase();
        const bId = b.partyId.toLowerCase();
        const aDigits = aId.replace(/^tp-/, "");
        const bDigits = bId.replace(/^tp-/, "");
        const aExact = aId === q || aDigits === q || aId.replace(/[^a-z0-9]/g, "") === qAlnum;
        const bExact = bId === q || bDigits === q || bId.replace(/[^a-z0-9]/g, "") === qAlnum;
        if (aExact && !bExact) return -1;
        if (!aExact && bExact) return 1;
        return (b.xp || 0) - (a.xp || 0);
      })
      .slice(0, 25)
      .map((u) => buildPublicUserCard(u, viewer, db));

    res.json({ success: true, users: scored });
  });

  app.get("/api/party/user/:partyId", async (req, res) => {
    let db = ensureDatabase();
    if (ensureInitialSheetHydrated && !db.sheetSyncSnapshot?.initialized) {
      await ensureInitialSheetHydrated();
      db = ensureDatabase();
    }
    ensureOfficialPlatformAccount(db);
    const auth = resolvePartyAuth(req, db);
    const viewer = auth?.user || null;
    const rawPid = String(req.params.partyId || "").trim().toLowerCase();
    const pidAlnum = rawPid.replace(/[^a-z0-9]/g, "");
    const partyData = getPartySlice(db);
    const target = partyData.users.find((u) => {
      const idLower = u.partyId.toLowerCase();
      return (
        idLower === rawPid ||
        idLower.replace(/^tp-/, "") === rawPid ||
        (pidAlnum && idLower.replace(/[^a-z0-9]/g, "") === pidAlnum)
      );
    });
    if (!target) {
      res.status(404).json({ success: false, message: "Team Party ID not found." });
      return;
    }
    const isSelf = Boolean(viewer && viewer.partyId.toLowerCase() === target.partyId.toLowerCase());
    if (isTimeRestrictionActive(target.bannedUntilIso) && !isSelf) {
      res.status(403).json({
        success: false,
        isSuspended: true,
        partyId: target.partyId,
        message: "This account has been suspended. Profile is unavailable.",
      });
      return;
    }
    res.json({
      success: true,
      user: buildPublicUserCard(target, viewer),
    });
  });

  app.get("/api/party/user/:partyId/connections", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Please sign in first." });
      return;
    }
    const viewer = auth.user;
    const pid = String(req.params.partyId || "").trim().toLowerCase();
    const partyData = getPartySlice(db);
    const target = partyData.users.find((u) => u.partyId.toLowerCase() === pid);
    if (!target) {
      res.status(404).json({ success: false, message: "Team Party ID not found." });
      return;
    }
    // STRICT PRIVACY: Only the account owner can view their own Followers, Following & Friends lists!
    if (viewer.partyId.toLowerCase() !== target.partyId.toLowerCase()) {
      res.status(403).json({
        success: false,
        message: "Followers, Following & Friends lists are private and only visible to your own profile.",
      });
      return;
    }

    const userById = buildUserMap(db);
    const cleanFollows = sanitizeFollowArraysForUser(db, target, userById);
    if (cleanFollows.changed) {
      target.followers = cleanFollows.followers;
      target.following = cleanFollows.following;
      target.sheetSynced = false;
      saveDatabase(db);
    }
    const sortCards = (cards: PartyPublicUserCard[]) =>
      cards.sort((a, b) => {
        const aLive = a.liveRoomId ? 1 : 0;
        const bLive = b.liveRoomId ? 1 : 0;
        if (bLive !== aLive) return bLive - aLive;
        return b.level - a.level;
      });

    const followingLowerSet = new Set(cleanFollows.following.map((id) => id.toLowerCase()));

    const followers = sortCards(
      cleanFollows.followers
        .map((id) => userById.get(id.toLowerCase()))
        .filter((u): u is PartyUserProfile => Boolean(u))
        .map((u) => buildPublicUserCard(u, viewer, db, userById))
    );
    const following = sortCards(
      cleanFollows.following
        .map((id) => userById.get(id.toLowerCase()))
        .filter((u): u is PartyUserProfile => Boolean(u))
        .map((u) => buildPublicUserCard(u, viewer, db, userById))
    );
    const friends = sortCards(
      cleanFollows.followers
        .filter((id) => followingLowerSet.has(id.toLowerCase()))
        .map((id) => userById.get(id.toLowerCase()))
        .filter((u): u is PartyUserProfile => Boolean(u))
        .map((u) => buildPublicUserCard(u, viewer, db, userById))
    );

    res.json({
      success: true,
      targetPartyId: target.partyId,
      targetName: target.name,
      friends,
      followers,
      following,
    });
  });

  app.post("/api/party/blacklist", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Please sign in first." });
      return;
    }
    const body = (req.body || {}) as { targetPartyId?: string; action?: "add" | "remove" };
    const targetId = String(body.targetPartyId || "").trim();
    const action = body.action === "remove" ? "remove" : "add";
    if (!targetId || targetId.toLowerCase() === auth.user.partyId.toLowerCase()) {
      res.status(400).json({ success: false, message: "Invalid target Team Party ID." });
      return;
    }

    const partyData = getPartySlice(db);
    const target = partyData.users.find((u) => u.partyId.toLowerCase() === targetId.toLowerCase());
    if (!target) {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }

    const set = new Set((auth.user.blacklist || []).filter(Boolean));
    const targetLower = target.partyId.toLowerCase();
    const actorLower = auth.user.partyId.toLowerCase();
    if (action === "add") {
      set.add(target.partyId);
      // Immediately sever both directions of follow relationships when blocking
      auth.user.following = (auth.user.following || []).filter(
        (id) => id.toLowerCase() !== targetLower
      );
      auth.user.followers = (auth.user.followers || []).filter(
        (id) => id.toLowerCase() !== targetLower
      );
      target.following = (target.following || []).filter(
        (id) => id.toLowerCase() !== actorLower
      );
      target.followers = (target.followers || []).filter(
        (id) => id.toLowerCase() !== actorLower
      );
      target.updatedAtIso = new Date().toISOString();
      target.sheetSynced = false;
    } else {
      for (const existing of Array.from(set)) {
        if (existing.toLowerCase() === targetLower) set.delete(existing);
      }
    }
    auth.user.blacklist = Array.from(set);
    auth.user.updatedAtIso = new Date().toISOString();
    auth.user.sheetSynced = false;
    saveDatabase(db);
    schedulePartySheetPush(false);

    // If user blacklisted target, immediately remove target from any room hosted by user
    if (action === "add") {
      kickUserFromAllRooms(
        target.partyId,
        "You can no longer access this host's room.",
        auth.user.partyId
      );
    }

    const userByLower = buildUserMap(db);
    const blacklistedUsers = auth.user.blacklist
      .map((pid) => userByLower.get(pid.toLowerCase()))
      .filter((u): u is PartyUserProfile => Boolean(u))
      .map((u) => buildPublicUserCard(u, auth.user, db, userByLower));

    res.json({
      success: true,
      profile: enrichProfileForClient(db, auth.user),
      blacklistedUsers,
      rooms: listVisibleRoomsForUser(db, auth.user),
      message:
        action === "add"
          ? `${target.name} (${target.partyId}) added to your Blacklist.`
          : `${target.name} removed from your Blacklist.`,
    });
  });

  app.post("/api/party/follow", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Please sign in first." });
      return;
    }
    const actor = auth.user;
    if (isTimeRestrictionActive(actor.bannedUntilIso)) {
      res.status(403).json({ success: false, message: "Your account is suspended." });
      return;
    }
    const body = (req.body || {}) as { targetPartyId?: string; action?: "follow" | "unfollow" };
    const targetId = String(body.targetPartyId || "").trim();
    const action = body.action === "unfollow" ? "unfollow" : "follow";
    if (!targetId || targetId.toLowerCase() === actor.partyId.toLowerCase()) {
      res.status(400).json({ success: false, message: "Invalid user ID." });
      return;
    }
    const partyData = getPartySlice(db);
    const target = partyData.users.find((u) => u.partyId.toLowerCase() === targetId.toLowerCase());
    if (!target) {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }
    if (action === "follow" && isTimeRestrictionActive(target.bannedUntilIso)) {
      res.status(403).json({
        success: false,
        isSuspended: true,
        message: "Cannot follow a suspended account.",
      });
      return;
    }
    if (action === "follow" && isBlacklistedEitherWay(actor, target)) {
      res.status(403).json({ success: false, message: "Cannot follow due to blacklist settings." });
      return;
    }

    const followingArr = Array.isArray(actor.following) ? [...actor.following] : [];
    const followersArr = Array.isArray(target.followers) ? [...target.followers] : [];
    const targetLower = target.partyId.toLowerCase();
    const actorLower = actor.partyId.toLowerCase();
    const wasFollowing = followingArr.some((id) => id.toLowerCase() === targetLower);

    if (action === "follow") {
      actor.following = Array.from(
        new Set([...followingArr.filter((id) => id.toLowerCase() !== targetLower), target.partyId])
      );
      target.followers = Array.from(
        new Set([...followersArr.filter((id) => id.toLowerCase() !== actorLower), actor.partyId])
      );
    } else {
      actor.following = followingArr.filter((id) => id.toLowerCase() !== targetLower);
      target.followers = followersArr.filter((id) => id.toLowerCase() !== actorLower);
    }
    const nowIso = new Date().toISOString();
    actor.updatedAtIso = nowIso;
    target.updatedAtIso = nowIso;
    actor.sheetSynced = false;
    target.sheetSynced = false;
    saveDatabase(db);
    schedulePartySheetPush(false);

    const targetFollowsActor =
      Array.isArray(target.following) &&
      target.following.some((id) => id.toLowerCase() === actorLower);
    const becameFriend = action === "follow" && targetFollowsActor;

    if (action === "follow" && !wasFollowing) {
      const actorLevel = calculatePartyLevel(actor.xp).level;
      pushNotificationToUser(db, target, {
        type: "follow",
        fromPartyId: actor.partyId,
        fromName: actor.name,
        fromDp: actor.dp,
        fromLevel: actorLevel,
        message: becameFriend
          ? `🤝 You and ${actor.name} (${actor.partyId}) are now Friends! (Mutual Follow)`
          : `${actor.name} (${actor.partyId}) started following you!`,
      });
    }

    const enrichedActor = enrichProfileForClient(db, actor);
    res.json({
      success: true,
      profile: enrichedActor,
      targetUser: buildPublicUserCard(target, actor, db),
      message:
        action === "follow"
          ? becameFriend
            ? `🤝 You and ${target.name} are now Friends! (Mutual Follow)`
            : `Following ${target.name}! Notification sent.`
          : `Unfollowed ${target.name}.`,
    });
  });

  app.post("/api/party/follows/sync", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Please sign in first." });
      return;
    }
    const actor = auth.user;
    const body = (req.body || {}) as {
      followingIds?: unknown;
      followerIds?: unknown;
    };
    const userByLower = buildUserMap(db);

    const incomingFollowing = Array.isArray(body.followingIds)
      ? body.followingIds.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 500)
      : [];
    const incomingFollowers = Array.isArray(body.followerIds)
      ? body.followerIds.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 500)
      : [];

    let changed = false;
    const actorFollowingLower = new Set((actor.following || []).map((id) => id.toLowerCase()));
    const actorFollowersLower = new Set((actor.followers || []).map((id) => id.toLowerCase()));

    for (const rawId of incomingFollowing) {
      const key = rawId.toLowerCase();
      if (key === actor.partyId.toLowerCase()) continue;
      const target = userByLower.get(key);
      if (!target || isBlacklistedEitherWay(actor, target)) continue;
      const canonical = target.partyId;
      if (!actorFollowingLower.has(key)) {
        actor.following = [...(actor.following || []), canonical];
        actorFollowingLower.add(key);
        changed = true;
      }
      const targetFollowersLower = new Set((target.followers || []).map((id) => id.toLowerCase()));
      if (!targetFollowersLower.has(actor.partyId.toLowerCase())) {
        target.followers = [...(target.followers || []), actor.partyId];
        target.sheetSynced = false;
        changed = true;
      }
    }

    for (const rawId of incomingFollowers) {
      const key = rawId.toLowerCase();
      if (key === actor.partyId.toLowerCase()) continue;
      const follower = userByLower.get(key);
      if (!follower || isBlacklistedEitherWay(actor, follower)) continue;
      const canonical = follower.partyId;
      if (!actorFollowersLower.has(key)) {
        actor.followers = [...(actor.followers || []), canonical];
        actorFollowersLower.add(key);
        changed = true;
      }
      const fFollowingLower = new Set((follower.following || []).map((id) => id.toLowerCase()));
      if (!fFollowingLower.has(actor.partyId.toLowerCase())) {
        follower.following = [...(follower.following || []), actor.partyId];
        follower.sheetSynced = false;
        changed = true;
      }
    }

    const sanitized = sanitizeFollowArraysForUser(db, actor, userByLower);
    if (sanitized.changed) {
      actor.followers = sanitized.followers;
      actor.following = sanitized.following;
      changed = true;
    }

    if (changed) {
      actor.updatedAtIso = new Date().toISOString();
      actor.sheetSynced = false;
      saveDatabase(db);
      schedulePartySheetPush(false);
    }

    res.json({
      success: true,
      changed,
      profile: enrichProfileForClient(db, actor),
    });
  });

  app.get("/api/party/notifications", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const rawLen = Array.isArray(auth.user.notifications) ? auth.user.notifications.length : 0;
    const list = filterActiveNotifications(auth.user);
    if (list.length !== rawLen) {
      auth.user.notifications = list;
      auth.user.sheetSynced = false;
      saveDatabase(db);
    }
    res.json({
      success: true,
      notifications: list.slice(0, 40),
      unreadCount: list.filter((n) => !n.read).length,
    });
  });

  app.post("/api/party/notifications/read", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const body = (req.body || {}) as { notificationId?: string };
    const singleId = String(body.notificationId || "").trim();
    const list = filterActiveNotifications(auth.user);
    for (const item of list) {
      if (!singleId || item.id === singleId) {
        item.read = true;
      }
    }
    auth.user.notifications = list;
    auth.user.sheetSynced = false;
    saveDatabase(db);
    schedulePartySheetPush(false);
    res.json({
      success: true,
      notifications: list.slice(0, 40),
      unreadCount: list.filter((n) => !n.read).length,
    });
  });

  app.post("/api/party/notifications/clear", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const body = (req.body || {}) as { notificationId?: string };
    const singleId = String(body.notificationId || "").trim();
    const list = Array.isArray(auth.user.notifications) ? auth.user.notifications : [];
    const nextList = singleId ? list.filter((item) => item.id !== singleId) : [];
    auth.user.notifications = nextList;
    if (singleId) {
      const prevDismissed = Array.isArray(auth.user.dismissedNotificationIds)
        ? auth.user.dismissedNotificationIds
        : [];
      auth.user.dismissedNotificationIds = Array.from(
        new Set([singleId, ...prevDismissed])
      ).slice(0, 80);
    } else {
      let maxTs = Date.now();
      for (const item of list) {
        const t = Date.parse(String(item?.createdAtIso || ""));
        if (!Number.isNaN(t) && t > maxTs) maxTs = t;
      }
      auth.user.notificationsClearedAtIso = new Date(maxTs + 1).toISOString();
      auth.user.dismissedNotificationIds = [];
    }
    auth.user.updatedAtIso = new Date().toISOString();
    auth.user.sheetSynced = false;
    saveDatabase(db);
    schedulePartySheetPush(true);
    res.json({
      success: true,
      notifications: singleId ? filterActiveNotifications(auth.user).slice(0, 40) : [],
      unreadCount: singleId ? filterActiveNotifications(auth.user).filter((n) => !n.read).length : 0,
      clearedAtIso: auth.user.notificationsClearedAtIso || "",
      message: singleId ? "Notification removed." : "All notifications cleared.",
    });
  });

  /* ==================== PRIVATE MESSAGING (PM / DIRECT CHAT) ==================== */

  function buildDmConversationId(aPartyId: string, bPartyId: string): string {
    const pair = [aPartyId.trim().toUpperCase(), bPartyId.trim().toUpperCase()].sort();
    return `${pair[0]}::${pair[1]}`;
  }

  const DM_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
  const ALLOWED_DM_REACTIONS = new Set(["❤️", "😂", "😮", "👍", "🔥", "😢", "😍", "🙏"]);

  function pruneExpiredDirectMessages(db: StoredPortalDatabase, nowMs = Date.now()): boolean {
    const partyData = getPartySlice(db);
    const list = partyData.directMessages || [];
    if (list.length === 0) return false;
    const cutoffMs = nowMs - DM_RETENTION_MS;
    const expiredIds: string[] = [];
    const kept = list.filter((m) => {
      const ts = Date.parse(m.createdAtIso || "");
      if (!Number.isFinite(ts) || ts < cutoffMs) {
        if (m.id) expiredIds.push(m.id);
        return false;
      }
      return true;
    });
    if (kept.length === list.length) return false;
    partyData.directMessages = kept;
    if (markPartyMessageDeletedTombstone) {
      for (const id of expiredIds) {
        markPartyMessageDeletedTombstone(db, id);
      }
    }
    return true;
  }

  function pruneExpiredLiveRoomMessages(nowMs = Date.now()): void {
    const cutoffMs = nowMs - DM_RETENTION_MS;
    for (const room of liveRooms.values()) {
      if (!Array.isArray(room.messages) || room.messages.length === 0) continue;
      room.messages = room.messages.filter((m) => {
        const ts = Date.parse(m.createdAtIso || "");
        return Number.isFinite(ts) && ts >= cutoffMs;
      });
    }
  }

  function countUnreadDmsForUser(partyData: PartyDatabaseSlice, partyId: string): number {
    const meLower = partyId.toLowerCase();
    return (partyData.directMessages || []).filter(
      (m) => m.toPartyId.toLowerCase() === meLower && !m.read
    ).length;
  }

  app.get("/api/party/dm/threads", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const me = auth.user;
    const meLower = me.partyId.toLowerCase();
    const partyData = getPartySlice(db);
    if (pruneExpiredDirectMessages(db)) {
      saveDatabase(db);
      schedulePartySheetPush(false);
    }
    const allMsgs = partyData.directMessages || [];

    const userMap = new Map<string, PartyUserProfile>();
    for (const u of partyData.users) {
      userMap.set(u.partyId.toLowerCase(), u);
    }

    const threadMap = new Map<
      string,
      { partnerId: string; lastMessage: PartyDirectMessage; unreadCount: number }
    >();

    for (const m of allMsgs) {
      const fromMe = m.fromPartyId.toLowerCase() === meLower;
      const toMe = m.toPartyId.toLowerCase() === meLower;
      if (!fromMe && !toMe) continue;
      const partnerId = fromMe ? m.toPartyId : m.fromPartyId;
      const key = partnerId.toLowerCase();
      const existing = threadMap.get(key);
      const isUnread = toMe && !m.read;
      if (!existing) {
        threadMap.set(key, {
          partnerId,
          lastMessage: m,
          unreadCount: isUnread ? 1 : 0,
        });
      } else {
        if (m.createdAtIso >= existing.lastMessage.createdAtIso) {
          existing.lastMessage = m;
        }
        if (isUnread) existing.unreadCount += 1;
      }
    }

    const threads: PartyDmThreadSummary[] = [];
    for (const entry of threadMap.values()) {
      const partnerUser = userMap.get(entry.partnerId.toLowerCase());
      if (!partnerUser) continue;
      if (isTimeRestrictionActive(partnerUser.bannedUntilIso)) continue;
      if (isBlacklistedEitherWay(me, partnerUser)) continue;
      threads.push({
        conversationId: buildDmConversationId(me.partyId, partnerUser.partyId),
        partner: buildPublicUserCard(partnerUser, me),
        lastMessage: entry.lastMessage,
        unreadCount: entry.unreadCount,
      });
    }

    threads.sort((a, b) => b.lastMessage.createdAtIso.localeCompare(a.lastMessage.createdAtIso));

    res.json({
      success: true,
      threads,
      totalUnread: threads.reduce((acc, t) => acc + t.unreadCount, 0),
    });
  });

  app.get("/api/party/dm/messages/:partnerPartyId", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const me = auth.user;
    const partnerPid = String(req.params.partnerPartyId || "").trim().toLowerCase();
    const partyData = getPartySlice(db);
    const partner = partyData.users.find((u) => u.partyId.toLowerCase() === partnerPid);
    if (!partner) {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }
    if (partner.partyId.toLowerCase() === me.partyId.toLowerCase()) {
      res.status(400).json({ success: false, message: "Cannot start a private chat with yourself." });
      return;
    }
    if (isBlacklistedEitherWay(me, partner)) {
      res.status(403).json({ success: false, message: "Messaging blocked due to blacklist settings." });
      return;
    }

    const convId = buildDmConversationId(me.partyId, partner.partyId);
    const meLower = me.partyId.toLowerCase();
    let changed = pruneExpiredDirectMessages(db);
    const readMessageIds: string[] = [];
    const messages = (partyData.directMessages || [])
      .filter((m) => m.conversationId === convId)
      .map((m) => {
        if (m.toPartyId.toLowerCase() === meLower && !m.read) {
          m.read = true;
          changed = true;
          readMessageIds.push(m.id);
        }
        return m;
      })
      .slice(-120);

    if (changed) {
      saveDatabase(db);
      schedulePartySheetPush(false);
      sendToPartyUser(partner.partyId, {
        type: "dm_messages_read",
        conversationId: convId,
        readerPartyId: me.partyId,
        partnerPartyId: partner.partyId,
        messageIds: readMessageIds,
      });
      sendToPartyUser(me.partyId, {
        type: "dm_messages_read",
        conversationId: convId,
        readerPartyId: me.partyId,
        partnerPartyId: partner.partyId,
        messageIds: readMessageIds,
      });
    }

    res.json({
      success: true,
      conversationId: convId,
      partner: buildPublicUserCard(partner, me),
      messages,
      readMessageIds,
      totalUnread: countUnreadDmsForUser(partyData, me.partyId),
    });
  });

  app.post("/api/party/dm/read/:partnerPartyId", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const me = auth.user;
    const partnerPid = String(req.params.partnerPartyId || "").trim().toLowerCase();
    const partyData = getPartySlice(db);
    const partner = partyData.users.find((u) => u.partyId.toLowerCase() === partnerPid);
    if (!partner) {
      res.status(404).json({ success: false, message: "User not found." });
      return;
    }
    const convId = buildDmConversationId(me.partyId, partner.partyId);
    const meLower = me.partyId.toLowerCase();
    const readMessageIds: string[] = [];
    for (const m of partyData.directMessages || []) {
      if (m.conversationId === convId && m.toPartyId.toLowerCase() === meLower && !m.read) {
        m.read = true;
        readMessageIds.push(m.id);
      }
    }
    if (readMessageIds.length > 0) {
      saveDatabase(db);
      schedulePartySheetPush(false);
      sendToPartyUser(partner.partyId, {
        type: "dm_messages_read",
        conversationId: convId,
        readerPartyId: me.partyId,
        partnerPartyId: partner.partyId,
        messageIds: readMessageIds,
      });
    }
    res.json({
      success: true,
      readMessageIds,
      totalUnread: countUnreadDmsForUser(partyData, me.partyId),
    });
  });

  app.post("/api/party/dm/sync", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const me = auth.user;
    const meLower = me.partyId.toLowerCase();
    const partyData = getPartySlice(db);
    partyData.directMessages = partyData.directMessages || [];
    const existingById = new Map<string, PartyDirectMessage>();
    for (const m of partyData.directMessages) {
      existingById.set(m.id, m);
    }

    const incoming = Array.isArray((req.body as { messages?: unknown[] })?.messages)
      ? ((req.body as { messages: Array<Record<string, unknown>> }).messages)
      : [];
    const cutoffMs = Date.now() - DM_RETENTION_MS;
    let changed = pruneExpiredDirectMessages(db);
    for (const raw of incoming.slice(-200)) {
      const id = String(raw.id || "").trim().slice(0, 64);
      const fromPartyId = String(raw.fromPartyId || "").trim().slice(0, 24);
      const toPartyId = String(raw.toPartyId || "").trim().slice(0, 24);
      const text = String(raw.text || "").trim().slice(0, 500);
      const createdAtIso = String(raw.createdAtIso || "").trim() || new Date().toISOString();
      const createdMs = Date.parse(createdAtIso);
      const read = Boolean(raw.read);
      if (!id || !fromPartyId || !toPartyId || !text) continue;
      if (!Number.isFinite(createdMs) || createdMs < cutoffMs) continue;
      if (fromPartyId.toLowerCase() !== meLower && toPartyId.toLowerCase() !== meLower) continue;
      if (isPartyMessageTombstoned?.(db, id)) continue;

      const convId = buildDmConversationId(fromPartyId, toPartyId);
      const existing = existingById.get(id);
      if (!existing) {
        const added: PartyDirectMessage = {
          id,
          conversationId: convId,
          fromPartyId,
          toPartyId,
          text,
          createdAtIso,
          read,
        };
        partyData.directMessages.push(added);
        existingById.set(id, added);
        changed = true;
      } else if (read && !existing.read) {
        existing.read = true;
        changed = true;
      }
    }

    if (changed) {
      partyData.directMessages.sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));
      if (partyData.directMessages.length > 2500) {
        partyData.directMessages = partyData.directMessages.slice(-2500);
      }
      saveDatabase(db);
      schedulePartySheetPush(false);
    }

    res.json({
      success: true,
      changed,
      totalUnread: countUnreadDmsForUser(partyData, me.partyId),
    });
  });

  app.post("/api/party/dm/send", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const actor = auth.user;
    if (isTimeRestrictionActive(actor.bannedUntilIso)) {
      res.status(403).json({ success: false, message: "Your account is suspended." });
      return;
    }
    if (isTimeRestrictionActive(actor.globalCommentMutedUntilIso)) {
      res.status(403).json({
        success: false,
        message: `You are muted from messaging (${formatRemainingRestriction(actor.globalCommentMutedUntilIso)}).`,
      });
      return;
    }

    const body = (req.body || {}) as { toPartyId?: string; text?: string };
    const toPartyId = String(body.toPartyId || "").trim();
    const text = String(body.text || "").trim().slice(0, 500);
    if (!toPartyId || !text) {
      res.status(400).json({ success: false, message: "Recipient and message text are required." });
      return;
    }
    if (toPartyId.toLowerCase() === actor.partyId.toLowerCase()) {
      res.status(400).json({ success: false, message: "Cannot send a private message to yourself." });
      return;
    }

    const partyData = getPartySlice(db);
    const target = partyData.users.find((u) => u.partyId.toLowerCase() === toPartyId.toLowerCase());
    if (!target) {
      res.status(404).json({ success: false, message: "Recipient not found." });
      return;
    }
    if (isTimeRestrictionActive(target.bannedUntilIso)) {
      res.status(403).json({
        success: false,
        isSuspended: true,
        message: "This account is suspended and cannot receive messages.",
      });
      return;
    }
    if (isBlacklistedEitherWay(actor, target)) {
      res.status(403).json({
        success: false,
        message: "Cannot send private message due to blacklist settings.",
      });
      return;
    }

    const convId = buildDmConversationId(actor.partyId, target.partyId);
    const dmRecord: PartyDirectMessage = {
      id: `DM-${crypto.randomBytes(6).toString("hex")}`,
      conversationId: convId,
      fromPartyId: actor.partyId,
      toPartyId: target.partyId,
      text,
      createdAtIso: new Date().toISOString(),
      read: false,
    };

    pruneExpiredDirectMessages(db);
    partyData.directMessages = partyData.directMessages || [];
    partyData.directMessages.push(dmRecord);
    if (partyData.directMessages.length > 2500) {
      partyData.directMessages = partyData.directMessages.slice(-2500);
    }
    saveDatabase(db);
    schedulePartySheetPush(false);

    const senderCard = buildPublicUserCard(actor, target);
    const targetCard = buildPublicUserCard(target, actor);

    // Real-time WebSocket delivery to recipient & sender's open tabs
    sendToPartyUser(target.partyId, {
      type: "dm_received",
      message: dmRecord,
      sender: senderCard,
      totalUnread: countUnreadDmsForUser(partyData, target.partyId),
    });
    sendToPartyUser(actor.partyId, {
      type: "dm_sent",
      message: dmRecord,
      partner: targetCard,
    });

    res.json({
      success: true,
      message: dmRecord,
      partner: targetCard,
    });
  });

  app.post("/api/party/dm/clear/:partnerPartyId", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const partnerPid = String(req.params.partnerPartyId || "").trim();
    if (!partnerPid) {
      res.status(400).json({ success: false, message: "Partner ID required." });
      return;
    }
    const partyData = getPartySlice(db);
    const convId = buildDmConversationId(auth.user.partyId, partnerPid);
    const removedIds: string[] = [];
    partyData.directMessages = (partyData.directMessages || []).filter((m) => {
      if (m.conversationId === convId) {
        removedIds.push(m.id);
        return false;
      }
      return true;
    });
    if (markPartyMessageDeletedTombstone) {
      for (const id of removedIds) {
        markPartyMessageDeletedTombstone(db, id);
      }
    }
    saveDatabase(db);
    schedulePartySheetPush(false);

    const actorUnread = countUnreadDmsForUser(partyData, auth.user.partyId);
    const partnerUnread = countUnreadDmsForUser(partyData, partnerPid);
    sendToPartyUser(auth.user.partyId, {
      type: "dm_cleared",
      conversationId: convId,
      partnerPartyId: partnerPid,
      totalUnread: actorUnread,
    });
    sendToPartyUser(partnerPid, {
      type: "dm_cleared",
      conversationId: convId,
      partnerPartyId: auth.user.partyId,
      totalUnread: partnerUnread,
    });

    res.json({
      success: true,
      totalUnread: actorUnread,
      message: "Private chat cleared.",
    });
  });

  app.post("/api/party/dm/delete-message", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const body = (req.body || {}) as { messageId?: string; partnerPartyId?: string };
    const messageId = String(body.messageId || "").trim();
    if (!messageId) {
      res.status(400).json({ success: false, message: "Message ID is required." });
      return;
    }
    const partyData = getPartySlice(db);
    const allMsgs = partyData.directMessages || [];
    const meLower = auth.user.partyId.toLowerCase();
    const targetMsg = allMsgs.find(
      (m) =>
        m.id === messageId &&
        (m.fromPartyId.toLowerCase() === meLower || m.toPartyId.toLowerCase() === meLower)
    );
    if (!targetMsg) {
      res.status(404).json({ success: false, message: "Message not found." });
      return;
    }

    partyData.directMessages = allMsgs.filter((m) => m.id !== messageId);
    if (markPartyMessageDeletedTombstone) {
      markPartyMessageDeletedTombstone(db, messageId);
    }
    saveDatabase(db);
    schedulePartySheetPush(false);

    const remainingInConv = partyData.directMessages.filter(
      (m) => m.conversationId === targetMsg.conversationId
    );
    const nextLastMessage =
      remainingInConv.length > 0 ? remainingInConv[remainingInConv.length - 1] : null;
    const otherPartyId =
      targetMsg.fromPartyId.toLowerCase() === meLower
        ? targetMsg.toPartyId
        : targetMsg.fromPartyId;
    const actorUnread = countUnreadDmsForUser(partyData, auth.user.partyId);
    const partnerUnread = countUnreadDmsForUser(partyData, otherPartyId);

    sendToPartyUser(auth.user.partyId, {
      type: "dm_message_deleted",
      messageId,
      conversationId: targetMsg.conversationId,
      partnerPartyId: otherPartyId,
      nextLastMessage,
      totalUnread: actorUnread,
    });
    sendToPartyUser(otherPartyId, {
      type: "dm_message_deleted",
      messageId,
      conversationId: targetMsg.conversationId,
      partnerPartyId: auth.user.partyId,
      nextLastMessage,
      totalUnread: partnerUnread,
    });

    res.json({
      success: true,
      messageId,
      conversationId: targetMsg.conversationId,
      nextLastMessage,
      totalUnread: actorUnread,
      message: "Message deleted.",
    });
  });

  app.post("/api/party/dm/react", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const body = (req.body || {}) as { messageId?: string; emoji?: string };
    const messageId = String(body.messageId || "").trim();
    const emoji = String(body.emoji || "").trim();
    if (!messageId || !ALLOWED_DM_REACTIONS.has(emoji)) {
      res.status(400).json({ success: false, message: "Valid message and reaction emoji required." });
      return;
    }
    const partyData = getPartySlice(db);
    const meLower = auth.user.partyId.toLowerCase();
    const targetMsg = (partyData.directMessages || []).find(
      (m) =>
        m.id === messageId &&
        (m.fromPartyId.toLowerCase() === meLower || m.toPartyId.toLowerCase() === meLower)
    );
    if (!targetMsg) {
      res.status(404).json({ success: false, message: "Message not found." });
      return;
    }

    const nextReactions: Record<string, string> = { ...(targetMsg.reactions || {}) };
    if (nextReactions[auth.user.partyId] === emoji) {
      delete nextReactions[auth.user.partyId];
    } else {
      nextReactions[auth.user.partyId] = emoji;
    }
    targetMsg.reactions = Object.keys(nextReactions).length > 0 ? nextReactions : undefined;

    saveDatabase(db);
    schedulePartySheetPush(false);

    const otherPartyId =
      targetMsg.fromPartyId.toLowerCase() === meLower
        ? targetMsg.toPartyId
        : targetMsg.fromPartyId;
    const payload = {
      type: "dm_message_reacted",
      messageId,
      conversationId: targetMsg.conversationId,
      reactions: targetMsg.reactions || {},
    };
    sendToPartyUser(auth.user.partyId, { ...payload, partnerPartyId: otherPartyId });
    sendToPartyUser(otherPartyId, { ...payload, partnerPartyId: auth.user.partyId });

    res.json({
      success: true,
      messageId,
      conversationId: targetMsg.conversationId,
      reactions: targetMsg.reactions || {},
    });
  });

  app.get("/api/party/system-messages", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Please sign in first." });
      return;
    }
    const partyData = getPartySlice(db);
    res.json({
      success: true,
      systemMessages: partyData.systemMessages || [],
    });
  });

  app.post("/api/party/report", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Please sign in first." });
      return;
    }
    const actor = auth.user;
    if (isTimeRestrictionActive(actor.bannedUntilIso)) {
      res.status(403).json({
        success: false,
        message: `Your account is suspended (${formatRemainingRestriction(actor.bannedUntilIso)}).`,
      });
      return;
    }

    const body = (req.body || {}) as {
      reportType?: "account" | "comment";
      targetPartyId?: string;
      reason?: string;
      details?: string;
      evidenceMessageId?: string;
      evidenceCommentText?: string;
      evidenceCommentAtIso?: string;
      evidenceRoomId?: string;
      evidenceRoomTitle?: string;
    };

    const partyData = getPartySlice(db);
    const targetPid = String(body.targetPartyId || "").trim();
    const targetUser = partyData.users.find(
      (u) => u.partyId.toLowerCase() === targetPid.toLowerCase()
    );
    if (!targetUser) {
      res.status(404).json({ success: false, message: "Reported user account not found." });
      return;
    }
    if (targetUser.partyId === actor.partyId) {
      res.status(400).json({ success: false, message: "You cannot report your own account." });
      return;
    }

    const reason = String(body.reason || "").trim().slice(0, 80);
    if (reason.length < 3) {
      res.status(400).json({ success: false, message: "Please select or enter a valid report reason." });
      return;
    }
    const details = String(body.details || "").trim().slice(0, 400);
    const reportType: "account" | "comment" = body.reportType === "comment" ? "comment" : "account";
    const evidenceMessageId = String(body.evidenceMessageId || "").trim().slice(0, 64);
    const evidenceCommentText = String(body.evidenceCommentText || "").trim().slice(0, 320);

    if (reportType === "comment" && !evidenceCommentText) {
      res.status(400).json({
        success: false,
        message: "Comment evidence text is missing for this comment report.",
      });
      return;
    }

    if (!Array.isArray(partyData.reports)) {
      partyData.reports = [];
    }

    // Prevent duplicate spam report for same comment or rapid repeated report on same user within 30s
    const duplicate = partyData.reports.find(
      (r) =>
        r.reporterPartyId === actor.partyId &&
        r.targetPartyId === targetUser.partyId &&
        r.status === "pending" &&
        ((reportType === "comment" && evidenceMessageId && r.evidenceMessageId === evidenceMessageId) ||
          Date.now() - Date.parse(r.createdAtIso) < 30_000)
    );
    if (duplicate) {
      res.status(429).json({
        success: false,
        message: "You have already submitted this report. Admin is reviewing it.",
      });
      return;
    }

    const report: PartyReportRecord = {
      id: `RPT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      reportType,
      reporterPartyId: actor.partyId,
      reporterName: actor.name,
      reporterDp: actor.dp,
      targetPartyId: targetUser.partyId,
      targetName: targetUser.name,
      targetDp: targetUser.dp,
      reason,
      details,
      ...(reportType === "comment"
        ? {
            evidenceMessageId: evidenceMessageId || undefined,
            evidenceCommentText,
            evidenceCommentAtIso: String(body.evidenceCommentAtIso || "").trim() || undefined,
            evidenceRoomId: String(body.evidenceRoomId || "").trim() || undefined,
            evidenceRoomTitle: String(body.evidenceRoomTitle || "").trim().slice(0, 60) || undefined,
          }
        : {}),
      status: "pending",
      createdAtIso: new Date().toISOString(),
    };

    partyData.reports.unshift(report);
    if (partyData.reports.length > 500) {
      partyData.reports = partyData.reports.slice(0, 500);
    }
    saveDatabase(db);
    schedulePartySheetPush(false);

    res.json({
      success: true,
      report,
      message:
        reportType === "comment"
          ? `Comment report with evidence submitted against ${targetUser.name} (${targetUser.partyId}).`
          : `Report submitted against ${targetUser.name} (${targetUser.partyId}).`,
    });
  });

  app.post("/api/party/rooms/:roomId/close", async (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Please sign in first." });
      return;
    }
    const roomId = String(req.params.roomId || "").trim();
    const cleanLower = roomId.toLowerCase();
    const partyData = getPartySlice(db);
    const liveEntry = Array.from(liveRooms.entries()).find(
      ([rid]) => rid.trim().toLowerCase() === cleanLower
    );
    const room = liveEntry?.[1];
    const stored = partyData.rooms.find(
      (r) => String(r.roomId || "").trim().toLowerCase() === cleanLower
    );
    const ownerPartyId = room?.hostPartyId || stored?.hostPartyId || "";
    if (!room && !stored) {
      broadcastRoomsUpdated(db);
      res.json({
        success: true,
        rooms: listVisibleRoomsForUser(db, auth.user),
        message: "Party Room closed.",
      });
      return;
    }
    if (ownerPartyId.toLowerCase() !== auth.user.partyId.toLowerCase()) {
      res.status(403).json({ success: false, message: "Only the Room Host can end this room." });
      return;
    }
    forceCloseRoom(room?.roomId || stored?.roomId || roomId, "Host ended the Live Party Room.");
    const freshDb = ensureDatabase();
    if (pushFullStateToSheetNow) {
      await pushFullStateToSheetNow(freshDb);
    }
    broadcastPortalUpdate?.(freshDb);
    res.json({
      success: true,
      rooms: listVisibleRoomsForUser(freshDb, auth.user),
      message: "Your Live Party Room has been closed.",
    });
  });

  app.get("/api/party/rooms", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    res.json({
      success: true,
      rooms: listVisibleRoomsForUser(db, auth?.user || null),
    });
  });

  app.post("/api/party/rooms/create", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Please sign in with Google first." });
      return;
    }
    const user = auth.user;
    if (isTimeRestrictionActive(user.bannedUntilIso)) {
      res.status(403).json({
        success: false,
        message: `Your account is suspended (${formatRemainingRestriction(user.bannedUntilIso)}).`,
      });
      return;
    }
    if (!user.profileCompleted) {
      res.status(400).json({
        success: false,
        message: "Please complete your Party Profile (Name, Gender, DOB) before opening a room.",
      });
      return;
    }

    const body = (req.body || {}) as {
      title?: string;
      notice?: string;
      pin?: string;
      theme?: PartyRoomTheme;
      roomMap?: PartyRoomMap;
      seatCount?: PartyRoomSeatCount;
      tags?: string[];
    };
    const title = String(body.title || `${user.name}'s Royal Lounge`)
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 48);
    const notice = String(
      body.notice || "Welcome to our Vanijya Crown Party Room! Take a Crown Seat & talk live."
    )
      .trim()
      .slice(0, 140);
    const rawPin = String(body.pin || "").trim();
    if (rawPin && !/^\d{4,8}$/.test(rawPin)) {
      res.status(400).json({
        success: false,
        message: "Room PIN must be 4 to 8 digits (or leave blank for Public Room).",
      });
      return;
    }
    const creatorLevel = calculatePartyLevel(user.xp).level;
    const creatorIsAdmin =
      isOfficialPlatformId(user.partyId) || isPartyPlatformAdmin(db, user.partyId);
    const requestedTheme: PartyRoomTheme = sanitizeRoomTheme(body.theme || user.equippedBgId);
    const theme: PartyRoomTheme = isPartyRoomThemeUnlocked(
      creatorLevel,
      requestedTheme,
      creatorIsAdmin
    )
      ? requestedTheme
      : user.equippedBgId && isPartyRoomThemeUnlocked(creatorLevel, user.equippedBgId, creatorIsAdmin)
        ? user.equippedBgId
        : "vanijya-crown";
    const roomMap: PartyRoomMap = sanitizeRoomMap(body.roomMap);
    const seatCount: PartyRoomSeatCount = sanitizeSeatCount(body.seatCount);
    const tags = sanitizeRoomTags(body.tags);

    const permanentRoomId = user.partyId;
    const partyData = getPartySlice(db);

    // Close & clean up any legacy RM-* rooms previously owned by the same host so strictly 1 Room ID (TP ID) exists
    for (const [rid, r] of Array.from(liveRooms.entries())) {
      if (r.hostPartyId === user.partyId && rid !== permanentRoomId) {
        r.isActive = false;
        clearRoomLudoBotTimer(rid);
        liveRooms.delete(rid);
      }
    }
    for (const stored of partyData.rooms) {
      if (stored.hostPartyId === user.partyId && stored.roomId !== permanentRoomId && stored.isActive) {
        stored.isActive = false;
      }
    }

    const existingRoom = liveRooms.get(permanentRoomId) || null;
    const nowIso = new Date().toISOString();
    clearPartyRoomClosedState?.(db, permanentRoomId);
    if (existingRoom && existingRoom.isActive) {
      existingRoom.title = title;
      existingRoom.notice = notice;
      existingRoom.theme = theme;
      existingRoom.roomMap = roomMap;
      existingRoom.seatCount = seatCount;
      if (Array.isArray(body.tags)) {
        existingRoom.tags = tags;
      }
      if (existingRoom.seats.length !== seatCount) {
        if (existingRoom.seats.length > seatCount) {
          for (let i = seatCount; i < existingRoom.seats.length; i++) {
            const dropped = existingRoom.seats[i];
            if (dropped?.occupantPartyId) {
              broadcastToRoom(existingRoom.roomId, {
                type: "webrtc_peer_left",
                partyId: dropped.occupantPartyId,
              });
            }
          }
          existingRoom.seats = existingRoom.seats.slice(0, seatCount);
        } else {
          for (let i = existingRoom.seats.length; i < seatCount; i++) {
            existingRoom.seats.push({
              seatIndex: i,
              occupantPartyId: null,
              isLocked: false,
              isMutedByHost: false,
              isSelfMuted: true,
              isSpeaking: false,
            });
          }
        }
      }
      existingRoom.isLocked = Boolean(rawPin);
      existingRoom.pinHash = rawPin ? hashRoomPin(rawPin) : undefined;
      persistRoomMetadata(existingRoom, db);
      broadcastRoomSnapshot(existingRoom);
      notifyFollowersHostWentLive(db, user, existingRoom);
      broadcastRoomsUpdated(db);
      broadcastPortalUpdate?.(db);

      res.json({
        success: true,
        room: buildRoomSnapshot(existingRoom, db, user),
        message: rawPin
          ? `Private PIN Party Room (${permanentRoomId}) is live!`
          : `Public Party Room (${permanentRoomId}) is live!`,
      });
      return;
    }

    // Preserve persisted roomAdmins across room close/reopen until Host explicitly removes them!
    const staleStored = partyData.rooms.find((r) => r.roomId === permanentRoomId);
    if (staleStored && !staleStored.isActive) {
      staleStored.createdAtIso = nowIso;
    }
    const persistedRoomAdmins = Array.isArray(staleStored?.roomAdmins)
      ? staleStored.roomAdmins.filter((pid) => pid && pid !== user.partyId)
      : [];

    const runtime: LiveRoomRuntime = {
      roomId: permanentRoomId,
      title,
      notice,
      hostPartyId: user.partyId,
      isLocked: Boolean(rawPin),
      pinHash: rawPin ? hashRoomPin(rawPin) : undefined,
      theme,
      roomMap,
      seatCount,
      tags: tags.length > 0 ? tags : sanitizeRoomTags(staleStored?.tags),
      seats: createInitialSeats(user.partyId, [], seatCount),
      viewers: new Set<string>([user.partyId]),
      roomAdmins: new Set<string>(persistedRoomAdmins),
      mutedUsers: {},
      messages: [
        {
          id: `SYS-${crypto.randomBytes(4).toString("hex")}`,
          roomId: permanentRoomId,
          type: "system",
          senderPartyId: "SYSTEM",
          senderName: "TEAM PARTY",
          senderDp: "avatar:champagne-crown",
          senderLevel: 99,
          senderCountry: "India",
          text: notice,
          createdAtIso: nowIso,
        },
      ],
      seatRequests: [],
      createdAtIso: nowIso,
      isActive: true,
      referralAwardedPairs: new Set<string>(),
      ludoGame: null,
      contributionCoins: 0,
      contributorMap: new Map<string, { coins: number; giftsCount: number }>(),
      roomAnnouncement: "",
      pkBattle: null,
    };

    liveRooms.set(permanentRoomId, runtime);
    persistRoomMetadata(runtime, db);
    schedulePartySheetPush(true);

    // Notify ALL followers in real time whenever Host opens a Live Party Room
    notifyFollowersHostWentLive(db, user, runtime);
    broadcastRoomsUpdated(db);
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      room: buildRoomSnapshot(runtime, db, user),
      message: rawPin
        ? `Private PIN Party Room (${permanentRoomId}) is live!`
        : `Public Party Room (${permanentRoomId}) is live!`,
    });
  });

  app.get("/api/party/wallet", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const partyData = getPartySlice(db);
    const wallet = ensureUserWalletFields(auth.user);
    const services = getPartyServiceSettings(db);
    const currencyConfig = getPartyCurrencyConfig(db);
    const isTrialAdmin = isTrialAdminUser(db, auth.user.partyId);
    const canUseWallet = services.walletServiceEnabled || isTrialAdmin;
    const canUseGifting = services.giftingServiceEnabled || isTrialAdmin;
    const canUseGameWallet = services.gameWalletServiceEnabled || isTrialAdmin;
    const myRechargeOrders = (partyData.rechargeOrders || []).filter(
      (o) => o.partyId.toLowerCase() === auth.user.partyId.toLowerCase()
    );
    const myWithdrawals = (partyData.withdrawalRequests || []).filter(
      (w) => w.partyId.toLowerCase() === auth.user.partyId.toLowerCase()
    );
    const withdrawalSchedule = getWithdrawalScheduleStatus();
    res.json({
      success: true,
      walletCoins: wallet.walletCoins,
      withdrawalDiamonds: wallet.withdrawalDiamonds,
      walletTransactions: wallet.walletTransactions,
      serviceSettings: services,
      currencyConfig,
      diamondRateLabel: `₹${currencyConfig.diamondInrPer1000.toLocaleString("en-IN")} / 1,000 ${PARTY_WALLET_CONFIG.diamondName}`,
      isTrialAdmin,
      canUseWallet,
      canUseGifting,
      canUseGameWallet,
      packs: buildDynamicRechargePacks(currencyConfig.coinInrPer1000),
      gifts: PARTY_GIFT_CATALOG,
      rechargeOrders: myRechargeOrders,
      withdrawalRequests: myWithdrawals,
      minWithdrawalDiamonds: PARTY_WALLET_CONFIG.minWithdrawalDiamonds,
      hostDiamondSharePct: PARTY_WALLET_CONFIG.hostDiamondSharePct,
      agentProgramEnabled: currencyConfig.agentProgramEnabled,
      withdrawalSchedule,
    });
  });

  app.post("/api/party/wallet/recharge-order", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const partyData = getPartySlice(db);
    const currencyConfig = getPartyCurrencyConfig(db);
    const body = (req.body || {}) as {
      packId?: string;
      utrRef?: string;
      paymentNote?: string;
    };
    const packId = String(body.packId || "").trim();
    const dynamicPacks = buildDynamicRechargePacks(currencyConfig.coinInrPer1000);
    const pack = dynamicPacks.find((p) => p.id === packId) || getRechargePackById(packId);
    if (!pack) {
      res.status(400).json({ success: false, message: "Select a valid Udan Coins recharge pack." });
      return;
    }
    const utrRef = String(body.utrRef || "")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 80);
    if (utrRef.length < 4) {
      res.status(400).json({
        success: false,
        message: "Enter your WhatsApp/UPI payment UTR or Transaction Reference (min 4 characters).",
      });
      return;
    }
    const duplicate = (partyData.rechargeOrders || []).find(
      (o) =>
        o.utrRef.toLowerCase() === utrRef.toLowerCase() &&
        o.status !== "REJECTED"
    );
    if (duplicate) {
      res.status(400).json({
        success: false,
        message: `UTR/Reference "${utrRef}" is already submitted (${duplicate.orderId} · ${duplicate.status}).`,
      });
      return;
    }

    const amountInr = Math.round((pack.coins / 1000) * currencyConfig.coinInrPer1000);
    const paymentNote = String(body.paymentNote || "").trim().slice(0, 160);
    const nowIso = new Date().toISOString();
    const order: PartyRechargeOrder = {
      orderId: `RCH-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      partyId: auth.user.partyId,
      userName: auth.user.name,
      packId: pack.id,
      packTitle: pack.title,
      coins: pack.coins,
      amountInr,
      utrRef,
      paymentNote,
      status: "PENDING",
      adminNote: "Waiting for Admin UTR verification.",
      createdAtIso: nowIso,
      processedAtIso: "",
    };

    partyData.rechargeOrders = [order, ...(partyData.rechargeOrders || [])].slice(0, 400);
    saveDatabase(db);

    const adminIds = resolvePlatformAdminIds(partyData.platformAdminPartyIds);
    for (const adminPid of adminIds) {
      if (adminPid.toLowerCase() === auth.user.partyId.toLowerCase()) continue;
      const adminUser = partyData.users.find(
        (u) => u.partyId.toLowerCase() === adminPid.toLowerCase()
      );
      if (adminUser) {
        pushNotificationToUser(db, adminUser, {
          type: "system",
          fromPartyId: auth.user.partyId,
          fromName: auth.user.name,
          fromDp: auth.user.dp,
          fromLevel: calculatePartyLevel(auth.user.xp).level,
          message: `Recharge Order ${order.orderId}: ${auth.user.name} (${auth.user.partyId}) submitted UTR "${utrRef}" for ${pack.coins.toLocaleString("en-IN")} Coins (₹${amountInr.toLocaleString("en-IN")}).`,
        });
      }
    }

    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(db);

    const myRechargeOrders = partyData.rechargeOrders.filter(
      (o) => o.partyId.toLowerCase() === auth.user.partyId.toLowerCase()
    );
    res.json({
      success: true,
      order,
      rechargeOrders: myRechargeOrders,
      message: `Recharge Order ${order.orderId} submitted! Admin will credit ${pack.coins.toLocaleString("en-IN")} Coins after UTR verification.`,
    });
  });

  app.post("/api/party/wallet/trial-recharge", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const isTrialAdmin = isTrialAdminUser(db, auth.user.partyId);
    if (!isTrialAdmin) {
      res.status(403).json({
        success: false,
        message: "Direct trial top-up is restricted to Platform Admins. Please recharge via WhatsApp (+1 9295909344).",
      });
      return;
    }

    const body = (req.body || {}) as { packId?: string; customCoins?: number };
    const pack = body.packId ? getRechargePackById(String(body.packId).trim()) : undefined;
    const coinsToAdd = pack
      ? pack.coins
      : Math.max(0, Math.min(1000000, Math.round(Number(body.customCoins || 0))));
    if (!coinsToAdd || coinsToAdd <= 0) {
      res.status(400).json({ success: false, message: "Select a valid coin pack or amount." });
      return;
    }

    const wallet = ensureUserWalletFields(auth.user);
    auth.user.walletCoins = wallet.walletCoins + coinsToAdd;
    appendUserWalletTx(auth.user, {
      currency: "coins",
      type: "trial_recharge",
      amount: coinsToAdd,
      balanceAfter: auth.user.walletCoins,
      note: pack
        ? `${pack.title} (${pack.coins.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.coinName}) — Trial Top-Up`
        : `Admin Trial Top-Up (+${coinsToAdd.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.coinName})`,
    });
    auth.user.updatedAtIso = new Date().toISOString();
    auth.user.sheetSynced = false;
    saveDatabase(db);
    emitWalletUpdateToUser(db, auth.user);
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      walletCoins: auth.user.walletCoins,
      withdrawalDiamonds: auth.user.withdrawalDiamonds || 0,
      walletTransactions: auth.user.walletTransactions || [],
      message: `+${coinsToAdd.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.coinName} credited to your Wallet!`,
    });
  });

  app.post("/api/party/wallet/withdraw-request", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const partyData = getPartySlice(db);
    const services = getPartyServiceSettings(db);
    const isTrialAdmin = isTrialAdminUser(db, auth.user.partyId);
    if (!services.walletServiceEnabled && !isTrialAdmin) {
      res.status(403).json({
        success: false,
        message: "Diamond withdrawal service has not started yet. Currently active for Admin trial only.",
      });
      return;
    }

    const withdrawalSchedule = getWithdrawalScheduleStatus();
    if (!withdrawalSchedule.isOpenToday) {
      res.status(403).json({
        success: false,
        message: `Host withdrawals are open every Monday & Wednesday (IST) only. Today is ${withdrawalSchedule.currentIstDayName} — ${withdrawalSchedule.nextWindowLabel}.`,
      });
      return;
    }

    const body = (req.body || {}) as {
      diamonds?: number;
      payoutMethod?: string;
      payoutAccount?: string;
    };
    const diamonds = Math.round(Number(body.diamonds || 0));
    const minReq = PARTY_WALLET_CONFIG.minWithdrawalDiamonds;
    if (!Number.isFinite(diamonds) || diamonds < minReq) {
      res.status(400).json({
        success: false,
        message: `Minimum withdrawal is ${minReq.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.diamondName}.`,
      });
      return;
    }

    const wallet = ensureUserWalletFields(auth.user);
    if (wallet.withdrawalDiamonds < diamonds) {
      res.status(400).json({
        success: false,
        message: `Insufficient ${PARTY_WALLET_CONFIG.diamondName}. Available: ${wallet.withdrawalDiamonds.toLocaleString("en-IN")}.`,
      });
      return;
    }

    const payoutMethod = String(body.payoutMethod || "UPI / Bank (Trial)").trim().slice(0, 48) || "UPI / Bank (Trial)";
    const payoutAccount = String(body.payoutAccount || "").trim().slice(0, 80);
    if (payoutAccount.length < 3) {
      res.status(400).json({
        success: false,
        message: "Enter your UPI ID or Bank/Payout reference (min 3 chars).",
      });
      return;
    }

    const currencyConfig = getPartyCurrencyConfig(db);
    auth.user.withdrawalDiamonds = wallet.withdrawalDiamonds - diamonds;
    const nowIso = new Date().toISOString();
    const estInr = formatDiamondsInrValue(diamonds, currencyConfig.diamondInrPer1000);
    const requestRecord: PartyWithdrawalRequest = {
      requestId: `WD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      partyId: auth.user.partyId,
      userName: auth.user.name,
      diamonds,
      rateLabel: `₹${currencyConfig.diamondInrPer1000.toLocaleString("en-IN")}/1K · Est. ${estInr}`,
      payoutMethod,
      payoutAccount,
      status: "PENDING",
      adminNote: "Queued for Admin review.",
      createdAtIso: nowIso,
      processedAtIso: "",
    };
    partyData.withdrawalRequests = [requestRecord, ...(partyData.withdrawalRequests || [])].slice(0, 250);
    appendUserWalletTx(auth.user, {
      currency: "diamonds",
      type: "withdrawal_request",
      amount: -diamonds,
      balanceAfter: auth.user.withdrawalDiamonds,
      note: `Withdrawal ${requestRecord.requestId} (${payoutMethod})`,
    });
    auth.user.updatedAtIso = nowIso;
    auth.user.sheetSynced = false;
    saveDatabase(db);
    emitWalletUpdateToUser(db, auth.user);
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      request: requestRecord,
      walletCoins: auth.user.walletCoins || 0,
      withdrawalDiamonds: auth.user.withdrawalDiamonds,
      walletTransactions: auth.user.walletTransactions || [],
      message: `Withdrawal request ${requestRecord.requestId} for ${diamonds.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.diamondName} submitted!`,
    });
  });

  app.post("/api/party/rooms/:roomId/gift", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const sender = auth.user;
    if (isTimeRestrictionActive(sender.bannedUntilIso)) {
      res.status(403).json({ success: false, message: "Account suspended." });
      return;
    }

    const services = getPartyServiceSettings(db);
    const isTrialAdmin = isTrialAdminUser(db, sender.partyId);
    if (!services.giftingServiceEnabled && !isTrialAdmin) {
      res.status(403).json({
        success: false,
        message: "Live gifting service has not started yet. Currently active for Admin trial only.",
      });
      return;
    }

    const roomId = String(req.params.roomId || "").trim();
    const room = liveRooms.get(roomId);
    if (!room || !room.isActive) {
      res.status(404).json({ success: false, message: "Live room is no longer active." });
      return;
    }

    const body = (req.body || {}) as {
      giftId?: string;
      quantity?: number;
      targetMode?: "single" | "all_seated";
      targetPartyId?: string;
    };
    const gift = getPartyGiftById(String(body.giftId || "").trim());
    if (!gift) {
      res.status(400).json({ success: false, message: "Select a valid gift from the drawer." });
      return;
    }

    const rawQty = Math.round(Number(body.quantity || 1));
    const quantity = rawQty === 5 || rawQty === 10 || rawQty === 66 ? rawQty : 1;
    const targetMode = body.targetMode === "all_seated" ? "all_seated" : "single";

    const partyData = getPartySlice(db);
    const recipientUsers: PartyUserProfile[] = [];
    if (targetMode === "all_seated") {
      const seenIds = new Set<string>();
      for (const s of room.seats) {
        if (!s.occupantPartyId) continue;
        if (s.occupantPartyId.toLowerCase() === sender.partyId.toLowerCase()) continue;
        if (seenIds.has(s.occupantPartyId.toLowerCase())) continue;
        const u = partyData.users.find((x) => x.partyId.toLowerCase() === s.occupantPartyId!.toLowerCase());
        if (u) {
          seenIds.add(u.partyId.toLowerCase());
          recipientUsers.push(u);
        }
      }
      if (recipientUsers.length === 0) {
        res.status(400).json({
          success: false,
          message: "No other seated speakers on mic to receive All-Seated gift.",
        });
        return;
      }
    } else {
      const targetPid = String(body.targetPartyId || room.hostPartyId).trim();
      const targetUser = partyData.users.find((u) => u.partyId.toLowerCase() === targetPid.toLowerCase());
      if (!targetUser) {
        res.status(404).json({ success: false, message: "Gift recipient not found." });
        return;
      }
      const isTargetPresent =
        targetUser.partyId === room.hostPartyId ||
        room.seats.some((s) => s.occupantPartyId === targetUser.partyId) ||
        room.viewers.has(targetUser.partyId);
      if (!isTargetPresent) {
        res.status(400).json({ success: false, message: `${targetUser.name} is not currently in this room.` });
        return;
      }
      recipientUsers.push(targetUser);
    }

    const coinsPerRecipient = gift.coins * quantity;
    const totalCoins = coinsPerRecipient * recipientUsers.length;
    const senderWallet = ensureUserWalletFields(sender);
    if (senderWallet.walletCoins < totalCoins) {
      res.status(400).json({
        success: false,
        message: `Need ${totalCoins.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.coinName} (Wallet has ${senderWallet.walletCoins.toLocaleString("en-IN")}).`,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    sender.walletCoins = senderWallet.walletCoins - totalCoins;
    const recipientSummary =
      targetMode === "all_seated"
        ? `All Seated (${recipientUsers.length})`
        : recipientUsers[0].name;

    appendUserWalletTx(sender, {
      currency: "coins",
      type: "gift_sent",
      amount: -totalCoins,
      balanceAfter: sender.walletCoins,
      note: `Sent ${gift.name} x${quantity} to ${recipientSummary}`,
      counterpartyPartyId: recipientUsers.length === 1 ? recipientUsers[0].partyId : "ALL_SEATED",
      counterpartyName: recipientSummary,
      giftId: gift.id,
    });

    // Wealth Level XP for sender: +1 XP per Udan Coin gifted
    const senderXpAward = Math.round(totalCoins * PARTY_XP_REWARDS.GIFT_SENT_XP_PER_COIN);
    const senderLevelResult = awardUserXp(sender, senderXpAward);
    sender.updatedAtIso = nowIso;
    sender.sheetSynced = false;

    const currencyConfig = getPartyCurrencyConfig(db);
    let totalHostDiamonds = 0;
    let totalAgentCommission = 0;
    let totalPlatformProfit = 0;
    let latestAgentPct = 0;
    let primaryAgentPartyId = "";
    const leveledUpUsers: Array<{ user: PartyUserProfile; newLevel: number }> = [];
    if (senderLevelResult.leveledUp) {
      leveledUpUsers.push({ user: sender, newLevel: senderLevelResult.newLevel });
    }
    const updatedOtherRecipients: PartyUserProfile[] = [];

    for (const rec of recipientUsers) {
      const recWallet = ensureUserWalletFields(rec);
      const linkedAgent =
        currencyConfig.agentProgramEnabled && rec.connectedAgentPartyId
          ? partyData.users.find(
              (u) =>
                u.partyId.toLowerCase() === rec.connectedAgentPartyId!.toLowerCase() &&
                (u.agentLevel || 0) >= 1
            )
          : undefined;
      const split = computeGiftRevenueSplit(coinsPerRecipient, {
        agentProgramEnabled: currencyConfig.agentProgramEnabled,
        hasConnectedAgent: Boolean(linkedAgent),
        agentLevel: linkedAgent?.agentLevel ?? rec.agentLevel,
        agentCommissionPct: linkedAgent?.agentCommissionPct ?? rec.agentCommissionPct,
      });

      rec.withdrawalDiamonds = recWallet.withdrawalDiamonds + split.hostDiamonds;
      totalHostDiamonds += split.hostDiamonds;
      totalAgentCommission += split.agentCommissionCoins;
      totalPlatformProfit += split.platformProfitCoins;
      if (split.agentCommissionPct > 0) {
        latestAgentPct = split.agentCommissionPct;
      }

      appendUserWalletTx(rec, {
        currency: "diamonds",
        type: "gift_received",
        amount: split.hostDiamonds,
        balanceAfter: rec.withdrawalDiamonds,
        note: `75% Host Share · ${gift.name} x${quantity} from ${sender.name}`,
        counterpartyPartyId: sender.partyId,
        counterpartyName: sender.name,
        giftId: gift.id,
      });

      // Track weekly host diamonds & commission (auto-clears Monday 12:00 AM IST)
      const activeHostWeekKey = getWeeklyLiveRecordMeta().weekStartDateKey;
      const giftTodayKey = getPartyDailyDateKey();
      const activePrevWeekKey = getPrevWeekStartDateKey(activeHostWeekKey);
      syncUserRolling15dStats(rec, giftTodayKey, activeHostWeekKey);
      if (rec.weeklyHostDiamondsWeekKey !== activeHostWeekKey) {
        rolloverUserWeeklyRecords(rec, activeHostWeekKey, activePrevWeekKey, giftTodayKey);
      }
      rec.weeklyHostDiamonds = Math.max(0, Math.round(rec.weeklyHostDiamonds || 0)) + split.hostDiamonds;
      addUserRolling15dStat(rec, giftTodayKey, {
        d: split.hostDiamonds,
        c: split.agentCommissionCoins > 0 ? split.agentCommissionCoins : 0,
      });

      // Agent Program commission payout when enabled by Admin
      if (linkedAgent) {
        if (split.agentCommissionCoins > 0) {
          const agentWallet = ensureUserWalletFields(linkedAgent);
          linkedAgent.withdrawalDiamonds = agentWallet.withdrawalDiamonds + split.agentCommissionCoins;
          linkedAgent.agentEarningsDiamonds =
            Math.max(0, Math.round(linkedAgent.agentEarningsDiamonds || 0)) +
            split.agentCommissionCoins;
          rec.weeklyHostAgentCommissionDiamonds =
            Math.max(0, Math.round(rec.weeklyHostAgentCommissionDiamonds || 0)) +
            split.agentCommissionCoins;
          if (!primaryAgentPartyId) {
            primaryAgentPartyId = linkedAgent.partyId;
          }
          appendUserWalletTx(linkedAgent, {
            currency: "diamonds",
            type: "gift_received",
            amount: split.agentCommissionCoins,
            balanceAfter: linkedAgent.withdrawalDiamonds,
            note: `Agent ${Math.round(split.agentCommissionPct * 100)}% Commission · ${rec.name}`,
            counterpartyPartyId: rec.partyId,
            counterpartyName: rec.name,
            giftId: gift.id,
          });
          linkedAgent.updatedAtIso = nowIso;
          linkedAgent.sheetSynced = false;
        }
        const autoRes = syncAgentAutoUpgradeTier(db, linkedAgent, giftTodayKey);
        if (autoRes.upgraded) {
          pushNotificationToUser(db, linkedAgent, {
            type: "system",
            fromPartyId: OFFICIAL_PLATFORM_ADMIN_ID,
            fromName: "TEAM PARTY Agency",
            fromDp: "avatar:champagne-crown",
            fromLevel: 51,
            message: `Congrats! Your Agency auto-upgraded to Lv.${autoRes.newLevel} (${Math.round(getAgentCommissionPctForLevel(autoRes.newLevel) * 100)}% commission) from ${autoRes.totalRolling15dDiamonds.toLocaleString("en-IN")} host Diamonds in the last 15 days!`,
          });
          sendToPartyUser(linkedAgent.partyId, {
            type: "profile_updated",
            profile: enrichProfileForClient(db, linkedAgent),
          });
        }
        if (split.agentCommissionCoins > 0) {
          emitWalletUpdateToUser(db, linkedAgent);
        }
      }

      // Update Weekly Top 3 Supporters on recipient profile (auto-clears Monday 12:00 AM IST)
      const activeWeekKey = getWeeklyLiveRecordMeta().weekStartDateKey;
      const baseSupporters =
        rec.weeklyTopGiftersWeekKey === activeWeekKey && Array.isArray(rec.weeklyTopGifters)
          ? [...rec.weeklyTopGifters]
          : [];
      const senderLevelForTop = calculatePartyLevel(sender.xp).level;
      const existingTopIdx = baseSupporters.findIndex(
        (entry) => entry.partyId.toLowerCase() === sender.partyId.toLowerCase()
      );
      if (existingTopIdx >= 0) {
        baseSupporters[existingTopIdx] = {
          partyId: sender.partyId,
          name: sender.name,
          dp: sender.dp,
          level: senderLevelForTop,
          equippedFrameId: sender.equippedFrameId,
          coins: Math.max(0, Math.round((baseSupporters[existingTopIdx].coins || 0) + coinsPerRecipient)),
          giftsCount: Math.max(0, Math.round((baseSupporters[existingTopIdx].giftsCount || 0) + quantity)),
        };
      } else {
        baseSupporters.push({
          partyId: sender.partyId,
          name: sender.name,
          dp: sender.dp,
          level: senderLevelForTop,
          equippedFrameId: sender.equippedFrameId,
          coins: Math.max(0, Math.round(coinsPerRecipient)),
          giftsCount: quantity,
        });
      }
      rec.weeklyTopGiftersWeekKey = activeWeekKey;
      rec.weeklyTopGifters = baseSupporters
        .sort((a, b) => b.coins - a.coins)
        .slice(0, 50);

      // Recipient Wealth XP on gift received (skip double-XP if host self-gifted)
      if (rec.partyId !== sender.partyId) {
        const recXpGain = Math.round(coinsPerRecipient * PARTY_XP_REWARDS.GIFT_RECEIVED_XP_PER_COIN);
        const recLv = awardUserXp(rec, recXpGain);
        if (recLv.leveledUp) {
          leveledUpUsers.push({ user: rec, newLevel: recLv.newLevel });
        }
        updatedOtherRecipients.push(rec);
      }
      rec.updatedAtIso = nowIso;
      rec.sheetSynced = false;
    }

    const primaryRecipient = recipientUsers[0];
    const senderNewLevel = calculatePartyLevel(sender.xp).level;
    const giftEventId = `GIFT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

    // Persist platform profit ledger entry
    recordPlatformProfit(db, {
      id: giftEventId,
      giftName: `${gift.name} ×${quantity}`,
      senderPartyId: sender.partyId,
      senderName: sender.name,
      recipientPartyId:
        targetMode === "all_seated" ? "ALL_SEATED" : primaryRecipient.partyId,
      recipientName: recipientSummary,
      totalCoins,
      hostDiamonds: totalHostDiamonds,
      ...(primaryAgentPartyId ? { agentPartyId: primaryAgentPartyId } : {}),
      agentCommissionDiamonds: totalAgentCommission,
      platformProfitCoins: totalPlatformProfit,
      createdAtIso: nowIso,
    });

    // Update live room session contribution & Top Contributors map
    room.contributionCoins = Math.max(0, Math.round((room.contributionCoins || 0) + totalCoins));
    const prevContrib = room.contributorMap.get(sender.partyId) || { coins: 0, giftsCount: 0 };
    room.contributorMap.set(sender.partyId, {
      coins: prevContrib.coins + totalCoins,
      giftsCount: prevContrib.giftsCount + quantity * recipientUsers.length,
    });

    // Update live PK Battle scoreboard if active
    syncRoomPkState(room);
    if (room.pkBattle && room.pkBattle.status === "active") {
      let leftAdd = 0;
      let rightAdd = 0;
      for (const rec of recipientUsers) {
        const recSeat = room.seats.find(
          (s) => s.occupantPartyId?.toLowerCase() === rec.partyId.toLowerCase()
        );
        const isLeftTeam =
          rec.partyId === room.hostPartyId ||
          (recSeat ? recSeat.seatIndex % 2 === 0 : false);
        if (isLeftTeam) {
          leftAdd += coinsPerRecipient;
        } else {
          rightAdd += coinsPerRecipient;
        }
      }
      room.pkBattle.leftScore += leftAdd;
      room.pkBattle.rightScore += rightAdd;
      if (leftAdd > 0) {
        const curLeftTop = room.pkBattle.leftTopSupporter;
        if (!curLeftTop || leftAdd >= curLeftTop.coins) {
          room.pkBattle.leftTopSupporter = {
            partyId: sender.partyId,
            name: sender.name,
            coins: leftAdd,
          };
        }
      }
      if (rightAdd > 0) {
        const curRightTop = room.pkBattle.rightTopSupporter;
        if (!curRightTop || rightAdd >= curRightTop.coins) {
          room.pkBattle.rightTopSupporter = {
            partyId: sender.partyId,
            name: sender.name,
            coins: rightAdd,
          };
        }
      }
      // Update overall PK MVP Crown from cumulative room contributors
      let topPid = "";
      let topCoins = 0;
      for (const [pid, stat] of room.contributorMap.entries()) {
        if (stat.coins > topCoins) {
          topCoins = stat.coins;
          topPid = pid;
        }
      }
      if (topPid) {
        const mvpUser = partyData.users.find((u) => u.partyId === topPid);
        room.pkBattle.mvpSupporter = {
          partyId: topPid,
          name: mvpUser?.name || topPid,
          dp: mvpUser?.dp || "",
          coins: topCoins,
        };
      }
    }

    saveDatabase(db);

    const giftEvent: PartyGiftSendEvent = {
      eventId: giftEventId,
      roomId: room.roomId,
      giftId: gift.id,
      giftName: gift.name,
      effectId: gift.effectId,
      tier: gift.tier,
      fxMode: gift.fxMode,
      accentHex: gift.accentHex,
      quantity,
      unitCoins: gift.coins,
      totalCoins,
      diamondsCredited: totalHostDiamonds,
      hostSharePct: PARTY_WALLET_CONFIG.hostDiamondSharePct,
      agentCommissionCoins: totalAgentCommission,
      agentCommissionPct: latestAgentPct,
      platformProfitCoins: totalPlatformProfit,
      senderPartyId: sender.partyId,
      senderName: sender.name,
      senderDp: sender.dp,
      senderLevel: senderNewLevel,
      targetMode,
      recipientPartyId: primaryRecipient.partyId,
      recipientName: recipientSummary,
      recipientDp: primaryRecipient.dp,
      recipientCount: recipientUsers.length,
      durationMs: gift.durationMs,
      ...(gift.videoUrl ? { videoUrl: gift.videoUrl } : {}),
      createdAtIso: nowIso,
    };

    appendRoomMessage(room, {
      id: `GMSG-${crypto.randomBytes(4).toString("hex")}`,
      roomId: room.roomId,
      type: "gift",
      senderPartyId: sender.partyId,
      senderName: sender.name,
      senderDp: sender.dp,
      senderLevel: senderNewLevel,
      senderCountry: sender.country || "India",
      senderIsHost: sender.partyId === room.hostPartyId,
      senderIsRoomAdmin: room.roomAdmins.has(sender.partyId),
      senderIsOfficialAdmin: isOfficialPlatformId(sender.partyId),
      senderIsPlatformAdmin: isPartyPlatformAdmin(db, sender.partyId),
      senderVerifiedBadge: sender.verifiedBadge || null,
      text: `sent ${gift.name} ×${quantity} to ${recipientSummary} (+${totalHostDiamonds.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.diamondShortName})`,
      createdAtIso: nowIso,
    });

    for (const lvEntry of leveledUpUsers) {
      appendRoomMessage(room, {
        id: `SYS-${crypto.randomBytes(4).toString("hex")}`,
        roomId: room.roomId,
        type: "system",
        senderPartyId: lvEntry.user.partyId,
        senderName: lvEntry.user.name,
        senderDp: lvEntry.user.dp,
        senderLevel: lvEntry.newLevel,
        senderCountry: lvEntry.user.country || "India",
        text: `👑 ${lvEntry.user.name} reached Wealth Lv.${lvEntry.newLevel}!`,
        createdAtIso: nowIso,
      });
    }

    const enrichedSender = enrichProfileForClient(db, sender);
    broadcastToRoom(room.roomId, { type: "gift_sent", giftEvent });
    emitWalletUpdateToUser(db, sender);
    sendToPartyUser(sender.partyId, { type: "profile_updated", profile: enrichedSender });
    for (const rec of updatedOtherRecipients) {
      emitWalletUpdateToUser(db, rec);
      sendToPartyUser(rec.partyId, {
        type: "profile_updated",
        profile: enrichProfileForClient(db, rec),
      });
    }
    broadcastRoomSnapshot(room);
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      giftEvent,
      walletCoins: sender.walletCoins,
      withdrawalDiamonds: sender.withdrawalDiamonds || 0,
      walletTransactions: sender.walletTransactions || [],
      profile: enrichedSender,
      message: `Sent ${gift.name} ×${quantity} to ${recipientSummary}!`,
    });
  });

  // Unified Udan Coins Wallet + Solo Ludo Match Betting
  const activeSoloLudoMatches = new Map<
    string,
    { partyId: string; betCredits: number; potCredits: number; createdAtMs: number }
  >();

  app.get("/api/party/ludo/wallet", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const wallet = ensureUserWalletFields(auth.user);
    const services = getPartyServiceSettings(db);
    const isTrialAdmin = isTrialAdminUser(db, auth.user.partyId);
    res.json({
      success: true,
      credits: wallet.walletCoins,
      walletCoins: wallet.walletCoins,
      withdrawalDiamonds: wallet.withdrawalDiamonds,
      gameWalletServiceEnabled: services.gameWalletServiceEnabled,
      canPlayCoinGames: services.gameWalletServiceEnabled || isTrialAdmin,
      poppoCoins: 0,
    });
  });

  app.post("/api/party/ludo/solo/start", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const body = (req.body || {}) as { betCredits?: number; playerCount?: number };
    const betCredits = Math.round(Number(body.betCredits || 0));
    const playerCount = Math.min(4, Math.max(2, Math.round(Number(body.playerCount || 2))));
    if (!ALLOWED_LUDO_BETS.has(betCredits)) {
      res.status(400).json({ success: false, message: "Unsupported Ludo bet stake." });
      return;
    }
    const services = getPartyServiceSettings(db);
    const isTrialAdmin = isTrialAdminUser(db, auth.user.partyId);
    if (betCredits > 0 && !services.gameWalletServiceEnabled && !isTrialAdmin) {
      res.status(403).json({
        success: false,
        message: "Coin Ludo stakes are currently paused (Admin trial only). Choose Free Play to practice!",
      });
      return;
    }

    let credits = getPartySlotCredits ? getPartySlotCredits(db, auth.user) : ensureUserWalletFields(auth.user).walletCoins;
    if (betCredits > 0 && adjustPartySlotCredits) {
      const debited = adjustPartySlotCredits(db, auth.user, -betCredits);
      if (!debited.ok) {
        res.status(400).json({
          success: false,
          credits: debited.credits,
          message: debited.message || `Insufficient ${PARTY_WALLET_CONFIG.coinName} in Wallet for this stake!`,
        });
        return;
      }
      credits = debited.credits;
      appendUserWalletTx(auth.user, {
        currency: "coins",
        type: "game_bet",
        amount: -betCredits,
        balanceAfter: credits,
        note: `Solo Ludo stake (${betCredits.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.coinName})`,
      });
      saveDatabase(db);
      emitWalletUpdateToUser(db, auth.user);
    }

    const potCredits = betCredits * playerCount;
    const matchToken = `SLUDO-${crypto.randomBytes(8).toString("hex")}`;
    activeSoloLudoMatches.set(matchToken, {
      partyId: auth.user.partyId,
      betCredits,
      potCredits,
      createdAtMs: Date.now(),
    });
    // Prune stale solo tokens older than 3 hours
    for (const [k, v] of Array.from(activeSoloLudoMatches.entries())) {
      if (Date.now() - v.createdAtMs > 3 * 60 * 60 * 1000) {
        activeSoloLudoMatches.delete(k);
      }
    }

    res.json({
      success: true,
      credits,
      potCredits,
      matchToken,
    });
  });

  app.post("/api/party/ludo/solo/settle", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const body = (req.body || {}) as { matchToken?: string; humanWon?: boolean };
    const matchToken = String(body.matchToken || "").trim();
    const match = activeSoloLudoMatches.get(matchToken);
    if (!match || match.partyId !== auth.user.partyId) {
      const credits = getPartySlotCredits ? getPartySlotCredits(db, auth.user) : ensureUserWalletFields(auth.user).walletCoins;
      res.json({ success: true, credits, wonCredits: 0 });
      return;
    }
    activeSoloLudoMatches.delete(matchToken);

    let credits = getPartySlotCredits ? getPartySlotCredits(db, auth.user) : ensureUserWalletFields(auth.user).walletCoins;
    let wonCredits = 0;
    if (body.humanWon && match.potCredits > 0 && adjustPartySlotCredits) {
      const credited = adjustPartySlotCredits(db, auth.user, match.potCredits);
      if (credited.ok) {
        credits = credited.credits;
        wonCredits = match.potCredits;
        appendUserWalletTx(auth.user, {
          currency: "coins",
          type: "game_win",
          amount: wonCredits,
          balanceAfter: credits,
          note: `Solo Ludo Win (+${wonCredits.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.coinName})`,
        });
        saveDatabase(db);
        emitWalletUpdateToUser(db, auth.user, { wonCredits });
      }
    }
    res.json({
      success: true,
      credits,
      wonCredits,
      message: wonCredits > 0 ? `🏆 You won ${wonCredits.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.coinName}!` : undefined,
    });
  });

  app.post("/api/party/xp/watch", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const user = auth.user;
    if (isTimeRestrictionActive(user.bannedUntilIso)) {
      res.status(403).json({ success: false, message: "Account suspended." });
      return;
    }
    const body = (req.body || {}) as { roomId?: string };
    const roomId = String(body.roomId || "").trim();
    const room = liveRooms.get(roomId);
    if (!room || !room.isActive) {
      res.status(404).json({ success: false, message: "Room is no longer active." });
      return;
    }

    const isSeatedSpeaker = room.seats.some((s) => s.occupantPartyId === user.partyId);
    const isHost = room.hostPartyId === user.partyId;
    const isActiveViewer = room.viewers.has(user.partyId);
    if (!isHost && !isSeatedSpeaker && !isActiveViewer) {
      res.json({
        success: true,
        grantedXp: 0,
        mode: "none",
        profile: enrichProfileForClient(db, user),
      });
      return;
    }

    const lastMs = Date.parse(user.lastWatchXpAtIso || "");
    const nowMs = Date.now();
    if (!Number.isNaN(lastMs) && nowMs - lastMs < PARTY_XP_REWARDS.WATCH_TICK_MIN_INTERVAL_MS) {
      res.json({
        success: true,
        grantedXp: 0,
        mode: "none",
        profile: enrichProfileForClient(db, user),
      });
      return;
    }

    const nowIso = new Date(nowMs).toISOString();
    user.lastOnlineAtIso = nowIso;

    res.json({
      success: true,
      grantedXp: 0, // Timing XP removed: Wealth Level & Weekly Top 3 are strictly Gift-based
      mode: "none",
      leveledUp: false,
      newLevel: calculatePartyLevel(user.xp).level,
      profile: enrichProfileForClient(db, user),
    });
  });

  app.post("/api/party/xp/share", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const user = auth.user;
    if (isTimeRestrictionActive(user.bannedUntilIso)) {
      res.status(403).json({ success: false, message: "Account suspended." });
      return;
    }
    const body = (req.body || {}) as { roomId?: string };
    const roomId = String(body.roomId || "").trim();
    const room = liveRooms.get(roomId);
    if (!room || !room.isActive) {
      res.status(404).json({ success: false, message: "Room not active." });
      return;
    }

    user.sharesCount = (user.sharesCount || 0) + 1;
    user.sheetSynced = false;
    saveDatabase(db);
    schedulePartySheetPush(false);

    res.json({
      success: true,
      grantedXp: 0,
      leveledUp: false,
      newLevel: calculatePartyLevel(user.xp).level,
      profile: enrichProfileForClient(db, user),
      message: "Room invite link copied! Wealth Level rises when sending or receiving live gifts.",
    });
  });

  app.post("/api/party/xp/referral", (_req, res) => {
    res.json({ success: true, awarded: false });
  });

  /* ==================== ADMIN PARTY CONTROL API ==================== */

  app.post("/api/admin/party/user/ban", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const partyData = getPartySlice(db);
    const body = (req.body || {}) as {
      partyId?: string;
      duration?: string;
      customHours?: number;
      customDays?: number;
      reason?: string;
    };
    const pid = String(body.partyId || "").trim().toLowerCase();
    const user = partyData.users.find((u) => u.partyId.toLowerCase() === pid);
    if (!user) {
      res.status(404).json({ success: false, message: "Party user not found." });
      return;
    }
    if (isOfficialPlatformId(user.partyId)) {
      res.status(403).json({
        success: false,
        message: `Official Platform Admin ID (${OFFICIAL_PLATFORM_ADMIN_ID}) is protected and cannot be suspended.`,
      });
      return;
    }

    const parsedDur = resolveModerationDuration(
      String(body.duration || ""),
      body.customHours,
      body.customDays
    );
    if (!parsedDur.ok) {
      res.status(400).json({ success: false, message: parsedDur.error });
      return;
    }
    const reason = String(body.reason || "").trim().slice(0, 160);
    if (!parsedDur.isClear && reason.length < 3) {
      res.status(400).json({
        success: false,
        message: "Ban reason is required (at least 3 characters).",
      });
      return;
    }

    let label = "";
    if (parsedDur.isClear) {
      user.bannedUntilIso = "";
      user.banReason = "";
      label = `Suspension lifted for ${user.name} (${user.partyId}).`;
    } else {
      user.bannedUntilIso = parsedDur.untilIso;
      user.banReason = reason;
      label = `${user.name} (${user.partyId}) suspended for ${parsedDur.label}.`;
    }

    user.updatedAtIso = new Date().toISOString();
    user.sheetSynced = false;
    saveDatabase(db);

    if (isTimeRestrictionActive(user.bannedUntilIso)) {
      kickUserFromAllRooms(user.partyId, user.banReason || "Your account has been suspended.");
      for (const room of liveRooms.values()) {
        if (room.hostPartyId === user.partyId && room.isActive) {
          forceCloseRoom(room.roomId, "Room closed because host account was suspended.");
        }
      }
    } else {
      sendToPartyUser(user.partyId, { type: "user_moderation_updated", profile: user });
    }

    if (pushFullStateToSheetNow) {
      await pushFullStateToSheetNow(db);
    }
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      message: label,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/party/user/mute", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const partyData = getPartySlice(db);
    const body = (req.body || {}) as {
      partyId?: string;
      duration?: string;
      customHours?: number;
      customDays?: number;
      reason?: string;
    };
    const pid = String(body.partyId || "").trim().toLowerCase();
    const user = partyData.users.find((u) => u.partyId.toLowerCase() === pid);
    if (!user) {
      res.status(404).json({ success: false, message: "Party user not found." });
      return;
    }
    if (isOfficialPlatformId(user.partyId)) {
      res.status(403).json({
        success: false,
        message: `Official Platform Admin ID (${OFFICIAL_PLATFORM_ADMIN_ID}) is protected and cannot be comment-muted.`,
      });
      return;
    }

    const parsedDur = resolveModerationDuration(
      String(body.duration || ""),
      body.customHours,
      body.customDays
    );
    if (!parsedDur.ok) {
      res.status(400).json({ success: false, message: parsedDur.error });
      return;
    }
    const reason = String(body.reason || "").trim().slice(0, 140);
    let label = "";

    if (parsedDur.isClear) {
      user.globalCommentMutedUntilIso = "";
      user.globalMuteReason = "";
      label = `Comment mute removed for ${user.name}.`;
    } else {
      user.globalCommentMutedUntilIso = parsedDur.untilIso;
      user.globalMuteReason =
        reason || `Comment banned for ${parsedDur.label} by Admin.`;
      label = `${user.name} comment banned for ${parsedDur.label}.`;
    }

    user.updatedAtIso = new Date().toISOString();
    user.sheetSynced = false;
    saveDatabase(db);

    sendToPartyUser(user.partyId, { type: "user_moderation_updated", profile: user });
    const activeRoom = findLiveRoomOfUser(user.partyId);
    if (activeRoom) broadcastRoomSnapshot(activeRoom);

    if (pushFullStateToSheetNow) {
      await pushFullStateToSheetNow(db);
    }
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      message: label,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/party/user/mic-ban", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const partyData = getPartySlice(db);
    const body = (req.body || {}) as {
      partyId?: string;
      duration?: string;
      customHours?: number;
      customDays?: number;
      reason?: string;
    };
    const pid = String(body.partyId || "").trim().toLowerCase();
    const user = partyData.users.find((u) => u.partyId.toLowerCase() === pid);
    if (!user) {
      res.status(404).json({ success: false, message: "Party user not found." });
      return;
    }
    if (isOfficialPlatformId(user.partyId)) {
      res.status(403).json({
        success: false,
        message: `Official Platform Admin ID (${OFFICIAL_PLATFORM_ADMIN_ID}) is protected and cannot be mic-banned.`,
      });
      return;
    }

    const parsedDur = resolveModerationDuration(
      String(body.duration || ""),
      body.customHours,
      body.customDays
    );
    if (!parsedDur.ok) {
      res.status(400).json({ success: false, message: parsedDur.error });
      return;
    }

    const reason = String(body.reason || "").trim().slice(0, 160);
    let label = "";

    if (parsedDur.isClear) {
      user.globalMicBannedUntilIso = "";
      user.globalMicBanReason = "";
      label = `Mic ban lifted for ${user.name}.`;
      // Release host/admin forced mute on any occupied seat unless host explicitly muted them? Unbanning cleanly restores self-mute control
      for (const room of liveRooms.values()) {
        if (!room.isActive) continue;
        for (const s of room.seats) {
          if (s.occupantPartyId === user.partyId) {
            s.isMutedByHost = false;
          }
        }
      }
    } else {
      user.globalMicBannedUntilIso = parsedDur.untilIso;
      user.globalMicBanReason =
        reason || `Mic banned for ${parsedDur.label} by Admin.`;
      label = `${user.name} mic banned for ${parsedDur.label}.`;
      for (const room of liveRooms.values()) {
        if (!room.isActive) continue;
        for (const s of room.seats) {
          if (s.occupantPartyId === user.partyId) {
            s.isMutedByHost = true;
            s.isSelfMuted = true;
            s.isSpeaking = false;
          }
        }
        broadcastToRoom(room.roomId, { type: "webrtc_peer_left", partyId: user.partyId });
      }
    }

    user.updatedAtIso = new Date().toISOString();
    user.sheetSynced = false;
    saveDatabase(db);

    sendToPartyUser(user.partyId, { type: "user_moderation_updated", profile: user });
    if (!parsedDur.isClear) {
      sendToPartyUser(user.partyId, {
        type: "error",
        message: `Admin banned your mic (${parsedDur.label}): ${user.globalMicBanReason}`,
      });
    }

    const activeRoom = findLiveRoomOfUser(user.partyId);
    if (activeRoom) broadcastRoomSnapshot(activeRoom);

    if (pushFullStateToSheetNow) {
      await pushFullStateToSheetNow(db);
    }
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      message: label,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/party/system-message", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const partyData = getPartySlice(db);
    const body = (req.body || {}) as {
      title?: string;
      message?: string;
      priority?: "normal" | "important" | "urgent";
    };
    const title =
      String(body.title || "").trim().slice(0, 80) || "TEAM PARTY System Message";
    const message = String(body.message || "").trim().slice(0, 600);
    if (message.length < 3) {
      res.status(400).json({
        success: false,
        message: "Please enter a system message (at least 3 characters).",
      });
      return;
    }
    const priority: "normal" | "important" | "urgent" =
      body.priority === "urgent" || body.priority === "important" ? body.priority : "normal";

    const sysMsg: PartySystemMessage = {
      id: `SYS-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      title,
      message,
      priority,
      createdAtIso: new Date().toISOString(),
    };

    if (!Array.isArray(partyData.systemMessages)) {
      partyData.systemMessages = [];
    }
    partyData.systemMessages.unshift(sysMsg);
    if (partyData.systemMessages.length > 100) {
      partyData.systemMessages = partyData.systemMessages.slice(0, 100);
    }
    saveDatabase(db);

    for (const client of connectedClients) {
      if (client.partyId) {
        sendWs(client.ws, {
          type: "system_message_created",
          systemMessage: sysMsg,
        });
      }
    }

    if (pushFullStateToSheetNow) {
      await pushFullStateToSheetNow(db);
    }
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      systemMessage: sysMsg,
      message: "System Message sent to all Party Users!",
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/party/system-message/delete", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const partyData = getPartySlice(db);
    const body = (req.body || {}) as { id?: string };
    const sysId = String(body.id || "").trim();
    if (!sysId) {
      res.status(400).json({ success: false, message: "System message ID is required." });
      return;
    }
    const before = (partyData.systemMessages || []).length;
    partyData.systemMessages = (partyData.systemMessages || []).filter((s) => s.id !== sysId);
    if (partyData.systemMessages.length === before) {
      res.status(404).json({ success: false, message: "System message not found." });
      return;
    }
    if (markSystemMessageDeletedTombstone) {
      markSystemMessageDeletedTombstone(db, sysId);
    }
    saveDatabase(db);

    for (const client of connectedClients) {
      if (client.partyId) {
        sendWs(client.ws, {
          type: "system_message_deleted",
          id: sysId,
        });
      }
    }

    if (pushFullStateToSheetNow) {
      await pushFullStateToSheetNow(db);
    }
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      message: "System message deleted for all users.",
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/party/report/action", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const partyData = getPartySlice(db);
    const body = (req.body || {}) as {
      reportId?: string;
      actionType?: PartyReportPenaltyType | "dismiss";
      duration?: string;
      customHours?: number;
      customDays?: number;
      reason?: string;
    };

    const reportId = String(body.reportId || "").trim();
    const report = (partyData.reports || []).find((r) => r.id === reportId);
    if (!report) {
      res.status(404).json({ success: false, message: "Report not found." });
      return;
    }

    const actionType = String(body.actionType || "dismiss").trim().toLowerCase();
    const reason = String(body.reason || "").trim().slice(0, 160) || report.reason;
    const nowIso = new Date().toISOString();

    if (actionType === "dismiss" || actionType === "none") {
      report.status = "dismissed";
      report.adminPenaltyType = "none";
      report.adminActionNote = reason;
      report.resolvedAtIso = nowIso;
      saveDatabase(db);
      if (pushFullStateToSheetNow) await pushFullStateToSheetNow(db);
      res.json({
        success: true,
        message: "Report dismissed.",
        adminData: buildAdminDashboardData(db),
      });
      return;
    }

    const parsedDur = resolveModerationDuration(
      String(body.duration || "24h"),
      body.customHours,
      body.customDays
    );
    if (!parsedDur.ok || parsedDur.isClear) {
      res.status(400).json({
        success: false,
        message: !parsedDur.ok ? parsedDur.error : "Select a valid ban duration.",
      });
      return;
    }

    const targetUser = partyData.users.find(
      (u) => u.partyId.toLowerCase() === report.targetPartyId.toLowerCase()
    );
    if (!targetUser) {
      res.status(404).json({ success: false, message: "Target user account not found." });
      return;
    }
    if (isOfficialPlatformId(targetUser.partyId)) {
      res.status(403).json({
        success: false,
        message: `Official Platform Admin ID (${OFFICIAL_PLATFORM_ADMIN_ID}) is protected and cannot be penalized.`,
      });
      return;
    }

    let actionSummary = "";
    if (actionType === "mic_ban") {
      targetUser.globalMicBannedUntilIso = parsedDur.untilIso;
      targetUser.globalMicBanReason = reason;
      for (const room of liveRooms.values()) {
        if (!room.isActive) continue;
        for (const s of room.seats) {
          if (s.occupantPartyId === targetUser.partyId) {
            s.isMutedByHost = true;
            s.isSelfMuted = true;
            s.isSpeaking = false;
          }
        }
        broadcastToRoom(room.roomId, { type: "webrtc_peer_left", partyId: targetUser.partyId });
      }
      sendToPartyUser(targetUser.partyId, {
        type: "user_moderation_updated",
        profile: targetUser,
      });
      sendToPartyUser(targetUser.partyId, {
        type: "error",
        message: `Admin banned your mic (${parsedDur.label}): ${reason}`,
      });
      const activeRoom = findLiveRoomOfUser(targetUser.partyId);
      if (activeRoom) broadcastRoomSnapshot(activeRoom);
      actionSummary = `Mic Ban (${parsedDur.label}) applied to ${targetUser.name}.`;
    } else if (actionType === "comment_ban") {
      targetUser.globalCommentMutedUntilIso = parsedDur.untilIso;
      targetUser.globalMuteReason = reason;
      sendToPartyUser(targetUser.partyId, {
        type: "user_moderation_updated",
        profile: targetUser,
      });
      const activeRoom = findLiveRoomOfUser(targetUser.partyId);
      if (activeRoom) broadcastRoomSnapshot(activeRoom);
      actionSummary = `Comment Ban (${parsedDur.label}) applied to ${targetUser.name}.`;
    } else if (actionType === "account_suspend") {
      targetUser.bannedUntilIso = parsedDur.untilIso;
      targetUser.banReason = reason;
      kickUserFromAllRooms(targetUser.partyId, reason);
      for (const room of liveRooms.values()) {
        if (room.hostPartyId === targetUser.partyId && room.isActive) {
          forceCloseRoom(room.roomId, "Room closed because host account was suspended.");
        }
      }
      actionSummary = `Account Suspended (${parsedDur.label}) for ${targetUser.name}.`;
    } else {
      res.status(400).json({ success: false, message: "Invalid moderation action type." });
      return;
    }

    targetUser.updatedAtIso = nowIso;
    targetUser.sheetSynced = false;
    report.status = "action_taken";
    report.adminPenaltyType = actionType as PartyReportPenaltyType;
    report.adminPenaltyDurationLabel = parsedDur.label;
    report.adminActionNote = reason;
    report.resolvedAtIso = nowIso;
    saveDatabase(db);

    if (pushFullStateToSheetNow) {
      await pushFullStateToSheetNow(db);
    }
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      message: actionSummary,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/party/report/delete", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const partyData = getPartySlice(db);
    const body = (req.body || {}) as { reportId?: string };
    const reportId = String(body.reportId || "").trim();
    if (!reportId) {
      res.status(400).json({ success: false, message: "Report ID is required." });
      return;
    }
    const before = (partyData.reports || []).length;
    partyData.reports = (partyData.reports || []).filter((r) => r.id !== reportId);
    if (partyData.reports.length === before) {
      res.status(404).json({ success: false, message: "Report not found." });
      return;
    }
    if (markReportDeletedTombstone) {
      markReportDeletedTombstone(db, reportId);
    }
    saveDatabase(db);
    if (pushFullStateToSheetNow) {
      await pushFullStateToSheetNow(db);
    }
    broadcastPortalUpdate?.(db);
    res.json({
      success: true,
      message: "Report deleted.",
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/party/user/country", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const partyData = getPartySlice(db);
    const body = (req.body || {}) as { partyId?: string; country?: string };
    const pid = String(body.partyId || "").trim().toLowerCase();
    const country = String(body.country || "").trim().slice(0, 40);
    const user = partyData.users.find((u) => u.partyId.toLowerCase() === pid);
    if (!user) {
      res.status(404).json({ success: false, message: "Party user not found." });
      return;
    }
    if (!country) {
      res.status(400).json({ success: false, message: "Please select a valid country." });
      return;
    }
    user.country = country;
    user.updatedAtIso = new Date().toISOString();
    user.sheetSynced = false;
    saveDatabase(db);

    const activeRoom = findLiveRoomOfUser(user.partyId);
    if (activeRoom) broadcastRoomSnapshot(activeRoom);

    if (pushFullStateToSheetNow) {
      await pushFullStateToSheetNow(db);
    }
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      message: `Country updated to ${country} for ${user.name} (${user.partyId}).`,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/party/user/level", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const partyData = getPartySlice(db);
    const body = (req.body || {}) as { partyId?: string; level?: number };
    const pid = normalizePartyIdInput(body.partyId);
    const rawLevel = Number(body.level);
    if (!Number.isFinite(rawLevel) || rawLevel < 1 || rawLevel > 120) {
      res.status(400).json({ success: false, message: "Enter a valid level between 1 and 120." });
      return;
    }
    const targetLevel = Math.max(1, Math.min(120, Math.round(rawLevel)));
    const user = partyData.users.find((u) => normalizePartyIdInput(u.partyId) === pid);
    if (!user) {
      res.status(404).json({ success: false, message: "Party user not found." });
      return;
    }
    user.xp = getXpThresholdForLevel(targetLevel);
    user.level = calculatePartyLevel(user.xp).level;
    user.updatedAtIso = new Date().toISOString();
    user.sheetSynced = false;
    saveDatabase(db);

    sendToPartyUser(user.partyId, {
      type: "user_moderation_updated",
      profile: enrichProfileForClient(db, user),
    });
    sendToPartyUser(user.partyId, {
      type: "info",
      message: `👑 Admin promoted your Party Level to Lv.${user.level}! New frames, vehicles & chat bubbles unlocked.`,
    });
    const activeRoom = findLiveRoomOfUser(user.partyId);
    if (activeRoom) {
      broadcastRoomSnapshot(activeRoom);
    }
    broadcastRoomsUpdated(db);

    if (pushFullStateToSheetNow) {
      await pushFullStateToSheetNow(db);
    }
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      message: `${user.name} (${user.partyId}) promoted to Lv.${user.level} (${user.xp.toLocaleString("en-IN")} XP).`,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/party/user/delete", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const body = (req.body || {}) as { partyId?: string };
    const result = deletePartyUserPermanently(db, String(body.partyId || ""), "Agency Admin");
    if (!result.ok) {
      res.status(result.status).json({ success: false, message: result.message });
      return;
    }
    if (pushFullStateToSheetNow) {
      await pushFullStateToSheetNow(db);
    }
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      message: `Account ${result.deletedUser.name} (${result.deletedUser.partyId}) permanently deleted.`,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/party/user/verified-badge", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const partyData = getPartySlice(db);
    const body = (req.body || {}) as {
      partyId?: string;
      color?: string | null;
      tag?: string;
    };
    const pid = normalizePartyIdInput(body.partyId);
    const user = partyData.users.find((u) => normalizePartyIdInput(u.partyId) === pid);
    if (!user) {
      res.status(404).json({ success: false, message: "Party user not found." });
      return;
    }
    const parsed = normalizeVerifiedBadgeInput(body.color, body.tag, "Agency Admin");
    if (!parsed.ok) {
      res.status(400).json({ success: false, message: parsed.message });
      return;
    }
    user.verifiedBadge = parsed.badge;
    user.updatedAtIso = new Date().toISOString();
    saveDatabase(db);

    sendToPartyUser(user.partyId, {
      type: "user_moderation_updated",
      profile: enrichProfileForClient(db, user),
    });
    sendToPartyUser(user.partyId, {
      type: "info",
      message: parsed.badge
        ? `Admin activated ${parsed.badge.color.toUpperCase()} V Badge with tag "${parsed.badge.tag}" on your account!`
        : "Your V Badge was deactivated by Admin.",
    });
    const activeRoom = findLiveRoomOfUser(user.partyId);
    if (activeRoom) {
      broadcastRoomSnapshot(activeRoom);
    }
    broadcastRoomsUpdated(db);
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      verifiedBadge: parsed.badge,
      message: parsed.badge
        ? `${parsed.badge.color.toUpperCase()} V Badge (${parsed.badge.tag}) activated on ${user.name} (${user.partyId}).`
        : `V Badge removed from ${user.name} (${user.partyId}).`,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/party/room/close", requireAdminAuth, async (req, res) => {
    const body = (req.body || {}) as { roomId?: string; reason?: string };
    const roomId = String(body.roomId || "").trim();
    const closed = forceCloseRoom(
      roomId,
      String(body.reason || "").trim() || "Room closed by Agency Admin."
    );
    if (!closed) {
      res.status(404).json({ success: false, message: "Active room not found." });
      return;
    }
    const freshDb = ensureDatabase();
    if (pushFullStateToSheetNow) {
      await pushFullStateToSheetNow(freshDb);
    }
    broadcastPortalUpdate?.(freshDb);
    res.json({
      success: true,
      message: `Party Room ${roomId} closed by Admin.`,
      adminData: buildAdminDashboardData(freshDb),
    });
  });

  app.post("/api/admin/party/platform-admins", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const partyData = getPartySlice(db);
    ensureOfficialPlatformAccount(db);
    const body = (req.body || {}) as { partyId?: string; action?: "add" | "remove" };
    const normPid = normalizePartyIdInput(body.partyId);
    const action = body.action === "remove" ? "remove" : "add";
    if (!normPid) {
      res.status(400).json({ success: false, message: "Valid Team Party ID (e.g. TP-501002 or 501002) is required." });
      return;
    }
    if (action === "remove" && isOfficialPlatformId(normPid)) {
      res.status(403).json({
        success: false,
        message: `Official Platform ID ${OFFICIAL_PLATFORM_ADMIN_ID} is permanently built-in and cannot be removed.`,
      });
      return;
    }
    const current = new Set(resolvePlatformAdminIds(partyData.platformAdminPartyIds));
    if (action === "add") {
      const targetUser = partyData.users.find(
        (u) => normalizePartyIdInput(u.partyId) === normPid
      );
      if (!targetUser) {
        res.status(404).json({
          success: false,
          message: `No registered Party user found with ID ${normPid}. Ask them to sign in once first.`,
        });
        return;
      }
      current.add(targetUser.partyId);
      sendToPartyUser(targetUser.partyId, {
        type: "user_moderation_updated",
        profile: enrichProfileForClient(db, targetUser),
      });
      sendToPartyUser(targetUser.partyId, {
        type: "info",
        message: `🛡️ You have been granted Platform Admin powers by TEAM PARTY Official Admin!`,
      });
    } else {
      current.delete(normPid);
      const targetUser = partyData.users.find(
        (u) => normalizePartyIdInput(u.partyId) === normPid
      );
      if (targetUser) {
        sendToPartyUser(targetUser.partyId, {
          type: "user_moderation_updated",
          profile: enrichProfileForClient(db, targetUser),
        });
      }
    }
    partyData.platformAdminPartyIds = resolvePlatformAdminIds(Array.from(current));
    saveDatabase(db);
    if (pushFullStateToSheetNow) {
      await pushFullStateToSheetNow(db);
    }
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      platformAdminPartyIds: partyData.platformAdminPartyIds,
      message:
        action === "add"
          ? `${normPid} added to Platform Admins!`
          : `${normPid} removed from Platform Admins.`,
      adminData: buildAdminDashboardData(db),
    });
  });

  /* ==================== IN-APP OFFICIAL / PLATFORM ADMIN CONSOLE API ==================== */

  function requirePartyPlatformAdmin(req: Request, res: Response): {
    db: StoredPortalDatabase;
    actor: PartyUserProfile;
  } | null {
    const db = ensureDatabase();
    ensureOfficialPlatformAccount(db);
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Please sign in first." });
      return null;
    }
    if (!isOfficialPlatformId(auth.user.partyId) && !isPartyPlatformAdmin(db, auth.user.partyId)) {
      res.status(403).json({
        success: false,
        message: "Restricted to Official Platform Admin (TP-501001) & listed Platform Admins.",
      });
      return null;
    }
    return { db, actor: auth.user };
  }

  function findAuthorizedAgentByCodeOrId(
    partyData: PartyDatabaseSlice,
    rawInput: string
  ): PartyUserProfile | undefined {
    const normalized = normalizeAgentCodeOrIdInput(rawInput);
    if (!normalized) return undefined;
    if (normalized.startsWith("AG-")) {
      const targetDigits = normalized.slice(3);
      return partyData.users.find((u) => {
        if ((u.agentLevel || 0) < 1) return false;
        const code = String(u.agentCode || generateAgentCodeFromPartyId(u.partyId)).toUpperCase();
        if (code === normalized) return true;
        const pidDigits = String(u.partyId || "").replace(/[^0-9]/g, "");
        return Boolean(targetDigits && pidDigits === targetDigits);
      });
    }
    const agentPid = normalizePartyIdInput(normalized);
    return partyData.users.find(
      (u) => normalizePartyIdInput(u.partyId) === agentPid && (u.agentLevel || 0) >= 1
    );
  }

  app.get("/api/party/agency", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    if (pruneExpiredHostAndAgencyRecords(db)) {
      saveDatabase(db);
    }
    const partyData = getPartySlice(db);
    const currencyConfig = getPartyCurrencyConfig(db);
    const me = auth.user;
    const todayKey = getPartyDailyDateKey();
    const rolling15dLabel = getRolling15dLabel(todayKey);
    const weekMeta = getWeeklyLiveRecordMeta();
    const weekKey = weekMeta.weekStartDateKey;
    const prevWeekKey = getPrevWeekStartDateKey(weekKey);
    const prevWeekLabel = getWeekLabelForStartKey(prevWeekKey);

    rolloverUserWeeklyRecords(me, weekKey, prevWeekKey, todayKey);
    const connectedAgentUser = me.connectedAgentPartyId
      ? partyData.users.find(
          (u) => u.partyId.toLowerCase() === me.connectedAgentPartyId!.toLowerCase()
        )
      : undefined;

    // Sync agent commission tier live from linked hosts' rolling last 15 days Diamonds
    if ((me.agentLevel || 0) >= 1) {
      const up = syncAgentAutoUpgradeTier(db, me, todayKey);
      if (up.upgraded || up.newLevel !== up.prevLevel) {
        saveDatabase(db);
      }
    }

    const agentTier = Math.max(0, Math.min(4, Math.round(me.agentLevel || 0)));
    const isAgent = agentTier >= 1;
    const agentCode = isAgent ? me.agentCode || generateAgentCodeFromPartyId(me.partyId) : "";
    if (isAgent && me.agentCode !== agentCode) {
      me.agentCode = agentCode;
      me.sheetSynced = false;
      saveDatabase(db);
    }

    // Only authorized Agents receive Agency Management roster & coin trade history
    const linkedHosts: PartyAgencyHostRecord[] = isAgent
      ? partyData.users
          .filter(
            (u) =>
              u.connectedAgentPartyId &&
              u.connectedAgentPartyId.toLowerCase() === me.partyId.toLowerCase()
          )
          .map((u) => {
            const liveRoom = findLiveRoomOfUser(u.partyId);
            const wkMins =
              u.weeklyLiveWeekKey === weekKey
                ? Math.max(0, Math.round(u.weeklyLiveMinutes || 0))
                : 0;
            const lwValid = u.lastWeekKey === prevWeekKey;
            const r15 = sumRolling15dStats(u.rolling15dStats, todayKey);
            return {
              partyId: u.partyId,
              name: u.name,
              dp: u.dp,
              level: calculatePartyLevel(u.xp).level,
              withdrawalDiamonds: Math.max(0, Math.round(u.withdrawalDiamonds || 0)),
              todayLiveMinutes:
                u.liveMinutesDateKey === todayKey
                  ? Math.max(0, Math.round(u.todayLiveMinutes || 0))
                  : 0,
              weeklyLiveMinutes: wkMins,
              weeklyDiamondsEarned:
                u.weeklyHostDiamondsWeekKey === weekKey
                  ? Math.max(0, Math.round(u.weeklyHostDiamonds || 0))
                  : 0,
              agentCommissionEarnedDiamonds:
                u.weeklyHostDiamondsWeekKey === weekKey
                  ? Math.max(0, Math.round(u.weeklyHostAgentCommissionDiamonds || 0))
                  : 0,
              lastWeekLiveMinutes: lwValid
                ? Math.max(0, Math.round(u.lastWeekLiveMinutes || 0))
                : 0,
              lastWeekDiamondsEarned: lwValid
                ? Math.max(0, Math.round(u.lastWeekHostDiamonds || 0))
                : 0,
              lastWeekAgentCommissionDiamonds: lwValid
                ? Math.max(0, Math.round(u.lastWeekHostAgentCommissionDiamonds || 0))
                : 0,
              rolling15dLiveMinutes: r15.liveMinutes,
              rolling15dDiamondsEarned: r15.diamonds,
              rolling15dAgentCommissionDiamonds: r15.commissionDiamonds,
              weeklyTaskCompleted: wkMins >= HOST_WEEKLY_TASK_TARGET_MINUTES,
              weeklyTaskClaimed: u.claimedWeeklyTaskWeekKey === weekKey,
              isOnline: Boolean(liveRoom) || hasActiveSocketForParty(u.partyId),
              isLiveNow: Boolean(liveRoom && liveRoom.hostPartyId === u.partyId),
            };
          })
          .sort(
            (a, b) =>
              (b.rolling15dDiamondsEarned || 0) - (a.rolling15dDiamondsEarned || 0) ||
              (b.rolling15dLiveMinutes || 0) - (a.rolling15dLiveMinutes || 0)
          )
      : [];

    const rolling15dTotalDiamonds = linkedHosts.reduce(
      (sum, h) => sum + (h.rolling15dDiamondsEarned || 0),
      0
    );
    const rolling15dTotalMinutes = linkedHosts.reduce(
      (sum, h) => sum + (h.rolling15dLiveMinutes || 0),
      0
    );
    const autoUpgradeInfo = isAgent
      ? computeAgentTierFor15dDiamonds(rolling15dTotalDiamonds)
      : undefined;
    const agentCommissionPct = autoUpgradeInfo
      ? autoUpgradeInfo.ratePct
      : agentTier > 0
        ? getAgentCommissionPctForLevel(agentTier)
        : 0;

    // Host Weekly Task Center info (stays strictly WEEKLY Mon-Sun IST)
    const myWeeklyMins =
      me.weeklyLiveWeekKey === weekKey ? Math.max(0, Math.round(me.weeklyLiveMinutes || 0)) : 0;
    const isTaskEligible = Boolean(me.connectedAgentPartyId);
    const taskCompleted = myWeeklyMins >= HOST_WEEKLY_TASK_TARGET_MINUTES;
    const taskClaimed = me.claimedWeeklyTaskWeekKey === weekKey;

    const agentCoinTrades: PartyCoinTradeRecord[] = isAgent
      ? (partyData.coinTrades || [])
          .filter((t) => t.agentPartyId.toLowerCase() === me.partyId.toLowerCase())
          .slice(0, 30)
      : [];

    res.json({
      success: true,
      agentProgramEnabled: currencyConfig.agentProgramEnabled,
      currencyConfig,
      profile: enrichProfileForClient(db, me),
      connectedAgent: connectedAgentUser ? buildPublicUserCard(connectedAgentUser, me, db) : null,
      agentTier: autoUpgradeInfo ? autoUpgradeInfo.level : agentTier,
      agentCode: isAgent ? agentCode : undefined,
      agentCommissionPct,
      agentEarningsDiamonds: isAgent ? Math.max(0, Math.round(me.agentEarningsDiamonds || 0)) : 0,
      presentWeekKey: weekKey,
      presentWeekLabel: weekMeta.weekLabel,
      lastWeekKey: prevWeekKey,
      lastWeekLabel: prevWeekLabel,
      rolling15dLabel,
      rolling15dTotalDiamonds,
      rolling15dTotalMinutes,
      autoUpgradeInfo,
      weeklyTaskInfo: {
        eligible: isTaskEligible,
        weekKey,
        weekLabel: weekMeta.weekLabel,
        targetMinutes: HOST_WEEKLY_TASK_TARGET_MINUTES,
        rewardDiamonds: HOST_WEEKLY_TASK_REWARD_DIAMONDS,
        progressMinutes: myWeeklyMins,
        completed: taskCompleted,
        claimed: taskClaimed,
        canClaim: isTaskEligible && taskCompleted && !taskClaimed,
      },
      linkedHosts,
      agentCoinTrades,
      diamondConversionConfig: {
        hostPct: PARTY_WALLET_CONFIG.hostDiamondToCoinPct,
        agentPct: PARTY_WALLET_CONFIG.agentDiamondToCoinPct,
        minDiamonds: PARTY_WALLET_CONFIG.minDiamondConvert,
        minAgentCoinSell: PARTY_WALLET_CONFIG.minAgentCoinSell,
      },
    });
  });

  app.post("/api/party/agency/claim-weekly-task", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const user = auth.user;
    if (!user.connectedAgentPartyId) {
      res.status(403).json({
        success: false,
        message: "Join an Agency first to unlock the Host Weekly Task Center.",
      });
      return;
    }
    const weekMeta = getWeeklyLiveRecordMeta();
    const weekKey = weekMeta.weekStartDateKey;
    const prevWeekKey = getPrevWeekStartDateKey(weekKey);
    rolloverUserWeeklyRecords(user, weekKey, prevWeekKey);

    const mins =
      user.weeklyLiveWeekKey === weekKey ? Math.max(0, Math.round(user.weeklyLiveMinutes || 0)) : 0;
    if (mins < HOST_WEEKLY_TASK_TARGET_MINUTES) {
      const remain = HOST_WEEKLY_TASK_TARGET_MINUTES - mins;
      res.status(400).json({
        success: false,
        message: `Complete ${HOST_WEEKLY_TASK_TARGET_MINUTES / 60} hours live this week first (${remain} min remaining).`,
      });
      return;
    }
    if (user.claimedWeeklyTaskWeekKey === weekKey) {
      res.status(400).json({
        success: false,
        message: "You have already claimed this week's 3,000 Royal Diamonds reward.",
      });
      return;
    }

    const wallet = ensureUserWalletFields(user);
    const reward = HOST_WEEKLY_TASK_REWARD_DIAMONDS;
    user.withdrawalDiamonds = wallet.withdrawalDiamonds + reward;
    user.claimedWeeklyTaskWeekKey = weekKey;
    appendUserWalletTx(user, {
      currency: "diamonds",
      type: "weekly_task_reward",
      amount: reward,
      balanceAfter: user.withdrawalDiamonds,
      note: `Host Weekly Task Reward (8h live · ${weekMeta.weekLabel})`,
    });
    user.updatedAtIso = new Date().toISOString();
    user.sheetSynced = false;
    saveDatabase(db);

    const enriched = enrichProfileForClient(db, user);
    emitWalletUpdateToUser(db, user);
    sendToPartyUser(user.partyId, { type: "profile_updated", profile: enriched });
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      rewardDiamonds: reward,
      walletCoins: user.walletCoins,
      withdrawalDiamonds: user.withdrawalDiamonds,
      walletTransactions: user.walletTransactions || [],
      profile: enriched,
      message: `Claimed +${reward.toLocaleString("en-IN")} Royal Diamonds for completing 8 hours live this week!`,
    });
  });

  app.post("/api/party/agency/bind", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const partyData = getPartySlice(db);
    const body = (req.body || {}) as { agentPartyId?: string; agentCode?: string };
    const rawCode = String(body.agentCode || body.agentPartyId || "").trim();
    if (!rawCode) {
      res.status(400).json({ success: false, message: "Enter a valid Agent Code (e.g. AG-501002)." });
      return;
    }
    const agentUser = findAuthorizedAgentByCodeOrId(partyData, rawCode);
    if (!agentUser) {
      res.status(404).json({
        success: false,
        message: "No authorized Agent found for this Agent Code or Party ID.",
      });
      return;
    }
    if (agentUser.partyId.toLowerCase() === auth.user.partyId.toLowerCase()) {
      res.status(400).json({ success: false, message: "You cannot bind yourself as your own Agent." });
      return;
    }
    auth.user.connectedAgentPartyId = agentUser.partyId;
    auth.user.updatedAtIso = new Date().toISOString();
    auth.user.sheetSynced = false;
    saveDatabase(db);
    const enrichedMe = enrichProfileForClient(db, auth.user);
    sendToPartyUser(auth.user.partyId, { type: "profile_updated", profile: enrichedMe });
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      connectedAgent: buildPublicUserCard(agentUser, auth.user, db),
      profile: enrichedMe,
      message: `Joined Agency: ${agentUser.name} (${agentUser.agentCode || generateAgentCodeFromPartyId(agentUser.partyId)})!`,
    });
  });

  app.get("/api/party/agency/lookup-buyer", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    if ((auth.user.agentLevel || 0) < 1) {
      res.status(403).json({
        success: false,
        message: "Coin Trading buyer lookup is restricted to authorized Agents.",
      });
      return;
    }
    const rawPid = String(req.query.partyId || "").trim();
    const normPid = normalizePartyIdInput(rawPid);
    if (!normPid) {
      res.status(400).json({ success: false, message: "Enter a valid Buyer Party ID." });
      return;
    }
    const partyData = getPartySlice(db);
    const buyer = partyData.users.find((u) => normalizePartyIdInput(u.partyId) === normPid);
    if (!buyer) {
      res.status(404).json({ success: false, message: `No user found with ID ${normPid}.` });
      return;
    }
    if (isTimeRestrictionActive(buyer.bannedUntilIso)) {
      res.status(403).json({ success: false, isSuspended: true, message: "This account is suspended." });
      return;
    }
    if (buyer.partyId.toLowerCase() === auth.user.partyId.toLowerCase()) {
      res.status(400).json({ success: false, message: "You cannot sell Coins to your own account." });
      return;
    }
    res.json({
      success: true,
      buyer: buildPublicUserCard(buyer, auth.user, db),
    });
  });

  app.post("/api/party/agency/convert-diamonds", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const user = auth.user;
    const body = (req.body || {}) as { diamonds?: number };
    const diamonds = Math.floor(Number(body.diamonds || 0));
    if (!Number.isFinite(diamonds) || diamonds < PARTY_WALLET_CONFIG.minDiamondConvert) {
      res.status(400).json({
        success: false,
        message: `Minimum conversion is ${PARTY_WALLET_CONFIG.minDiamondConvert.toLocaleString("en-IN")} Royal Diamonds.`,
      });
      return;
    }
    const wallet = ensureUserWalletFields(user);
    if (wallet.withdrawalDiamonds < diamonds) {
      res.status(400).json({
        success: false,
        message: `Insufficient Royal Diamonds (Available: ${wallet.withdrawalDiamonds.toLocaleString("en-IN")}).`,
      });
      return;
    }
    const isAgent = (user.agentLevel || 0) >= 1;
    const conv = computeDiamondToCoinConversion(diamonds, isAgent);
    if (conv.coinsOut <= 0) {
      res.status(400).json({ success: false, message: "Conversion amount too small." });
      return;
    }

    user.withdrawalDiamonds = wallet.withdrawalDiamonds - diamonds;
    user.walletCoins = wallet.walletCoins + conv.coinsOut;
    const pctText = `${Math.round(conv.ratePct * 100)}% ${isAgent ? "Agent" : "Host"} Rate`;
    appendUserWalletTx(user, {
      currency: "diamonds",
      type: "diamond_to_coin",
      amount: -diamonds,
      balanceAfter: user.withdrawalDiamonds,
      note: `Converted to ${conv.coinsOut.toLocaleString("en-IN")} Coins (${pctText})`,
    });
    appendUserWalletTx(user, {
      currency: "coins",
      type: "diamond_to_coin",
      amount: conv.coinsOut,
      balanceAfter: user.walletCoins,
      note: `From ${diamonds.toLocaleString("en-IN")} Diamonds (${pctText})`,
    });
    user.updatedAtIso = new Date().toISOString();
    user.sheetSynced = false;
    saveDatabase(db);

    const enriched = enrichProfileForClient(db, user);
    emitWalletUpdateToUser(db, user);
    sendToPartyUser(user.partyId, { type: "profile_updated", profile: enriched });
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      diamondsConverted: diamonds,
      coinsCredited: conv.coinsOut,
      ratePct: conv.ratePct,
      walletCoins: user.walletCoins,
      withdrawalDiamonds: user.withdrawalDiamonds,
      walletTransactions: user.walletTransactions || [],
      profile: enriched,
      message: `Converted ${diamonds.toLocaleString("en-IN")} Diamonds → +${conv.coinsOut.toLocaleString("en-IN")} Udan Coins (${pctText})!`,
    });
  });

  app.post("/api/party/agency/sell-coins", (req, res) => {
    const db = ensureDatabase();
    const auth = resolvePartyAuth(req, db);
    if (!auth) {
      res.status(401).json({ success: false, authRequired: true, message: "Sign in required." });
      return;
    }
    const agent = auth.user;
    if ((agent.agentLevel || 0) < 1) {
      res.status(403).json({
        success: false,
        message: "Instant Coin Trading is restricted to authorized Agents.",
      });
      return;
    }
    const partyData = getPartySlice(db);
    const body = (req.body || {}) as {
      buyerPartyId?: string;
      coins?: number;
      note?: string;
    };
    const buyerPid = normalizePartyIdInput(body.buyerPartyId);
    const coins = Math.floor(Number(body.coins || 0));
    if (!buyerPid) {
      res.status(400).json({ success: false, message: "Enter a valid Buyer Party ID." });
      return;
    }
    if (!Number.isFinite(coins) || coins < PARTY_WALLET_CONFIG.minAgentCoinSell) {
      res.status(400).json({
        success: false,
        message: `Minimum Coin transfer is ${PARTY_WALLET_CONFIG.minAgentCoinSell.toLocaleString("en-IN")} Udan Coins.`,
      });
      return;
    }
    const buyer = partyData.users.find((u) => normalizePartyIdInput(u.partyId) === buyerPid);
    if (!buyer) {
      res.status(404).json({ success: false, message: `No user found with ID ${buyerPid}.` });
      return;
    }
    if (isTimeRestrictionActive(buyer.bannedUntilIso)) {
      res.status(403).json({ success: false, isSuspended: true, message: "Cannot transfer coins to a suspended account." });
      return;
    }
    if (buyer.partyId.toLowerCase() === agent.partyId.toLowerCase()) {
      res.status(400).json({ success: false, message: "You cannot sell Coins to yourself." });
      return;
    }

    const agentWallet = ensureUserWalletFields(agent);
    if (agentWallet.walletCoins < coins) {
      res.status(400).json({
        success: false,
        message: `Insufficient Udan Coins (Available: ${agentWallet.walletCoins.toLocaleString("en-IN")}). Convert Diamonds first.`,
      });
      return;
    }
    const buyerWallet = ensureUserWalletFields(buyer);
    const nowIso = new Date().toISOString();
    const cleanNote = String(body.note || "").trim().slice(0, 80);

    agent.walletCoins = agentWallet.walletCoins - coins;
    buyer.walletCoins = buyerWallet.walletCoins + coins;

    appendUserWalletTx(agent, {
      currency: "coins",
      type: "coin_trade_out",
      amount: -coins,
      balanceAfter: agent.walletCoins,
      note: cleanNote ? `Coin Trade to ${buyer.name} · ${cleanNote}` : `Instant Coin Sale to ${buyer.name}`,
      counterpartyPartyId: buyer.partyId,
      counterpartyName: buyer.name,
    });
    appendUserWalletTx(buyer, {
      currency: "coins",
      type: "coin_trade_in",
      amount: coins,
      balanceAfter: buyer.walletCoins,
      note: cleanNote ? `From Agent ${agent.name} · ${cleanNote}` : `Instant Coins from Agent ${agent.name}`,
      counterpartyPartyId: agent.partyId,
      counterpartyName: agent.name,
    });

    const tradeRecord: PartyCoinTradeRecord = {
      tradeId: `TRD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      agentPartyId: agent.partyId,
      agentName: agent.name,
      buyerPartyId: buyer.partyId,
      buyerName: buyer.name,
      coins,
      note: cleanNote,
      createdAtIso: nowIso,
    };
    partyData.coinTrades = [tradeRecord, ...(partyData.coinTrades || [])].slice(0, 150);

    agent.updatedAtIso = nowIso;
    agent.sheetSynced = false;
    buyer.updatedAtIso = nowIso;
    buyer.sheetSynced = false;

    pushNotificationToUser(db, buyer, {
      type: "system",
      fromPartyId: agent.partyId,
      fromName: agent.name,
      fromDp: agent.dp,
      fromLevel: calculatePartyLevel(agent.xp).level,
      message: `Received +${coins.toLocaleString("en-IN")} Udan Coins instantly from Official Agent ${agent.name} (${agent.agentCode || generateAgentCodeFromPartyId(agent.partyId)}).`,
    });

    saveDatabase(db);
    const enrichedAgent = enrichProfileForClient(db, agent);
    emitWalletUpdateToUser(db, agent);
    emitWalletUpdateToUser(db, buyer);
    sendToPartyUser(agent.partyId, { type: "profile_updated", profile: enrichedAgent });
    sendToPartyUser(buyer.partyId, { type: "profile_updated", profile: enrichProfileForClient(db, buyer) });
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(db);

    res.json({
      success: true,
      trade: tradeRecord,
      walletCoins: agent.walletCoins,
      withdrawalDiamonds: agent.withdrawalDiamonds,
      walletTransactions: agent.walletTransactions || [],
      profile: enrichedAgent,
      message: `Sent ${coins.toLocaleString("en-IN")} Udan Coins instantly to ${buyer.name} (${buyer.partyId})!`,
    });
  });

  app.get("/api/party/platform-admin/overview", (req, res) => {
    const ctx = requirePartyPlatformAdmin(req, res);
    if (!ctx) return;
    const partyData = getPartySlice(ctx.db);
    res.json({
      success: true,
      platformAdminPartyIds: resolvePlatformAdminIds(partyData.platformAdminPartyIds),
      users: partyData.users.map((u) => enrichProfileForClient(ctx.db, u)),
      activeRooms: getActivePartyRoomSummaries(ctx.db),
      reports: partyData.reports || [],
      systemMessages: partyData.systemMessages || [],
      serviceSettings: getPartyServiceSettings(ctx.db),
      currencyConfig: getPartyCurrencyConfig(ctx.db),
      platformProfitSummary: getPartyProfitSummary(ctx.db),
      rechargeOrders: partyData.rechargeOrders || [],
      withdrawalRequests: partyData.withdrawalRequests || [],
    });
  });

  app.post("/api/party/platform-admin/user/ban", async (req, res) => {
    const ctx = requirePartyPlatformAdmin(req, res);
    if (!ctx) return;
    const partyData = getPartySlice(ctx.db);
    const body = (req.body || {}) as {
      partyId?: string;
      duration?: string;
      customHours?: number;
      customDays?: number;
      reason?: string;
    };
    const pid = normalizePartyIdInput(body.partyId);
    const user = partyData.users.find((u) => normalizePartyIdInput(u.partyId) === pid);
    if (!user) {
      res.status(404).json({ success: false, message: "Party user not found." });
      return;
    }
    if (isOfficialPlatformId(user.partyId)) {
      res.status(403).json({
        success: false,
        message: `Official Platform ID (${OFFICIAL_PLATFORM_ADMIN_ID}) is permanently protected.`,
      });
      return;
    }
    const parsedDur = resolveModerationDuration(
      String(body.duration || ""),
      body.customHours,
      body.customDays
    );
    if (!parsedDur.ok) {
      res.status(400).json({ success: false, message: parsedDur.error });
      return;
    }
    const reason = String(body.reason || "").trim().slice(0, 160);
    if (!parsedDur.isClear && reason.length < 3) {
      res.status(400).json({ success: false, message: "Suspend reason (min 3 chars) is required." });
      return;
    }
    if (parsedDur.isClear) {
      user.bannedUntilIso = "";
      user.banReason = "";
    } else {
      user.bannedUntilIso = parsedDur.untilIso;
      user.banReason = reason;
    }
    user.updatedAtIso = new Date().toISOString();
    user.sheetSynced = false;
    saveDatabase(ctx.db);
    if (isTimeRestrictionActive(user.bannedUntilIso)) {
      kickUserFromAllRooms(user.partyId, user.banReason || "Account suspended by Platform Admin.");
      for (const rm of liveRooms.values()) {
        if (rm.hostPartyId === user.partyId && rm.isActive) {
          forceCloseRoom(rm.roomId, "Room closed because host account was suspended.");
        }
      }
    } else {
      sendToPartyUser(user.partyId, {
        type: "user_moderation_updated",
        profile: enrichProfileForClient(ctx.db, user),
      });
    }
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(ctx.db);
    res.json({
      success: true,
      message: parsedDur.isClear
        ? `Suspension lifted for ${user.name} (${user.partyId}).`
        : `${user.name} (${user.partyId}) suspended (${parsedDur.label}).`,
    });
  });

  app.post("/api/party/platform-admin/user/mic-ban", async (req, res) => {
    const ctx = requirePartyPlatformAdmin(req, res);
    if (!ctx) return;
    const partyData = getPartySlice(ctx.db);
    const body = (req.body || {}) as {
      partyId?: string;
      duration?: string;
      customHours?: number;
      customDays?: number;
      reason?: string;
    };
    const pid = normalizePartyIdInput(body.partyId);
    const user = partyData.users.find((u) => normalizePartyIdInput(u.partyId) === pid);
    if (!user) {
      res.status(404).json({ success: false, message: "Party user not found." });
      return;
    }
    if (isOfficialPlatformId(user.partyId)) {
      res.status(403).json({
        success: false,
        message: `Official Platform ID (${OFFICIAL_PLATFORM_ADMIN_ID}) cannot be mic-banned.`,
      });
      return;
    }
    const parsedDur = resolveModerationDuration(
      String(body.duration || ""),
      body.customHours,
      body.customDays
    );
    if (!parsedDur.ok) {
      res.status(400).json({ success: false, message: parsedDur.error });
      return;
    }
    const reason = String(body.reason || "").trim().slice(0, 160);
    if (parsedDur.isClear) {
      user.globalMicBannedUntilIso = "";
      user.globalMicBanReason = "";
      for (const rm of liveRooms.values()) {
        if (!rm.isActive) continue;
        for (const s of rm.seats) {
          if (s.occupantPartyId === user.partyId) s.isMutedByHost = false;
        }
      }
    } else {
      user.globalMicBannedUntilIso = parsedDur.untilIso;
      user.globalMicBanReason = reason || `Mic banned (${parsedDur.label}) by Platform Admin.`;
      for (const rm of liveRooms.values()) {
        if (!rm.isActive) continue;
        for (const s of rm.seats) {
          if (s.occupantPartyId === user.partyId) {
            s.isMutedByHost = true;
            s.isSelfMuted = true;
            s.isSpeaking = false;
          }
        }
        broadcastToRoom(rm.roomId, { type: "webrtc_peer_left", partyId: user.partyId });
      }
    }
    user.updatedAtIso = new Date().toISOString();
    user.sheetSynced = false;
    saveDatabase(ctx.db);
    sendToPartyUser(user.partyId, {
      type: "user_moderation_updated",
      profile: enrichProfileForClient(ctx.db, user),
    });
    const activeRoom = findLiveRoomOfUser(user.partyId);
    if (activeRoom) broadcastRoomSnapshot(activeRoom);
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(ctx.db);
    res.json({
      success: true,
      message: parsedDur.isClear
        ? `Mic ban lifted for ${user.name}.`
        : `${user.name} mic banned (${parsedDur.label}).`,
    });
  });

  app.post("/api/party/platform-admin/user/mute", async (req, res) => {
    const ctx = requirePartyPlatformAdmin(req, res);
    if (!ctx) return;
    const partyData = getPartySlice(ctx.db);
    const body = (req.body || {}) as {
      partyId?: string;
      duration?: string;
      customHours?: number;
      customDays?: number;
      reason?: string;
    };
    const pid = normalizePartyIdInput(body.partyId);
    const user = partyData.users.find((u) => normalizePartyIdInput(u.partyId) === pid);
    if (!user) {
      res.status(404).json({ success: false, message: "Party user not found." });
      return;
    }
    if (isOfficialPlatformId(user.partyId)) {
      res.status(403).json({
        success: false,
        message: `Official Platform ID (${OFFICIAL_PLATFORM_ADMIN_ID}) cannot be muted.`,
      });
      return;
    }
    const parsedDur = resolveModerationDuration(
      String(body.duration || ""),
      body.customHours,
      body.customDays
    );
    if (!parsedDur.ok) {
      res.status(400).json({ success: false, message: parsedDur.error });
      return;
    }
    const reason = String(body.reason || "").trim().slice(0, 140);
    if (parsedDur.isClear) {
      user.globalCommentMutedUntilIso = "";
      user.globalMuteReason = "";
    } else {
      user.globalCommentMutedUntilIso = parsedDur.untilIso;
      user.globalMuteReason = reason || `Comment banned (${parsedDur.label}) by Platform Admin.`;
    }
    user.updatedAtIso = new Date().toISOString();
    user.sheetSynced = false;
    saveDatabase(ctx.db);
    sendToPartyUser(user.partyId, {
      type: "user_moderation_updated",
      profile: enrichProfileForClient(ctx.db, user),
    });
    const activeRoom = findLiveRoomOfUser(user.partyId);
    if (activeRoom) broadcastRoomSnapshot(activeRoom);
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(ctx.db);
    res.json({
      success: true,
      message: parsedDur.isClear
        ? `Comment mute removed for ${user.name}.`
        : `${user.name} comment banned (${parsedDur.label}).`,
    });
  });

  app.post("/api/party/platform-admin/room/close", async (req, res) => {
    const ctx = requirePartyPlatformAdmin(req, res);
    if (!ctx) return;
    const body = (req.body || {}) as { roomId?: string; reason?: string };
    const roomId = String(body.roomId || "").trim();
    const closed = forceCloseRoom(
      roomId,
      String(body.reason || "").trim() || `Room closed by Platform Admin (${ctx.actor.partyId}).`
    );
    if (!closed) {
      res.status(404).json({ success: false, message: "Active room not found." });
      return;
    }
    const freshDb = ensureDatabase();
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(freshDb);
    res.json({ success: true, message: `Party Room ${roomId} closed by Platform Admin.` });
  });

  app.post("/api/party/platform-admin/system-message", async (req, res) => {
    const ctx = requirePartyPlatformAdmin(req, res);
    if (!ctx) return;
    const partyData = getPartySlice(ctx.db);
    const body = (req.body || {}) as {
      title?: string;
      message?: string;
      priority?: "normal" | "important" | "urgent";
    };
    const title = String(body.title || "").trim().slice(0, 80) || "TEAM PARTY Official Notice";
    const message = String(body.message || "").trim().slice(0, 600);
    if (message.length < 3) {
      res.status(400).json({ success: false, message: "Enter at least 3 characters." });
      return;
    }
    const priority: "normal" | "important" | "urgent" =
      body.priority === "urgent" || body.priority === "important" ? body.priority : "important";
    const sysMsg: PartySystemMessage = {
      id: `SYS-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      title,
      message,
      priority,
      createdAtIso: new Date().toISOString(),
    };
    partyData.systemMessages = [sysMsg, ...(partyData.systemMessages || [])].slice(0, 100);
    saveDatabase(ctx.db);
    for (const client of connectedClients) {
      if (client.partyId) {
        sendWs(client.ws, { type: "system_message_created", systemMessage: sysMsg });
      }
    }
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(ctx.db);
    res.json({
      success: true,
      systemMessage: sysMsg,
      message: "System broadcast delivered to all users!",
    });
  });

  app.post("/api/party/platform-admin/report/action", async (req, res) => {
    const ctx = requirePartyPlatformAdmin(req, res);
    if (!ctx) return;
    const partyData = getPartySlice(ctx.db);
    const body = (req.body || {}) as {
      reportId?: string;
      actionType?: PartyReportPenaltyType | "dismiss";
      duration?: string;
      customHours?: number;
      customDays?: number;
      reason?: string;
    };
    const report = (partyData.reports || []).find((r) => r.id === String(body.reportId || "").trim());
    if (!report) {
      res.status(404).json({ success: false, message: "Report not found." });
      return;
    }
    const actionType = String(body.actionType || "dismiss").trim().toLowerCase();
    const reason = String(body.reason || "").trim().slice(0, 160) || report.reason;
    const nowIso = new Date().toISOString();
    if (actionType === "dismiss" || actionType === "none") {
      report.status = "dismissed";
      report.adminPenaltyType = "none";
      report.adminActionNote = reason;
      report.resolvedAtIso = nowIso;
      saveDatabase(ctx.db);
      schedulePartySheetPush(false);
      res.json({ success: true, message: "Report dismissed." });
      return;
    }
    const targetUser = partyData.users.find(
      (u) => u.partyId.toLowerCase() === report.targetPartyId.toLowerCase()
    );
    if (!targetUser) {
      res.status(404).json({ success: false, message: "Target user not found." });
      return;
    }
    if (isOfficialPlatformId(targetUser.partyId)) {
      res.status(403).json({
        success: false,
        message: `Official Platform ID (${OFFICIAL_PLATFORM_ADMIN_ID}) is protected.`,
      });
      return;
    }
    const parsedDur = resolveModerationDuration(
      String(body.duration || "24h"),
      body.customHours,
      body.customDays
    );
    if (!parsedDur.ok || parsedDur.isClear) {
      res.status(400).json({
        success: false,
        message: !parsedDur.ok ? parsedDur.error : "Select valid duration.",
      });
      return;
    }
    if (actionType === "mic_ban") {
      targetUser.globalMicBannedUntilIso = parsedDur.untilIso;
      targetUser.globalMicBanReason = reason;
      for (const rm of liveRooms.values()) {
        if (!rm.isActive) continue;
        for (const s of rm.seats) {
          if (s.occupantPartyId === targetUser.partyId) {
            s.isMutedByHost = true;
            s.isSelfMuted = true;
            s.isSpeaking = false;
          }
        }
        broadcastToRoom(rm.roomId, { type: "webrtc_peer_left", partyId: targetUser.partyId });
      }
      sendToPartyUser(targetUser.partyId, {
        type: "user_moderation_updated",
        profile: enrichProfileForClient(ctx.db, targetUser),
      });
      const activeRoom = findLiveRoomOfUser(targetUser.partyId);
      if (activeRoom) broadcastRoomSnapshot(activeRoom);
    } else if (actionType === "comment_ban") {
      targetUser.globalCommentMutedUntilIso = parsedDur.untilIso;
      targetUser.globalMuteReason = reason;
      sendToPartyUser(targetUser.partyId, {
        type: "user_moderation_updated",
        profile: enrichProfileForClient(ctx.db, targetUser),
      });
      const activeRoom = findLiveRoomOfUser(targetUser.partyId);
      if (activeRoom) broadcastRoomSnapshot(activeRoom);
    } else if (actionType === "account_suspend") {
      targetUser.bannedUntilIso = parsedDur.untilIso;
      targetUser.banReason = reason;
      kickUserFromAllRooms(targetUser.partyId, reason);
      for (const rm of liveRooms.values()) {
        if (rm.hostPartyId === targetUser.partyId && rm.isActive) {
          forceCloseRoom(rm.roomId, "Room closed because host account was suspended.");
        }
      }
    }
    targetUser.updatedAtIso = nowIso;
    targetUser.sheetSynced = false;
    report.status = "action_taken";
    report.adminPenaltyType = actionType as PartyReportPenaltyType;
    report.adminPenaltyDurationLabel = parsedDur.label;
    report.adminActionNote = reason;
    report.resolvedAtIso = nowIso;
    saveDatabase(ctx.db);
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(ctx.db);
    res.json({ success: true, message: `Action applied to ${targetUser.name} (${parsedDur.label}).` });
  });

  app.post("/api/party/platform-admin/admins", async (req, res) => {
    const ctx = requirePartyPlatformAdmin(req, res);
    if (!ctx) return;
    if (!isOfficialPlatformId(ctx.actor.partyId)) {
      res.status(403).json({
        success: false,
        message: `Only Official Platform ID (${OFFICIAL_PLATFORM_ADMIN_ID}) can manage Platform Admins in-app.`,
      });
      return;
    }
    const partyData = getPartySlice(ctx.db);
    const body = (req.body || {}) as { partyId?: string; action?: "add" | "remove" };
    const normPid = normalizePartyIdInput(body.partyId);
    const action = body.action === "remove" ? "remove" : "add";
    if (!normPid) {
      res.status(400).json({ success: false, message: "Enter a valid Team Party ID." });
      return;
    }
    if (action === "remove" && isOfficialPlatformId(normPid)) {
      res.status(403).json({
        success: false,
        message: `${OFFICIAL_PLATFORM_ADMIN_ID} is permanently built-in.`,
      });
      return;
    }
    const current = new Set(resolvePlatformAdminIds(partyData.platformAdminPartyIds));
    if (action === "add") {
      const targetUser = partyData.users.find((u) => normalizePartyIdInput(u.partyId) === normPid);
      if (!targetUser) {
        res.status(404).json({ success: false, message: `Party ID ${normPid} not found.` });
        return;
      }
      current.add(targetUser.partyId);
      sendToPartyUser(targetUser.partyId, {
        type: "user_moderation_updated",
        profile: enrichProfileForClient(ctx.db, targetUser),
      });
    } else {
      current.delete(normPid);
      const targetUser = partyData.users.find((u) => normalizePartyIdInput(u.partyId) === normPid);
      if (targetUser) {
        sendToPartyUser(targetUser.partyId, {
          type: "user_moderation_updated",
          profile: enrichProfileForClient(ctx.db, targetUser),
        });
      }
    }
    partyData.platformAdminPartyIds = resolvePlatformAdminIds(Array.from(current));
    saveDatabase(ctx.db);
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(ctx.db);
    res.json({
      success: true,
      platformAdminPartyIds: partyData.platformAdminPartyIds,
      message:
        action === "add"
          ? `${normPid} added as Platform Admin!`
          : `${normPid} removed from Platform Admins.`,
    });
  });

  app.post("/api/party/platform-admin/user/level", async (req, res) => {
    const ctx = requirePartyPlatformAdmin(req, res);
    if (!ctx) return;
    const partyData = getPartySlice(ctx.db);
    const body = (req.body || {}) as { partyId?: string; level?: number };
    const pid = normalizePartyIdInput(body.partyId);
    const rawLevel = Number(body.level);
    if (!Number.isFinite(rawLevel) || rawLevel < 1 || rawLevel > 120) {
      res.status(400).json({ success: false, message: "Enter a valid level between 1 and 120." });
      return;
    }
    const targetLevel = Math.max(1, Math.min(120, Math.round(rawLevel)));
    const user = partyData.users.find((u) => normalizePartyIdInput(u.partyId) === pid);
    if (!user) {
      res.status(404).json({ success: false, message: "Party user not found." });
      return;
    }
    user.xp = getXpThresholdForLevel(targetLevel);
    user.level = calculatePartyLevel(user.xp).level;
    user.updatedAtIso = new Date().toISOString();
    user.sheetSynced = false;
    saveDatabase(ctx.db);

    sendToPartyUser(user.partyId, {
      type: "user_moderation_updated",
      profile: enrichProfileForClient(ctx.db, user),
    });
    if (user.partyId !== ctx.actor.partyId) {
      sendToPartyUser(user.partyId, {
        type: "info",
        message: `👑 Platform Admin (${ctx.actor.partyId}) updated your Party Level to Lv.${user.level}!`,
      });
    }
    const activeRoom = findLiveRoomOfUser(user.partyId);
    if (activeRoom) {
      broadcastRoomSnapshot(activeRoom);
    }
    broadcastRoomsUpdated(ctx.db);
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(ctx.db);

    res.json({
      success: true,
      level: user.level,
      xp: user.xp,
      message: `${user.name} (${user.partyId}) set to Lv.${user.level}!`,
    });
  });

  app.post("/api/party/platform-admin/user/verified-badge", async (req, res) => {
    const ctx = requirePartyPlatformAdmin(req, res);
    if (!ctx) return;
    const partyData = getPartySlice(ctx.db);
    const body = (req.body || {}) as {
      partyId?: string;
      color?: string | null;
      tag?: string;
    };
    const pid = normalizePartyIdInput(body.partyId);
    const user = partyData.users.find((u) => normalizePartyIdInput(u.partyId) === pid);
    if (!user) {
      res.status(404).json({ success: false, message: "Party user not found." });
      return;
    }
    const parsed = normalizeVerifiedBadgeInput(body.color, body.tag, ctx.actor.partyId);
    if (!parsed.ok) {
      res.status(400).json({ success: false, message: parsed.message });
      return;
    }
    user.verifiedBadge = parsed.badge;
    user.updatedAtIso = new Date().toISOString();
    saveDatabase(ctx.db);

    sendToPartyUser(user.partyId, {
      type: "user_moderation_updated",
      profile: enrichProfileForClient(ctx.db, user),
    });
    if (user.partyId !== ctx.actor.partyId) {
      sendToPartyUser(user.partyId, {
        type: "info",
        message: parsed.badge
          ? `Platform Admin (${ctx.actor.partyId}) activated ${parsed.badge.color.toUpperCase()} V Badge with tag "${parsed.badge.tag}" on your account!`
          : `Platform Admin (${ctx.actor.partyId}) deactivated your V Badge.`,
      });
    }
    const activeRoom = findLiveRoomOfUser(user.partyId);
    if (activeRoom) {
      broadcastRoomSnapshot(activeRoom);
    }
    broadcastRoomsUpdated(ctx.db);
    broadcastPortalUpdate?.(ctx.db);

    res.json({
      success: true,
      verifiedBadge: parsed.badge,
      message: parsed.badge
        ? `${parsed.badge.color.toUpperCase()} V Badge (${parsed.badge.tag}) activated on ${user.name} (${user.partyId})!`
        : `V Badge removed from ${user.name} (${user.partyId}).`,
    });
  });

  app.post("/api/party/platform-admin/user/delete", async (req, res) => {
    const ctx = requirePartyPlatformAdmin(req, res);
    if (!ctx) return;
    const body = (req.body || {}) as { partyId?: string };
    const result = deletePartyUserPermanently(
      ctx.db,
      String(body.partyId || ""),
      `Platform Admin (${ctx.actor.partyId})`,
      ctx.actor.partyId
    );
    if (!result.ok) {
      res.status(result.status).json({ success: false, message: result.message });
      return;
    }
    if (pushFullStateToSheetNow) {
      await pushFullStateToSheetNow(ctx.db);
    } else {
      schedulePartySheetPush(true);
    }
    broadcastPortalUpdate?.(ctx.db);
    res.json({
      success: true,
      message: `Account ${result.deletedUser.name} (${result.deletedUser.partyId}) permanently deleted.`,
    });
  });

  app.post("/api/party/platform-admin/services", async (req, res) => {
    const ctx = requirePartyPlatformAdmin(req, res);
    if (!ctx) return;
    const partyData = getPartySlice(ctx.db);
    const body = (req.body || {}) as Partial<PartyServiceSettings>;
    const current = getPartyServiceSettings(ctx.db);
    const next: PartyServiceSettings = {
      walletServiceEnabled:
        typeof body.walletServiceEnabled === "boolean"
          ? body.walletServiceEnabled
          : current.walletServiceEnabled,
      giftingServiceEnabled:
        typeof body.giftingServiceEnabled === "boolean"
          ? body.giftingServiceEnabled
          : current.giftingServiceEnabled,
      gameWalletServiceEnabled:
        typeof body.gameWalletServiceEnabled === "boolean"
          ? body.gameWalletServiceEnabled
          : current.gameWalletServiceEnabled,
    };
    partyData.serviceSettings = next;
    saveDatabase(ctx.db);
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(ctx.db);

    for (const c of connectedClients) {
      if (c.partyId && c.ws.readyState === WebSocket.OPEN) {
        sendWs(c.ws, { type: "service_settings_updated", serviceSettings: next });
      }
    }

    res.json({
      success: true,
      serviceSettings: next,
      message: "Service switches updated.",
    });
  });

  app.post("/api/party/platform-admin/currency", async (req, res) => {
    const ctx = requirePartyPlatformAdmin(req, res);
    if (!ctx) return;
    const partyData = getPartySlice(ctx.db);
    const current = getPartyCurrencyConfig(ctx.db);
    const body = (req.body || {}) as Partial<PartyCurrencyConfig>;
    const nextCoinInr =
      typeof body.coinInrPer1000 === "number" && Number.isFinite(body.coinInrPer1000) && body.coinInrPer1000 > 0
        ? Math.min(100000, Math.max(1, Math.round(body.coinInrPer1000 * 100) / 100))
        : current.coinInrPer1000;
    const nextDiamondInr =
      typeof body.diamondInrPer1000 === "number" &&
      Number.isFinite(body.diamondInrPer1000) &&
      body.diamondInrPer1000 > 0
        ? Math.min(100000, Math.max(1, Math.round(body.diamondInrPer1000 * 100) / 100))
        : current.diamondInrPer1000;
    const nextAgentEnabled =
      typeof body.agentProgramEnabled === "boolean"
        ? body.agentProgramEnabled
        : current.agentProgramEnabled;

    const nextConfig: PartyCurrencyConfig = {
      coinInrPer1000: nextCoinInr,
      diamondInrPer1000: nextDiamondInr,
      agentProgramEnabled: nextAgentEnabled,
    };
    partyData.currencyConfig = nextConfig;
    saveDatabase(ctx.db);
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(ctx.db);

    for (const c of connectedClients) {
      if (c.partyId && c.ws.readyState === WebSocket.OPEN) {
        sendWs(c.ws, { type: "currency_config_updated", currencyConfig: nextConfig });
      }
    }

    res.json({
      success: true,
      currencyConfig: nextConfig,
      message: `Currency rates saved: 1,000 Coins = ₹${nextCoinInr} · 1,000 Diamonds = ₹${nextDiamondInr} · Agent Program ${nextAgentEnabled ? "ON" : "Paused"}.`,
    });
  });

  app.post("/api/party/platform-admin/agent/set", async (req, res) => {
    const ctx = requirePartyPlatformAdmin(req, res);
    if (!ctx) return;
    const partyData = getPartySlice(ctx.db);
    const body = (req.body || {}) as {
      partyId?: string;
      agentLevel?: number;
      hostPartyId?: string;
      agentPartyId?: string;
    };

    const nowIso = new Date().toISOString();
    if (body.hostPartyId) {
      const hostPid = normalizePartyIdInput(body.hostPartyId);
      const hostUser = partyData.users.find((u) => normalizePartyIdInput(u.partyId) === hostPid);
      if (!hostUser) {
        res.status(404).json({ success: false, message: "Host Party ID not found." });
        return;
      }
      const rawAgentPid = String(body.agentPartyId || "").trim();
      if (!rawAgentPid) {
        hostUser.connectedAgentPartyId = "";
        hostUser.updatedAtIso = nowIso;
        hostUser.sheetSynced = false;
        saveDatabase(ctx.db);
        const enriched = enrichProfileForClient(ctx.db, hostUser);
        sendToPartyUser(hostUser.partyId, { type: "profile_updated", profile: enriched });
        res.json({
          success: true,
          user: enriched,
          message: `Unbound Agent from ${hostUser.name} (${hostUser.partyId}).`,
        });
        return;
      }
      const agentUser = findAuthorizedAgentByCodeOrId(partyData, rawAgentPid);
      if (!agentUser || (agentUser.agentLevel || 0) < 1) {
        res.status(400).json({
          success: false,
          message: "Selected Agent ID/Code does not have an active Agent Tier (Lv.1-4).",
        });
        return;
      }
      if (agentUser.partyId.toLowerCase() === hostUser.partyId.toLowerCase()) {
        res.status(400).json({ success: false, message: "Host cannot be their own Agent." });
        return;
      }
      hostUser.connectedAgentPartyId = agentUser.partyId;
      hostUser.updatedAtIso = nowIso;
      hostUser.sheetSynced = false;
      saveDatabase(ctx.db);
      const enriched = enrichProfileForClient(ctx.db, hostUser);
      sendToPartyUser(hostUser.partyId, { type: "profile_updated", profile: enriched });
      schedulePartySheetPush(false);
      broadcastPortalUpdate?.(ctx.db);
      res.json({
        success: true,
        user: enriched,
        message: `Bound Host ${hostUser.name} to Agent ${agentUser.name} (${agentUser.agentCode || agentUser.partyId})!`,
      });
      return;
    }

    const pid = normalizePartyIdInput(body.partyId);
    const target = partyData.users.find((u) => normalizePartyIdInput(u.partyId) === pid);
    if (!target) {
      res.status(404).json({ success: false, message: "Party user not found." });
      return;
    }
    const rawRequestedLv = Math.max(0, Math.min(4, Math.round(Number(body.agentLevel ?? 1))));
    const prevLv = Math.max(0, Math.round(target.agentLevel || 0));
    // Fixed 4% (Lv.1) start on every new agency creation! Higher tiers auto-upgrade live by rolling last 15 days host income.
    const nextLv = rawRequestedLv === 0 ? 0 : prevLv < 1 ? 1 : rawRequestedLv;
    target.agentLevel = nextLv;
    target.agentCommissionPct = getAgentCommissionPctForLevel(nextLv);
    target.agentCode = nextLv >= 1 ? target.agentCode || generateAgentCodeFromPartyId(target.partyId) : "";
    target.updatedAtIso = nowIso;
    target.sheetSynced = false;
    if (nextLv >= 1 && prevLv >= 1) {
      syncAgentAutoUpgradeTier(ctx.db, target, getPartyDailyDateKey());
    }
    saveDatabase(ctx.db);
    const enriched = enrichProfileForClient(ctx.db, target);
    sendToPartyUser(target.partyId, { type: "profile_updated", profile: enriched });
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(ctx.db);
    res.json({
      success: true,
      user: enriched,
      message:
        nextLv === 0
          ? `Removed Agent status from ${target.name} (${target.partyId}).`
          : prevLv < 1
            ? `Created Agency for ${target.name} (${target.partyId}) at fixed 4% (Lv.1) · Code: ${target.agentCode}. Auto-upgrades by rolling last 15 days host income!`
            : `Updated ${target.name} (${target.partyId}) to Agent Lv.${target.agentLevel} (${Math.round((target.agentCommissionPct || 0.04) * 100)}%) · Code: ${target.agentCode}.`,
    });
  });

  app.post("/api/party/platform-admin/wallet/adjust", async (req, res) => {
    const ctx = requirePartyPlatformAdmin(req, res);
    if (!ctx) return;
    const partyData = getPartySlice(ctx.db);
    const body = (req.body || {}) as {
      partyId?: string;
      coinsDelta?: number;
      diamondsDelta?: number;
      note?: string;
    };
    const pid = normalizePartyIdInput(body.partyId);
    const target = partyData.users.find((u) => normalizePartyIdInput(u.partyId) === pid);
    if (!target) {
      res.status(404).json({ success: false, message: "Party user not found." });
      return;
    }
    const coinsDelta = Math.round(Number(body.coinsDelta || 0));
    const diamondsDelta = Math.round(Number(body.diamondsDelta || 0));
    if (coinsDelta === 0 && diamondsDelta === 0) {
      res.status(400).json({ success: false, message: "Enter a non-zero Coins or Diamonds adjustment." });
      return;
    }

    const wallet = ensureUserWalletFields(target);
    const customNote = String(body.note || "").trim().slice(0, 100);
    if (coinsDelta !== 0) {
      target.walletCoins = Math.max(0, wallet.walletCoins + coinsDelta);
      appendUserWalletTx(target, {
        currency: "coins",
        type: "admin_adjust",
        amount: coinsDelta,
        balanceAfter: target.walletCoins,
        note: customNote || `Admin adjustment by ${ctx.actor.partyId}`,
      });
    }
    if (diamondsDelta !== 0) {
      target.withdrawalDiamonds = Math.max(0, wallet.withdrawalDiamonds + diamondsDelta);
      appendUserWalletTx(target, {
        currency: "diamonds",
        type: "admin_adjust",
        amount: diamondsDelta,
        balanceAfter: target.withdrawalDiamonds,
        note: customNote || `Admin adjustment by ${ctx.actor.partyId}`,
      });
    }
    target.updatedAtIso = new Date().toISOString();
    target.sheetSynced = false;
    saveDatabase(ctx.db);
    emitWalletUpdateToUser(ctx.db, target);
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(ctx.db);

    res.json({
      success: true,
      user: enrichProfileForClient(ctx.db, target),
      message: `Updated ${target.name} (${target.partyId}) Wallet: ${target.walletCoins?.toLocaleString("en-IN")} Coins · ${target.withdrawalDiamonds?.toLocaleString("en-IN")} Diamonds.`,
    });
  });

  app.post("/api/party/platform-admin/withdrawals/action", async (req, res) => {
    const ctx = requirePartyPlatformAdmin(req, res);
    if (!ctx) return;
    const partyData = getPartySlice(ctx.db);
    const body = (req.body || {}) as {
      requestId?: string;
      status?: PartyWithdrawalStatus;
      adminNote?: string;
      payoutRef?: string;
    };
    const requestId = String(body.requestId || "").trim();
    const nextStatus: PartyWithdrawalStatus =
      body.status === "PAID" || body.status === "APPROVED" || body.status === "REJECTED"
        ? body.status
        : "APPROVED";
    const rec = (partyData.withdrawalRequests || []).find((w) => w.requestId === requestId);
    if (!rec) {
      res.status(404).json({ success: false, message: "Withdrawal request not found." });
      return;
    }
    if (rec.status === "PAID" || rec.status === "REJECTED") {
      res.status(400).json({ success: false, message: `Request is already ${rec.status}.` });
      return;
    }

    const nowIso = new Date().toISOString();
    const payoutRef = String(body.payoutRef || "").trim().slice(0, 80);
    rec.status = nextStatus;
    rec.processedAtIso = nowIso;
    if (payoutRef) {
      rec.payoutRef = payoutRef;
    }
    rec.adminNote =
      String(body.adminNote || "").trim().slice(0, 140) ||
      (payoutRef
        ? `Payout ${nextStatus} · Ref ${payoutRef}`
        : `Marked ${nextStatus} by Admin (${ctx.actor.partyId}).`);

    const user = partyData.users.find((u) => u.partyId.toLowerCase() === rec.partyId.toLowerCase());
    if (user && nextStatus === "REJECTED") {
      const wallet = ensureUserWalletFields(user);
      user.withdrawalDiamonds = wallet.withdrawalDiamonds + rec.diamonds;
      appendUserWalletTx(user, {
        currency: "diamonds",
        type: "withdrawal_refund",
        amount: rec.diamonds,
        balanceAfter: user.withdrawalDiamonds,
        note: `Withdrawal ${rec.requestId} refunded (${rec.adminNote})`,
      });
      user.updatedAtIso = nowIso;
      user.sheetSynced = false;
      emitWalletUpdateToUser(ctx.db, user);
      sendToPartyUser(user.partyId, {
        type: "profile_updated",
        profile: enrichProfileForClient(ctx.db, user),
      });
    }

    if (user) {
      const actorLevel = calculatePartyLevel(ctx.actor.xp).level;
      pushNotificationToUser(ctx.db, user, {
        type: "system",
        fromPartyId: ctx.actor.partyId,
        fromName: ctx.actor.name,
        fromDp: ctx.actor.dp,
        fromLevel: actorLevel,
        message:
          nextStatus === "PAID"
            ? `Diamond Withdrawal ${rec.requestId} (${rec.diamonds.toLocaleString("en-IN")} Diamonds) has been PAID${rec.payoutRef ? ` · Ref: ${rec.payoutRef}` : ""}.`
            : nextStatus === "REJECTED"
              ? `Diamond Withdrawal ${rec.requestId} was rejected & ${rec.diamonds.toLocaleString("en-IN")} Diamonds refunded. ${rec.adminNote}`
              : `Diamond Withdrawal ${rec.requestId} has been APPROVED for Mon/Wed payout processing.`,
      });
    }

    saveDatabase(ctx.db);
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(ctx.db);

    res.json({
      success: true,
      request: rec,
      message: `Withdrawal ${rec.requestId} marked ${nextStatus}.`,
    });
  });

  app.post("/api/party/platform-admin/recharge-orders/action", async (req, res) => {
    const ctx = requirePartyPlatformAdmin(req, res);
    if (!ctx) return;
    const partyData = getPartySlice(ctx.db);
    const body = (req.body || {}) as {
      orderId?: string;
      status?: Exclude<PartyRechargeOrderStatus, "PENDING">;
      adminNote?: string;
    };
    const orderId = String(body.orderId || "").trim();
    const nextStatus: Exclude<PartyRechargeOrderStatus, "PENDING"> =
      body.status === "REJECTED" ? "REJECTED" : "APPROVED";
    const order = (partyData.rechargeOrders || []).find((o) => o.orderId === orderId);
    if (!order) {
      res.status(404).json({ success: false, message: "Recharge order not found." });
      return;
    }
    if (order.status !== "PENDING") {
      res.status(400).json({ success: false, message: `Order ${order.orderId} is already ${order.status}.` });
      return;
    }

    const user = partyData.users.find(
      (u) => u.partyId.toLowerCase() === order.partyId.toLowerCase()
    );
    if (!user) {
      res.status(404).json({ success: false, message: `Creator ${order.partyId} not found.` });
      return;
    }

    const nowIso = new Date().toISOString();
    order.status = nextStatus;
    order.processedAtIso = nowIso;
    order.adminNote =
      String(body.adminNote || "").trim().slice(0, 140) ||
      (nextStatus === "APPROVED"
        ? `UTR verified & ${order.coins.toLocaleString("en-IN")} Coins credited by ${ctx.actor.partyId}.`
        : `UTR verification failed (${ctx.actor.partyId}).`);

    if (nextStatus === "APPROVED") {
      const wallet = ensureUserWalletFields(user);
      user.walletCoins = wallet.walletCoins + order.coins;
      appendUserWalletTx(user, {
        currency: "coins",
        type: "admin_adjust",
        amount: order.coins,
        balanceAfter: user.walletCoins,
        note: `Recharge ${order.orderId} (${order.packTitle}) · UTR ${order.utrRef}`,
      });
      user.updatedAtIso = nowIso;
      user.sheetSynced = false;
      emitWalletUpdateToUser(ctx.db, user);
      sendToPartyUser(user.partyId, {
        type: "profile_updated",
        profile: enrichProfileForClient(ctx.db, user),
      });
    }

    const actorLevel = calculatePartyLevel(ctx.actor.xp).level;
    pushNotificationToUser(ctx.db, user, {
      type: "system",
      fromPartyId: ctx.actor.partyId,
      fromName: ctx.actor.name,
      fromDp: ctx.actor.dp,
      fromLevel: actorLevel,
      message:
        nextStatus === "APPROVED"
          ? `Recharge Approved! +${order.coins.toLocaleString("en-IN")} Udan Coins credited to your Wallet (UTR: ${order.utrRef}).`
          : `Recharge Order ${order.orderId} (UTR: ${order.utrRef}) was rejected: ${order.adminNote}`,
    });

    saveDatabase(ctx.db);
    schedulePartySheetPush(false);
    broadcastPortalUpdate?.(ctx.db);

    res.json({
      success: true,
      order,
      message:
        nextStatus === "APPROVED"
          ? `Approved ${order.orderId} and credited +${order.coins.toLocaleString("en-IN")} Coins to ${user.name} (${user.partyId}).`
          : `Rejected Recharge Order ${order.orderId}.`,
    });
  });

  /* ==================== WEBSOCKET REAL-TIME + WEBRTC SIGNALING ==================== */

  const wss = new WebSocketServer({ noServer: true });

  httpServer.on("upgrade", (req, socket, head) => {
    try {
      const urlObj = new URL(req.url || "/", "http://localhost");
      if (urlObj.pathname !== "/ws/party") {
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on("connection", (ws: WebSocket, req: http.IncomingMessage) => {
    const client: PartySocketClient = {
      ws,
      partyId: "",
      roomId: null,
      lastChatAtMs: 0,
    };
    connectedClients.add(client);

    // Optional cookie auth on upgrade
    const cookies = parseCookies(req.headers.cookie);
    if (cookies[PARTY_COOKIE_NAME]) {
      const verified = verifyPartySessionToken(cookies[PARTY_COOKIE_NAME]);
      if (verified) {
        client.partyId = verified.partyId;
        markPartyUserOnline(ensureDatabase(), verified.partyId);
      }
    }

    ws.on("message", async (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }
      const type = String(msg.type || "");
      let db = ensureDatabase();
      let partyData = getPartySlice(db);

      if (type === "ping") {
        sendWs(ws, { type: "pong" });
        return;
      }

      if (type === "auth") {
        const token = String(msg.token || "").trim();
        const verified = verifyPartySessionToken(token);
        if (!verified) {
          sendWs(ws, { type: "auth_error", message: "Session expired. Please sign in with Google." });
          return;
        }
        let user = partyData.users.find(
          (u) => u.partyId.toLowerCase() === verified.partyId.toLowerCase()
        );
        if (!user && ensureInitialSheetHydrated && !db.sheetSyncSnapshot?.initialized) {
          await ensureInitialSheetHydrated();
          db = ensureDatabase();
          partyData = getPartySlice(db);
          user = partyData.users.find(
            (u) => u.partyId.toLowerCase() === verified.partyId.toLowerCase()
          );
        }
        if (!user) {
          sendWs(ws, { type: "auth_error", message: "User profile not found." });
          return;
        }
        if (isTimeRestrictionActive(user.bannedUntilIso)) {
          sendWs(ws, {
            type: "banned",
            reason: user.banReason || "Your account is suspended.",
            untilIso: user.bannedUntilIso,
          });
          return;
        }
        client.partyId = user.partyId;
        markPartyUserOnline(db, user.partyId);
        sendWs(ws, { type: "auth_ok", partyId: user.partyId });
        return;
      }

      if (!client.partyId) {
        sendWs(ws, { type: "error", message: "Authenticate first." });
        return;
      }

      const actor = partyData.users.find((u) => u.partyId === client.partyId);
      if (!actor) {
        sendWs(ws, { type: "error", message: "Profile not found." });
        return;
      }
      if (isTimeRestrictionActive(actor.bannedUntilIso)) {
        removeUserFromRoom(client, actor.banReason || "Your account is suspended.");
        sendWs(ws, {
          type: "banned",
          reason: actor.banReason || "Your account is suspended.",
          untilIso: actor.bannedUntilIso,
        });
        return;
      }

      if (type === "join_room") {
        const roomId = String(msg.roomId || "").trim();
        const pin = String(msg.pin || "").trim();
        const room = liveRooms.get(roomId);
        if (!room || !room.isActive) {
          sendWs(ws, { type: "join_error", message: "This Party Room is closed or does not exist." });
          return;
        }
        const host = partyData.users.find((u) => u.partyId === room.hostPartyId);
        if (host && isBlacklistedEitherWay(actor, host)) {
          sendWs(ws, {
            type: "join_error",
            message: "You cannot enter this room due to blacklist settings.",
          });
          return;
        }
        if (room.isLocked && room.hostPartyId !== actor.partyId) {
          if (!pin) {
            sendWs(ws, { type: "pin_required", roomId: room.roomId, title: room.title });
            return;
          }
          if (!verifyRoomPin(pin, room.pinHash)) {
            sendWs(ws, { type: "join_error", pinInvalid: true, message: "Incorrect Room PIN. Please try again." });
            return;
          }
        }

        const prevGrace = clearPendingRoomGrace(actor.partyId);
        if (prevGrace && prevGrace.roomId !== room.roomId) {
          finalizeUserDepartureFromRoom(actor.partyId, prevGrace.roomId);
        }

        if (client.roomId && client.roomId !== roomId) {
          removeUserFromRoom(client);
        }

        client.roomId = room.roomId;
        const alreadyIn = room.viewers.has(actor.partyId);
        room.viewers.add(actor.partyId);

        // Restore seat + Mic ON/OFF state if reconnecting within the 45s grace window
        const actorMicBanned = isTimeRestrictionActive(actor.globalMicBannedUntilIso);
        if (
          prevGrace &&
          prevGrace.roomId === room.roomId &&
          prevGrace.seatIndex !== null &&
          prevGrace.seatIndex >= 0 &&
          prevGrace.seatIndex < room.seats.length
        ) {
          const prevSeat = room.seats[prevGrace.seatIndex];
          if (!prevSeat.occupantPartyId) {
            prevSeat.occupantPartyId = actor.partyId;
            prevSeat.isMutedByHost = actorMicBanned ? true : prevGrace.isMutedByHost;
            prevSeat.isSelfMuted = actorMicBanned ? true : prevGrace.isSelfMuted;
            prevSeat.isSpeaking = false;
          } else if (prevSeat.occupantPartyId === actor.partyId && actorMicBanned) {
            prevSeat.isMutedByHost = true;
            prevSeat.isSelfMuted = true;
            prevSeat.isSpeaking = false;
          }
        }

        // If host joins/rejoins, place them back on Throne Seat 0 automatically if vacant
        if (room.hostPartyId === actor.partyId && !room.seats[0].occupantPartyId) {
          room.seats[0].occupantPartyId = actor.partyId;
        }

        sendWs(ws, {
          type: "room_joined",
          room: buildRoomSnapshot(room, db, actor),
        });

        // Notify peers in room so WebRTC audio tracks immediately re-negotiate on mobile reconnect
        for (const peer of connectedClients) {
          if (peer !== client && peer.roomId === room.roomId && peer.ws.readyState === WebSocket.OPEN) {
            sendWs(peer.ws, {
              type: "webrtc_peer_ready",
              fromPartyId: actor.partyId,
            });
          }
        }

        if (!alreadyIn) {
          const levelMeta = calculatePartyLevel(actor.xp);
          const entryBadge = getPartyEntryBadge(levelMeta.level, actor.equippedEntryBadgeId);
          const chatBubble = getPartyChatBubble(levelMeta.level, actor.equippedChatBubbleId);
          appendRoomMessage(room, {
            id: `ENT-${crypto.randomBytes(4).toString("hex")}`,
            roomId: room.roomId,
            type: "entry",
            senderPartyId: actor.partyId,
            senderName: actor.name,
            senderDp: actor.dp,
            senderLevel: levelMeta.level,
            senderCountry: actor.country,
            senderIsHost: actor.partyId === room.hostPartyId,
            senderIsRoomAdmin: room.roomAdmins.has(actor.partyId),
            senderIsOfficialAdmin: isOfficialPlatformId(actor.partyId),
            senderIsPlatformAdmin: isPartyPlatformAdmin(db, actor.partyId),
            senderVerifiedBadge: actor.verifiedBadge || null,
            entryBadgeTitle: entryBadge.title,
            entryBadgeId: entryBadge.id,
            senderChatBubbleId: chatBubble.id,
            text: `${entryBadge.icon} [${entryBadge.vehicleName} · ${entryBadge.domeLabel}] entered the Party Room!`,
            createdAtIso: new Date().toISOString(),
          });
        }
        broadcastRoomSnapshot(room);
        broadcastRoomsUpdated(db);
        return;
      }

      if (type === "leave_room") {
        clearPendingRoomGrace(actor.partyId);
        removeUserFromRoom(client);
        return;
      }

      // Respond to a Host Seat Invite (works even if invitee was still in Lobby!)
      if (type === "seat_invite_respond") {
        const inviteId = String(msg.inviteId || "").trim();
        const accept = Boolean(msg.accept);
        const pending = activeSeatInvites.get(inviteId);
        if (!pending || pending.targetPartyId !== actor.partyId) {
          sendWs(ws, { type: "error", message: "This seat invitation has expired." });
          return;
        }
        activeSeatInvites.delete(inviteId);
        const targetRoom = liveRooms.get(pending.invite.roomId);
        if (!targetRoom || !targetRoom.isActive) {
          sendWs(ws, { type: "error", message: "That Party Room is already closed." });
          return;
        }
        if (!accept) {
          sendToPartyUser(pending.inviterPartyId, {
            type: "info",
            message: `${actor.name} declined your Crown Seat invitation.`,
          });
          sendWs(ws, { type: "info", message: "Invitation declined." });
          return;
        }

        // Join room automatically if invitee wasn't already inside (bypass PIN since Host invited!)
        if (client.roomId && client.roomId !== targetRoom.roomId) {
          removeUserFromRoom(client);
        }
        client.roomId = targetRoom.roomId;
        targetRoom.viewers.add(actor.partyId);

        // Pick requested seat if open, else first open seat 1..N-1
        let chosenSeat =
          pending.invite.seatIndex >= 1 &&
          pending.invite.seatIndex < targetRoom.seats.length &&
          !targetRoom.seats[pending.invite.seatIndex].occupantPartyId
            ? targetRoom.seats[pending.invite.seatIndex]
            : targetRoom.seats.find((s) => s.seatIndex >= 1 && !s.occupantPartyId);

        if (!chosenSeat) {
          sendWs(ws, {
            type: "room_joined",
            room: buildRoomSnapshot(targetRoom, db, actor),
          });
          sendWs(ws, { type: "error", message: "All Crown Seats are currently full. You joined as audience." });
          broadcastRoomSnapshot(targetRoom);
          return;
        }

        // Clear any prior seat of this actor
        for (const s of targetRoom.seats) {
          if (s.occupantPartyId === actor.partyId) {
            s.occupantPartyId = null;
            s.isSpeaking = false;
            s.isMutedByHost = false;
            s.isSelfMuted = true;
          }
        }
        // Keep chosenSeat.isLocked intact so invited speakers can sit on LOCKED seats
        // without opening the seat to uninvited users!
        const actorMicBanned = isTimeRestrictionActive(actor.globalMicBannedUntilIso);
        chosenSeat.occupantPartyId = actor.partyId;
        chosenSeat.isMutedByHost = actorMicBanned;
        chosenSeat.isSelfMuted = actorMicBanned ? true : Boolean(msg.muted);
        chosenSeat.isSpeaking = false;
        targetRoom.seatRequests = targetRoom.seatRequests.filter(
          (r) => r.partyId.toLowerCase() !== actor.partyId.toLowerCase()
        );
        if (actorMicBanned) {
          sendWs(ws, {
            type: "error",
            message: `Your mic is banned by Admin (${formatRemainingRestriction(actor.globalMicBannedUntilIso)}).`,
          });
        }

        sendWs(ws, {
          type: "room_joined",
          room: buildRoomSnapshot(targetRoom, db, actor),
        });
        appendRoomMessage(targetRoom, {
          id: `INV-${crypto.randomBytes(4).toString("hex")}`,
          roomId: targetRoom.roomId,
          type: "system",
          senderPartyId: actor.partyId,
          senderName: actor.name,
          senderDp: actor.dp,
          senderLevel: calculatePartyLevel(actor.xp).level,
          senderCountry: actor.country,
          text: `👑 ${actor.name} accepted the invite and joined Crown Seat #${chosenSeat.seatIndex}!`,
          createdAtIso: new Date().toISOString(),
        });
        sendToPartyUser(pending.inviterPartyId, {
          type: "info",
          message: `${actor.name} accepted your invite and took Seat #${chosenSeat.seatIndex}!`,
        });
        broadcastRoomSnapshot(targetRoom);
        broadcastRoomsUpdated(db);
        return;
      }

      // ===== Global Server-Authoritative Private Ludo Room Code Handlers (Cross-Room Multiplayer) =====
      const settlePrivateLudoPot = (tbl: PrivateLudoTable, latestDb: StoredPortalDatabase) => {
        const g = tbl.game;
        if (g.phase !== "finished" || g.payoutSettled) return;
        const pot = Math.max(0, Math.round(g.potCredits || 0));
        g.payoutSettled = true;
        g.payoutWinnerCredits = pot;
        if (pot <= 0 || !g.winnerPartyId) return;
        const winnerPlayer = g.players.find((p) => p.partyId === g.winnerPartyId);
        if (!winnerPlayer || winnerPlayer.isBot) return;
        const winnerUser = getPartySlice(latestDb).users.find(
          (u) => u.partyId.toLowerCase() === winnerPlayer.partyId.toLowerCase()
        );
        if (winnerUser && adjustPartySlotCredits) {
          const credited = adjustPartySlotCredits(latestDb, winnerUser, pot);
          if (credited.ok) {
            appendUserWalletTx(winnerUser, {
              currency: "coins",
              type: "game_win",
              amount: pot,
              balanceAfter: credited.credits,
              note: `Ludo Match Win (+${pot.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.coinName})`,
            });
            saveDatabase(latestDb);
            emitWalletUpdateToUser(latestDb, winnerUser, { wonCredits: pot });
          }
        }
      };

      const schedulePrivateLudoBotTurn = (code: string) => {
        clearPrivateLudoTimer(code);
        const tbl = privateLudoTables.get(code);
        if (!tbl || tbl.game.phase !== "playing") return;
        const turnPlayer = tbl.game.players[tbl.game.turnIndex];
        if (!turnPlayer?.isBot) return;
        tbl.timer = setTimeout(() => {
          const live = privateLudoTables.get(code);
          if (!live || live.game.phase !== "playing") return;
          const activeBot = live.game.players[live.game.turnIndex];
          if (!activeBot?.isBot) return;
          if (!live.game.hasRolled) {
            const rolled = crypto.randomInt(1, 7);
            const rollRes = applyLudoDiceRoll(live.game, rolled);
            live.game = rollRes.nextState;
            broadcastPrivateLudoTable(
              live,
              live.game.players.map((p) => p.partyId)
            );
            schedulePrivateLudoBotTurn(code);
            return;
          }
          const pick = chooseSmartBotTokenIndex(live.game);
          const moveRes = applyLudoTokenMove(live.game, pick);
          if (moveRes.ok) {
            live.game = moveRes.nextState;
            if (live.game.phase === "finished") {
              settlePrivateLudoPot(live, ensureDatabase());
            }
            broadcastPrivateLudoTable(
              live,
              live.game.players.map((p) => p.partyId)
            );
            schedulePrivateLudoBotTurn(code);
          }
        }, !tbl.game.hasRolled ? 780 : 650);
      };

      if (type === "ludo_code_create") {
        const prevCode = userToLudoCode.get(actor.partyId);
        if (prevCode) {
          const prevTbl = privateLudoTables.get(prevCode);
          if (prevTbl && prevTbl.game.phase === "lobby") {
            const idx = prevTbl.game.players.findIndex((p) => p.partyId === actor.partyId);
            if (idx !== -1) prevTbl.game.players.splice(idx, 1);
            if (prevTbl.game.players.filter((p) => !p.isBot).length === 0) {
              clearPrivateLudoTimer(prevCode);
              privateLudoTables.delete(prevCode);
            }
          }
          userToLudoCode.delete(actor.partyId);
        }
        const maxPlayers: 2 | 4 = Number(msg.maxPlayers) === 2 ? 2 : 4;
        const rawBet = Math.round(Number(msg.betCredits || 0));
        const betCredits = ALLOWED_LUDO_BETS.has(rawBet) ? rawBet : 0;
        const services = getPartyServiceSettings(db);
        if (betCredits > 0 && !services.gameWalletServiceEnabled && !isTrialAdminUser(db, actor.partyId)) {
          sendWs(ws, {
            type: "ludo_code_error",
            message: "Coin stakes are paused right now (Admin trial only). Choose Free!",
          });
          return;
        }
        const code = generateUniqueLudoCode();
        const game: PartyLudoGameState = {
          phase: "lobby",
          players: [
            {
              partyId: actor.partyId,
              name: actor.name,
              dp: actor.dp,
              color: LUDO_COLORS[0],
              tokens: [-1, -1, -1, -1],
              finishedCount: 0,
            },
          ],
          turnIndex: 0,
          diceValue: null,
          hasRolled: false,
          consecutiveSixes: 0,
          winnerPartyId: null,
          winnerName: null,
          betCredits,
          potCredits: betCredits,
          payoutSettled: false,
          roomCode: code,
          maxPlayers,
          tableSource: "code",
          lastEvent: `Room Code ${code} ready · Waiting for players`,
          updatedAtMs: Date.now(),
        };
        const tbl: PrivateLudoTable = { code, game };
        privateLudoTables.set(code, tbl);
        userToLudoCode.set(actor.partyId, code);
        sendWs(ws, { type: "ludo_code_state", ludoGame: game });
        return;
      }

      if (type === "ludo_code_join") {
        const cleanCode = String(msg.code || "")
          .replace(/\D/g, "")
          .slice(0, 6);
        if (cleanCode.length !== 6) {
          sendWs(ws, { type: "ludo_code_error", message: "Enter a valid 6-digit Ludo code." });
          return;
        }
        // Check private cross-room Ludo code tables first
        const tbl = privateLudoTables.get(cleanCode);
        if (tbl) {
          const g = tbl.game;
          if (g.players.some((p) => p.partyId === actor.partyId)) {
            userToLudoCode.set(actor.partyId, cleanCode);
            sendWs(ws, { type: "ludo_code_state", ludoGame: g });
            return;
          }
          if (g.phase !== "lobby") {
            sendWs(ws, { type: "ludo_code_error", message: "Match already started for this code." });
            return;
          }
          const cap = g.maxPlayers === 2 ? 2 : 4;
          if (g.players.length >= cap) {
            sendWs(ws, { type: "ludo_code_error", message: `Table ${cleanCode} is full (${cap}/${cap}).` });
            return;
          }
          const colorPool: PartyLudoColor[] = cap === 2 ? ["red", "yellow"] : LUDO_COLORS;
          const taken = new Set(g.players.map((p) => p.color));
          const nextColor = colorPool.find((c) => !taken.has(c)) || LUDO_COLORS.find((c) => !taken.has(c));
          if (!nextColor) return;
          g.players.push({
            partyId: actor.partyId,
            name: actor.name,
            dp: actor.dp,
            color: nextColor,
            tokens: [-1, -1, -1, -1],
            finishedCount: 0,
          });
          g.potCredits = (g.betCredits || 0) * g.players.length;
          g.lastEvent = `${actor.name} joined (${g.players.length}/${cap})`;
          g.updatedAtMs = Date.now();
          userToLudoCode.set(actor.partyId, cleanCode);
          broadcastPrivateLudoTable(
            tbl,
            g.players.map((p) => p.partyId)
          );
          return;
        }
        // Fallback: check active Party Room tables matching that roomCode
        for (const candidateRoom of liveRooms.values()) {
          if (!candidateRoom.isActive || candidateRoom.ludoGame?.roomCode !== cleanCode) continue;
          const rg = candidateRoom.ludoGame;
          const cap = rg.maxPlayers === 2 ? 2 : 4;
          if (!rg.players.some((p) => p.partyId === actor.partyId)) {
            if (rg.phase !== "lobby") {
              sendWs(ws, { type: "ludo_code_error", message: "Match already started for this code." });
              return;
            }
            if (rg.players.length >= cap) {
              sendWs(ws, { type: "ludo_code_error", message: `Table ${cleanCode} is full (${cap}/${cap}).` });
              return;
            }
            const colorPool: PartyLudoColor[] = cap === 2 ? ["red", "yellow"] : LUDO_COLORS;
            const taken = new Set(rg.players.map((p) => p.color));
            const nextColor = colorPool.find((c) => !taken.has(c)) || LUDO_COLORS.find((c) => !taken.has(c));
            if (!nextColor) return;
            rg.players.push({
              partyId: actor.partyId,
              name: actor.name,
              dp: actor.dp,
              color: nextColor,
              tokens: [-1, -1, -1, -1],
              finishedCount: 0,
            });
            rg.potCredits = (rg.betCredits || 0) * rg.players.length;
            rg.lastEvent = `${actor.name} joined via code (${rg.players.length}/${cap})`;
            rg.updatedAtMs = Date.now();
            broadcastRoomLudoUpdate(candidateRoom);
          }
          userToLudoCode.set(actor.partyId, cleanCode);
          // Mirror room table so cross-room friend receives live turn updates seamlessly
          sendWs(ws, { type: "ludo_code_state", ludoGame: { ...rg, tableSource: "room" } });
          return;
        }
        sendWs(ws, { type: "ludo_code_error", message: `No active Ludo table found for code ${cleanCode}.` });
        return;
      }

      if (type === "ludo_code_add_bot") {
        const code = String(msg.code || userToLudoCode.get(actor.partyId) || "").trim();
        const tbl = privateLudoTables.get(code);
        if (!tbl || tbl.game.phase !== "lobby") return;
        const g = tbl.game;
        const cap = g.maxPlayers === 2 ? 2 : 4;
        if (g.players.length >= cap) return;
        const colorPool: PartyLudoColor[] = cap === 2 ? ["red", "yellow"] : LUDO_COLORS;
        const taken = new Set(g.players.map((p) => p.color));
        const nextColor = colorPool.find((c) => !taken.has(c)) || LUDO_COLORS.find((c) => !taken.has(c));
        if (!nextColor) return;
        const botLabels = ["Rani Bot", "Raja Bot", "Nawab Bot"];
        const botDps = ["avatar:royal-queen", "avatar:champagne-crown", "avatar:gold-emperor"];
        const botIdx = g.players.filter((p) => p.isBot).length % botLabels.length;
        g.players.push({
          partyId: `BOT-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
          name: botLabels[botIdx],
          dp: botDps[botIdx],
          color: nextColor,
          tokens: [-1, -1, -1, -1],
          finishedCount: 0,
          isBot: true,
        });
        g.potCredits = (g.betCredits || 0) * g.players.length;
        g.lastEvent = `${botLabels[botIdx]} joined (${g.players.length}/${cap})`;
        g.updatedAtMs = Date.now();
        broadcastPrivateLudoTable(
          tbl,
          g.players.map((p) => p.partyId)
        );
        return;
      }

      if (type === "ludo_code_remove_bot") {
        const code = String(msg.code || userToLudoCode.get(actor.partyId) || "").trim();
        const tbl = privateLudoTables.get(code);
        if (!tbl || tbl.game.phase !== "lobby") return;
        const g = tbl.game;
        const targetId = String(msg.botPartyId || "").trim();
        const idx = g.players.findIndex((p) => p.isBot && (!targetId || p.partyId === targetId));
        if (idx === -1) return;
        g.players.splice(idx, 1);
        g.potCredits = (g.betCredits || 0) * g.players.length;
        g.updatedAtMs = Date.now();
        broadcastPrivateLudoTable(
          tbl,
          g.players.map((p) => p.partyId)
        );
        return;
      }

      if (type === "ludo_code_set_bet") {
        const code = String(msg.code || userToLudoCode.get(actor.partyId) || "").trim();
        const tbl = privateLudoTables.get(code);
        if (!tbl || tbl.game.phase !== "lobby") return;
        if (tbl.game.players[0]?.partyId !== actor.partyId) return;
        const nextBet = Math.round(Number(msg.betCredits || 0));
        if (!ALLOWED_LUDO_BETS.has(nextBet)) return;
        const services = getPartyServiceSettings(db);
        if (nextBet > 0 && !services.gameWalletServiceEnabled && !isTrialAdminUser(db, actor.partyId)) {
          sendWs(ws, { type: "ludo_code_error", message: "Coin stakes are paused (Admin trial only)." });
          return;
        }
        tbl.game.betCredits = nextBet;
        tbl.game.potCredits = nextBet * tbl.game.players.length;
        tbl.game.updatedAtMs = Date.now();
        broadcastPrivateLudoTable(
          tbl,
          tbl.game.players.map((p) => p.partyId)
        );
        return;
      }

      if (type === "ludo_code_start") {
        const code = String(msg.code || userToLudoCode.get(actor.partyId) || "").trim();
        const tbl = privateLudoTables.get(code);
        if (!tbl || tbl.game.phase !== "lobby") return;
        const g = tbl.game;
        if (g.players[0]?.partyId !== actor.partyId) {
          sendWs(ws, { type: "ludo_code_error", message: "Only the room creator can start the match." });
          return;
        }
        if (g.players.length < 2) {
          sendWs(ws, { type: "ludo_code_error", message: "Wait for at least 2 players or add a Bot." });
          return;
        }
        const stake = Math.max(0, Math.round(g.betCredits || 0));
        const services = getPartyServiceSettings(db);
        if (stake > 0 && !services.gameWalletServiceEnabled && !isTrialAdminUser(db, actor.partyId)) {
          sendWs(ws, { type: "ludo_code_error", message: "Coin stakes are paused. Switch to Free!" });
          return;
        }
        if (stake > 0 && getPartySlotCredits && adjustPartySlotCredits) {
          const humans: Array<{ idx: number; user: PartyUserProfile }> = [];
          for (let i = 0; i < g.players.length; i++) {
            const p = g.players[i];
            if (p.isBot) continue;
            const u = partyData.users.find((x) => x.partyId.toLowerCase() === p.partyId.toLowerCase());
            if (!u) {
              sendWs(ws, { type: "ludo_code_error", message: `${p.name} wallet unavailable.` });
              return;
            }
            const bal = getPartySlotCredits(db, u);
            if (bal < stake) {
              sendWs(ws, {
                type: "ludo_code_error",
                message: `${p.name} needs ${stake.toLocaleString()} Coins.`,
              });
              return;
            }
            humans.push({ idx: i, user: u });
          }
          for (const h of humans) {
            const res = adjustPartySlotCredits(db, h.user, -stake);
            if (res.ok) {
              g.players[h.idx].paidStakeCredits = stake;
              appendUserWalletTx(h.user, {
                currency: "coins",
                type: "game_bet",
                amount: -stake,
                balanceAfter: res.credits,
                note: `Ludo Code ${code} entry (${stake.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.coinName})`,
              });
              saveDatabase(db);
              emitWalletUpdateToUser(db, h.user);
            }
          }
        }
        g.potCredits = stake * g.players.length;
        g.payoutSettled = false;
        g.payoutWinnerCredits = 0;
        g.phase = "playing";
        g.turnIndex = 0;
        g.diceValue = null;
        g.hasRolled = false;
        g.consecutiveSixes = 0;
        g.winnerPartyId = null;
        g.winnerName = null;
        for (const p of g.players) {
          p.tokens = [-1, -1, -1, -1];
          p.finishedCount = 0;
        }
        g.lastEvent = `${g.players[0].name}'s turn`;
        g.updatedAtMs = Date.now();
        broadcastPrivateLudoTable(
          tbl,
          g.players.map((p) => p.partyId)
        );
        schedulePrivateLudoBotTurn(code);
        return;
      }

      if (type === "ludo_code_roll") {
        const code = String(msg.code || userToLudoCode.get(actor.partyId) || "").trim();
        const tbl = privateLudoTables.get(code);
        if (!tbl) {
          const matchedRoom = findRoomByLudoCode(code);
          if (!matchedRoom?.ludoGame || matchedRoom.ludoGame.phase !== "playing" || matchedRoom.ludoGame.hasRolled) return;
          const turnPlayer = matchedRoom.ludoGame.players[matchedRoom.ludoGame.turnIndex];
          if (!turnPlayer || turnPlayer.partyId !== actor.partyId) return;
          const rolled = crypto.randomInt(1, 7);
          const res = applyLudoDiceRoll(matchedRoom.ludoGame, rolled);
          matchedRoom.ludoGame = res.nextState;
          broadcastRoomLudoUpdate(matchedRoom);
          return;
        }
        if (tbl.game.phase !== "playing" || tbl.game.hasRolled) return;
        const turnPlayer = tbl.game.players[tbl.game.turnIndex];
        if (!turnPlayer || turnPlayer.partyId !== actor.partyId) return;
        const rolled = crypto.randomInt(1, 7);
        const res = applyLudoDiceRoll(tbl.game, rolled);
        tbl.game = res.nextState;
        broadcastPrivateLudoTable(
          tbl,
          tbl.game.players.map((p) => p.partyId)
        );
        schedulePrivateLudoBotTurn(code);
        return;
      }

      if (type === "ludo_code_move") {
        const code = String(msg.code || userToLudoCode.get(actor.partyId) || "").trim();
        const tbl = privateLudoTables.get(code);
        if (!tbl) {
          const matchedRoom = findRoomByLudoCode(code);
          if (!matchedRoom?.ludoGame || matchedRoom.ludoGame.phase !== "playing" || !matchedRoom.ludoGame.hasRolled) return;
          const turnPlayer = matchedRoom.ludoGame.players[matchedRoom.ludoGame.turnIndex];
          if (!turnPlayer || turnPlayer.partyId !== actor.partyId) return;
          const res = applyLudoTokenMove(matchedRoom.ludoGame, Number(msg.tokenIndex));
          if (!res.ok) return;
          matchedRoom.ludoGame = res.nextState;
          if (res.nextState.phase === "finished") {
            clearRoomLudoBotTimer(matchedRoom.roomId);
          }
          broadcastRoomLudoUpdate(matchedRoom);
          return;
        }
        if (tbl.game.phase !== "playing" || !tbl.game.hasRolled) return;
        const turnPlayer = tbl.game.players[tbl.game.turnIndex];
        if (!turnPlayer || turnPlayer.partyId !== actor.partyId) return;
        const res = applyLudoTokenMove(tbl.game, Number(msg.tokenIndex));
        if (!res.ok) return;
        tbl.game = res.nextState;
        if (tbl.game.phase === "finished") {
          clearPrivateLudoTimer(code);
          settlePrivateLudoPot(tbl, db);
        }
        broadcastPrivateLudoTable(
          tbl,
          tbl.game.players.map((p) => p.partyId)
        );
        if (tbl.game.phase === "playing") {
          schedulePrivateLudoBotTurn(code);
        }
        return;
      }

      if (type === "ludo_code_leave") {
        const code = String(msg.code || userToLudoCode.get(actor.partyId) || "").trim();
        userToLudoCode.delete(actor.partyId);
        const tbl = privateLudoTables.get(code);
        if (!tbl) {
          const matchedRoom = findRoomByLudoCode(code);
          if (matchedRoom?.ludoGame) {
            const rg = matchedRoom.ludoGame;
            const rIdx = rg.players.findIndex((p) => p.partyId === actor.partyId);
            if (rIdx !== -1) {
              rg.players.splice(rIdx, 1);
              if (rg.players.length === 0 || (rg.phase === "playing" && rg.players.every((p) => p.isBot))) {
                clearRoomLudoBotTimer(matchedRoom.roomId);
                matchedRoom.ludoGame = null;
                broadcastToRoom(matchedRoom.roomId, { type: "ludo_state", ludoGame: null });
              } else {
                if (rg.turnIndex >= rg.players.length) rg.turnIndex = 0;
                if (rg.phase === "lobby") {
                  rg.potCredits = (rg.betCredits || 0) * rg.players.length;
                }
                rg.lastEvent = `${actor.name} left the Ludo table.`;
                rg.updatedAtMs = Date.now();
                broadcastRoomLudoUpdate(matchedRoom);
              }
            }
          }
          sendWs(ws, { type: "ludo_code_state", ludoGame: null });
          return;
        }
        const prevRecipients = tbl.game.players.map((p) => p.partyId);
        const idx = tbl.game.players.findIndex((p) => p.partyId === actor.partyId);
        if (idx !== -1) tbl.game.players.splice(idx, 1);
        sendWs(ws, { type: "ludo_code_state", ludoGame: null });
        const humansLeft = tbl.game.players.filter((p) => !p.isBot);
        if (tbl.game.players.length === 0 || humansLeft.length === 0) {
          clearPrivateLudoTimer(code);
          privateLudoTables.delete(code);
          return;
        }
        if (tbl.game.phase === "playing" && tbl.game.players.length === 1) {
          clearPrivateLudoTimer(code);
          tbl.game.phase = "finished";
          tbl.game.winnerPartyId = tbl.game.players[0].partyId;
          tbl.game.winnerName = tbl.game.players[0].name;
          tbl.game.lastEvent = `${tbl.game.players[0].name} won by walkover`;
          settlePrivateLudoPot(tbl, db);
        } else {
          if (tbl.game.turnIndex >= tbl.game.players.length) tbl.game.turnIndex = 0;
          if (tbl.game.phase === "lobby") {
            tbl.game.potCredits = (tbl.game.betCredits || 0) * tbl.game.players.length;
          }
          tbl.game.lastEvent = `${actor.name} left`;
        }
        tbl.game.updatedAtMs = Date.now();
        broadcastPrivateLudoTable(tbl, prevRecipients.filter((pid) => pid !== actor.partyId));
        if (tbl.game.phase === "playing") {
          schedulePrivateLudoBotTurn(code);
        }
        return;
      }

      if (type === "ludo_code_reset") {
        const code = String(msg.code || userToLudoCode.get(actor.partyId) || "").trim();
        const tbl = privateLudoTables.get(code);
        if (!tbl) return;
        clearPrivateLudoTimer(code);
        const g = tbl.game;
        g.phase = "lobby";
        g.turnIndex = 0;
        g.diceValue = null;
        g.hasRolled = false;
        g.consecutiveSixes = 0;
        g.winnerPartyId = null;
        g.winnerName = null;
        g.payoutSettled = false;
        g.payoutWinnerCredits = 0;
        g.potCredits = (g.betCredits || 0) * g.players.length;
        for (const p of g.players) {
          p.tokens = [-1, -1, -1, -1];
          p.finishedCount = 0;
          p.paidStakeCredits = 0;
        }
        g.lastEvent = `Room Code ${code} ready for rematch`;
        g.updatedAtMs = Date.now();
        broadcastPrivateLudoTable(
          tbl,
          g.players.map((p) => p.partyId)
        );
        return;
      }

      // Auto-recover room binding if client sent roomId on message after a quick WS reconnect
      if (!client.roomId && typeof msg.roomId === "string" && msg.roomId.trim()) {
        const candidate = liveRooms.get(msg.roomId.trim());
        if (candidate && candidate.isActive) {
          const isHostOrViewer =
            candidate.hostPartyId === actor.partyId || candidate.viewers.has(actor.partyId);
          if (isHostOrViewer) {
            client.roomId = candidate.roomId;
            candidate.viewers.add(actor.partyId);
          }
        }
      }

      if (!client.roomId) return;
      const room = liveRooms.get(client.roomId);
      if (!room || !room.isActive) return;
      const isHost = room.hostPartyId === actor.partyId;
      const isPlatformAdm = isOfficialPlatformId(actor.partyId) || isPartyPlatformAdmin(db, actor.partyId);
      const isRoomAdmin = !isHost && room.roomAdmins.has(actor.partyId);
      const actorLevel = calculatePartyLevel(actor.xp).level;

      // Helper enforcing Host, Platform Admin & Room Admin level hierarchy:
      // - Official ID TP-501001 & Platform Admins can moderate inside any room (cannot be moderated by regular users).
      // - Host can moderate anyone except self & Official TP-501001.
      // - Room Admin can NEVER moderate Host or Official ID, and MUST have strictly higher level than target!
      const checkModerationPermission = (
        targetPartyId: string
      ): { ok: true; targetUser?: PartyUserProfile } | { ok: false; error: string } => {
        if (!targetPartyId || targetPartyId === actor.partyId) {
          return { ok: false, error: "Invalid moderation target." };
        }
        if (isOfficialPlatformId(targetPartyId)) {
          return {
            ok: false,
            error: `Official Platform ID (${OFFICIAL_PLATFORM_ADMIN_ID}) is protected.`,
          };
        }
        if (targetPartyId === room.hostPartyId && !isPlatformAdm) {
          return { ok: false, error: "Room Host cannot be muted or kicked!" };
        }
        const targetUser = partyData.users.find(
          (u) => u.partyId.toLowerCase() === targetPartyId.toLowerCase()
        );
        if (isHost || isPlatformAdm) {
          return { ok: true, targetUser };
        }
        if (!isRoomAdmin) {
          return { ok: false, error: "Only the Room Host or Room Admin can perform this action." };
        }
        const targetLevel = targetUser ? calculatePartyLevel(targetUser.xp).level : 1;
        if (actorLevel <= targetLevel) {
          return {
            ok: false,
            error: `Level restriction: Your level (Lv.${actorLevel}) must be higher than ${
              targetUser?.name || targetPartyId
            } (Lv.${targetLevel}).`,
          };
        }
        return { ok: true, targetUser };
      };

      if (type === "host_lock_all_seats") {
        if (!isHost && !isRoomAdmin && !isPlatformAdm) {
          sendWs(ws, {
            type: "error",
            message: "Only the Room Host or Room Admin can lock or unlock all seats.",
          });
          return;
        }
        const shouldLock = Boolean(msg.lock);
        for (const s of room.seats) {
          if (s.seatIndex >= 1) {
            s.isLocked = shouldLock;
          }
        }
        persistRoomMetadata(room, db);
        const actorRoleLabel = isHost
          ? "Host"
          : isPlatformAdm
            ? "Admin"
            : `Room Admin ${actor.name}`;
        appendRoomMessage(room, {
          id: `SYS-${crypto.randomBytes(4).toString("hex")}`,
          roomId: room.roomId,
          type: "system",
          senderPartyId: actor.partyId,
          senderName: actor.name,
          senderDp: actor.dp,
          senderLevel: actorLevel,
          senderCountry: actor.country,
          text: shouldLock
            ? `🔒 ${actorRoleLabel} locked all Crown Seats (participants cannot take seats unless invited or unlocked).`
            : `🔓 ${actorRoleLabel} unlocked all Crown Seats! Participants can take open seats freely.`,
          createdAtIso: new Date().toISOString(),
        });
        broadcastRoomSnapshot(room);
        return;
      }

      if (type === "host_toggle_admin") {
        if (!isHost) {
          sendWs(ws, { type: "error", message: "Only the Room Host can assign Room Admins." });
          return;
        }
        const rawTargetPartyId = String(msg.targetPartyId || "").trim();
        const makeAdmin = Boolean(msg.isAdmin);
        if (!rawTargetPartyId || rawTargetPartyId.toLowerCase() === room.hostPartyId.toLowerCase()) {
          sendWs(ws, { type: "error", message: "Invalid user for Room Admin." });
          return;
        }
        const targetUser = partyData.users.find(
          (u) => u.partyId.toLowerCase() === rawTargetPartyId.toLowerCase()
        );
        if (!targetUser && makeAdmin) {
          sendWs(ws, { type: "error", message: "User not found." });
          return;
        }
        const resolvedId = targetUser?.partyId || rawTargetPartyId;
        const resolvedName = targetUser?.name || resolvedId;
        if (makeAdmin) {
          if (room.roomAdmins.size >= 10 && !room.roomAdmins.has(resolvedId)) {
            sendWs(ws, { type: "error", message: "Maximum 10 Room Admins allowed per room." });
            return;
          }
          room.roomAdmins.add(resolvedId);
        } else {
          for (const existingAdminId of Array.from(room.roomAdmins)) {
            if (existingAdminId.toLowerCase() === resolvedId.toLowerCase()) {
              room.roomAdmins.delete(existingAdminId);
            }
          }
        }
        persistRoomMetadata(room, db);
        appendRoomMessage(room, {
          id: `SYS-${crypto.randomBytes(4).toString("hex")}`,
          roomId: room.roomId,
          type: "system",
          senderPartyId: actor.partyId,
          senderName: actor.name,
          senderDp: actor.dp,
          senderLevel: actorLevel,
          senderCountry: actor.country,
          text: makeAdmin
            ? `🛡️ Host promoted ${resolvedName} to Room Admin! (Can moderate lower-level audience)`
            : `🛡️ Host removed Room Admin role from ${resolvedName}.`,
          createdAtIso: new Date().toISOString(),
        });
        if (targetUser) {
          sendToPartyUser(targetUser.partyId, {
            type: "info",
            message: makeAdmin
              ? `You are now a Room Admin in "${room.title}"! You can kick/mute users below your level.`
              : `Your Room Admin role in "${room.title}" was removed by the Host.`,
          });
        }
        broadcastRoomSnapshot(room);
        return;
      }

      if (type === "host_update_room_style") {
        if (!isHost) {
          sendWs(ws, { type: "error", message: "Only the Room Host can change Party Theme or Map." });
          return;
        }
        let changed = false;
        if (typeof msg.theme === "string") {
          const nextTheme = sanitizeRoomTheme(msg.theme);
          const hostDbUser = partyData.users.find(
            (u) => u.partyId.toUpperCase() === actor.partyId.toUpperCase()
          );
          const hostLevel = hostDbUser ? calculatePartyLevel(hostDbUser.xp).level : 1;
          const hostIsAdmin =
            isOfficialPlatformId(actor.partyId) || isPartyPlatformAdmin(db, actor.partyId);
          if (!isPartyRoomThemeUnlocked(hostLevel, nextTheme, hostIsAdmin)) {
            const themeSpec = getPartyRoomThemeSpec(nextTheme);
            sendWs(ws, {
              type: "error",
              message: themeSpec
                ? `Reach Lv.${themeSpec.minLevel} to unlock ${themeSpec.name} background.`
                : "This background is locked for your current level.",
            });
            return;
          }
          if (nextTheme !== room.theme) {
            room.theme = nextTheme;
            if (hostDbUser) {
              hostDbUser.equippedBgId = nextTheme;
              hostDbUser.updatedAtIso = new Date().toISOString();
              hostDbUser.sheetSynced = false;
            }
            changed = true;
          }
        }
        if (typeof msg.roomMap === "string") {
          const nextMap = sanitizeRoomMap(msg.roomMap);
          if (nextMap !== room.roomMap) {
            room.roomMap = nextMap;
            changed = true;
          }
        }
        if (msg.seatCount !== undefined) {
          const nextSeatCount = sanitizeSeatCount(msg.seatCount);
          if (nextSeatCount !== room.seatCount) {
            room.seatCount = nextSeatCount;
            if (room.seats.length > nextSeatCount) {
              for (let i = nextSeatCount; i < room.seats.length; i++) {
                const dropped = room.seats[i];
                if (dropped?.occupantPartyId) {
                  broadcastToRoom(room.roomId, {
                    type: "webrtc_peer_left",
                    partyId: dropped.occupantPartyId,
                  });
                }
              }
              room.seats = room.seats.slice(0, nextSeatCount);
            } else {
              for (let i = room.seats.length; i < nextSeatCount; i++) {
                room.seats.push({
                  seatIndex: i,
                  occupantPartyId: null,
                  isLocked: false,
                  isMutedByHost: false,
                  isSelfMuted: true,
                  isSpeaking: false,
                });
              }
            }
            changed = true;
          }
        }
        if (changed) {
          persistRoomMetadata(room, db);
          appendRoomMessage(room, {
            id: `SYS-${crypto.randomBytes(4).toString("hex")}`,
            roomId: room.roomId,
            type: "system",
            senderPartyId: actor.partyId,
            senderName: actor.name,
            senderDp: actor.dp,
            senderLevel: actorLevel,
            senderCountry: actor.country,
            text: "✨ Host updated the Party Room Theme, Stage Layout, or Seats!",
            createdAtIso: new Date().toISOString(),
          });
          broadcastRoomSnapshot(room);
          broadcastRoomsUpdated(db);
        }
        return;
      }

      if (type === "room_kick_user") {
        const targetPartyId = String(msg.targetPartyId || "").trim();
        const perm = checkModerationPermission(targetPartyId);
        if (!perm.ok) {
          sendWs(ws, { type: "error", message: perm.error });
          return;
        }
        const resolvedId = perm.targetUser?.partyId || targetPartyId;
        const targetName = perm.targetUser?.name || resolvedId;
        const roleLabel = isHost ? "Room Host" : `Room Admin ${actor.name}`;
        let kickedAny = false;
        for (const c of Array.from(connectedClients)) {
          if (c.roomId === room.roomId && c.partyId === resolvedId) {
            removeUserFromRoom(c, `You were kicked from "${room.title}" by ${roleLabel}.`);
            kickedAny = true;
          }
        }
        // Also ensure removed from viewers/seats even if socket already closed
        if (!kickedAny) {
          room.viewers.delete(resolvedId);
          for (const s of room.seats) {
            if (s.occupantPartyId === resolvedId) {
              s.occupantPartyId = null;
              s.isSpeaking = false;
              s.isMutedByHost = false;
              s.isSelfMuted = true;
            }
          }
        }
        appendRoomMessage(room, {
          id: `SYS-${crypto.randomBytes(4).toString("hex")}`,
          roomId: room.roomId,
          type: "system",
          senderPartyId: actor.partyId,
          senderName: actor.name,
          senderDp: actor.dp,
          senderLevel: actorLevel,
          senderCountry: actor.country,
          text: `🚫 ${targetName} was kicked from the room by ${roleLabel}.`,
          createdAtIso: new Date().toISOString(),
        });
        broadcastRoomSnapshot(room);
        broadcastRoomsUpdated(db);
        return;
      }

      if (type === "host_invite_seat") {
        if (!isHost) {
          sendWs(ws, { type: "error", message: "Only the Room Host can invite audience to a Crown Seat." });
          return;
        }
        const targetPartyId = String(msg.targetPartyId || "").trim();
        if (!targetPartyId || targetPartyId === actor.partyId) {
          sendWs(ws, { type: "error", message: "Select an audience member to invite." });
          return;
        }
        const targetUser = partyData.users.find(
          (u) => u.partyId.toLowerCase() === targetPartyId.toLowerCase()
        );
        if (!targetUser) {
          sendWs(ws, { type: "error", message: "User not found." });
          return;
        }
        if (room.seats.some((s) => s.occupantPartyId === targetUser.partyId)) {
          sendWs(ws, { type: "error", message: `${targetUser.name} is already on a Crown Seat.` });
          return;
        }
        const requestedSeat = Number(msg.seatIndex);
        let seatIdx =
          Number.isInteger(requestedSeat) &&
          requestedSeat >= 1 &&
          requestedSeat < room.seats.length &&
          !room.seats[requestedSeat].occupantPartyId
            ? requestedSeat
            : -1;
        if (seatIdx === -1) {
          const openSeat = room.seats.find((s) => s.seatIndex >= 1 && !s.occupantPartyId);
          seatIdx = openSeat ? openSeat.seatIndex : -1;
        }
        if (seatIdx === -1) {
          sendWs(ws, { type: "error", message: "No empty Crown Seats available right now." });
          return;
        }

        const inviteId = `SINV-${crypto.randomBytes(4).toString("hex")}`;
        const invite: PartySeatInvite = {
          inviteId,
          roomId: room.roomId,
          roomTitle: room.title,
          seatIndex: seatIdx,
          fromPartyId: actor.partyId,
          fromName: actor.name,
          fromDp: actor.dp,
          fromLevel: actorLevel,
          createdAtIso: new Date().toISOString(),
          expiresAtMs: Date.now() + 45_000,
        };
        activeSeatInvites.set(inviteId, {
          invite,
          targetPartyId: targetUser.partyId,
          inviterPartyId: actor.partyId,
        });
        setTimeout(() => {
          activeSeatInvites.delete(inviteId);
        }, 48_000);

        const delivered = sendToPartyUser(targetUser.partyId, {
          type: "seat_invite_received",
          invite,
        });
        pushNotificationToUser(db, targetUser, {
          type: "seat_invite",
          fromPartyId: actor.partyId,
          fromName: actor.name,
          fromDp: actor.dp,
          fromLevel: invite.fromLevel,
          roomId: room.roomId,
          roomTitle: room.title,
          seatIndex: seatIdx,
          message: `${actor.name} invited you to Crown Seat #${seatIdx} in "${room.title}"!`,
        });

        sendWs(ws, {
          type: "info",
          message:
            delivered > 0
              ? `Seat #${seatIdx} invite sent to ${targetUser.name}! Works even while seat stays locked.`
              : `Invite notification sent to ${targetUser.name} (currently offline).`,
        });
        return;
      }

      if (type === "seat_take") {
        const seatIndex = Number(msg.seatIndex);
        if (!Number.isInteger(seatIndex) || seatIndex < 0 || seatIndex >= room.seats.length) return;
        if (seatIndex === 0 && !isHost) {
          sendWs(ws, { type: "error", message: "Seat 0 is reserved exclusively for the Room Host." });
          return;
        }
        const targetSeat = room.seats[seatIndex];
        if (targetSeat.isLocked && !isHost) {
          sendWs(ws, {
            type: "error",
            message: "This Crown Seat is locked (Invite-Only). Ask the Host for a seat invite!",
          });
          return;
        }
        if (targetSeat.occupantPartyId && targetSeat.occupantPartyId !== actor.partyId) {
          sendWs(ws, { type: "error", message: "This Crown Seat is already occupied." });
          return;
        }

        // Leave any previous seat first
        for (const s of room.seats) {
          if (s.occupantPartyId === actor.partyId) {
            s.occupantPartyId = null;
            s.isSpeaking = false;
            s.isMutedByHost = false;
            s.isSelfMuted = true;
          }
        }
        const actorMicBanned = isTimeRestrictionActive(actor.globalMicBannedUntilIso);
        targetSeat.occupantPartyId = actor.partyId;
        targetSeat.isMutedByHost = actorMicBanned;
        targetSeat.isSelfMuted = actorMicBanned ? true : Boolean(msg.muted);
        targetSeat.isSpeaking = false;
        room.seatRequests = room.seatRequests.filter(
          (req) => req.partyId.toLowerCase() !== actor.partyId.toLowerCase()
        );
        if (actorMicBanned) {
          sendWs(ws, {
            type: "error",
            message: `Your mic is banned by Admin (${formatRemainingRestriction(actor.globalMicBannedUntilIso)}).`,
          });
        }
        broadcastRoomSnapshot(room);
        broadcastRoomsUpdated(db);
        return;
      }

      if (type === "seat_request_send") {
        if (isHost) {
          sendWs(ws, { type: "info", message: "You are the Host — tap any seat directly." });
          return;
        }
        if (room.seats.some((s) => s.occupantPartyId === actor.partyId)) {
          sendWs(ws, { type: "info", message: "You are already on a stage seat." });
          return;
        }
        const already = room.seatRequests.some(
          (req) => req.partyId.toLowerCase() === actor.partyId.toLowerCase()
        );
        if (already) {
          sendWs(ws, { type: "info", message: "Your mic request is already pending approval." });
          return;
        }
        const prefIdx = Number(msg.seatIndex);
        room.seatRequests.push({
          partyId: actor.partyId,
          requestedAtIso: new Date().toISOString(),
          preferredSeatIndex:
            Number.isInteger(prefIdx) && prefIdx >= 1 && prefIdx < room.seats.length
              ? prefIdx
              : undefined,
        });
        sendWs(ws, { type: "info", message: "Mic request sent! Waiting for Host approval." });
        sendToPartyUser(room.hostPartyId, {
          type: "info",
          message: `${actor.name} requested a mic seat.`,
        });
        broadcastRoomSnapshot(room);
        return;
      }

      if (type === "seat_request_cancel") {
        const before = room.seatRequests.length;
        room.seatRequests = room.seatRequests.filter(
          (req) => req.partyId.toLowerCase() !== actor.partyId.toLowerCase()
        );
        if (room.seatRequests.length !== before) {
          sendWs(ws, { type: "info", message: "Mic request cancelled." });
          broadcastRoomSnapshot(room);
        }
        return;
      }

      if (type === "seat_request_resolve") {
        if (!isHost && !isRoomAdmin && !isPlatformAdm) {
          sendWs(ws, {
            type: "error",
            message: "Only the Room Host or Room Admin can approve or reject mic requests.",
          });
          return;
        }
        const targetId = String(msg.targetPartyId || "").trim();
        const decision = String(msg.decision || "").toLowerCase();
        if (!targetId || (decision !== "approve" && decision !== "reject")) return;
        const reqIdx = room.seatRequests.findIndex(
          (r) => r.partyId.toLowerCase() === targetId.toLowerCase()
        );
        if (reqIdx === -1) {
          broadcastRoomSnapshot(room);
          return;
        }
        const reqItem = room.seatRequests[reqIdx];
        const targetUser = partyData.users.find(
          (u) => u.partyId.toLowerCase() === reqItem.partyId.toLowerCase()
        );
        if (decision === "reject") {
          room.seatRequests.splice(reqIdx, 1);
          if (targetUser) {
            sendToPartyUser(targetUser.partyId, {
              type: "info",
              message: `Your mic request in "${room.title}" was declined.`,
            });
          }
          broadcastRoomSnapshot(room);
          return;
        }
        if (!targetUser) {
          room.seatRequests.splice(reqIdx, 1);
          broadcastRoomSnapshot(room);
          return;
        }
        if (room.seats.some((s) => s.occupantPartyId === targetUser.partyId)) {
          room.seatRequests.splice(reqIdx, 1);
          broadcastRoomSnapshot(room);
          return;
        }
        const pref = reqItem.preferredSeatIndex;
        let openSeat =
          typeof pref === "number" &&
          pref >= 1 &&
          pref < room.seats.length &&
          !room.seats[pref].occupantPartyId
            ? room.seats[pref]
            : undefined;
        if (!openSeat) {
          openSeat = room.seats.find((s) => s.seatIndex >= 1 && !s.occupantPartyId);
        }
        if (!openSeat) {
          sendWs(ws, { type: "error", message: "No empty seats available on stage right now." });
          return;
        }
        room.seatRequests.splice(reqIdx, 1);
        const targetMicBanned = isTimeRestrictionActive(targetUser.globalMicBannedUntilIso);
        openSeat.occupantPartyId = targetUser.partyId;
        openSeat.isMutedByHost = targetMicBanned;
        openSeat.isSelfMuted = targetMicBanned ? true : false;
        openSeat.isSpeaking = false;
        sendToPartyUser(targetUser.partyId, {
          type: "info",
          message: `Approved! You are now seated on stage in "${room.title}".`,
        });
        broadcastRoomSnapshot(room);
        broadcastRoomsUpdated(db);
        return;
      }

      if (type === "seat_leave") {
        let changed = false;
        for (const s of room.seats) {
          if (s.occupantPartyId === actor.partyId) {
            s.occupantPartyId = null;
            s.isSpeaking = false;
            s.isMutedByHost = false;
            s.isSelfMuted = true;
            changed = true;
          }
        }
        if (changed) {
          broadcastToRoom(room.roomId, { type: "webrtc_peer_left", partyId: actor.partyId });
          broadcastRoomSnapshot(room);
          broadcastRoomsUpdated(db);
        }
        return;
      }

      if (type === "seat_toggle_self_mute") {
        const seat = room.seats.find((s) => s.occupantPartyId === actor.partyId);
        if (!seat) {
          sendWs(ws, { type: "error", message: "Take a Crown Seat first to use your microphone." });
          return;
        }
        if (!Boolean(msg.muted) && isTimeRestrictionActive(actor.globalMicBannedUntilIso)) {
          sendWs(ws, {
            type: "error",
            message: `Your mic is banned by Admin (${formatRemainingRestriction(actor.globalMicBannedUntilIso)})${actor.globalMicBanReason ? ` — ${actor.globalMicBanReason}` : ""}.`,
          });
          return;
        }
        if (seat.isMutedByHost) {
          sendWs(ws, { type: "error", message: "Your mic is muted by the Room Host or Admin." });
          return;
        }
        seat.isSelfMuted = Boolean(msg.muted);
        if (seat.isSelfMuted) seat.isSpeaking = false;
        broadcastRoomSnapshot(room);
        return;
      }

      if (type === "seat_speaking") {
        const seat = room.seats.find((s) => s.occupantPartyId === actor.partyId);
        if (!seat) return;
        const speaking =
          Boolean(msg.speaking) &&
          !seat.isSelfMuted &&
          !seat.isMutedByHost &&
          !isTimeRestrictionActive(actor.globalMicBannedUntilIso);
        if (seat.isSpeaking !== speaking) {
          seat.isSpeaking = speaking;
          broadcastToRoom(room.roomId, {
            type: "seat_speaking_update",
            seatIndex: seat.seatIndex,
            partyId: actor.partyId,
            speaking,
          });
        }
        return;
      }

      if (type === "host_seat_action") {
        const seatIndex = Number(msg.seatIndex);
        const action = String(msg.action || "");
        if (!Number.isInteger(seatIndex) || seatIndex < 0 || seatIndex >= room.seats.length) return;
        const seat = room.seats[seatIndex];

        if (action === "lock" || action === "unlock") {
          if (seatIndex < 1) return;
          if (!isHost && !isRoomAdmin && !isPlatformAdm) {
            sendWs(ws, {
              type: "error",
              message: "Only the Room Host or Room Admin can lock or unlock individual seats.",
            });
            return;
          }
          const shouldVacate = action === "lock" && Boolean(msg.vacate);
          let vacated = false;
          if (shouldVacate && seat.occupantPartyId) {
            const perm = checkModerationPermission(seat.occupantPartyId);
            if (!perm.ok) {
              sendWs(ws, { type: "error", message: perm.error });
              return;
            }
            broadcastToRoom(room.roomId, {
              type: "webrtc_peer_left",
              partyId: seat.occupantPartyId,
            });
            seat.occupantPartyId = null;
            seat.isMutedByHost = false;
            seat.isSelfMuted = true;
            seat.isSpeaking = false;
            vacated = true;
          }
          seat.isLocked = action === "lock";
          persistRoomMetadata(room, db);
          broadcastRoomSnapshot(room);
          if (vacated) {
            broadcastRoomsUpdated(db);
          }
          return;
        }

        if (action === "mute" || action === "unmute" || action === "kick") {
          if (action === "kick" && seatIndex < 1) return;
          if (!seat.occupantPartyId) return;
          const perm = checkModerationPermission(seat.occupantPartyId);
          if (!perm.ok) {
            sendWs(ws, { type: "error", message: perm.error });
            return;
          }
          if (action === "mute") {
            seat.isMutedByHost = true;
            seat.isSpeaking = false;
          } else if (action === "unmute") {
            if (isTimeRestrictionActive(perm.targetUser?.globalMicBannedUntilIso)) {
              sendWs(ws, {
                type: "error",
                message: `${perm.targetUser?.name || "Speaker"} has an active global mic ban.`,
              });
              return;
            }
            seat.isMutedByHost = false;
          } else if (action === "kick") {
            broadcastToRoom(room.roomId, {
              type: "webrtc_peer_left",
              partyId: seat.occupantPartyId,
            });
            seat.occupantPartyId = null;
            seat.isMutedByHost = false;
            seat.isSelfMuted = true;
            seat.isSpeaking = false;
          }
          broadcastRoomSnapshot(room);
          if (action === "kick") {
            broadcastRoomsUpdated(db);
          }
          return;
        }
        return;
      }

      if (type === "host_mute_all_mics") {
        if (!isHost && !isRoomAdmin && !isPlatformAdm) {
          sendWs(ws, {
            type: "error",
            message: "Only the Room Host or Room Admin can mute/unmute all stage speakers.",
          });
          return;
        }
        const shouldMute = Boolean(msg.muted);
        let changedCount = 0;
        for (const s of room.seats) {
          if (s.seatIndex < 1 || !s.occupantPartyId) continue;
          const perm = checkModerationPermission(s.occupantPartyId);
          if (!perm.ok) continue;
          if (shouldMute) {
            if (!s.isMutedByHost) {
              s.isMutedByHost = true;
              s.isSpeaking = false;
              changedCount++;
            }
          } else {
            if (isTimeRestrictionActive(perm.targetUser?.globalMicBannedUntilIso)) continue;
            if (s.isMutedByHost) {
              s.isMutedByHost = false;
              changedCount++;
            }
          }
        }
        if (changedCount > 0) {
          const actorRole = isHost ? "Host" : `Room Admin ${actor.name}`;
          appendRoomMessage(room, {
            id: `SYS-${crypto.randomBytes(4).toString("hex")}`,
            roomId: room.roomId,
            type: "system",
            senderPartyId: actor.partyId,
            senderName: actor.name,
            senderDp: actor.dp,
            senderLevel: actorLevel,
            senderCountry: actor.country,
            text: shouldMute
              ? `🔇 ${actorRole} muted ${changedCount} speaker mic${changedCount > 1 ? "s" : ""} on stage.`
              : `🎙️ ${actorRole} unmuted ${changedCount} speaker mic${changedCount > 1 ? "s" : ""} on stage.`,
            createdAtIso: new Date().toISOString(),
          });
          broadcastRoomSnapshot(room);
        }
        return;
      }

      if (type === "host_mute_comment") {
        const targetId = String(msg.targetPartyId || "").trim();
        const duration = String(msg.duration || "1h").toLowerCase();
        const perm = checkModerationPermission(targetId);
        if (!perm.ok) {
          sendWs(ws, { type: "error", message: perm.error });
          return;
        }
        const resolvedId = perm.targetUser?.partyId || targetId;
        const roleLabel = isHost ? "Host" : `Room Admin ${actor.name}`;

        if (duration === "unmute") {
          delete room.mutedUsers[resolvedId];
        } else if (duration === "permanent") {
          room.mutedUsers[resolvedId] = {
            untilIso: "PERMANENT",
            reason: `Muted in this room by ${roleLabel}.`,
            mutedBy: actor.partyId,
          };
        } else {
          const minsMap: Record<string, number> = {
            "10m": 10,
            "1h": 60,
            "6h": 360,
            "24h": 1440,
          };
          const mins = minsMap[duration] || 60;
          room.mutedUsers[resolvedId] = {
            untilIso: new Date(Date.now() + mins * 60000).toISOString(),
            reason: `Muted from commenting for ${duration} by ${roleLabel}.`,
            mutedBy: actor.partyId,
          };
        }
        persistRoomMetadata(room, db);
        broadcastRoomSnapshot(room);
        return;
      }

      if (type === "room_announcement_set") {
        if (!isHost && !isRoomAdmin && !isPlatformAdm) {
          sendWs(ws, { type: "error", message: "Only Host or Room Admin can update announcements." });
          return;
        }
        const nextText = String(msg.text || "").trim().replace(/\s+/g, " ").slice(0, 160);
        room.roomAnnouncement = nextText;
        if (nextText) {
          appendRoomMessage(room, {
            id: `ANN-${crypto.randomBytes(4).toString("hex")}`,
            roomId: room.roomId,
            type: "system",
            senderPartyId: actor.partyId,
            senderName: actor.name,
            senderDp: actor.dp,
            senderLevel: actorLevel,
            senderCountry: actor.country,
            text: `📣 Announcement: ${nextText}`,
            createdAtIso: new Date().toISOString(),
          });
        }
        broadcastRoomSnapshot(room);
        return;
      }

      if (type === "pk_start") {
        if (!isHost && !isRoomAdmin && !isPlatformAdm) {
          sendWs(ws, { type: "error", message: "Only Host or Room Admin can start a PK Battle." });
          return;
        }
        const rawDuration = Math.round(Number(msg.durationSec || 180));
        const durationSec = rawDuration === 300 || rawDuration === 600 ? rawDuration : 180;
        const pkTitle =
          String(msg.title || "Crown Team PK").trim().slice(0, 42) || "Crown Team PK";
        const leftTeamName =
          String(msg.leftTeamName || "Team Ruby").trim().slice(0, 20) || "Team Ruby";
        const rightTeamName =
          String(msg.rightTeamName || "Team Sapphire").trim().slice(0, 20) || "Team Sapphire";
        const nowMs = Date.now();
        room.pkBattle = {
          pkId: `PK-${nowMs.toString(36).toUpperCase()}`,
          title: pkTitle,
          status: "active",
          durationSec,
          startedAtMs: nowMs,
          endsAtMs: nowMs + durationSec * 1000,
          leftTeamName,
          rightTeamName,
          leftScore: 0,
          rightScore: 0,
          winnerSide: null,
        };
        appendRoomMessage(room, {
          id: `PK-${crypto.randomBytes(4).toString("hex")}`,
          roomId: room.roomId,
          type: "system",
          senderPartyId: actor.partyId,
          senderName: actor.name,
          senderDp: actor.dp,
          senderLevel: actorLevel,
          senderCountry: actor.country,
          text: `⚔️ PK Battle Started! "${pkTitle}" (${leftTeamName} vs ${rightTeamName} · ${Math.round(durationSec / 60)} min)`,
          createdAtIso: new Date(nowMs).toISOString(),
        });
        broadcastRoomSnapshot(room);
        return;
      }

      if (type === "pk_end") {
        if (!isHost && !isRoomAdmin && !isPlatformAdm) {
          sendWs(ws, { type: "error", message: "Only Host or Room Admin can end the PK Battle." });
          return;
        }
        if (!room.pkBattle) return;
        const clearCompletely = Boolean(msg.clear);
        if (clearCompletely) {
          room.pkBattle = null;
        } else if (room.pkBattle.status === "active") {
          const pk = room.pkBattle;
          pk.status = "ended";
          pk.endsAtMs = Date.now();
          pk.winnerSide =
            pk.leftScore > pk.rightScore
              ? "left"
              : pk.rightScore > pk.leftScore
                ? "right"
                : "draw";
          const winnerLabel =
            pk.winnerSide === "draw"
              ? "It's a Draw!"
              : pk.winnerSide === "left"
                ? `${pk.leftTeamName} Wins!`
                : `${pk.rightTeamName} Wins!`;
          appendRoomMessage(room, {
            id: `PKEND-${crypto.randomBytes(4).toString("hex")}`,
            roomId: room.roomId,
            type: "system",
            senderPartyId: actor.partyId,
            senderName: actor.name,
            senderDp: actor.dp,
            senderLevel: actorLevel,
            senderCountry: actor.country,
            text: `⚔️ PK Battle Ended by ${actor.name}: ${pk.leftTeamName} ${pk.leftScore.toLocaleString("en-IN")} vs ${pk.rightScore.toLocaleString("en-IN")} ${pk.rightTeamName} — ${winnerLabel}`,
            createdAtIso: new Date().toISOString(),
          });
        }
        broadcastRoomSnapshot(room);
        return;
      }

      if (type === "host_close_room") {
        if (!isHost) {
          sendWs(ws, { type: "error", message: "Only the Room Host can close this room." });
          return;
        }
        forceCloseRoom(room.roomId, "Host ended the Live Party Room.");
        return;
      }

      if (type === "chat_send") {
        const text = String(msg.text || "").trim().replace(/\s+/g, " ").slice(0, 260);
        if (!text) return;
        const nowMs = Date.now();
        if (nowMs - client.lastChatAtMs < 650) {
          sendWs(ws, { type: "error", message: "Slow down a moment before sending another message." });
          return;
        }
        if (isTimeRestrictionActive(actor.globalCommentMutedUntilIso, nowMs)) {
          sendWs(ws, {
            type: "error",
            message: `You are muted from commenting by Admin (${formatRemainingRestriction(actor.globalCommentMutedUntilIso, nowMs)}).`,
          });
          return;
        }
        const roomMute = room.mutedUsers[actor.partyId];
        if (roomMute && isTimeRestrictionActive(roomMute.untilIso, nowMs)) {
          sendWs(ws, {
            type: "error",
            message: `You are muted in this room (${formatRemainingRestriction(roomMute.untilIso, nowMs)}).`,
          });
          return;
        }
        client.lastChatAtMs = nowMs;
        const levelMeta = calculatePartyLevel(actor.xp);
        const chatBubble = getPartyChatBubble(levelMeta.level, actor.equippedChatBubbleId);
        appendRoomMessage(room, {
          id: `MSG-${crypto.randomBytes(4).toString("hex")}`,
          roomId: room.roomId,
          type: "chat",
          senderPartyId: actor.partyId,
          senderName: actor.name,
          senderDp: actor.dp,
          senderLevel: levelMeta.level,
          senderCountry: actor.country,
          senderIsHost: isHost,
          senderIsRoomAdmin: room.roomAdmins.has(actor.partyId),
          senderIsPlatformAdmin: isPlatformAdm,
          senderIsOfficialAdmin: isOfficialPlatformId(actor.partyId),
          senderVerifiedBadge: actor.verifiedBadge || null,
          senderChatBubbleId: chatBubble.id,
          text,
          createdAtIso: new Date(nowMs).toISOString(),
        });
        return;
      }

      if (type === "reaction_send") {
        const requestedId = String(msg.reactionId || "").trim().toLowerCase();
        const spec = PARTY_SEAT_REACTIONS.find((r) => r.id === requestedId);
        if (!spec) return;
        const senderSeat = room.seats.find((s) => s.occupantPartyId === actor.partyId);

        let targetSeatIndex: number | null = null;
        let targetPartyId: string | null = null;
        let targetName: string | null = null;

        const rawTargetSeat =
          typeof msg.targetSeatIndex === "number"
            ? msg.targetSeatIndex
            : msg.targetSeatIndex !== undefined && msg.targetSeatIndex !== null
              ? Number(msg.targetSeatIndex)
              : NaN;
        const rawTargetPartyId = String(msg.targetPartyId || "").trim();

        const targetSeat = Number.isInteger(rawTargetSeat) && rawTargetSeat >= 0 && rawTargetSeat < room.seats.length
          ? room.seats[rawTargetSeat]
          : rawTargetPartyId
            ? room.seats.find(
                (s) =>
                  s.occupantPartyId &&
                  s.occupantPartyId.toLowerCase() === rawTargetPartyId.toLowerCase()
              )
            : undefined;

        if (targetSeat && targetSeat.occupantPartyId) {
          targetSeatIndex = targetSeat.seatIndex;
          targetPartyId = targetSeat.occupantPartyId;
          const targetUser = partyData.users.find((u) => u.partyId === targetSeat.occupantPartyId);
          targetName = targetUser?.name || targetSeat.occupantPartyId;
        }

        const senderLevel = calculatePartyLevel(actor.xp).level;
        broadcastToRoom(room.roomId, {
          type: "reaction_burst",
          id: `RX-${crypto.randomBytes(3).toString("hex")}`,
          reactionId: spec.id,
          category: spec.category,
          matchBanner: spec.matchBanner,
          label: spec.label,
          shortTag: spec.shortTag,
          accentHex: spec.accentHex,
          secondaryHex: spec.secondaryHex,
          senderPartyId: actor.partyId,
          senderName: actor.name,
          senderDp: actor.dp,
          senderLevel,
          senderSeatIndex: senderSeat ? senderSeat.seatIndex : null,
          targetSeatIndex,
          targetPartyId,
          targetName,
        });
        return;
      }

      // Helper to settle Ludo pot to human winner (shared Coin wallet with Slot game)
      const settleRoomLudoPot = (targetRoom: LiveRoomRuntime, latestDb: StoredPortalDatabase) => {
        const g = targetRoom.ludoGame;
        if (!g || g.phase !== "finished" || g.payoutSettled) return;
        const pot = Math.max(0, Math.round(g.potCredits || 0));
        g.payoutSettled = true;
        g.payoutWinnerCredits = pot;
        if (pot <= 0 || !g.winnerPartyId) return;
        const winnerPlayer = g.players.find((p) => p.partyId === g.winnerPartyId);
        if (!winnerPlayer || winnerPlayer.isBot) {
          appendRoomMessage(targetRoom, {
            id: `SYS-${crypto.randomBytes(4).toString("hex")}`,
            roomId: targetRoom.roomId,
            type: "system",
            senderPartyId: "SYSTEM",
            senderName: "TEAM PARTY",
            senderDp: "avatar:champagne-crown",
            senderLevel: 99,
            senderCountry: "India",
            text: `🤖 ${g.winnerName || "Bot"} won the Ludo pot of ${pot.toLocaleString()} Coins!`,
            createdAtIso: new Date().toISOString(),
          });
          return;
        }
        const winnerUser = getPartySlice(latestDb).users.find(
          (u) => u.partyId.toLowerCase() === winnerPlayer.partyId.toLowerCase()
        );
        if (winnerUser && adjustPartySlotCredits) {
          const credited = adjustPartySlotCredits(latestDb, winnerUser, pot);
          if (credited.ok) {
            appendUserWalletTx(winnerUser, {
              currency: "coins",
              type: "game_win",
              amount: pot,
              balanceAfter: credited.credits,
              note: `Room Ludo Win (+${pot.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.coinName})`,
            });
            saveDatabase(latestDb);
            emitWalletUpdateToUser(latestDb, winnerUser, { wonCredits: pot });
          }
        }
        appendRoomMessage(targetRoom, {
          id: `SYS-${crypto.randomBytes(4).toString("hex")}`,
          roomId: targetRoom.roomId,
          type: "system",
          senderPartyId: winnerUser?.partyId || winnerPlayer.partyId,
          senderName: winnerPlayer.name,
          senderDp: winnerPlayer.dp,
          senderLevel: winnerUser ? calculatePartyLevel(winnerUser.xp).level : 1,
          senderCountry: winnerUser?.country || "India",
          text: `🏆 ${winnerPlayer.name} won ${pot.toLocaleString()} Coins in Royal Ludo!`,
          createdAtIso: new Date().toISOString(),
        });
      };

      const scheduleRoomLudoBotTurn = (targetRoom: LiveRoomRuntime) => {
        clearRoomLudoBotTimer(targetRoom.roomId);
        const g = targetRoom.ludoGame;
        if (!targetRoom.isActive || !g || g.phase !== "playing") return;
        const turnPlayer = g.players[g.turnIndex];
        if (!turnPlayer?.isBot) return;

        const timer = setTimeout(() => {
          roomLudoBotTimers.delete(targetRoom.roomId);
          const live = liveRooms.get(targetRoom.roomId);
          if (!live || !live.isActive || !live.ludoGame || live.ludoGame.phase !== "playing") return;
          const activeBot = live.ludoGame.players[live.ludoGame.turnIndex];
          if (!activeBot?.isBot) return;

          if (!live.ludoGame.hasRolled) {
            const rolled = crypto.randomInt(1, 7);
            const rollRes = applyLudoDiceRoll(live.ludoGame, rolled);
            live.ludoGame = rollRes.nextState;
            broadcastRoomLudoUpdate(live);
            scheduleRoomLudoBotTurn(live);
            return;
          }

          const chosenToken = chooseSmartBotTokenIndex(live.ludoGame);
          const moveRes = applyLudoTokenMove(live.ludoGame, chosenToken);
          if (moveRes.ok) {
            live.ludoGame = moveRes.nextState;
            if (live.ludoGame.phase === "finished") {
              settleRoomLudoPot(live, ensureDatabase());
            }
            broadcastRoomLudoUpdate(live);
            scheduleRoomLudoBotTurn(live);
          }
        }, !g.hasRolled ? 780 : 650);

        roomLudoBotTimers.set(targetRoom.roomId, timer);
      };

      // Live Party Room Multiplayer Ludo Game Actions (Server-Authoritative + Bots + Invites + Unified Coins)
      if (type === "ludo_open") {
        if (!room.ludoGame) {
          const roomCode = generateUniqueLudoCode();
          room.ludoGame = {
            phase: "lobby",
            players: [
              {
                partyId: actor.partyId,
                name: actor.name,
                dp: actor.dp,
                color: LUDO_COLORS[0],
                tokens: [-1, -1, -1, -1],
                finishedCount: 0,
              },
            ],
            turnIndex: 0,
            diceValue: null,
            hasRolled: false,
            consecutiveSixes: 0,
            winnerPartyId: null,
            winnerName: null,
            betCredits: 0,
            potCredits: 0,
            payoutSettled: false,
            roomCode,
            maxPlayers: 4,
            tableSource: "room",
            lastEvent: `${actor.name} opened Ludo · Code ${roomCode}`,
            updatedAtMs: Date.now(),
          };
          broadcastToRoom(room.roomId, { type: "ludo_state", ludoGame: room.ludoGame });
          appendRoomMessage(room, {
            id: `SYS-${crypto.randomBytes(4).toString("hex")}`,
            roomId: room.roomId,
            type: "system",
            senderPartyId: actor.partyId,
            senderName: actor.name,
            senderDp: actor.dp,
            senderLevel: actorLevel,
            senderCountry: actor.country,
            text: `🎲 ${actor.name} opened a Live Ludo Table in the room! Tap Room Hub or Invite to join!`,
            createdAtIso: new Date().toISOString(),
          });
        } else {
          sendWs(ws, { type: "ludo_state", ludoGame: room.ludoGame });
        }
        return;
      }

      if (type === "ludo_set_bet") {
        const g = room.ludoGame;
        if (!g || g.phase !== "lobby") return;
        const canEdit = isHost || g.players[0]?.partyId === actor.partyId;
        if (!canEdit) {
          sendWs(ws, { type: "error", message: "Only the Table Creator or Host can change coin bet." });
          return;
        }
        const nextBet = Math.round(Number(msg.betCredits || 0));
        if (!ALLOWED_LUDO_BETS.has(nextBet)) {
          sendWs(ws, { type: "error", message: "Unsupported Ludo bet amount." });
          return;
        }
        const services = getPartyServiceSettings(db);
        if (nextBet > 0 && !services.gameWalletServiceEnabled && !isTrialAdminUser(db, actor.partyId)) {
          sendWs(ws, {
            type: "error",
            message: "Coin Ludo stakes are currently paused (Admin trial only). Choose Free Play!",
          });
          return;
        }
        g.betCredits = nextBet;
        g.potCredits = nextBet * g.players.length;
        g.lastEvent = nextBet > 0
          ? `🪙 ${actor.name} set match bet to ${nextBet.toLocaleString()} ${PARTY_WALLET_CONFIG.coinName} per player!`
          : `🎮 ${actor.name} switched Ludo table to Free Play.`;
        g.updatedAtMs = Date.now();
        broadcastRoomLudoUpdate(room);
        return;
      }

      if (type === "ludo_set_max_players") {
        const g = room.ludoGame;
        if (!g || g.phase !== "lobby") return;
        const canEdit = isHost || g.players[0]?.partyId === actor.partyId;
        if (!canEdit) return;
        const nextMax: 2 | 4 = Number(msg.maxPlayers) === 2 ? 2 : 4;
        g.maxPlayers = nextMax;
        if (g.players.length > nextMax) {
          g.players = g.players.slice(0, nextMax);
        }
        if (nextMax === 2 && g.players.length === 2) {
          g.players[0].color = "red";
          g.players[1].color = "yellow";
        }
        g.potCredits = (g.betCredits || 0) * g.players.length;
        g.updatedAtMs = Date.now();
        broadcastRoomLudoUpdate(room);
        return;
      }

      if (type === "ludo_add_bot") {
        const g = room.ludoGame;
        if (!g || g.phase !== "lobby") {
          sendWs(ws, { type: "error", message: "Open or reset the Ludo table to add a Bot." });
          return;
        }
        if (g.players.length >= 4) {
          sendWs(ws, { type: "error", message: "Ludo table is full (4/4 players)." });
          return;
        }
        const takenColors = new Set(g.players.map((p) => p.color));
        const nextColor = LUDO_COLORS.find((c) => !takenColors.has(c));
        if (!nextColor) return;
        const botLabels = ["Rani Bot", "Raja Bot", "Nawab Bot", "Maharani Bot"];
        const botDps = ["avatar:royal-queen", "avatar:champagne-crown", "avatar:gold-emperor", "avatar:diamond-diva"];
        const existingBotCount = g.players.filter((p) => p.isBot).length;
        const botIndex = existingBotCount % botLabels.length;
        g.players.push({
          partyId: `BOT-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
          name: botLabels[botIndex],
          dp: botDps[botIndex],
          color: nextColor,
          tokens: [-1, -1, -1, -1],
          finishedCount: 0,
          isBot: true,
        });
        g.potCredits = (g.betCredits || 0) * g.players.length;
        g.lastEvent = `🤖 ${botLabels[botIndex]} joined the Ludo table! (${g.players.length}/4)`;
        g.updatedAtMs = Date.now();
        broadcastRoomLudoUpdate(room);
        return;
      }

      if (type === "ludo_remove_bot") {
        const g = room.ludoGame;
        if (!g || g.phase !== "lobby") return;
        const targetBotId = String(msg.botPartyId || "").trim();
        const idx = g.players.findIndex((p) => p.isBot && (!targetBotId || p.partyId === targetBotId));
        if (idx === -1) return;
        const [removed] = g.players.splice(idx, 1);
        g.potCredits = (g.betCredits || 0) * g.players.length;
        g.lastEvent = `Removed ${removed.name} from the table.`;
        g.updatedAtMs = Date.now();
        broadcastRoomLudoUpdate(room);
        return;
      }

      if (type === "ludo_invite") {
        const g = room.ludoGame;
        if (!g) {
          sendWs(ws, { type: "error", message: "Open the Ludo table first before inviting." });
          return;
        }
        if (g.phase !== "lobby") {
          sendWs(ws, { type: "error", message: "Game already started. Reset table to invite players." });
          return;
        }
        const targetPartyId = String(msg.targetPartyId || "").trim();
        if (!targetPartyId || targetPartyId === actor.partyId) return;
        const targetUser = partyData.users.find(
          (u) => u.partyId.toLowerCase() === targetPartyId.toLowerCase()
        );
        if (!targetUser) {
          sendWs(ws, { type: "error", message: "Player not found." });
          return;
        }
        if (g.players.some((p) => p.partyId === targetUser.partyId)) {
          sendWs(ws, { type: "info", message: `${targetUser.name} is already on the Ludo table!` });
          return;
        }
        const invite: PartyLudoInvite = {
          inviteId: `LINV-${crypto.randomBytes(4).toString("hex")}`,
          roomId: room.roomId,
          roomTitle: room.title,
          fromPartyId: actor.partyId,
          fromName: actor.name,
          fromDp: actor.dp,
          betCredits: g.betCredits || 0,
          createdAtIso: new Date().toISOString(),
          expiresAtMs: Date.now() + 30_000,
        };
        const sent = sendToPartyUser(targetUser.partyId, {
          type: "ludo_invite_received",
          invite,
        });
        sendWs(ws, {
          type: "info",
          message: sent > 0
            ? `🎲 Sent Ludo invite to ${targetUser.name}!`
            : `${targetUser.name} appears offline right now.`,
        });
        return;
      }

      if (type === "ludo_join") {
        if (!room.ludoGame) {
          sendWs(ws, { type: "error", message: "Open the Ludo table first." });
          return;
        }
        const g = room.ludoGame;
        if (g.phase !== "lobby") {
          sendWs(ws, { type: "error", message: "Match already running. Wait for next round!" });
          return;
        }
        if (g.players.some((p) => p.partyId === actor.partyId)) {
          sendWs(ws, { type: "ludo_state", ludoGame: g });
          return;
        }
        if (g.players.length >= 4) {
          sendWs(ws, { type: "error", message: "Ludo Table is full (4/4 players)." });
          return;
        }
        const takenColors = new Set(g.players.map((p) => p.color));
        const nextColor = LUDO_COLORS.find((c) => !takenColors.has(c));
        if (!nextColor) return;
        g.players.push({
          partyId: actor.partyId,
          name: actor.name,
          dp: actor.dp,
          color: nextColor,
          tokens: [-1, -1, -1, -1],
          finishedCount: 0,
        });
        g.potCredits = (g.betCredits || 0) * g.players.length;
        g.lastEvent = `${actor.name} joined the Ludo table! (${g.players.length}/4)`;
        g.updatedAtMs = Date.now();
        broadcastRoomLudoUpdate(room);
        return;
      }

      if (type === "ludo_leave") {
        const g = room.ludoGame;
        if (!g) return;
        const idx = g.players.findIndex((p) => p.partyId === actor.partyId);
        if (idx === -1) return;
        g.players.splice(idx, 1);
        const remainingHumans = g.players.filter((p) => !p.isBot);
        if (g.players.length === 0 || (g.phase === "playing" && remainingHumans.length === 0)) {
          clearRoomLudoBotTimer(room.roomId);
          room.ludoGame = null;
          broadcastToRoom(room.roomId, { type: "ludo_state", ludoGame: null });
          return;
        }
        if (g.phase === "playing" && g.players.length === 1) {
          clearRoomLudoBotTimer(room.roomId);
          g.phase = "finished";
          g.winnerPartyId = g.players[0].partyId;
          g.winnerName = g.players[0].name;
          g.lastEvent = `👑 ${g.players[0].name} won by walkover after ${actor.name} left!`;
          settleRoomLudoPot(room, db);
        } else {
          if (g.turnIndex >= g.players.length) g.turnIndex = 0;
          if (g.phase === "lobby") {
            g.potCredits = (g.betCredits || 0) * g.players.length;
          }
          g.lastEvent = `${actor.name} left the Ludo table.`;
        }
        g.updatedAtMs = Date.now();
        broadcastRoomLudoUpdate(room);
        if (g.phase === "playing") {
          scheduleRoomLudoBotTurn(room);
        }
        return;
      }

      if (type === "ludo_start") {
        const g = room.ludoGame;
        if (!g || g.phase !== "lobby") return;
        const inTable = g.players.some((p) => p.partyId === actor.partyId);
        if (!inTable && !isHost) {
          sendWs(ws, { type: "error", message: "Join the Ludo table to start the game." });
          return;
        }
        if (g.players.length < 2) {
          sendWs(ws, { type: "error", message: "Add at least 1 Room Player or Bot (2+ total) to start!" });
          return;
        }
        const stake = Math.max(0, Math.round(g.betCredits || 0));
        const services = getPartyServiceSettings(db);
        if (stake > 0 && !services.gameWalletServiceEnabled && !isTrialAdminUser(db, actor.partyId)) {
          sendWs(ws, {
            type: "error",
            message: "Coin Ludo stakes are currently paused (Admin trial only). Switch bet to Free Play!",
          });
          return;
        }
        if (stake > 0 && getPartySlotCredits && adjustPartySlotCredits) {
          const humanUsers: { playerIdx: number; user: PartyUserProfile }[] = [];
          for (let i = 0; i < g.players.length; i++) {
            const p = g.players[i];
            if (p.isBot) continue;
            const u = partyData.users.find((x) => x.partyId.toLowerCase() === p.partyId.toLowerCase());
            if (!u) {
              sendWs(ws, { type: "error", message: `Player ${p.name} wallet unavailable.` });
              return;
            }
            const bal = getPartySlotCredits(db, u);
            if (bal < stake) {
              sendWs(ws, {
                type: "error",
                message: `${p.name} needs ${stake.toLocaleString()} ${PARTY_WALLET_CONFIG.coinName} (has ${bal.toLocaleString()}).`,
              });
              return;
            }
            humanUsers.push({ playerIdx: i, user: u });
          }
          for (const h of humanUsers) {
            const res = adjustPartySlotCredits(db, h.user, -stake);
            if (res.ok) {
              g.players[h.playerIdx].paidStakeCredits = stake;
              appendUserWalletTx(h.user, {
                currency: "coins",
                type: "game_bet",
                amount: -stake,
                balanceAfter: res.credits,
                note: `Room Ludo stake (${stake.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.coinName})`,
              });
              saveDatabase(db);
              emitWalletUpdateToUser(db, h.user);
            }
          }
        }
        g.potCredits = stake * g.players.length;
        g.payoutSettled = false;
        g.payoutWinnerCredits = 0;
        g.phase = "playing";
        g.turnIndex = 0;
        g.diceValue = null;
        g.hasRolled = false;
        g.consecutiveSixes = 0;
        g.winnerPartyId = null;
        g.winnerName = null;
        for (const p of g.players) {
          p.tokens = [-1, -1, -1, -1];
          p.finishedCount = 0;
        }
        g.lastEvent = g.potCredits > 0
          ? `🪙 Pot ${g.potCredits.toLocaleString()} Coins! ${g.players[0].name}'s turn to roll.`
          : `🎲 Match started! ${g.players[0].name}'s turn to roll.`;
        g.updatedAtMs = Date.now();
        broadcastRoomLudoUpdate(room);
        scheduleRoomLudoBotTurn(room);
        return;
      }

      if (type === "ludo_roll") {
        const g = room.ludoGame;
        if (!g || g.phase !== "playing" || g.hasRolled) return;
        const turnPlayer = g.players[g.turnIndex];
        if (!turnPlayer || turnPlayer.partyId !== actor.partyId) {
          sendWs(ws, { type: "error", message: "Wait for your turn in Ludo!" });
          return;
        }
        const rolled = crypto.randomInt(1, 7);
        const res = applyLudoDiceRoll(g, rolled);
        room.ludoGame = res.nextState;
        broadcastRoomLudoUpdate(room);
        scheduleRoomLudoBotTurn(room);
        return;
      }

      if (type === "ludo_move") {
        const g = room.ludoGame;
        if (!g || g.phase !== "playing" || !g.hasRolled) return;
        const turnPlayer = g.players[g.turnIndex];
        if (!turnPlayer || turnPlayer.partyId !== actor.partyId) return;
        const tokenIndex = Number(msg.tokenIndex);
        const res = applyLudoTokenMove(g, tokenIndex);
        if (!res.ok) return;
        room.ludoGame = res.nextState;
        if (res.nextState.phase === "finished") {
          clearRoomLudoBotTimer(room.roomId);
          settleRoomLudoPot(room, db);
        }
        broadcastRoomLudoUpdate(room);
        if (res.nextState.phase === "playing") {
          scheduleRoomLudoBotTurn(room);
        }
        return;
      }

      if (type === "ludo_reset") {
        clearRoomLudoBotTimer(room.roomId);
        const closeTable = Boolean(msg.close);
        if (closeTable && isHost) {
          room.ludoGame = null;
          broadcastToRoom(room.roomId, { type: "ludo_state", ludoGame: null });
          return;
        }
        if (!room.ludoGame) return;
        const g = room.ludoGame;
        g.phase = "lobby";
        g.turnIndex = 0;
        g.diceValue = null;
        g.hasRolled = false;
        g.consecutiveSixes = 0;
        g.winnerPartyId = null;
        g.winnerName = null;
        g.payoutSettled = false;
        g.payoutWinnerCredits = 0;
        g.potCredits = (g.betCredits || 0) * g.players.length;
        for (const p of g.players) {
          p.tokens = [-1, -1, -1, -1];
          p.finishedCount = 0;
          p.paidStakeCredits = 0;
        }
        g.lastEvent = `${actor.name} reset the Ludo table for a fresh match!`;
        g.updatedAtMs = Date.now();
        broadcastRoomLudoUpdate(room);
        return;
      }

      if (type === "webrtc_resync") {
        for (const peer of connectedClients) {
          if (
            peer !== client &&
            peer.roomId === room.roomId &&
            peer.ws.readyState === WebSocket.OPEN
          ) {
            sendWs(peer.ws, {
              type: "webrtc_peer_ready",
              fromPartyId: actor.partyId,
            });
          }
        }
        return;
      }

      // Free Peer-to-Peer WebRTC Voice Signaling strictly scoped to participants in the same room
      if (type === "webrtc_offer" || type === "webrtc_answer" || type === "webrtc_ice") {
        if (type === "webrtc_offer" && isTimeRestrictionActive(actor.globalMicBannedUntilIso)) {
          return;
        }
        const toPartyId = String(msg.toPartyId || "").trim();
        if (!toPartyId || toPartyId === actor.partyId) return;
        for (const peer of connectedClients) {
          if (
            peer.roomId === room.roomId &&
            peer.partyId === toPartyId &&
            peer.ws.readyState === WebSocket.OPEN
          ) {
            sendWs(peer.ws, {
              type,
              fromPartyId: actor.partyId,
              sdp: msg.sdp,
              candidate: msg.candidate,
            });
          }
        }
      }
    });

    ws.on("close", () => {
      connectedClients.delete(client);
      if (client.partyId) {
        markPartyUserOffline(ensureDatabase(), client.partyId, client);
      }
      deferUserDisconnectWithGrace(client);
    });

    ws.on("error", () => {
      connectedClients.delete(client);
      if (client.partyId) {
        markPartyUserOffline(ensureDatabase(), client.partyId, client);
      }
      deferUserDisconnectWithGrace(client);
    });
  });

  // Auto-settle active PK battles promptly when their countdown reaches 0
  setInterval(() => {
    for (const room of liveRooms.values()) {
      if (room.isActive && room.pkBattle && room.pkBattle.status === "active") {
        if (syncRoomPkState(room)) {
          broadcastRoomSnapshot(room);
        }
      }
    }
  }, 1500);

  // Immediate 7-day message retention sweep on startup
  {
    const startupDb = ensureDatabase();
    if (pruneExpiredDirectMessages(startupDb)) {
      saveDatabase(startupDb);
      schedulePartySheetPush(false);
    }
  }

  // Track real Host live time (Today & Weekly Mon-Sun IST) without touching XP/Level, and auto-prune expired weeks & 7-day messages
  setInterval(() => {
    const db = ensureDatabase();
    const partyData = getPartySlice(db);
    const todayKey = getPartyDailyDateKey();
    const weekKey = getWeeklyLiveRecordMeta().weekStartDateKey;
    let changed = pruneExpiredHostAndAgencyRecords(db);
    if (pruneExpiredDirectMessages(db)) {
      changed = true;
    }
    pruneExpiredLiveRoomMessages();

    for (const room of liveRooms.values()) {
      if (!room.isActive) continue;
      const host = partyData.users.find(
        (u) => u.partyId.toLowerCase() === room.hostPartyId.toLowerCase()
      );
      if (!host) continue;
      const hostConnected =
        hasActiveSocketForParty(host.partyId) ||
        room.seats.some((s) => s.occupantPartyId?.toLowerCase() === host.partyId.toLowerCase());
      if (!hostConnected) continue;

      if (host.liveMinutesDateKey !== todayKey) {
        host.liveMinutesDateKey = todayKey;
        host.todayLiveMinutes = 0;
      }
      if (host.weeklyLiveWeekKey !== weekKey) {
        host.weeklyLiveWeekKey = weekKey;
        host.weeklyLiveMinutes = 0;
      }
      host.todayLiveMinutes = Math.max(0, Math.round(host.todayLiveMinutes || 0)) + 1;
      host.weeklyLiveMinutes = Math.max(0, Math.round(host.weeklyLiveMinutes || 0)) + 1;
      addUserRolling15dStat(host, todayKey, { m: 1 });
      host.sheetSynced = false;
      changed = true;
    }

    if (changed) {
      saveDatabase(db);
    }
  }, 60_000);

  return { getActivePartyRoomSummaries, reconcileLiveStateAfterSheetPull };
}
