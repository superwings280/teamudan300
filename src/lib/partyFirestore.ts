import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import type {
  PartyDirectMessage,
  PartyGiftSendEvent,
  PartyPublicUserCard,
  PartyRechargeOrder,
  PartyRoomSummary,
  PartyUserProfile,
  PartyWithdrawalRequest,
} from "../types/party";
import { calculateAgeFromDob, calculatePartyLevel } from "./partyEngine";
import {
  OperationType,
  firebaseAuth,
  firestoreDb,
  handleFirestoreError,
} from "./firebase";

const VALID_ID_RE = /^[a-zA-Z0-9_\-]+$/;

function clampStr(raw: unknown, maxLen: number, fallback = ""): string {
  const s = String(raw ?? "").trim();
  if (!s) return fallback;
  return s.slice(0, maxLen);
}

function clampDp(raw: unknown, fallback = "avatar:champagne-crown"): string {
  const s = String(raw ?? "").trim();
  if (!s || s.length > 220000) return fallback;
  return s;
}

function sanitizeIdArray(raw: unknown, maxItems: number): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const clean = clampStr(item, 24);
    if (!clean || !VALID_ID_RE.test(clean)) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function normalizeSearchToPartyIdCandidates(rawQuery: string): string[] {
  const trimmed = String(rawQuery || "").trim();
  if (!trimmed) return [];
  const candidates: string[] = [];
  const add = (id: string) => {
    const clean = id.trim();
    if (
      clean.length >= 3 &&
      clean.length <= 24 &&
      VALID_ID_RE.test(clean) &&
      !candidates.includes(clean)
    ) {
      candidates.push(clean);
    }
  };

  // Direct match e.g. TP-501001 or tp-501001
  const strippedPrefix = trimmed.replace(/^[#@]+/, "").replace(/\s+/g, "-");
  if (/^tp-\d+$/i.test(strippedPrefix)) {
    add(`TP-${strippedPrefix.slice(3)}`);
  }
  const alnum = trimmed.replace(/[^a-zA-Z0-9]/g, "");
  if (/^tp\d+$/i.test(alnum)) {
    add(`TP-${alnum.slice(2)}`);
  } else if (/^\d{4,12}$/.test(alnum)) {
    add(`TP-${alnum}`);
  }
  add(strippedPrefix.toUpperCase());
  add(strippedPrefix);
  return candidates.slice(0, 4);
}

async function getReadyVerifiedAuthUser() {
  await firebaseAuth.authStateReady();
  const user = firebaseAuth.currentUser;
  if (!user || !user.uid || !user.emailVerified || !VALID_ID_RE.test(user.uid)) {
    return null;
  }
  return user;
}

/**
 * Persists the signed-in creator's private account doc (`party_users/{uid}`) and
 * PII-free public profile (`party_public_profiles/{partyId}`) to Firestore, skipping no-op writes.
 */
export async function syncPartyUserToFirestore(
  profile: PartyUserProfile
): Promise<{ ok: boolean }> {
  const authUser = await getReadyVerifiedAuthUser();
  if (!authUser) return { ok: false };

  const uid = authUser.uid;
  const partyId = clampStr(profile.partyId, 24);
  if (!VALID_ID_RE.test(partyId) || partyId.length < 3) {
    return { ok: false };
  }

  const levelMeta = calculatePartyLevel(profile.xp || 0);
  const safeName = clampStr(profile.name, 42, partyId);
  const safeGender: "male" | "female" | "other" =
    profile.gender === "female" || profile.gender === "other" ? profile.gender : "male";
  const safeCountry = clampStr(profile.country, 40, "India");
  const safeDp = clampDp(profile.dp);
  const safeBio = clampStr(profile.bio, 160, "");
  const safeBlacklist = sanitizeIdArray(profile.blacklist, 200);
  const safeFollowing = sanitizeIdArray(profile.following, 500);
  const safeFollowers = sanitizeIdArray(profile.followers, 500);

  // 1. Private User Record (party_users/{uid})
  const privatePath = `party_users/${uid}`;
  const privateRef = doc(firestoreDb, "party_users", uid);
  let privateSnap;
  try {
    privateSnap = await getDoc(privateRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, privatePath);
  }

  const privatePayload: Record<string, unknown> = {
    uid,
    partyId,
    email: clampStr(profile.email || authUser.email, 160).toLowerCase(),
    name: safeName,
    gender: safeGender,
    country: safeCountry,
    dp: safeDp,
    bio: safeBio,
    xp: Math.max(0, Math.round(profile.xp || 0)),
    level: Math.max(1, Math.min(120, levelMeta.level)),
    watchMinutesTotal: Math.max(0, Math.round(profile.watchMinutesTotal || 0)),
    liveMinutesTotal: Math.max(0, Math.round(profile.liveMinutesTotal || 0)),
    sharesCount: Math.max(0, Math.round(profile.sharesCount || 0)),
    dailyShareCount: Math.max(0, Math.round(profile.dailyShareCount || 0)),
    privacyAccepted: Boolean(profile.privacyAccepted),
    profileCompleted: Boolean(profile.profileCompleted),
    blacklist: safeBlacklist,
    followingIds: safeFollowing,
    followerIds: safeFollowers,
  };
  if (profile.dob && clampStr(profile.dob, 10)) {
    privatePayload.dob = clampStr(profile.dob, 10);
  }
  if (profile.dailyShareDateKey) {
    privatePayload.dailyShareDateKey = clampStr(profile.dailyShareDateKey, 16);
  }
  if (profile.equippedFrameId) {
    privatePayload.equippedFrameId = clampStr(profile.equippedFrameId, 48);
  }
  if (profile.equippedEntryBadgeId) {
    privatePayload.equippedEntryBadgeId = clampStr(profile.equippedEntryBadgeId, 48);
  }

  if (!privateSnap.exists()) {
    try {
      await setDoc(privateRef, {
        ...privatePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, privatePath);
    }
  } else {
    const cur = privateSnap.data() || {};
    // Union-merge follow arrays so stale server restarts never erase saved Firestore follow IDs
    const curFollowing = sanitizeIdArray(cur.followingIds, 500);
    const curFollowers = sanitizeIdArray(cur.followerIds, 500);
    const mergedFollowing =
      safeFollowing.length > 0 ? safeFollowing : curFollowing;
    const mergedFollowers =
      safeFollowers.length > 0 ? safeFollowers : curFollowers;

    const changed =
      cur.name !== safeName ||
      cur.gender !== safeGender ||
      (cur.dob || "") !== (profile.dob || "") ||
      cur.country !== safeCountry ||
      cur.dp !== safeDp ||
      (cur.bio || "") !== safeBio ||
      Number(cur.xp || 0) !== Number(privatePayload.xp) ||
      Number(cur.level || 1) !== Number(privatePayload.level) ||
      Boolean(cur.profileCompleted) !== Boolean(privatePayload.profileCompleted) ||
      (cur.equippedFrameId || "") !== (profile.equippedFrameId || "") ||
      (cur.equippedEntryBadgeId || "") !== (profile.equippedEntryBadgeId || "") ||
      JSON.stringify(cur.blacklist || []) !== JSON.stringify(safeBlacklist) ||
      JSON.stringify(curFollowing) !== JSON.stringify(mergedFollowing) ||
      JSON.stringify(curFollowers) !== JSON.stringify(mergedFollowers);

    if (changed) {
      try {
        const updatePayload: Record<string, unknown> = {
          name: safeName,
          gender: safeGender,
          dob: clampStr(profile.dob, 10),
          country: safeCountry,
          dp: safeDp,
          bio: safeBio,
          xp: privatePayload.xp,
          level: privatePayload.level,
          watchMinutesTotal: privatePayload.watchMinutesTotal,
          liveMinutesTotal: privatePayload.liveMinutesTotal,
          sharesCount: privatePayload.sharesCount,
          dailyShareDateKey: clampStr(profile.dailyShareDateKey, 16),
          dailyShareCount: privatePayload.dailyShareCount,
          equippedFrameId: clampStr(profile.equippedFrameId, 48),
          equippedEntryBadgeId: clampStr(profile.equippedEntryBadgeId, 48),
          privacyAccepted: Boolean(profile.privacyAccepted),
          profileCompleted: Boolean(profile.profileCompleted),
          blacklist: safeBlacklist,
          followingIds: mergedFollowing,
          followerIds: mergedFollowers,
          updatedAt: serverTimestamp(),
        };
        await updateDoc(privateRef, updatePayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, privatePath);
      }
    }
  }

  // 2. Public Searchable Creator Card (party_public_profiles/{partyId}) — ZERO PII
  const publicPath = `party_public_profiles/${partyId}`;
  const publicRef = doc(firestoreDb, "party_public_profiles", partyId);
  let publicSnap;
  try {
    publicSnap = await getDoc(publicRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, publicPath);
  }

  const partyDigits = clampStr(partyId.replace(/^TP-/i, ""), 24, partyId);
  const publicBase: Record<string, unknown> = {
    partyId,
    partyDigits,
    ownerUid: uid,
    name: safeName,
    nameLower: safeName.toLowerCase(),
    gender: safeGender,
    country: safeCountry,
    dp: safeDp,
    bio: safeBio,
    xp: Math.max(0, Math.round(profile.xp || 0)),
    level: Math.max(1, Math.min(120, levelMeta.level)),
    watchMinutesTotal: Math.max(0, Math.round(profile.watchMinutesTotal || 0)),
    liveMinutesTotal: Math.max(0, Math.round(profile.liveMinutesTotal || 0)),
    sharesCount: Math.max(0, Math.round(profile.sharesCount || 0)),
    followersCount: safeFollowers.length,
    followingCount: safeFollowing.length,
    isBanned: false,
    isGlobalCommentMuted: false,
    isGlobalMicBanned: false,
    isPublic: true,
  };
  if (profile.equippedFrameId) {
    publicBase.equippedFrameId = clampStr(profile.equippedFrameId, 48);
  }
  if (profile.equippedEntryBadgeId) {
    publicBase.equippedEntryBadgeId = clampStr(profile.equippedEntryBadgeId, 48);
  }

  if (!publicSnap.exists()) {
    try {
      await setDoc(publicRef, {
        ...publicBase,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, publicPath);
    }
  } else {
    const cur = publicSnap.data() || {};
    if (cur.ownerUid === uid) {
      const changed =
        cur.name !== safeName ||
        cur.gender !== safeGender ||
        cur.country !== safeCountry ||
        cur.dp !== safeDp ||
        (cur.bio || "") !== safeBio ||
        Number(cur.xp || 0) !== Number(publicBase.xp) ||
        Number(cur.level || 1) !== Number(publicBase.level) ||
        (cur.equippedFrameId || "") !== (profile.equippedFrameId || "") ||
        (cur.equippedEntryBadgeId || "") !== (profile.equippedEntryBadgeId || "") ||
        Number(cur.followersCount || 0) !== Number(publicBase.followersCount) ||
        Number(cur.followingCount || 0) !== Number(publicBase.followingCount);

      if (changed) {
        try {
          await updateDoc(publicRef, {
            name: safeName,
            nameLower: safeName.toLowerCase(),
            gender: safeGender,
            country: safeCountry,
            dp: safeDp,
            bio: safeBio,
            xp: publicBase.xp,
            level: publicBase.level,
            equippedFrameId: clampStr(profile.equippedFrameId, 48),
            equippedEntryBadgeId: clampStr(profile.equippedEntryBadgeId, 48),
            watchMinutesTotal: publicBase.watchMinutesTotal,
            liveMinutesTotal: publicBase.liveMinutesTotal,
            sharesCount: publicBase.sharesCount,
            followersCount: publicBase.followersCount,
            followingCount: publicBase.followingCount,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, publicPath);
        }
      }
    }
  }

  return { ok: true };
}

/**
 * Loads the signed-in user's permanent Followers & Following lists directly from Firestore.
 */
export async function loadFirestoreFollowState(): Promise<{
  followingIds: string[];
  followerIds: string[];
  followingCards: PartyPublicUserCard[];
  followerCards: PartyPublicUserCard[];
}> {
  const authUser = await getReadyVerifiedAuthUser();
  if (!authUser) {
    return { followingIds: [], followerIds: [], followingCards: [], followerCards: [] };
  }
  const uid = authUser.uid;

  const followingSet = new Set<string>();
  const followerSet = new Set<string>();
  const followingCards: PartyPublicUserCard[] = [];
  const followerCards: PartyPublicUserCard[] = [];

  // 1. Read backup arrays on party_users/{uid}
  const userPath = `party_users/${uid}`;
  try {
    const userSnap = await getDoc(doc(firestoreDb, "party_users", uid));
    if (userSnap.exists()) {
      const data = userSnap.data() || {};
      for (const id of sanitizeIdArray(data.followingIds, 500)) followingSet.add(id);
      for (const id of sanitizeIdArray(data.followerIds, 500)) followerSet.add(id);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  // 2. Read atomic follow edges where user is follower
  const followsPath = "party_follows";
  try {
    const qOut = query(
      collection(firestoreDb, followsPath),
      where("followerUid", "==", uid),
      limit(250)
    );
    const outSnap = await getDocs(qOut);
    for (const d of outSnap.docs) {
      const data = d.data() || {};
      const targetId = clampStr(data.targetPartyId, 24);
      if (!targetId) continue;
      followingSet.add(targetId);
      followingCards.push({
        partyId: targetId,
        name: clampStr(data.targetName, 42, targetId),
        gender: "male",
        dob: "",
        age: null,
        country: "India",
        dp: clampDp(data.targetDp),
        bio: "",
        xp: 0,
        level: Math.max(1, Number(data.targetLevel || 1)),
        watchMinutesTotal: 0,
        liveMinutesTotal: 0,
        sharesCount: 0,
        isBanned: false,
        isGlobalCommentMuted: false,
        isGlobalMicBanned: false,
        isFollowingByMe: true,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, followsPath);
  }

  // 3. Read atomic follow edges where user is target
  try {
    const qIn = query(
      collection(firestoreDb, followsPath),
      where("targetOwnerUid", "==", uid),
      limit(250)
    );
    const inSnap = await getDocs(qIn);
    for (const d of inSnap.docs) {
      const data = d.data() || {};
      const followerId = clampStr(data.followerPartyId, 24);
      if (!followerId) continue;
      followerSet.add(followerId);
      followerCards.push({
        partyId: followerId,
        name: clampStr(data.followerName, 42, followerId),
        gender: "male",
        dob: "",
        age: null,
        country: "India",
        dp: clampDp(data.followerDp),
        bio: "",
        xp: 0,
        level: Math.max(1, Number(data.followerLevel || 1)),
        watchMinutesTotal: 0,
        liveMinutesTotal: 0,
        sharesCount: 0,
        isBanned: false,
        isGlobalCommentMuted: false,
        isGlobalMicBanned: false,
        followsMe: true,
        isFollowingByMe: followingSet.has(followerId),
        isFriendWithMe: followingSet.has(followerId),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, followsPath);
  }

  return {
    followingIds: Array.from(followingSet),
    followerIds: Array.from(followerSet),
    followingCards,
    followerCards,
  };
}

/**
 * Atomically saves or removes a follow relationship in Firestore so it never vanishes across syncs.
 */
export async function saveFollowEdgeToFirestore(
  actor: PartyUserProfile,
  targetCard: PartyPublicUserCard,
  action: "follow" | "unfollow",
  nextFollowingIds: string[]
): Promise<void> {
  const authUser = await getReadyVerifiedAuthUser();
  if (!authUser) return;
  const uid = authUser.uid;
  const actorPartyId = clampStr(actor.partyId, 24);
  const targetPartyId = clampStr(targetCard.partyId, 24);
  if (!VALID_ID_RE.test(actorPartyId) || !VALID_ID_RE.test(targetPartyId)) return;

  // 1. Persist actor's updated followingIds array on party_users/{uid}
  const userPath = `party_users/${uid}`;
  try {
    const userRef = doc(firestoreDb, "party_users", uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      await updateDoc(userRef, {
        followingIds: sanitizeIdArray(nextFollowingIds, 500),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }

  // 2. Persist atomic edge in party_follows/{actorPartyId}__{targetPartyId}
  const edgeId = `${actorPartyId}__${targetPartyId}`;
  if (!VALID_ID_RE.test(edgeId) || edgeId.length > 64) return;
  const edgePath = `party_follows/${edgeId}`;
  const edgeRef = doc(firestoreDb, "party_follows", edgeId);

  if (action === "unfollow") {
    try {
      const existingEdge = await getDoc(edgeRef);
      if (existingEdge.exists()) {
        await deleteDoc(edgeRef);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, edgePath);
    }
    return;
  }

  const targetPubPath = `party_public_profiles/${targetPartyId}`;
  let targetPubSnap;
  try {
    targetPubSnap = await getDoc(doc(firestoreDb, "party_public_profiles", targetPartyId));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, targetPubPath);
  }

  if (!targetPubSnap.exists()) {
    // Target hasn't logged into the Firestore-backed client yet; party_users/{uid}.followingIds already persisted it!
    return;
  }

  const targetOwnerUid = clampStr(targetPubSnap.data()?.ownerUid, 128);
  if (!targetOwnerUid || !VALID_ID_RE.test(targetOwnerUid)) return;

  const actorLevel = calculatePartyLevel(actor.xp || 0).level;
  try {
    await setDoc(edgeRef, {
      edgeId,
      followerUid: uid,
      followerPartyId: actorPartyId,
      targetPartyId,
      targetOwnerUid,
      followerName: clampStr(actor.name, 42, actorPartyId),
      followerDp: clampDp(actor.dp),
      followerLevel: Math.max(1, Math.min(120, actorLevel)),
      targetName: clampStr(targetCard.name, 42, targetPartyId),
      targetDp: clampDp(targetCard.dp),
      targetLevel: Math.max(1, Math.min(120, targetCard.level || 1)),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, edgePath);
  }
}

/**
 * Exact Team Party ID lookup directly against Firestore `party_public_profiles/{partyId}`.
 * Works even if the Express container restarted or did not yet have that creator in local memory.
 */
export async function lookupPartyUserInFirestoreById(
  rawQuery: string,
  viewerFollowingIds: string[] = []
): Promise<PartyPublicUserCard[]> {
  await firebaseAuth.authStateReady();
  if (!firebaseAuth.currentUser) return [];

  const candidates = normalizeSearchToPartyIdCandidates(rawQuery);
  if (candidates.length === 0) return [];

  const followingLower = new Set(viewerFollowingIds.map((id) => id.toLowerCase()));
  const found: PartyPublicUserCard[] = [];
  const seen = new Set<string>();

  for (const cand of candidates) {
    const docPath = `party_public_profiles/${cand}`;
    try {
      const snap = await getDoc(doc(firestoreDb, "party_public_profiles", cand));
      if (!snap.exists()) continue;
      const d = snap.data() || {};
      const pid = clampStr(d.partyId, 24);
      if (!pid || seen.has(pid.toLowerCase())) continue;
      seen.add(pid.toLowerCase());
      const xpVal = Math.max(0, Number(d.xp || 0));
      const lvl = Math.max(1, Number(d.level || calculatePartyLevel(xpVal).level));
      const dob = clampStr(d.dob, 10);
      found.push({
        partyId: pid,
        name: clampStr(d.name, 42, pid),
        gender: d.gender === "female" || d.gender === "other" ? d.gender : "male",
        dob,
        age: dob ? calculateAgeFromDob(dob) : null,
        country: clampStr(d.country, 40, "India"),
        dp: clampDp(d.dp),
        bio: clampStr(d.bio, 160),
        xp: xpVal,
        level: lvl,
        equippedFrameId: d.equippedFrameId ? (clampStr(d.equippedFrameId, 48) as PartyPublicUserCard["equippedFrameId"]) : undefined,
        equippedEntryBadgeId: d.equippedEntryBadgeId ? clampStr(d.equippedEntryBadgeId, 48) : undefined,
        watchMinutesTotal: Math.max(0, Number(d.watchMinutesTotal || 0)),
        liveMinutesTotal: Math.max(0, Number(d.liveMinutesTotal || 0)),
        sharesCount: Math.max(0, Number(d.sharesCount || 0)),
        isBanned: Boolean(d.isBanned),
        isGlobalCommentMuted: Boolean(d.isGlobalCommentMuted),
        isGlobalMicBanned: Boolean(d.isGlobalMicBanned),
        followersCount: Math.max(0, Number(d.followersCount || 0)),
        followingCount: Math.max(0, Number(d.followingCount || 0)),
        isFollowingByMe: followingLower.has(pid.toLowerCase()),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, docPath);
    }
  }
  return found;
}

/**
 * Mirrors a sent private DM into Firestore `party_dms/{messageId}` when the recipient's
 * public profile exists in Firestore.
 */
export async function syncPartyDmToFirestore(
  dm: PartyDirectMessage
): Promise<void> {
  const authUser = await getReadyVerifiedAuthUser();
  if (!authUser) return;
  const msgId = clampStr(dm.id, 64);
  const toPartyId = clampStr(dm.toPartyId, 24);
  if (!VALID_ID_RE.test(msgId) || !VALID_ID_RE.test(toPartyId)) return;

  const targetPubPath = `party_public_profiles/${toPartyId}`;
  let targetSnap;
  try {
    targetSnap = await getDoc(doc(firestoreDb, "party_public_profiles", toPartyId));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, targetPubPath);
  }
  if (!targetSnap.exists()) return;

  const toUid = clampStr(targetSnap.data()?.ownerUid, 128);
  if (!toUid || !VALID_ID_RE.test(toUid)) return;

  const dmPath = `party_dms/${msgId}`;
  try {
    await setDoc(doc(firestoreDb, "party_dms", msgId), {
      id: msgId,
      conversationId: clampStr(dm.conversationId, 64),
      fromUid: authUser.uid,
      fromPartyId: clampStr(dm.fromPartyId, 24),
      toUid,
      toPartyId,
      text: clampStr(dm.text, 500, " "),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, dmPath);
  }
}

/**
 * Loads all persisted 1-on-1 DMs sent or received by the signed-in user from Firestore.
 */
export async function loadFirestoreDmsForMe(): Promise<PartyDirectMessage[]> {
  const authUser = await getReadyVerifiedAuthUser();
  if (!authUser) return [];
  const uid = authUser.uid;

  const byId = new Map<string, PartyDirectMessage>();
  const cutoffMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const expiredDocIds: string[] = [];

  const parseDoc = (d: { id: string; data: () => Record<string, unknown> }) => {
    const raw = d.data() || {};
    const id = clampStr(raw.id || d.id, 64);
    const conversationId = clampStr(raw.conversationId, 64);
    const fromPartyId = clampStr(raw.fromPartyId, 24);
    const toPartyId = clampStr(raw.toPartyId, 24);
    const text = clampStr(raw.text, 500);
    if (!id || !conversationId || !fromPartyId || !toPartyId || !text) return;

    const tsObj = raw.createdAt as { toDate?: () => Date } | undefined;
    let createdAtIso = new Date().toISOString();
    let createdMs = Date.now();
    if (tsObj && typeof tsObj.toDate === "function") {
      try {
        const dt = tsObj.toDate();
        createdMs = dt.getTime();
        createdAtIso = dt.toISOString();
      } catch {
        // Fallback to current timestamp if unresolved
      }
    }
    if (Number.isFinite(createdMs) && createdMs < cutoffMs) {
      expiredDocIds.push(d.id);
      return;
    }
    const existing = byId.get(id);
    const isRead = Boolean(raw.read);
    if (!existing) {
      byId.set(id, {
        id,
        conversationId,
        fromPartyId,
        toPartyId,
        text,
        createdAtIso,
        read: isRead,
      });
    } else if (isRead && !existing.read) {
      existing.read = true;
    }
  };

  try {
    const [sentSnap, recvSnap] = await Promise.all([
      getDocs(
        query(collection(firestoreDb, "party_dms"), where("fromUid", "==", uid), limit(200))
      ),
      getDocs(
        query(collection(firestoreDb, "party_dms"), where("toUid", "==", uid), limit(200))
      ),
    ]);
    for (const d of sentSnap.docs) parseDoc(d);
    for (const d of recvSnap.docs) parseDoc(d);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "party_dms");
  }

  // Silently purge expired >7-day Firestore DMs owned/participated by user
  if (expiredDocIds.length > 0) {
    const uniq = Array.from(new Set(expiredDocIds)).slice(0, 40);
    for (const docId of uniq) {
      if (VALID_ID_RE.test(docId)) {
        void deleteDoc(doc(firestoreDb, "party_dms", docId)).catch(() => {});
      }
    }
  }

  return Array.from(byId.values()).sort((a, b) =>
    a.createdAtIso.localeCompare(b.createdAtIso)
  );
}

/**
 * Marks received unread messages as `read: true` in Firestore so the sender sees double green ticks.
 */
export async function markFirestoreDmsRead(messageIds: string[]): Promise<void> {
  const authUser = await getReadyVerifiedAuthUser();
  if (!authUser || messageIds.length === 0) return;
  const uid = authUser.uid;

  for (const rawId of messageIds.slice(0, 60)) {
    const msgId = clampStr(rawId, 64);
    if (!msgId || !VALID_ID_RE.test(msgId)) continue;
    const dmPath = `party_dms/${msgId}`;
    const dmRef = doc(firestoreDb, "party_dms", msgId);
    try {
      const snap = await getDoc(dmRef);
      if (!snap.exists()) continue;
      const data = snap.data() || {};
      if (data.toUid === uid && data.read !== true) {
        await updateDoc(dmRef, { read: true });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, dmPath);
    }
  }
}

/**
 * Deletes a single persisted DM document from Firestore when the user deletes it.
 */
export async function deleteFirestoreDm(messageId: string): Promise<void> {
  const authUser = await getReadyVerifiedAuthUser();
  if (!authUser) return;
  const msgId = clampStr(messageId, 64);
  if (!msgId || !VALID_ID_RE.test(msgId)) return;
  const dmPath = `party_dms/${msgId}`;
  const dmRef = doc(firestoreDb, "party_dms", msgId);
  try {
    const snap = await getDoc(dmRef);
    if (snap.exists()) {
      await deleteDoc(dmRef);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, dmPath);
  }
}

/**
 * Deletes all Firestore DM documents belonging to a cleared conversation for the signed-in user.
 */
export async function clearFirestoreDmConversation(conversationId: string): Promise<void> {
  const authUser = await getReadyVerifiedAuthUser();
  if (!authUser) return;
  const uid = authUser.uid;
  const cleanConv = clampStr(conversationId, 64);
  if (!cleanConv) return;

  try {
    const [sentSnap, recvSnap] = await Promise.all([
      getDocs(
        query(collection(firestoreDb, "party_dms"), where("fromUid", "==", uid), limit(200))
      ),
      getDocs(
        query(collection(firestoreDb, "party_dms"), where("toUid", "==", uid), limit(200))
      ),
    ]);
    const refs = new Map<string, ReturnType<typeof doc>>();
    for (const d of [...sentSnap.docs, ...recvSnap.docs]) {
      if (clampStr(d.data()?.conversationId, 64) === cleanConv) {
        refs.set(d.id, d.ref);
      }
    }
    for (const ref of refs.values()) {
      await deleteDoc(ref);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, "party_dms");
  }
}

/**
 * Mirrors the signed-in user's wallet coins, diamonds, and recent ledger entries to `party_wallets/{uid}`.
 */
export async function syncPartyWalletToFirestore(
  profile: PartyUserProfile
): Promise<void> {
  const authUser = await getReadyVerifiedAuthUser();
  if (!authUser) return;
  const uid = authUser.uid;
  const partyId = clampStr(profile.partyId, 24);
  if (!VALID_ID_RE.test(partyId) || partyId.length < 3) return;

  const walletCoins = Math.max(0, Math.min(1000000000, Math.round(Number(profile.walletCoins || 0))));
  const withdrawalDiamonds = Math.max(
    0,
    Math.min(1000000000, Math.round(Number(profile.withdrawalDiamonds || 0)))
  );
  const recentTransactions = Array.isArray(profile.walletTransactions)
    ? profile.walletTransactions.slice(0, 40).map((tx) => ({
        id: clampStr(tx.id, 64),
        type: clampStr(tx.type, 32),
        currency: tx.currency === "diamonds" ? "diamonds" : "coins",
        amount: Math.round(Number(tx.amount || 0)),
        balanceAfter: Math.max(0, Math.round(Number(tx.balanceAfter || 0))),
        note: clampStr(tx.note, 140),
        createdAtIso: clampStr(tx.createdAtIso, 40),
      }))
    : [];

  const walletPath = `party_wallets/${uid}`;
  const walletRef = doc(firestoreDb, "party_wallets", uid);
  try {
    const snap = await getDoc(walletRef);
    if (!snap.exists()) {
      await setDoc(walletRef, {
        uid,
        partyId,
        walletCoins,
        withdrawalDiamonds,
        recentTransactions,
        updatedAt: serverTimestamp(),
      });
      return;
    }
    const cur = snap.data() || {};
    const curCoins = Number(cur.walletCoins || 0);
    const curDiamonds = Number(cur.withdrawalDiamonds || 0);
    const curTxCount = Array.isArray(cur.recentTransactions) ? cur.recentTransactions.length : 0;
    const curLatestTxId =
      curTxCount > 0 ? clampStr((cur.recentTransactions[0] as { id?: string })?.id, 64) : "";
    const nextLatestTxId = recentTransactions[0]?.id || "";
    if (
      curCoins === walletCoins &&
      curDiamonds === withdrawalDiamonds &&
      curTxCount === recentTransactions.length &&
      curLatestTxId === nextLatestTxId
    ) {
      return;
    }
    await updateDoc(walletRef, {
      walletCoins,
      withdrawalDiamonds,
      recentTransactions,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, walletPath);
  }
}

/**
 * Persists a newly submitted UTR Coin Recharge Order to `party_recharge_orders/{orderId}`.
 */
export async function syncRechargeOrderToFirestore(
  order: PartyRechargeOrder
): Promise<void> {
  const authUser = await getReadyVerifiedAuthUser();
  if (!authUser) return;
  const orderId = clampStr(order.orderId, 64);
  const partyId = clampStr(order.partyId, 24);
  if (!VALID_ID_RE.test(orderId) || !VALID_ID_RE.test(partyId)) return;

  const orderPath = `party_recharge_orders/${orderId}`;
  const orderRef = doc(firestoreDb, "party_recharge_orders", orderId);
  try {
    const snap = await getDoc(orderRef);
    if (!snap.exists()) {
      await setDoc(orderRef, {
        orderId,
        uid: authUser.uid,
        partyId,
        userName: clampStr(order.userName, 42, partyId),
        packId: clampStr(order.packId, 48, "pack-starter-1k"),
        coins: Math.max(100, Math.min(5000000, Math.round(Number(order.coins || 1000)))),
        amountInr: Math.max(0, Math.min(1000000, Math.round(Number(order.amountInr || 0)))),
        utrRef: clampStr(order.utrRef, 80, "UTR-PENDING"),
        paymentNote: clampStr(order.paymentNote, 160),
        status: "PENDING",
        adminNote: "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, orderPath);
  }
}

/**
 * Admin-only update for a recharge order status (`APPROVED` | `REJECTED`) in Firestore.
 */
export async function updateRechargeOrderInFirestore(
  order: PartyRechargeOrder
): Promise<void> {
  const authUser = await getReadyVerifiedAuthUser();
  if (!authUser) return;
  const orderId = clampStr(order.orderId, 64);
  if (!VALID_ID_RE.test(orderId)) return;
  if (order.status !== "APPROVED" && order.status !== "REJECTED") return;

  const orderPath = `party_recharge_orders/${orderId}`;
  const orderRef = doc(firestoreDb, "party_recharge_orders", orderId);
  try {
    const snap = await getDoc(orderRef);
    if (!snap.exists()) return;
    await updateDoc(orderRef, {
      status: order.status,
      adminNote: clampStr(order.adminNote, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, orderPath);
  }
}

/**
 * Persists a Host Diamond Withdrawal request to `party_withdrawals/{requestId}`.
 */
export async function syncWithdrawalToFirestore(
  reqItem: PartyWithdrawalRequest
): Promise<void> {
  const authUser = await getReadyVerifiedAuthUser();
  if (!authUser) return;
  const requestId = clampStr(reqItem.requestId, 64);
  const partyId = clampStr(reqItem.partyId, 24);
  if (!VALID_ID_RE.test(requestId) || !VALID_ID_RE.test(partyId)) return;

  const wdPath = `party_withdrawals/${requestId}`;
  const wdRef = doc(firestoreDb, "party_withdrawals", requestId);
  try {
    const snap = await getDoc(wdRef);
    if (!snap.exists()) {
      await setDoc(wdRef, {
        requestId,
        uid: authUser.uid,
        partyId,
        userName: clampStr(reqItem.userName, 42, partyId),
        diamonds: Math.max(1000, Math.min(50000000, Math.round(Number(reqItem.diamonds || 1000)))),
        rateLabel: clampStr(reqItem.rateLabel, 80, "Standard Rate"),
        payoutMethod: clampStr(reqItem.payoutMethod, 48, "UPI"),
        payoutAccount: clampStr(reqItem.payoutAccount, 140, "N/A"),
        status: "PENDING",
        adminNote: "",
        payoutRef: "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, wdPath);
  }
}

/**
 * Admin-only update for a Host Withdrawal request (`APPROVED` | `PAID` | `REJECTED`) in Firestore.
 */
export async function updateWithdrawalInFirestore(
  reqItem: PartyWithdrawalRequest
): Promise<void> {
  const authUser = await getReadyVerifiedAuthUser();
  if (!authUser) return;
  const requestId = clampStr(reqItem.requestId, 64);
  if (!VALID_ID_RE.test(requestId)) return;
  if (
    reqItem.status !== "APPROVED" &&
    reqItem.status !== "PAID" &&
    reqItem.status !== "REJECTED"
  ) {
    return;
  }

  const wdPath = `party_withdrawals/${requestId}`;
  const wdRef = doc(firestoreDb, "party_withdrawals", requestId);
  try {
    const snap = await getDoc(wdRef);
    if (!snap.exists()) return;
    await updateDoc(wdRef, {
      status: reqItem.status,
      adminNote: clampStr(reqItem.adminNote, 160),
      payoutRef: clampStr(reqItem.payoutRef || "", 80),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, wdPath);
  }
}

const roomSyncQueues = new Map<string, Promise<void>>();
const lastSyncedRoomHashMap = new Map<string, string>();

function clampNonNegInt(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n);
}

function isFirestorePermissionDenied(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: unknown }).code;
  const msg = (err as { message?: unknown }).message;
  return (
    code === "permission-denied" ||
    (typeof msg === "string" && msg.toLowerCase().includes("missing or insufficient permissions"))
  );
}

/**
 * Syncs a live party room owned by the current verified host to `party_rooms/{roomId}`.
 * Serializes writes per `roomId` so `createRoom` + immediate WS `room_joined` never race two `setDoc` calls.
 */
export async function syncRoomDocToFirestore(
  room: PartyRoomSummary
): Promise<void> {
  const authUser = await getReadyVerifiedAuthUser();
  if (!authUser) return;
  const roomId = clampStr(room.roomId, 32);
  const hostPartyId = clampStr(room.hostPartyId, 24);
  if (!VALID_ID_RE.test(roomId) || !VALID_ID_RE.test(hostPartyId)) return;

  const validSeatCount =
    room.seatCount === 6 || room.seatCount === 12 || room.seatCount === 16 ? room.seatCount : 9;
  const safeTags = Array.isArray(room.tags)
    ? room.tags
        .map((t) => clampStr(t, 24))
        .filter(Boolean)
        .slice(0, 5)
    : [];

  const mutableFields = {
    hostPartyId,
    hostName: clampStr(room.hostName, 42, hostPartyId),
    title: clampStr(room.title, 48, roomId),
    notice: clampStr(room.notice, 160),
    theme: clampStr(room.theme, 32, "vanijya-crown"),
    roomMap: clampStr(room.roomMap, 32, "square-grid"),
    seatCount: validSeatCount,
    isLocked: Boolean(room.isLocked),
    tags: safeTags,
    viewerCount: clampNonNegInt(room.viewerCount),
    seatedCount: clampNonNegInt(room.seatedCount),
    roomContributionCoins: clampNonNegInt(room.roomContributionCoins),
    isActive: Boolean(room.isActive),
  };

  const payloadHash = JSON.stringify({ uid: authUser.uid, ...mutableFields });
  if (lastSyncedRoomHashMap.get(roomId) === payloadHash) {
    return;
  }

  const prevTask = roomSyncQueues.get(roomId) || Promise.resolve();
  const nextTask = prevTask
    .catch(() => {})
    .then(async () => {
      if (lastSyncedRoomHashMap.get(roomId) === payloadHash) {
        return;
      }

      const roomPath = `party_rooms/${roomId}`;
      const roomRef = doc(firestoreDb, "party_rooms", roomId);

      const writeExistingRoom = async (existingData: Record<string, unknown>) => {
        if (existingData.hostUid !== authUser.uid) {
          // Room doc belongs to a different verified host UID; skip write silently
          return;
        }
        const safeRoomId = clampStr(existingData.roomId, 32, roomId);
        const existingCreatedAt = existingData.createdAt;
        if (existingCreatedAt && typeof existingCreatedAt === "object") {
          // Full whitelisted setDoc preserves immutable roomId/hostUid/createdAt while stripping any stale legacy extra keys
          await setDoc(roomRef, {
            roomId: safeRoomId,
            hostUid: existingData.hostUid,
            ...mutableFields,
            createdAt: existingCreatedAt,
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(roomRef, {
            ...mutableFields,
            updatedAt: serverTimestamp(),
          });
        }
        lastSyncedRoomHashMap.set(roomId, payloadHash);
      };

      try {
        const snap = await getDoc(roomRef);
        if (!snap.exists()) {
          try {
            await setDoc(roomRef, {
              roomId,
              hostUid: authUser.uid,
              ...mutableFields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            lastSyncedRoomHashMap.set(roomId, payloadHash);
            return;
          } catch (createErr) {
            // Handle cross-tab or immediate WS race where another write created the doc between getDoc and setDoc
            if (isFirestorePermissionDenied(createErr)) {
              const retrySnap = await getDoc(roomRef);
              if (retrySnap.exists()) {
                await writeExistingRoom((retrySnap.data() || {}) as Record<string, unknown>);
                return;
              }
            }
            throw createErr;
          }
        }

        await writeExistingRoom((snap.data() || {}) as Record<string, unknown>);
      } catch (err) {
        // Avoid spamming an uncaught crash if the room doc is locked to a different legacy owner/schema; log cleanly via handleFirestoreError
        handleFirestoreError(err, OperationType.WRITE, roomPath);
      }
    });

  roomSyncQueues.set(roomId, nextTask);
  try {
    await nextTask;
  } finally {
    if (roomSyncQueues.get(roomId) === nextTask) {
      roomSyncQueues.delete(roomId);
    }
  }
}

/**
 * Logs an immutable gift receipt to `party_gifts/{eventId}` when sent by the verified sender.
 */
export async function logGiftEventToFirestore(
  event: PartyGiftSendEvent
): Promise<void> {
  const authUser = await getReadyVerifiedAuthUser();
  if (!authUser) return;
  const eventId = clampStr(event.eventId, 64);
  const roomId = clampStr(event.roomId, 32);
  const senderPartyId = clampStr(event.senderPartyId, 24);
  const recipientPartyId = clampStr(event.recipientPartyId, 24);
  if (
    !VALID_ID_RE.test(eventId) ||
    !VALID_ID_RE.test(roomId) ||
    !VALID_ID_RE.test(senderPartyId) ||
    !VALID_ID_RE.test(recipientPartyId)
  ) {
    return;
  }

  const giftPath = `party_gifts/${eventId}`;
  try {
    await setDoc(doc(firestoreDb, "party_gifts", eventId), {
      eventId,
      roomId,
      senderUid: authUser.uid,
      senderPartyId,
      senderName: clampStr(event.senderName, 42, senderPartyId),
      recipientPartyId,
      recipientName: clampStr(event.recipientName, 64, recipientPartyId),
      giftId: clampStr(event.giftId, 48, "gift"),
      giftName: clampStr(event.giftName, 48, "Gift"),
      quantity: Math.max(1, Math.min(66, Math.round(Number(event.quantity || 1)))),
      totalCoins: Math.max(1, Math.round(Number(event.totalCoins || 1))),
      diamondsCredited: Math.max(0, Math.round(Number(event.diamondsCredited || 0))),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, giftPath);
  }
}
