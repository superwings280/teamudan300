import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import { createServer as createViteServer } from "vite";
import {
  createDefaultPartyData,
  deduplicatePartyUsersByIdentity,
  enforceProfessionalLaunchState,
  getPartySlice,
  registerPartyRoomServer,
} from "./server/partyRoomServer.ts";
import { createDefaultPortalDatabase, createDefaultSlotData } from "./src/data/defaults.ts";
import {
  calculateAgeFromDob,
  calculatePartyLevel,
  getPartyDailyDateKey,
  getWeeklyLiveRecordMeta,
  getXpThresholdForLevel,
  isOfficialPlatformId,
  isTimeRestrictionActive,
  normalizeCanonicalEmail,
  resolvePlatformAdminIds,
  pruneWeeklyTopGifters,
} from "./src/lib/partyEngine.ts";
import {
  DEFAULT_PARTY_CURRENCY_CONFIG,
  DEFAULT_PARTY_SERVICE_SETTINGS,
  PARTY_WALLET_CONFIG,
  pruneRolling15dStats,
} from "./src/lib/partyWalletCatalog.ts";
import type {
  PartyCurrencyConfig,
  PartyDirectMessage,
  PartyGender,
  PartyNotification,
  PartyProfileFrameId,
  PartyReportPenaltyType,
  PartyReportRecord,
  PartyRoomMuteRecord,
  PartyRoomTheme,
  PartyServiceSettings,
  PartySystemMessage,
  PartyUserProfile,
  PartyWalletTransaction,
  PartyWeeklyTopSupporter,
  PartyWithdrawalRequest,
  StoredPartyRoomRecord,
} from "./src/types/party.ts";
import {
  LUCKY_DROP_COOLDOWN_MS,
  PROGRESSIVE_JACKPOT_SEED,
  SLOT_BET_OPTIONS,
  SLOT_TOTAL_WEIGHT,
  buildDailyIstLeaderboard,
  buildIstLeaderboardForDay,
  detectNearMissColumns,
  evaluateSlotGrid,
  getIstDateKey,
  getNextIstMidnightIso,
  pickWeightedSymbol,
} from "./src/lib/slotEngine.ts";
import { normalizePortalUrl } from "./src/lib/url.ts";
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
  SheetSyncSnapshot,
  SheetSyncTombstones,
  StoredPortalDatabase,
} from "./src/types/portal.ts";
import type {
  SheetProfileSyncBaseline,
  SlotDailyTop3ArchiveRecord,
  SlotDatabaseSlice,
  SlotPlayerProfile,
  SlotPublicTop3WinnerRecord,
  SlotRankingEntry,
  SlotRedemptionRecord,
  SlotRedemptionStatus,
  SlotSymbolId,
  SlotWinTier,
} from "./src/types/slot.ts";

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "udan-portal.json");
const SESSION_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const PLAYER_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const PLAYER_COOKIE_NAME = "udan_player_session";
const PLAYER_SESSION_SECRET_FILE = path.join(DATA_DIR, ".player-session-secret");

const DEFAULT_LINKED_SHEET_ID = "19mfLAsrqVW5WBbGveG3W4ctYUpdJUL2JNiKWgYGb9SI";
const DEFAULT_SHEET_WEBHOOK_URL =
  "https://script.google.com/macros/s/AKfycbzcal0_2cj6NcKVjAQIQPUooZcKoEbIcMA9UspPIaoe5SrpKGYBmqCfxfPPn0xgtULsjw/exec";

function computeDeterministicSessionSecret(): string {
  const fromEnv = String(process.env.PLAYER_SESSION_SECRET || "").trim();
  if (fromEnv) return fromEnv;
  let firebaseSeed = "";
  try {
    const cfgPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8")) as {
        projectId?: string;
        appId?: string;
        oAuthClientId?: string;
      };
      firebaseSeed = `${cfg.projectId || ""}|${cfg.appId || ""}|${cfg.oAuthClientId || ""}`;
    }
  } catch {
    // Fallback to sheet ID seed
  }
  return crypto
    .createHash("sha256")
    .update(`team-udan-persistent-session-v1|${firebaseSeed}|${DEFAULT_LINKED_SHEET_ID}`)
    .digest("hex");
}

function resolveLegacyFileSessionSecret(primarySecret: string): string | undefined {
  try {
    if (fs.existsSync(PLAYER_SESSION_SECRET_FILE)) {
      const saved = fs.readFileSync(PLAYER_SESSION_SECRET_FILE, "utf8").trim();
      if (saved.length >= 32 && saved !== primarySecret) {
        return saved;
      }
    }
  } catch {
    // Ignore read error
  }
  return undefined;
}

const PLAYER_SESSION_SECRET = computeDeterministicSessionSecret();
const LEGACY_PLAYER_SESSION_SECRET = resolveLegacyFileSessionSecret(PLAYER_SESSION_SECRET);

interface AdminSession {
  username: string;
  expiresAt: number;
}

const adminSessions = new Map<string, AdminSession>();
const revokedPlayerSessionIds = new Set<string>();
const playerAuthRateLimiter = new Map<string, { count: number; resetAt: number }>();
const liveClients = new Set<Response>();
let cachedDb: StoredPortalDatabase | null = null;

function normalizePoppoIdKey(value: string): string {
  return String(value || "").trim().toLowerCase();
}

function normalizeNameKey(value: string): string {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function normalizePhoneDigits(value: string): string {
  return String(value || "").replace(/\D/g, "");
}

function phonesMatch(a: string, b: string): boolean {
  const da = normalizePhoneDigits(a);
  const db = normalizePhoneDigits(b);
  if (!da || !db) return false;
  if (da === db) return true;
  if (da.length >= 10 && db.length >= 10) {
    return da.slice(-10) === db.slice(-10);
  }
  return false;
}

function sanitizeSlotProfileForClient(profile: SlotPlayerProfile): SlotPlayerProfile {
  const clean: SlotPlayerProfile = { ...profile };
  delete clean.passwordHash;
  return clean;
}

const VALID_SCRYPT_HASH_RE = /^scrypt[:$][a-f0-9]{16,128}[:$][a-f0-9]{32,256}$/i;
const SHEET_DP_IMG_PREFIX = "dpimg:";
const MAX_SHEET_DP_CHARS = 44000;

/**
 * Encodes a player's DP for Google Sheet storage.
 * Compact custom base64 photos are stored with a `dpimg:` prefix so even previously
 * deployed Apps Script versions preserve the full photo inside the cell instead of
 * stripping `data:image/` to a placeholder string.
 */
function encodeDpForSheet(rawDp: string): string {
  const clean = sanitizeSlotDp(rawDp);
  if (clean.startsWith("data:image/")) {
    const encoded = `${SHEET_DP_IMG_PREFIX}${clean.slice("data:image/".length)}`;
    if (encoded.length <= MAX_SHEET_DP_CHARS) {
      return encoded;
    }
    return "Custom Uploaded DP";
  }
  return clean;
}

function decodeDpFromSheet(rawDp: unknown): string {
  const clean = String(rawDp || "").trim();
  if (!clean || clean === "Custom Uploaded DP") return "";
  if (clean.startsWith(SHEET_DP_IMG_PREFIX)) {
    const restored = `data:image/${clean.slice(SHEET_DP_IMG_PREFIX.length)}`;
    const valid = sanitizeSlotDp(restored);
    return valid.startsWith("data:image/") ? valid : "";
  }
  if (clean.startsWith("data:image/")) {
    const valid = sanitizeSlotDp(clean);
    return valid.startsWith("data:image/") ? valid : "";
  }
  if (clean.startsWith("avatar:") && /^avatar:[a-z0-9-]+$/i.test(clean)) {
    return clean;
  }
  return "";
}

/**
 * Serializes a SlotPlayerProfile strictly for the allowlisted Google Apps Script Sheet sync.
 * Includes the salted scrypt `pinHash` (NEVER plaintext) and encoded custom DP so returning
 * players keep both instant PIN login and their custom photo across server restarts.
 */
function serializeSlotProfileForSheet(
  profile: SlotPlayerProfile
): SlotPlayerProfile & { pinHash: string } {
  const safe = sanitizeSlotProfileForClient(profile);
  return {
    ...safe,
    dp: encodeDpForSheet(safe.dp),
    pinHash:
      typeof profile.passwordHash === "string" && VALID_SCRYPT_HASH_RE.test(profile.passwordHash)
        ? profile.passwordHash
        : "",
  };
}

function encodePartyDpForSheet(rawDp: string): string {
  const clean = String(rawDp || "").trim();
  if (!clean) return "avatar:champagne-crown";
  if (clean.startsWith("https://") && clean.length <= 2048) {
    return clean;
  }
  return encodeDpForSheet(clean);
}

function decodePartyDpFromSheet(rawDp: unknown): string {
  const clean = String(rawDp || "").trim();
  if (!clean || clean === "Custom Uploaded DP") return "";
  if (clean.startsWith("https://") && clean.length <= 2048) {
    try {
      const parsed = new URL(clean);
      if (parsed.protocol === "https:") return clean;
    } catch {
      return "";
    }
  }
  return decodeDpFromSheet(clean);
}

function parseSheetRestrictionCell(rawVal: unknown, previousVal: string): string {
  const s = String(rawVal ?? "").trim();
  if (!s || /^(UNBAN|UNMUTE|ACTIVE|NONE|CLEAR|LIFT|0|NO|FALSE)$/i.test(s)) {
    return "";
  }
  if (/^(PERMANENT|PERM|FOREVER|BANNED|MUTED)$/i.test(s)) {
    return "PERMANENT";
  }
  const relMatch = /^(\d{1,4})\s*(m|min|mins|h|hr|hrs|hour|hours|d|day|days)$/i.exec(s);
  if (relMatch) {
    const qty = Number(relMatch[1]);
    const unit = relMatch[2].toLowerCase();
    if (Number.isFinite(qty) && qty > 0) {
      let ms = qty * 3600 * 1000;
      if (unit.startsWith("m")) ms = qty * 60 * 1000;
      else if (unit.startsWith("d")) ms = qty * 24 * 3600 * 1000;
      return new Date(Date.now() + ms).toISOString();
    }
  }
  const ts = Date.parse(s);
  if (!Number.isNaN(ts)) {
    return new Date(ts).toISOString();
  }
  return previousVal;
}

function canonicalizeRestrictionValue(rawVal: unknown): string {
  const s = String(rawVal ?? "").trim();
  if (!s) return "";
  if (/^PERMANENT$/i.test(s)) return "PERMANENT";
  const ts = Date.parse(s);
  if (!Number.isNaN(ts)) {
    return String(Math.floor(ts / 1000));
  }
  return s.toUpperCase();
}

const VALID_PARTY_FRAME_IDS = new Set<string>([
  "bronze-ember",
  "silver-wing",
  "emerald-lotus",
  "sapphire-crown",
  "ruby-phoenix",
  "amethyst-nebula",
  "sovereign-gold",
  "mythic-diamond",
]);

function sanitizePartyFrameId(raw: unknown): PartyProfileFrameId | undefined {
  const val = String(raw || "").trim();
  return VALID_PARTY_FRAME_IDS.has(val) ? (val as PartyProfileFrameId) : undefined;
}

function serializePartyUserForSheet(user: PartyUserProfile): Record<string, unknown> {
  const age = calculateAgeFromDob(user.dob);
  const lvl = calculatePartyLevel(user.xp).level;
  return {
    partyId: user.partyId,
    googleUid: user.googleUid,
    email: user.email || "",
    name: user.name,
    gender: user.gender,
    dob: user.dob || "",
    age: age ?? "",
    country: user.country || "India",
    dp: encodePartyDpForSheet(user.dp),
    bio: user.bio || "",
    xp: Math.max(0, Math.round(user.xp || 0)),
    level: lvl,
    watchMinutesTotal: Math.max(0, Math.round(user.watchMinutesTotal || 0)),
    liveMinutesTotal: Math.max(0, Math.round(user.liveMinutesTotal || 0)),
    sharesCount: Math.max(0, Math.round(user.sharesCount || 0)),
    dailyShareDateKey: user.dailyShareDateKey || "",
    dailyShareCount: Math.max(0, Math.round(user.dailyShareCount || 0)),
    equippedFrameId: user.equippedFrameId || "",
    equippedEntryBadgeId: user.equippedEntryBadgeId || "",
    privacyAccepted: Boolean(user.privacyAccepted),
    profileCompleted: Boolean(user.profileCompleted),
    bannedUntilIso: user.bannedUntilIso || "",
    banReason: user.banReason || "",
    globalCommentMutedUntilIso: user.globalCommentMutedUntilIso || "",
    globalMuteReason: user.globalMuteReason || "",
    globalMicBannedUntilIso: user.globalMicBannedUntilIso || "",
    globalMicBanReason: user.globalMicBanReason || "",
    blacklist: Array.isArray(user.blacklist) ? user.blacklist : [],
    followers: Array.isArray(user.followers) ? user.followers : [],
    following: Array.isArray(user.following) ? user.following : [],
    createdAtIso: user.createdAtIso || "",
    updatedAtIso: user.updatedAtIso || "",
  };
}

function serializePartyRoomForSheet(
  room: StoredPartyRoomRecord,
  users: PartyUserProfile[]
): Record<string, unknown> {
  const host = users.find((u) => u.partyId === room.hostPartyId);
  return {
    roomId: room.roomId,
    title: room.title,
    notice: room.notice,
    hostPartyId: room.hostPartyId,
    hostName: host?.name || room.hostPartyId,
    isLocked: Boolean(room.isLocked),
    theme: room.theme || "vanijya-crown",
    isActive: Boolean(room.isActive),
    mutedUsers: room.mutedUsers || {},
    createdAtIso: room.createdAtIso || "",
    updatedAtIso: new Date().toISOString(),
  };
}

function parseCookieHeader(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
  return req.secure || forwardedProto.split(",")[0].trim() === "https";
}

function setPlayerSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = Math.floor(PLAYER_SESSION_TTL_MS / 1000);
  const secureAttrs = isHttpsRequest(req)
    ? "; Secure; SameSite=None; Partitioned"
    : "; SameSite=Lax";
  res.setHeader(
    "Set-Cookie",
    `${PLAYER_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Max-Age=${maxAgeSec}${secureAttrs}`
  );
}

function clearPlayerSessionCookie(req: Request, res: Response): void {
  const secureAttrs = isHttpsRequest(req)
    ? "; Secure; SameSite=None; Partitioned"
    : "; SameSite=Lax";
  res.setHeader(
    "Set-Cookie",
    `${PLAYER_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0${secureAttrs}`
  );
}

function signPlayerSessionToken(poppoId: string): { token: string; sid: string } {
  const sid = crypto.randomBytes(12).toString("hex");
  const now = Date.now();
  const payload = {
    sid,
    poppoId,
    iat: now,
    exp: now + PLAYER_SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", PLAYER_SESSION_SECRET)
    .update(encoded)
    .digest("hex");
  return { token: `${encoded}.${sig}`, sid };
}

function verifyPlayerSessionToken(token: string): { sid: string; poppoId: string } | null {
  const trimmed = String(token || "").trim();
  const dotIdx = trimmed.indexOf(".");
  if (dotIdx <= 0) return null;
  const encoded = trimmed.slice(0, dotIdx);
  const sig = trimmed.slice(dotIdx + 1);
  if (!encoded || !sig || sig.length !== 64) return null;
  const expectedPrimary = crypto
    .createHmac("sha256", PLAYER_SESSION_SECRET)
    .update(encoded)
    .digest("hex");
  const expectedLegacy = LEGACY_PLAYER_SESSION_SECRET
    ? crypto.createHmac("sha256", LEGACY_PLAYER_SESSION_SECRET).update(encoded).digest("hex")
    : "";
  if (
    !timingSafeStringEqual(sig, expectedPrimary) &&
    !(expectedLegacy && timingSafeStringEqual(sig, expectedLegacy))
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as {
      sid?: string;
      poppoId?: string;
      exp?: number;
    };
    if (
      !parsed.sid ||
      !parsed.poppoId ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    if (revokedPlayerSessionIds.has(parsed.sid)) {
      return null;
    }
    return { sid: parsed.sid, poppoId: parsed.poppoId };
  } catch {
    return null;
  }
}

function isTrustedSameOriginMutation(req: Request): boolean {
  if (String(req.headers["x-requested-with"] || "").toLowerCase() === "xmlhttprequest") {
    return true;
  }
  const origin = String(req.headers.origin || "").trim();
  if (!origin) return false;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const expectedHost = String(req.headers["x-forwarded-host"] || req.headers.host || "")
      .split(",")[0]
      .trim()
      .toLowerCase();
    return Boolean(expectedHost && originHost === expectedHost);
  } catch {
    return false;
  }
}

const PARTY_SESSION_COOKIE_NAME = "udan_party_session";

function verifyPartyTokenForSlot(token: string): { sid: string; partyId: string } | null {
  const trimmed = String(token || "").trim();
  const dotIdx = trimmed.indexOf(".");
  if (dotIdx <= 0) return null;
  const encoded = trimmed.slice(0, dotIdx);
  const sig = trimmed.slice(dotIdx + 1);
  if (!encoded || !sig || sig.length !== 64) return null;
  const expectedSig = crypto
    .createHmac("sha256", PLAYER_SESSION_SECRET)
    .update(encoded)
    .digest("hex");
  const expectedLegacySig = LEGACY_PLAYER_SESSION_SECRET
    ? crypto.createHmac("sha256", LEGACY_PLAYER_SESSION_SECRET).update(encoded).digest("hex")
    : "";
  if (
    !timingSafeStringEqual(sig, expectedSig) &&
    !(expectedLegacySig && timingSafeStringEqual(sig, expectedLegacySig))
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as {
      sid?: string;
      partyId?: string;
      exp?: number;
    };
    if (
      !parsed.sid ||
      !parsed.partyId ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return { sid: parsed.sid, partyId: parsed.partyId };
  } catch {
    return null;
  }
}

function ensureSlotProfileForPartyUser(
  db: StoredPortalDatabase,
  partyUser: PartyUserProfile
): SlotPlayerProfile {
  const slotData = getSlotSlice(db);
  const key = normalizePoppoIdKey(partyUser.partyId);
  const existing = slotData.profiles.find((p) => normalizePoppoIdKey(p.poppoId) === key);
  const partyName = String(partyUser.name || `Party ${partyUser.partyId}`).trim().slice(0, 48);
  const partyDp = sanitizeSlotDp(partyUser.dp);

  if (existing) {
    // Keep linked Slot profile identity & Wallet Coin balance synchronized with Party Room profile
    const partyTs = Date.parse(partyUser.updatedAtIso || "");
    const slotTs = Date.parse(existing.updatedAtIso || "");
    const partyIsNewer = Number.isNaN(partyTs) || Number.isNaN(slotTs) || partyTs >= slotTs - 500;
    let identityUpdated = false;
    if (partyIsNewer) {
      if (partyName && existing.name !== partyName) {
        existing.name = partyName;
        identityUpdated = true;
      }
      if (partyDp && existing.dp !== partyDp) {
        existing.dp = partyDp;
        identityUpdated = true;
      }
    }
    const walletBal =
      typeof partyUser.walletCoins === "number" && Number.isFinite(partyUser.walletCoins)
        ? Math.max(0, Math.round(partyUser.walletCoins))
        : isOfficialPlatformId(partyUser.partyId)
          ? PARTY_WALLET_CONFIG.trialSeedCoinsForAdmin
          : 0;
    if (existing.credits !== walletBal) {
      existing.credits = walletBal;
      identityUpdated = true;
    }
    if (identityUpdated) {
      existing.updatedAtIso = partyUser.updatedAtIso || new Date().toISOString();
      existing.sheetSynced = false;
      syncPlayerIdentityAcrossRecords(slotData, existing);
      saveDatabase(db);
    }
    return existing;
  }

  const nowIso = new Date().toISOString();
  const initialCoins =
    typeof partyUser.walletCoins === "number" && Number.isFinite(partyUser.walletCoins)
      ? Math.max(0, Math.round(partyUser.walletCoins))
      : isOfficialPlatformId(partyUser.partyId)
        ? PARTY_WALLET_CONFIG.trialSeedCoinsForAdmin
        : 0;
  const created: SlotPlayerProfile = {
    poppoId: partyUser.partyId,
    name: partyName || `Party ${partyUser.partyId}`,
    phone: "",
    dp: partyDp || "avatar:champagne-crown",
    credits: initialCoins,
    poppoCoins: 0,
    totalSpins: 0,
    totalWonCredits: 0,
    biggestWin: 0,
    lastDailyClaimIso: nowIso,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
    sheetSynced: false,
  };

  clearAdminDeletionTombstone(db, "profiles", created.poppoId);
  slotData.profiles.unshift(created);
  saveDatabase(db);

  const webhookUrl = getEffectiveSheetWebhookUrl(db);
  if (webhookUrl) {
    const serialized = serializeSlotProfileForSheet(created);
    const createdId = created.poppoId;
    void enqueueSheetSync(async () => {
      const sheetRes = await forwardToGoogleSheetWebhook(webhookUrl, {
        action: "upsertSlotProfile",
        profile: serialized,
      });
      if (sheetRes.ok) {
        const latestDb = ensureDatabase();
        const latestSlot = getSlotSlice(latestDb);
        const latestProf = latestSlot.profiles.find(
          (p) => normalizePoppoIdKey(p.poppoId) === normalizePoppoIdKey(createdId)
        );
        if (latestProf) {
          latestProf.sheetSynced = true;
          if (!latestSlot.sheetProfileBaselines) latestSlot.sheetProfileBaselines = {};
          latestSlot.sheetProfileBaselines[latestProf.poppoId] = {
            name: latestProf.name,
            phone: latestProf.phone || "",
            credits: latestProf.credits,
            poppoCoins: latestProf.poppoCoins,
            dpLabel: getProfileDpSheetLabel(latestProf.dp),
            syncedAtIso: latestProf.updatedAtIso,
          };
          const snap = ensureSheetSyncSnapshot(latestDb);
          if (!snap.profileIds.some((id) => normalizePoppoIdKey(id) === normalizePoppoIdKey(latestProf.poppoId))) {
            snap.profileIds.push(latestProf.poppoId);
          }
          saveDatabase(latestDb);
        }
      }
    });
  }

  return created;
}

function resolveAuthenticatedPlayer(
  req: Request,
  db: StoredPortalDatabase,
  requireCsrfForCookie = false
): { profile: SlotPlayerProfile; sid: string; token: string } | null {
  const bearerToken = extractBearerToken(req);
  const cookies = parseCookieHeader(req.headers.cookie);

  // 1. Primary path: Unified Party Room session (Bearer token or udan_party_session cookie)
  let partyToken = "";
  let partyUsedCookie = false;
  if (bearerToken && verifyPartyTokenForSlot(bearerToken)) {
    partyToken = bearerToken;
  } else if (cookies[PARTY_SESSION_COOKIE_NAME]) {
    partyToken = cookies[PARTY_SESSION_COOKIE_NAME];
    partyUsedCookie = true;
  }

  if (partyToken) {
    if (!partyUsedCookie || !requireCsrfForCookie || isTrustedSameOriginMutation(req)) {
      const verifiedParty = verifyPartyTokenForSlot(partyToken);
      if (verifiedParty) {
        const partyData = getPartySlice(db);
        const partyUser = partyData.users.find(
          (u) => normalizePoppoIdKey(u.partyId) === normalizePoppoIdKey(verifiedParty.partyId)
        );
        if (partyUser) {
          const linkedProfile = ensureSlotProfileForPartyUser(db, partyUser);
          return { profile: linkedProfile, sid: verifiedParty.sid, token: partyToken };
        }
      }
    }
  }

  // 2. Fallback: Legacy standalone Slot session cookie/token
  let tokenToVerify = bearerToken;
  let usedCookie = false;

  if (!tokenToVerify && cookies[PLAYER_COOKIE_NAME]) {
    tokenToVerify = cookies[PLAYER_COOKIE_NAME];
    usedCookie = true;
  }

  if (!tokenToVerify) return null;
  if (usedCookie && requireCsrfForCookie && !isTrustedSameOriginMutation(req)) {
    return null;
  }

  const verified = verifyPlayerSessionToken(tokenToVerify);
  if (!verified) return null;

  const slotData = getSlotSlice(db);
  const profile = slotData.profiles.find(
    (p) => normalizePoppoIdKey(p.poppoId) === normalizePoppoIdKey(verified.poppoId)
  );
  if (!profile) return null;

  return { profile, sid: verified.sid, token: tokenToVerify };
}

function checkPlayerAuthRateLimit(req: Request, res: Response): boolean {
  const rawIp = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "local");
  const ip = rawIp.split(",")[0].trim() || "local";
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const maxAttempts = 25;

  const entry = playerAuthRateLimiter.get(ip);
  if (!entry || entry.resetAt <= now) {
    playerAuthRateLimiter.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxAttempts) {
    res.status(429).json({
      success: false,
      message: "Too many attempts. Please wait a couple of minutes and try again.",
    });
    return false;
  }
  entry.count += 1;
  return true;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hexHash, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getEnvAdminPass(): string {
  return String(process.env.ADMIN_PASS || "").trim();
}

function getEffectiveAdminUser(db: StoredPortalDatabase): string {
  const envUser = String(process.env.ADMIN_USER || "").trim();
  if (envUser) return envUser;
  return String(db.config.ADMIN_USER || "admin").trim() || "admin";
}

function isFirstRunSetupRequired(db: StoredPortalDatabase): boolean {
  if (getEnvAdminPass()) return false;
  return !String(db.config.ADMIN_PASS_HASH || "").trim();
}

function verifyAdminPassword(db: StoredPortalDatabase, candidate: string): boolean {
  const envPass = getEnvAdminPass();
  if (envPass) {
    return timingSafeStringEqual(candidate, envPass);
  }
  const storedHash = String(db.config.ADMIN_PASS_HASH || "").trim();
  if (!storedHash) return false;
  return verifyPasswordHash(candidate, storedHash);
}

/**
 * Strict SSRF-safe validation for Google Apps Script Web App deployment URLs.
 * Only allows https://script.google.com/macros/s/<id>/exec endpoints.
 */
function isValidAppsScriptWebhookUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    if (parsed.hostname !== "script.google.com") return false;
    if (parsed.port && parsed.port !== "443") return false;
    if (!parsed.pathname.startsWith("/macros/s/") || !parsed.pathname.endsWith("/exec")) {
      return false;
    }
    return parsed.pathname.length > "/macros/s//exec".length;
  } catch {
    return false;
  }
}

async function forwardToGoogleSheetWebhook(
  webhookUrl: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; error?: string; data?: Record<string, unknown> }> {
  if (!isValidAppsScriptWebhookUrl(webhookUrl)) {
    return { ok: false, error: "Invalid Apps Script Web App URL." };
  }
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      redirect: "follow",
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) {
      return { ok: false, error: `Google Sheet responded with HTTP ${response.status}` };
    }
    const text = await response.text();
    let parsedData: Record<string, unknown> | undefined;
    try {
      const parsed = JSON.parse(text) as Record<string, unknown> & {
        success?: boolean;
        message?: string;
      };
      parsedData = parsed;
      if (parsed.success === false) {
        return {
          ok: false,
          error: parsed.message || "Google Sheet script returned an error.",
          data: parsedData,
        };
      }
    } catch {
      // Apps Script sometimes wraps HTML redirect or plain confirmation text on 200 OK
    }
    return { ok: true, data: parsedData };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not reach Google Sheet webhook.",
    };
  }
}

const SHEET_SYNC_INTERVAL_MS = 20_000;

const sheetSyncState = {
  inFlight: false,
  lastSyncAtIso: "",
  nextSyncAtIso: new Date(Date.now() + SHEET_SYNC_INTERVAL_MS).toISOString(),
  lastError: "",
  syncCount: 0,
  lastPulledChanges: 0,
};

// Protects locally saved Admin settings/rewards & NOC policy from being overwritten by a concurrent Sheet pre-pull before push completes
const pendingLocalSettingsKeys = new Set<string>();
let pendingLocalNocPolicyDirty = false;

function getEffectiveSheetWebhookUrl(db: StoredPortalDatabase): string {
  const configured = String(db.config.GOOGLE_SHEET_WEBHOOK_URL || "").trim();
  if (configured && isValidAppsScriptWebhookUrl(configured)) return configured;
  const envUrl = String(process.env.GOOGLE_SHEET_WEBHOOK_URL || "").trim();
  if (envUrl && isValidAppsScriptWebhookUrl(envUrl)) return envUrl;
  if (isValidAppsScriptWebhookUrl(DEFAULT_SHEET_WEBHOOK_URL)) return DEFAULT_SHEET_WEBHOOK_URL;
  return "";
}

async function pullFromGoogleSheetWebhook(
  webhookUrl: string
): Promise<{ ok: boolean; data?: Record<string, unknown>; error?: string }> {
  if (!isValidAppsScriptWebhookUrl(webhookUrl)) {
    return { ok: false, error: "Invalid Apps Script Web App URL." };
  }
  try {
    const sep = webhookUrl.includes("?") ? "&" : "?";
    const response = await fetch(`${webhookUrl}${sep}action=getFullState`, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(28000),
    });
    if (!response.ok) {
      return { ok: false, error: `Google Sheet GET responded with HTTP ${response.status}` };
    }
    const text = await response.text();
    const parsed = JSON.parse(text) as Record<string, unknown>;
    if (parsed.success === false) {
      return {
        ok: false,
        error: String(parsed.message || "Google Sheet script returned an error."),
      };
    }
    return { ok: true, data: parsed };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not read Google Sheet.",
    };
  }
}

const SETTINGS_CHUNK_SIZE = 34_000;

function writeChunkedSetting(
  out: Record<string, string | number>,
  prefix: string,
  jsonStr: string
): void {
  if (!jsonStr || jsonStr === "{}" || jsonStr === "[]") {
    out[`${prefix}_COUNT`] = 0;
    return;
  }
  const chunks: string[] = [];
  for (let i = 0; i < jsonStr.length; i += SETTINGS_CHUNK_SIZE) {
    chunks.push(jsonStr.slice(i, i + SETTINGS_CHUNK_SIZE));
  }
  out[`${prefix}_COUNT`] = chunks.length;
  chunks.forEach((chunk, idx) => {
    out[`${prefix}_${idx}`] = chunk;
  });
}

function readChunkedSetting(
  settings: Record<string, unknown>,
  prefix: string
): string | null {
  const rawCount = settings[`${prefix}_COUNT`];
  if (rawCount === undefined || rawCount === null || String(rawCount).trim() === "") {
    return null;
  }
  const count = Math.max(0, Math.min(25, Math.round(Number(rawCount) || 0)));
  if (count === 0) return "";
  let combined = "";
  for (let i = 0; i < count; i++) {
    const part = settings[`${prefix}_${i}`];
    if (typeof part !== "string") return null;
    combined += part;
  }
  return combined;
}

function buildExportablePortalSettings(db: StoredPortalDatabase): Record<string, string | number> {
  const slot = getSlotSlice(db);
  const party = getPartySlice(db);
  const snap = db.sheetSyncSnapshot;
  const out: Record<string, string | number> = {
    APP_NAME: db.config.APP_NAME || "",
    AGENCY_NAME: db.config.AGENCY_NAME || "",
    AGENCY_ID: db.config.AGENCY_ID || "",
    CERT_SIGNATORY: db.config.CERT_SIGNATORY || "",
    DOWNLOAD_URL: db.config.DOWNLOAD_URL || "",
    SUPPORT_URL: db.config.SUPPORT_URL || "",
    TICKER_TEXT: db.config.TICKER_TEXT || "",
    SLOT_DAILY_REWARD_CREDITS: slot.config.dailyRewardCredits,
    SLOT_TOP1_COINS: slot.config.top1Coins,
    SLOT_TOP2_COINS: slot.config.top2Coins,
    SLOT_TOP3_COINS: slot.config.top3Coins,
    SLOT_TOP4_TO_10_COINS: slot.config.top4To10Coins,
    SLOT_COINS_PER_UNIT: slot.config.coinsPerConversionUnit,
    SLOT_CREDITS_PER_UNIT: slot.config.creditsPerConversionUnit,
    SLOT_MIN_REDEEM_COINS: slot.config.minRedeemCoins,
  };

  // Compact persistent Party social graph, baggage, live minutes, daily shares & notifications backup
  // (Ensures ZERO data loss across container updates even before user redeploys Code.gs!)
  const socialBackup: Record<string, Record<string, unknown>> = {};
  for (const u of party.users) {
    const fl = Array.isArray(u.followers) ? u.followers : [];
    const fg = Array.isArray(u.following) ? u.following : [];
    const lm = Math.max(0, Math.round(u.liveMinutesTotal || 0));
    const dsc = Math.max(0, Math.round(u.dailyShareCount || 0));
    const nts = Array.isArray(u.notifications) ? u.notifications.slice(0, 6) : [];
    const drmc = Math.max(0, Math.round(u.dailyRoomMinutesCount || 0));
    const ntd = Array.isArray(u.dismissedNotificationIds) ? u.dismissedNotificationIds.slice(0, 20) : [];
    const wc = Math.max(0, Math.round(u.walletCoins || 0));
    const wd = Math.max(0, Math.round(u.withdrawalDiamonds || 0));
    const wtx = Array.isArray(u.walletTransactions) ? u.walletTransactions.slice(0, 20) : [];
    const wtg = pruneWeeklyTopGifters(u.weeklyTopGifters, u.weeklyTopGiftersWeekKey);
    const entry: Record<string, unknown> = {};
    if (fl.length > 0) entry.fl = fl;
    if (fg.length > 0) entry.fg = fg;
    if (lm > 0) entry.lm = lm;
    if (u.dailyShareDateKey) entry.dsk = u.dailyShareDateKey;
    if (dsc > 0) entry.dsc = dsc;
    if (u.dailyRoomMinutesDateKey) entry.drmk = u.dailyRoomMinutesDateKey;
    if (drmc > 0) entry.drmc = drmc;
    if (u.lastOnlineAtIso) entry.loa = u.lastOnlineAtIso;
    if (u.lastOfflineAtIso) entry.lfa = u.lastOfflineAtIso;
    if (u.notificationsClearedAtIso) entry.ntc = u.notificationsClearedAtIso;
    if (ntd.length > 0) entry.ntd = ntd;
    if (u.equippedFrameId) entry.fr = u.equippedFrameId;
    if (u.equippedEntryBadgeId) entry.bg = u.equippedEntryBadgeId;
    if (u.privacyAccepted) entry.pa = 1;
    if (u.globalMicBannedUntilIso) entry.mb = u.globalMicBannedUntilIso;
    if (u.globalMicBanReason) entry.mbr = u.globalMicBanReason;
    if (wc > 0) entry.wc = wc;
    if (wd > 0) entry.wd = wd;
    if (wtx.length > 0) entry.wtx = wtx;
    if ((u.agentLevel || 0) >= 1) {
      entry.agL = Math.max(1, Math.min(4, Math.round(u.agentLevel || 1)));
      if (u.agentCode) entry.agC = u.agentCode;
      if (typeof u.agentCommissionPct === "number" && u.agentCommissionPct > 0) {
        entry.agP = u.agentCommissionPct;
      }
    }
    if (u.connectedAgentPartyId) entry.agB = u.connectedAgentPartyId;
    if ((u.agentEarningsDiamonds || 0) > 0) {
      entry.agE = Math.max(0, Math.round(u.agentEarningsDiamonds || 0));
    }
    if ((u.todayLiveMinutes || 0) > 0 && u.liveMinutesDateKey) {
      entry.tlm = Math.max(0, Math.round(u.todayLiveMinutes || 0));
      entry.lmd = u.liveMinutesDateKey;
    }
    if ((u.weeklyLiveMinutes || 0) > 0 && u.weeklyLiveWeekKey) {
      entry.wlm = Math.max(0, Math.round(u.weeklyLiveMinutes || 0));
      entry.wlw = u.weeklyLiveWeekKey;
    }
    if ((u.weeklyHostDiamonds || 0) > 0 && u.weeklyHostDiamondsWeekKey) {
      entry.whd = Math.max(0, Math.round(u.weeklyHostDiamonds || 0));
      entry.whk = u.weeklyHostDiamondsWeekKey;
      if ((u.weeklyHostAgentCommissionDiamonds || 0) > 0) {
        entry.whc = Math.max(0, Math.round(u.weeklyHostAgentCommissionDiamonds || 0));
      }
    }
    if (u.lastWeekKey) {
      entry.lwk = u.lastWeekKey;
      if ((u.lastWeekLiveMinutes || 0) > 0) entry.lwm = Math.max(0, Math.round(u.lastWeekLiveMinutes || 0));
      if ((u.lastWeekHostDiamonds || 0) > 0) entry.lwd = Math.max(0, Math.round(u.lastWeekHostDiamonds || 0));
      if ((u.lastWeekHostAgentCommissionDiamonds || 0) > 0) {
        entry.lwc = Math.max(0, Math.round(u.lastWeekHostAgentCommissionDiamonds || 0));
      }
    }
    if (u.claimedWeeklyTaskWeekKey) {
      entry.ctk = u.claimedWeeklyTaskWeekKey;
    }
    const prunedR15 = pruneRolling15dStats(u.rolling15dStats, getPartyDailyDateKey());
    if (Object.keys(prunedR15.stats).length > 0) {
      entry.r15 = prunedR15.stats;
    }
    if (u.dp && (u.dp.startsWith("data:image/") || u.dp.startsWith("https://")) && u.dp.length <= 45000) {
      entry.dp = u.dp;
    }
    if (wtg.length > 0 && u.weeklyTopGiftersWeekKey) {
      entry.wtg = wtg;
      entry.wtk = u.weeklyTopGiftersWeekKey;
    }
    if (nts.length > 0) entry.nt = nts;
    if (Object.keys(entry).length > 0) {
      socialBackup[u.partyId] = entry;
    }
  }
  writeChunkedSetting(out, "PARTY_SOCIAL_CHUNK", JSON.stringify(socialBackup));

  // Compact persistent PM Inbox backup (latest 500 DMs)
  const dmCompact = (party.directMessages || []).slice(-500).map((m) => ({
    i: m.id,
    c: m.conversationId,
    f: m.fromPartyId,
    t: m.toPartyId,
    x: m.text,
    d: m.createdAtIso,
    r: m.read ? 1 : 0,
  }));
  writeChunkedSetting(out, "PARTY_DM_CHUNK", JSON.stringify(dmCompact));

  const deletedDmIds = snap?.deletedTombstones?.partyMessages
    ? Object.keys(snap.deletedTombstones.partyMessages).slice(-300)
    : [];
  out.PARTY_DELETED_DM_IDS = deletedDmIds.length > 0 ? JSON.stringify(deletedDmIds) : "";

  // Persistent Platform System Messages & Reports (Chunked in PortalSettings so they survive updates with zero redeploy)
  const sysMsgs = (party.systemMessages || []).slice(0, 100);
  writeChunkedSetting(out, "PARTY_SYS_MSGS_CHUNK", JSON.stringify(sysMsgs));
  const deletedSysIds = snap?.deletedTombstones?.partySystemMessages
    ? Object.keys(snap.deletedTombstones.partySystemMessages).slice(-200)
    : [];
  out.PARTY_DELETED_SYS_IDS = deletedSysIds.length > 0 ? JSON.stringify(deletedSysIds) : "";

  const reports = (party.reports || []).slice(0, 250);
  writeChunkedSetting(out, "PARTY_REPORTS_CHUNK", JSON.stringify(reports));
  const deletedReportIds = snap?.deletedTombstones?.partyReports
    ? Object.keys(snap.deletedTombstones.partyReports).slice(-250)
    : [];
  out.PARTY_DELETED_REPORT_IDS = deletedReportIds.length > 0 ? JSON.stringify(deletedReportIds) : "";

  const deletedPartyUserIds = snap?.deletedTombstones?.partyUsers
    ? Object.keys(snap.deletedTombstones.partyUsers).slice(-350)
    : [];
  out.PARTY_DELETED_USER_IDS = deletedPartyUserIds.length > 0 ? JSON.stringify(deletedPartyUserIds) : "";

  // Persistent deletion tombstones & closed-room timestamps in PortalSettings so deleted/closed items NEVER resurrect across restarts or concurrent pulls
  const delRedemptionIds = snap?.deletedTombstones?.redemptions
    ? Object.keys(snap.deletedTombstones.redemptions).slice(-250)
    : [];
  out.SLOT_DELETED_REDEMPTION_IDS =
    delRedemptionIds.length > 0 ? JSON.stringify(delRedemptionIds) : "";

  const delNocIds = snap?.deletedTombstones?.nocRequests
    ? Object.keys(snap.deletedTombstones.nocRequests).slice(-250)
    : [];
  out.NOC_DELETED_IDS = delNocIds.length > 0 ? JSON.stringify(delNocIds) : "";

  const delFbIds = snap?.deletedTombstones?.feedback
    ? Object.keys(snap.deletedTombstones.feedback).slice(-250)
    : [];
  out.FB_DELETED_IDS = delFbIds.length > 0 ? JSON.stringify(delFbIds) : "";

  const delAgencyIds = snap?.deletedTombstones?.agencyApplications
    ? Object.keys(snap.deletedTombstones.agencyApplications).slice(-250)
    : [];
  out.AGENCY_DELETED_IDS = delAgencyIds.length > 0 ? JSON.stringify(delAgencyIds) : "";

  const agencyApps = (Array.isArray(db.agencyApplications) ? db.agencyApplications : []).slice(0, 250);
  writeChunkedSetting(out, "AGENCY_APPS_CHUNK", JSON.stringify(agencyApps));

  const closedRoomsMap = snap?.closedRoomTimestamps || {};
  out.PARTY_CLOSED_ROOMS =
    Object.keys(closedRoomsMap).length > 0 ? JSON.stringify(closedRoomsMap) : "";

  const platAdmins = resolvePlatformAdminIds(party.platformAdminPartyIds);
  out.PARTY_PLATFORM_ADMINS = JSON.stringify(platAdmins);

  out.PARTY_SERVICE_SETTINGS = JSON.stringify(
    party.serviceSettings || DEFAULT_PARTY_SERVICE_SETTINGS
  );
  out.PARTY_CURRENCY_CONFIG = JSON.stringify(
    party.currencyConfig || DEFAULT_PARTY_CURRENCY_CONFIG
  );
  out.PARTY_MIGRATION_FLAGS = JSON.stringify({
    w0: party.walletZeroResetV1 ? 1 : 0,
    sl: party.servicesLiveLaunchV1 ? 1 : 0,
  });
  const withdrawalRows = (party.withdrawalRequests || []).slice(0, 100);
  writeChunkedSetting(out, "PARTY_WITHDRAWALS_CHUNK", JSON.stringify(withdrawalRows));

  const roomAdminsMap: Record<string, string[]> = {};
  for (const rm of party.rooms || []) {
    if (Array.isArray(rm.roomAdmins) && rm.roomAdmins.length > 0) {
      roomAdminsMap[rm.roomId] = rm.roomAdmins;
    }
  }
  writeChunkedSetting(out, "PARTY_ROOM_ADMINS_CHUNK", JSON.stringify(roomAdminsMap));

  return out;
}

const ADMIN_TOMBSTONE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function createEmptySheetSyncSnapshot(): SheetSyncSnapshot {
  return {
    initialized: false,
    syncedAtIso: "",
    settings: {},
    nocPolicyJson: "",
    profileIds: [],
    rankingEntryKeys: [],
    nocRequestIds: [],
    feedbackIds: [],
    redemptionIds: [],
    archiveIds: [],
    agencyApplicationIds: [],
    partyUserIds: [],
    partyRoomIds: [],
    partyMessageIds: [],
    partySystemMessageIds: [],
    partyReportIds: [],
    nocRequestBaselines: {},
    feedbackBaselines: {},
    redemptionBaselines: {},
    partyUserBaselines: {},
    partyRoomBaselines: {},
    closedRoomTimestamps: {},
    deletedTombstones: {
      profiles: {},
      nocRequests: {},
      feedback: {},
      redemptions: {},
      archive: {},
      agencyApplications: {},
      partyUsers: {},
      partyRooms: {},
      partyMessages: {},
      partySystemMessages: {},
      partyReports: {},
    },
  };
}

function ensureSheetSyncSnapshot(db: StoredPortalDatabase): SheetSyncSnapshot {
  if (!db.sheetSyncSnapshot || typeof db.sheetSyncSnapshot !== "object") {
    db.sheetSyncSnapshot = createEmptySheetSyncSnapshot();
  }
  const snap = db.sheetSyncSnapshot;
  if (!snap.settings || typeof snap.settings !== "object") snap.settings = {};
  if (!Array.isArray(snap.profileIds)) snap.profileIds = [];
  if (!Array.isArray(snap.rankingEntryKeys)) snap.rankingEntryKeys = [];
  if (!Array.isArray(snap.nocRequestIds)) snap.nocRequestIds = [];
  if (!Array.isArray(snap.feedbackIds)) snap.feedbackIds = [];
  if (!Array.isArray(snap.redemptionIds)) snap.redemptionIds = [];
  if (!Array.isArray(snap.archiveIds)) snap.archiveIds = [];
  if (!Array.isArray(snap.agencyApplicationIds)) snap.agencyApplicationIds = [];
  if (!Array.isArray(snap.partyUserIds)) snap.partyUserIds = [];
  if (!Array.isArray(snap.partyRoomIds)) snap.partyRoomIds = [];
  if (!Array.isArray(snap.partyMessageIds)) snap.partyMessageIds = [];
  if (!Array.isArray(snap.partySystemMessageIds)) snap.partySystemMessageIds = [];
  if (!Array.isArray(snap.partyReportIds)) snap.partyReportIds = [];
  if (!snap.nocRequestBaselines || typeof snap.nocRequestBaselines !== "object") {
    snap.nocRequestBaselines = {};
  }
  if (!snap.feedbackBaselines || typeof snap.feedbackBaselines !== "object") {
    snap.feedbackBaselines = {};
  }
  if (!snap.redemptionBaselines || typeof snap.redemptionBaselines !== "object") {
    snap.redemptionBaselines = {};
  }
  if (!snap.partyUserBaselines || typeof snap.partyUserBaselines !== "object") {
    snap.partyUserBaselines = {};
  }
  if (!snap.partyRoomBaselines || typeof snap.partyRoomBaselines !== "object") {
    snap.partyRoomBaselines = {};
  }
  if (!snap.closedRoomTimestamps || typeof snap.closedRoomTimestamps !== "object") {
    snap.closedRoomTimestamps = {};
  }
  if (!snap.deletedTombstones || typeof snap.deletedTombstones !== "object") {
    snap.deletedTombstones = {
      profiles: {},
      nocRequests: {},
      feedback: {},
      redemptions: {},
      archive: {},
      agencyApplications: {},
      partyUsers: {},
      partyRooms: {},
      partyMessages: {},
      partySystemMessages: {},
      partyReports: {},
    };
  }
  const tsNow = Date.now();
  for (const key of [
    "profiles",
    "nocRequests",
    "feedback",
    "redemptions",
    "archive",
    "agencyApplications",
    "partyUsers",
    "partyRooms",
    "partyMessages",
    "partySystemMessages",
    "partyReports",
  ] as const) {
    if (!snap.deletedTombstones[key] || typeof snap.deletedTombstones[key] !== "object") {
      snap.deletedTombstones[key] = {};
    }
    const bucket = snap.deletedTombstones[key]!;
    for (const [id, expiresAt] of Object.entries(bucket)) {
      if (!Number.isFinite(expiresAt) || expiresAt < tsNow) {
        delete bucket[id];
      }
    }
  }
  return snap;
}

function isTombstoned(
  snap: SheetSyncSnapshot,
  table: keyof SheetSyncTombstones,
  id: string
): boolean {
  const key =
    table === "profiles" || table === "partyUsers"
      ? normalizePoppoIdKey(id)
      : String(id || "").trim();
  if (!key) return false;
  const exp = snap.deletedTombstones[table]?.[key];
  return typeof exp === "number" && exp > Date.now();
}

function markAdminDeletionTombstone(
  db: StoredPortalDatabase,
  table: keyof SheetSyncTombstones,
  id: string
): void {
  const snap = ensureSheetSyncSnapshot(db);
  const cleanId =
    table === "profiles" || table === "partyUsers"
      ? normalizePoppoIdKey(id)
      : String(id || "").trim();
  if (!cleanId) return;
  if (!snap.deletedTombstones[table]) {
    snap.deletedTombstones[table] = {};
  }
  snap.deletedTombstones[table]![cleanId] = Date.now() + ADMIN_TOMBSTONE_TTL_MS;
  if (table === "profiles") {
    snap.profileIds = snap.profileIds.filter((x) => normalizePoppoIdKey(x) !== cleanId);
    const slotData = getSlotSlice(db);
    if (slotData.sheetProfileBaselines) {
      for (const k of Object.keys(slotData.sheetProfileBaselines)) {
        if (normalizePoppoIdKey(k) === cleanId) {
          delete slotData.sheetProfileBaselines[k];
        }
      }
    }
  } else if (table === "partyUsers") {
    snap.partyUserIds = (snap.partyUserIds || []).filter((x) => normalizePoppoIdKey(x) !== cleanId);
    if (snap.partyUserBaselines) {
      for (const k of Object.keys(snap.partyUserBaselines)) {
        if (normalizePoppoIdKey(k) === cleanId) {
          delete snap.partyUserBaselines[k];
        }
      }
    }
  } else if (table === "nocRequests") {
    snap.nocRequestIds = snap.nocRequestIds.filter((x) => x !== cleanId);
    delete snap.nocRequestBaselines[cleanId];
  } else if (table === "feedback") {
    snap.feedbackIds = snap.feedbackIds.filter((x) => x !== cleanId);
    delete snap.feedbackBaselines[cleanId];
  } else if (table === "redemptions") {
    snap.redemptionIds = snap.redemptionIds.filter((x) => x !== cleanId);
    delete snap.redemptionBaselines[cleanId];
  } else if (table === "archive") {
    snap.archiveIds = snap.archiveIds.filter((x) => x !== cleanId);
  } else if (table === "agencyApplications") {
    snap.agencyApplicationIds = (snap.agencyApplicationIds || []).filter((x) => x !== cleanId);
  } else if (table === "partyRooms") {
    snap.partyRoomIds = (snap.partyRoomIds || []).filter((x) => x !== cleanId);
    if (snap.partyRoomBaselines) {
      delete snap.partyRoomBaselines[cleanId];
    }
  } else if (table === "partyMessages") {
    snap.partyMessageIds = (snap.partyMessageIds || []).filter((x) => x !== cleanId);
  } else if (table === "partySystemMessages") {
    snap.partySystemMessageIds = (snap.partySystemMessageIds || []).filter((x) => x !== cleanId);
  } else if (table === "partyReports") {
    snap.partyReportIds = (snap.partyReportIds || []).filter((x) => x !== cleanId);
  }
}

function clearAdminDeletionTombstone(
  db: StoredPortalDatabase,
  table: keyof SheetSyncTombstones,
  id: string
): void {
  const snap = ensureSheetSyncSnapshot(db);
  const cleanId =
    table === "profiles" || table === "partyUsers"
      ? normalizePoppoIdKey(id)
      : String(id || "").trim();
  if (!cleanId || !snap.deletedTombstones[table]) return;
  delete snap.deletedTombstones[table]![cleanId];
}

function recordSheetSyncSnapshot(db: StoredPortalDatabase, clearTombstones = false): void {
  const slotData = getSlotSlice(db);
  const partyData = getPartySlice(db);
  const snap = ensureSheetSyncSnapshot(db);
  const nowIso = new Date().toISOString();
  const exportSettings = buildExportablePortalSettings(db);
  const settingsStrings: Record<string, string> = {};
  for (const [k, v] of Object.entries(exportSettings)) {
    settingsStrings[k] = String(v ?? "");
  }

  snap.initialized = true;
  snap.syncedAtIso = nowIso;
  snap.settings = settingsStrings;
  snap.nocPolicyJson = JSON.stringify(db.nocPolicy);
  snap.profileIds = slotData.profiles.map((p) => p.poppoId);
  snap.rankingEntryKeys = slotData.rankingHistory.map((e) => {
    const dayKey =
      e.istDayKey ||
      (!Number.isNaN(Date.parse(e.createdAtIso)) ? getIstDateKey(Date.parse(e.createdAtIso)) : getIstDateKey());
    return `${dayKey}::${normalizePoppoIdKey(e.poppoId)}`;
  });
  snap.nocRequestIds = db.nocRequests.map((r) => r.request_id);
  snap.feedbackIds = db.feedback.map((f) => f.feedback_id);
  snap.redemptionIds = slotData.redemptions.map((r) => r.redemptionId);
  snap.archiveIds = (slotData.dailyTop3Archive || []).map((a) => a.archiveId);
  snap.agencyApplicationIds = (Array.isArray(db.agencyApplications) ? db.agencyApplications : []).map(
    (a) => a.application_id
  );
  snap.partyUserIds = partyData.users.map((u) => u.partyId);
  snap.partyRoomIds = partyData.rooms.map((r) => r.roomId);
  snap.partyMessageIds = (partyData.directMessages || []).map((m) => m.id);
  snap.partySystemMessageIds = (partyData.systemMessages || []).map((s) => s.id);
  snap.partyReportIds = (partyData.reports || []).map((r) => r.id);

  snap.nocRequestBaselines = {};
  for (const r of db.nocRequests) {
    snap.nocRequestBaselines[r.request_id] = {
      status: r.status,
      admin_note: r.admin_note || "",
      certificate_no: r.certificate_no || "",
    };
  }
  snap.feedbackBaselines = {};
  for (const f of db.feedback) {
    snap.feedbackBaselines[f.feedback_id] = {
      status: f.status,
      admin_note: f.admin_note || "",
    };
  }
  snap.redemptionBaselines = {};
  for (const rd of slotData.redemptions) {
    snap.redemptionBaselines[rd.redemptionId] = {
      status: rd.status,
      adminNote: rd.adminNote || "",
    };
  }
  const prevUserBaselines = snap.partyUserBaselines || {};
  snap.partyUserBaselines = {};
  for (const u of partyData.users) {
    // Never record unpushed local profile edits (especially DP) as the synced Google Sheet baseline
    if (!clearTombstones && u.sheetSynced === false) {
      if (prevUserBaselines[u.partyId]) {
        snap.partyUserBaselines[u.partyId] = prevUserBaselines[u.partyId];
      }
      continue;
    }
    snap.partyUserBaselines[u.partyId] = {
      name: u.name,
      gender: u.gender,
      dob: u.dob || "",
      country: u.country || "India",
      dpLabel: encodePartyDpForSheet(u.dp),
      bio: u.bio || "",
      xp: Math.max(0, Math.round(u.xp || 0)),
      level: calculatePartyLevel(u.xp || 0).level,
      bannedUntilIso: u.bannedUntilIso || "",
      banReason: u.banReason || "",
      globalCommentMutedUntilIso: u.globalCommentMutedUntilIso || "",
      globalMuteReason: u.globalMuteReason || "",
      globalMicBannedUntilIso: u.globalMicBannedUntilIso || "",
      globalMicBanReason: u.globalMicBanReason || "",
      blacklistCsv: (u.blacklist || []).join(", "),
      followersCsv: (u.followers || []).join(", "),
      followingCsv: (u.following || []).join(", "),
      liveMinutesTotal: Math.max(0, Math.round(u.liveMinutesTotal || 0)),
      equippedFrameId: u.equippedFrameId || "",
      equippedEntryBadgeId: u.equippedEntryBadgeId || "",
      privacyAccepted: Boolean(u.privacyAccepted),
    };
  }
  const prevRoomBaselines = snap.partyRoomBaselines || {};
  snap.partyRoomBaselines = {};
  for (const rm of partyData.rooms) {
    const prevBase = prevRoomBaselines[rm.roomId];
    const sameCreated =
      Boolean(prevBase?.createdAtIso) && prevBase?.createdAtIso === (rm.createdAtIso || "");
    snap.partyRoomBaselines[rm.roomId] = {
      title: rm.title,
      notice: rm.notice,
      theme: rm.theme,
      isActive: rm.sheetSynced === false ? false : Boolean(rm.isActive),
      seenActiveInSheet: Boolean(rm.isActive && sameCreated && prevBase?.seenActiveInSheet),
      createdAtIso: rm.createdAtIso || "",
    };
  }

  if (clearTombstones) {
    snap.deletedTombstones = {
      profiles: {},
      nocRequests: {},
      feedback: {},
      redemptions: {},
      archive: {},
      agencyApplications: {},
      partyUsers: {},
      partyRooms: {},
      partyMessages: {},
      partySystemMessages: {},
      partyReports: {},
    };
  }

  recordSheetProfileBaselines(slotData);
}

function applyPulledSheetState(
  db: StoredPortalDatabase,
  pulled: Record<string, unknown>
): number {
  let changes = 0;
  const slotData = getSlotSlice(db);
  const snap = ensureSheetSyncSnapshot(db);
  const isInitialSheetHydration = !snap.initialized;

  // 1. PortalSettings & Slot economy settings edited in Sheet (baseline diff so untouched cells never revert Admin edits)
  if (pulled.settings && typeof pulled.settings === "object") {
    const settings = pulled.settings as Record<string, unknown>;
    const allowedTextKeys = [
      "APP_NAME",
      "AGENCY_NAME",
      "AGENCY_ID",
      "CERT_SIGNATORY",
      "DOWNLOAD_URL",
      "SUPPORT_URL",
      "TICKER_TEXT",
    ] as const;

    for (const key of allowedTextKeys) {
      if (pendingLocalSettingsKeys.has(key)) continue;
      if (typeof settings[key] === "string" && settings[key].trim()) {
        const nextVal = URL_CONFIG_KEYS.has(key)
          ? normalizePortalUrl(settings[key].trim(), "#")
          : settings[key].trim();
        const baselineVal = snap.settings[key];
        const changedInSheet = isInitialSheetHydration || baselineVal === undefined || nextVal !== baselineVal;
        if (changedInSheet && db.config[key] !== nextVal) {
          db.config[key] = nextVal;
          changes++;
        }
      }
    }

    const numMap: Array<[string, keyof typeof slotData.config, number, number]> = [
      ["SLOT_DAILY_REWARD_CREDITS", "dailyRewardCredits", 1000, 10000000],
      ["SLOT_TOP1_COINS", "top1Coins", 0, 1000000],
      ["SLOT_TOP2_COINS", "top2Coins", 0, 1000000],
      ["SLOT_TOP3_COINS", "top3Coins", 0, 1000000],
      ["SLOT_TOP4_TO_10_COINS", "top4To10Coins", 0, 1000000],
      ["SLOT_COINS_PER_UNIT", "coinsPerConversionUnit", 1, 100000],
      ["SLOT_CREDITS_PER_UNIT", "creditsPerConversionUnit", 10, 10000000],
      ["SLOT_MIN_REDEEM_COINS", "minRedeemCoins", 10, 1000000],
    ];
    for (const [sheetKey, cfgKey, min, max] of numMap) {
      if (pendingLocalSettingsKeys.has(sheetKey)) continue;
      if (settings[sheetKey] !== undefined && String(settings[sheetKey]).trim() !== "") {
        const n = Math.round(Number(settings[sheetKey]));
        if (Number.isFinite(n)) {
          const clamped = Math.min(max, Math.max(min, n));
          const baselineStr = snap.settings[sheetKey];
          const changedInSheet =
            isInitialSheetHydration || baselineStr === undefined || String(clamped) !== baselineStr;
          if (changedInSheet && slotData.config[cfgKey] !== clamped) {
            slotData.config[cfgKey] = clamped;
            changes++;
          }
        }
      }
    }
  }

  const pulledSettingsObj =
    pulled.settings && typeof pulled.settings === "object"
      ? (pulled.settings as Record<string, unknown>)
      : {};

  // Pre-hydrate durable Admin deletion tombstones & closed-room timestamps BEFORE merging any entity lists
  const hydrateDeletionBucket = (settingKey: string, table: keyof SheetSyncTombstones) => {
    try {
      const raw = String(pulledSettingsObj[settingKey] || "").trim().replace(/^'+/, "");
      if (raw.startsWith("[")) {
        const parsed = JSON.parse(raw) as unknown[];
        if (Array.isArray(parsed)) {
          for (const idVal of parsed) {
            const cleanId = String(idVal || "").trim().replace(/^'+/, "");
            if (cleanId) markAdminDeletionTombstone(db, table, cleanId);
          }
        }
      }
    } catch {
      // Ignore malformed tombstone list
    }
  };
  hydrateDeletionBucket("SLOT_DELETED_REDEMPTION_IDS", "redemptions");
  hydrateDeletionBucket("NOC_DELETED_IDS", "nocRequests");
  hydrateDeletionBucket("FB_DELETED_IDS", "feedback");
  hydrateDeletionBucket("AGENCY_DELETED_IDS", "agencyApplications");
  hydrateDeletionBucket("PARTY_DELETED_USER_IDS", "partyUsers");

  try {
    const hasClosedRoomsSetting = Object.prototype.hasOwnProperty.call(
      pulledSettingsObj,
      "PARTY_CLOSED_ROOMS"
    );
    const rawClosedRooms = String(pulledSettingsObj.PARTY_CLOSED_ROOMS || "").trim().replace(/^'+/, "");
    const sheetClosedMap = new Map<string, number>();
    if (rawClosedRooms.startsWith("{")) {
      const parsedClosed = JSON.parse(rawClosedRooms) as Record<string, unknown>;
      for (const [rid, ts] of Object.entries(parsedClosed)) {
        const cleanRid = String(rid || "").trim();
        const tsNum = Number(ts);
        if (cleanRid && Number.isFinite(tsNum) && tsNum > 0) {
          sheetClosedMap.set(cleanRid, tsNum);
        }
      }
    }

    if (!snap.closedRoomTimestamps) snap.closedRoomTimestamps = {};
    const partyRoomsList = getPartySlice(db).rooms;
    const pulledRoomById = new Map<string, Record<string, unknown>>();
    if (Array.isArray(pulled.partyRooms)) {
      for (const rr of pulled.partyRooms as Array<Record<string, unknown>>) {
        const rrid = String(rr.roomId || "").trim();
        if (rrid) pulledRoomById.set(rrid, rr);
      }
    }

    if (hasClosedRoomsSetting) {
      for (const existingClosedRid of Object.keys(snap.closedRoomTimestamps)) {
        if (!sheetClosedMap.has(existingClosedRid)) {
          const localRoom = partyRoomsList.find((r) => r.roomId === existingClosedRid);
          const pendingLocalClose =
            localRoom && !localRoom.isActive && localRoom.sheetSynced === false;
          if (!pendingLocalClose) {
            delete snap.closedRoomTimestamps[existingClosedRid];
          }
        }
      }
    }

    for (const [cleanRid, tsNum] of sheetClosedMap.entries()) {
      const localRoom = partyRoomsList.find((r) => r.roomId === cleanRid);
      const localCreatedMs = localRoom ? Date.parse(localRoom.createdAtIso || "") : NaN;
      const pulledRoom = pulledRoomById.get(cleanRid);
      const pulledCreatedMs = pulledRoom ? Date.parse(String(pulledRoom.createdAtIso || "")) : NaN;
      const reopenedLocally =
        Boolean(localRoom?.isActive) &&
        (localRoom?.sheetSynced === false ||
          !Number.isFinite(localCreatedMs) ||
          localCreatedMs >= tsNum - 5000);
      const reopenedInSheet =
        Boolean(pulledRoom?.isActive) &&
        Number.isFinite(pulledCreatedMs) &&
        pulledCreatedMs > tsNum;
      if (reopenedLocally || reopenedInSheet) {
        delete snap.closedRoomTimestamps[cleanRid];
        continue;
      }
      snap.closedRoomTimestamps[cleanRid] = Math.max(
        snap.closedRoomTimestamps[cleanRid] || 0,
        tsNum
      );
    }
  } catch {
    // Ignore malformed closed room timestamps
  }

  // Hydrate persistent Platform Admins list (Official TP-501001 + Portal Admin Portal additions)
  const pulledPlatformAdminsRaw = String(pulledSettingsObj.PARTY_PLATFORM_ADMINS || "").trim().replace(/^'+/, "");
  if (pulledPlatformAdminsRaw.startsWith("[")) {
    try {
      const parsedPlatAdmins = JSON.parse(pulledPlatformAdminsRaw) as unknown[];
      if (Array.isArray(parsedPlatAdmins)) {
        const partyData = getPartySlice(db);
        const normalizedLocal = JSON.stringify(resolvePlatformAdminIds(partyData.platformAdminPartyIds));
        const normalizedPulled = JSON.stringify(
          resolvePlatformAdminIds(parsedPlatAdmins.map((x) => String(x || "")))
        );
        const baselinePlat = snap.settings.PARTY_PLATFORM_ADMINS;
        const localUnpushed = baselinePlat !== undefined && normalizedLocal !== baselinePlat;
        const changedInSheet =
          isInitialSheetHydration || baselinePlat === undefined || normalizedPulled !== baselinePlat;
        if (!localUnpushed && changedInSheet && normalizedPulled !== normalizedLocal) {
          partyData.platformAdminPartyIds = resolvePlatformAdminIds(
            parsedPlatAdmins.map((x) => String(x || ""))
          );
          changes++;
        }
      }
    } catch {
      // Ignore malformed platform admins JSON
    }
  }

  let sheetHasWalletResetFlag = false;
  let sheetHasServicesLaunchFlag = false;
  const pulledMigrationRaw = String(pulledSettingsObj.PARTY_MIGRATION_FLAGS || "").trim().replace(/^'+/, "");
  if (pulledMigrationRaw.startsWith("{")) {
    try {
      const parsedMig = JSON.parse(pulledMigrationRaw) as { w0?: number; sl?: number };
      sheetHasWalletResetFlag = Number(parsedMig.w0) === 1;
      sheetHasServicesLaunchFlag = Number(parsedMig.sl) === 1;
    } catch {
      // Ignore malformed migration flags
    }
  }

  const pulledServiceRaw = String(pulledSettingsObj.PARTY_SERVICE_SETTINGS || "").trim().replace(/^'+/, "");
  if (pulledServiceRaw.startsWith("{")) {
    try {
      const parsedSvc = JSON.parse(pulledServiceRaw) as Partial<PartyServiceSettings>;
      const partyData = getPartySlice(db);
      const localStr = JSON.stringify(partyData.serviceSettings || DEFAULT_PARTY_SERVICE_SETTINGS);
      const normalizedPulledSvc: PartyServiceSettings = {
        walletServiceEnabled: Boolean(parsedSvc.walletServiceEnabled),
        giftingServiceEnabled: Boolean(parsedSvc.giftingServiceEnabled),
        gameWalletServiceEnabled: Boolean(parsedSvc.gameWalletServiceEnabled),
      };
      const pulledStr = JSON.stringify(normalizedPulledSvc);
      const baselineSvc = snap.settings.PARTY_SERVICE_SETTINGS;
      const localUnpushed = baselineSvc !== undefined && localStr !== baselineSvc;
      const changedInSheet =
        isInitialSheetHydration || baselineSvc === undefined || pulledStr !== baselineSvc;
      const blockLegacyPauseRollback =
        Boolean(partyData.servicesLiveLaunchV1) && !sheetHasServicesLaunchFlag;
      if (!blockLegacyPauseRollback && !localUnpushed && changedInSheet && pulledStr !== localStr) {
        partyData.serviceSettings = normalizedPulledSvc;
        changes++;
      }
    } catch {
      // Ignore malformed service settings JSON
    }
  }

  const pulledCurrencyRaw = String(pulledSettingsObj.PARTY_CURRENCY_CONFIG || "").trim().replace(/^'+/, "");
  if (pulledCurrencyRaw.startsWith("{")) {
    try {
      const parsedCur = JSON.parse(pulledCurrencyRaw) as Partial<PartyCurrencyConfig>;
      const partyData = getPartySlice(db);
      const curLocal = partyData.currencyConfig || DEFAULT_PARTY_CURRENCY_CONFIG;
      const localCurStr = JSON.stringify(curLocal);
      const normalizedPulledCur: PartyCurrencyConfig = {
        coinInrPer1000:
          typeof parsedCur.coinInrPer1000 === "number" && parsedCur.coinInrPer1000 > 0
            ? parsedCur.coinInrPer1000
            : curLocal.coinInrPer1000,
        diamondInrPer1000:
          typeof parsedCur.diamondInrPer1000 === "number" && parsedCur.diamondInrPer1000 > 0
            ? parsedCur.diamondInrPer1000
            : curLocal.diamondInrPer1000,
        agentProgramEnabled:
          typeof parsedCur.agentProgramEnabled === "boolean"
            ? parsedCur.agentProgramEnabled
            : curLocal.agentProgramEnabled,
      };
      const pulledCurStr = JSON.stringify(normalizedPulledCur);
      const baselineCur = snap.settings.PARTY_CURRENCY_CONFIG;
      const localCurUnpushed = baselineCur !== undefined && localCurStr !== baselineCur;
      const curChangedInSheet =
        isInitialSheetHydration || baselineCur === undefined || pulledCurStr !== baselineCur;
      const blockLegacyPauseRollback =
        Boolean(partyData.servicesLiveLaunchV1) && !sheetHasServicesLaunchFlag;
      if (!blockLegacyPauseRollback && !localCurUnpushed && curChangedInSheet && pulledCurStr !== localCurStr) {
        partyData.currencyConfig = normalizedPulledCur;
        changes++;
      }
    } catch {
      // Ignore malformed currency config JSON
    }
  }

  const withdrawalsChunkRaw = readChunkedSetting(pulledSettingsObj, "PARTY_WITHDRAWALS_CHUNK");
  if (withdrawalsChunkRaw && withdrawalsChunkRaw.startsWith("[")) {
    try {
      const parsedWithdrawals = JSON.parse(withdrawalsChunkRaw) as PartyWithdrawalRequest[];
      const partyData = getPartySlice(db);
      if (
        Array.isArray(parsedWithdrawals) &&
        isInitialSheetHydration &&
        (!partyData.withdrawalRequests || partyData.withdrawalRequests.length === 0)
      ) {
        partyData.withdrawalRequests = parsedWithdrawals.slice(0, 250);
        changes++;
      }
    } catch {
      // Ignore malformed withdrawals chunk
    }
  }

  const roomAdminsBackupMap: Record<string, string[]> = {};
  const roomAdminsChunkRaw = readChunkedSetting(pulledSettingsObj, "PARTY_ROOM_ADMINS_CHUNK");
  if (roomAdminsChunkRaw && roomAdminsChunkRaw.startsWith("{")) {
    try {
      const parsedRoomAdmins = JSON.parse(roomAdminsChunkRaw) as Record<string, unknown>;
      for (const [rid, list] of Object.entries(parsedRoomAdmins)) {
        if (rid && Array.isArray(list)) {
          roomAdminsBackupMap[rid] = list.map((x) => String(x || "").trim()).filter(Boolean);
        }
      }
    } catch {
      // Ignore malformed room admins chunk
    }
  }

  // 2. NocPolicy tiers edited in Sheet (only apply if changed vs last-synced snapshot and not dirty locally)
  if (!pendingLocalNocPolicyDirty && Array.isArray(pulled.nocPolicy) && pulled.nocPolicy.length > 0) {
    const incomingPolicy = (pulled.nocPolicy as Array<Record<string, unknown>>)
      .filter((t) => String(t.tier_id || "").trim() && String(t.level_range || "").trim())
      .map((t) => ({
        tier_id: String(t.tier_id || "").trim(),
        level_range: String(t.level_range || "").trim(),
        fee_usd: String(t.fee_usd || "").trim(),
        guarantee_en: String(t.guarantee_en || "").trim(),
        guarantee_hi: String(t.guarantee_hi || "").trim(),
        guarantee_hinglish: String(t.guarantee_hinglish || "").trim(),
        active: (String(t.active || "YES").toUpperCase() === "NO" ? "NO" : "YES") as "YES" | "NO",
      }));
    const incomingJson = JSON.stringify(incomingPolicy);
    const changedInSheet = isInitialSheetHydration || !snap.nocPolicyJson || incomingJson !== snap.nocPolicyJson;
    if (incomingPolicy.length > 0 && changedInSheet && incomingJson !== JSON.stringify(db.nocPolicy)) {
      db.nocPolicy = incomingPolicy;
      changes++;
    }
  }

  // 3. NocRequests (true two-way edits, additions, AND permanent deletions from Google Sheet)
  if (Array.isArray(pulled.nocRequests)) {
    const pulledNocIds = new Set<string>();
    const previouslySyncedNocIds = new Set(snap.nocRequestIds);

    for (const rawReq of pulled.nocRequests as Array<Record<string, unknown>>) {
      const reqId = String(rawReq.request_id || "").trim().replace(/^'+/, "");
      if (!reqId) continue;
      if (isTombstoned(snap, "nocRequests", reqId)) continue;
      pulledNocIds.add(reqId);

      const statusRaw = String(rawReq.status || "PENDING").toUpperCase();
      const nextStatus: NocStatus = (["PENDING", "APPROVED", "REJECTED"].includes(statusRaw)
        ? statusRaw
        : "PENDING") as NocStatus;
      const existing = db.nocRequests.find((r) => r.request_id === reqId);

      if (existing) {
        const base = snap.nocRequestBaselines[reqId];
        let rowChanged = false;
        const statusEditedInSheet = !base || nextStatus !== base.status;
        if (statusEditedInSheet && existing.status !== nextStatus) {
          existing.status = nextStatus;
          rowChanged = true;
        }
        const sheetNote = String(rawReq.admin_note ?? "").trim();
        const noteEditedInSheet = base ? sheetNote !== base.admin_note : sheetNote.length > 0;
        if (noteEditedInSheet && sheetNote !== existing.admin_note) {
          existing.admin_note = sheetNote;
          rowChanged = true;
        }
        const sheetCert = String(rawReq.certificate_no ?? "").trim();
        const certEditedInSheet = base ? sheetCert !== base.certificate_no : sheetCert.length > 0;
        if (existing.status === "APPROVED") {
          if (certEditedInSheet && sheetCert && sheetCert !== existing.certificate_no) {
            existing.certificate_no = sheetCert;
            rowChanged = true;
          } else if (!existing.certificate_no) {
            existing.certificate_no = generateCertificateNo();
            rowChanged = true;
          }
          if (!existing.approved_at) {
            existing.approved_at = String(rawReq.approved_at || "").trim() || formatShortDate(new Date());
            rowChanged = true;
          }
          if (!existing.approved_by) {
            existing.approved_by =
              String(rawReq.approved_by || "").trim() ||
              db.config.CERT_SIGNATORY ||
              "Authorized Director • Team Udan";
            rowChanged = true;
          }
        } else if (existing.status === "REJECTED" && existing.certificate_no) {
          existing.certificate_no = "";
          existing.approved_at = "";
          rowChanged = true;
        }
        if (rowChanged) changes++;
      } else {
        const hostId = String(rawReq.host_id || "").trim();
        const hostName = String(rawReq.host_name || "").trim();
        if (hostId && hostName) {
          const isApproved = nextStatus === "APPROVED";
          db.nocRequests.unshift({
            request_id: reqId,
            submitted_at: String(rawReq.submitted_at || "").trim() || formatDateTime(new Date()),
            host_id: hostId,
            host_name: hostName,
            level_range: String(rawReq.level_range || "").trim() || "Level 5 – 10",
            fee_usd: String(rawReq.fee_usd || "").trim() || "$300",
            contact: String(rawReq.contact || "").trim(),
            reason: String(rawReq.reason || "").trim(),
            payment_ref: String(rawReq.payment_ref || "").trim(),
            status: nextStatus,
            certificate_no: isApproved
              ? String(rawReq.certificate_no || "").trim() || generateCertificateNo()
              : "",
            approved_at: isApproved
              ? String(rawReq.approved_at || "").trim() || formatShortDate(new Date())
              : "",
            approved_by: isApproved
              ? String(rawReq.approved_by || "").trim() ||
                db.config.CERT_SIGNATORY ||
                "Authorized Director • Team Udan"
              : "",
            admin_note: String(rawReq.admin_note || "").trim(),
          });
          changes++;
        }
      }
    }

    // Reconcile Sheet-side deletions (and drop seed defaults on initial cold-start hydration)
    const beforeNocLen = db.nocRequests.length;
    db.nocRequests = db.nocRequests.filter((r) => {
      if (pulledNocIds.has(r.request_id)) return true;
      if (isInitialSheetHydration) return false;
      if (previouslySyncedNocIds.has(r.request_id)) return false;
      return true;
    });
    if (db.nocRequests.length !== beforeNocLen) {
      changes += beforeNocLen - db.nocRequests.length;
    }
  }

  // 4. SlotRedemptions — two-way status updates (PAID auto-deducts Poppo Coins) + permanent deletions
  if (Array.isArray(pulled.redemptions)) {
    const pulledRedeemIds = new Set<string>();
    const previouslySyncedRedeemIds = new Set(snap.redemptionIds);

    for (const rawRd of pulled.redemptions as Array<Record<string, unknown>>) {
      const rdId = String(rawRd.redemptionId || "").trim().replace(/^'+/, "");
      if (!rdId) continue;
      if (isTombstoned(snap, "redemptions", rdId)) continue;
      pulledRedeemIds.add(rdId);

      const existing = slotData.redemptions.find((r) => r.redemptionId === rdId);
      const statusRaw = String(rawRd.status || existing?.status || "PENDING").toUpperCase();
      if (!["PENDING", "PAID", "REJECTED"].includes(statusRaw)) continue;
      const nextStatus = statusRaw as SlotRedemptionStatus;

      if (!existing) {
        const poppoId = String(rawRd.poppoId || "").trim().replace(/^'+/, "");
        if (!poppoId) continue;
        slotData.redemptions.unshift({
          redemptionId: rdId,
          poppoId,
          playerName: String(rawRd.playerName || `Player ${poppoId}`).trim(),
          targetPoppoId: String(rawRd.targetPoppoId || poppoId).trim().replace(/^'+/, ""),
          coins: Math.max(0, Math.round(Number(rawRd.coins || 0) || 0)),
          status: nextStatus,
          requestedAt: String(rawRd.requestedAt || formatDateTime(new Date())).trim(),
          requestedAtIso: new Date().toISOString(),
          processedAt: String(rawRd.processedAt || "").trim(),
          adminNote: String(rawRd.adminNote || "").trim(),
          sheetSynced: true,
        });
        changes++;
        continue;
      }

      const base = snap.redemptionBaselines[rdId];
      const statusEditedInSheet = !base || nextStatus !== base.status;
      if (statusEditedInSheet && existing.status !== "PAID" && nextStatus === "PAID") {
        const prof = slotData.profiles.find((p) => p.poppoId === existing.poppoId);
        if (prof && prof.poppoCoins >= existing.coins) {
          prof.poppoCoins = Math.max(0, prof.poppoCoins - existing.coins);
          prof.updatedAtIso = new Date().toISOString();
          existing.status = "PAID";
          existing.processedAt =
            String(rawRd.processedAt || "").trim() || formatDateTime(new Date());
          existing.adminNote =
            String(rawRd.adminNote || "").trim() ||
            `Paid via Google Sheet. ${existing.coins.toLocaleString("en-IN")} Coins auto-deducted.`;
          changes++;
        }
      } else if (statusEditedInSheet && existing.status === "PENDING" && nextStatus === "REJECTED") {
        existing.status = "REJECTED";
        existing.processedAt =
          String(rawRd.processedAt || "").trim() || formatDateTime(new Date());
        const note = String(rawRd.adminNote || "").trim();
        if (note) existing.adminNote = note;
        changes++;
      } else {
        const note = String(rawRd.adminNote ?? "").trim();
        const noteEditedInSheet = base ? note !== base.adminNote : note.length > 0;
        if (noteEditedInSheet && note !== existing.adminNote) {
          existing.adminNote = note;
          changes++;
        }
      }
    }

    const beforeRedeemLen = slotData.redemptions.length;
    slotData.redemptions = slotData.redemptions.filter((rd) => {
      if (isTombstoned(snap, "redemptions", rd.redemptionId)) return false;
      if (pulledRedeemIds.has(rd.redemptionId)) return true;
      if (rd.sheetSynced === false) return true;
      if (isInitialSheetHydration) return false;
      if (previouslySyncedRedeemIds.has(rd.redemptionId)) return false;
      return true;
    });
    if (slotData.redemptions.length !== beforeRedeemLen) {
      changes += beforeRedeemLen - slotData.redemptions.length;
    }
  }

  // 5. CreatorFeedback — two-way edits, additions, AND permanent deletions from Sheet
  if (Array.isArray(pulled.feedback)) {
    const pulledFeedbackIds = new Set<string>();
    const previouslySyncedFbIds = new Set(snap.feedbackIds);

    for (const rawFb of pulled.feedback as Array<Record<string, unknown>>) {
      const fbId = String(rawFb.feedback_id || "").trim();
      if (!fbId) continue;
      if (isTombstoned(snap, "feedback", fbId)) continue;
      pulledFeedbackIds.add(fbId);

      const existing = db.feedback.find((f) => f.feedback_id === fbId);
      const statusRaw = String(rawFb.status || existing?.status || "NEW").toUpperCase();
      const validStatus: CreatorFeedbackStatus = (["NEW", "REVIEWED", "RESOLVED"].includes(
        statusRaw
      )
        ? statusRaw
        : "NEW") as CreatorFeedbackStatus;

      if (!existing) {
        const msg = String(rawFb.message || "").trim();
        if (!msg) continue;
        const rawCat = String(rawFb.category || "SUGGESTION").toUpperCase() as CreatorFeedbackCategory;
        const category: CreatorFeedbackCategory = ALLOWED_FEEDBACK_CATEGORIES.has(rawCat)
          ? rawCat
          : "SUGGESTION";
        const isAnon = Boolean(rawFb.anonymous);
        db.feedback.unshift({
          feedback_id: fbId,
          submitted_at: String(rawFb.submitted_at || formatDateTime(new Date())).trim(),
          category,
          rating: Math.min(5, Math.max(1, Math.round(Number(rawFb.rating || 5) || 5))),
          host_id: isAnon ? "" : String(rawFb.host_id || "").trim(),
          host_name: isAnon ? "Anonymous Creator" : String(rawFb.host_name || "Creator").trim(),
          anonymous: isAnon,
          message: msg.slice(0, 1200),
          status: validStatus,
          admin_note: String(rawFb.admin_note || "").trim(),
          sheet_synced: true,
        });
        changes++;
        continue;
      }

      const base = snap.feedbackBaselines[fbId];
      const statusEditedInSheet = !base || validStatus !== base.status;
      if (statusEditedInSheet && existing.status !== validStatus) {
        existing.status = validStatus;
        changes++;
      }
      const note = String(rawFb.admin_note ?? "").trim();
      const noteEditedInSheet = base ? note !== base.admin_note : note.length > 0;
      if (noteEditedInSheet && note !== existing.admin_note) {
        existing.admin_note = note;
        changes++;
      }
    }

    const beforeFbLen = db.feedback.length;
    db.feedback = db.feedback.filter((fb) => {
      if (pulledFeedbackIds.has(fb.feedback_id)) return true;
      if (fb.sheet_synced === false) return true;
      if (isInitialSheetHydration) return false;
      if (previouslySyncedFbIds.has(fb.feedback_id)) return false;
      return true;
    });
    if (db.feedback.length !== beforeFbLen) {
      changes += beforeFbLen - db.feedback.length;
    }
  }

  // 6. SlotProfiles — Real-time wallet (Coins/Credits), Nickname/DP moderation, AND permanent two-way deletions
  if (Array.isArray(pulled.profiles)) {
    const baselines = slotData.sheetProfileBaselines || {};
    const nowIso = new Date().toISOString();
    const pulledProfileIdKeys = new Set<string>();

    for (const rawProf of pulled.profiles as Array<Record<string, unknown>>) {
      const poppoId = String(rawProf.poppoId || "").trim().slice(0, 24);
      if (!/^[A-Za-z0-9_-]{4,24}$/.test(poppoId)) continue;
      if (isTombstoned(snap, "profiles", poppoId)) continue;
      const poppoKey = normalizePoppoIdKey(poppoId);
      pulledProfileIdKeys.add(poppoKey);

      let profile = slotData.profiles.find(
        (p) => normalizePoppoIdKey(p.poppoId) === poppoKey
      );

      // Restore permanent profiles from Google Sheet (critical after Render free-tier cold starts!)
      const rawPinHash = String(rawProf.pinHash || rawProf.passwordHash || "").trim();
      const validSheetPinHash = VALID_SCRYPT_HASH_RE.test(rawPinHash) ? rawPinHash : undefined;

      if (!profile) {
        const partyDataForSlot = getPartySlice(db);
        const slotAdminSet = new Set(
          resolvePlatformAdminIds(partyDataForSlot.platformAdminPartyIds).map((id) =>
            normalizePoppoIdKey(id)
          )
        );
        const isAdminSlot = isOfficialPlatformId(poppoId) || slotAdminSet.has(poppoKey);
        const skipPreResetSlotBalance =
          Boolean(partyDataForSlot.walletZeroResetV1) && !sheetHasWalletResetFlag && !isAdminSlot;
        const restoredName = String(rawProf.name || "").trim().slice(0, 48) || `Player ${poppoId}`;
        const restoredPhone = String(rawProf.phone || "").trim().slice(0, 24);
        const restoredDpRaw = String(rawProf.dp || "").trim();
        const restoredDp = decodeDpFromSheet(restoredDpRaw) || "avatar:champagne-crown";
        const restoredCredits = skipPreResetSlotBalance
          ? 0
          : Number.isFinite(Number(rawProf.credits))
            ? Math.max(0, Math.round(Number(rawProf.credits)))
            : 0;
        const restoredCoins = skipPreResetSlotBalance
          ? 0
          : Number.isFinite(Number(rawProf.poppoCoins))
            ? Math.max(0, Math.round(Number(rawProf.poppoCoins)))
            : 0;

        profile = {
          poppoId,
          name: restoredName,
          phone: restoredPhone,
          dp: restoredDp,
          ...(validSheetPinHash ? { passwordHash: validSheetPinHash } : {}),
          credits: restoredCredits,
          poppoCoins: restoredCoins,
          totalSpins: Math.max(0, Math.round(Number(rawProf.totalSpins || 0) || 0)),
          totalWonCredits: Math.max(0, Math.round(Number(rawProf.totalWonCredits || 0) || 0)),
          biggestWin: Math.max(0, Math.round(Number(rawProf.biggestWin || 0) || 0)),
          lastDailyClaimIso: String(rawProf.lastDailyClaimIso || "").trim() || nowIso,
          createdAtIso: String(rawProf.createdAtIso || "").trim() || nowIso,
          updatedAtIso: String(rawProf.updatedAtIso || "").trim() || nowIso,
          sheetSynced: true,
        };
        slotData.profiles.push(profile);
        changes++;
        continue;
      }

      const base = baselines[profile.poppoId] || baselines[poppoId];
      const sheetNameRaw = String(rawProf.name ?? "").trim();
      const sheetPhoneRaw = String(rawProf.phone ?? "").trim().slice(0, 24);
      const sheetDpRaw = String(rawProf.dp ?? "").trim();
      const sheetCreditsRaw = Number(rawProf.credits);
      const sheetCoinsRaw = Number(rawProf.poppoCoins);
      const sheetTotalSpinsRaw = Number(rawProf.totalSpins);
      const sheetTotalWonRaw = Number(rawProf.totalWonCredits);
      const sheetBiggestWinRaw = Number(rawProf.biggestWin);
      const sheetLastDailyClaimIso = String(rawProf.lastDailyClaimIso || "").trim();
      const sheetUpdatedAtIso = String(rawProf.updatedAtIso || "").trim();
      const sheetUpdatedTs = Date.parse(sheetUpdatedAtIso);
      const localUpdatedTs = Date.parse(profile.updatedAtIso || "");
      const sheetIsNewer =
        !Number.isNaN(sheetUpdatedTs) &&
        (Number.isNaN(localUpdatedTs) || sheetUpdatedTs > localUpdatedTs + 500);
      const sheetIsStrictlyOlder =
        !Number.isNaN(sheetUpdatedTs) &&
        !Number.isNaN(localUpdatedTs) &&
        sheetUpdatedTs < localUpdatedTs - 2000;

      // Explicit Sheet-side profile deletion command (only if Admin intentionally types DELETE_PROFILE)
      if (/^DELETE_PROFILE$/i.test(sheetNameRaw)) {
        markAdminDeletionTombstone(db, "profiles", profile.poppoId);
        slotData.profiles = slotData.profiles.filter(
          (p) => normalizePoppoIdKey(p.poppoId) !== poppoKey
        );
        slotData.rankingHistory = slotData.rankingHistory.filter(
          (entry) => normalizePoppoIdKey(entry.poppoId) !== poppoKey
        );
        changes++;
        continue;
      }

      let profileChanged = false;
      let identityChanged = false;
      let spunOnAnotherInstance = false;

      if (!profile.passwordHash && validSheetPinHash) {
        profile.passwordHash = validSheetPinHash;
        profileChanged = true;
      }

      // Monotonic gameplay stats sync so players who spun on another device/instance ALWAYS appear in Today's 24h Ranking
      if (Number.isFinite(sheetTotalSpinsRaw)) {
        const clampedSpins = Math.max(0, Math.round(sheetTotalSpinsRaw));
        if (clampedSpins > (profile.totalSpins || 0)) {
          profile.totalSpins = clampedSpins;
          profileChanged = true;
          spunOnAnotherInstance = true;
        }
      }
      if (Number.isFinite(sheetTotalWonRaw)) {
        const clampedWon = Math.max(0, Math.round(sheetTotalWonRaw));
        if (clampedWon > (profile.totalWonCredits || 0)) {
          profile.totalWonCredits = clampedWon;
          profileChanged = true;
        }
      }
      if (Number.isFinite(sheetBiggestWinRaw)) {
        const clampedBiggest = Math.max(0, Math.round(sheetBiggestWinRaw));
        if (clampedBiggest > (profile.biggestWin || 0)) {
          profile.biggestWin = clampedBiggest;
          profileChanged = true;
        }
      }
      if (sheetLastDailyClaimIso) {
        const sheetClaimTs = Date.parse(sheetLastDailyClaimIso);
        const localClaimTs = Date.parse(profile.lastDailyClaimIso || "");
        if (
          !Number.isNaN(sheetClaimTs) &&
          (Number.isNaN(localClaimTs) || sheetClaimTs > localClaimTs)
        ) {
          profile.lastDailyClaimIso = new Date(sheetClaimTs).toISOString();
          profileChanged = true;
        }
      }

      // Field-level 3-way merge (base vs local vs Sheet) so manual Google Sheet edits ALWAYS stick
      // even when the user recently spun or Admin did not manually edit the Updated At ISO cell.
      const hasPendingLocalSync = profile.sheetSynced === false;
      const localDpLabel = getProfileDpSheetLabel(profile.dp);
      let appliedSheetOverride = false;

      // Fun Credits: honor explicit Sheet edits unless the same Credits field has an un-synced local spin/claim
      if (Number.isFinite(sheetCreditsRaw)) {
        const partyDataForSlot = getPartySlice(db);
        const slotAdminSet = new Set(
          resolvePlatformAdminIds(partyDataForSlot.platformAdminPartyIds).map((id) =>
            normalizePoppoIdKey(id)
          )
        );
        const isAdminSlot = isOfficialPlatformId(profile.poppoId) || slotAdminSet.has(poppoKey);
        const skipPreResetSlotBalance =
          Boolean(partyDataForSlot.walletZeroResetV1) && !sheetHasWalletResetFlag && !isAdminSlot;
        const clampedCredits = Math.max(0, Math.round(sheetCreditsRaw));
        const sheetEditedCredits = Boolean(base) && clampedCredits !== base.credits;
        const localEditedCredits = Boolean(base) && profile.credits !== base.credits;
        const shouldAcceptSheetCredits =
          !skipPreResetSlotBalance &&
          ((isInitialSheetHydration && !base) ||
            (sheetEditedCredits && (!hasPendingLocalSync || !localEditedCredits)) ||
            (sheetIsNewer && !hasPendingLocalSync && !localEditedCredits));
        if (shouldAcceptSheetCredits && clampedCredits !== profile.credits) {
          profile.credits = clampedCredits;
          profileChanged = true;
          appliedSheetOverride = true;
        }
      }

      // Poppo Coins: spins & daily claims NEVER touch Poppo Coins, so explicit Sheet edits ALWAYS win
      if (Number.isFinite(sheetCoinsRaw)) {
        const clampedCoins = Math.max(0, Math.round(sheetCoinsRaw));
        const explicitSheetCoinsEdit = Boolean(base) && clampedCoins !== base.poppoCoins;
        const localEditedCoins = Boolean(base) && profile.poppoCoins !== base.poppoCoins;
        const initialHydrateOnly = isInitialSheetHydration && !base;
        if (
          (initialHydrateOnly || (explicitSheetCoinsEdit && (!hasPendingLocalSync || !localEditedCoins))) &&
          clampedCoins !== profile.poppoCoins
        ) {
          profile.poppoCoins = clampedCoins;
          profileChanged = true;
          appliedSheetOverride = true;
        }
      }

      // Phone Number: honor explicit Sheet edits as well as filling blank phones
      const basePhone = base ? (base.phone ?? "") : "";
      const sheetEditedPhone = Boolean(base) && sheetPhoneRaw !== basePhone;
      const localEditedPhone = Boolean(base) && (profile.phone || "") !== basePhone;
      if (
        (isInitialSheetHydration && !base && sheetPhoneRaw) ||
        (sheetEditedPhone && (!hasPendingLocalSync || !localEditedPhone)) ||
        (!base && sheetPhoneRaw && !profile.phone)
      ) {
        if (sheetPhoneRaw !== (profile.phone || "")) {
          profile.phone = sheetPhoneRaw;
          profileChanged = true;
          appliedSheetOverride = true;
        }
      }

      // Nickname moderation: custom replacement or explicit REMOVE / RESET / blank
      const isNameClearCommand =
        sheetNameRaw === "" ||
        /^(REMOVE|RESET|CLEAR|DELETE)$/i.test(sheetNameRaw);
      const sheetEditedName = Boolean(base) && sheetNameRaw !== base.name;
      const localEditedName = Boolean(base) && profile.name !== base.name;
      if (
        (isInitialSheetHydration && !base) ||
        (sheetEditedName && (!hasPendingLocalSync || !localEditedName)) ||
        (!base && isNameClearCommand && !hasPendingLocalSync)
      ) {
        const nextName = isNameClearCommand
          ? `Player ${profile.poppoId}`
          : sheetNameRaw.slice(0, 48);
        if (nextName !== profile.name) {
          profile.name = nextName;
          profileChanged = true;
          identityChanged = true;
          appliedSheetOverride = true;
        }
      }

      // DP moderation: clearing cell or typing REMOVE / RESET / DEFAULT strips custom DP to default emblem.
      // Never let a legacy "Custom Uploaded DP" placeholder overwrite a freshly saved local photo.
      const isDpClearCommand =
        sheetDpRaw === "" ||
        /^(REMOVE|RESET|CLEAR|DELETE|DEFAULT)$/i.test(sheetDpRaw);
      const isLegacyPlaceholder = sheetDpRaw === "Custom Uploaded DP";
      const sheetEditedDp = Boolean(base) && sheetDpRaw !== base.dpLabel;
      const localEditedDp = Boolean(base) && localDpLabel !== base.dpLabel;
      if (
        !isLegacyPlaceholder &&
        ((isInitialSheetHydration && !base) ||
          (sheetEditedDp && (!hasPendingLocalSync || !localEditedDp)) ||
          (!base && isDpClearCommand && !hasPendingLocalSync))
      ) {
        if (isDpClearCommand) {
          if (profile.dp !== "avatar:champagne-crown") {
            profile.dp = "avatar:champagne-crown";
            profileChanged = true;
            identityChanged = true;
            appliedSheetOverride = true;
          }
        } else {
          const decodedSheetDp = decodeDpFromSheet(sheetDpRaw);
          if (decodedSheetDp && profile.dp !== decodedSheetDp) {
            profile.dp = decodedSheetDp;
            profileChanged = true;
            identityChanged = true;
            appliedSheetOverride = true;
          }
        }
      }

      if (appliedSheetOverride) {
        profile.updatedAtIso = nowIso;
      } else if (sheetIsNewer && sheetUpdatedAtIso) {
        profile.updatedAtIso = sheetUpdatedAtIso;
        profileChanged = true;
      }

      if (identityChanged) {
        syncPlayerIdentityAcrossRecords(slotData, profile);
      }

      // Reflect genuine cross-instance spins on Today's 24h Leaderboard only if sheetUpdatedTs is a valid today IST timestamp
      if (spunOnAnotherInstance && !Number.isNaN(sheetUpdatedTs)) {
        const spinIstDay = getIstDateKey(sheetUpdatedTs);
        if (spinIstDay === getIstDateKey()) {
          upsertDailyRankingEntry(slotData, profile, {
            betCredits: 500,
            winCredits: profile.biggestWin || 0,
            winTier: "NORMAL",
            istDayKey: spinIstDay,
            nowIso: sheetUpdatedAtIso,
          });
        }
      }

      if (profileChanged) {
        if (!sheetIsNewer) {
          profile.updatedAtIso = nowIso;
        }
        changes++;
      }
    }

    // True 2-Way Sheet Deletion Reconciliation for SlotProfiles:
    // If a previously synced profile (that has no pending local unsynced changes) was deleted directly in Google Sheet,
    // delete it locally + remove its leaderboard rows + mark tombstone so it never comes back.
    const previouslySyncedProfileKeys = new Set(
      (snap.profileIds || []).map((id) => normalizePoppoIdKey(id))
    );
    const deletedProfileKeys = new Set<string>();
    for (const p of slotData.profiles) {
      const key = normalizePoppoIdKey(p.poppoId);
      if (!pulledProfileIdKeys.has(key) && !isTombstoned(snap, "profiles", key)) {
        if (snap.initialized && previouslySyncedProfileKeys.has(key) && p.sheetSynced !== false) {
          markAdminDeletionTombstone(db, "profiles", p.poppoId);
          deletedProfileKeys.add(key);
        } else {
          // Brand new local profile not yet synced to Sheet — push it on next sync
          p.sheetSynced = false;
        }
      }
    }
    if (deletedProfileKeys.size > 0) {
      slotData.profiles = slotData.profiles.filter(
        (p) => !deletedProfileKeys.has(normalizePoppoIdKey(p.poppoId))
      );
      slotData.rankingHistory = slotData.rankingHistory.filter(
        (entry) => !deletedProfileKeys.has(normalizePoppoIdKey(entry.poppoId))
      );
      changes += deletedProfileKeys.size;
    }
  }

  // 6B. SlotRankingHistory — restore & union-merge active players from Google Sheet AND reconcile Sheet-side deletions
  if (Array.isArray(pulled.rankingHistory)) {
    const profileByKey = new Map<string, SlotPlayerProfile>();
    for (const p of slotData.profiles) {
      profileByKey.set(normalizePoppoIdKey(p.poppoId), p);
    }

    const existingByDayPlayer = new Map<string, SlotRankingEntry>();
    for (const entry of slotData.rankingHistory) {
      const eDay =
        entry.istDayKey ||
        (!Number.isNaN(Date.parse(entry.createdAtIso))
          ? getIstDateKey(Date.parse(entry.createdAtIso))
          : getIstDateKey());
      existingByDayPlayer.set(`${eDay}::${normalizePoppoIdKey(entry.poppoId)}`, entry);
    }

    const todayKeyNow = getIstDateKey();
    const pulledTodayRankKeys = new Set<string>();

    for (const rawRow of pulled.rankingHistory as Array<Record<string, unknown>>) {
      const rawPoppoId = String(rawRow.poppoId || "").trim();
      const poppoKey = normalizePoppoIdKey(rawPoppoId);
      if (!poppoKey) continue;
      if (isTombstoned(snap, "profiles", poppoKey)) continue;

      const createdAtIso = String(rawRow.createdAtIso || "").trim() || new Date().toISOString();
      const istDayKey =
        String(rawRow.istDayKey || "").trim() ||
        (!Number.isNaN(Date.parse(createdAtIso))
          ? getIstDateKey(Date.parse(createdAtIso))
          : "");
      if (!istDayKey || istDayKey !== todayKeyNow) continue;
      const prof = profileByKey.get(poppoKey);
      const mapKey = `${istDayKey}::${poppoKey}`;
      pulledTodayRankKeys.add(mapKey);
      const existing = existingByDayPlayer.get(mapKey);

      const sheetCredits = Math.max(0, Math.round(Number(rawRow.scoreDelta || 0)));
      const sheetWin = Math.max(0, Math.round(Number(rawRow.winCredits || 0)));
      const sheetBet = Math.max(0, Math.round(Number(rawRow.betCredits || 0)));
      if (sheetBet <= 0) continue;
      const rawTier = String(rawRow.winTier || "NORMAL").toUpperCase();
      const sheetTier: SlotWinTier = (
        ["NONE", "NORMAL", "BIG", "MEGA", "JACKPOT"].includes(rawTier) ? rawTier : "NORMAL"
      ) as SlotWinTier;

      if (!existing) {
        const mergedEntry: SlotRankingEntry = {
          entryId: `DAY-${istDayKey}-${prof?.poppoId || rawPoppoId}`,
          poppoId: prof?.poppoId || rawPoppoId,
          name: prof?.name || String(rawRow.name || `Player ${rawPoppoId}`).trim(),
          dp: prof?.dp || "avatar:champagne-crown",
          scoreDelta: prof ? prof.credits : sheetCredits,
          winCredits: sheetWin,
          betCredits: sheetBet,
          spinsCount: 1,
          winTier: sheetTier,
          istDayKey,
          createdAtIso,
        };
        slotData.rankingHistory.push(mergedEntry);
        existingByDayPlayer.set(mapKey, mergedEntry);
        changes++;
      } else {
        if (sheetWin > existing.winCredits) {
          existing.winCredits = sheetWin;
          changes++;
        }
        if (sheetBet > existing.betCredits) {
          existing.betCredits = sheetBet;
        }
        existing.winTier = pickHigherWinTier(existing.winTier, sheetTier);
        if (prof) {
          existing.name = prof.name;
          existing.dp = prof.dp;
          existing.scoreDelta = prof.credits;
        }
      }
    }

    if (snap.initialized) {
      const previouslySyncedRankKeys = new Set(snap.rankingEntryKeys || []);
      const beforeRankLen = slotData.rankingHistory.length;
      slotData.rankingHistory = slotData.rankingHistory.filter((entry) => {
        const eDay =
          entry.istDayKey ||
          (!Number.isNaN(Date.parse(entry.createdAtIso))
            ? getIstDateKey(Date.parse(entry.createdAtIso))
            : todayKeyNow);
        const key = `${eDay}::${normalizePoppoIdKey(entry.poppoId)}`;
        if (pulledTodayRankKeys.has(key)) return true;
        const prof = profileByKey.get(normalizePoppoIdKey(entry.poppoId));
        if (prof && prof.sheetSynced === false) return true;
        if (previouslySyncedRankKeys.has(key)) return false;
        return true;
      });
      if (slotData.rankingHistory.length !== beforeRankLen) {
        changes += beforeRankLen - slotData.rankingHistory.length;
      }
    }

    compactRankingHistoryInPlace(slotData);
  }

  // 7. SlotDailyTop3Archive — restore missing permanent archives, honor Sheet PAID updates, AND reconcile Sheet deletions
  if (Array.isArray(pulled.dailyTop3Archive)) {
    if (!Array.isArray(slotData.dailyTop3Archive)) {
      slotData.dailyTop3Archive = [];
    }
    const archiveList = slotData.dailyTop3Archive;
    const nowIso = new Date().toISOString();
    const pulledArchiveIds = new Set<string>();
    const previouslySyncedArchiveIds = new Set(snap.archiveIds || []);

    for (const rawArch of pulled.dailyTop3Archive as Array<Record<string, unknown>>) {
      const archiveId = String(rawArch.archiveId || "").trim();
      if (!archiveId) continue;
      if (isTombstoned(snap, "archive", archiveId)) continue;
      pulledArchiveIds.add(archiveId);
      const existing = archiveList.find((a) => a.archiveId === archiveId);
      const sheetStatus = String(rawArch.payoutStatus || "PENDING").toUpperCase() === "PAID"
        ? "PAID"
        : "PENDING";
      const sheetNote = String(rawArch.adminNote ?? "").trim();

      if (!existing) {
        const archPoppoId = String(rawArch.poppoId || "").trim();
        const prof = slotData.profiles.find(
          (p) => normalizePoppoIdKey(p.poppoId) === normalizePoppoIdKey(archPoppoId)
        );
        const rankNum = Math.min(3, Math.max(1, Math.round(Number(rawArch.rank || 1)))) as 1 | 2 | 3;
        archiveList.push({
          archiveId,
          istDayKey: String(rawArch.istDayKey || "").trim(),
          rank: rankNum,
          poppoId: prof?.poppoId || archPoppoId,
          name: String(rawArch.name || prof?.name || `Player ${archPoppoId}`).trim(),
          phone: String(rawArch.phone || prof?.phone || "").trim(),
          dp: prof?.dp || "avatar:champagne-crown",
          walletCredits: Math.max(0, Math.round(Number(rawArch.walletCredits || 0))),
          bestWinToday: Math.max(0, Math.round(Number(rawArch.bestWinToday || 0))),
          rewardCoins: Math.max(0, Math.round(Number(rawArch.rewardCoins || 0))),
          payoutStatus: sheetStatus,
          archivedAtIso: String(rawArch.archivedAtIso || "").trim() || nowIso,
          paidAtIso: String(rawArch.paidAtIso || "").trim(),
          adminNote: sheetNote,
        });
        changes++;
        continue;
      }

      if (existing.payoutStatus === "PENDING" && sheetStatus === "PAID") {
        // Strictly honor Sheet status update WITHOUT auto-double-crediting Poppo Coins on pull.
        // Admin credits Poppo Coins explicitly via Admin Panel Payout or by editing SlotProfiles directly.
        existing.payoutStatus = "PAID";
        existing.paidAtIso = String(rawArch.paidAtIso || "").trim() || nowIso;
        existing.adminNote =
          sheetNote ||
          "Marked PAID in Google Sheet (Admin verified).";
        changes++;
      } else if (sheetNote && sheetNote !== existing.adminNote) {
        existing.adminNote = sheetNote;
        changes++;
      }
    }

    if (snap.initialized) {
      const beforeArchLen = archiveList.length;
      slotData.dailyTop3Archive = archiveList.filter((arch) => {
        if (pulledArchiveIds.has(arch.archiveId)) return true;
        if (previouslySyncedArchiveIds.has(arch.archiveId)) {
          markAdminDeletionTombstone(db, "archive", arch.archiveId);
          return false;
        }
        return true;
      });
      if (slotData.dailyTop3Archive.length !== beforeArchLen) {
        changes += beforeArchLen - slotData.dailyTop3Archive.length;
      }
    }

    (slotData.dailyTop3Archive || []).sort((a, b) => {
      if (a.istDayKey !== b.istDayKey) return b.istDayKey.localeCompare(a.istDayKey);
      return a.rank - b.rank;
    });
  }

  // 8. PartyUsers — Two-way Live Party Room profiles, Country, XP/Level, Follow Lists, Baggage, Bans, Comment Mutes & Blacklist
  let partyChangedFromSheet = false;

  // Decode PortalSettings chunk backups (ensures social graph & DMs hydrate even if Code.gs wasn't redeployed yet!)
  const socialBackupByPartyKey = new Map<string, Record<string, unknown>>();
  try {
    const socialJson = readChunkedSetting(pulledSettingsObj, "PARTY_SOCIAL_CHUNK");
    if (socialJson) {
      const parsedSocial = JSON.parse(socialJson) as Record<string, Record<string, unknown>>;
      for (const [pid, entry] of Object.entries(parsedSocial)) {
        if (pid && entry && typeof entry === "object") {
          socialBackupByPartyKey.set(normalizePoppoIdKey(pid), entry);
        }
      }
    }
  } catch {
    // Ignore malformed social chunk backup
  }

  const dmBackupRecords: PartyDirectMessage[] = [];
  try {
    const dmJson = readChunkedSetting(pulledSettingsObj, "PARTY_DM_CHUNK");
    if (dmJson) {
      const parsedDm = JSON.parse(dmJson) as Array<Record<string, unknown>>;
      if (Array.isArray(parsedDm)) {
        for (const row of parsedDm) {
          const id = String(row.i || row.id || "").trim();
          const conversationId = String(row.c || row.conversationId || "").trim();
          const fromPartyId = String(row.f || row.fromPartyId || "").trim();
          const toPartyId = String(row.t || row.toPartyId || "").trim();
          const text = String(row.x ?? row.text ?? "");
          const createdAtIso = String(row.d || row.createdAtIso || "").trim();
          const read = row.r === 1 || row.read === true;
          if (id && conversationId && fromPartyId && toPartyId) {
            dmBackupRecords.push({
              id,
              conversationId,
              fromPartyId,
              toPartyId,
              text,
              createdAtIso: createdAtIso || new Date().toISOString(),
              read,
            });
          }
        }
      }
    }
  } catch {
    // Ignore malformed DM chunk backup
  }

  try {
    const rawDelIds = String(pulledSettingsObj.PARTY_DELETED_DM_IDS || "").trim();
    if (rawDelIds.startsWith("[")) {
      const parsedDel = JSON.parse(rawDelIds) as unknown[];
      if (Array.isArray(parsedDel)) {
        for (const idVal of parsedDel) {
          const cleanDelId = String(idVal || "").trim();
          if (cleanDelId) {
            markAdminDeletionTombstone(db, "partyMessages", cleanDelId);
          }
        }
      }
    }
  } catch {
    // Ignore malformed deleted DM list
  }

  try {
    const rawDelSys = String(pulledSettingsObj.PARTY_DELETED_SYS_IDS || "").trim();
    if (rawDelSys.startsWith("[")) {
      const parsedDel = JSON.parse(rawDelSys) as unknown[];
      if (Array.isArray(parsedDel)) {
        for (const idVal of parsedDel) {
          const cleanId = String(idVal || "").trim();
          if (cleanId) markAdminDeletionTombstone(db, "partySystemMessages", cleanId);
        }
      }
    }
  } catch {
    // Ignore malformed deleted system message list
  }

  try {
    const rawDelRpt = String(pulledSettingsObj.PARTY_DELETED_REPORT_IDS || "").trim();
    if (rawDelRpt.startsWith("[")) {
      const parsedDel = JSON.parse(rawDelRpt) as unknown[];
      if (Array.isArray(parsedDel)) {
        for (const idVal of parsedDel) {
          const cleanId = String(idVal || "").trim();
          if (cleanId) markAdminDeletionTombstone(db, "partyReports", cleanId);
        }
      }
    }
  } catch {
    // Ignore malformed deleted report list
  }

  if (Array.isArray(pulled.partyUsers)) {
    const partyData = getPartySlice(db);
    const baselines = snap.partyUserBaselines || {};
    const nowIso = new Date().toISOString();
    const pulledPartyKeys = new Set<string>();
    const parseIdList = (raw: unknown): string[] => {
      if (Array.isArray(raw)) {
        return Array.from(new Set(raw.map((x) => String(x || "").trim()).filter(Boolean)));
      }
      return Array.from(
        new Set(
          String(raw || "")
            .split(/[,\s]+/)
            .map((x) => x.trim())
            .filter(Boolean)
        )
      );
    };

    // Ensure nextIdSeq never falls behind any live OR tombstoned TP-XXXXXX sequence
    for (const u of partyData.users) {
      const m = /^TP-(\d+)$/i.exec(String(u.partyId || "").trim());
      if (m) {
        const seqNum = Number(m[1]);
        if (Number.isFinite(seqNum) && seqNum >= (partyData.nextIdSeq || 501001)) {
          partyData.nextIdSeq = seqNum + 1;
        }
      }
    }
    if (snap.deletedTombstones.partyUsers) {
      for (const tKey of Object.keys(snap.deletedTombstones.partyUsers)) {
        const m = /^tp-(\d+)$/i.exec(tKey.trim());
        if (m) {
          const seqNum = Number(m[1]);
          if (Number.isFinite(seqNum) && seqNum >= (partyData.nextIdSeq || 501001)) {
            partyData.nextIdSeq = seqNum + 1;
          }
        }
      }
    }

    for (const rawUser of pulled.partyUsers as Array<Record<string, unknown>>) {
      const partyId = String(rawUser.partyId || "").trim().replace(/^'+/, "").slice(0, 24);
      if (!partyId) continue;
      // Keep nextIdSeq strictly ahead of any restored or tombstoned TP-XXXXXX sequence
      const seqMatch = /^TP-(\d+)$/i.exec(partyId);
      if (seqMatch) {
        const seqNum = Number(seqMatch[1]);
        if (Number.isFinite(seqNum) && seqNum >= (partyData.nextIdSeq || 501001)) {
          partyData.nextIdSeq = seqNum + 1;
        }
      }
      if (isTombstoned(snap, "partyUsers", partyId)) continue;
      const partyKey = normalizePoppoIdKey(partyId);
      pulledPartyKeys.add(partyKey);

      const cleanSheetUid = String(rawUser.googleUid || "").replace(/^'+/, "").trim();
      const cleanSheetEmail = normalizeCanonicalEmail(rawUser.email || "");
      const isAdminEmailRow = cleanSheetEmail === "kishoranand390@gmail.com";

      let existing = partyData.users.find(
        (u) => normalizePoppoIdKey(u.partyId) === partyKey
      );
      if (!existing && isAdminEmailRow) {
        // Admin Gmail ALWAYS belongs exclusively to Official TP-501001 — never spawn false duplicates from Sheets
        existing = partyData.users.find((u) => isOfficialPlatformId(u.partyId));
        if (existing) {
          continue;
        }
      }
      if (!existing && cleanSheetUid) {
        existing = partyData.users.find(
          (u) => String(u.googleUid || "").trim() === cleanSheetUid
        );
      }
      if (!existing && cleanSheetEmail) {
        existing = partyData.users.find(
          (u) => normalizeCanonicalEmail(u.email) === cleanSheetEmail
        );
      }

      const backup = socialBackupByPartyKey.get(partyKey);
      const sheetNameRaw = String(rawUser.name ?? "").trim();
      const rawGender = String(rawUser.gender || "male").trim().toLowerCase();
      const sheetGender: PartyGender =
        rawGender === "female" || rawGender === "other" ? rawGender : "male";
      const sheetDobRaw = String(rawUser.dob ?? "").trim().slice(0, 10);
      const sheetCountryRaw = String(rawUser.country ?? "").trim().slice(0, 40) || "India";
      const sheetDpRaw = String(rawUser.dp ?? "").replace(/^'+/, "").trim();
      const sheetBioRaw = String(rawUser.bio ?? "").trim().slice(0, 160);
      const sheetXpRaw = Number(rawUser.xp);
      const sheetShares = Math.max(0, Math.round(Number(rawUser.sharesCount || 0) || 0));
      const sheetDailyShareKey = String(
        rawUser.dailyShareDateKey !== undefined
          ? rawUser.dailyShareDateKey
          : (backup?.dsk ?? "")
      )
        .trim()
        .slice(0, 16);
      const sheetDailyShareCount = Math.max(
        0,
        Math.round(
          Number(
            rawUser.dailyShareCount !== undefined
              ? rawUser.dailyShareCount
              : (backup?.dsc ?? 0)
          ) || 0
        )
      );
      const sheetFrameId = sanitizePartyFrameId(
        rawUser.equippedFrameId !== undefined ? rawUser.equippedFrameId : backup?.fr
      );
      const sheetEntryBadgeId = String(
        rawUser.equippedEntryBadgeId !== undefined
          ? rawUser.equippedEntryBadgeId
          : (backup?.bg ?? "")
      )
        .trim()
        .slice(0, 48);
      const sheetPrivacyAccepted =
        rawUser.privacyAccepted !== undefined
          ? Boolean(rawUser.privacyAccepted)
          : Boolean(backup?.pa === 1);
      const sheetBanRaw = String(rawUser.bannedUntilIso ?? "").trim();
      const sheetBanReasonRaw = String(rawUser.banReason ?? "").trim().slice(0, 160);
      const sheetMuteRaw = String(rawUser.globalCommentMutedUntilIso ?? "").trim();
      const sheetMuteReasonRaw = String(rawUser.globalMuteReason ?? "").trim().slice(0, 160);
      const sheetMicBanRaw = String(
        rawUser.globalMicBannedUntilIso !== undefined
          ? rawUser.globalMicBannedUntilIso
          : (backup?.mb ?? "")
      ).trim();
      const sheetMicBanReasonRaw = String(
        rawUser.globalMicBanReason !== undefined
          ? rawUser.globalMicBanReason
          : (backup?.mbr ?? "")
      )
        .trim()
        .slice(0, 160);
      const sheetBlacklistArr = parseIdList(rawUser.blacklist);
      const sheetBlacklistCsv = sheetBlacklistArr.join(", ");

      // Merge BOTH direct PartyUsers Sheet columns AND PortalSettings chunk backup so empty Sheet columns NEVER erase follows
      const directFollowersArr = parseIdList(rawUser.followers);
      const directFollowingArr = parseIdList(rawUser.following);
      const backupFollowersArr = parseIdList(backup?.fl);
      const backupFollowingArr = parseIdList(backup?.fg);
      const sheetFollowersArr =
        directFollowersArr.length > 0 ? directFollowersArr : backupFollowersArr;
      const sheetFollowingArr =
        directFollowingArr.length > 0 ? directFollowingArr : backupFollowingArr;
      const sheetFollowersCsv = sheetFollowersArr.join(", ");
      const sheetFollowingCsv = sheetFollowingArr.join(", ");
      const backupClearedAtIso = String(backup?.ntc || "").trim();
      const backupDismissedIds = Array.isArray(backup?.ntd)
        ? (backup!.ntd as unknown[]).map((x) => String(x || "").trim()).filter(Boolean)
        : [];
      const backupDismissedSet = new Set(backupDismissedIds);
      const backupClearedTs = Date.parse(backupClearedAtIso);
      const backupNotifications = (Array.isArray(backup?.nt)
        ? (backup!.nt as PartyNotification[]).slice(0, 40)
        : []
      ).filter((n) => {
        if (!n?.id || backupDismissedSet.has(n.id)) return false;
        if (!Number.isNaN(backupClearedTs)) {
          const nTs = Date.parse(n.createdAtIso || "");
          if (!Number.isNaN(nTs) && nTs <= backupClearedTs) return false;
        }
        return true;
      });
      const backupDailyRoomKey = String(backup?.drmk || "").trim().slice(0, 16);
      const backupDailyRoomCount = Math.max(0, Math.round(Number(backup?.drmc ?? 0) || 0));
      const backupLastOnlineAt = String(backup?.loa || "").trim();
      const backupLastOfflineAt = String(backup?.lfa || "").trim();
      const backupLastWeekKey = String(backup?.lwk || "").trim().slice(0, 16);
      const backupLastWeekMins = Math.max(0, Math.round(Number(backup?.lwm ?? 0) || 0));
      const backupLastWeekDia = Math.max(0, Math.round(Number(backup?.lwd ?? 0) || 0));
      const backupLastWeekComm = Math.max(0, Math.round(Number(backup?.lwc ?? 0) || 0));
      const backupClaimedTaskKey = String(backup?.ctk || "").trim().slice(0, 16);
      const backupRolling15dRaw =
        backup?.r15 && typeof backup.r15 === "object"
          ? (backup.r15 as Record<string, { d?: number; c?: number; m?: number }>)
          : undefined;
      const backupRolling15d = pruneRolling15dStats(backupRolling15dRaw, getPartyDailyDateKey()).stats;

      // Explicit deletion command from Google Sheet
      if (/^DELETE_USER$/i.test(sheetNameRaw)) {
        if (existing) {
          markAdminDeletionTombstone(db, "partyUsers", existing.partyId);
          partyData.users = partyData.users.filter(
            (u) => normalizePoppoIdKey(u.partyId) !== partyKey
          );
          changes++;
          partyChangedFromSheet = true;
        }
        continue;
      }

      const adminSetForWallet = new Set(
        resolvePlatformAdminIds(partyData.platformAdminPartyIds).map((id) => normalizePoppoIdKey(id))
      );
      const isAdminUserForWallet = isOfficialPlatformId(partyId) || adminSetForWallet.has(partyKey);
      const blockLegacyWalletRestore =
        Boolean(partyData.walletZeroResetV1) && !sheetHasWalletResetFlag && !isAdminUserForWallet;

      const backupWalletCoins = blockLegacyWalletRestore
        ? 0
        : typeof backup?.wc === "number" && Number.isFinite(backup.wc)
          ? Math.max(0, Math.round(backup.wc))
          : isOfficialPlatformId(partyId)
            ? PARTY_WALLET_CONFIG.trialSeedCoinsForAdmin
            : 0;
      const backupWalletDiamonds = blockLegacyWalletRestore
        ? 0
        : typeof backup?.wd === "number" && Number.isFinite(backup.wd)
          ? Math.max(0, Math.round(backup.wd))
          : 0;
      const backupWalletTxs = blockLegacyWalletRestore
        ? []
        : Array.isArray(backup?.wtx)
          ? (backup!.wtx as PartyWalletTransaction[]).slice(0, 40)
          : [];
      const backupWeeklyTopWeekKey = String(backup?.wtk || "").trim();
      const backupWeeklyTopGifters = pruneWeeklyTopGifters(
        Array.isArray(backup?.wtg) ? (backup!.wtg as PartyWeeklyTopSupporter[]) : [],
        backupWeeklyTopWeekKey
      );

      const backupAgentLevel = Math.max(0, Math.min(4, Math.round(Number(backup?.agL || 0))));
      const backupAgentCode = typeof backup?.agC === "string" ? backup.agC.trim() : "";
      const backupAgentPct = typeof backup?.agP === "number" && Number.isFinite(backup.agP) ? backup.agP : 0;
      const backupBoundAgent = typeof backup?.agB === "string" ? backup.agB.trim() : "";
      const backupAgentEarnings = Math.max(0, Math.round(Number(backup?.agE || 0)));
      const backupDp = typeof backup?.dp === "string" ? backup.dp.trim() : "";
      const backupTodayLiveMins = Math.max(0, Math.round(Number(backup?.tlm || 0)));
      const backupTodayLiveKey = typeof backup?.lmd === "string" ? backup.lmd.trim() : "";
      const backupWeekLiveMins = Math.max(0, Math.round(Number(backup?.wlm || 0)));
      const backupWeekLiveKey = typeof backup?.wlw === "string" ? backup.wlw.trim() : "";
      const backupWeekHostDia = Math.max(0, Math.round(Number(backup?.whd || 0)));
      const backupWeekHostDiaKey = typeof backup?.whk === "string" ? backup.whk.trim() : "";
      const backupWeekHostComm = Math.max(0, Math.round(Number(backup?.whc || 0)));

      if (!existing) {
        const xpVal = Number.isFinite(sheetXpRaw) ? Math.max(0, Math.round(sheetXpRaw)) : 0;
        const restoredDp = decodePartyDpFromSheet(sheetDpRaw) || decodePartyDpFromSheet(backupDp) || "avatar:champagne-crown";
        existing = {
          partyId,
          googleUid: cleanSheetUid,
          email: isOfficialPlatformId(partyId) ? "kishoranand390@gmail.com" : cleanSheetEmail,
          name: sheetNameRaw.slice(0, 32) || `Creator ${partyId}`,
          gender: sheetGender,
          dob: /^\d{4}-\d{2}-\d{2}$/.test(sheetDobRaw) ? sheetDobRaw : "",
          country: sheetCountryRaw,
          dp: restoredDp,
          bio: sheetBioRaw,
          xp: xpVal,
          level: calculatePartyLevel(xpVal).level,
          watchMinutesTotal: 0,
          liveMinutesTotal: 0,
          weeklyLiveRecords: [],
          ...(backupWeeklyTopGifters.length > 0
            ? {
                weeklyTopGifters: backupWeeklyTopGifters,
                weeklyTopGiftersWeekKey: backupWeeklyTopWeekKey,
              }
            : {}),
          sharesCount: sheetShares,
          ...(sheetDailyShareKey ? { dailyShareDateKey: sheetDailyShareKey } : {}),
          ...(sheetDailyShareCount > 0 ? { dailyShareCount: sheetDailyShareCount } : {}),
          ...(backupDailyRoomKey ? { dailyRoomMinutesDateKey: backupDailyRoomKey } : {}),
          ...(backupDailyRoomCount > 0 ? { dailyRoomMinutesCount: backupDailyRoomCount } : {}),
          ...(backupLastOnlineAt ? { lastOnlineAtIso: backupLastOnlineAt } : {}),
          ...(backupLastOfflineAt ? { lastOfflineAtIso: backupLastOfflineAt } : {}),
          ...(backupClearedAtIso ? { notificationsClearedAtIso: backupClearedAtIso } : {}),
          ...(backupDismissedIds.length > 0 ? { dismissedNotificationIds: backupDismissedIds } : {}),
          ...(sheetFrameId ? { equippedFrameId: sheetFrameId } : {}),
          ...(sheetEntryBadgeId ? { equippedEntryBadgeId: sheetEntryBadgeId } : {}),
          privacyAccepted: sheetPrivacyAccepted,
          profileCompleted: Boolean(rawUser.profileCompleted),
          bannedUntilIso: parseSheetRestrictionCell(sheetBanRaw, ""),
          banReason: sheetBanReasonRaw,
          globalCommentMutedUntilIso: parseSheetRestrictionCell(sheetMuteRaw, ""),
          globalMuteReason: sheetMuteReasonRaw,
          globalMicBannedUntilIso: parseSheetRestrictionCell(sheetMicBanRaw, ""),
          globalMicBanReason: sheetMicBanReasonRaw,
          blacklist: sheetBlacklistArr,
          followers: sheetFollowersArr,
          following: sheetFollowingArr,
          walletCoins: backupWalletCoins,
          withdrawalDiamonds: backupWalletDiamonds,
          walletTransactions: backupWalletTxs,
          agentLevel: backupAgentLevel,
          ...(backupAgentCode ? { agentCode: backupAgentCode } : {}),
          agentCommissionPct: backupAgentPct,
          ...(backupBoundAgent ? { connectedAgentPartyId: backupBoundAgent } : {}),
          agentEarningsDiamonds: backupAgentEarnings,
          ...(backupTodayLiveKey ? { liveMinutesDateKey: backupTodayLiveKey, todayLiveMinutes: backupTodayLiveMins } : {}),
          ...(backupWeekLiveKey ? { weeklyLiveWeekKey: backupWeekLiveKey, weeklyLiveMinutes: backupWeekLiveMins } : {}),
          ...(backupWeekHostDiaKey
            ? {
                weeklyHostDiamondsWeekKey: backupWeekHostDiaKey,
                weeklyHostDiamonds: backupWeekHostDia,
                weeklyHostAgentCommissionDiamonds: backupWeekHostComm,
              }
            : {}),
          ...(backupLastWeekKey
            ? {
                lastWeekKey: backupLastWeekKey,
                lastWeekLiveMinutes: backupLastWeekMins,
                lastWeekHostDiamonds: backupLastWeekDia,
                lastWeekHostAgentCommissionDiamonds: backupLastWeekComm,
              }
            : {}),
          ...(backupClaimedTaskKey ? { claimedWeeklyTaskWeekKey: backupClaimedTaskKey } : {}),
          ...(Object.keys(backupRolling15d).length > 0 ? { rolling15dStats: backupRolling15d } : {}),
          notifications: backupNotifications,
          createdAtIso: String(rawUser.createdAtIso || "").trim() || nowIso,
          updatedAtIso: String(rawUser.updatedAtIso || "").trim() || nowIso,
          sheetSynced: true,
        };
        partyData.users.push(existing);
        changes++;
        partyChangedFromSheet = true;
        continue;
      }

      const hasPendingLocalSync = existing.sheetSynced === false;
      const base = baselines[existing.partyId] || baselines[partyId];
      const sheetLevelRaw = Number(rawUser.level);
      const sheetUpdatedAtIso = String(rawUser.updatedAtIso || "").trim();
      const sheetUpdatedTs = Date.parse(sheetUpdatedAtIso);
      const localUpdatedTs = Date.parse(existing.updatedAtIso || "");
      const sheetIsNewer =
        !Number.isNaN(sheetUpdatedTs) &&
        (Number.isNaN(localUpdatedTs) || sheetUpdatedTs > localUpdatedTs + 500);

      let userChanged = false;

      if (!String(existing.googleUid || "").trim() && cleanSheetUid) {
        existing.googleUid = cleanSheetUid;
        userChanged = true;
      }
      if (!String(existing.email || "").trim() && cleanSheetEmail) {
        existing.email = cleanSheetEmail;
        userChanged = true;
      }

      // Monotonic counters merge cleanly across instances (timing counters retired)
      if (sheetShares > (existing.sharesCount || 0)) {
        existing.sharesCount = sheetShares;
        userChanged = true;
      }
      if (
        isInitialSheetHydration &&
        (!existing.weeklyTopGifters || existing.weeklyTopGifters.length === 0) &&
        backupWeeklyTopGifters.length > 0
      ) {
        existing.weeklyTopGifters = backupWeeklyTopGifters;
        existing.weeklyTopGiftersWeekKey = backupWeeklyTopWeekKey;
        userChanged = true;
      }
      if (sheetDailyShareKey && sheetDailyShareKey === existing.dailyShareDateKey) {
        if (sheetDailyShareCount > (existing.dailyShareCount || 0)) {
          existing.dailyShareCount = sheetDailyShareCount;
          userChanged = true;
        }
      } else if (sheetDailyShareKey && (!existing.dailyShareDateKey || sheetDailyShareKey > existing.dailyShareDateKey)) {
        existing.dailyShareDateKey = sheetDailyShareKey;
        existing.dailyShareCount = sheetDailyShareCount;
        userChanged = true;
      }
      if (!existing.lastOnlineAtIso && backupLastOnlineAt) {
        existing.lastOnlineAtIso = backupLastOnlineAt;
        userChanged = true;
      }
      if (!existing.lastOfflineAtIso && backupLastOfflineAt) {
        existing.lastOfflineAtIso = backupLastOfflineAt;
        userChanged = true;
      }
      if (sheetPrivacyAccepted && !existing.privacyAccepted) {
        existing.privacyAccepted = true;
        userChanged = true;
      }
      // Never resurrect cleared/dismissed notifications from Sheet backups; propagate newer clear markers
      const localClearedTs = Date.parse(String(existing.notificationsClearedAtIso || "").trim());
      if (
        backupClearedAtIso &&
        !Number.isNaN(backupClearedTs) &&
        (Number.isNaN(localClearedTs) || backupClearedTs > localClearedTs)
      ) {
        existing.notificationsClearedAtIso = backupClearedAtIso;
        userChanged = true;
      }
      if (backupDismissedIds.length > 0) {
        const mergedDismissed = Array.from(
          new Set([...(existing.dismissedNotificationIds || []), ...backupDismissedIds])
        ).slice(0, 80);
        if (mergedDismissed.length !== (existing.dismissedNotificationIds || []).length) {
          existing.dismissedNotificationIds = mergedDismissed;
          userChanged = true;
        }
      }
      const effectiveClearedTs = Date.parse(String(existing.notificationsClearedAtIso || "").trim());
      const effectiveDismissedSet = new Set(existing.dismissedNotificationIds || []);
      if (Array.isArray(existing.notifications) && existing.notifications.length > 0) {
        const prunedExisting = existing.notifications.filter((n) => {
          if (!n?.id || effectiveDismissedSet.has(n.id)) return false;
          if (!Number.isNaN(effectiveClearedTs) && effectiveClearedTs > 0) {
            const nTs = Date.parse(String(n.createdAtIso || "").trim());
            if (!Number.isNaN(nTs) && nTs <= effectiveClearedTs) return false;
          }
          return true;
        });
        if (prunedExisting.length !== existing.notifications.length) {
          existing.notifications = prunedExisting;
          userChanged = true;
        }
      }
      // Restore notifications ONLY on initial startup hydration and never resurrect cleared/dismissed ones
      if (
        isInitialSheetHydration &&
        !existing.notificationsClearedAtIso &&
        (!existing.notifications || existing.notifications.length === 0) &&
        backupNotifications.length > 0
      ) {
        const filteredBackup = backupNotifications.filter((n) => !effectiveDismissedSet.has(n.id));
        if (filteredBackup.length > 0) {
          existing.notifications = filteredBackup;
          userChanged = true;
        }
      }

      // Field-level 3-way merge (base vs local vs Sheet) so manual Google Sheet edits ALWAYS stick
      // even when Admin did not touch Updated At ISO.
      const localDpLabel = encodePartyDpForSheet(existing.dp);
      const localBlacklistCsv = (existing.blacklist || []).join(", ");
      const localFollowersCsv = (existing.followers || []).join(", ");
      const localFollowingCsv = (existing.following || []).join(", ");
      const baseLevel = base
        ? (typeof base.level === "number" ? base.level : calculatePartyLevel(base.xp).level)
        : calculatePartyLevel(existing.xp).level;

      if (
        sheetNameRaw &&
        ((isInitialSheetHydration && !base) ||
          (!base && sheetIsNewer && !hasPendingLocalSync) ||
          (base && sheetNameRaw !== base.name && (!hasPendingLocalSync || existing.name === base.name)))
      ) {
        const nextName = sheetNameRaw.slice(0, 32);
        if (nextName !== existing.name) {
          existing.name = nextName;
          userChanged = true;
        }
      }
      if (
        (isInitialSheetHydration && !base) ||
        (!base && sheetIsNewer && !hasPendingLocalSync) ||
        (base && sheetGender !== base.gender && (!hasPendingLocalSync || existing.gender === base.gender))
      ) {
        if (sheetGender !== existing.gender) {
          existing.gender = sheetGender;
          userChanged = true;
        }
      }
      if (
        /^\d{4}-\d{2}-\d{2}$/.test(sheetDobRaw) &&
        ((isInitialSheetHydration && !base) ||
          (!base && sheetIsNewer && !hasPendingLocalSync) ||
          (base && sheetDobRaw !== base.dob && (!hasPendingLocalSync || (existing.dob || "") === base.dob)))
      ) {
        if (sheetDobRaw !== existing.dob) {
          existing.dob = sheetDobRaw;
          userChanged = true;
        }
      }
      if (
        sheetCountryRaw &&
        ((isInitialSheetHydration && !base) ||
          (!base && sheetIsNewer && !hasPendingLocalSync) ||
          (base && sheetCountryRaw !== base.country && (!hasPendingLocalSync || (existing.country || "India") === base.country)))
      ) {
        if (sheetCountryRaw !== existing.country) {
          existing.country = sheetCountryRaw;
          userChanged = true;
        }
      }
      if (isInitialSheetHydration && !hasPendingLocalSync && !blockLegacyWalletRestore) {
        if ((existing.walletCoins === undefined || existing.walletCoins === 0) && backupWalletCoins > 0) {
          existing.walletCoins = backupWalletCoins;
          userChanged = true;
        }
        if ((existing.withdrawalDiamonds === undefined || existing.withdrawalDiamonds === 0) && backupWalletDiamonds > 0) {
          existing.withdrawalDiamonds = backupWalletDiamonds;
          userChanged = true;
        }
        if ((!existing.walletTransactions || existing.walletTransactions.length === 0) && backupWalletTxs.length > 0) {
          existing.walletTransactions = backupWalletTxs;
          userChanged = true;
        }
      }

      const isExplicitDpClear = /^(REMOVE|RESET|CLEAR|DELETE|DEFAULT)$/i.test(sheetDpRaw);
      const isDpPlaceholder = sheetDpRaw === "" || sheetDpRaw === "Custom Uploaded DP";
      const localDpRecentlyEdited = !Number.isNaN(localUpdatedTs) && Date.now() - localUpdatedTs < 90000;
      if (
        (!isDpPlaceholder || isExplicitDpClear) &&
        ((isInitialSheetHydration && !base && !hasPendingLocalSync) ||
          (!base && sheetIsNewer && !hasPendingLocalSync && !localDpRecentlyEdited) ||
          (base && sheetDpRaw !== base.dpLabel && (!hasPendingLocalSync || localDpLabel === base.dpLabel)) ||
          (!base && isExplicitDpClear && !hasPendingLocalSync && !localDpRecentlyEdited))
      ) {
        if (isExplicitDpClear) {
          if (existing.dp !== "avatar:champagne-crown") {
            existing.dp = "avatar:champagne-crown";
            userChanged = true;
          }
        } else {
          const decodedDp = decodePartyDpFromSheet(sheetDpRaw);
          if (decodedDp && decodedDp !== existing.dp) {
            existing.dp = decodedDp;
            userChanged = true;
          }
        }
      }
      if (
        (isInitialSheetHydration && !base) ||
        (!base && sheetIsNewer && !hasPendingLocalSync) ||
        (base && sheetBioRaw !== base.bio && (!hasPendingLocalSync || (existing.bio || "") === base.bio))
      ) {
        if (sheetBioRaw !== existing.bio) {
          existing.bio = sheetBioRaw;
          userChanged = true;
        }
      }

      // Baggage (equippedFrameId & equippedEntryBadgeId) 3-way merge
      const baseFrameId = base?.equippedFrameId || "";
      if (
        ((isInitialSheetHydration && !base) ||
          (!base && sheetIsNewer && !hasPendingLocalSync) ||
          (base && (sheetFrameId || "") !== baseFrameId && (!hasPendingLocalSync || (existing.equippedFrameId || "") === baseFrameId))) &&
        (sheetFrameId || "") !== (existing.equippedFrameId || "")
      ) {
        if (sheetFrameId) existing.equippedFrameId = sheetFrameId;
        else delete existing.equippedFrameId;
        userChanged = true;
      }
      const baseBadgeId = base?.equippedEntryBadgeId || "";
      if (
        ((isInitialSheetHydration && !base) ||
          (!base && sheetIsNewer && !hasPendingLocalSync) ||
          (base && sheetEntryBadgeId !== baseBadgeId && (!hasPendingLocalSync || (existing.equippedEntryBadgeId || "") === baseBadgeId))) &&
        sheetEntryBadgeId !== (existing.equippedEntryBadgeId || "")
      ) {
        if (sheetEntryBadgeId) existing.equippedEntryBadgeId = sheetEntryBadgeId;
        else delete existing.equippedEntryBadgeId;
        userChanged = true;
      }

      if (isInitialSheetHydration && !hasPendingLocalSync) {
        if ((!existing.dp || existing.dp.startsWith("avatar:")) && backupDp) {
          const restoredBackupDp = decodePartyDpFromSheet(backupDp);
          if (restoredBackupDp) {
            existing.dp = restoredBackupDp;
            userChanged = true;
          }
        }
        if (!(existing.agentLevel || 0) && backupAgentLevel >= 1) {
          existing.agentLevel = backupAgentLevel;
          if (backupAgentCode) existing.agentCode = backupAgentCode;
          existing.agentCommissionPct = backupAgentPct;
          userChanged = true;
        }
        if (!existing.connectedAgentPartyId && backupBoundAgent) {
          existing.connectedAgentPartyId = backupBoundAgent;
          userChanged = true;
        }
        if (!(existing.agentEarningsDiamonds || 0) && backupAgentEarnings > 0) {
          existing.agentEarningsDiamonds = backupAgentEarnings;
          userChanged = true;
        }
        if (!existing.liveMinutesDateKey && backupTodayLiveKey) {
          existing.liveMinutesDateKey = backupTodayLiveKey;
          existing.todayLiveMinutes = backupTodayLiveMins;
          userChanged = true;
        }
        if (!existing.weeklyLiveWeekKey && backupWeekLiveKey) {
          existing.weeklyLiveWeekKey = backupWeekLiveKey;
          existing.weeklyLiveMinutes = backupWeekLiveMins;
          userChanged = true;
        }
        if (!existing.weeklyHostDiamondsWeekKey && backupWeekHostDiaKey) {
          existing.weeklyHostDiamondsWeekKey = backupWeekHostDiaKey;
          existing.weeklyHostDiamonds = backupWeekHostDia;
          existing.weeklyHostAgentCommissionDiamonds = backupWeekHostComm;
          userChanged = true;
        }
        if (!existing.lastWeekKey && backupLastWeekKey) {
          existing.lastWeekKey = backupLastWeekKey;
          existing.lastWeekLiveMinutes = backupLastWeekMins;
          existing.lastWeekHostDiamonds = backupLastWeekDia;
          existing.lastWeekHostAgentCommissionDiamonds = backupLastWeekComm;
          userChanged = true;
        }
        if (!existing.claimedWeeklyTaskWeekKey && backupClaimedTaskKey) {
          existing.claimedWeeklyTaskWeekKey = backupClaimedTaskKey;
          userChanged = true;
        }
        if (Object.keys(backupRolling15d).length > 0) {
          const curR15 = pruneRolling15dStats(existing.rolling15dStats, getPartyDailyDateKey()).stats;
          if (Object.keys(curR15).length === 0) {
            existing.rolling15dStats = backupRolling15d;
            userChanged = true;
          }
        }
      }

      // XP & direct Level column edits: ONLY apply when baseline exists and local has no pending sync (prevents stale Sheet auto-level-up bugs!)
      const clampedSheetXp = Number.isFinite(sheetXpRaw) ? Math.max(0, Math.round(sheetXpRaw)) : null;
      const clampedSheetLevel = Number.isFinite(sheetLevelRaw)
        ? Math.max(1, Math.min(120, Math.round(sheetLevelRaw)))
        : null;
      const sheetEditedXp = Boolean(base) && !hasPendingLocalSync && clampedSheetXp !== null && clampedSheetXp !== base.xp;
      const sheetEditedLevel =
        Boolean(base) && !hasPendingLocalSync && clampedSheetLevel !== null && clampedSheetLevel !== baseLevel;

      if (sheetEditedXp && clampedSheetXp !== null) {
        if (clampedSheetXp !== existing.xp) {
          existing.xp = clampedSheetXp;
          existing.level = calculatePartyLevel(clampedSheetXp).level;
          userChanged = true;
        }
      } else if (sheetEditedLevel && clampedSheetLevel !== null) {
        const targetXp = getXpThresholdForLevel(clampedSheetLevel);
        if (existing.level !== clampedSheetLevel || existing.xp !== targetXp) {
          existing.xp = targetXp;
          existing.level = calculatePartyLevel(targetXp).level;
          userChanged = true;
        }
      } else if (
        clampedSheetXp !== null &&
        isInitialSheetHydration &&
        !base &&
        !hasPendingLocalSync &&
        clampedSheetXp > 0 &&
        (existing.xp || 0) === 0
      ) {
        existing.xp = clampedSheetXp;
        existing.level = calculatePartyLevel(clampedSheetXp).level;
        userChanged = true;
      }

      // Ban status & reason (supports Sheet shortcuts like 6h / 12h / 24h / 7d / PERMANENT / UNBAN)
      // CRITICAL: Never let pre-pull, timestamp rounding, or missing baseline auto-unban a locally banned user!
      const parsedBan = parseSheetRestrictionCell(sheetBanRaw, existing.bannedUntilIso);
      const canonSheetBan = canonicalizeRestrictionValue(parsedBan);
      const canonLocalBan = canonicalizeRestrictionValue(existing.bannedUntilIso);
      const canonBaseBan = base ? canonicalizeRestrictionValue(base.bannedUntilIso) : "";
      const localHasActiveBan = isTimeRestrictionActive(existing.bannedUntilIso);

      if (!hasPendingLocalSync) {
        const sheetExplicitlyUnbanned =
          Boolean(base && canonBaseBan) && canonSheetBan === "" && canonLocalBan === canonBaseBan;
        const sheetAppliedNewBan = canonSheetBan !== "" && canonSheetBan !== canonLocalBan && (
          !localHasActiveBan || (base && canonSheetBan !== canonBaseBan) || (sheetIsNewer && !base)
        );
        if (sheetExplicitlyUnbanned) {
          existing.bannedUntilIso = "";
          existing.banReason = "";
          userChanged = true;
        } else if (sheetAppliedNewBan) {
          existing.bannedUntilIso = parsedBan;
          existing.banReason = sheetBanReasonRaw || existing.banReason || "Account suspended via Google Sheet Admin.";
          userChanged = true;
        }

        if (
          existing.bannedUntilIso &&
          sheetBanReasonRaw &&
          base &&
          sheetBanReasonRaw !== base.banReason &&
          (existing.banReason || "") === base.banReason &&
          sheetBanReasonRaw !== existing.banReason
        ) {
          existing.banReason = sheetBanReasonRaw;
          userChanged = true;
        }
      }

      // Global Comment Mute & reason (supports Sheet shortcuts like 1h / 6h / 12h / 24h / PERMANENT / UNMUTE)
      const parsedMute = parseSheetRestrictionCell(sheetMuteRaw, existing.globalCommentMutedUntilIso);
      const canonSheetMute = canonicalizeRestrictionValue(parsedMute);
      const canonLocalMute = canonicalizeRestrictionValue(existing.globalCommentMutedUntilIso);
      const canonBaseMute = base ? canonicalizeRestrictionValue(base.globalCommentMutedUntilIso) : "";
      const localHasActiveMute = isTimeRestrictionActive(existing.globalCommentMutedUntilIso);

      if (!hasPendingLocalSync) {
        const sheetExplicitlyUnmuted =
          Boolean(base && canonBaseMute) && canonSheetMute === "" && canonLocalMute === canonBaseMute;
        const sheetAppliedNewMute = canonSheetMute !== "" && canonSheetMute !== canonLocalMute && (
          !localHasActiveMute || (base && canonSheetMute !== canonBaseMute) || (sheetIsNewer && !base)
        );
        if (sheetExplicitlyUnmuted) {
          existing.globalCommentMutedUntilIso = "";
          existing.globalMuteReason = "";
          userChanged = true;
        } else if (sheetAppliedNewMute) {
          existing.globalCommentMutedUntilIso = parsedMute;
          existing.globalMuteReason =
            sheetMuteReasonRaw || existing.globalMuteReason || "Muted from commenting via Google Sheet Admin.";
          userChanged = true;
        }

        if (
          existing.globalCommentMutedUntilIso &&
          sheetMuteReasonRaw &&
          base &&
          sheetMuteReasonRaw !== base.globalMuteReason &&
          (existing.globalMuteReason || "") === base.globalMuteReason &&
          sheetMuteReasonRaw !== existing.globalMuteReason
        ) {
          existing.globalMuteReason = sheetMuteReasonRaw;
          userChanged = true;
        }
      }

      // Global Mic Ban & reason
      const parsedMicBan = parseSheetRestrictionCell(sheetMicBanRaw, existing.globalMicBannedUntilIso || "");
      const canonSheetMicBan = canonicalizeRestrictionValue(parsedMicBan);
      const canonLocalMicBan = canonicalizeRestrictionValue(existing.globalMicBannedUntilIso);
      const canonBaseMicBan = base ? canonicalizeRestrictionValue(base.globalMicBannedUntilIso) : "";
      const localHasActiveMicBan = isTimeRestrictionActive(existing.globalMicBannedUntilIso);

      if (!hasPendingLocalSync) {
        const sheetExplicitlyUnbannedMic =
          Boolean(base && canonBaseMicBan) && canonSheetMicBan === "" && canonLocalMicBan === canonBaseMicBan;
        const sheetAppliedNewMicBan = canonSheetMicBan !== "" && canonSheetMicBan !== canonLocalMicBan && (
          !localHasActiveMicBan || (base && canonSheetMicBan !== canonBaseMicBan) || (sheetIsNewer && !base)
        );
        if (sheetExplicitlyUnbannedMic) {
          existing.globalMicBannedUntilIso = "";
          existing.globalMicBanReason = "";
          userChanged = true;
        } else if (sheetAppliedNewMicBan) {
          existing.globalMicBannedUntilIso = parsedMicBan;
          existing.globalMicBanReason =
            sheetMicBanReasonRaw || existing.globalMicBanReason || "Mic banned via Admin.";
          userChanged = true;
        }

        if (
          existing.globalMicBannedUntilIso &&
          sheetMicBanReasonRaw &&
          base &&
          sheetMicBanReasonRaw !== (base.globalMicBanReason || "") &&
          (existing.globalMicBanReason || "") === (base.globalMicBanReason || "") &&
          sheetMicBanReasonRaw !== (existing.globalMicBanReason || "")
        ) {
          existing.globalMicBanReason = sheetMicBanReasonRaw;
          userChanged = true;
        }
      }

      // Blacklist CSV edits from Sheet
      if (
        (isInitialSheetHydration && !base) ||
        (sheetIsNewer && !hasPendingLocalSync) ||
        (base && sheetBlacklistCsv !== base.blacklistCsv && (!hasPendingLocalSync || localBlacklistCsv === base.blacklistCsv))
      ) {
        if (sheetBlacklistCsv !== localBlacklistCsv) {
          existing.blacklist = sheetBlacklistArr;
          userChanged = true;
        }
      }

      // Followers & Following lists safe union-merge: never let empty/stale Sheet pulls wipe live follow edges
      const baseFollowersCsv = base?.followersCsv ?? "";
      if (sheetFollowersArr.length > 0) {
        if (isInitialSheetHydration && (!existing.followers || existing.followers.length === 0)) {
          existing.followers = sheetFollowersArr;
          userChanged = true;
        } else if (
          !hasPendingLocalSync &&
          base &&
          base.followersCsv !== undefined &&
          sheetFollowersCsv !== baseFollowersCsv &&
          localFollowersCsv === baseFollowersCsv &&
          sheetFollowersCsv !== localFollowersCsv
        ) {
          existing.followers = sheetFollowersArr;
          userChanged = true;
        } else {
          // Union merge missing followers from Sheet without dropping any locally saved ones
          const mergedFollowers = new Set<string>(existing.followers || []);
          let added = false;
          for (const fid of sheetFollowersArr) {
            if (!mergedFollowers.has(fid)) {
              mergedFollowers.add(fid);
              added = true;
            }
          }
          if (added) {
            existing.followers = Array.from(mergedFollowers);
            userChanged = true;
          }
        }
      }

      const baseFollowingCsv = base?.followingCsv ?? "";
      if (sheetFollowingArr.length > 0) {
        if (isInitialSheetHydration && (!existing.following || existing.following.length === 0)) {
          existing.following = sheetFollowingArr;
          userChanged = true;
        } else if (
          !hasPendingLocalSync &&
          base &&
          base.followingCsv !== undefined &&
          sheetFollowingCsv !== baseFollowingCsv &&
          localFollowingCsv === baseFollowingCsv &&
          sheetFollowingCsv !== localFollowingCsv
        ) {
          existing.following = sheetFollowingArr;
          userChanged = true;
        } else {
          const mergedFollowing = new Set<string>(existing.following || []);
          let added = false;
          for (const fid of sheetFollowingArr) {
            if (!mergedFollowing.has(fid)) {
              mergedFollowing.add(fid);
              added = true;
            }
          }
          if (added) {
            existing.following = Array.from(mergedFollowing);
            userChanged = true;
          }
        }
      }

      if (userChanged) {
        existing.level = calculatePartyLevel(existing.xp).level;
        existing.updatedAtIso = nowIso;
        changes++;
        partyChangedFromSheet = true;
      }
    }

    // Always keep follow graph symmetry reconciled across all active users (respecting blacklists & pending unfollows)
    const userByLower = new Map<string, PartyUserProfile>();
    for (const u of partyData.users) {
      userByLower.set(normalizePoppoIdKey(u.partyId), u);
    }
    for (const u of partyData.users) {
      if (u.sheetSynced === false) continue;
      for (const targetId of u.following || []) {
        const target = userByLower.get(normalizePoppoIdKey(targetId));
        if (target && target.sheetSynced !== false && !isTombstoned(snap, "partyUsers", target.partyId)) {
          const uBlockedTarget = (u.blacklist || []).some(
            (bid) => normalizePoppoIdKey(bid) === normalizePoppoIdKey(target.partyId)
          );
          const targetBlockedU = (target.blacklist || []).some(
            (bid) => normalizePoppoIdKey(bid) === normalizePoppoIdKey(u.partyId)
          );
          if (uBlockedTarget || targetBlockedU) continue;
          const followers = Array.isArray(target.followers) ? target.followers : [];
          if (!followers.some((fid) => normalizePoppoIdKey(fid) === normalizePoppoIdKey(u.partyId))) {
            target.followers = [...followers, u.partyId];
            changes++;
            partyChangedFromSheet = true;
          }
        }
      }
    }

    // True 2-Way Sheet Deletion Reconciliation for PartyUsers
    const previouslySyncedPartyKeys = new Set(
      (snap.partyUserIds || []).map((id) => normalizePoppoIdKey(id))
    );
    const deletedPartyKeys = new Set<string>();
    for (const u of partyData.users) {
      if (isOfficialPlatformId(u.partyId)) {
        u.sheetSynced = false;
        continue;
      }
      const k = normalizePoppoIdKey(u.partyId);
      if (!pulledPartyKeys.has(k) && !isTombstoned(snap, "partyUsers", k)) {
        if (
          pulledPartyKeys.size > 0 &&
          snap.initialized &&
          previouslySyncedPartyKeys.has(k) &&
          u.sheetSynced !== false
        ) {
          markAdminDeletionTombstone(db, "partyUsers", u.partyId);
          deletedPartyKeys.add(k);
        } else {
          u.sheetSynced = false;
        }
      }
    }
    if (deletedPartyKeys.size > 0) {
      partyData.users = partyData.users.filter(
        (u) => !deletedPartyKeys.has(normalizePoppoIdKey(u.partyId))
      );
      partyData.rooms = partyData.rooms.filter(
        (rm) => !deletedPartyKeys.has(normalizePoppoIdKey(rm.hostPartyId))
      );
      partyData.platformAdminPartyIds = resolvePlatformAdminIds(
        (partyData.platformAdminPartyIds || []).filter(
          (id) => !deletedPartyKeys.has(normalizePoppoIdKey(id))
        )
      );
      for (const other of partyData.users) {
        if (Array.isArray(other.followers) && other.followers.length > 0) {
          other.followers = other.followers.filter(
            (id) => !deletedPartyKeys.has(normalizePoppoIdKey(id))
          );
        }
        if (Array.isArray(other.following) && other.following.length > 0) {
          other.following = other.following.filter(
            (id) => !deletedPartyKeys.has(normalizePoppoIdKey(id))
          );
        }
        if (Array.isArray(other.blacklist) && other.blacklist.length > 0) {
          other.blacklist = other.blacklist.filter(
            (id) => !deletedPartyKeys.has(normalizePoppoIdKey(id))
          );
        }
      }
      changes += deletedPartyKeys.size;
      partyChangedFromSheet = true;
    }

    if (
      deduplicatePartyUsersByIdentity(db, (removedId) => {
        markAdminDeletionTombstone(db, "partyUsers", removedId);
      })
    ) {
      changes++;
      partyChangedFromSheet = true;
    }
    if (enforceProfessionalLaunchState(db)) {
      changes++;
      partyChangedFromSheet = true;
    }
  }

  // 9. PartyRooms — Two-way Room Title, Notice, Theme, Room Mutes, Remote CLOSED toggle & Sheet deletions
  if (Array.isArray(pulled.partyRooms)) {
    const partyData = getPartySlice(db);
    const roomBaselines = snap.partyRoomBaselines || {};
    const nowIso = new Date().toISOString();
    const pulledRoomIds = new Set<string>();
    const previouslySyncedRoomIds = new Set(snap.partyRoomIds || []);

    for (const rawRoom of pulled.partyRooms as Array<Record<string, unknown>>) {
      const roomId = String(rawRoom.roomId || "").trim().slice(0, 24);
      if (!roomId) continue;
      if (isTombstoned(snap, "partyRooms", roomId)) continue;
      pulledRoomIds.add(roomId);

      const sheetTitle = String(rawRoom.title || "").trim().slice(0, 48);
      const sheetNotice = String(rawRoom.notice || "").trim().slice(0, 140);
      const rawTheme = String(rawRoom.theme || "vanijya-crown").trim();
      const sheetTheme: PartyRoomTheme =
        rawTheme === "imperial-ruby" ||
        rawTheme === "sapphire-darbar" ||
        rawTheme === "emerald-majlis"
          ? rawTheme
          : "vanijya-crown";
      const rawStatusText = String(
        rawRoom.statusText ?? (rawRoom.isActive ? "ACTIVE" : "CLOSED")
      )
        .trim()
        .toUpperCase();
      const isExplicitDeleteCommand =
        rawStatusText === "DELETE_ROOM" || /^DELETE_ROOM$/i.test(sheetTitle);
      const isExplicitForceCloseCommand =
        rawStatusText === "FORCE_CLOSE" ||
        rawStatusText === "FORCE_CLOSED" ||
        rawStatusText === "END_ROOM" ||
        rawStatusText === "CLOSE_NOW";
      const sheetActive =
        !isExplicitDeleteCommand &&
        !isExplicitForceCloseCommand &&
        (Boolean(rawRoom.isActive) ||
          rawStatusText === "ACTIVE" ||
          rawStatusText === "LIVE" ||
          rawStatusText === "OPEN" ||
          rawStatusText === "YES");
      const sheetMutes: Record<string, PartyRoomMuteRecord> =
        rawRoom.mutedUsers && typeof rawRoom.mutedUsers === "object"
          ? (rawRoom.mutedUsers as Record<string, PartyRoomMuteRecord>)
          : {};

      const backedUpAdmins = Array.isArray(rawRoom.roomAdmins)
        ? (rawRoom.roomAdmins as unknown[]).map((x) => String(x || "").trim()).filter(Boolean)
        : roomAdminsBackupMap[roomId] || [];

      const sheetCreatedIso = String(rawRoom.createdAtIso || "").trim();
      const sheetCreatedTs = Date.parse(sheetCreatedIso);
      const existing = partyData.rooms.find((r) => r.roomId === roomId);

      if (isExplicitDeleteCommand) {
        if (existing) {
          markAdminDeletionTombstone(db, "partyRooms", existing.roomId);
          partyData.rooms = partyData.rooms.filter((r) => r.roomId !== roomId);
          changes++;
          partyChangedFromSheet = true;
        }
        continue;
      }

      if (!existing) {
        const hostPartyId = String(rawRoom.hostPartyId || "").trim();
        if (!hostPartyId) continue;
        partyData.rooms.unshift({
          roomId,
          title: sheetTitle || `Party Room ${roomId}`,
          notice: sheetNotice || "Welcome to our Royal Crown Party Room!",
          hostPartyId,
          isLocked: Boolean(rawRoom.isLocked),
          theme: sheetTheme,
          seatLocks: [],
          roomAdmins: backedUpAdmins,
          mutedUsers: sheetMutes,
          createdAtIso: sheetCreatedIso || nowIso,
          isActive: sheetActive,
          sheetSynced: true,
        });
        if (!snap.partyRoomBaselines) snap.partyRoomBaselines = {};
        snap.partyRoomBaselines[roomId] = {
          title: sheetTitle || `Party Room ${roomId}`,
          notice: sheetNotice || "Welcome to our Royal Crown Party Room!",
          theme: sheetTheme,
          isActive: sheetActive,
          seenActiveInSheet: sheetActive,
          createdAtIso: sheetCreatedIso || nowIso,
        };
        changes++;
        partyChangedFromSheet = true;
        continue;
      }

      const base = roomBaselines[roomId];
      let rmChanged = false;
      if (
        existing.sheetSynced !== false &&
        (!Array.isArray(existing.roomAdmins) || existing.roomAdmins.length === 0) &&
        backedUpAdmins.length > 0
      ) {
        existing.roomAdmins = backedUpAdmins;
        rmChanged = true;
      }
      let localCreatedTs = Date.parse(existing.createdAtIso || "");
      const hasPendingLocalRoomPush = existing.sheetSynced === false;
      const sheetCreatedNewerThanLocal =
        Number.isFinite(sheetCreatedTs) &&
        (Number.isNaN(localCreatedTs) || sheetCreatedTs > localCreatedTs + 1000);
      const sheetCreatedOlderThanLocal =
        Boolean(existing.isActive) &&
        Number.isFinite(localCreatedTs) &&
        Number.isFinite(sheetCreatedTs) &&
        sheetCreatedTs < localCreatedTs - 1000;

      if (sheetCreatedNewerThanLocal && !(hasPendingLocalRoomPush && existing.isActive)) {
        existing.createdAtIso = sheetCreatedIso;
        localCreatedTs = sheetCreatedTs;
        if (sheetActive && sheetCreatedTs > (snap.closedRoomTimestamps?.[roomId] || 0)) {
          if (snap.closedRoomTimestamps) delete snap.closedRoomTimestamps[roomId];
          if (!existing.isActive) {
            existing.isActive = true;
          }
          existing.sheetSynced = true;
        }
        rmChanged = true;
      }

      // Confirm whenever Google Sheet itself genuinely returned ACTIVE for this room session
      if (sheetActive && existing.isActive && !sheetCreatedOlderThanLocal) {
        if (!snap.partyRoomBaselines) snap.partyRoomBaselines = {};
        snap.partyRoomBaselines[roomId] = {
          title: base?.title || existing.title,
          notice: base?.notice || existing.notice,
          theme: base?.theme || existing.theme,
          isActive: true,
          seenActiveInSheet: true,
          createdAtIso: existing.createdAtIso || "",
        };
      }

      const closedTs = snap.closedRoomTimestamps?.[roomId] || 0;
      const lastSyncMs = Date.parse(snap.syncedAtIso || "");
      const sheetUpdatedTs = Date.parse(String(rawRoom.updatedAtIso || ""));
      const roomOpenedLocallyAfterSync =
        Boolean(existing.isActive) &&
        (hasPendingLocalRoomPush ||
          (Number.isFinite(localCreatedTs) &&
            (!Number.isFinite(lastSyncMs) || localCreatedTs >= lastSyncMs - 2000)));
      const sheetRowOlderThanLocalRoom =
        sheetCreatedOlderThanLocal ||
        (Boolean(existing.isActive) &&
          Number.isFinite(localCreatedTs) &&
          Number.isFinite(sheetUpdatedTs) &&
          sheetUpdatedTs < localCreatedTs - 1000);
      const closedAfterLocalRoom =
        !hasPendingLocalRoomPush &&
        closedTs > 0 &&
        (Number.isNaN(localCreatedTs) || closedTs > localCreatedTs + 5000);

      if (
        sheetTitle &&
        !roomOpenedLocallyAfterSync &&
        !sheetRowOlderThanLocalRoom &&
        (isInitialSheetHydration || (base && sheetTitle !== base.title)) &&
        sheetTitle !== existing.title
      ) {
        existing.title = sheetTitle;
        rmChanged = true;
      }
      if (
        !roomOpenedLocallyAfterSync &&
        !sheetRowOlderThanLocalRoom &&
        (isInitialSheetHydration || (base && sheetNotice !== base.notice)) &&
        sheetNotice !== existing.notice
      ) {
        existing.notice = sheetNotice;
        rmChanged = true;
      }
      if (
        !roomOpenedLocallyAfterSync &&
        !sheetRowOlderThanLocalRoom &&
        (isInitialSheetHydration || (base && sheetTheme !== base.theme)) &&
        sheetTheme !== existing.theme
      ) {
        existing.theme = sheetTheme;
        rmChanged = true;
      }

      const sameSessionCreated =
        !base?.createdAtIso ||
        !sheetCreatedIso ||
        Math.abs((Date.parse(sheetCreatedIso) || 0) - (Date.parse(base.createdAtIso) || 0)) <= 5000;

      if (isExplicitForceCloseCommand && existing.isActive) {
        existing.isActive = false;
        rmChanged = true;
      } else if (closedAfterLocalRoom && !roomOpenedLocallyAfterSync && !sheetRowOlderThanLocalRoom) {
        if (existing.isActive) {
          existing.isActive = false;
          rmChanged = true;
        }
      } else if (
        !roomOpenedLocallyAfterSync &&
        !sheetRowOlderThanLocalRoom &&
        !sheetCreatedOlderThanLocal &&
        (isInitialSheetHydration || (base && sheetActive !== base.isActive)) &&
        sheetActive !== existing.isActive
      ) {
        const canCloseActiveRoomFromSheet =
          !existing.isActive ||
          (!isInitialSheetHydration &&
            existing.sheetSynced !== false &&
            Boolean(base?.isActive) &&
            Boolean(base?.seenActiveInSheet) &&
            sameSessionCreated &&
            (!Number.isFinite(sheetUpdatedTs) ||
              !Number.isFinite(localCreatedTs) ||
              sheetUpdatedTs >= localCreatedTs + 3000));
        if (canCloseActiveRoomFromSheet) {
          existing.isActive = sheetActive;
          rmChanged = true;
        } else {
          existing.sheetSynced = false;
        }
      } else if (existing.isActive && !sheetActive) {
        existing.sheetSynced = false;
      }
      // Preserve local active/PERMANENT room mutes and merge any Sheet-added active mutes
      for (const [mKey, mRec] of Object.entries(sheetMutes)) {
        if (mRec && isTimeRestrictionActive(mRec.untilIso) && !existing.mutedUsers?.[mKey]) {
          if (!existing.mutedUsers) existing.mutedUsers = {};
          existing.mutedUsers[mKey] = mRec;
          rmChanged = true;
        }
      }
      if (rmChanged) {
        changes++;
        partyChangedFromSheet = true;
      }
    }

    if (snap.initialized) {
      const lastSyncMs = Date.parse(snap.syncedAtIso || "");
      const beforeRoomsLen = partyData.rooms.length;
      partyData.rooms = partyData.rooms.filter((rm) => {
        if (pulledRoomIds.has(rm.roomId)) return true;
        if (rm.sheetSynced === false) return true;
        // NEVER kill or delete an active live room just because a Sheet read omitted it
        // (e.g., empty PartyRooms sheet, older Code.gs script, or concurrent tab reset).
        if (rm.isActive) {
          rm.sheetSynced = false;
          return true;
        }
        const rmCreatedMs = Date.parse(rm.createdAtIso || "");
        if (
          Number.isFinite(rmCreatedMs) &&
          (!Number.isFinite(lastSyncMs) || rmCreatedMs >= lastSyncMs - 2000)
        ) {
          return true;
        }
        if (pulledRoomIds.size > 0 && previouslySyncedRoomIds.has(rm.roomId)) {
          markAdminDeletionTombstone(db, "partyRooms", rm.roomId);
          return false;
        }
        return true;
      });
      if (partyData.rooms.length !== beforeRoomsLen) {
        changes += beforeRoomsLen - partyData.rooms.length;
        partyChangedFromSheet = true;
      }
    }
  }

  // 10. PartyMessages (PM Inbox) — restore & merge from PartyMessages tab or PortalSettings chunk backup
  const hasFullDmTab = Array.isArray(pulled.partyMessages);
  const pulledPmSource: Array<Record<string, unknown>> | null = hasFullDmTab
    ? (pulled.partyMessages as Array<Record<string, unknown>>)
    : dmBackupRecords.length > 0 || readChunkedSetting(pulledSettingsObj, "PARTY_DM_CHUNK") !== null
      ? (dmBackupRecords as unknown as Array<Record<string, unknown>>)
      : null;

  if (pulledPmSource) {
    const partyData = getPartySlice(db);
    if (!Array.isArray(partyData.directMessages)) {
      partyData.directMessages = [];
    }
    const existingById = new Map<string, PartyDirectMessage>();
    for (const m of partyData.directMessages) {
      existingById.set(m.id, m);
    }
    const pulledMsgIds = new Set<string>();
    const previouslySyncedMsgIds = new Set(snap.partyMessageIds || []);

    for (const rawMsg of pulledPmSource) {
      const id = String(rawMsg.id || "").trim();
      const conversationId = String(rawMsg.conversationId || "").trim();
      const fromPartyId = String(rawMsg.fromPartyId || "").trim();
      const toPartyId = String(rawMsg.toPartyId || "").trim();
      const text = String(rawMsg.text || "");
      const createdAtIso = String(rawMsg.createdAtIso || "").trim() || new Date().toISOString();
      const read = Boolean(rawMsg.read);
      if (!id || !conversationId || !fromPartyId || !toPartyId) continue;
      if (isTombstoned(snap, "partyMessages", id)) continue;
      pulledMsgIds.add(id);

      const existing = existingById.get(id);
      if (!existing) {
        const added: PartyDirectMessage = {
          id,
          conversationId,
          fromPartyId,
          toPartyId,
          text,
          createdAtIso,
          read,
        };
        partyData.directMessages.push(added);
        existingById.set(id, added);
        changes++;
      } else if (read && !existing.read) {
        existing.read = true;
        changes++;
      }
    }

    // Never auto-tombstone DMs from the 500-message PARTY_DM_CHUNK backup; only respect explicit tombstones
    // or full Sheet tab row deletions for messages already known prior to the last sync.
    const lastSyncMs = Date.parse(snap.syncedAtIso || "");
    const beforeDmLen = partyData.directMessages.length;
    partyData.directMessages = partyData.directMessages.filter((m) => {
      if (isTombstoned(snap, "partyMessages", m.id)) return false;
      if (!hasFullDmTab || !snap.initialized) return true;
      if (pulledMsgIds.has(m.id)) return true;
      const msgCreatedMs = Date.parse(m.createdAtIso || "");
      if (Number.isFinite(msgCreatedMs) && (!Number.isFinite(lastSyncMs) || msgCreatedMs >= lastSyncMs - 60000)) {
        return true;
      }
      if (pulledMsgIds.size > 0 && previouslySyncedMsgIds.has(m.id)) {
        markAdminDeletionTombstone(db, "partyMessages", m.id);
        return false;
      }
      return true;
    });
    if (partyData.directMessages.length !== beforeDmLen) {
      changes += beforeDmLen - partyData.directMessages.length;
    }

    partyData.directMessages.sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));
    if (partyData.directMessages.length > 2500) {
      partyData.directMessages = partyData.directMessages.slice(-2500);
    }
  }

  // 11. PartySystemMessages — restore & merge platform-wide Admin broadcasts
  const sysChunkRaw = readChunkedSetting(pulledSettingsObj, "PARTY_SYS_MSGS_CHUNK");
  if (sysChunkRaw !== null) {
    try {
      const parsedSys = JSON.parse(sysChunkRaw) as Array<Record<string, unknown>>;
      if (Array.isArray(parsedSys)) {
        const partyData = getPartySlice(db);
        if (!Array.isArray(partyData.systemMessages)) partyData.systemMessages = [];
        const existingSysIds = new Set(partyData.systemMessages.map((s) => s.id));
        const pulledSysIds = new Set<string>();
        const prevSysIds = new Set(snap.partySystemMessageIds || []);

        for (const rawSys of parsedSys) {
          const id = String(rawSys.id || "").trim();
          const message = String(rawSys.message || "").trim();
          if (!id || !message) continue;
          if (isTombstoned(snap, "partySystemMessages", id)) continue;
          pulledSysIds.add(id);
          if (!existingSysIds.has(id)) {
            const prRaw = String(rawSys.priority || "normal");
            const priority: "normal" | "important" | "urgent" =
              prRaw === "urgent" || prRaw === "important" ? prRaw : "normal";
            partyData.systemMessages.push({
              id,
              title: String(rawSys.title || "TEAM PARTY System Notice").trim().slice(0, 80),
              message: message.slice(0, 600),
              priority,
              createdAtIso: String(rawSys.createdAtIso || "").trim() || new Date().toISOString(),
            });
            existingSysIds.add(id);
            changes++;
          }
        }

        if (snap.initialized) {
          const beforeLen = partyData.systemMessages.length;
          partyData.systemMessages = partyData.systemMessages.filter((s) => {
            if (isTombstoned(snap, "partySystemMessages", s.id)) return false;
            if (pulledSysIds.has(s.id)) return true;
            if (prevSysIds.has(s.id)) {
              markAdminDeletionTombstone(db, "partySystemMessages", s.id);
              return false;
            }
            return true;
          });
          if (partyData.systemMessages.length !== beforeLen) {
            changes += beforeLen - partyData.systemMessages.length;
          }
        }

        partyData.systemMessages.sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      }
    } catch {
      // Ignore malformed system messages chunk
    }
  }

  // 12. PartyReports — restore & merge user/comment reports with evidence
  const reportsChunkRaw = readChunkedSetting(pulledSettingsObj, "PARTY_REPORTS_CHUNK");
  if (reportsChunkRaw !== null) {
    try {
      const parsedReports = JSON.parse(reportsChunkRaw) as Array<Record<string, unknown>>;
      if (Array.isArray(parsedReports)) {
        const partyData = getPartySlice(db);
        if (!Array.isArray(partyData.reports)) partyData.reports = [];
        const existingById = new Map<string, PartyReportRecord>();
        for (const r of partyData.reports) existingById.set(r.id, r);
        const pulledReportIds = new Set<string>();
        const prevReportIds = new Set(snap.partyReportIds || []);

        for (const rawR of parsedReports) {
          const id = String(rawR.id || "").trim();
          const reporterPartyId = String(rawR.reporterPartyId || "").trim();
          const targetPartyId = String(rawR.targetPartyId || "").trim();
          const reason = String(rawR.reason || "").trim();
          if (!id || !reporterPartyId || !targetPartyId || !reason) continue;
          if (isTombstoned(snap, "partyReports", id)) continue;
          pulledReportIds.add(id);

          const statusRaw = String(rawR.status || "pending");
          const status: "pending" | "action_taken" | "dismissed" =
            statusRaw === "action_taken" || statusRaw === "dismissed" ? statusRaw : "pending";
          const penRaw = String(rawR.adminPenaltyType || "none");
          const adminPenaltyType: PartyReportPenaltyType =
            penRaw === "mic_ban" || penRaw === "comment_ban" || penRaw === "account_suspend"
              ? penRaw
              : "none";

          const existing = existingById.get(id);
          if (!existing) {
            const added: PartyReportRecord = {
              id,
              reportType: rawR.reportType === "comment" ? "comment" : "account",
              reporterPartyId,
              reporterName: String(rawR.reporterName || reporterPartyId),
              reporterDp: String(rawR.reporterDp || "avatar:champagne-crown"),
              targetPartyId,
              targetName: String(rawR.targetName || targetPartyId),
              targetDp: String(rawR.targetDp || "avatar:champagne-crown"),
              reason,
              details: String(rawR.details || ""),
              ...(rawR.evidenceMessageId ? { evidenceMessageId: String(rawR.evidenceMessageId) } : {}),
              ...(rawR.evidenceCommentText ? { evidenceCommentText: String(rawR.evidenceCommentText) } : {}),
              ...(rawR.evidenceCommentAtIso ? { evidenceCommentAtIso: String(rawR.evidenceCommentAtIso) } : {}),
              ...(rawR.evidenceRoomId ? { evidenceRoomId: String(rawR.evidenceRoomId) } : {}),
              ...(rawR.evidenceRoomTitle ? { evidenceRoomTitle: String(rawR.evidenceRoomTitle) } : {}),
              status,
              ...(adminPenaltyType !== "none" ? { adminPenaltyType } : {}),
              ...(rawR.adminPenaltyDurationLabel ? { adminPenaltyDurationLabel: String(rawR.adminPenaltyDurationLabel) } : {}),
              ...(rawR.adminActionNote ? { adminActionNote: String(rawR.adminActionNote) } : {}),
              ...(rawR.resolvedAtIso ? { resolvedAtIso: String(rawR.resolvedAtIso) } : {}),
              createdAtIso: String(rawR.createdAtIso || "").trim() || new Date().toISOString(),
            };
            partyData.reports.push(added);
            existingById.set(id, added);
            changes++;
          } else if (existing.status === "pending" && status !== "pending") {
            existing.status = status;
            if (adminPenaltyType !== "none") existing.adminPenaltyType = adminPenaltyType;
            if (rawR.adminPenaltyDurationLabel) {
              existing.adminPenaltyDurationLabel = String(rawR.adminPenaltyDurationLabel);
            }
            if (rawR.adminActionNote) existing.adminActionNote = String(rawR.adminActionNote);
            if (rawR.resolvedAtIso) existing.resolvedAtIso = String(rawR.resolvedAtIso);
            changes++;
          }
        }

        if (snap.initialized) {
          const beforeLen = partyData.reports.length;
          partyData.reports = partyData.reports.filter((r) => {
            if (isTombstoned(snap, "partyReports", r.id)) return false;
            if (pulledReportIds.has(r.id)) return true;
            if (prevReportIds.has(r.id)) {
              markAdminDeletionTombstone(db, "partyReports", r.id);
              return false;
            }
            return true;
          });
          if (partyData.reports.length !== beforeLen) {
            changes += beforeLen - partyData.reports.length;
          }
        }

        partyData.reports.sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
        if (partyData.reports.length > 500) {
          partyData.reports = partyData.reports.slice(0, 500);
        }
      }
    } catch {
      // Ignore malformed reports chunk
    }
  }

  // 13. AgencyApplications — Two-way sync from Sheet tab OR AGENCY_APPS_CHUNK backup
  let agencyAppsBackup: Array<Record<string, unknown>> | null = null;
  if (Array.isArray(pulled.agencyApplications)) {
    agencyAppsBackup = pulled.agencyApplications as Array<Record<string, unknown>>;
  } else {
    const agencyChunkRaw = readChunkedSetting(pulledSettingsObj, "AGENCY_APPS_CHUNK");
    if (agencyChunkRaw !== null) {
      try {
        const parsedApps = agencyChunkRaw ? (JSON.parse(agencyChunkRaw) as unknown) : [];
        if (Array.isArray(parsedApps)) {
          agencyAppsBackup = parsedApps as Array<Record<string, unknown>>;
        }
      } catch {
        // Ignore malformed agency apps chunk
      }
    }
  }
  if (agencyAppsBackup) {
    if (!Array.isArray(db.agencyApplications)) db.agencyApplications = [];
    const pulledAppIds = new Set<string>();
    const prevAppIds = new Set(snap.agencyApplicationIds || []);

    for (const rawApp of agencyAppsBackup) {
      const appId = String(rawApp.application_id || "").trim().replace(/^'+/, "");
      if (!appId) continue;
      if (isTombstoned(snap, "agencyApplications", appId)) continue;
      pulledAppIds.add(appId);

      const rawStatus = String(rawApp.status || "NEW").toUpperCase();
      const nextStatus: AgencyApplicationStatus = (
        rawStatus === "CONTACTED" || rawStatus === "APPROVED" ? rawStatus : "NEW"
      ) as AgencyApplicationStatus;
      const existing = db.agencyApplications.find((a) => a.application_id === appId);

      if (!existing) {
        const agencyName = String(rawApp.agency_name || "").trim();
        const whatsapp = String(rawApp.whatsapp_number || "").trim();
        if (!agencyName) continue;
        db.agencyApplications.push({
          application_id: appId,
          submitted_at: String(rawApp.submitted_at || formatDateTime(new Date())).trim(),
          created_at_iso: String(rawApp.created_at_iso || "").trim() || new Date().toISOString(),
          agency_name: agencyName.slice(0, 120),
          whatsapp_number: whatsapp.slice(0, 40),
          host_count: Math.max(1, Math.round(Number(rawApp.host_count || 1) || 1)),
          recipient_email: String(rawApp.recipient_email || "").trim(),
          email_status: (["PORTAL_ONLY", "QUEUED", "SENT", "PENDING_ACTIVATION"].includes(
            String(rawApp.email_status || "").toUpperCase()
          )
            ? String(rawApp.email_status).toUpperCase()
            : "PORTAL_ONLY") as AgencyApplicationRecord["email_status"],
          email_provider: String(rawApp.email_provider || "").trim(),
          email_note: String(rawApp.email_note || "").trim(),
          sheet_synced: true,
          status: nextStatus,
          admin_note: String(rawApp.admin_note || "").trim(),
        });
        changes++;
      } else if (existing.status === "NEW" && nextStatus !== "NEW") {
        existing.status = nextStatus;
        if (rawApp.admin_note) existing.admin_note = String(rawApp.admin_note).trim();
        changes++;
      }
    }

    if (snap.initialized) {
      const beforeAppLen = db.agencyApplications.length;
      db.agencyApplications = db.agencyApplications.filter((a) => {
        if (isTombstoned(snap, "agencyApplications", a.application_id)) return false;
        if (pulledAppIds.has(a.application_id)) return true;
        if (prevAppIds.has(a.application_id)) {
          markAdminDeletionTombstone(db, "agencyApplications", a.application_id);
          return false;
        }
        return true;
      });
      if (db.agencyApplications.length !== beforeAppLen) {
        changes += beforeAppLen - db.agencyApplications.length;
      }
    }

    db.agencyApplications.sort((a, b) =>
      String(b.created_at_iso || "").localeCompare(String(a.created_at_iso || ""))
    );
  }

  if (partyChangedFromSheet && reconcilePartyAfterSheetPullRef) {
    reconcilePartyAfterSheetPullRef(db);
  }

  // Roll over completed past IST days cleanly (only players who actually spun today stay on Today's leaderboard)
  changes += pruneSlotRankingHistoryInPlace(slotData);

  return changes;
}

let activeSheetSyncPromise: Promise<{
  ok: boolean;
  pulledChanges: number;
  error?: string;
}> | null = null;

let activeForcedSheetPullPromise: Promise<{
  ok: boolean;
  pulledChanges: number;
  cached?: boolean;
  error?: string;
}> | null = null;
let lastForcedSheetPullAtMs = 0;

// Single serialized mutex queue so push, pull, and single-profile upserts NEVER overlap
let sheetSyncQueue: Promise<unknown> = Promise.resolve();

function enqueueSheetSync<T>(task: () => Promise<T>): Promise<T> {
  const run = sheetSyncQueue.then(task, task);
  sheetSyncQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function pushFullStateToSheetNow(db: StoredPortalDatabase): Promise<{
  ok: boolean;
  error?: string;
}> {
  return enqueueSheetSync(async () => {
    const webhookUrl = getEffectiveSheetWebhookUrl(db);
    if (!webhookUrl) {
      return { ok: false, error: "Apps Script Web App URL not configured yet." };
    }

    const slotData = getSlotSlice(db);
    pruneSlotRankingHistoryInPlace(slotData);

    sheetSyncState.inFlight = true;
    try {
      // Pull & 3-way merge latest manual Google Sheet edits BEFORE pushing so background Party/Admin pushes NEVER revert Sheet edits!
      let pulledChanges = 0;
      const prePullRes = await pullFromGoogleSheetWebhook(webhookUrl);
      if (prePullRes.ok && prePullRes.data) {
        pulledChanges = applyPulledSheetState(db, prePullRes.data);
      }

      const snapForPush = ensureSheetSyncSnapshot(db);
      const partyDataForPush = getPartySlice(db);
      const pushedUserSnapshot = new Map<
        string,
        {
          updatedAtIso: string;
          dp: string;
          name: string;
          bio: string;
          lastOnlineAtIso: string;
          lastOfflineAtIso: string;
        }
      >(
        partyDataForPush.users.map((u) => [
          u.partyId,
          {
            updatedAtIso: u.updatedAtIso || "",
            dp: u.dp || "",
            name: u.name || "",
            bio: u.bio || "",
            lastOnlineAtIso: u.lastOnlineAtIso || "",
            lastOfflineAtIso: u.lastOfflineAtIso || "",
          },
        ])
      );
      const pushedRoomSnapshot = new Map<string, { isActive: boolean; createdAtIso: string }>(
        partyDataForPush.rooms.map((rm) => [
          rm.roomId,
          { isActive: Boolean(rm.isActive), createdAtIso: rm.createdAtIso || "" },
        ])
      );
      const pushRes = await forwardToGoogleSheetWebhook(webhookUrl, {
        action: "syncFullState",
        istDayKey: getIstDateKey(),
        settings: buildExportablePortalSettings(db),
        nocPolicy: db.nocPolicy,
        nocRequests: db.nocRequests,
        deletedNocIds: Object.keys(snapForPush.deletedTombstones.nocRequests || {}),
        profiles: slotData.profiles.map(serializeSlotProfileForSheet),
        deletedProfileIds: Object.keys(snapForPush.deletedTombstones.profiles || {}),
        rankingHistory: slotData.rankingHistory,
        dailyTop3Archive: slotData.dailyTop3Archive || [],
        deletedArchiveIds: Object.keys(snapForPush.deletedTombstones.archive || {}),
        redemptions: slotData.redemptions,
        deletedRedemptionIds: Object.keys(snapForPush.deletedTombstones.redemptions || {}),
        feedback: db.feedback,
        deletedFeedbackIds: Object.keys(snapForPush.deletedTombstones.feedback || {}),
        agencyApplications: Array.isArray(db.agencyApplications) ? db.agencyApplications : [],
        deletedAgencyAppIds: Object.keys(snapForPush.deletedTombstones.agencyApplications || {}),
        partyUsers: partyDataForPush.users.map(serializePartyUserForSheet),
        deletedPartyUserIds: Object.keys(snapForPush.deletedTombstones.partyUsers || {}),
        partyRooms: partyDataForPush.rooms.map((rm) =>
          serializePartyRoomForSheet(rm, partyDataForPush.users)
        ),
        partyMessages: partyDataForPush.directMessages || [],
        deletedPartyMessageIds: Object.keys(snapForPush.deletedTombstones.partyMessages || {}),
      });

      if (!pushRes.ok) {
        sheetSyncState.lastError = pushRes.error || "Push sync failed";
        return { ok: false, error: sheetSyncState.lastError };
      }

      pendingLocalSettingsKeys.clear();
      pendingLocalNocPolicyDirty = false;
      for (const p of slotData.profiles) p.sheetSynced = true;
      for (const r of slotData.redemptions) r.sheetSynced = true;
      for (const u of partyDataForPush.users) {
        const sent = pushedUserSnapshot.get(u.partyId);
        if (
          sent &&
          (u.updatedAtIso || "") === sent.updatedAtIso &&
          (u.dp || "") === sent.dp &&
          (u.name || "") === sent.name &&
          (u.bio || "") === sent.bio &&
          (u.lastOnlineAtIso || "") === sent.lastOnlineAtIso &&
          (u.lastOfflineAtIso || "") === sent.lastOfflineAtIso
        ) {
          u.sheetSynced = true;
        }
      }
      for (const rm of partyDataForPush.rooms) {
        const sent = pushedRoomSnapshot.get(rm.roomId);
        if (
          sent &&
          Boolean(rm.isActive) === sent.isActive &&
          (rm.createdAtIso || "") === sent.createdAtIso
        ) {
          rm.sheetSynced = true;
        }
      }
      for (const f of db.feedback) {
        f.sheet_synced = true;
        f.sheet_sync_error = undefined;
      }
      // Keep active deletion tombstones until TTL expires so delayed Sheet reads never resurrect deleted rows
      recordSheetSyncSnapshot(db, false);
      saveDatabase(db);
      lastForcedSheetPullAtMs = 0;
      broadcastPortalUpdate(db);

      const nowMs = Date.now();
      sheetSyncState.lastSyncAtIso = new Date(nowMs).toISOString();
      sheetSyncState.nextSyncAtIso = new Date(nowMs + SHEET_SYNC_INTERVAL_MS).toISOString();
      sheetSyncState.lastError = "";
      sheetSyncState.syncCount += 1;
      sheetSyncState.lastPulledChanges = pulledChanges;
      return { ok: true };
    } catch (err) {
      sheetSyncState.lastError = err instanceof Error ? err.message : "Sheet push failed";
      return { ok: false, error: sheetSyncState.lastError };
    } finally {
      sheetSyncState.inFlight = false;
      sheetSyncState.nextSyncAtIso = new Date(Date.now() + SHEET_SYNC_INTERVAL_MS).toISOString();
    }
  });
}

async function runBidirectionalSheetSync(): Promise<{
  ok: boolean;
  pulledChanges: number;
  error?: string;
}> {
  if (activeSheetSyncPromise) {
    return activeSheetSyncPromise;
  }

  const runPromise = enqueueSheetSync(async () => {
    const db = ensureDatabase();
    const webhookUrl = getEffectiveSheetWebhookUrl(db);
    if (!webhookUrl) {
      sheetSyncState.nextSyncAtIso = new Date(Date.now() + SHEET_SYNC_INTERVAL_MS).toISOString();
      return { ok: false, pulledChanges: 0, error: "Apps Script Web App URL not configured yet." };
    }

    sheetSyncState.inFlight = true;
    try {
      const slotData = getSlotSlice(db);
      pruneSlotRankingHistoryInPlace(slotData);

      // Step 1: Pull latest authoritative edits & deletions from Google Sheet
      let pulledChanges = 0;
      const pullRes = await pullFromGoogleSheetWebhook(webhookUrl);
      if (pullRes.ok && pullRes.data) {
        pulledChanges = applyPulledSheetState(db, pullRes.data);
      } else if (!ensureSheetSyncSnapshot(db).initialized) {
        sheetSyncState.lastError = pullRes.error || "Initial Sheet read failed";
        return { ok: false, pulledChanges: 0, error: sheetSyncState.lastError };
      }

      // Step 2: Push reconciled 10-tab state back to Google Sheet
      const snapForSyncPush = ensureSheetSyncSnapshot(db);
      const partyDataForSync = getPartySlice(db);
      const syncPushedUsers = new Map<
        string,
        {
          updatedAtIso: string;
          dp: string;
          name: string;
          bio: string;
          lastOnlineAtIso: string;
          lastOfflineAtIso: string;
        }
      >(
        partyDataForSync.users.map((u) => [
          u.partyId,
          {
            updatedAtIso: u.updatedAtIso || "",
            dp: u.dp || "",
            name: u.name || "",
            bio: u.bio || "",
            lastOnlineAtIso: u.lastOnlineAtIso || "",
            lastOfflineAtIso: u.lastOfflineAtIso || "",
          },
        ])
      );
      const syncPushedRooms = new Map<string, { isActive: boolean; createdAtIso: string }>(
        partyDataForSync.rooms.map((rm) => [
          rm.roomId,
          { isActive: Boolean(rm.isActive), createdAtIso: rm.createdAtIso || "" },
        ])
      );
      const pushRes = await forwardToGoogleSheetWebhook(webhookUrl, {
        action: "syncFullState",
        istDayKey: getIstDateKey(),
        settings: buildExportablePortalSettings(db),
        nocPolicy: db.nocPolicy,
        nocRequests: db.nocRequests,
        deletedNocIds: Object.keys(snapForSyncPush.deletedTombstones.nocRequests || {}),
        profiles: slotData.profiles.map(serializeSlotProfileForSheet),
        deletedProfileIds: Object.keys(snapForSyncPush.deletedTombstones.profiles || {}),
        rankingHistory: slotData.rankingHistory,
        dailyTop3Archive: slotData.dailyTop3Archive || [],
        deletedArchiveIds: Object.keys(snapForSyncPush.deletedTombstones.archive || {}),
        redemptions: slotData.redemptions,
        deletedRedemptionIds: Object.keys(snapForSyncPush.deletedTombstones.redemptions || {}),
        feedback: db.feedback,
        deletedFeedbackIds: Object.keys(snapForSyncPush.deletedTombstones.feedback || {}),
        agencyApplications: Array.isArray(db.agencyApplications) ? db.agencyApplications : [],
        deletedAgencyAppIds: Object.keys(snapForSyncPush.deletedTombstones.agencyApplications || {}),
        partyUsers: partyDataForSync.users.map(serializePartyUserForSheet),
        deletedPartyUserIds: Object.keys(snapForSyncPush.deletedTombstones.partyUsers || {}),
        partyRooms: partyDataForSync.rooms.map((rm) =>
          serializePartyRoomForSheet(rm, partyDataForSync.users)
        ),
        partyMessages: partyDataForSync.directMessages || [],
        deletedPartyMessageIds: Object.keys(snapForSyncPush.deletedTombstones.partyMessages || {}),
      });

      if (!pushRes.ok) {
        sheetSyncState.lastError = pushRes.error || "Push sync failed";
        return { ok: false, pulledChanges, error: sheetSyncState.lastError };
      }

      pendingLocalSettingsKeys.clear();
      pendingLocalNocPolicyDirty = false;
      for (const p of slotData.profiles) p.sheetSynced = true;
      for (const r of slotData.redemptions) r.sheetSynced = true;
      for (const u of partyDataForSync.users) {
        const sent = syncPushedUsers.get(u.partyId);
        if (
          sent &&
          (u.updatedAtIso || "") === sent.updatedAtIso &&
          (u.dp || "") === sent.dp &&
          (u.name || "") === sent.name &&
          (u.bio || "") === sent.bio &&
          (u.lastOnlineAtIso || "") === sent.lastOnlineAtIso &&
          (u.lastOfflineAtIso || "") === sent.lastOfflineAtIso
        ) {
          u.sheetSynced = true;
        }
      }
      for (const rm of partyDataForSync.rooms) {
        const sent = syncPushedRooms.get(rm.roomId);
        if (
          sent &&
          Boolean(rm.isActive) === sent.isActive &&
          (rm.createdAtIso || "") === sent.createdAtIso
        ) {
          rm.sheetSynced = true;
        }
      }
      for (const f of db.feedback) {
        f.sheet_synced = true;
        f.sheet_sync_error = undefined;
      }
      recordSheetSyncSnapshot(db, false);

      saveDatabase(db);
      if (pulledChanges > 0) {
        broadcastPortalUpdate(db);
      }

      const nowMs = Date.now();
      sheetSyncState.lastSyncAtIso = new Date(nowMs).toISOString();
      sheetSyncState.nextSyncAtIso = new Date(nowMs + SHEET_SYNC_INTERVAL_MS).toISOString();
      sheetSyncState.lastError = "";
      sheetSyncState.syncCount += 1;
      sheetSyncState.lastPulledChanges = pulledChanges;
      return { ok: true, pulledChanges };
    } catch (err) {
      sheetSyncState.lastError = err instanceof Error ? err.message : "Sheet sync failed";
      return { ok: false, pulledChanges: 0, error: sheetSyncState.lastError };
    } finally {
      sheetSyncState.inFlight = false;
      sheetSyncState.nextSyncAtIso = new Date(Date.now() + SHEET_SYNC_INTERVAL_MS).toISOString();
      activeSheetSyncPromise = null;
    }
  });

  activeSheetSyncPromise = runPromise;
  return runPromise;
}

async function refreshStateFromGoogleSheetNow(minCooldownMs = 2500): Promise<{
  ok: boolean;
  pulledChanges: number;
  cached?: boolean;
  error?: string;
}> {
  if (activeForcedSheetPullPromise) {
    return activeForcedSheetPullPromise;
  }

  const dbCheck = ensureDatabase();
  if (!getEffectiveSheetWebhookUrl(dbCheck)) {
    return { ok: false, pulledChanges: 0, error: "Apps Script Web App URL not configured yet." };
  }

  if (minCooldownMs > 0 && Date.now() - lastForcedSheetPullAtMs < minCooldownMs) {
    return { ok: true, pulledChanges: 0, cached: true };
  }

  const pullPromise = enqueueSheetSync(async () => {
    const db = ensureDatabase();
    const webhookUrl = getEffectiveSheetWebhookUrl(db);
    if (!webhookUrl) {
      return { ok: false, pulledChanges: 0, error: "Apps Script Web App URL not configured yet." };
    }

    sheetSyncState.inFlight = true;
    try {
      const slotData = getSlotSlice(db);
      pruneSlotRankingHistoryInPlace(slotData);

      const pullRes = await pullFromGoogleSheetWebhook(webhookUrl);
      if (!pullRes.ok || !pullRes.data) {
        return { ok: false, pulledChanges: 0, error: pullRes.error || "Sheet pull failed" };
      }

      const pulledChanges = applyPulledSheetState(db, pullRes.data);
      const nowMs = Date.now();
      lastForcedSheetPullAtMs = nowMs;
      sheetSyncState.lastSyncAtIso = new Date(nowMs).toISOString();
      sheetSyncState.lastPulledChanges = pulledChanges;
      sheetSyncState.lastError = "";

      if (pulledChanges > 0) {
        saveDatabase(db);
        broadcastPortalUpdate(db);
      }

      return { ok: true, pulledChanges };
    } catch (err) {
      return {
        ok: false,
        pulledChanges: 0,
        error: err instanceof Error ? err.message : "Sheet pull failed",
      };
    } finally {
      sheetSyncState.inFlight = false;
      activeForcedSheetPullPromise = null;
    }
  });

  activeForcedSheetPullPromise = pullPromise;
  return pullPromise;
}

const DB_FLUSH_DEBOUNCE_MS = 250;
let pendingDbFlushTimer: NodeJS.Timeout | null = null;
let dbFlushInFlight = false;
let dbFlushPendingAgain = false;
let dbShutdownHooksInstalled = false;

function buildCleanDbSnapshot(db: StoredPortalDatabase): string {
  delete db.config.ADMIN_PASS;
  const cleanDb: StoredPortalDatabase = {
    ...db,
    config: { ...db.config },
  };
  delete cleanDb.config.ADMIN_PASS;
  return JSON.stringify(cleanDb);
}

function flushDatabaseSync(dbOverride?: StoredPortalDatabase): void {
  if (pendingDbFlushTimer) {
    clearTimeout(pendingDbFlushTimer);
    pendingDbFlushTimer = null;
  }
  const target = dbOverride || cachedDb;
  if (!target) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const serialized = buildCleanDbSnapshot(target);
    const tempFile = `${DB_FILE}.${process.pid}.${Date.now()}.${crypto.randomBytes(3).toString("hex")}.tmp`;
    fs.writeFileSync(tempFile, serialized, "utf8");
    fs.renameSync(tempFile, DB_FILE);
  } catch (err) {
    console.error("[DB] Synchronous flush failed:", err);
  }
}

async function flushDatabaseAsync(): Promise<void> {
  if (dbFlushInFlight) {
    dbFlushPendingAgain = true;
    return;
  }
  const target = cachedDb;
  if (!target) return;
  dbFlushInFlight = true;
  dbFlushPendingAgain = false;
  const tempFile = `${DB_FILE}.${process.pid}.${Date.now()}.${crypto.randomBytes(3).toString("hex")}.tmp`;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      await fs.promises.mkdir(DATA_DIR, { recursive: true });
    }
    const serialized = buildCleanDbSnapshot(target);
    await fs.promises.writeFile(tempFile, serialized, "utf8");
    await fs.promises.rename(tempFile, DB_FILE);
  } catch (err) {
    console.error("[DB] Async flush failed:", err);
    try {
      await fs.promises.unlink(tempFile);
    } catch {
      // Ignore missing temp file
    }
  } finally {
    dbFlushInFlight = false;
    if (dbFlushPendingAgain) {
      dbFlushPendingAgain = false;
      void flushDatabaseAsync();
    }
  }
}

function installDbShutdownHooks(): void {
  if (dbShutdownHooksInstalled) return;
  dbShutdownHooksInstalled = true;
  const onExit = () => flushDatabaseSync();
  process.on("beforeExit", onExit);
  process.on("exit", onExit);
  process.on("SIGINT", () => {
    flushDatabaseSync();
    process.exit(0);
  });
  process.on("SIGTERM", () => {
    flushDatabaseSync();
    process.exit(0);
  });
}

function saveDatabase(db: StoredPortalDatabase, sync = false): void {
  installDbShutdownHooks();
  delete db.config.ADMIN_PASS;
  cachedDb = db;

  if (sync) {
    flushDatabaseSync(db);
    return;
  }

  if (pendingDbFlushTimer) {
    return;
  }
  pendingDbFlushTimer = setTimeout(() => {
    pendingDbFlushTimer = null;
    void flushDatabaseAsync();
  }, DB_FLUSH_DEBOUNCE_MS);
  if (typeof pendingDbFlushTimer.unref === "function") {
    pendingDbFlushTimer.unref();
  }
}

function ensureDatabase(): StoredPortalDatabase {
  if (cachedDb) {
    return cachedDb;
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial = createDefaultPortalDatabase();
    saveDatabase(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<StoredPortalDatabase>;
    const defaults = createDefaultPortalDatabase();
    const mergedConfig: PortalConfig = { ...defaults.config, ...(parsed.config || {}) };
    let migrated = false;

    // Migrate any legacy plaintext ADMIN_PASS seamlessly into salted scrypt hash
    const legacyPass = String(mergedConfig.ADMIN_PASS || "").trim();
    if (legacyPass && !String(mergedConfig.ADMIN_PASS_HASH || "").trim()) {
      mergedConfig.ADMIN_PASS_HASH = hashPassword(legacyPass);
      mergedConfig.ADMIN_PASS_UPDATED_AT =
        mergedConfig.ADMIN_PASS_UPDATED_AT || formatDateTime(new Date());
      migrated = true;
    }
    if ("ADMIN_PASS" in mergedConfig) {
      delete mergedConfig.ADMIN_PASS;
      migrated = true;
    }

    const defaultSlot = createDefaultSlotData();
    const rawSlot = parsed.slotData;
    const mergedSlotConfig = { ...defaultSlot.config, ...(rawSlot?.config || {}) };
    // Smoothly migrate legacy 7-day defaults to the new Daily IST (10k/8k/6k) & 5000->100000 defaults
    if (
      mergedSlotConfig.top1Coins === 5000 &&
      mergedSlotConfig.top2Coins === 3000 &&
      mergedSlotConfig.top3Coins === 1500
    ) {
      mergedSlotConfig.top1Coins = 10000;
      mergedSlotConfig.top2Coins = 8000;
      mergedSlotConfig.top3Coins = 6000;
      mergedSlotConfig.top4To10Coins = 1000;
      migrated = true;
    }
    if (
      mergedSlotConfig.coinsPerConversionUnit === 100 &&
      mergedSlotConfig.creditsPerConversionUnit === 10000
    ) {
      mergedSlotConfig.coinsPerConversionUnit = 5000;
      mergedSlotConfig.creditsPerConversionUnit = 100000;
      migrated = true;
    }
    if (mergedSlotConfig.rankingRetentionDays === 7) {
      mergedSlotConfig.rankingRetentionDays = 1;
      migrated = true;
    }

    if (!mergedConfig.GOOGLE_SHEET_ID) {
      mergedConfig.GOOGLE_SHEET_ID = DEFAULT_LINKED_SHEET_ID;
      migrated = true;
    }
    if (!mergedConfig.GOOGLE_SHEET_WEBHOOK_URL && isValidAppsScriptWebhookUrl(DEFAULT_SHEET_WEBHOOK_URL)) {
      mergedConfig.GOOGLE_SHEET_WEBHOOK_URL = DEFAULT_SHEET_WEBHOOK_URL;
      migrated = true;
    }
    // Auto-migrate legacy /src/assets/images/... logo URL (broken in production builds & 472KB) to fast 6KB /images/udan_brand_emblem.webp
    if (
      !mergedConfig.LOGO_URL ||
      mergedConfig.LOGO_URL.startsWith("/src/assets/images/udan_brand_emblem")
    ) {
      mergedConfig.LOGO_URL = "/images/udan_brand_emblem.webp";
      migrated = true;
    }

    const defaultPhoneMap = new Map(
      defaultSlot.profiles.map((p) => [p.poppoId, p.phone || ""])
    );
    const normalizedProfiles = (
      Array.isArray(rawSlot?.profiles) ? rawSlot.profiles : defaultSlot.profiles
    ).map((p) => {
      if (typeof p.phone === "string") return p;
      migrated = true;
      return {
        ...p,
        phone: defaultPhoneMap.get(p.poppoId) || "",
      };
    });

    const mergedSlot: SlotDatabaseSlice = {
      config: mergedSlotConfig,
      profiles: normalizedProfiles,
      rankingHistory: Array.isArray(rawSlot?.rankingHistory)
        ? rawSlot.rankingHistory
        : defaultSlot.rankingHistory,
      redemptions: Array.isArray(rawSlot?.redemptions)
        ? rawSlot.redemptions
        : defaultSlot.redemptions,
      dailyTop3Archive: Array.isArray(rawSlot?.dailyTop3Archive)
        ? rawSlot.dailyTop3Archive
        : [],
      sheetProfileBaselines:
        rawSlot?.sheetProfileBaselines && typeof rawSlot.sheetProfileBaselines === "object"
          ? rawSlot.sheetProfileBaselines
          : {},
      progressiveJackpotCredits:
        typeof rawSlot?.progressiveJackpotCredits === "number" &&
        Number.isFinite(rawSlot.progressiveJackpotCredits) &&
        rawSlot.progressiveJackpotCredits >= PROGRESSIVE_JACKPOT_SEED
          ? rawSlot.progressiveJackpotCredits
          : PROGRESSIVE_JACKPOT_SEED,
    };

    // Compact daily per-player entries and roll over any completed past IST days (no inactive-player backfill, no auto coin payout)
    const compactedCount = compactRankingHistoryInPlace(mergedSlot);
    const rolledOverCount = pruneSlotRankingHistoryInPlace(mergedSlot);
    if (compactedCount > 0 || rolledOverCount > 0) {
      migrated = true;
    }

    const db: StoredPortalDatabase = {
      config: mergedConfig,
      nocPolicy:
        Array.isArray(parsed.nocPolicy) && parsed.nocPolicy.length > 0
          ? parsed.nocPolicy
          : defaults.nocPolicy,
      nocRequests: Array.isArray(parsed.nocRequests) ? parsed.nocRequests : defaults.nocRequests,
      feedback: Array.isArray(parsed.feedback) ? parsed.feedback : defaults.feedback,
      agencyApplications: Array.isArray(parsed.agencyApplications)
        ? parsed.agencyApplications
        : [],
      news: Array.isArray(parsed.news) ? parsed.news : defaults.news,
      buttons: Array.isArray(parsed.buttons) ? parsed.buttons : defaults.buttons,
      faqs: Array.isArray(parsed.faqs) ? parsed.faqs : defaults.faqs,
      translations: { ...defaults.translations, ...(parsed.translations || {}) },
      slotData: mergedSlot,
      partyData: parsed.partyData ? parsed.partyData : createDefaultPartyData(),
      ...(parsed.sheetSyncSnapshot ? { sheetSyncSnapshot: parsed.sheetSyncSnapshot } : {}),
    };

    if (!Array.isArray(parsed.feedback) || !rawSlot) {
      migrated = true;
    }

    if (migrated) {
      saveDatabase(db);
    } else {
      cachedDb = db;
    }
    return db;
  } catch {
    const fallback = createDefaultPortalDatabase();
    saveDatabase(fallback);
    return fallback;
  }
}

function formatDateTime(date: Date): string {
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function generateCertificateNo(): string {
  const year = new Date().getFullYear();
  const rnd = Math.floor(10000 + Math.random() * 90000);
  return `UDAN-NOC-${year}-${rnd}`;
}

function sanitizeConfigForClient(config: PortalConfig, includeAdminWebhook = false): PortalConfig {
  const safeConfig: PortalConfig = { ...config };
  delete safeConfig.ADMIN_USER;
  delete safeConfig.ADMIN_PASS;
  delete safeConfig.ADMIN_PASS_HASH;
  delete safeConfig.ADMIN_PASS_UPDATED_AT;
  if (!includeAdminWebhook) {
    delete safeConfig.GOOGLE_SHEET_WEBHOOK_URL;
    delete safeConfig.GOOGLE_SHEET_ID;
  }
  return safeConfig;
}

function buildPublicPortalData(db: StoredPortalDatabase): PublicPortalData {
  return {
    config: sanitizeConfigForClient(db.config, false),
    nocPolicy: db.nocPolicy.filter((tier) => tier.active !== "NO"),
    news: db.news,
    buttons: db.buttons.filter((btn) => btn.active !== "NO"),
    faqs: db.faqs.filter((faq) => faq.active !== "NO"),
    translations: db.translations,
    generatedAt: Date.now(),
  };
}

function getProfileDpSheetLabel(dp: string): string {
  return encodeDpForSheet(dp);
}

function recordSheetProfileBaselines(slotData: SlotDatabaseSlice): void {
  const nowIso = new Date().toISOString();
  const nextBaselines: Record<string, SheetProfileSyncBaseline> = {};
  for (const p of slotData.profiles) {
    nextBaselines[p.poppoId] = {
      name: p.name,
      phone: p.phone || "",
      credits: Math.max(0, Math.round(Number(p.credits || 0))),
      poppoCoins: Math.max(0, Math.round(Number(p.poppoCoins || 0))),
      dpLabel: getProfileDpSheetLabel(p.dp),
      syncedAtIso: nowIso,
    };
  }
  slotData.sheetProfileBaselines = nextBaselines;
}

function syncPlayerIdentityAcrossRecords(
  slotData: SlotDatabaseSlice,
  profile: SlotPlayerProfile
): void {
  for (const entry of slotData.rankingHistory) {
    if (entry.poppoId === profile.poppoId) {
      entry.name = profile.name;
      entry.dp = profile.dp;
    }
  }
  for (const rec of slotData.dailyTop3Archive || []) {
    if (rec.poppoId === profile.poppoId && rec.payoutStatus === "PENDING") {
      rec.name = profile.name;
      rec.dp = profile.dp;
    }
  }
}

const WIN_TIER_PRIORITY: Record<SlotWinTier, number> = {
  NONE: 0,
  NORMAL: 1,
  BIG: 2,
  MEGA: 3,
  JACKPOT: 4,
};

function pickHigherWinTier(a: SlotWinTier | undefined, b: SlotWinTier | undefined): SlotWinTier {
  const safeA: SlotWinTier = a && a in WIN_TIER_PRIORITY ? a : "NONE";
  const safeB: SlotWinTier = b && b in WIN_TIER_PRIORITY ? b : "NONE";
  return WIN_TIER_PRIORITY[safeB] > WIN_TIER_PRIORITY[safeA] ? safeB : safeA;
}

/**
 * Maintains 1 compact summary row per active player per IST day in SlotRankingHistory
 * so heavy spinning never overflows the sheet or drops players who played earlier today.
 */
function upsertDailyRankingEntry(
  slotData: SlotDatabaseSlice,
  profile: SlotPlayerProfile,
  opts: {
    betCredits: number;
    winCredits: number;
    winTier: SlotWinTier;
    istDayKey: string;
    nowIso: string;
  }
): SlotRankingEntry {
  const targetKey = normalizePoppoIdKey(profile.poppoId);
  const existing = slotData.rankingHistory.find((entry) => {
    const entryDay =
      entry.istDayKey ||
      (!Number.isNaN(Date.parse(entry.createdAtIso))
        ? getIstDateKey(Date.parse(entry.createdAtIso))
        : "");
    return entryDay === opts.istDayKey && normalizePoppoIdKey(entry.poppoId) === targetKey;
  });

  if (existing) {
    existing.entryId = `DAY-${opts.istDayKey}-${profile.poppoId}`;
    existing.poppoId = profile.poppoId;
    existing.name = profile.name;
    existing.dp = profile.dp;
    existing.scoreDelta = Math.max(0, Math.round(profile.credits));
    existing.winCredits = Math.max(existing.winCredits || 0, Math.max(0, Math.round(opts.winCredits)));
    existing.betCredits = Math.max(0, Math.round(existing.betCredits || 0)) + Math.max(0, Math.round(opts.betCredits));
    existing.spinsCount = Math.max(1, Math.round(existing.spinsCount || 1)) + 1;
    existing.winTier = pickHigherWinTier(existing.winTier, opts.winTier);
    existing.istDayKey = opts.istDayKey;
    existing.createdAtIso = opts.nowIso;
    return existing;
  }

  const created: SlotRankingEntry = {
    entryId: `DAY-${opts.istDayKey}-${profile.poppoId}`,
    poppoId: profile.poppoId,
    name: profile.name,
    dp: profile.dp,
    scoreDelta: Math.max(0, Math.round(profile.credits)),
    winCredits: Math.max(0, Math.round(opts.winCredits)),
    betCredits: Math.max(0, Math.round(opts.betCredits)),
    spinsCount: 1,
    winTier: opts.winTier,
    istDayKey: opts.istDayKey,
    createdAtIso: opts.nowIso,
  };
  slotData.rankingHistory.unshift(created);
  return created;
}

/**
 * Merges any legacy per-spin duplicate rows for the same (istDayKey, poppoId) into 1 compact daily row.
 */
function compactRankingHistoryInPlace(slotData: SlotDatabaseSlice): number {
  const before = slotData.rankingHistory.length;
  if (before <= 1) return 0;

  const profileByKey = new Map<string, SlotPlayerProfile>();
  for (const p of slotData.profiles) {
    profileByKey.set(normalizePoppoIdKey(p.poppoId), p);
  }

  const map = new Map<string, SlotRankingEntry>();
  for (const entry of slotData.rankingHistory) {
    const poppoKey = normalizePoppoIdKey(entry.poppoId);
    if (!poppoKey) continue;
    const istDayKey =
      entry.istDayKey ||
      (!Number.isNaN(Date.parse(entry.createdAtIso))
        ? getIstDateKey(Date.parse(entry.createdAtIso))
        : getIstDateKey());
    const prof = profileByKey.get(poppoKey);
    const key = `${istDayKey}::${poppoKey}`;
    const existing = map.get(key);

    if (!existing) {
      map.set(key, {
        ...entry,
        entryId: `DAY-${istDayKey}-${prof?.poppoId || entry.poppoId}`,
        poppoId: prof?.poppoId || entry.poppoId,
        name: prof?.name || entry.name,
        dp: prof?.dp || entry.dp || "avatar:champagne-crown",
        scoreDelta: prof ? prof.credits : Math.max(0, Math.round(entry.scoreDelta || 0)),
        winCredits: Math.max(0, Math.round(entry.winCredits || 0)),
        betCredits: Math.max(0, Math.round(entry.betCredits || 0)),
        spinsCount:
          typeof entry.spinsCount === "number" && entry.spinsCount > 0
            ? Math.round(entry.spinsCount)
            : 1,
        winTier: entry.winTier || "NORMAL",
        istDayKey,
      });
    } else {
      existing.winCredits = Math.max(existing.winCredits, Math.max(0, Math.round(entry.winCredits || 0)));
      existing.betCredits += Math.max(0, Math.round(entry.betCredits || 0));
      existing.spinsCount =
        (existing.spinsCount || 1) +
        (typeof entry.spinsCount === "number" && entry.spinsCount > 0 ? Math.round(entry.spinsCount) : 1);
      existing.winTier = pickHigherWinTier(existing.winTier, entry.winTier);
      if (Date.parse(entry.createdAtIso) > Date.parse(existing.createdAtIso)) {
        existing.createdAtIso = entry.createdAtIso;
      }
      if (prof) {
        existing.name = prof.name;
        existing.dp = prof.dp;
        existing.scoreDelta = prof.credits;
      }
    }
  }

  slotData.rankingHistory = Array.from(map.values());
  return Math.max(0, before - slotData.rankingHistory.length);
}

// Inactive players are NEVER auto-backfilled into Today's leaderboard — a player ranks ONLY on days they actually spin.

function snapshotTop3ArchiveForDay(
  slotData: SlotDatabaseSlice,
  targetIstDayKey: string,
  allowOverwritePending = false
): number {
  if (!slotData.dailyTop3Archive) {
    slotData.dailyTop3Archive = [];
  }
  const existingForDay = slotData.dailyTop3Archive.filter(
    (rec) => rec.istDayKey === targetIstDayKey
  );
  if (existingForDay.length > 0 && !allowOverwritePending) {
    return 0;
  }

  const top3 = buildIstLeaderboardForDay(
    slotData.profiles,
    slotData.rankingHistory,
    slotData.config,
    targetIstDayKey
  ).slice(0, 3);

  if (top3.length === 0) return 0;

  const nowIso = new Date().toISOString();
  let written = 0;

  for (const row of top3) {
    const rankNum = row.rank as 1 | 2 | 3;
    const archiveId = `TOP3-${targetIstDayKey}-R${rankNum}`;
    const existing = slotData.dailyTop3Archive.find((a) => a.archiveId === archiveId);
    if (existing && existing.payoutStatus === "PAID") {
      continue; // Strictly idempotent: never overwrite already-paid winner records
    }
    const prof = slotData.profiles.find((p) => p.poppoId === row.poppoId);
    const reward = Math.max(0, Math.round(row.rewardCoins || 0));

    // Strictly PENDING: NEVER auto-credit Poppo Coins without explicit manual Admin payout
    const payoutStatus: "PENDING" | "PAID" = "PENDING";
    const paidAtIso = "";
    const adminNote = existing?.adminNote || "";

    const nextRec: SlotDailyTop3ArchiveRecord = {
      archiveId,
      istDayKey: targetIstDayKey,
      rank: rankNum,
      poppoId: row.poppoId,
      name: prof?.name || row.name,
      phone: prof?.phone || "",
      dp: prof?.dp || row.dp,
      walletCredits: row.currentCredits,
      bestWinToday: row.bestWinToday,
      rewardCoins: reward,
      payoutStatus,
      archivedAtIso: nowIso,
      paidAtIso,
      adminNote,
    };

    if (existing) {
      Object.assign(existing, nextRec);
    } else {
      slotData.dailyTop3Archive.unshift(nextRec);
    }
    written++;
  }

  // Sort archive newest IST day first, then Rank 1 -> 2 -> 3
  slotData.dailyTop3Archive.sort((a, b) => {
    if (a.istDayKey !== b.istDayKey) return b.istDayKey.localeCompare(a.istDayKey);
    return a.rank - b.rank;
  });
  return written;
}

function getSlotSlice(db: StoredPortalDatabase): SlotDatabaseSlice {
  if (!db.slotData) {
    db.slotData = createDefaultSlotData();
  }
  if (!Array.isArray(db.slotData.dailyTop3Archive)) {
    db.slotData.dailyTop3Archive = [];
  }
  if (!db.slotData.sheetProfileBaselines || typeof db.slotData.sheetProfileBaselines !== "object") {
    db.slotData.sheetProfileBaselines = {};
  }
  if (
    typeof db.slotData.progressiveJackpotCredits !== "number" ||
    !Number.isFinite(db.slotData.progressiveJackpotCredits) ||
    db.slotData.progressiveJackpotCredits < PROGRESSIVE_JACKPOT_SEED
  ) {
    db.slotData.progressiveJackpotCredits = PROGRESSIVE_JACKPOT_SEED;
  }
  return db.slotData;
}

/**
 * 12:00 AM IST Midnight Rollover Engine:
 * 1. Detects completed past IST day(s) that actually have real spin entries in rankingHistory.
 * 2. Archives the Top 3 real players as PENDING (NEVER auto-credits Poppo Coins without Admin approval).
 * 3. Clears previous-day rows from rankingHistory so Today's 24h leaderboard starts completely empty at 12:00 AM IST
 *    until a player actually comes and spins today.
 */
function pruneSlotRankingHistoryInPlace(slotData: SlotDatabaseSlice): number {
  const nowMs = Date.now();
  const todayIstKey = getIstDateKey(nowMs);

  // Detect any previous IST day(s) with real spin entries in rankingHistory & archive Top 3 as PENDING (no auto coin payout)
  const pastDayKeys = new Set<string>();
  for (const entry of slotData.rankingHistory) {
    const entryKey =
      entry.istDayKey ||
      (!Number.isNaN(Date.parse(entry.createdAtIso))
        ? getIstDateKey(Date.parse(entry.createdAtIso))
        : "");
    const hasRealSpin =
      (typeof entry.spinsCount === "number" && entry.spinsCount > 0) ||
      Number(entry.betCredits || 0) > 0;
    if (entryKey && entryKey !== todayIstKey && hasRealSpin) {
      pastDayKeys.add(entryKey);
    }
  }

  const sortedPastDays = Array.from(pastDayKeys).sort();
  let archivedCount = 0;
  for (const pastDay of sortedPastDays) {
    // Strictly PENDING archive: Admin reviews and credits Poppo Coins manually
    archivedCount += snapshotTop3ArchiveForDay(slotData, pastDay, false);
  }

  const before = slotData.rankingHistory.length;
  slotData.rankingHistory = slotData.rankingHistory.filter((entry) => {
    const entryKey =
      entry.istDayKey ||
      (!Number.isNaN(Date.parse(entry.createdAtIso))
        ? getIstDateKey(Date.parse(entry.createdAtIso))
        : "");
    const hasRealSpin =
      (typeof entry.spinsCount === "number" && entry.spinsCount > 0) ||
      Number(entry.betCredits || 0) > 0;
    return entryKey === todayIstKey && hasRealSpin;
  });
  const pruned = before - slotData.rankingHistory.length;
  return pruned + archivedCount;
}

function sanitizeSlotDp(rawDp: unknown): string {
  const dp = String(rawDp || "").trim();
  if (!dp) return "avatar:champagne-crown";
  if (dp.startsWith("avatar:") && /^avatar:[a-z0-9-]+$/i.test(dp)) {
    return dp;
  }
  if (dp.startsWith("data:image/")) {
    const compact = dp.replace(/\s+/g, "");
    if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(compact) && compact.length <= 220000) {
      return compact;
    }
  }
  return "avatar:champagne-crown";
}

function getPendingCoinsForPlayer(slotData: SlotDatabaseSlice, poppoId: string): number {
  return slotData.redemptions
    .filter((r) => r.poppoId === poppoId && r.status === "PENDING")
    .reduce((sum, r) => sum + Math.max(0, Number(r.coins || 0)), 0);
}

function buildAdminDashboardData(db: StoredPortalDatabase): AdminDashboardData {
  const enrichedRequests = db.nocRequests.map((req) => ({
    ...req,
    agency_name: db.config.AGENCY_NAME || "TEAM UDAN",
    agency_id: db.config.AGENCY_ID || "2931185",
    approved_by: req.approved_by || db.config.CERT_SIGNATORY || "Authorized Director • Team Udan",
  }));

  return {
    config: sanitizeConfigForClient(db.config, true),
    security: {
      username: getEffectiveAdminUser(db),
      envManaged: Boolean(getEnvAdminPass()),
      passwordUpdatedAt: db.config.ADMIN_PASS_UPDATED_AT || "",
    },
    nocPolicy: db.nocPolicy,
    nocRequests: enrichedRequests,
    feedback: db.feedback,
    agencyApplications: Array.isArray(db.agencyApplications) ? db.agencyApplications : [],
    news: db.news,
    buttons: db.buttons,
    faqs: db.faqs,
    slotData: {
      ...getSlotSlice(db),
      profiles: getSlotSlice(db).profiles.map(sanitizeSlotProfileForClient),
    },
    partyData: getPartySlice(db),
    activePartyRooms: getActivePartyRoomsSummaryRef ? getActivePartyRoomsSummaryRef(db) : [],
    sheetSyncStatus: {
      active: Boolean(getEffectiveSheetWebhookUrl(db)),
      intervalSeconds: Math.round(SHEET_SYNC_INTERVAL_MS / 1000),
      spreadsheetId: db.config.GOOGLE_SHEET_ID || DEFAULT_LINKED_SHEET_ID,
      webhookConfigured: Boolean(getEffectiveSheetWebhookUrl(db)),
      inFlight: sheetSyncState.inFlight,
      lastSyncAtIso: sheetSyncState.lastSyncAtIso,
      nextSyncAtIso: sheetSyncState.nextSyncAtIso,
      lastError: sheetSyncState.lastError,
      syncCount: sheetSyncState.syncCount,
      lastPulledChanges: sheetSyncState.lastPulledChanges,
    },
    publicData: buildPublicPortalData(db),
  };
}

let lastLeaderboardBroadcastAtMs = 0;

function broadcastLeaderboardRefresh(): void {
  if (liveClients.size === 0) return;
  const now = Date.now();
  if (now - lastLeaderboardBroadcastAtMs < 2000) return;
  lastLeaderboardBroadcastAtMs = now;
  const leaderboardPayload = JSON.stringify({ updatedAt: now, source: "slot-activity" });
  for (const client of liveClients) {
    try {
      client.write(`event: leaderboard-refresh\ndata: ${leaderboardPayload}\n\n`);
    } catch {
      liveClients.delete(client);
    }
  }
}

function broadcastPortalUpdate(db: StoredPortalDatabase): void {
  if (liveClients.size === 0) return;
  const payload = JSON.stringify(buildPublicPortalData(db));
  const balancePayload = JSON.stringify({ updatedAt: Date.now() });
  for (const client of liveClients) {
    try {
      client.write(`event: portal-update\ndata: ${payload}\n\n`);
      client.write(`event: balance-refresh\ndata: ${balancePayload}\n\n`);
      client.write(`event: admin-refresh\ndata: ${balancePayload}\n\n`);
    } catch {
      liveClients.delete(client);
    }
  }
}

function issueSessionToken(username: string): string {
  const token = `${crypto.randomBytes(24).toString("hex")}-${Date.now()}`;
  adminSessions.set(token, {
    username,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

function extractBearerToken(req: Request): string {
  const authHeader = req.headers.authorization || "";
  return authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ success: false, message: "Unauthorized: Please sign in again." });
    return;
  }
  const session = adminSessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    adminSessions.delete(token);
    res.status(401).json({ success: false, message: "Admin session expired. Please sign in again." });
    return;
  }
  next();
}

const URL_CONFIG_KEYS = new Set(["DOWNLOAD_URL", "SUPPORT_URL", "GALLERY_URL", "LOGO_URL"]);
const PROTECTED_CONFIG_KEYS = new Set([
  "ADMIN_USER",
  "ADMIN_PASS",
  "ADMIN_PASS_HASH",
  "ADMIN_PASS_UPDATED_AT",
]);
const ALLOWED_FEEDBACK_CATEGORIES = new Set<CreatorFeedbackCategory>([
  "SUGGESTION",
  "COMPLAINT",
  "SUPPORT",
  "APPRECIATION",
]);
const ALLOWED_FEEDBACK_STATUSES = new Set<CreatorFeedbackStatus>(["NEW", "REVIEWED", "RESOLVED"]);
let getActivePartyRoomsSummaryRef:
  | ((db: StoredPortalDatabase) => import("./src/types/party.ts").PartyRoomSummary[])
  | null = null;

let reconcilePartyAfterSheetPullRef: ((db: StoredPortalDatabase) => void) | null = null;

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = http.createServer(app);
  app.use((_req, res, next) => {
    res.setHeader("Permissions-Policy", "microphone=*");
    next();
  });
  app.use(express.json({ limit: "2mb" }));

  // Ensure initial DB exists on startup
  ensureDatabase();

  let initialSheetHydrationPromise: Promise<void> | null = null;
  async function ensureInitialSheetHydrated(): Promise<void> {
    const db = ensureDatabase();
    if (ensureSheetSyncSnapshot(db).initialized) return;
    if (!getEffectiveSheetWebhookUrl(db)) return;
    if (!initialSheetHydrationPromise) {
      initialSheetHydrationPromise = runBidirectionalSheetSync()
        .then(() => undefined)
        .catch(() => undefined)
        .finally(() => {
          initialSheetHydrationPromise = null;
        });
    }
    await initialSheetHydrationPromise;
  }

  function markPartyMessageDeletedTombstone(db: StoredPortalDatabase, messageId: string): void {
    markAdminDeletionTombstone(db, "partyMessages", messageId);
  }

  function markSystemMessageDeletedTombstone(db: StoredPortalDatabase, sysId: string): void {
    markAdminDeletionTombstone(db, "partySystemMessages", sysId);
  }

  function markReportDeletedTombstone(db: StoredPortalDatabase, reportId: string): void {
    markAdminDeletionTombstone(db, "partyReports", reportId);
  }

  function markPartyRoomClosedState(
    db: StoredPortalDatabase,
    roomId: string,
    meta?: { title: string; notice: string; theme: string; closedAtMs?: number }
  ): void {
    const snap = ensureSheetSyncSnapshot(db);
    if (!snap.closedRoomTimestamps) snap.closedRoomTimestamps = {};
    snap.closedRoomTimestamps[roomId] = Math.max(
      snap.closedRoomTimestamps[roomId] || 0,
      meta?.closedAtMs || Date.now()
    );
    if (!snap.partyRoomBaselines) snap.partyRoomBaselines = {};
    const prev = snap.partyRoomBaselines[roomId];
    snap.partyRoomBaselines[roomId] = {
      title: meta?.title || prev?.title || "",
      notice: meta?.notice || prev?.notice || "",
      theme: meta?.theme || prev?.theme || "vanijya-crown",
      isActive: false,
      seenActiveInSheet: false,
      createdAtIso: prev?.createdAtIso || "",
    };
  }

  function isPartyMessageTombstoned(db: StoredPortalDatabase, messageId: string): boolean {
    const snap = ensureSheetSyncSnapshot(db);
    return isTombstoned(snap, "partyMessages", messageId);
  }

  function markPartyUserDeletedTombstone(db: StoredPortalDatabase, partyId: string): void {
    markAdminDeletionTombstone(db, "partyUsers", partyId);
  }

  function isPartyUserTombstoned(db: StoredPortalDatabase, partyId: string): boolean {
    const snap = ensureSheetSyncSnapshot(db);
    return isTombstoned(snap, "partyUsers", partyId);
  }

  function clearPartyRoomClosedState(db: StoredPortalDatabase, roomId: string): void {
    const snap = ensureSheetSyncSnapshot(db);
    if (snap.closedRoomTimestamps) {
      delete snap.closedRoomTimestamps[roomId];
    }
    if (snap.partyRoomBaselines?.[roomId]) {
      snap.partyRoomBaselines[roomId].isActive = false;
      snap.partyRoomBaselines[roomId].seenActiveInSheet = false;
    }
  }

  // Register Live Party Room REST API + Real-Time WebSockets & Free WebRTC Signaling
  const partyRuntime = registerPartyRoomServer({
    app,
    httpServer,
    sessionSecret: PLAYER_SESSION_SECRET,
    legacySessionSecret: LEGACY_PLAYER_SESSION_SECRET,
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
    getPartySlotCredits: (db, user) => {
      const current =
        typeof user.walletCoins === "number" && Number.isFinite(user.walletCoins)
          ? Math.max(0, Math.round(user.walletCoins))
          : isOfficialPlatformId(user.partyId)
            ? PARTY_WALLET_CONFIG.trialSeedCoinsForAdmin
            : 0;
      user.walletCoins = current;
      return current;
    },
    adjustPartySlotCredits: (db, user, delta) => {
      const current =
        typeof user.walletCoins === "number" && Number.isFinite(user.walletCoins)
          ? Math.max(0, Math.round(user.walletCoins))
          : isOfficialPlatformId(user.partyId)
            ? PARTY_WALLET_CONFIG.trialSeedCoinsForAdmin
            : 0;
      const cleanDelta = Math.round(delta);
      if (current + cleanDelta < 0) {
        return {
          ok: false,
          credits: current,
          message: `Insufficient ${PARTY_WALLET_CONFIG.coinName}! Need ${Math.abs(cleanDelta).toLocaleString("en-IN")}, Wallet has ${current.toLocaleString("en-IN")}.`,
        };
      }
      const nextCoins = current + cleanDelta;
      user.walletCoins = nextCoins;
      user.updatedAtIso = new Date().toISOString();
      user.sheetSynced = false;

      const prof = ensureSlotProfileForPartyUser(db, user);
      prof.credits = nextCoins;
      if (cleanDelta > 0) {
        prof.totalWonCredits += cleanDelta;
        if (cleanDelta > prof.biggestWin) prof.biggestWin = cleanDelta;
      }
      prof.updatedAtIso = user.updatedAtIso;
      prof.sheetSynced = false;
      saveDatabase(db);
      broadcastPortalUpdate(db);
      const balancePayload = JSON.stringify({ updatedAt: Date.now() });
      for (const client of liveClients) {
        try {
          client.write(`event: balance-refresh\ndata: ${balancePayload}\n\n`);
        } catch {
          liveClients.delete(client);
        }
      }
      return { ok: true, credits: nextCoins };
    },
  });
  getActivePartyRoomsSummaryRef = partyRuntime.getActivePartyRoomSummaries;
  reconcilePartyAfterSheetPullRef = partyRuntime.reconcileLiveStateAfterSheetPull;

  const SERVER_BOOT_VERSION = `BOOT-${crypto.randomBytes(5).toString("hex")}`;
  function getServerAppVersionInfo(): { version: string; entryScript: string } {
    const distHtmlPath = path.resolve(process.cwd(), "dist", "index.html");
    try {
      if (process.env.NODE_ENV === "production" && fs.existsSync(distHtmlPath)) {
        const html = fs.readFileSync(distHtmlPath, "utf8");
        const version = crypto.createHash("sha256").update(html).digest("hex").slice(0, 16);
        const scriptMatch = /<script[^>]+type=["']module["'][^>]+src=["']([^"']+)["']/i.exec(html);
        return {
          version,
          entryScript: scriptMatch ? scriptMatch[1] : "",
        };
      }
    } catch {
      // Fallback to boot version
    }
    return {
      version: SERVER_BOOT_VERSION,
      entryScript: "",
    };
  }

  // Disable caching on all API routes so admin changes always reflect immediately
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    next();
  });

  app.get("/api/version", (_req, res) => {
    const info = getServerAppVersionInfo();
    res.json({
      success: true,
      version: info.version,
      entryScript: info.entryScript,
      serverTime: Date.now(),
    });
  });

  // PUBLIC ROUTES
  app.get("/api/portal", async (req, res) => {
    const forceRefresh = String(req.query.refresh || "") === "1";
    if (forceRefresh) {
      await refreshStateFromGoogleSheetNow(2500);
    }
    const db = ensureDatabase();
    res.json({ success: true, data: buildPublicPortalData(db) });
  });

  // Real-time Server-Sent Events stream for instant live portal updates
  app.get("/api/portal/stream", (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const db = ensureDatabase();
    res.write(`event: app-version\ndata: ${JSON.stringify(getServerAppVersionInfo())}\n\n`);
    res.write(`event: portal-update\ndata: ${JSON.stringify(buildPublicPortalData(db))}\n\n`);
    liveClients.add(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(": keep-alive\n\n");
      } catch {
        clearInterval(keepAlive);
        liveClients.delete(res);
      }
    }, 25000);

    req.on("close", () => {
      clearInterval(keepAlive);
      liveClients.delete(res);
    });
  });

  // CREATOR FEEDBACK SUBMISSION (+ DIRECT GOOGLE SHEET CODE.GS WEBHOOK FORWARDING)
  app.post("/api/feedback/submit", async (req, res) => {
    const db = ensureDatabase();
    const body = (req.body || {}) as Record<string, unknown>;

    const rawCategory = String(body.category || "SUGGESTION").toUpperCase() as CreatorFeedbackCategory;
    const category: CreatorFeedbackCategory = ALLOWED_FEEDBACK_CATEGORIES.has(rawCategory)
      ? rawCategory
      : "SUGGESTION";
    const ratingNum = Math.round(Number(body.rating || 5));
    const rating = Math.max(1, Math.min(5, Number.isFinite(ratingNum) ? ratingNum : 5));
    const anonymous = Boolean(body.anonymous);
    const hostId = anonymous ? "" : String(body.hostId || "").trim().slice(0, 64);
    const hostName = anonymous
      ? "Anonymous Creator"
      : String(body.hostName || "").trim().slice(0, 100);
    const message = String(body.message || "").trim().slice(0, 2000);

    if (message.length < 4) {
      res.status(400).json({
        success: false,
        message: "Please write a short feedback message (at least 4 characters).",
      });
      return;
    }

    if (!anonymous && !hostName && !hostId) {
      res.status(400).json({
        success: false,
        message: "Please enter your Name or Poppo Host ID, or enable Anonymous mode.",
      });
      return;
    }

    const now = new Date();
    const record: CreatorFeedbackRecord = {
      feedback_id: `FB-${Math.floor(100000 + Math.random() * 900000)}`,
      submitted_at: formatDateTime(now),
      created_at_iso: now.toISOString(),
      category,
      rating,
      host_id: hostId,
      host_name: hostName || `Host ${hostId}`,
      anonymous,
      message,
      status: "NEW",
      admin_note: "",
      sheet_synced: false,
    };

    db.feedback.unshift(record);
    saveDatabase(db);

    // Forward immediately to configured Google Sheet Code.gs endpoint inside sync queue
    const webhookUrl = getEffectiveSheetWebhookUrl(db);
    if (webhookUrl && isValidAppsScriptWebhookUrl(webhookUrl)) {
      const result = await enqueueSheetSync(() =>
        forwardToGoogleSheetWebhook(webhookUrl, {
          action: "submitFeedback",
          record,
        })
      );
      if (!isTombstoned(ensureSheetSyncSnapshot(db), "feedback", record.feedback_id)) {
        record.sheet_synced = result.ok;
        record.sheet_sync_error = result.ok ? "" : result.error || "Sync pending";
        saveDatabase(db);
      }
    }

    res.json({
      success: true,
      record,
      message: record.sheet_synced
        ? "Feedback saved & synced directly to Google Sheet!"
        : "Feedback received by Team Udan Admin Dashboard!",
    });
  });

  // ADVANCE AGENCY PARTNER APPLICATION (Portal Admin Inbox & Google Sheet sync, no email)
  const ALLOWED_AGENCY_APP_STATUSES = new Set<AgencyApplicationStatus>([
    "NEW",
    "CONTACTED",
    "APPROVED",
  ]);

  app.post("/api/agency-apply", async (req, res) => {
    const db = ensureDatabase();
    const body = (req.body || {}) as Record<string, unknown>;

    const agencyName = String(body.agencyName || "").trim().slice(0, 120);
    const whatsappNumber = String(body.whatsappNumber || "").trim().slice(0, 40);
    const hostCountRaw = Math.round(Number(body.hostCount || 0));
    const hostCount = Number.isFinite(hostCountRaw) ? hostCountRaw : 0;

    if (agencyName.length < 2) {
      res.status(400).json({
        success: false,
        message: "Please enter a valid Agency Name (at least 2 characters).",
      });
      return;
    }

    const phoneDigits = whatsappNumber.replace(/\D/g, "");
    if (phoneDigits.length < 7) {
      res.status(400).json({
        success: false,
        message: "Please enter a valid WhatsApp Number (at least 7 digits).",
      });
      return;
    }

    if (hostCount < 1 || hostCount > 100000) {
      res.status(400).json({
        success: false,
        message: "Please enter the Number Of Host (at least 1).",
      });
      return;
    }

    const now = new Date();
    const record: AgencyApplicationRecord = {
      application_id: `APP-${Math.floor(100000 + Math.random() * 900000)}`,
      submitted_at: formatDateTime(now),
      created_at_iso: now.toISOString(),
      agency_name: agencyName,
      whatsapp_number: whatsappNumber,
      host_count: hostCount,
      recipient_email: "",
      email_status: "PORTAL_ONLY",
      email_provider: "portal",
      email_note: "Direct Admin Inbox & Sheet",
      sheet_synced: false,
      status: "NEW",
      admin_note: "",
    };

    if (!Array.isArray(db.agencyApplications)) {
      db.agencyApplications = [];
    }
    db.agencyApplications.unshift(record);
    saveDatabase(db);

    const webhookUrl = getEffectiveSheetWebhookUrl(db);
    if (webhookUrl && isValidAppsScriptWebhookUrl(webhookUrl)) {
      const sheetRes = await enqueueSheetSync(() =>
        forwardToGoogleSheetWebhook(webhookUrl, {
          action: "submitAgencyApplication",
          skipEmail: true,
          record,
        })
      );
      if (sheetRes.ok) {
        record.sheet_synced = true;
      }
    }

    saveDatabase(db);
    void pushFullStateToSheetNow(db);
    broadcastPortalUpdate(db);

    res.json({
      success: true,
      record,
      message: `Application ${record.application_id} submitted successfully! Saved in Admin Portal.`,
    });
  });

  app.post("/api/admin/agency-apply/update", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const body = (req.body || {}) as {
      application_id?: string;
      status?: AgencyApplicationStatus;
      admin_note?: string;
    };
    const appId = String(body.application_id || "").trim();
    const rawStatus = String(body.status || "CONTACTED").toUpperCase() as AgencyApplicationStatus;
    const status: AgencyApplicationStatus = ALLOWED_AGENCY_APP_STATUSES.has(rawStatus)
      ? rawStatus
      : "CONTACTED";
    const adminNote = String(body.admin_note || "").trim().slice(0, 1000);

    const list = Array.isArray(db.agencyApplications) ? db.agencyApplications : [];
    const target = list.find((item) => item.application_id === appId);
    if (!target) {
      res.status(404).json({ success: false, message: "Agency application not found." });
      return;
    }

    target.status = status;
    target.admin_note = adminNote;
    saveDatabase(db);
    await pushFullStateToSheetNow(db);
    broadcastPortalUpdate(db);

    res.json({
      success: true,
      message: `Application ${target.application_id} marked as ${status}.`,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.delete("/api/admin/agency-apply/:applicationId", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const appId = String(req.params.applicationId || "").trim();
    const list = Array.isArray(db.agencyApplications) ? db.agencyApplications : [];
    const nextList = list.filter((item) => item.application_id !== appId);
    if (nextList.length === list.length) {
      res.status(404).json({ success: false, message: "Agency application not found." });
      return;
    }
    db.agencyApplications = nextList;
    markAdminDeletionTombstone(db, "agencyApplications", appId);
    saveDatabase(db);
    await pushFullStateToSheetNow(db);
    broadcastPortalUpdate(db);

    res.json({
      success: true,
      message: `Application ${appId} removed permanently from Admin & Google Sheet.`,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/noc/submit", (req, res) => {
    const db = ensureDatabase();
    const body = req.body as Record<string, unknown>;
    const hostId = String(body.hostId || "").trim();
    const hostName = String(body.hostName || "").trim();
    const levelRange = String(body.levelRange || "").trim();
    const contact = String(body.contact || "").trim();
    const reason = String(body.reason || "").trim();
    const paymentRef = String(body.paymentRef || "").trim();

    if (!hostId || !hostName || !levelRange) {
      res.status(400).json({
        success: false,
        message: "Host ID, Host Name, and Live Level Tier are required.",
      });
      return;
    }

    const matchedTier = db.nocPolicy.find((t) => t.level_range === levelRange);
    const feeUsd = matchedTier?.fee_usd || String(body.feeUsd || "As per Policy").trim();
    const requestId = `REQ-${Math.floor(100000 + Math.random() * 900000)}`;
    const submittedAt = formatDateTime(new Date());

    const record: NocRequestRecord = {
      request_id: requestId,
      submitted_at: submittedAt,
      host_id: hostId,
      host_name: hostName,
      level_range: levelRange,
      fee_usd: feeUsd,
      contact,
      reason,
      payment_ref: paymentRef,
      status: "PENDING",
      certificate_no: "",
      approved_at: "",
      approved_by: "",
      admin_note: "Submitted online. Awaiting Admin verification.",
    };

    db.nocRequests.unshift(record);
    saveDatabase(db);

    const webhookUrl = getEffectiveSheetWebhookUrl(db);
    if (webhookUrl) {
      void enqueueSheetSync(() =>
        forwardToGoogleSheetWebhook(webhookUrl, {
          action: "upsertNocRequest",
          request: record,
        })
      );
    }

    res.json({
      success: true,
      request: {
        ...record,
        agency_name: db.config.AGENCY_NAME,
        agency_id: db.config.AGENCY_ID,
      },
    });
  });

  app.get("/api/noc/lookup", (req, res) => {
    const q = String(req.query.q || "").trim().toLowerCase();
    if (!q) {
      res.status(400).json({ success: false, message: "Please enter a Host ID or Request ID." });
      return;
    }

    const db = ensureDatabase();
    let mutated = false;
    const matches: NocRequestRecord[] = [];

    for (const item of db.nocRequests) {
      if (item.request_id.toLowerCase() === q || item.host_id.toLowerCase() === q) {
        if (item.status === "APPROVED") {
          if (!item.certificate_no) {
            item.certificate_no = generateCertificateNo();
            mutated = true;
          }
          if (!item.approved_at) {
            item.approved_at = formatShortDate(new Date());
            mutated = true;
          }
          if (!item.approved_by) {
            item.approved_by = db.config.CERT_SIGNATORY || "Authorized Director • Team Udan";
            mutated = true;
          }
        }
        matches.push({
          ...item,
          approved_by: item.approved_by || db.config.CERT_SIGNATORY || "Authorized Director • Team Udan",
          agency_name: db.config.AGENCY_NAME || "TEAM UDAN",
          agency_id: db.config.AGENCY_ID || "2931185",
        });
      }
    }

    if (mutated) {
      saveDatabase(db);
    }

    res.json({ success: true, records: matches });
  });

  // ADMIN AUTH & FIRST-RUN SETUP ROUTES
  app.get("/api/admin/status", (_req, res) => {
    const db = ensureDatabase();
    res.json({
      success: true,
      setupRequired: isFirstRunSetupRequired(db),
      envManaged: Boolean(getEnvAdminPass()),
      usernameHint: getEffectiveAdminUser(db),
    });
  });

  app.post("/api/admin/setup", (req, res) => {
    const db = ensureDatabase();
    if (!isFirstRunSetupRequired(db)) {
      res.status(403).json({
        success: false,
        message: "Admin account is already configured. Please sign in with your password.",
      });
      return;
    }

    const { username, password } = req.body as { username?: string; password?: string };
    const cleanUser = String(username || "admin").trim();
    const cleanPass = String(password || "").trim();

    if (cleanUser.length < 3) {
      res.status(400).json({ success: false, message: "Username must be at least 3 characters." });
      return;
    }
    if (cleanPass.length < 6) {
      res.status(400).json({ success: false, message: "Password must be at least 6 characters." });
      return;
    }

    db.config.ADMIN_USER = cleanUser;
    db.config.ADMIN_PASS_HASH = hashPassword(cleanPass);
    db.config.ADMIN_PASS_UPDATED_AT = formatDateTime(new Date());
    delete db.config.ADMIN_PASS;
    saveDatabase(db);

    const token = issueSessionToken(cleanUser);
    res.json({
      success: true,
      token,
      message: "Admin account created and secured.",
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/login", (req, res) => {
    const db = ensureDatabase();
    if (isFirstRunSetupRequired(db)) {
      res.status(409).json({
        success: false,
        setupRequired: true,
        message: "First-time setup required. Please set your Admin password.",
      });
      return;
    }

    const { username, password } = req.body as { username?: string; password?: string };
    const expectedUser = getEffectiveAdminUser(db);
    const inputUser = String(username || expectedUser).trim() || expectedUser;
    const inputPass = String(password || "").trim();

    if (
      timingSafeStringEqual(inputUser.toLowerCase(), expectedUser.toLowerCase()) &&
      verifyAdminPassword(db, inputPass)
    ) {
      const token = issueSessionToken(expectedUser);
      res.json({
        success: true,
        token,
        adminData: buildAdminDashboardData(db),
      });
      return;
    }

    res.status(401).json({ success: false, message: "Invalid Admin Password." });
  });

  app.post("/api/admin/logout", (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      adminSessions.delete(token);
    }
    res.json({ success: true, message: "Signed out of Admin Control Center." });
  });

  app.post("/api/admin/credentials", requireAdminAuth, (req, res) => {
    const db = ensureDatabase();
    if (getEnvAdminPass()) {
      res.status(400).json({
        success: false,
        message:
          "Admin password is managed by server environment secret (ADMIN_PASS). Update it in project Secrets.",
      });
      return;
    }

    const body = req.body as {
      currentPassword?: string;
      newUsername?: string;
      newPassword?: string;
    };

    const currentPassword = String(body.currentPassword || "").trim();
    const newUsername = String(body.newUsername || "").trim();
    const newPassword = String(body.newPassword || "").trim();

    if (!currentPassword) {
      res.status(400).json({ success: false, message: "Please enter your current password." });
      return;
    }
    if (!verifyAdminPassword(db, currentPassword)) {
      res.status(401).json({ success: false, message: "Current password is incorrect." });
      return;
    }

    const targetUser = newUsername || getEffectiveAdminUser(db);
    if (targetUser.length < 3) {
      res.status(400).json({ success: false, message: "Admin username must be at least 3 characters." });
      return;
    }
    if (newPassword && newPassword.length < 6) {
      res.status(400).json({ success: false, message: "New password must be at least 6 characters." });
      return;
    }

    db.config.ADMIN_USER = targetUser;
    if (newPassword) {
      db.config.ADMIN_PASS_HASH = hashPassword(newPassword);
      db.config.ADMIN_PASS_UPDATED_AT = formatDateTime(new Date());
    }
    delete db.config.ADMIN_PASS;
    saveDatabase(db);

    adminSessions.clear();
    const freshToken = issueSessionToken(targetUser);

    res.json({
      success: true,
      token: freshToken,
      message: newPassword
        ? "Admin username & password updated permanently."
        : "Admin username updated permanently.",
      adminData: buildAdminDashboardData(db),
    });
  });

  app.get("/api/admin/dashboard", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const skipSync = String(req.query.skipSync || "") === "1";
    const forceRefresh = String(req.query.refresh || "") === "1";
    if (!skipSync && getEffectiveSheetWebhookUrl(db)) {
      if (forceRefresh) {
        lastForcedSheetPullAtMs = 0;
        await refreshStateFromGoogleSheetNow(0);
      } else {
        await runBidirectionalSheetSync();
      }
    }
    res.json({ success: true, adminData: buildAdminDashboardData(ensureDatabase()) });
  });

  // ADMIN CREATOR FEEDBACK MANAGEMENT & GOOGLE SHEET SYNC
  app.post("/api/admin/feedback/update", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const body = (req.body || {}) as {
      feedback_id?: string;
      status?: CreatorFeedbackStatus;
      admin_note?: string;
    };

    const feedbackId = String(body.feedback_id || "").trim();
    const rawStatus = String(body.status || "REVIEWED").toUpperCase() as CreatorFeedbackStatus;
    const status: CreatorFeedbackStatus = ALLOWED_FEEDBACK_STATUSES.has(rawStatus)
      ? rawStatus
      : "REVIEWED";
    const adminNote = String(body.admin_note || "").trim().slice(0, 1000);

    const target = db.feedback.find((f) => f.feedback_id === feedbackId);
    if (!target) {
      res.status(404).json({ success: false, message: "Feedback entry not found." });
      return;
    }

    target.status = status;
    target.admin_note = adminNote;
    saveDatabase(db);
    broadcastPortalUpdate(db);

    const syncRes = await pushFullStateToSheetNow(db);

    res.json({
      success: true,
      message: syncRes.ok
        ? `Feedback ${target.feedback_id} marked as ${status} & synced to Google Sheet.`
        : `Feedback ${target.feedback_id} marked as ${status}.`,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.delete("/api/admin/feedback/:feedbackId", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const feedbackId = String(req.params.feedbackId || "").trim();
    const prevLength = db.feedback.length;
    db.feedback = db.feedback.filter((f) => f.feedback_id !== feedbackId);

    if (db.feedback.length === prevLength) {
      res.status(404).json({ success: false, message: "Feedback entry not found." });
      return;
    }

    markAdminDeletionTombstone(db, "feedback", feedbackId);
    saveDatabase(db);
    broadcastPortalUpdate(db);
    const syncRes = await pushFullStateToSheetNow(db);

    res.json({
      success: true,
      message: syncRes.ok
        ? "Feedback entry deleted permanently from Admin & Google Sheet."
        : "Feedback entry deleted (Sheet sync queued).",
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/feedback/sync-sheet", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const body = (req.body || {}) as { webhookUrl?: string };
    const candidateUrl =
      body.webhookUrl !== undefined
        ? String(body.webhookUrl).trim()
        : String(db.config.GOOGLE_SHEET_WEBHOOK_URL || "").trim();

    if (!candidateUrl) {
      db.config.GOOGLE_SHEET_WEBHOOK_URL = "";
      saveDatabase(db);
      res.json({
        success: true,
        message: "Google Sheet webhook disconnected.",
        adminData: buildAdminDashboardData(db),
      });
      return;
    }

    if (!isValidAppsScriptWebhookUrl(candidateUrl)) {
      res.status(400).json({
        success: false,
        message:
          "Please enter a valid deployed Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec).",
      });
      return;
    }

    db.config.GOOGLE_SHEET_WEBHOOK_URL = candidateUrl;
    saveDatabase(db);

    const pingResult = await forwardToGoogleSheetWebhook(candidateUrl, { action: "ping" });
    if (!pingResult.ok) {
      res.status(502).json({
        success: false,
        message: `Webhook saved, but test failed: ${pingResult.error || "Check Apps Script deployment access (Anyone)."}`,
      });
      return;
    }

    let syncedCount = 0;
    for (const entry of db.feedback) {
      if (!entry.sheet_synced) {
        const pushRes = await forwardToGoogleSheetWebhook(candidateUrl, {
          action: "submitFeedback",
          record: entry,
        });
        if (pushRes.ok) {
          entry.sheet_synced = true;
          entry.sheet_sync_error = "";
          syncedCount += 1;
        } else {
          entry.sheet_sync_error = pushRes.error || "Sync failed";
        }
      }
    }
    saveDatabase(db);

    res.json({
      success: true,
      message:
        syncedCount > 0
          ? `Google Sheet connected! Synced ${syncedCount} feedback entr${syncedCount === 1 ? "y" : "ies"}.`
          : "Google Sheet connected and verified live!",
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/noc/update", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const body = req.body as {
      request_id?: string;
      status?: NocStatus;
      admin_note?: string;
      approved_by?: string;
    };

    const reqId = String(body.request_id || "").trim();
    const newStatus = String(body.status || "PENDING").toUpperCase() as NocStatus;
    const adminNote = String(body.admin_note || "").trim();

    const target = db.nocRequests.find((r) => r.request_id === reqId);
    if (!target) {
      res.status(404).json({ success: false, message: "NOC request not found." });
      return;
    }

    target.status = newStatus;
    target.admin_note = adminNote;

    if (newStatus === "APPROVED") {
      if (!target.certificate_no) {
        target.certificate_no = generateCertificateNo();
      }
      if (!target.approved_at) {
        target.approved_at = formatShortDate(new Date());
      }
      target.approved_by = String(
        body.approved_by || target.approved_by || db.config.CERT_SIGNATORY || "Authorized Director • Team Udan"
      ).trim();
    } else if (newStatus === "REJECTED") {
      target.certificate_no = "";
      target.approved_at = "";
    }

    saveDatabase(db);
    broadcastPortalUpdate(db);
    await pushFullStateToSheetNow(db);

    res.json({
      success: true,
      message:
        newStatus === "APPROVED"
          ? `Approved & Official Certificate Issued (${target.certificate_no}) — synced to Sheet.`
          : `Request updated to ${newStatus} & synced to Sheet.`,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.delete("/api/admin/noc/:requestId", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const requestId = String(req.params.requestId || "").trim();
    const prevLength = db.nocRequests.length;
    db.nocRequests = db.nocRequests.filter((r) => r.request_id !== requestId);

    if (db.nocRequests.length === prevLength) {
      res.status(404).json({ success: false, message: "Request not found." });
      return;
    }

    markAdminDeletionTombstone(db, "nocRequests", requestId);
    saveDatabase(db);
    broadcastPortalUpdate(db);
    const syncRes = await pushFullStateToSheetNow(db);

    res.json({
      success: true,
      message: syncRes.ok
        ? "NOC request deleted permanently from Admin & Google Sheet."
        : "NOC request deleted (Sheet sync queued).",
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/settings", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const incoming = (req.body || {}) as Partial<PortalConfig>;

    if (typeof incoming.GOOGLE_SHEET_WEBHOOK_URL === "string") {
      const candidate = incoming.GOOGLE_SHEET_WEBHOOK_URL.trim();
      if (candidate && !isValidAppsScriptWebhookUrl(candidate)) {
        res.status(400).json({
          success: false,
          message:
            "Google Sheet Webhook URL must be an Apps Script Web App URL (https://script.google.com/macros/s/.../exec).",
        });
        return;
      }
    }

    if (typeof incoming.CREATOR_DASHBOARD_SOURCE_URL === "string") {
      const candidate = incoming.CREATOR_DASHBOARD_SOURCE_URL.trim();
      const validAppsScript =
        candidate.startsWith("https://script.google.com/macros/s/");
      const validGoogleSheet =
        /^https:\/\/docs\.google\.com\/spreadsheets\/d\/[a-zA-Z0-9_-]{20,80}/.test(candidate);
      if (candidate && !validAppsScript && !validGoogleSheet) {
        res.status(400).json({
          success: false,
          message:
            "Creator Dashboard source must be a valid Google Sheet URL or Google Apps Script Web App URL.",
        });
        return;
      }
    }

    if (typeof incoming.PREVIOUS_RECORDS_SHEET_URL === "string") {
      const candidate = incoming.PREVIOUS_RECORDS_SHEET_URL.trim();
      const validSheetUrl =
        /^https:\/\/docs\.google\.com\/spreadsheets\/d\/[a-zA-Z0-9_-]{20,80}/.test(candidate);
      const validSheetId = /^[a-zA-Z0-9_-]{20,80}$/.test(candidate);
      if (candidate && !validSheetUrl && !validSheetId) {
        res.status(400).json({
          success: false,
          message:
            "Previous Records Sheet must be a valid Google Sheets URL (https://docs.google.com/spreadsheets/d/...) or Sheet ID.",
        });
        return;
      }
    }

    for (const [key, val] of Object.entries(incoming)) {
      if (PROTECTED_CONFIG_KEYS.has(key)) continue;
      if (typeof val !== "string") continue;

      if (URL_CONFIG_KEYS.has(key)) {
        const trimmed = val.trim();
        db.config[key] = trimmed ? normalizePortalUrl(trimmed, "#") : "";
      } else {
        db.config[key] = val.trim();
      }
      pendingLocalSettingsKeys.add(key);
    }

    saveDatabase(db);
    broadcastPortalUpdate(db);
    await pushFullStateToSheetNow(db);
    res.json({
      success: true,
      message: "Settings & links updated live and synced to Google Sheet.",
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/policy", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const tiers = Array.isArray(req.body?.tiers) ? (req.body.tiers as NocPolicyTier[]) : [];
    db.nocPolicy = tiers
      .filter((t) => String(t.level_range || "").trim().length > 0)
      .map((t, idx) => ({
        tier_id: String(t.tier_id || `TIER_${idx + 1}`),
        level_range: String(t.level_range || "").trim(),
        fee_usd: String(t.fee_usd || "").trim(),
        guarantee_en: String(t.guarantee_en || "Guaranteed Leave · Zero Objection").trim(),
        guarantee_hi: String(t.guarantee_hi || t.guarantee_en || "").trim(),
        guarantee_hinglish: String(t.guarantee_hinglish || t.guarantee_en || "").trim(),
        active: String(t.active || "YES").toUpperCase() === "NO" ? "NO" : "YES",
      }));
    pendingLocalNocPolicyDirty = true;
    saveDatabase(db);
    broadcastPortalUpdate(db);
    await pushFullStateToSheetNow(db);
    res.json({
      success: true,
      message: "NOC Policy tiers updated live & synced to Google Sheet.",
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/news", requireAdminAuth, (req, res) => {
    const db = ensureDatabase();
    const items = Array.isArray(req.body?.news) ? (req.body.news as NewsItem[]) : [];
    db.news = items
      .filter((n) => String(n.title_en || "").trim().length > 0)
      .map((n, idx) => {
        const titleEn = String(n.title_en || "").trim();
        return {
          id: String(n.id || `news_${Date.now()}_${idx}`),
          tag: String(n.tag || "UPDATE").trim(),
          title_en: titleEn,
          title_hi: String(n.title_hi || titleEn).trim(),
          title_hinglish: String(n.title_hinglish || titleEn).trim(),
          date: String(n.date || "Live").trim(),
          link: normalizePortalUrl(n.link, "#"),
          content: String(n.content || "").trim(),
          pinned: Boolean(n.pinned ?? true),
        };
      });
    saveDatabase(db);
    broadcastPortalUpdate(db);
    res.json({
      success: true,
      message: "News & Circulars updated live.",
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/buttons", requireAdminAuth, (req, res) => {
    const db = ensureDatabase();
    const items = Array.isArray(req.body?.buttons) ? (req.body.buttons as HubButtonItem[]) : [];
    const existingById = new Map(db.buttons.map((b) => [b.id, b]));

    db.buttons = items
      .filter((b) => String(b.title_en || "").trim().length > 0)
      .map((b, idx) => {
        const id = String(b.id || `btn_${Date.now()}_${idx}`);
        const prev = existingById.get(id);
        const titleEn = String(b.title_en || "").trim();
        const subEn = String(b.sub_en || "").trim();

        const rawTitleHi = String(b.title_hi || "").trim();
        const rawTitleHinglish = String(b.title_hinglish || "").trim();
        const rawSubHi = String(b.sub_hi || "").trim();
        const rawSubHinglish = String(b.sub_hinglish || "").trim();

        const titleChanged = prev && prev.title_en !== titleEn;
        const subChanged = prev && prev.sub_en !== subEn;

        const titleHi =
          !rawTitleHi || (titleChanged && rawTitleHi === prev.title_hi) ? titleEn : rawTitleHi;
        const titleHinglish =
          !rawTitleHinglish || (titleChanged && rawTitleHinglish === prev.title_hinglish)
            ? titleEn
            : rawTitleHinglish;
        const subHi = !rawSubHi || (subChanged && rawSubHi === prev.sub_hi) ? subEn : rawSubHi;
        const subHinglish =
          !rawSubHinglish || (subChanged && rawSubHinglish === prev.sub_hinglish)
            ? subEn
            : rawSubHinglish;

        return {
          id,
          icon: String(b.icon || "zap").trim(),
          title_en: titleEn,
          title_hi: titleHi,
          title_hinglish: titleHinglish,
          sub_en: subEn,
          sub_hi: subHi,
          sub_hinglish: subHinglish,
          url: normalizePortalUrl(b.url, "#"),
          badge: String(b.badge || "").trim(),
          active: String(b.active || "YES").toUpperCase() === "NO" ? "NO" : "YES",
        };
      });
    saveDatabase(db);
    broadcastPortalUpdate(db);
    res.json({
      success: true,
      message: "Command Hub links & cards updated live.",
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/faqs", requireAdminAuth, (req, res) => {
    const db = ensureDatabase();
    const items = Array.isArray(req.body?.faqs) ? (req.body.faqs as FaqItem[]) : [];
    db.faqs = items
      .filter((f) => String(f.q_en || "").trim().length > 0)
      .map((f, idx) => ({
        id: String(f.id || `faq_${Date.now()}_${idx}`),
        q_en: String(f.q_en || "").trim(),
        q_hi: String(f.q_hi || f.q_en || "").trim(),
        q_hinglish: String(f.q_hinglish || f.q_en || "").trim(),
        a_en: String(f.a_en || "").trim(),
        a_hi: String(f.a_hi || f.a_en || "").trim(),
        a_hinglish: String(f.a_hinglish || f.a_en || "").trim(),
        active: String(f.active || "YES").toUpperCase() === "NO" ? "NO" : "YES",
      }));
    saveDatabase(db);
    broadcastPortalUpdate(db);
    res.json({
      success: true,
      message: "FAQs updated live.",
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/reset", requireAdminAuth, (_req, res) => {
    const currentDb = ensureDatabase();
    const fresh = createDefaultPortalDatabase();
    fresh.config.ADMIN_USER = currentDb.config.ADMIN_USER || fresh.config.ADMIN_USER;
    if (currentDb.config.ADMIN_PASS_HASH) {
      fresh.config.ADMIN_PASS_HASH = currentDb.config.ADMIN_PASS_HASH;
      fresh.config.ADMIN_PASS_UPDATED_AT = currentDb.config.ADMIN_PASS_UPDATED_AT;
    }
    if (currentDb.config.GOOGLE_SHEET_WEBHOOK_URL) {
      fresh.config.GOOGLE_SHEET_WEBHOOK_URL = currentDb.config.GOOGLE_SHEET_WEBHOOK_URL;
    }
    if (currentDb.config.GOOGLE_SHEET_ID) {
      fresh.config.GOOGLE_SHEET_ID = currentDb.config.GOOGLE_SHEET_ID;
    }
    if (currentDb.slotData) {
      fresh.slotData = currentDb.slotData;
    }
    saveDatabase(fresh);
    broadcastPortalUpdate(fresh);
    res.json({
      success: true,
      message: "Fresh Team Udan content restored live (Admin login & Slot profiles preserved).",
      adminData: buildAdminDashboardData(fresh),
    });
  });

  /* ======================== 3D FREE-PLAY SLOT ARCADE API ======================== */

  function buildSlotOverviewPayload(
    slotData: SlotDatabaseSlice,
    authProfile: SlotPlayerProfile | null,
    sessionToken?: string,
    prunedCount?: number
  ) {
    const nowMs = Date.now();
    const leaderboard = buildDailyIstLeaderboard(
      slotData.profiles,
      slotData.rankingHistory,
      slotData.config,
      nowMs
    );
    const db = ensureDatabase();
    const partyData = getPartySlice(db);
    const services = partyData.serviceSettings || DEFAULT_PARTY_SERVICE_SETTINGS;
    const safeProfile = authProfile ? sanitizeSlotProfileForClient(authProfile) : null;
    const linkedPartyUser = safeProfile
      ? partyData.users.find(
          (u) => normalizePoppoIdKey(u.partyId) === normalizePoppoIdKey(safeProfile.poppoId)
        )
      : null;
    if (safeProfile && linkedPartyUser) {
      const walletCoins =
        typeof linkedPartyUser.walletCoins === "number" && Number.isFinite(linkedPartyUser.walletCoins)
          ? Math.max(0, Math.round(linkedPartyUser.walletCoins))
          : isOfficialPlatformId(linkedPartyUser.partyId)
            ? PARTY_WALLET_CONFIG.trialSeedCoinsForAdmin
            : 0;
      safeProfile.credits = walletCoins;
      safeProfile.poppoCoins = 0;
    }
    const isTrialAdmin = Boolean(
      linkedPartyUser &&
        (isOfficialPlatformId(linkedPartyUser.partyId) ||
          resolvePlatformAdminIds(partyData.platformAdminPartyIds).includes(
            linkedPartyUser.partyId.toUpperCase()
          ))
    );
    const canPlayCoinGames = Boolean(services.gameWalletServiceEnabled || isTrialAdmin);
    const playerRedemptions = safeProfile
      ? slotData.redemptions.filter((r) => r.poppoId === safeProfile.poppoId)
      : [];

    // Privacy-safe Past Top 3 Winners list (never exposes player phone numbers or hashes)
    const profileByKey = new Map<string, SlotPlayerProfile>();
    for (const p of slotData.profiles) {
      profileByKey.set(normalizePoppoIdKey(p.poppoId), p);
    }
    const recentTop3Winners: SlotPublicTop3WinnerRecord[] = (slotData.dailyTop3Archive || [])
      .slice(0, 15)
      .map((rec) => {
        const prof = profileByKey.get(normalizePoppoIdKey(rec.poppoId));
        return {
          archiveId: rec.archiveId,
          istDayKey: rec.istDayKey,
          rank: rec.rank,
          poppoId: rec.poppoId,
          name: prof?.name || rec.name,
          dp: prof?.dp || rec.dp || "avatar:champagne-crown",
          walletCredits: Math.max(0, Math.round(rec.walletCredits || 0)),
          bestWinToday: Math.max(0, Math.round(rec.bestWinToday || 0)),
          rewardCoins: 0,
          payoutStatus: rec.payoutStatus,
          paidAtIso: rec.paidAtIso || "",
        };
      });

    return {
      success: true,
      config: slotData.config,
      profile: safeProfile,
      walletCoins: safeProfile ? safeProfile.credits : 0,
      gameWalletServiceEnabled: Boolean(services.gameWalletServiceEnabled),
      canPlayCoinGames,
      ...(sessionToken ? { sessionToken } : {}),
      leaderboard,
      recentTop3Winners,
      redemptions: playerRedemptions,
      activePlayersCount: slotData.profiles.length,
      progressiveJackpotCredits: Math.round(
        slotData.progressiveJackpotCredits || PROGRESSIVE_JACKPOT_SEED
      ),
      luckyDropCooldownSec: Math.round(LUCKY_DROP_COOLDOWN_MS / 1000),
      istDayKey: getIstDateKey(nowMs),
      nextResetIso: getNextIstMidnightIso(nowMs),
      ...(prunedCount !== undefined ? { prunedCount } : {}),
    };
  }

  app.get("/api/slot/overview", async (req, res) => {
    const forceRefresh = String(req.query.refresh || "") === "1";
    if (forceRefresh) {
      await refreshStateFromGoogleSheetNow(2500);
    }
    const db = ensureDatabase();
    const slotData = getSlotSlice(db);
    const prunedCount = pruneSlotRankingHistoryInPlace(slotData);
    if (prunedCount > 0) {
      saveDatabase(db);
      broadcastPortalUpdate(db);
      if (getEffectiveSheetWebhookUrl(db)) {
        void pushFullStateToSheetNow(db);
      }
    }

    const auth = resolveAuthenticatedPlayer(req, db, false);
    res.json(
      buildSlotOverviewPayload(
        slotData,
        auth ? auth.profile : null,
        auth ? auth.token : undefined,
        prunedCount
      )
    );
  });

  app.post("/api/slot/register", async (req, res) => {
    if (!checkPlayerAuthRateLimit(req, res)) return;

    const db = ensureDatabase();
    if (getEffectiveSheetWebhookUrl(db) && sheetSyncState.syncCount === 0) {
      await runBidirectionalSheetSync();
    }

    const slotData = getSlotSlice(db);
    const body = (req.body || {}) as Record<string, unknown>;

    const poppoId = String(body.poppoId || "").trim().slice(0, 24);
    const name = String(body.name || "")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 48);
    const rawPhone = String(body.phone || "").trim().slice(0, 24);
    const phoneDigits = normalizePhoneDigits(rawPhone);
    const password = String(body.password || "");
    const dp = sanitizeSlotDp(body.dp);

    if (!/^[A-Za-z0-9_-]{4,24}$/.test(poppoId)) {
      res.status(400).json({
        success: false,
        message: "Enter a valid Poppo ID (4–24 letters or numbers).",
      });
      return;
    }
    if (name.length < 2) {
      res.status(400).json({
        success: false,
        message: "Please enter your display name (at least 2 characters).",
      });
      return;
    }
    if (phoneDigits.length < 10 || phoneDigits.length > 15 || !/^[+\d\s()-]+$/.test(rawPhone)) {
      res.status(400).json({
        success: false,
        message: "Please enter a valid phone number (10–15 digits).",
      });
      return;
    }
    if (password.length < 4 || password.length > 64) {
      res.status(400).json({
        success: false,
        message: "Please create a password / PIN (at least 4 characters).",
      });
      return;
    }

    // Strict anti-duplicate uniqueness checks across Poppo ID, Phone Number, and Display Name
    const duplicateById = slotData.profiles.find(
      (p) => normalizePoppoIdKey(p.poppoId) === normalizePoppoIdKey(poppoId)
    );
    if (duplicateById) {
      res.status(409).json({
        success: false,
        field: "poppoId",
        message: "This Poppo ID is already registered. Please switch to Login to access your profile.",
      });
      return;
    }

    const duplicateByPhone = slotData.profiles.find((p) => phonesMatch(p.phone, rawPhone));
    if (duplicateByPhone) {
      res.status(409).json({
        success: false,
        field: "phone",
        message: "This phone number is already linked to an existing profile. Please Login instead.",
      });
      return;
    }

    const duplicateByName = slotData.profiles.find(
      (p) => normalizeNameKey(p.name) === normalizeNameKey(name)
    );
    if (duplicateByName) {
      res.status(409).json({
        success: false,
        field: "name",
        message: "This display name is already taken. Please choose a unique name or Login.",
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const created: SlotPlayerProfile = {
      poppoId,
      name,
      phone: rawPhone,
      dp,
      passwordHash: hashPassword(password),
      credits: 0,
      poppoCoins: 0,
      totalSpins: 0,
      totalWonCredits: 0,
      biggestWin: 0,
      lastDailyClaimIso: nowIso,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
      sheetSynced: false,
    };

    clearAdminDeletionTombstone(db, "profiles", created.poppoId);
    slotData.profiles.unshift(created);
    saveDatabase(db);

    const { token } = signPlayerSessionToken(created.poppoId);
    setPlayerSessionCookie(req, res, token);

    const webhookUrl = getEffectiveSheetWebhookUrl(db);
    if (webhookUrl) {
      await enqueueSheetSync(async () => {
        const sheetRes = await forwardToGoogleSheetWebhook(webhookUrl, {
          action: "upsertSlotProfile",
          profile: serializeSlotProfileForSheet(created),
        });
        if (sheetRes.ok) {
          created.sheetSynced = true;
          if (!slotData.sheetProfileBaselines) slotData.sheetProfileBaselines = {};
          slotData.sheetProfileBaselines[created.poppoId] = {
            name: created.name,
            phone: created.phone || "",
            credits: created.credits,
            poppoCoins: created.poppoCoins,
            dpLabel: getProfileDpSheetLabel(created.dp),
            syncedAtIso: created.updatedAtIso,
          };
          const snap = ensureSheetSyncSnapshot(db);
          if (!snap.profileIds.some((id) => normalizePoppoIdKey(id) === normalizePoppoIdKey(created.poppoId))) {
            snap.profileIds.push(created.poppoId);
          }
          saveDatabase(db);
        }
      });
    }

    const safeProfile = sanitizeSlotProfileForClient(created);
    res.json({
      success: true,
      isNew: true,
      sessionToken: token,
      message: `Welcome ${safeProfile.name}! Games now play using Udan Coins from your Wallet.`,
      profile: safeProfile,
      overview: buildSlotOverviewPayload(slotData, created, token),
    });
  });

  app.post("/api/slot/login", async (req, res) => {
    if (!checkPlayerAuthRateLimit(req, res)) return;

    const db = ensureDatabase();
    const body = (req.body || {}) as Record<string, unknown>;
    const identifier = String(body.identifier || body.poppoId || "").trim().slice(0, 48);
    const password = String(body.password || "");
    const verifyPhone = String(body.verifyPhone || "").trim().slice(0, 24);

    if (!identifier) {
      res.status(400).json({
        success: false,
        message: "Enter your registered Poppo ID or Phone Number.",
      });
      return;
    }
    if (!password || password.length < 4) {
      res.status(400).json({
        success: false,
        message: "Enter your password / PIN (at least 4 characters).",
      });
      return;
    }

    const findMatchingProfile = (profiles: SlotPlayerProfile[]): SlotPlayerProfile | undefined => {
      const idKey = normalizePoppoIdKey(identifier);
      const byId = profiles.find((p) => normalizePoppoIdKey(p.poppoId) === idKey);
      if (byId) return byId;
      if (normalizePhoneDigits(identifier).length >= 10) {
        return profiles.find((p) => phonesMatch(p.phone, identifier));
      }
      return undefined;
    };

    let slotData = getSlotSlice(db);
    let profile = findMatchingProfile(slotData.profiles);

    // If profile isn't in memory yet (e.g., Render cold start or newly added in Sheet), pull directly from Sheet
    const webhookUrl = getEffectiveSheetWebhookUrl(db);
    if (!profile && webhookUrl) {
      const pullRes = await pullFromGoogleSheetWebhook(webhookUrl);
      if (pullRes.ok && pullRes.data) {
        applyPulledSheetState(db, pullRes.data);
        saveDatabase(db);
      }
      slotData = getSlotSlice(db);
      profile = findMatchingProfile(slotData.profiles);
    }

    if (!profile) {
      res.status(401).json({
        success: false,
        message: "No profile found with that Poppo ID or Phone Number. Please create a new profile.",
      });
      return;
    }

    if (profile.passwordHash) {
      if (!verifyPasswordHash(password, profile.passwordHash)) {
        res.status(401).json({
          success: false,
          message: "Incorrect password / PIN. Please try again.",
        });
        return;
      }
    } else {
      // Legacy Sheet-restored profile without a saved PIN Hash: verify ownership via phone once, then save hashed PIN to Sheet
      if (!profile.phone) {
        res.status(403).json({
          success: false,
          message: "This legacy profile has no registered phone number. Please contact Admin.",
        });
        return;
      }
      if (!verifyPhone) {
        res.status(409).json({
          success: false,
          needsPasswordSetup: true,
          message:
            "Existing profile found! Confirm your registered Phone Number once to save your PIN and unlock your wallet.",
        });
        return;
      }
      if (!phonesMatch(profile.phone, verifyPhone)) {
        res.status(401).json({
          success: false,
          needsPasswordSetup: true,
          message: "Phone number does not match this registered profile.",
        });
        return;
      }
      if (password.length > 64) {
        res.status(400).json({
          success: false,
          message: "Password / PIN must be 4–64 characters.",
        });
        return;
      }
      profile.passwordHash = hashPassword(password);
      profile.updatedAtIso = new Date().toISOString();
      saveDatabase(db);
      if (webhookUrl) {
        const pinSyncRes = await forwardToGoogleSheetWebhook(webhookUrl, {
          action: "upsertSlotProfile",
          profile: serializeSlotProfileForSheet(profile),
        });
        if (pinSyncRes.ok) {
          profile.sheetSynced = true;
          saveDatabase(db);
        }
      }
    }

    const { token } = signPlayerSessionToken(profile.poppoId);
    setPlayerSessionCookie(req, res, token);

    const safeProfile = sanitizeSlotProfileForClient(profile);
    res.json({
      success: true,
      sessionToken: token,
      message: `Welcome back, ${safeProfile.name}!`,
      profile: safeProfile,
      overview: buildSlotOverviewPayload(slotData, profile, token),
    });
  });

  app.post("/api/slot/logout", (req, res) => {
    const db = ensureDatabase();
    const auth = resolveAuthenticatedPlayer(req, db, true);
    if (auth?.sid) {
      revokedPlayerSessionIds.add(auth.sid);
    }
    if (extractBearerToken(req) || isTrustedSameOriginMutation(req)) {
      clearPlayerSessionCookie(req, res);
    }
    res.json({
      success: true,
      message: "Logged out safely. Sign back in anytime with your Poppo ID or Phone.",
    });
  });

  // Authenticated profile Display Name & DP update ONLY (Poppo ID & Phone remain permanently locked)
  app.post("/api/slot/profile", async (req, res) => {
    const db = ensureDatabase();
    const auth = resolveAuthenticatedPlayer(req, db, true);
    if (!auth) {
      res.status(401).json({
        success: false,
        authRequired: true,
        message: "Please login to update your profile.",
      });
      return;
    }

    const slotData = getSlotSlice(db);
    const profile = auth.profile;
    const body = (req.body || {}) as Record<string, unknown>;

    const name = String(body.name || "")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 48);
    const dp = sanitizeSlotDp(body.dp);

    if (name.length < 2) {
      res.status(400).json({
        success: false,
        message: "Please enter your display name (at least 2 characters).",
      });
      return;
    }

    const duplicateByName = slotData.profiles.find(
      (p) =>
        normalizePoppoIdKey(p.poppoId) !== normalizePoppoIdKey(profile.poppoId) &&
        normalizeNameKey(p.name) === normalizeNameKey(name)
    );
    if (duplicateByName) {
      res.status(409).json({
        success: false,
        field: "name",
        message: "This display name is already used by another player. Please pick a unique name.",
      });
      return;
    }

    const nowIso = new Date().toISOString();
    profile.name = name;
    profile.dp = dp;
    profile.updatedAtIso = nowIso;
    profile.sheetSynced = false;
    syncPlayerIdentityAcrossRecords(slotData, profile);
    saveDatabase(db);

    const webhookUrl = getEffectiveSheetWebhookUrl(db);
    if (webhookUrl) {
      await enqueueSheetSync(async () => {
        const sheetRes = await forwardToGoogleSheetWebhook(webhookUrl, {
          action: "upsertSlotProfile",
          profile: serializeSlotProfileForSheet(profile),
        });
        if (sheetRes.ok) {
          profile.sheetSynced = true;
          if (!slotData.sheetProfileBaselines) slotData.sheetProfileBaselines = {};
          slotData.sheetProfileBaselines[profile.poppoId] = {
            name: profile.name,
            phone: profile.phone || "",
            credits: profile.credits,
            poppoCoins: profile.poppoCoins,
            dpLabel: getProfileDpSheetLabel(profile.dp),
            syncedAtIso: nowIso,
          };
          saveDatabase(db);
        }
      });
    }

    const safeProfile = sanitizeSlotProfileForClient(profile);
    res.json({
      success: true,
      isNew: false,
      sheetSynced: Boolean(profile.sheetSynced),
      message: profile.sheetSynced
        ? `DP & profile saved permanently to Google Sheet for ${safeProfile.name}!`
        : `DP & profile saved for ${safeProfile.name} (syncing to Google Sheet...).`,
      profile: safeProfile,
      overview: buildSlotOverviewPayload(slotData, profile, auth.token),
    });
  });

  app.post("/api/slot/daily-claim", (_req, res) => {
    res.status(410).json({
      success: false,
      message: `Daily 1 Lakh free credit system is permanently closed. Games now run on ${PARTY_WALLET_CONFIG.coinName} from your Wallet.`,
    });
  });

  app.post("/api/slot/lucky-drop", (_req, res) => {
    res.status(410).json({
      success: false,
      message: `Free credit drops are closed. Games now run on ${PARTY_WALLET_CONFIG.coinName} from your Wallet.`,
    });
  });

  app.post("/api/slot/spin", async (req, res) => {
    const db = ensureDatabase();
    const auth = resolveAuthenticatedPlayer(req, db, true);
    if (!auth) {
      res.status(401).json({
        success: false,
        authRequired: true,
        message: "Please sign in to play with Wallet Udan Coins.",
      });
      return;
    }

    const partyData = getPartySlice(db);
    const services = partyData.serviceSettings || DEFAULT_PARTY_SERVICE_SETTINGS;
    const slotData = getSlotSlice(db);
    const profile = auth.profile;
    const partyUser = partyData.users.find(
      (u) => normalizePoppoIdKey(u.partyId) === normalizePoppoIdKey(profile.poppoId)
    );
    const isTrialAdmin = Boolean(
      partyUser &&
        (isOfficialPlatformId(partyUser.partyId) ||
          resolvePlatformAdminIds(partyData.platformAdminPartyIds).includes(
            partyUser.partyId.toUpperCase()
          ))
    );
    if (!services.gameWalletServiceEnabled && !isTrialAdmin) {
      res.status(403).json({
        success: false,
        message: "Slot Udan Coin play is currently paused — active for Admin trial only.",
      });
      return;
    }
    if (!partyUser) {
      res.status(403).json({
        success: false,
        message: "Sign in with your Party Wallet account to play with Udan Coins.",
      });
      return;
    }

    const currentWalletCoins =
      typeof partyUser.walletCoins === "number" && Number.isFinite(partyUser.walletCoins)
        ? Math.max(0, Math.round(partyUser.walletCoins))
        : isOfficialPlatformId(partyUser.partyId)
          ? PARTY_WALLET_CONFIG.trialSeedCoinsForAdmin
          : 0;
    partyUser.walletCoins = currentWalletCoins;
    profile.credits = currentWalletCoins;

    const body = (req.body || {}) as { betCredits?: number };
    const betCredits = Math.round(Number(body.betCredits || 0));

    const allowedBets: readonly number[] = SLOT_BET_OPTIONS;
    if (!allowedBets.includes(betCredits)) {
      res.status(400).json({ success: false, message: "Please select a valid Udan Coins stake." });
      return;
    }
    if (currentWalletCoins < betCredits) {
      res.status(400).json({
        success: false,
        message: `Insufficient ${PARTY_WALLET_CONFIG.coinName} in Wallet (${currentWalletCoins.toLocaleString("en-IN")} available).`,
      });
      return;
    }

    // Feed live Progressive Reef Jackpot pool on every spin
    const jackpotContribution = Math.max(50, Math.round(betCredits * 0.04));
    slotData.progressiveJackpotCredits =
      Math.round(slotData.progressiveJackpotCredits || PROGRESSIVE_JACKPOT_SEED) +
      jackpotContribution;

    // Strictly fair cryptographic RNG across all 15 boxes (5 columns x 3 rows)
    const grid: SlotSymbolId[][] = [];
    for (let col = 0; col < 5; col++) {
      const column: SlotSymbolId[] = [];
      for (let row = 0; row < 3; row++) {
        const roll = crypto.randomInt(0, SLOT_TOTAL_WEIGHT);
        column.push(pickWeightedSymbol(roll));
      }
      grid.push(column);
    }

    const evaluation = evaluateSlotGrid(grid, betCredits);
    const nearMissCols = detectNearMissColumns(grid);
    const nowIso = new Date().toISOString();

    let jackpotWonCredits = 0;
    if (evaluation.hasFiveWilds) {
      jackpotWonCredits = Math.round(
        slotData.progressiveJackpotCredits || PROGRESSIVE_JACKPOT_SEED
      );
      slotData.progressiveJackpotCredits = PROGRESSIVE_JACKPOT_SEED;
    }

    const combinedWinCredits = evaluation.totalWinCredits + jackpotWonCredits;

    const nowMs = Date.now();
    const todayIstKey = getIstDateKey(nowMs);
    const nextWalletCoins = Math.max(0, currentWalletCoins - betCredits + combinedWinCredits);
    partyUser.walletCoins = nextWalletCoins;
    partyUser.updatedAtIso = nowIso;
    partyUser.sheetSynced = false;
    const netDelta = combinedWinCredits - betCredits;
    if (netDelta !== 0) {
      const txType = netDelta > 0 ? "game_win" : "game_bet";
      const tx = {
        id: `WTX-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
        currency: "coins" as const,
        type: txType as "game_win" | "game_bet",
        amount: netDelta,
        balanceAfter: nextWalletCoins,
        note:
          netDelta > 0
            ? `3D Slot Win (+${combinedWinCredits.toLocaleString("en-IN")} / Bet ${betCredits.toLocaleString("en-IN")})`
            : `3D Slot Spin (-${betCredits.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.coinName})`,
        createdAtIso: nowIso,
      };
      partyUser.walletTransactions = [tx, ...(partyUser.walletTransactions || [])].slice(0, 40);
    }

    profile.credits = nextWalletCoins;
    profile.poppoCoins = 0;
    profile.totalSpins += 1;
    profile.totalWonCredits += combinedWinCredits;
    if (combinedWinCredits > profile.biggestWin) {
      profile.biggestWin = combinedWinCredits;
    }
    profile.lastSpinAtIso = nowIso;
    profile.lastSpinDayIst = todayIstKey;
    profile.updatedAtIso = nowIso;
    profile.sheetSynced = false;

    const roundId = `RND-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const rankingEntry = upsertDailyRankingEntry(slotData, profile, {
      betCredits,
      winCredits: combinedWinCredits,
      winTier: jackpotWonCredits > 0 ? "JACKPOT" : evaluation.winTier,
      istDayKey: todayIstKey,
      nowIso,
    });

    pruneSlotRankingHistoryInPlace(slotData);
    saveDatabase(db);
    broadcastLeaderboardRefresh();
    broadcastPortalUpdate(db);

    const webhookUrl = getEffectiveSheetWebhookUrl(db);
    if (webhookUrl) {
      const profilePoppoId = profile.poppoId;
      const serializedProf = serializeSlotProfileForSheet(profile);
      const rankingSnapshot = { ...rankingEntry };
      void enqueueSheetSync(async () => {
        await forwardToGoogleSheetWebhook(webhookUrl, {
          action: "logSlotRanking",
          entry: rankingSnapshot,
          istDayKey: todayIstKey,
        });
        const profPush = await forwardToGoogleSheetWebhook(webhookUrl, {
          action: "upsertSlotProfile",
          spinOnly: true,
          profile: serializedProf,
        });
        if (profPush.ok) {
          const latestDb = ensureDatabase();
          const latestSlot = getSlotSlice(latestDb);
          const latestProf = latestSlot.profiles.find((p) => p.poppoId === profilePoppoId);
          if (latestProf && latestProf.updatedAtIso === nowIso) {
            latestProf.sheetSynced = true;
            if (!latestSlot.sheetProfileBaselines) latestSlot.sheetProfileBaselines = {};
            const prevBase = latestSlot.sheetProfileBaselines[latestProf.poppoId];
            latestSlot.sheetProfileBaselines[latestProf.poppoId] = {
              name: prevBase ? prevBase.name : latestProf.name,
              phone: prevBase ? (prevBase.phone ?? latestProf.phone ?? "") : (latestProf.phone || ""),
              credits: latestProf.credits,
              poppoCoins: prevBase ? prevBase.poppoCoins : latestProf.poppoCoins,
              dpLabel: prevBase ? prevBase.dpLabel : getProfileDpSheetLabel(latestProf.dp),
              syncedAtIso: latestProf.updatedAtIso,
            };
            saveDatabase(latestDb);
          }
        }
      });
    }

    const leaderboard = buildDailyIstLeaderboard(
      slotData.profiles,
      slotData.rankingHistory,
      slotData.config,
      nowMs
    );

    res.json({
      success: true,
      roundId,
      grid,
      betCredits,
      totalWinCredits: combinedWinCredits,
      jackpotWonCredits,
      progressiveJackpotCredits: Math.round(
        slotData.progressiveJackpotCredits || PROGRESSIVE_JACKPOT_SEED
      ),
      nearMissCols,
      matchedPaylines: evaluation.matchedPaylines,
      winTier: jackpotWonCredits > 0 ? "JACKPOT" : evaluation.winTier,
      profile: sanitizeSlotProfileForClient(profile),
      leaderboard,
      config: slotData.config,
      istDayKey: todayIstKey,
      nextResetIso: getNextIstMidnightIso(nowMs),
    });
  });

  app.post("/api/slot/redeem", (_req, res) => {
    res.status(410).json({
      success: false,
      message: "Free coin reward redemption is closed. Use Royal Diamonds in Wallet for withdrawals.",
    });
  });

  app.post("/api/slot/convert", (_req, res) => {
    res.status(410).json({
      success: false,
      message: `Coin conversion is closed. Games directly use ${PARTY_WALLET_CONFIG.coinName} from your Wallet.`,
    });
  });

  /* ======================== ADMIN SLOT ARCADE CONTROL API ======================== */

  app.post("/api/admin/slot/config", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const slotData = getSlotSlice(db);
    const body = (req.body || {}) as Record<string, unknown>;

    const clampNum = (val: unknown, fallback: number, min: number, max: number) => {
      const n = Math.round(Number(val));
      if (!Number.isFinite(n)) return fallback;
      return Math.min(max, Math.max(min, n));
    };

    slotData.config = {
      dailyRewardCredits: clampNum(body.dailyRewardCredits, slotData.config.dailyRewardCredits, 1000, 10000000),
      top1Coins: clampNum(body.top1Coins, slotData.config.top1Coins, 0, 1000000),
      top2Coins: clampNum(body.top2Coins, slotData.config.top2Coins, 0, 1000000),
      top3Coins: clampNum(body.top3Coins, slotData.config.top3Coins, 0, 1000000),
      top4To10Coins: clampNum(body.top4To10Coins, slotData.config.top4To10Coins, 0, 1000000),
      coinsPerConversionUnit: clampNum(body.coinsPerConversionUnit, slotData.config.coinsPerConversionUnit, 1, 100000),
      creditsPerConversionUnit: clampNum(body.creditsPerConversionUnit, slotData.config.creditsPerConversionUnit, 10, 10000000),
      minRedeemCoins: clampNum(body.minRedeemCoins, slotData.config.minRedeemCoins, 10, 1000000),
      rankingRetentionDays: clampNum(body.rankingRetentionDays, slotData.config.rankingRetentionDays, 1, 30),
    };

    for (const k of [
      "SLOT_DAILY_REWARD_CREDITS",
      "SLOT_TOP1_COINS",
      "SLOT_TOP2_COINS",
      "SLOT_TOP3_COINS",
      "SLOT_TOP4_TO_10_COINS",
      "SLOT_COINS_PER_UNIT",
      "SLOT_CREDITS_PER_UNIT",
      "SLOT_MIN_REDEEM_COINS",
    ]) {
      pendingLocalSettingsKeys.add(k);
    }

    pruneSlotRankingHistoryInPlace(slotData);
    saveDatabase(db);
    broadcastPortalUpdate(db);
    await pushFullStateToSheetNow(db);

    res.json({
      success: true,
      message: "Slot Arcade reward tiers, daily refill, and exchange rate updated live & synced to Sheet.",
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/slot/redemption/update", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const slotData = getSlotSlice(db);
    const body = (req.body || {}) as {
      redemptionId?: string;
      status?: string;
      adminNote?: string;
    };

    const redemptionId = String(body.redemptionId || "").trim();
    const nextStatus = String(body.status || "").toUpperCase() as SlotRedemptionStatus;
    const adminNote = String(body.adminNote || "").trim().slice(0, 400);

    if (!["PENDING", "PAID", "REJECTED"].includes(nextStatus)) {
      res.status(400).json({ success: false, message: "Invalid redemption status." });
      return;
    }

    const record = slotData.redemptions.find((r) => r.redemptionId === redemptionId);
    if (!record) {
      res.status(404).json({ success: false, message: "Redemption request not found." });
      return;
    }

    const profile = slotData.profiles.find((p) => p.poppoId === record.poppoId);
    let balanceMessage = "";

    // Automatically deduct Poppo Coins when Admin marks a PENDING request as PAID
    if (record.status !== "PAID" && nextStatus === "PAID") {
      if (!profile) {
        res.status(404).json({ success: false, message: "Associated player profile not found." });
        return;
      }
      if (profile.poppoCoins < record.coins) {
        res.status(400).json({
          success: false,
          message: `Cannot mark Paid: player only has ${profile.poppoCoins.toLocaleString("en-IN")} Coins remaining.`,
        });
        return;
      }
      profile.poppoCoins = Math.max(0, profile.poppoCoins - record.coins);
      profile.updatedAtIso = new Date().toISOString();
      record.processedAt = formatDateTime(new Date());
      balanceMessage = ` ${record.coins.toLocaleString("en-IN")} Coins auto-deducted from ${profile.name}'s wallet.`;
    } else if (nextStatus === "REJECTED") {
      record.processedAt = formatDateTime(new Date());
    }

    record.status = nextStatus;
    record.adminNote =
      adminNote ||
      (nextStatus === "PAID"
        ? `Paid to Poppo ID ${record.targetPoppoId}. Balance auto-deducted.`
        : record.adminNote);

    saveDatabase(db);
    broadcastPortalUpdate(db);
    await pushFullStateToSheetNow(db);
    res.json({
      success: true,
      message: `Redemption ${record.redemptionId} marked ${nextStatus}.${balanceMessage}`,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.delete("/api/admin/slot/redemption/:redemptionId", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const slotData = getSlotSlice(db);
    const redemptionId = String(req.params.redemptionId || "").trim();
    const target = slotData.redemptions.find(
      (r) => r.redemptionId.trim().toLowerCase() === redemptionId.toLowerCase()
    );
    if (!target) {
      res.status(404).json({ success: false, message: "Redemption request not found." });
      return;
    }

    const exactId = target.redemptionId;
    slotData.redemptions = slotData.redemptions.filter((r) => r.redemptionId !== exactId);
    markAdminDeletionTombstone(db, "redemptions", exactId);
    saveDatabase(db);
    broadcastPortalUpdate(db);

    const syncRes = await pushFullStateToSheetNow(db);
    if (!syncRes.ok) {
      const webhookUrl = getEffectiveSheetWebhookUrl(db);
      if (webhookUrl) {
        void enqueueSheetSync(() =>
          forwardToGoogleSheetWebhook(webhookUrl, {
            action: "deleteSheetRecord",
            table: "redemptions",
            id: exactId,
          })
        );
      }
    }

    res.json({
      success: true,
      message: syncRes.ok
        ? `Redemption ${exactId} deleted permanently from Admin & Google Sheet.`
        : `Redemption ${exactId} deleted permanently (Sheet sync queued).`,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/slot/award-leaderboard", requireAdminAuth, (_req, res) => {
    res.status(410).json({
      success: false,
      message: "Daily leaderboard free coin rewards are closed. Manage Udan Coins in Platform Admin → Wallet & Services.",
    });
  });

  app.post("/api/admin/slot/prune-rankings", requireAdminAuth, async (_req, res) => {
    const db = ensureDatabase();
    const slotData = getSlotSlice(db);
    const pruned = pruneSlotRankingHistoryInPlace(slotData);
    saveDatabase(db);
    broadcastPortalUpdate(db);
    await pushFullStateToSheetNow(db);

    res.json({
      success: true,
      message: `Daily 12:00 AM IST check complete: pruned ${pruned} previous-day ranking record(s) & synced to Sheet.`,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/slot/adjust-player", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const slotData = getSlotSlice(db);
    const body = (req.body || {}) as {
      poppoId?: string;
      addCoins?: number;
      addCredits?: number;
      setCoins?: number;
      setCredits?: number;
      setName?: string;
      resetName?: boolean;
      removeDp?: boolean;
      setDp?: string;
    };

    const poppoId = String(body.poppoId || "").trim();
    const profile = slotData.profiles.find((p) => p.poppoId === poppoId);
    if (!profile) {
      res.status(404).json({ success: false, message: "Player profile not found." });
      return;
    }

    const actionsTaken: string[] = [];
    let identityChanged = false;

    // Exact wallet overrides OR relative increase/decrease deltas (strictly clamped >= 0)
    if (body.setCoins !== undefined && Number.isFinite(Number(body.setCoins))) {
      profile.poppoCoins = Math.max(0, Math.round(Number(body.setCoins)));
      actionsTaken.push(`Coins set to ${profile.poppoCoins.toLocaleString("en-IN")}`);
    } else if (body.addCoins !== undefined && Number.isFinite(Number(body.addCoins)) && Number(body.addCoins) !== 0) {
      const delta = Math.round(Number(body.addCoins));
      profile.poppoCoins = Math.max(0, profile.poppoCoins + delta);
      actionsTaken.push(`${delta > 0 ? "+" : ""}${delta.toLocaleString("en-IN")} Coins`);
    }

    if (body.setCredits !== undefined && Number.isFinite(Number(body.setCredits))) {
      profile.credits = Math.max(0, Math.round(Number(body.setCredits)));
      actionsTaken.push(`Credits set to ${profile.credits.toLocaleString("en-IN")}`);
    } else if (body.addCredits !== undefined && Number.isFinite(Number(body.addCredits)) && Number(body.addCredits) !== 0) {
      const delta = Math.round(Number(body.addCredits));
      profile.credits = Math.max(0, profile.credits + delta);
      actionsTaken.push(`${delta > 0 ? "+" : ""}${delta.toLocaleString("en-IN")} Credits`);
    }

    // Custom replacement Nickname or reset to Player <PoppoID>
    if (body.resetName === true) {
      profile.name = `Player ${profile.poppoId}`;
      identityChanged = true;
      actionsTaken.push(`Nickname reset to ${profile.name}`);
    } else if (typeof body.setName === "string") {
      const cleanedName = body.setName.trim().slice(0, 48);
      if (cleanedName && cleanedName !== profile.name) {
        profile.name = cleanedName;
        identityChanged = true;
        actionsTaken.push(`Nickname updated to "${cleanedName}"`);
      }
    }

    // Set custom/preset DP OR Remove/Reset DP back to default emblem
    if (body.removeDp === true) {
      profile.dp = "avatar:champagne-crown";
      identityChanged = true;
      actionsTaken.push("DP reset to default emblem");
    } else if (typeof body.setDp === "string" && body.setDp.trim()) {
      const rawDp = body.setDp.trim();
      const validatedDp = sanitizeSlotDp(rawDp);
      const isValidPreset = rawDp.startsWith("avatar:") && validatedDp === rawDp;
      const isValidImage = rawDp.startsWith("data:image/") && validatedDp.startsWith("data:image/");
      if (!isValidPreset && !isValidImage) {
        res.status(400).json({
          success: false,
          message: "Invalid DP format. Upload a PNG/JPEG/WebP image or choose a preset avatar.",
        });
        return;
      }
      profile.dp = validatedDp;
      identityChanged = true;
      actionsTaken.push(isValidImage ? "Custom DP uploaded" : "Preset DP updated");
    }

    if (identityChanged) {
      syncPlayerIdentityAcrossRecords(slotData, profile);
    }

    profile.updatedAtIso = new Date().toISOString();
    profile.sheetSynced = false;

    saveDatabase(db);
    broadcastPortalUpdate(db);
    const syncRes = await pushFullStateToSheetNow(db);
    res.json({
      success: true,
      message:
        actionsTaken.length > 0
          ? `Updated ${profile.name} (${profile.poppoId}): ${actionsTaken.join(" · ")}${syncRes.ok ? " — synced to Sheet." : " (Sheet sync queued)."}`
          : `Saved ${profile.name} (${profile.poppoId}) profile live.`,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/slot/player/create", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const slotData = getSlotSlice(db);
    const body = (req.body || {}) as Record<string, unknown>;

    const poppoId = String(body.poppoId || "").trim().slice(0, 24);
    const name = String(body.name || "")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 48);
    const rawPhone = String(body.phone || "").trim().slice(0, 24);
    const phoneDigits = normalizePhoneDigits(rawPhone);
    const password = String(body.password || "");
    const dp = sanitizeSlotDp(body.dp);

    if (!/^[A-Za-z0-9_-]{4,24}$/.test(poppoId)) {
      res.status(400).json({
        success: false,
        message: "Enter a valid Poppo ID (4–24 letters or numbers).",
      });
      return;
    }
    if (name.length < 2) {
      res.status(400).json({
        success: false,
        message: "Enter a display name (at least 2 characters).",
      });
      return;
    }
    if (phoneDigits.length < 10 || phoneDigits.length > 15 || !/^[+\d\s()-]+$/.test(rawPhone)) {
      res.status(400).json({
        success: false,
        message: "Enter a valid phone number (10–15 digits).",
      });
      return;
    }
    if (password.length < 4 || password.length > 64) {
      res.status(400).json({
        success: false,
        message: "Set a password / PIN (at least 4 characters).",
      });
      return;
    }

    if (slotData.profiles.some((p) => normalizePoppoIdKey(p.poppoId) === normalizePoppoIdKey(poppoId))) {
      res.status(409).json({
        success: false,
        message: `Poppo ID ${poppoId} already exists.`,
      });
      return;
    }
    if (slotData.profiles.some((p) => phonesMatch(p.phone, rawPhone))) {
      res.status(409).json({
        success: false,
        message: "This phone number is already linked to another player.",
      });
      return;
    }
    if (slotData.profiles.some((p) => normalizeNameKey(p.name) === normalizeNameKey(name))) {
      res.status(409).json({
        success: false,
        message: "This display name is already taken by another player.",
      });
      return;
    }

    const credits = Number.isFinite(Number(body.credits))
      ? Math.max(0, Math.round(Number(body.credits)))
      : 0;
    const poppoCoins = Number.isFinite(Number(body.poppoCoins))
      ? Math.max(0, Math.round(Number(body.poppoCoins)))
      : 0;

    const nowIso = new Date().toISOString();
    const created: SlotPlayerProfile = {
      poppoId,
      name,
      phone: rawPhone,
      dp,
      passwordHash: hashPassword(password),
      credits,
      poppoCoins,
      totalSpins: 0,
      totalWonCredits: 0,
      biggestWin: 0,
      lastDailyClaimIso: nowIso,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
      sheetSynced: false,
    };

    clearAdminDeletionTombstone(db, "profiles", created.poppoId);
    slotData.profiles.unshift(created);
    saveDatabase(db);
    broadcastPortalUpdate(db);
    const syncRes = await pushFullStateToSheetNow(db);

    res.json({
      success: true,
      message: syncRes.ok
        ? `Player ${created.name} (${created.poppoId}) created & synced to Google Sheet.`
        : `Player ${created.name} (${created.poppoId}) created (Sheet sync queued).`,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.delete("/api/admin/slot/player/:poppoId", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const slotData = getSlotSlice(db);
    const rawId = String(req.params.poppoId || "").trim();
    const key = normalizePoppoIdKey(rawId);
    const target = slotData.profiles.find((p) => normalizePoppoIdKey(p.poppoId) === key);

    if (!target) {
      res.status(404).json({ success: false, message: "Player profile not found." });
      return;
    }

    slotData.profiles = slotData.profiles.filter(
      (p) => normalizePoppoIdKey(p.poppoId) !== key
    );
    slotData.rankingHistory = slotData.rankingHistory.filter(
      (entry) => normalizePoppoIdKey(entry.poppoId) !== key
    );

    markAdminDeletionTombstone(db, "profiles", target.poppoId);
    saveDatabase(db);
    broadcastPortalUpdate(db);
    const syncRes = await pushFullStateToSheetNow(db);

    res.json({
      success: true,
      message: syncRes.ok
        ? `Player ${target.name} (${target.poppoId}) deleted permanently from Admin & Google Sheet.`
        : `Player ${target.name} (${target.poppoId}) deleted (Sheet sync queued).`,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/slot/archive-top3", requireAdminAuth, async (_req, res) => {
    const db = ensureDatabase();
    const slotData = getSlotSlice(db);
    pruneSlotRankingHistoryInPlace(slotData);

    const todayIst = getIstDateKey();
    const archivedCount = snapshotTop3ArchiveForDay(slotData, todayIst, true);
    if (archivedCount === 0) {
      res.status(400).json({
        success: false,
        message: "No active players on today's leaderboard to snapshot into Top 3 archive yet.",
      });
      return;
    }

    saveDatabase(db);
    broadcastPortalUpdate(db);
    await pushFullStateToSheetNow(db);

    res.json({
      success: true,
      archivedCount,
      message: `Saved Top ${archivedCount} leaderboard snapshot for ${todayIst} (status: PENDING manual Coin payout) & synced to Sheet.`,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/slot/archive-top3/pay", requireAdminAuth, (_req, res) => {
    res.status(410).json({
      success: false,
      message: "Daily Top-3 free coin payouts are closed. Games now run on Udan Coins from Wallet.",
    });
  });

  app.post("/api/admin/slot/sync-sheet", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const slotData = getSlotSlice(db);
    const requestedUrl = String((req.body as { webhookUrl?: string })?.webhookUrl || "").trim();
    const webhookUrl = requestedUrl || getEffectiveSheetWebhookUrl(db);

    if (!webhookUrl) {
      res.status(400).json({
        success: false,
        message: "Please enter and save your Google Apps Script Web App URL first.",
      });
      return;
    }
    if (!isValidAppsScriptWebhookUrl(webhookUrl)) {
      res.status(400).json({
        success: false,
        message: "Webhook URL must be a valid https://script.google.com/macros/s/.../exec URL.",
      });
      return;
    }

    db.config.GOOGLE_SHEET_WEBHOOK_URL = webhookUrl;

    const pingRes = await forwardToGoogleSheetWebhook(webhookUrl, { action: "ping" });
    if (!pingRes.ok) {
      res.status(502).json({
        success: false,
        message: pingRes.error || "Could not connect to Google Sheet Apps Script.",
      });
      return;
    }

    let syncedProfiles = 0;
    for (const p of slotData.profiles) {
      const r = await forwardToGoogleSheetWebhook(webhookUrl, {
        action: "upsertSlotProfile",
        profile: serializeSlotProfileForSheet(p),
      });
      if (r.ok) {
        p.sheetSynced = true;
        syncedProfiles++;
      }
    }

    let syncedRedemptions = 0;
    for (const rd of slotData.redemptions) {
      const r = await forwardToGoogleSheetWebhook(webhookUrl, {
        action: "submitSlotRedemption",
        redemption: rd,
      });
      if (r.ok) {
        rd.sheetSynced = true;
        syncedRedemptions++;
      }
    }

    await forwardToGoogleSheetWebhook(webhookUrl, {
      action: "pruneSlotRankingHistory",
      istDayKey: getIstDateKey(),
    });

    saveDatabase(db);
    res.json({
      success: true,
      message: `Sheet synced: ${syncedProfiles} permanent profile(s), ${syncedRedemptions} redemption(s), and Daily 12:00 AM IST ranking table verified.`,
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/slot/mark-sheet-synced", requireAdminAuth, (req, res) => {
    const db = ensureDatabase();
    const slotData = getSlotSlice(db);
    const rawId = String((req.body as { spreadsheetId?: string })?.spreadsheetId || "").trim();
    if (rawId && /^[a-zA-Z0-9-_]{20,80}$/.test(rawId)) {
      db.config.GOOGLE_SHEET_ID = rawId;
    }
    for (const p of slotData.profiles) {
      p.sheetSynced = true;
    }
    for (const rd of slotData.redemptions) {
      rd.sheetSynced = true;
    }
    for (const fb of db.feedback) {
      fb.sheet_synced = true;
      fb.sheet_sync_error = undefined;
    }
    recordSheetSyncSnapshot(db, true);
    saveDatabase(db);
    res.json({
      success: true,
      message: "Google Sheet sync recorded across all 8 primary tabs.",
      adminData: buildAdminDashboardData(db),
    });
  });

  app.post("/api/admin/sheet/connect", requireAdminAuth, async (req, res) => {
    const db = ensureDatabase();
    const candidate = String((req.body as { webhookUrl?: string })?.webhookUrl || "").trim();
    if (!candidate) {
      db.config.GOOGLE_SHEET_WEBHOOK_URL = "";
      saveDatabase(db);
      res.json({
        success: true,
        message: "20-second Apps Script webhook disconnected.",
        adminData: buildAdminDashboardData(db),
      });
      return;
    }
    if (!isValidAppsScriptWebhookUrl(candidate)) {
      res.status(400).json({
        success: false,
        message:
          "Please paste a valid deployed Apps Script Web App URL starting with https://script.google.com/macros/s/ and ending with /exec",
      });
      return;
    }

    const pingRes = await forwardToGoogleSheetWebhook(candidate, { action: "ping" });
    if (!pingRes.ok) {
      res.status(502).json({
        success: false,
        message: pingRes.error || "Could not verify your Google Sheet Apps Script Web App URL.",
      });
      return;
    }

    db.config.GOOGLE_SHEET_WEBHOOK_URL = candidate;
    saveDatabase(db);

    const syncRes = await runBidirectionalSheetSync();
    const freshDb = ensureDatabase();
    broadcastPortalUpdate(freshDb);
    res.json({
      success: true,
      message: syncRes.ok
        ? `24/7 Server Auto-Sync activated (every 20 seconds)! All 8 tabs synced (${syncRes.pulledChanges} Sheet update(s) applied).`
        : `Connected webhook (initial sync warning: ${syncRes.error || "retrying in 20s"}).`,
      adminData: buildAdminDashboardData(freshDb),
    });
  });

  app.post("/api/admin/sheet/sync-now", requireAdminAuth, async (_req, res) => {
    const db = ensureDatabase();
    if (!getEffectiveSheetWebhookUrl(db)) {
      res.status(400).json({
        success: false,
        message: "Paste and connect your deployed Apps Script /exec URL first to enable 24/7 server 20s sync.",
      });
      return;
    }
    const syncRes = await runBidirectionalSheetSync();
    const freshDb = ensureDatabase();
    if (!syncRes.ok) {
      res.status(502).json({
        success: false,
        message: syncRes.error || "Sheet sync failed.",
      });
      return;
    }
    broadcastPortalUpdate(freshDb);
    res.json({
      success: true,
      message: `All 8 Google Sheet tabs synced live (${syncRes.pulledChanges} change(s) pulled from Sheet).`,
      adminData: buildAdminDashboardData(freshDb),
    });
  });

  app.post("/api/admin/sheet/apply-pull", requireAdminAuth, (req, res) => {
    const db = ensureDatabase();
    const slotData = getSlotSlice(db);
    pruneSlotRankingHistoryInPlace(slotData);

    const body = (req.body || {}) as {
      spreadsheetId?: string;
      pulled?: Record<string, unknown>;
    };
    const rawId = String(body.spreadsheetId || "").trim();
    if (rawId && /^[a-zA-Z0-9-_]{20,80}$/.test(rawId)) {
      db.config.GOOGLE_SHEET_ID = rawId;
    }
    const pulledChanges =
      body.pulled && typeof body.pulled === "object"
        ? applyPulledSheetState(db, body.pulled)
        : 0;
    for (const p of slotData.profiles) p.sheetSynced = true;
    for (const rd of slotData.redemptions) rd.sheetSynced = true;
    for (const fb of db.feedback) {
      fb.sheet_synced = true;
      fb.sheet_sync_error = undefined;
    }
    saveDatabase(db);
    if (pulledChanges > 0) {
      broadcastPortalUpdate(db);
    }
    const nowMs = Date.now();
    sheetSyncState.lastSyncAtIso = new Date(nowMs).toISOString();
    sheetSyncState.lastPulledChanges = pulledChanges;
    res.json({
      success: true,
      pulledChanges,
      message:
        pulledChanges > 0
          ? `Synced 8 tabs & applied ${pulledChanges} update(s) from Google Sheet.`
          : "All 8 Google Sheet tabs synced cleanly.",
      adminData: buildAdminDashboardData(db),
    });
  });

  /* ======================== LIVE CREATOR DASHBOARD & PREVIOUS RECORDS SHEETS ======================== */

  const DEFAULT_CREATOR_DASHBOARD_URL =
    "https://script.google.com/macros/s/AKfycbzRarbICihaKIDgxBczSBR6lXs2OkR1XQXUqTbnWkoOC7qSjxmBV-CfWkUg6MZkFYtYLw/exec";
  const DEFAULT_PREVIOUS_RECORDS_SHEET_ID = "1tE2WmPXH4askXayn2oIADMns8glObUt58Nqkd7iKm54";
  const FALLBACK_TASK_CSV_PATH = path.resolve(
    process.cwd(),
    "public",
    "assets",
    "aistudio",
    "__________________517b0b9d"
  );

  const MONTH_LOOKUP: Record<string, { num: number; short: string; full: string }> = {
    jan: { num: 1, short: "Jan", full: "January" },
    january: { num: 1, short: "Jan", full: "January" },
    feb: { num: 2, short: "Feb", full: "February" },
    february: { num: 2, short: "Feb", full: "February" },
    mar: { num: 3, short: "Mar", full: "March" },
    march: { num: 3, short: "Mar", full: "March" },
    apr: { num: 4, short: "Apr", full: "April" },
    april: { num: 4, short: "Apr", full: "April" },
    may: { num: 5, short: "May", full: "May" },
    jun: { num: 6, short: "Jun", full: "June" },
    june: { num: 6, short: "Jun", full: "June" },
    jul: { num: 7, short: "Jul", full: "July" },
    july: { num: 7, short: "Jul", full: "July" },
    aug: { num: 8, short: "Aug", full: "August" },
    august: { num: 8, short: "Aug", full: "August" },
    sep: { num: 9, short: "Sep", full: "September" },
    sept: { num: 9, short: "Sep", full: "September" },
    september: { num: 9, short: "Sep", full: "September" },
    oct: { num: 10, short: "Oct", full: "October" },
    october: { num: 10, short: "Oct", full: "October" },
    nov: { num: 11, short: "Nov", full: "November" },
    november: { num: 11, short: "Nov", full: "November" },
    dec: { num: 12, short: "Dec", full: "December" },
    december: { num: 12, short: "Dec", full: "December" },
  };

  function parseRfc4180Csv(text: string): string[][] {
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentField = "";
    let inQuotes = false;

    const clean = text.replace(/^\uFEFF/, "");
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"') {
          if (clean[i + 1] === '"') {
            currentField += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          currentField += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        currentRow.push(currentField.trim());
        currentField = "";
      } else if (ch === "\r" || ch === "\n") {
        if (ch === "\r" && clean[i + 1] === "\n") i++;
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = "";
      } else {
        currentField += ch;
      }
    }
    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
    return rows;
  }

  function normalizeCsvHeader(raw: string): string {
    return raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  function parseNumericAmount(raw: string): number {
    const cleaned = String(raw || "").replace(/[^0-9.-]/g, "");
    const num = Number(cleaned);
    return Number.isFinite(num) ? Math.max(0, num) : 0;
  }

  function formatDisplayInr(raw: string): string {
    const trimmed = String(raw || "").trim();
    if (!trimmed) return "₹0";
    if (trimmed.startsWith("₹")) return trimmed;
    const withoutRs = trimmed.replace(/^rs\.?\s*/i, "");
    return `₹${withoutRs}`;
  }

  function extractStrictGoogleSheetId(input: string | undefined, fallbackId: string): string {
    const raw = String(input || "").trim();
    if (!raw) return fallbackId;
    const urlMatch = raw.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,80})/);
    if (urlMatch && urlMatch[1]) return urlMatch[1];
    if (/^[a-zA-Z0-9_-]{20,80}$/.test(raw)) return raw;
    return fallbackId;
  }

  function validateAllowedAppsScriptUrl(rawUrl: string | undefined): string | null {
    const trimmed = String(rawUrl || "").trim();
    if (!trimmed) return null;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:") return null;
      if (parsed.hostname !== "script.google.com") return null;
      if (!parsed.pathname.startsWith("/macros/s/")) return null;
      return `${parsed.origin}${parsed.pathname}`;
    } catch {
      return null;
    }
  }

  function parseTabMonthYear(name: string): { year: number; month: number; label: string } | null {
    const match = name.trim().match(/^([a-zA-Z]+)\s*[-_/]?\s*(\d{2,4})$/);
    if (!match) return null;
    const monthInfo = MONTH_LOOKUP[match[1].toLowerCase()];
    if (!monthInfo) return null;
    let year = Number(match[2]);
    if (!Number.isFinite(year)) return null;
    if (year < 100) year += 2000;
    if (year < 2020 || year > 2100) return null;
    return {
      year,
      month: monthInfo.num,
      label: `${monthInfo.full} ${year}`,
    };
  }

  interface CachedSheetTab {
    name: string;
    label: string;
    gid: string;
    year: number;
    month: number;
  }

  interface ParsedMonthlyRow {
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
    tabName: string;
    gid: string;
    lastUpdate: string;
  }

  interface ParsedTaskRow {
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

  const sheetTabsCache = new Map<
    string,
    { expiresAt: number; tabs: CachedSheetTab[]; totalTabsInSheet: number; syncedAt: string }
  >();
  const sheetCsvRowsCache = new Map<string, { expiresAt: number; rows: ParsedMonthlyRow[] }>();
  const creatorDashboardCache = new Map<string, { expiresAt: number; payload: unknown }>();

  async function discoverMonthlySheetTabs(
    sheetId: string,
    forceRefresh = false
  ): Promise<{ tabs: CachedSheetTab[]; totalTabsInSheet: number; syncedAt: string }> {
    const now = Date.now();
    const cached = sheetTabsCache.get(sheetId);
    if (!forceRefresh && cached && cached.expiresAt > now) {
      return cached;
    }

    const htmlViewUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/htmlview`;
    const response = await fetch(htmlViewUrl, {
      headers: { "User-Agent": "TeamUdanPortal/1.0" },
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      throw new Error(`Unable to read monthly records sheet (${response.status})`);
    }
    const html = await response.text();
    const regex = /items\.push\(\{name:\s*"([^"]+)",\s*pageUrl:\s*"[^"]+",\s*gid:\s*"(\d+)"/g;
    const rawTabs: { name: string; gid: string; index: number }[] = [];
    const seenGids = new Set<string>();
    let match: RegExpExecArray | null;
    while ((match = regex.exec(html)) !== null) {
      const tabName = match[1].replace(/\\u([0-9a-fA-F]{4})/g, (_m, hex) =>
        String.fromCharCode(parseInt(hex, 16))
      );
      const gid = match[2];
      if (!seenGids.has(gid)) {
        seenGids.add(gid);
        rawTabs.push({ name: tabName.trim(), gid, index: rawTabs.length });
      }
    }

    const oct2025Index = rawTabs.findIndex((t) => {
      const parsed = parseTabMonthYear(t.name);
      return parsed !== null && parsed.year === 2025 && parsed.month === 10;
    });

    const filtered: CachedSheetTab[] = [];
    for (const tab of rawTabs) {
      const parsed = parseTabMonthYear(tab.name);
      if (parsed) {
        const isOct2025OrLater = parsed.year > 2025 || (parsed.year === 2025 && parsed.month >= 10);
        if (isOct2025OrLater) {
          filtered.push({
            name: tab.name,
            label: parsed.label,
            gid: tab.gid,
            year: parsed.year,
            month: parsed.month,
          });
        }
      } else if (oct2025Index > 0 && tab.index < oct2025Index) {
        filtered.push({
          name: tab.name,
          label: tab.name,
          gid: tab.gid,
          year: 2099,
          month: 12 - Math.min(11, tab.index),
        });
      }
    }

    filtered.sort((a, b) => b.year * 100 + b.month - (a.year * 100 + a.month));

    const result = {
      expiresAt: now + 60_000,
      tabs: filtered,
      totalTabsInSheet: rawTabs.length,
      syncedAt: new Date(now).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Kolkata",
      }),
    };
    sheetTabsCache.set(sheetId, result);
    return result;
  }

  function mapCsvToMonthlyRows(csvText: string, tab: CachedSheetTab): ParsedMonthlyRow[] {
    const grid = parseRfc4180Csv(csvText);
    if (grid.length < 2) return [];
    const headers = grid[0].map(normalizeCsvHeader);

    const findCol = (candidates: string[], fallbackIdx: number): number => {
      for (const c of candidates) {
        const idx = headers.findIndex((h) => h === c || h.includes(c));
        if (idx >= 0) return idx;
      }
      return fallbackIdx;
    };

    const idxName = findCol(["hostname", "name"], 0);
    const idxId = findCol(["userid", "hostid", "poppoid", "id"], 1);
    const idxLive = findCol(["totalliveduration", "liveduration", "livetime"], 2);
    const idxGift = findCol(["totalgiftreceived", "giftreceived", "gift"], 3);
    const idxGame = findCol(["totalgametipsguardian", "gametips", "guardian"], 4);
    const idxPlatform = findCol(["totalplatformreward", "platformreward", "reward"], 5);
    const idxPoints = findCol(["totalreceivedpoints", "receivedpoints", "points"], 6);
    const idxInr = findCol(["totalinrearned", "inrearned", "inr"], 7);
    const idxMonth = findCol(["monthdetails", "incomemoth", "incomemonth", "month"], 8);
    const idxUpdate = findCol(["lastupdate", "updated"], 9);

    const records: ParsedMonthlyRow[] = [];
    for (let r = 1; r < grid.length; r++) {
      const row = grid[r];
      const userId = String(row[idxId] || "").trim();
      if (!userId) continue;
      const inrRaw = String(row[idxInr] || "").trim();
      const pointsRaw = String(row[idxPoints] || "0").trim();
      const monthRaw = String(row[idxMonth] || "").trim() || tab.label;
      records.push({
        hostName: String(row[idxName] || "").trim() || "Creator",
        userId,
        totalLiveDuration: String(row[idxLive] || "0:00:00").trim() || "0:00:00",
        totalGiftReceived: String(row[idxGift] || "0").trim() || "0",
        totalGameTipsGuardian: String(row[idxGame] || "0").trim() || "0",
        totalPlatformReward: String(row[idxPlatform] || "0").trim() || "0",
        totalReceivedPoints: pointsRaw || "0",
        totalINREarned: formatDisplayInr(inrRaw),
        inrNumeric: parseNumericAmount(inrRaw),
        pointsNumeric: parseNumericAmount(pointsRaw),
        month: monthRaw,
        tabName: tab.name,
        gid: tab.gid,
        lastUpdate: String(row[idxUpdate] || "").trim(),
      });
    }
    return records;
  }

  async function fetchMonthlyTabRows(
    sheetId: string,
    tab: CachedSheetTab,
    forceRefresh = false
  ): Promise<ParsedMonthlyRow[]> {
    const cacheKey = `${sheetId}:${tab.gid}`;
    const now = Date.now();
    const cached = sheetCsvRowsCache.get(cacheKey);
    if (!forceRefresh && cached && cached.expiresAt > now) {
      return cached.rows;
    }

    const csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${tab.gid}`;
    const response = await fetch(csvUrl, {
      headers: { "User-Agent": "TeamUdanPortal/1.0" },
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      throw new Error(`Unable to fetch tab ${tab.name} (${response.status})`);
    }
    const csvText = await response.text();
    const rows = mapCsvToMonthlyRows(csvText, tab);
    sheetCsvRowsCache.set(cacheKey, { expiresAt: now + 90_000, rows });
    return rows;
  }

  function lookupTaskInCsvText(csvText: string, hostId: string): ParsedTaskRow | null {
    const grid = parseRfc4180Csv(csvText);
    if (grid.length < 2) return null;
    const headers = grid[0].map(normalizeCsvHeader);
    const findCol = (candidates: string[], fallbackIdx: number): number => {
      for (const c of candidates) {
        const idx = headers.findIndex((h) => h === c || h.includes(c));
        if (idx >= 0) return idx;
      }
      return fallbackIdx;
    };

    const idxName = findCol(["hostname", "name"], 0);
    const idxId = findCol(["userid", "hostid", "poppoid"], 1);
    const idxGift6 = findCol(["last6daygifting", "6daygifting"], 2);
    const idxLive6 = findCol(["last6daylivetime", "6daylivetime"], 3);
    const idxTask = findCol(["tomorrowtask"], 4);
    const idxTaskHour = findCol(["taskhour"], 5);
    const idxNext = findCol(["fornexttask", "nexttask"], 6);
    const idxRank = findCol(["currentrankinagency", "currentrank", "rank"], 7);
    const idxDate = findCol(["taskdate", "date"], 8);
    const idxUpdate = findCol(["lastupdatetime", "lastupdate"], 9);

    const target = hostId.trim().toLowerCase();
    for (let r = 1; r < grid.length; r++) {
      const row = grid[r];
      const uid = String(row[idxId] || "").trim();
      if (uid.toLowerCase() === target) {
        return {
          hostName: String(row[idxName] || "").trim() || "Host",
          userId: uid,
          last6DayGifting: String(row[idxGift6] || "0").trim() || "0",
          last6DayLiveTime: String(row[idxLive6] || "0:00:00").trim() || "0:00:00",
          tomorrowTask: String(row[idxTask] || "---").trim() || "---",
          taskHour: String(row[idxTaskHour] || "---").trim() || "---",
          forNextTask: String(row[idxNext] || "0").trim() || "0",
          currentRank: String(row[idxRank] || "").trim(),
          taskDate: String(row[idxDate] || "").trim(),
          lastUpdate: String(row[idxUpdate] || "").trim(),
        };
      }
    }
    return null;
  }

  function lookupTaskInBundledFallback(hostId: string): ParsedTaskRow | null {
    try {
      if (!fs.existsSync(FALLBACK_TASK_CSV_PATH)) return null;
      const csvText = fs.readFileSync(FALLBACK_TASK_CSV_PATH, "utf8");
      return lookupTaskInCsvText(csvText, hostId);
    } catch {
      return null;
    }
  }

  app.get("/api/creator-dashboard", async (req, res) => {
    const rawHostId = String(req.query.hostId || "").trim();
    if (!rawHostId || !/^[a-zA-Z0-9_-]{1,32}$/.test(rawHostId)) {
      res.status(400).json({
        success: false,
        message: "Please enter a valid numeric Host ID (User ID).",
      });
      return;
    }

    const forceRefresh = req.query.refresh === "1";
    const db = ensureDatabase();
    const configuredUrl = String(db.config.CREATOR_DASHBOARD_SOURCE_URL || "").trim();
    const effectiveSource = configuredUrl || DEFAULT_CREATOR_DASHBOARD_URL;
    const cacheKey = `${effectiveSource}::${rawHostId.toLowerCase()}`;
    const now = Date.now();

    const cached = creatorDashboardCache.get(cacheKey);
    if (!forceRefresh && cached && cached.expiresAt > now) {
      res.json(cached.payload);
      return;
    }

    const formattedNow = new Date(now).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    });

    try {
      const safeAppsScriptUrl = validateAllowedAppsScriptUrl(effectiveSource);
      let tomorrowTask: ParsedTaskRow | null = null;
      let currentMonth: ParsedMonthlyRow[] = [];
      let generatedAt = formattedNow;
      let sourceKind: "live" | "fallback" = "live";

      if (safeAppsScriptUrl) {
        const upstreamRes = await fetch(
          `${safeAppsScriptUrl}?userId=${encodeURIComponent(rawHostId)}`,
          {
            headers: { "User-Agent": "TeamUdanPortal/1.0" },
            signal: AbortSignal.timeout(12000),
          }
        );
        if (!upstreamRes.ok) {
          throw new Error(`Dashboard service returned ${upstreamRes.status}`);
        }
        const json = (await upstreamRes.json()) as {
          success?: boolean;
          userId?: string;
          task?: Record<string, unknown> | null;
          monthly?: Record<string, unknown>[];
          generatedAt?: string;
          message?: string;
        };

        if (json.generatedAt) generatedAt = String(json.generatedAt);
        if (json.task && typeof json.task === "object") {
          tomorrowTask = {
            hostName: String(json.task.hostName || "").trim() || "Host",
            userId: String(json.task.userId || rawHostId).trim(),
            last6DayGifting: String(json.task.last6DayGifting ?? "0").trim(),
            last6DayLiveTime: String(json.task.last6DayLiveTime ?? "0:00:00").trim(),
            tomorrowTask: String(json.task.tomorrowTask ?? "---").trim(),
            taskHour: String(json.task.taskHour ?? "---").trim(),
            forNextTask: String(json.task.forNextTask ?? "0").trim(),
            currentRank: String(json.task.currentRank ?? "").trim(),
            taskDate: String(json.task.taskDate ?? "").trim(),
            lastUpdate: String(json.task.lastUpdate ?? "").trim(),
          };
        }
        if (Array.isArray(json.monthly)) {
          currentMonth = json.monthly.map((m) => {
            const inrRaw = String(m.totalINREarned ?? "0").trim();
            const ptsRaw = String(m.totalReceivedPoints ?? "0").trim();
            return {
              hostName: String(m.hostName || "").trim() || tomorrowTask?.hostName || "Host",
              userId: String(m.userId || rawHostId).trim(),
              totalLiveDuration: String(m.totalLiveDuration ?? "0:00:00").trim(),
              totalGiftReceived: String(m.totalGiftReceived ?? "0").trim(),
              totalGameTipsGuardian: String(m.totalGameTipsGuardian ?? "0").trim(),
              totalPlatformReward: String(m.totalPlatformReward ?? "0").trim(),
              totalReceivedPoints: ptsRaw,
              totalINREarned: formatDisplayInr(inrRaw),
              inrNumeric: parseNumericAmount(inrRaw),
              pointsNumeric: parseNumericAmount(ptsRaw),
              month: String(m.month || "Current Month").trim(),
              tabName: "Current Month",
              gid: "",
              lastUpdate: String(m.lastUpdate || "").trim(),
            };
          });
        }
      } else {
        // Support direct 2-tab Google Sheet URL if configured in Admin
        const sheetIdMatch = effectiveSource.match(
          /docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,80})/
        );
        if (!sheetIdMatch || !sheetIdMatch[1]) {
          throw new Error("Invalid Creator Dashboard Google Sheet / Apps Script URL.");
        }
        const sheetId = sheetIdMatch[1];
        const htmlRes = await fetch(`https://docs.google.com/spreadsheets/d/${sheetId}/htmlview`, {
          headers: { "User-Agent": "TeamUdanPortal/1.0" },
          signal: AbortSignal.timeout(12000),
        });
        if (!htmlRes.ok) throw new Error(`Unable to open dashboard sheet (${htmlRes.status})`);
        const html = await htmlRes.text();
        const tabRegex = /items\.push\(\{name:\s*"([^"]+)",\s*pageUrl:\s*"[^"]+",\s*gid:\s*"(\d+)"/g;
        const foundTabs: { name: string; gid: string }[] = [];
        let m: RegExpExecArray | null;
        while ((m = tabRegex.exec(html)) !== null) {
          foundTabs.push({ name: m[1], gid: m[2] });
        }
        if (foundTabs[0]) {
          const t1Res = await fetch(
            `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${foundTabs[0].gid}`,
            { signal: AbortSignal.timeout(12000) }
          );
          if (t1Res.ok) {
            tomorrowTask = lookupTaskInCsvText(await t1Res.text(), rawHostId);
          }
        }
        if (foundTabs[1]) {
          const t2Res = await fetch(
            `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${foundTabs[1].gid}`,
            { signal: AbortSignal.timeout(12000) }
          );
          if (t2Res.ok) {
            const tabObj: CachedSheetTab = {
              name: foundTabs[1].name,
              label: foundTabs[1].name,
              gid: foundTabs[1].gid,
              year: new Date().getFullYear(),
              month: new Date().getMonth() + 1,
            };
            const rows = mapCsvToMonthlyRows(await t2Res.text(), tabObj);
            currentMonth = rows.filter(
              (r) => r.userId.toLowerCase() === rawHostId.toLowerCase()
            );
          }
        }
      }

      const found = Boolean(tomorrowTask || currentMonth.length > 0);
      const hostName =
        tomorrowTask?.hostName || currentMonth[0]?.hostName || "";

      const payload = {
        success: true,
        found,
        hostId: rawHostId,
        hostName,
        tomorrowTask,
        currentMonth,
        generatedAt,
        source: sourceKind,
        message: found ? undefined : `No active dashboard record found for Host ID ${rawHostId}.`,
      };
      creatorDashboardCache.set(cacheKey, { expiresAt: now + 45_000, payload });
      res.json(payload);
    } catch {
      const fallbackTask = lookupTaskInBundledFallback(rawHostId);
      const found = Boolean(fallbackTask);
      res.json({
        success: true,
        found,
        hostId: rawHostId,
        hostName: fallbackTask?.hostName || "",
        tomorrowTask: fallbackTask,
        currentMonth: [],
        generatedAt: formattedNow,
        source: "fallback",
        message: found
          ? "Showing cached task snapshot while live data reconnects."
          : `No active dashboard record found for Host ID ${rawHostId}.`,
      });
    }
  });

  app.get("/api/creator-records/tabs", async (req, res) => {
    const forceRefresh = req.query.refresh === "1";
    const db = ensureDatabase();
    const sheetId = extractStrictGoogleSheetId(
      db.config.PREVIOUS_RECORDS_SHEET_URL,
      DEFAULT_PREVIOUS_RECORDS_SHEET_ID
    );
    try {
      const discovered = await discoverMonthlySheetTabs(sheetId, forceRefresh);
      res.json({
        success: true,
        sheetId,
        tabs: discovered.tabs,
        totalTabsInSheet: discovered.totalTabsInSheet,
        syncedAt: discovered.syncedAt,
      });
    } catch (err) {
      res.status(502).json({
        success: false,
        message:
          err instanceof Error
            ? err.message
            : "Unable to load monthly records right now.",
      });
    }
  });

  app.get("/api/creator-records", async (req, res) => {
    const rawHostId = String(req.query.hostId || "").trim();
    const rawGid = String(req.query.gid || "all").trim();
    const forceRefresh = req.query.refresh === "1";

    if (!rawHostId || !/^[a-zA-Z0-9_-]{1,32}$/.test(rawHostId)) {
      res.status(400).json({
        success: false,
        message: "Please enter a valid Host ID (User ID) to check previous records.",
      });
      return;
    }

    if (rawGid !== "all" && !/^\d{1,15}$/.test(rawGid)) {
      res.status(400).json({
        success: false,
        message: "Invalid month tab identifier.",
      });
      return;
    }

    const db = ensureDatabase();
    const sheetId = extractStrictGoogleSheetId(
      db.config.PREVIOUS_RECORDS_SHEET_URL,
      DEFAULT_PREVIOUS_RECORDS_SHEET_ID
    );

    try {
      const discovered = await discoverMonthlySheetTabs(sheetId, forceRefresh);
      const targetTabs =
        rawGid === "all"
          ? discovered.tabs
          : discovered.tabs.filter((t) => t.gid === rawGid);

      if (targetTabs.length === 0) {
        res.status(404).json({
          success: false,
          message: "Selected month record was not found.",
        });
        return;
      }

      const targetIdLower = rawHostId.toLowerCase();
      const matchedRecords: ParsedMonthlyRow[] = [];

      // Fetch tabs in controlled parallel batches of 5 for fast response & polite upstream load
      const BATCH_SIZE = 5;
      for (let i = 0; i < targetTabs.length; i += BATCH_SIZE) {
        const batch = targetTabs.slice(i, i + BATCH_SIZE);
        const batchResults = await Promise.allSettled(
          batch.map((tab) => fetchMonthlyTabRows(sheetId, tab, forceRefresh))
        );
        for (const result of batchResults) {
          if (result.status !== "fulfilled") continue;
          for (const row of result.value) {
            if (row.userId.toLowerCase() === targetIdLower) {
              matchedRecords.push(row);
            }
          }
        }
      }

      const totalInrNumeric = matchedRecords.reduce((acc, r) => acc + r.inrNumeric, 0);
      const totalPointsNumeric = matchedRecords.reduce((acc, r) => acc + r.pointsNumeric, 0);
      const hostName = matchedRecords[0]?.hostName || "";

      res.json({
        success: true,
        found: matchedRecords.length > 0,
        hostId: rawHostId,
        hostName,
        selectedGid: rawGid,
        tabs: discovered.tabs,
        records: matchedRecords,
        summary: {
          monthsCount: matchedRecords.length,
          totalInrNumeric,
          totalPointsNumeric,
          latestMonth: matchedRecords[0]?.month || "",
        },
        syncedAt: discovered.syncedAt,
        message:
          matchedRecords.length > 0
            ? undefined
            : `No earning records found for Host ID ${rawHostId} in ${
                rawGid === "all" ? "October 2025 – Present" : targetTabs[0].label
              }.`,
      });
    } catch (err) {
      res.status(502).json({
        success: false,
        message:
          err instanceof Error
            ? err.message
            : "Could not load monthly records right now.",
      });
    }
  });

  // Serve optimized static WebP images with 1-year immutable browser caching in BOTH dev and production
  const publicImagesDir = path.resolve(process.cwd(), "public", "images");
  if (fs.existsSync(publicImagesDir)) {
    app.use(
      "/images",
      express.static(publicImagesDir, {
        maxAge: "365d",
        immutable: true,
        etag: true,
      })
    );
  }

  // Backward-compatible redirect if any cached client or Sheet config still requests legacy /src/assets/images/*.jpg
  const LEGACY_IMAGE_REDIRECTS: Record<string, string> = {
    "udan_brand_emblem_1795407801796.jpg": "/images/udan_brand_emblem.webp",
    "hero_broadcast_studio_1795407807913.jpg": "/images/hero_broadcast_studio.webp",
    "creator_academy_setup_1795407802742.jpg": "/images/creator_academy_setup.webp",
    "gallery_music_livestream_1795418276308.jpg": "/images/gallery_music_livestream.webp",
    "gallery_pk_battle_stage_1795418273312.jpg": "/images/gallery_pk_battle_stage.webp",
    "gallery_mobile_creator_1795418275021.jpg": "/images/gallery_mobile_creator.webp",
    "gallery_podcast_lounge_1795418275876.jpg": "/images/gallery_podcast_lounge.webp",
    "bg_bioluminescent_reef_1796123189168.jpg": "/images/bg_bioluminescent_reef.webp",
    "sym_koi_wild_3d_1796123190446.jpg": "/images/sym_koi_wild.webp",
    "sym_whale_3d_1796123191012.jpg": "/images/sym_whale.webp",
    "sym_pearl_clam_3d_1796123192857.jpg": "/images/sym_pearl_clam.webp",
    "sym_seahorse_3d_1796123195411.jpg": "/images/sym_seahorse.webp",
    "sym_marlin_3d_1796123194282.jpg": "/images/sym_marlin.webp",
  };
  app.get("/src/assets/images/:file", (req, res, next) => {
    const mapped = LEGACY_IMAGE_REDIRECTS[String(req.params.file || "")];
    if (mapped) {
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.redirect(301, mapped);
      return;
    }
    next();
  });

  if (process.env.NODE_ENV !== "production") {
    // Vite 8 still serves /@vite/client with a hardcoded port-24678 WebSocket
    // even when hmr/ws are disabled in middlewareMode. Provide a clean,
    // WebSocket-free ESM client exporting all required runtime helpers so CSS
    // injection and module hot-context calls work with zero WebSocket errors.
    const NO_WS_VITE_CLIENT = `
const sheetsMap = new Map();

export function updateStyle(id, content) {
  if (typeof document === "undefined") return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}

export function injectQuery(url, queryToInject) {
  if (!queryToInject) return url;
  const sep = url.includes("?") ? "&" : "?";
  return url + sep + queryToInject;
}

export class ErrorOverlay extends (typeof HTMLElement !== "undefined" ? HTMLElement : Object) {}
`;

    app.get("/@vite/client", (_req, res) => {
      res.setHeader("Content-Type", "application/javascript; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.send(NO_WS_VITE_CLIENT);
    });

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(
      "/assets",
      express.static(path.join(distDir, "assets"), {
        maxAge: "365d",
        immutable: true,
      })
    );
    app.use(
      express.static(distDir, {
        maxAge: "7d",
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, "/");
          if (
            normalized.endsWith(".html") ||
            normalized.endsWith("/sw.js") ||
            normalized.endsWith("/registerSW.js") ||
            normalized.endsWith("/manifest.webmanifest") ||
            normalized.includes("/workbox-")
          ) {
            res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
            res.setHeader("Pragma", "no-cache");
            res.setHeader("Expires", "0");
          }
        },
      })
    );
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`TEAM UDAN Live Creator Studio running on http://0.0.0.0:${PORT}`);

    // Start 24/7 Server-Side 20-Second Bidirectional Google Sheet Sync Loop (immediate cold-start hydration)
    void ensureInitialSheetHydrated();

    setInterval(() => {
      const tickDb = ensureDatabase();
      const tickSlot = getSlotSlice(tickDb);
      const rolledOver = pruneSlotRankingHistoryInPlace(tickSlot);

      // Monday 12:00 AM IST Weekly Top 3 auto-clear rollover
      const tickParty = getPartySlice(tickDb);
      const currentWeekKey = getWeeklyLiveRecordMeta(Date.now()).weekStartDateKey;
      let weeklyTopCleared = 0;
      for (const u of tickParty.users) {
        if (
          u.weeklyTopGiftersWeekKey &&
          u.weeklyTopGiftersWeekKey !== currentWeekKey &&
          ((u.weeklyTopGifters?.length || 0) > 0 || u.weeklyTopGiftersWeekKey !== currentWeekKey)
        ) {
          u.weeklyTopGifters = [];
          u.weeklyTopGiftersWeekKey = currentWeekKey;
          u.sheetSynced = false;
          weeklyTopCleared++;
        }
      }

      if (rolledOver > 0 || weeklyTopCleared > 0) {
        saveDatabase(tickDb);
        broadcastPortalUpdate(tickDb);
      }
      if (getEffectiveSheetWebhookUrl(tickDb)) {
        void runBidirectionalSheetSync();
      } else {
        sheetSyncState.nextSyncAtIso = new Date(Date.now() + SHEET_SYNC_INTERVAL_MS).toISOString();
      }
    }, SHEET_SYNC_INTERVAL_MS);
  });
}

startServer();
