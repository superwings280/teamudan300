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
5. **Wallet Isolation (`party_wallets/{userId}`)**:
   - Read, list, create, and update are restricted to owner UID (`userId == request.auth.uid`) with verified email or `isAdmin()`.
   - Balances (`walletCoins`, `withdrawalDiamonds`) must be non-negative numbers; `recentTransactions` list size `<= 40`; `uid` and `partyId` are immutable.
6. **Coin Recharge UTR Orders (`party_recharge_orders/{orderId}`)**:
   - Only verified authenticated owner (`incoming().uid == request.auth.uid`) can create an order, and strictly with `status == 'PENDING'`, `createdAt == request.time`, and `updatedAt == request.time`.
   - Only `isAdmin()` can update `status` from `'PENDING'` to terminal `'APPROVED'` or `'REJECTED'` (no re-approval, no user self-approval).
7. **Host Diamond Withdrawals (`party_withdrawals/{requestId}`)**:
   - Contains UPI/Bank PII (`payoutAccount`); `get` and `list` are strictly restricted to owner UID or `isAdmin()`.
   - Created strictly by verified owner UID in `'PENDING'` status (`diamonds >= 1000`); transitions (`PENDING` -> `APPROVED`/`PAID`/`REJECTED`) restricted strictly to `isAdmin()`.
8. **Live Room Directory (`party_rooms/{roomId}`) & Gift Logs (`party_gifts/{eventId}`)**:
   - `party_rooms` contains zero PII; only verified `hostUid` or `isAdmin()` can create/update room metadata (`seatCount in [6,9,12,16]`, `tags.size() <= 5`).
   - `party_gifts` is append-only (`allow update: if false`), verified `senderUid == request.auth.uid` on create, readable/listable by `senderUid` or `isAdmin()`.
9. **Global Safety Net**:
   - `match /{document=**} { allow read, write: if false; }` is enforced at the top of `match /databases/{database}/documents`.

## 2. "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read/write**: Reading `/party_users/{uid}` or `/party_wallets/{uid}` or writing `/party_follows/{edgeId}` with `request.auth == null`.
2. **Unverified email write**: Creating `/party_users/{uid}` or `/party_recharge_orders/{orderId}` with `request.auth.token.email_verified == false`.
3. **Email spoofing admin**: Claiming `request.auth.token.email == 'kishoranand390@gmail.com'` with `email_verified: false` to read another user's private document or approve a recharge order.
4. **PII cross-user read**: Signed-in User B reading `/party_users/{userA_uid}`, `/party_wallets/{userA_uid}`, or `/party_withdrawals/{reqA}` (`get` or `list`).
5. **Self-assigned admin / self-approved recharge**: Signed-in non-admin writing `/admins/{ownUid}`, creating a recharge order with `status: 'APPROVED'`, or updating their own order from `'PENDING'` to `'APPROVED'`.
6. **Shadow/Ghost field injection**: Creating `/party_public_profiles/TP-501001` or `/party_recharge_orders/{id}` with extra unpermitted keys.
7. **Owner UID spoofing**: Creating `/party_public_profiles/TP-501001` or `/party_rooms/TP-501001` with `ownerUid`/`hostUid: "victim_uid"`.
8. **Immutable field mutation**: Updating `/party_users/{uid}` or `/party_withdrawals/{reqId}` to change `partyId`, `diamonds`, `coins`, `utrRef`, or `createdAt`.
9. **Client timestamp forgery**: Creating `/party_follows/{edgeId}`, `/party_recharge_orders/{id}`, or `/party_gifts/{id}` with a stale timestamp instead of `request.time`.
10. **Path ID poisoning (1.5KB ID)**: Creating `/party_follows/<1500_char_id>` or ID with `/` / `$` characters.
11. **Terminal state replay**: Updating an `'APPROVED'`, `'PAID'`, or `'REJECTED'` recharge order or withdrawal request back to `'PENDING'` or `'APPROVED'`.
12. **Blanket list query scraping**: Executing `getDocs(collection(db, 'party_users'))`, `getDocs(collection(db, 'party_withdrawals'))`, or `getDocs(collection(db, 'party_recharge_orders'))` without owner filter as a non-admin.

