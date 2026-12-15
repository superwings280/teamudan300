# Firestore Security Specification (Phase 0 — Payload-First Security TDD)

## 1. Data Invariants
1. **Identity & PII Isolation (`party_users/{userId}`)**:
   - A private user document can only be read, created, or updated by the authenticated owner (`userId == request.auth.uid`) with verified email (`request.auth.token.email_verified == true`), or an explicitly authorized admin (`isAdmin()`).
   - `uid` and `partyId` are immutable after creation; `createdAt` is immutable and must equal `request.time` on creation; `updatedAt` must equal `request.time` on both create and update.
2. **Public Profile Integrity (`party_public_profiles/{partyId}`)**:
   - Contains zero PII (`email`, `dob`, `phone`, `blacklist` are forbidden keys).
   - `partyId` must match the document ID, and `ownerUid` is immutable and must match `request.auth.uid` on creation.
   - Only `ownerUid` (for safe profile/XP/social counters) or `isAdmin()` (including moderation flags `isBanned`, `isGlobalCommentMuted`, `isGlobalMicBanned`) can update a public profile; unauthenticated or non-owner writes are rejected.
   - Exact single-document `get` is permitted for signed-in users when `resource == null || existing().isPublic == true`. `list` queries are restricted to `resource.data.ownerUid == request.auth.uid || isAdmin()`.
3. **Follow Graph Integrity (`party_follows/{edgeId}`)**:
   - A user cannot follow themselves (`followerPartyId != targetPartyId`), and `followerUid` must equal `request.auth.uid`.
   - On creation, `targetPartyId` must exist in `party_public_profiles/{targetPartyId}` and `targetOwnerUid` must match the target public profile's `ownerUid`.
   - Only the follower (`followerUid == request.auth.uid`) or target (`targetOwnerUid == request.auth.uid`) or `isAdmin()` can read/list a follow edge; only the follower or `isAdmin()` can delete it.
4. **Private Direct Messages (`party_dms/{messageId}`)**:
   - Only sender (`fromUid`) or recipient (`toUid`) or `isAdmin()` can read or list a message.
   - On creation, `fromUid` must equal `request.auth.uid`, `toPartyId` must exist in `party_public_profiles`, and `text` must be `1..500` chars.
   - Only recipient (`toUid`) can mark `read` via `affectedKeys().hasOnly(['read'])` (or `isAdmin()`).
5. **Global Safety Net**:
   - `match /{document=**} { allow read, write: if false; }` is enforced at the top of `match /databases/{database}/documents`.

## 2. "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read/write**: Reading `/party_users/{uid}` or writing `/party_follows/{edgeId}` with `request.auth == null`.
2. **Unverified email write**: Creating `/party_users/{uid}` with `request.auth.token.email_verified == false`.
3. **Email spoofing admin**: Claiming `request.auth.token.email == 'kishoranand390@gmail.com'` with `email_verified: false` to read another user's private document.
4. **PII cross-user read**: Signed-in User B reading `/party_users/{userA_uid}` (`get` or `list`).
5. **Self-assigned admin**: Signed-in non-admin writing `/admins/{ownUid}`.
6. **Shadow/Ghost field injection**: Creating `/party_public_profiles/TP-501001` with extra key `{ isAdmin: true }` or `{ isVerified: true }`.
7. **Owner UID spoofing**: Creating `/party_public_profiles/TP-501001` with `ownerUid: "victim_uid"`.
8. **Immutable field mutation**: Updating `/party_users/{uid}` to change `partyId` or `createdAt`.
9. **Client timestamp forgery**: Creating `/party_follows/{edgeId}` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
10. **Path ID poisoning (1.5KB ID)**: Creating `/party_follows/<1500_char_id>` or ID with `/` / `$` characters.
11. **Orphan follow / self-follow**: Creating `/party_follows/TP-501001__TP-501001` or pointing to a non-existent `targetPartyId`.
12. **Blanket list query scraping**: Executing `getDocs(collection(db, 'party_users'))` or `getDocs(collection(db, 'party_public_profiles'))` without `ownerUid == request.auth.uid` filter.
