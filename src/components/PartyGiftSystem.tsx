import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Coins,
  Crown,
  Flame,
  Gem,
  Gift,
  Heart,
  Lock,
  Sparkles,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { sendPartyRoomGift } from "../lib/partyApi";
import { playGiftTierSound } from "../lib/partySoundEffects";
import { PARTY_GIFT_CATALOG, PARTY_WALLET_CONFIG } from "../lib/partyWalletCatalog";
import type {
  PartyGiftCatalogItem,
  PartyGiftCategory,
  PartyGiftEffectId,
  PartyGiftSendEvent,
  PartyRoomSnapshot,
  PartyUserProfile,
  PartyWalletTransaction,
} from "../types/party";
import { PartyAvatar } from "./PartyLevelBadge";

/* ==================== BESPOKE COUPLE & EMOTION VECTOR ARTWORK ==================== */

export function GiftEmblemArtwork({
  effectId,
  className = "h-10 w-10",
}: {
  effectId: PartyGiftEffectId;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");

  switch (effectId) {
    case "pout_sorry":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-pout`} cx="45%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="100%" stopColor="#F59E0B" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="32" r="24" fill={`url(#${uid}-pout)`} />
          <ellipse cx="18" cy="36" rx="5" ry="3" fill="#FB7185" opacity="0.65" />
          <ellipse cx="46" cy="36" rx="5" ry="3" fill="#FB7185" opacity="0.65" />
          <circle cx="23" cy="28" r="4" fill="#1E293B" />
          <circle cx="24.5" cy="26.5" r="1.4" fill="#FFF" />
          <circle cx="41" cy="28" r="4" fill="#1E293B" />
          <circle cx="42.5" cy="26.5" r="1.4" fill="#FFF" />
          <path d="M25 43 Q32 37 39 43" stroke="#78350F" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <path d="M47 16 C44 12 39 14 40 19 C41 22 47 25 47 25 C47 25 53 22 54 19 C55 14 50 12 47 16 Z" fill="#F43F5E" />
        </svg>
      );
    case "couple_blush":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="34" r="23" fill="#FDE68A" />
          <ellipse cx="17" cy="38" rx="6" ry="3.5" fill="#F43F5E" opacity="0.55" />
          <ellipse cx="47" cy="38" rx="6" ry="3.5" fill="#F43F5E" opacity="0.55" />
          <path d="M19 30 Q23 26 27 30" stroke="#78350F" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M37 30 Q41 26 45 30" stroke="#78350F" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M25 41 Q32 47 39 41" stroke="#B91C1C" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M16 14 C13 10 9 12 10 16 C11 19 16 22 16 22 C16 22 21 19 22 16 C23 12 19 10 16 14 Z" fill="#FB7185" />
          <path d="M48 11 C45 7 41 9 42 13 C43 16 48 19 48 19 C48 19 53 16 54 13 C55 9 51 7 48 11 Z" fill="#E11D48" />
        </svg>
      );
    case "sad_rain":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M18 36 C11 36 8 30 12 24 C14 15 26 12 33 17 C40 12 52 16 52 26 C57 29 54 36 47 36 Z" fill="#475569" />
          <path d="M22 41 L18 52" stroke="#38BDF8" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M33 43 L29 56" stroke="#7DD3FC" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M44 41 L40 52" stroke="#38BDF8" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="24" cy="27" r="2.2" fill="#E2E8F0" />
          <circle cx="40" cy="27" r="2.2" fill="#E2E8F0" />
        </svg>
      );
    case "broken_heart":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-bh`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FB7185" />
              <stop offset="100%" stopColor="#881337" />
            </linearGradient>
          </defs>
          <path d="M29 54 C14 43 7 31 8 21 C9 12 16 8 23 9 C27 10 30 13 31 16 L26 26 L33 34 L27 44 Z" fill={`url(#${uid}-bh)`} />
          <path d="M34 55 L32 45 L39 34 L32 26 L37 15 C39 11 43 9 47 9 C54 10 58 16 57 25 C55 35 48 45 34 55 Z" fill="#9F1239" />
        </svg>
      );
    case "tears_pillow":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="30" r="22" fill="#BFDBFE" />
          <path d="M20 26 Q25 22 28 27" stroke="#1E3A8A" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M36 27 Q39 22 44 26" stroke="#1E3A8A" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M23 30 C21 38 19 46 21 53 C23 58 27 56 26 50 Z" fill="#0EA5E9" />
          <path d="M41 30 C43 38 45 46 43 53 C41 58 37 56 38 50 Z" fill="#38BDF8" />
          <path d="M25 40 Q32 34 39 40" stroke="#1E3A8A" strokeWidth="3" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "angry_storm":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-ang`} cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FCA5A5" />
              <stop offset="55%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#7F1D1D" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="34" r="22" fill={`url(#${uid}-ang)`} />
          <path d="M18 24 L29 29" stroke="#1F2937" strokeWidth="3.8" strokeLinecap="round" />
          <path d="M46 24 L35 29" stroke="#1F2937" strokeWidth="3.8" strokeLinecap="round" />
          <circle cx="24" cy="32" r="3" fill="#FEF08A" />
          <circle cx="40" cy="32" r="3" fill="#FEF08A" />
          <path d="M22 45 Q32 38 42 45" stroke="#1F2937" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <polygon points="34,4 24,18 31,18 28,27 40,14 33,14" fill="#FDE047" />
        </svg>
      );
    case "jealous_fire":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-jf`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#DC2626" />
              <stop offset="55%" stopColor="#F97316" />
              <stop offset="100%" stopColor="#FDE047" />
            </linearGradient>
          </defs>
          <path d="M32 6 C46 20 54 30 50 44 C47 54 40 58 32 58 C20 58 12 49 14 36 C16 26 23 20 26 14 C27 21 30 22 32 6 Z" fill={`url(#${uid}-jf)`} />
          <path d="M32 28 C38 35 42 42 39 49 C36 54 28 54 25 48 C22 42 27 35 32 28 Z" fill="#FEF08A" />
        </svg>
      );
    case "heartbeat_pair":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M32 54 C14 42 8 30 8 21 C8 13 14 8 21 8 C26 8 30 11 32 15 C34 11 38 8 43 8 C50 8 56 13 56 21 C56 30 50 42 32 54 Z" fill="#E11D48" />
          <path d="M12 31 H22 L26 22 L31 40 L36 26 L40 31 H52" stroke="#FEF08A" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      );
    case "flying_lips":
    case "sweet_kiss":
      return (
        <svg viewBox="0 0 72 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-lip`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FB7185" />
              <stop offset="50%" stopColor="#E11D48" />
              <stop offset="100%" stopColor="#9F1239" />
            </linearGradient>
          </defs>
          <path d="M8 32 C16 18 28 16 36 24 C44 16 56 18 64 32 C54 46 44 50 36 47 C28 50 18 46 8 32 Z" fill={`url(#${uid}-lip)`} />
          <path d="M12 32 C24 30 48 30 60 32 C48 36 24 36 12 32 Z" fill="#4C0519" opacity="0.65" />
          <ellipse cx="26" cy="24" rx="5" ry="2" fill="#FFE4E6" opacity="0.6" />
          <path d="M56 12 C53 8 49 10 50 14 C51 17 56 20 56 20 C56 20 61 17 62 14 C63 10 59 8 56 12 Z" fill="#FDE047" />
        </svg>
      );
    case "warm_hug":
      return (
        <svg viewBox="0 0 72 64" className={className} aria-hidden="true">
          <circle cx="36" cy="34" r="24" fill="#FBCFE8" />
          <circle cx="26" cy="26" r="10" fill="#FDE68A" />
          <circle cx="46" cy="28" r="10" fill="#FED7AA" />
          <path d="M14 48 C18 35 28 36 36 42 C44 36 54 35 58 48 Z" fill="#EC4899" />
          <path d="M36 11 C32 6 27 9 28 14 C29 18 36 22 36 22 C36 22 43 18 44 14 C45 9 40 6 36 11 Z" fill="#E11D48" />
        </svg>
      );
    case "forehead_kiss":
      return (
        <svg viewBox="0 0 72 64" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-fk`} cx="50%" cy="40%" r="60%">
              <stop offset="0%" stopColor="#F9A8D4" />
              <stop offset="100%" stopColor="#9D174D" />
            </radialGradient>
          </defs>
          <circle cx="36" cy="32" r="26" fill={`url(#${uid}-fk)`} />
          <circle cx="28" cy="32" r="11" fill="#FDE68A" />
          <circle cx="44" cy="34" r="10" fill="#FEF3C7" />
          <path d="M36 14 C32 9 27 12 28 17 C29 21 36 25 36 25 C36 25 43 21 44 17 C45 12 40 9 36 14 Z" fill="#FDE047" />
        </svg>
      );
    case "rose_shower":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M32 34 V58" stroke="#15803D" strokeWidth="4" strokeLinecap="round" />
          <path d="M32 46 Q46 40 48 48 Q38 54 32 46 Z" fill="#22C55E" />
          <circle cx="32" cy="24" r="15" fill="#E11D48" />
          <path d="M22 22 C25 13 39 13 42 22 C43 30 36 35 32 35 C28 35 21 30 22 22 Z" fill="#FB7185" />
          <path d="M14 14 Q20 18 14 22 Q8 18 14 14 Z" fill="#F43F5E" />
          <path d="M52 16 Q58 20 52 24 Q46 20 52 16 Z" fill="#FB7185" />
        </svg>
      );
    case "love_letter":
      return (
        <svg viewBox="0 0 68 64" className={className} aria-hidden="true">
          <rect x="8" y="18" width="52" height="36" rx="6" fill="#FFE4E6" stroke="#E11D48" strokeWidth="2.5" />
          <path d="M10 20 L34 40 L58 20" stroke="#F43F5E" strokeWidth="2.5" fill="none" />
          <path d="M34 33 C30 28 24 31 26 37 C27 41 34 45 34 45 C34 45 41 41 42 37 C44 31 38 28 34 33 Z" fill="#E11D48" />
        </svg>
      );
    case "promise_ring":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="39" r="16" fill="none" stroke="#FDE047" strokeWidth="5.5" />
          <polygon points="32,8 21,21 32,27 43,21" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.5" />
          <polygon points="32,8 27,21 32,27 37,21" fill="#BAE6FD" />
        </svg>
      );
    case "candle_dinner":
      return (
        <svg viewBox="0 0 68 64" className={className} aria-hidden="true">
          <rect x="12" y="46" width="44" height="6" rx="3" fill="#B45309" />
          <rect x="29" y="24" width="10" height="22" rx="2" fill="#FEF3C7" />
          <path d="M34 8 C40 16 40 22 34 24 C28 22 28 16 34 8 Z" fill="#F59E0B" />
          <path d="M34 13 C37 17 37 21 34 22 C31 21 31 17 34 13 Z" fill="#FEF08A" />
          <circle cx="16" cy="32" r="5" fill="#F43F5E" opacity="0.85" />
          <circle cx="52" cy="32" r="5" fill="#F43F5E" opacity="0.85" />
        </svg>
      );
    case "couple_swing":
      return (
        <svg viewBox="0 0 72 64" className={className} aria-hidden="true">
          <circle cx="36" cy="30" r="24" fill="#3B0764" />
          <path d="M40 14 A14 14 0 1 0 46 38 A11 11 0 1 1 40 14 Z" fill="#FDE047" />
          <line x1="25" y1="18" x2="25" y2="48" stroke="#E9D5FF" strokeWidth="2" />
          <line x1="47" y1="18" x2="47" y2="48" stroke="#E9D5FF" strokeWidth="2" />
          <rect x="21" y="46" width="30" height="4" rx="2" fill="#F59E0B" />
          <circle cx="31" cy="38" r="5" fill="#F472B6" />
          <circle cx="41" cy="38" r="5" fill="#38BDF8" />
        </svg>
      );
    case "honeymoon_yacht":
      return (
        <svg viewBox="0 0 92 64" className={className} aria-hidden="true">
          <circle cx="46" cy="24" r="14" fill="#FB7185" opacity="0.85" />
          <path d="M12 40 L76 40 L68 50 L20 50 Z" fill="#F8FAFC" stroke="#0EA5E9" strokeWidth="2" />
          <polygon points="28,40 42,20 62,20 66,40" fill="#E0F2FE" />
          <rect x="14" y="43" width="56" height="3" rx="1.5" fill="#0284C7" />
          <path d="M6 54 Q26 48 46 54 T86 54" stroke="#38BDF8" strokeWidth="3.5" fill="none" />
        </svg>
      );
    case "proposal_fireworks":
      return (
        <svg viewBox="0 0 76 64" className={className} aria-hidden="true">
          <circle cx="38" cy="28" r="22" fill="#1E1B4B" />
          <path d="M38 40 C26 32 21 24 22 18 C23 13 28 11 32 13 C35 14 37 17 38 19 C39 17 41 14 44 13 C48 11 53 13 54 18 C55 24 50 32 38 40 Z" fill="#F43F5E" />
          <circle cx="16" cy="18" r="3" fill="#FDE047" />
          <circle cx="62" cy="16" r="3.5" fill="#38BDF8" />
          <circle cx="14" cy="42" r="2.8" fill="#FB7185" />
          <circle cx="60" cy="44" r="3" fill="#FDE047" />
        </svg>
      );
    case "royal_wedding_palace":
      return (
        <svg viewBox="0 0 84 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-pal`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
          </defs>
          <rect x="20" y="30" width="44" height="26" rx="3" fill={`url(#${uid}-pal)`} />
          <rect x="12" y="22" width="12" height="34" rx="2" fill="#F59E0B" />
          <rect x="60" y="22" width="12" height="34" rx="2" fill="#F59E0B" />
          <path d="M30 30 Q42 8 54 30 Z" fill="#FDE047" />
          <path d="M34 56 V42 A8 8 0 0 1 50 42 V56 Z" fill="#7F1D1D" />
          <path d="M42 12 C39 8 35 10 36 14 C37 17 42 20 42 20 C42 20 47 17 48 14 C49 10 45 8 42 12 Z" fill="#E11D48" />
        </svg>
      );
  }
}

/* ==================== COMPACT STICKY BOTTOM GIFT DRAWER ==================== */

const GIFT_CATEGORY_TABS: { id: "all" | PartyGiftCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "affection", label: "Kiss & Hug" },
  { id: "romantic", label: "Romantic" },
  { id: "mood", label: "Mood" },
  { id: "royal", label: "Royal" },
];

interface PartyGiftDrawerModalProps {
  room: PartyRoomSnapshot;
  profile: PartyUserProfile;
  sessionToken?: string;
  initialTargetPartyId?: string;
  canUseGifting: boolean;
  onWalletUpdated: (next: {
    walletCoins: number;
    withdrawalDiamonds: number;
    walletTransactions: PartyWalletTransaction[];
  }) => void;
  onProfileUpdated?: (profile: PartyUserProfile) => void;
  onGiftSentLocal?: (event: PartyGiftSendEvent) => void;
  onOpenWallet: () => void;
  onToast: (message: string) => void;
  onClose: () => void;
}

export function PartyGiftDrawerModal({
  room,
  profile,
  sessionToken,
  initialTargetPartyId,
  canUseGifting,
  onWalletUpdated,
  onProfileUpdated,
  onGiftSentLocal,
  onOpenWallet,
  onToast,
  onClose,
}: PartyGiftDrawerModalProps) {
  const recipients = useMemo(() => {
    const map = new Map<
      string,
      { partyId: string; name: string; dp: string; roleLabel: string }
    >();
    const hostIsMe = room.hostPartyId === profile.partyId;
    map.set(room.hostPartyId, {
      partyId: room.hostPartyId,
      name: room.hostName,
      dp: room.hostDp,
      roleLabel: hostIsMe ? "Host · You" : "Host",
    });
    for (const seat of room.seats) {
      if (seat.occupantPartyId && seat.occupant) {
        if (!map.has(seat.occupantPartyId)) {
          const isMe = seat.occupantPartyId === profile.partyId;
          map.set(seat.occupantPartyId, {
            partyId: seat.occupantPartyId,
            name: seat.occupant.name,
            dp: seat.occupant.dp,
            roleLabel: isMe ? `Seat ${seat.seatIndex + 1} · You` : `Seat ${seat.seatIndex + 1}`,
          });
        }
      }
    }
    if (!map.has(profile.partyId)) {
      map.set(profile.partyId, {
        partyId: profile.partyId,
        name: profile.name,
        dp: profile.dp,
        roleLabel: "Self · You",
      });
    }
    return Array.from(map.values());
  }, [profile.dp, profile.name, profile.partyId, room.hostDp, room.hostName, room.hostPartyId, room.seats]);

  const otherSeatedCount = useMemo(() => {
    const unique = new Set<string>();
    for (const seat of room.seats) {
      if (seat.occupantPartyId && seat.occupantPartyId !== profile.partyId) {
        unique.add(seat.occupantPartyId);
      }
    }
    return unique.size;
  }, [profile.partyId, room.seats]);

  const [targetMode, setTargetMode] = useState<"single" | "all_seated">("single");
  const [selectedRecipientId, setSelectedRecipientId] = useState<string>(
    initialTargetPartyId || room.hostPartyId
  );
  const [categoryFilter, setCategoryFilter] = useState<"all" | PartyGiftCategory>("all");
  const [selectedGift, setSelectedGift] = useState<PartyGiftCatalogItem>(PARTY_GIFT_CATALOG[0]);
  const [quantity, setQuantity] = useState<1 | 5 | 10 | 66>(1);
  const [sending, setSending] = useState(false);

  const visibleGifts = useMemo(
    () =>
      categoryFilter === "all"
        ? PARTY_GIFT_CATALOG
        : PARTY_GIFT_CATALOG.filter((g) => g.category === categoryFilter),
    [categoryFilter]
  );

  const walletCoins = Math.max(0, Math.round(profile.walletCoins || 0));
  const multiplierCount = targetMode === "all_seated" ? Math.max(1, otherSeatedCount) : 1;
  const totalCost = selectedGift.coins * quantity * multiplierCount;
  const canAfford = walletCoins >= totalCost;
  const isAdminTrial = Boolean(profile.isOfficialAdmin || profile.isPlatformAdmin);
  const recipientDiamonds = Math.floor(totalCost * PARTY_WALLET_CONFIG.hostDiamondSharePct);

  const handleSend = async () => {
    if (!canUseGifting) {
      onToast("Live gifting service is not started yet (Admin trial only).");
      return;
    }
    if (targetMode === "all_seated" && otherSeatedCount === 0) {
      onToast("No other seated speakers on mic to send All-Seated gift.");
      return;
    }
    if (!canAfford) {
      onToast(`Need ${totalCost.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.coinName} in Wallet.`);
      return;
    }
    setSending(true);
    try {
      const res = await sendPartyRoomGift(
        room.roomId,
        {
          giftId: selectedGift.id,
          quantity,
          targetMode,
          targetPartyId: targetMode === "single" ? selectedRecipientId : undefined,
        },
        sessionToken
      );
      onWalletUpdated({
        walletCoins: res.walletCoins,
        withdrawalDiamonds: res.withdrawalDiamonds,
        walletTransactions: res.walletTransactions,
      });
      if (res.profile) {
        onProfileUpdated?.(res.profile);
      }
      onGiftSentLocal?.(res.giftEvent);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not send gift.");
    } finally {
      setSending(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[185] flex items-end justify-center bg-black/25"
    >
      <motion.div
        initial={{ y: 52, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 52, opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        className="flex h-[52dvh] max-h-[470px] min-h-[340px] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border-t border-x border-stone-200 bg-white text-stone-900 shadow-[0_-16px_45px_rgba(0,0,0,0.38)]"
      >
        {/* Top Bar + Recipients + Categories */}
        <div className="shrink-0 border-b border-stone-100 bg-white px-3 pt-2.5 pb-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#E11D48]">
                <Gift className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-extrabold text-stone-950">Couple &amp; Mood Gifts</h3>
                  <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[9px] font-extrabold text-[#E11D48]">
                    10–15s FX
                  </span>
                </div>
                <p className="truncate text-[10px] text-stone-500">
                  {canUseGifting
                    ? isAdminTrial
                      ? "Combo plays once with ×N badge · 75% Host"
                      : "Realistic couple FX · Combo plays once"
                    : "Coming Soon · Admin Trial Only"}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWallet();
                }}
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100"
              >
                <Coins className="h-3 w-3 text-amber-500" />
                <span className="font-mono-tabular">{walletCoins.toLocaleString("en-IN")}</span>
                <Wallet className="h-3 w-3 text-amber-700" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Gift Drawer"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setTargetMode("all_seated")}
              className={`flex h-8 shrink-0 items-center gap-1 rounded-xl border px-2 text-[10px] font-extrabold whitespace-nowrap transition-colors ${
                targetMode === "all_seated"
                  ? "border-[#E11D48] bg-rose-50 text-[#E11D48]"
                  : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
              }`}
            >
              <Users className="h-3 w-3" />
              <span>All ({otherSeatedCount})</span>
            </button>

            {recipients.map((rec) => {
              const selected = targetMode === "single" && selectedRecipientId === rec.partyId;
              return (
                <button
                  key={rec.partyId}
                  type="button"
                  onClick={() => {
                    setTargetMode("single");
                    setSelectedRecipientId(rec.partyId);
                  }}
                  className={`flex h-8 shrink-0 items-center gap-1.5 rounded-xl border px-2 transition-colors ${
                    selected
                      ? "border-[#E11D48] bg-rose-50 text-[#E11D48]"
                      : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                  }`}
                >
                  <PartyAvatar dp={rec.dp} name={rec.name} size="xs" />
                  <div className="text-left leading-none">
                    <p className="max-w-[68px] truncate text-[10px] font-extrabold">{rec.name}</p>
                    <p className="text-[8px] font-semibold text-stone-400">{rec.roleLabel}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-1.5 flex items-center gap-1 overflow-x-auto">
            {GIFT_CATEGORY_TABS.map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setCategoryFilter(tabItem.id)}
                className={`h-7 shrink-0 rounded-lg px-2.5 text-[11px] font-extrabold whitespace-nowrap transition-colors ${
                  categoryFilter === tabItem.id
                    ? "bg-stone-950 text-white"
                    : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                }`}
              >
                {tabItem.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Gift Grid */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-[#FAFAFA] p-2.5">
          {!canUseGifting && (
            <div className="mb-2 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900">
              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>Gifting paused for public users — preview catalog below.</span>
            </div>
          )}

          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
            {visibleGifts.map((gift) => {
              const isSelected = selectedGift.id === gift.id;
              return (
                <button
                  key={gift.id}
                  type="button"
                  onClick={() => setSelectedGift(gift)}
                  className={`flex flex-col items-center rounded-xl border px-1.5 py-2 text-center transition-all ${
                    isSelected
                      ? "border-[#E11D48] bg-rose-50/80 shadow-xs ring-1 ring-rose-500/30"
                      : "border-stone-200/90 bg-white hover:border-stone-300"
                  }`}
                >
                  <div className="flex h-9 w-9 items-center justify-center">
                    <GiftEmblemArtwork effectId={gift.effectId} className="h-8 w-8" />
                  </div>
                  <p className="mt-1 w-full truncate text-[10px] font-extrabold text-stone-900">
                    {gift.name}
                  </p>
                  <p className="font-mono-tabular mt-0.5 inline-flex items-center gap-0.5 text-[10px] font-black text-amber-700">
                    <Coins className="h-2.5 w-2.5 text-amber-500" />
                    <span>{gift.coins.toLocaleString("en-IN")}</span>
                  </p>
                  <p className="text-[8px] font-bold text-stone-400">
                    {Math.round(gift.durationMs / 1000)}s FX
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sticky Bottom Combo & Send Bar */}
        <div className="shrink-0 border-t border-stone-200 bg-white px-3 py-2 pb-[calc(env(safe-area-inset-bottom)+8px)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {([1, 5, 10, 66] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuantity(q)}
                  className={`font-mono-tabular h-9 min-w-[36px] rounded-lg border px-2 text-[11px] font-extrabold transition-colors ${
                    quantity === q
                      ? "border-stone-950 bg-stone-950 text-white"
                      : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  ×{q}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={!canUseGifting || !canAfford || sending}
              onClick={() => void handleSend()}
              className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-colors sm:max-w-[235px] ${
                !canUseGifting
                  ? "cursor-not-allowed bg-stone-200 text-stone-500"
                  : !canAfford
                    ? "bg-amber-100 text-amber-900"
                    : "bg-[#E11D48] text-white hover:bg-rose-700 disabled:opacity-50"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {!canUseGifting
                  ? "Coming Soon"
                  : sending
                    ? "Sending..."
                    : !canAfford
                      ? `Need ${totalCost.toLocaleString("en-IN")} Coins`
                      : `Send · ${totalCost.toLocaleString("en-IN")} (+${recipientDiamonds.toLocaleString("en-IN")} 💎)`}
              </span>
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ==================== COMPACT LOWER-STAGE GIFT TICKER (NEVER COVERS HOST DP) ==================== */

export function PartyStickyGiftBanner({
  events,
  onClearExpired,
}: {
  events: PartyGiftSendEvent[];
  onClearExpired?: (eventId: string) => void;
}) {
  const latest = events[events.length - 1] || null;
  const onClearRef = useRef(onClearExpired);
  onClearRef.current = onClearExpired;

  useEffect(() => {
    if (!latest || !onClearRef.current) return;
    // Clean short auto-dismiss so it never lingers stuck on screen
    const t = window.setTimeout(() => {
      onClearRef.current?.(latest.eventId);
    }, 6_000);
    return () => window.clearTimeout(t);
  }, [latest?.eventId, latest?.quantity]);

  if (!latest) return null;

  return (
    <AnimatePresence mode="popLayout">
      <motion.div
        key={latest.eventId}
        initial={{ opacity: 0, x: -20, scale: 0.94 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        exit={{ opacity: 0, x: 20, scale: 0.94 }}
        className="pointer-events-none flex w-fit max-w-[92vw] items-center gap-2 rounded-2xl border border-[#FDE047]/50 bg-gradient-to-r from-[#260915]/92 via-[#5A1127]/90 to-[#1A0810]/92 px-2.5 py-1.5 text-white shadow-lg backdrop-blur-md"
      >
        <PartyAvatar dp={latest.senderDp} name={latest.senderName} level={latest.senderLevel} size="xs" />
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1 text-[10px] font-extrabold">
            <span className="max-w-[74px] truncate text-[#FDE047]">{latest.senderName}</span>
            <ArrowRight className="h-2.5 w-2.5 shrink-0 text-amber-200" />
            <span className="max-w-[74px] truncate text-rose-200">{latest.recipientName}</span>
          </div>
          <p className="font-mono-tabular flex items-center gap-1 text-[9px] font-bold text-amber-100/90">
            <span className="truncate">{latest.giftName}</span>
            <span className="inline-flex items-center gap-0.5 text-sky-200">
              · +{latest.diamondsCredited.toLocaleString("en-IN")} <Gem className="h-2.5 w-2.5" />
            </span>
          </p>
        </div>
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-black/30">
          <GiftEmblemArtwork effectId={latest.effectId} className="h-6 w-6" />
        </div>
        <motion.span
          key={`qty-${latest.quantity}`}
          initial={{ scale: 1.35 }}
          animate={{ scale: 1 }}
          className="font-mono-tabular rounded-xl bg-[#E11D48] px-2 py-0.5 text-xs font-black text-white shadow-xs"
        >
          ×{latest.quantity}
        </motion.span>
      </motion.div>
    </AnimatePresence>
  );
}

/* ==================== 10–15s REALISTIC COUPLE & EMOTION CINEMA OVERLAY ==================== */

function resolveGiftEffectTier(totalCoins: number): 1 | 2 | 3 | 4 | 5 {
  const c = Math.max(0, Number(totalCoins || 0));
  if (c >= 19999) return 5;
  if (c >= 4999) return 4;
  if (c >= 599) return 3;
  if (c >= 149) return 2;
  return 1;
}

type EmotionScene = "angry" | "sad" | "kiss" | "hug" | "romantic" | "royal";

function resolveEmotionScene(effectId: PartyGiftEffectId): EmotionScene {
  switch (effectId) {
    case "angry_storm":
    case "jealous_fire":
      return "angry";
    case "sad_rain":
    case "broken_heart":
    case "tears_pillow":
    case "pout_sorry":
      return "sad";
    case "flying_lips":
    case "sweet_kiss":
    case "forehead_kiss":
      return "kiss";
    case "warm_hug":
    case "couple_blush":
    case "heartbeat_pair":
      return "hug";
    case "honeymoon_yacht":
    case "proposal_fireworks":
    case "royal_wedding_palace":
      return "royal";
    default:
      return "romantic";
  }
}

const PARTICLE_SEEDS = Array.from({ length: 36 }, (_, idx) => ({
  id: idx,
  leftPct: ((idx * 37 + 9) % 92) + 4,
  delay: (idx % 9) * 0.45,
  driftX: ((idx % 5) - 2) * 34,
  scale: 0.72 + (idx % 4) * 0.22,
  rotate: ((idx % 7) - 3) * 38,
  speed: 2.8 + (idx % 5) * 0.55,
}));

const FIREWORK_ORIGINS = [
  { left: "20%", top: "24%", delay: 0.4, color: "#FDE047" },
  { left: "80%", top: "20%", delay: 1.1, color: "#FB7185" },
  { left: "50%", top: "17%", delay: 1.9, color: "#38BDF8" },
  { left: "26%", top: "48%", delay: 2.6, color: "#C084FC" },
  { left: "74%", top: "46%", delay: 3.3, color: "#F59E0B" },
];

export function PartyFullScreenGiftOverlay({
  queue,
  muted,
  onConsumeHead,
}: {
  queue: PartyGiftSendEvent[];
  muted?: boolean;
  onConsumeHead: (eventId: string) => void;
}) {
  const activeEvent = queue[0] || null;
  const onConsumeHeadRef = useRef(onConsumeHead);
  onConsumeHeadRef.current = onConsumeHead;

  // Effect runs ONLY when activeEvent.eventId changes -> Combo updates (quantity++) NEVER restart the animation!
  useEffect(() => {
    if (!activeEvent) return;
    playGiftTierSound(activeEvent.totalCoins, muted, activeEvent.effectId);
    const tier = resolveGiftEffectTier(activeEvent.totalCoins);
    const defaultMs =
      tier === 5 ? 14800 : tier === 4 ? 13600 : tier === 3 ? 12500 : tier === 2 ? 11200 : 10000;
    const duration = Math.max(10000, Math.min(15500, activeEvent.durationMs || defaultMs));
    const timer = window.setTimeout(() => {
      onConsumeHeadRef.current(activeEvent.eventId);
    }, duration);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEvent?.eventId]);

  const effectTier = activeEvent ? resolveGiftEffectTier(activeEvent.totalCoins) : 1;
  const scene = activeEvent ? resolveEmotionScene(activeEvent.effectId) : "romantic";
  const particleCount = effectTier === 5 ? 36 : effectTier === 4 ? 30 : effectTier === 3 ? 24 : effectTier === 2 ? 18 : 14;
  const visibleParticles = PARTICLE_SEEDS.slice(0, particleCount);
  const durationSec = activeEvent ? Math.max(10, Math.min(15, (activeEvent.durationMs || 11000) / 1000)) : 11;

  const moodTag =
    scene === "angry"
      ? activeEvent?.effectId === "jealous_fire"
        ? "JEALOUS FLAME STORM"
        : "ANGRY THUNDER RAGE"
      : scene === "sad"
        ? activeEvent?.effectId === "broken_heart"
          ? "BROKEN HEART RAIN"
          : activeEvent?.effectId === "pout_sorry"
            ? "SORRY POUT MOMENT"
            : "EMOTIONAL TEAR RAIN"
        : scene === "kiss"
          ? "COUPLE KISS PREMIERE"
          : scene === "hug"
            ? "WARM COUPLE EMBRACE"
            : scene === "royal"
              ? "ROYAL COUPLE PREMIERE"
              : "ROMANTIC COUPLE FX";

  const backdropStyle =
    scene === "angry"
      ? "radial-gradient(circle at 50% 42%, rgba(239,68,68,0.52) 0%, rgba(69,10,10,0.82) 55%, rgba(10,6,8,0.92) 100%)"
      : scene === "sad"
        ? "radial-gradient(circle at 50% 35%, rgba(56,189,248,0.34) 0%, rgba(15,23,42,0.82) 60%, rgba(7,12,24,0.93) 100%)"
        : scene === "kiss"
          ? "radial-gradient(circle at 50% 44%, rgba(244,63,94,0.55) 0%, rgba(88,12,38,0.78) 58%, rgba(18,4,12,0.9) 100%)"
          : scene === "hug"
            ? "radial-gradient(circle at 50% 45%, rgba(236,72,153,0.48) 0%, rgba(80,14,48,0.74) 60%, rgba(16,6,18,0.88) 100%)"
            : scene === "royal"
              ? `radial-gradient(circle at 50% 42%, ${activeEvent?.accentHex || "#F59E0B"}70 0%, rgba(36,10,48,0.84) 54%, rgba(7,5,14,0.95) 100%)`
              : `radial-gradient(circle at 50% 45%, ${activeEvent?.accentHex || "#E11D48"}48 0%, rgba(34,10,24,0.72) 62%, rgba(10,5,12,0.86) 100%)`;

  return (
    <AnimatePresence mode="wait">
      {activeEvent && (
        <motion.div
          key={activeEvent.eventId}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45 }}
          className="pointer-events-none fixed inset-0 z-[220] overflow-hidden"
        >
          {/* Full-screen Emotion Atmospheric Wash */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.94, 0.9, 0.85, 0] }}
            transition={{ duration: durationSec, times: [0, 0.08, 0.5, 0.9, 1] }}
            className="absolute inset-0"
            style={{ background: backdropStyle }}
          />

          {/* ANGRY SCENE: Lightning flashes & jagged bolt */}
          {scene === "angry" && (
            <>
              <motion.div
                animate={{ opacity: [0, 0, 0.65, 0, 0.8, 0, 0, 0.5, 0] }}
                transition={{ duration: 3.4, repeat: Infinity, ease: "easeOut" }}
                className="absolute inset-0 bg-red-100/40 mix-blend-screen"
              />
              <svg
                viewBox="0 0 100 100"
                className="pointer-events-none absolute top-0 left-1/4 h-[68vh] w-36 opacity-80"
                aria-hidden="true"
              >
                <motion.path
                  d="M55 0 L38 30 L52 34 L30 74 L46 76 L26 100"
                  stroke="#FEF08A"
                  strokeWidth="3.2"
                  fill="none"
                  strokeLinecap="round"
                  animate={{ opacity: [0, 1, 0, 0, 0.9, 0] }}
                  transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 0.8 }}
                />
              </svg>
              <svg
                viewBox="0 0 100 100"
                className="pointer-events-none absolute top-0 right-1/5 h-[62vh] w-32 opacity-75"
                aria-hidden="true"
              >
                <motion.path
                  d="M45 0 L62 28 L47 34 L68 72 L52 75 L72 100"
                  stroke="#FCA5A5"
                  strokeWidth="2.8"
                  fill="none"
                  strokeLinecap="round"
                  animate={{ opacity: [0, 0, 0.95, 0, 0.75, 0] }}
                  transition={{ duration: 3.1, repeat: Infinity, repeatDelay: 0.6 }}
                />
              </svg>
            </>
          )}

          {/* SAD SCENE: Slanted falling rain streaks */}
          {scene === "sad" &&
            PARTICLE_SEEDS.slice(0, 26).map((p) => (
              <motion.div
                key={`rain-${p.id}`}
                initial={{ y: "-12vh", x: `${p.leftPct}vw`, opacity: 0 }}
                animate={{ y: "108vh", x: `${p.leftPct - 8}vw`, opacity: [0, 0.7, 0.65, 0] }}
                transition={{
                  duration: 1.15 + (p.id % 4) * 0.22,
                  delay: (p.id % 10) * 0.14,
                  repeat: Infinity,
                  ease: "linear",
                }}
                className="absolute top-0 left-0 h-14 w-[2px] rounded-full bg-gradient-to-b from-transparent via-sky-200/80 to-sky-400"
                style={{ transform: "rotate(12deg)" }}
              />
            ))}

          {/* ROYAL / ROMANTIC HIGH-TIER: Rotating volumetric rays */}
          {(scene === "royal" || effectTier >= 3) && scene !== "sad" && (
            <motion.div
              initial={{ rotate: 0, opacity: 0 }}
              animate={{ rotate: 180, opacity: [0, scene === "royal" ? 0.55 : 0.3, 0] }}
              transition={{ duration: durationSec, ease: "linear" }}
              className="absolute left-1/2 top-1/2 h-[150vmax] w-[150vmax] -translate-x-1/2 -translate-y-1/2"
              style={{
                background: `conic-gradient(from 0deg, transparent 0deg 22deg, ${activeEvent.accentHex}38 30deg, transparent 42deg 82deg, #FDE04735 92deg, transparent 106deg 160deg, ${activeEvent.accentHex}30 172deg, transparent 190deg 260deg, #FDE04730 272deg, transparent 288deg 360deg)`,
              }}
            />
          )}

          {/* Expanding Couple Pulse Rings */}
          {scene !== "sad" &&
            Array.from({ length: effectTier >= 4 ? 3 : 2 }).map((_, idx) => (
              <motion.div
                key={`ring-${idx}`}
                initial={{ scale: 0.25, opacity: 0.8 }}
                animate={{ scale: [0.25, effectTier >= 4 ? 2.5 : 1.9], opacity: [0.8, 0] }}
                transition={{
                  duration: 2.2,
                  delay: idx * 0.75,
                  repeat: Infinity,
                  ease: "easeOut",
                }}
                className="absolute left-1/2 top-1/2 h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
                style={{ borderColor: idx % 2 === 0 ? "#FDE047B0" : `${activeEvent.accentHex}C0` }}
              />
            ))}

          {/* Royal Couple Fireworks */}
          {(scene === "royal" || effectTier === 5) &&
            FIREWORK_ORIGINS.map((fw, idx) => (
              <motion.div
                key={`fw-${idx}`}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: [0, 2.3, 2.7], opacity: [0, 1, 0] }}
                transition={{
                  duration: 1.9,
                  delay: fw.delay,
                  repeat: Infinity,
                  repeatDelay: 1.6,
                  ease: "easeOut",
                }}
                className="absolute h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  left: fw.left,
                  top: fw.top,
                  boxShadow: `0 0 0 3px ${fw.color}88, 0 0 40px ${fw.color}CC, inset 0 0 24px ${fw.color}66`,
                }}
              />
            ))}

          {/* Continuous Looping Emotion Particles (10-15s full span) */}
          {visibleParticles.map((p) => (
            <motion.div
              key={p.id}
              initial={{
                y: scene === "sad" || scene === "romantic" ? "-10vh" : "104vh",
                x: `${p.leftPct}vw`,
                opacity: 0,
                rotate: 0,
                scale: p.scale,
              }}
              animate={{
                y: scene === "sad" || scene === "romantic" ? "106vh" : "-12vh",
                x: `calc(${p.leftPct}vw + ${p.driftX}px)`,
                opacity: [0, 1, 0.95, 0],
                rotate: p.rotate,
              }}
              transition={{
                duration: p.speed,
                delay: p.delay,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="absolute top-0 left-0"
            >
              {scene === "kiss" ? (
                <span className="text-2xl drop-shadow-[0_4px_10px_rgba(244,63,94,0.85)]">💋</span>
              ) : scene === "sad" ? (
                <span className="text-xl drop-shadow-[0_2px_8px_rgba(56,189,248,0.8)]">💧</span>
              ) : scene === "angry" ? (
                <Flame
                  className="h-5 w-5 drop-shadow-[0_0_8px_rgba(239,68,68,0.9)]"
                  style={{ color: p.id % 2 === 0 ? "#FDE047" : "#EF4444" }}
                />
              ) : scene === "hug" ? (
                <Heart
                  className="h-5 w-5 fill-rose-400 text-rose-300 drop-shadow-[0_0_10px_rgba(244,63,94,0.8)]"
                />
              ) : scene === "romantic" ? (
                <div
                  className="h-4 w-3 shadow-sm"
                  style={{
                    background: p.id % 3 === 0 ? "#FDE047" : "#FB7185",
                    borderRadius: "75% 15% 75% 15%",
                  }}
                />
              ) : (
                <Sparkles
                  className="h-5 w-5 drop-shadow-md"
                  style={{ color: p.id % 2 === 0 ? "#FDE047" : activeEvent.accentHex }}
                />
              )}
            </motion.div>
          ))}

          {/* Center-Stage Hero Couple Showcase */}
          <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
            <motion.div
              animate={
                scene === "angry"
                  ? { x: [0, -6, 6, -5, 5, 0], scale: [0.95, 1.08, 1.02] }
                  : scene === "sad"
                    ? { y: [0, 8, 0], opacity: [0.95, 0.85, 0.95] }
                    : { y: [0, -10, 0], scale: [0.98, 1.06, 0.98] }
              }
              transition={{
                duration: scene === "angry" ? 0.65 : 2.6,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="relative flex flex-col items-center"
            >
              <div
                className="absolute inset-0 rounded-full blur-3xl"
                style={{ backgroundColor: `${activeEvent.accentHex}70` }}
              />
              <GiftEmblemArtwork
                effectId={activeEvent.effectId}
                className={
                  effectTier === 5
                    ? "relative h-52 w-64 drop-shadow-[0_24px_55px_rgba(0,0,0,0.75)] sm:h-60 sm:w-72"
                    : effectTier >= 3
                      ? "relative h-44 w-52 drop-shadow-[0_20px_46px_rgba(0,0,0,0.68)]"
                      : "relative h-36 w-40 drop-shadow-[0_16px_38px_rgba(0,0,0,0.6)]"
                }
              />
            </motion.div>

            {/* Couple Portrait Medallion (Sender + Recipient together!) */}
            <motion.div
              initial={{ y: 20, scale: 0.9, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              className={`mt-4 flex max-w-[94vw] items-center gap-3 rounded-3xl px-4 py-2.5 text-white shadow-2xl backdrop-blur-md ${
                effectTier >= 4
                  ? "border-2 border-amber-300/80 bg-gradient-to-r from-[#28093B]/92 via-[#5E1148]/92 to-[#28093B]/92"
                  : scene === "angry"
                    ? "border border-red-400/70 bg-red-950/88"
                    : scene === "sad"
                      ? "border border-sky-300/50 bg-slate-950/85"
                      : "border border-rose-300/50 bg-stone-950/82"
              }`}
            >
              <div className="flex shrink-0 items-center">
                <div className="rounded-full ring-2 ring-amber-300">
                  <PartyAvatar dp={activeEvent.senderDp} name={activeEvent.senderName} size="sm" />
                </div>
                <motion.span
                  animate={{ scale: [1, 1.28, 1] }}
                  transition={{ duration: 1.1, repeat: Infinity }}
                  className="-mx-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-stone-950 text-xs shadow-lg"
                >
                  {scene === "angry"
                    ? "⚡"
                    : scene === "sad"
                      ? "💔"
                      : scene === "kiss"
                        ? "💋"
                        : scene === "hug"
                          ? "🤗"
                          : "💞"}
                </motion.span>
                <div className="rounded-full ring-2 ring-rose-300">
                  <PartyAvatar dp={activeEvent.recipientDp} name={activeEvent.recipientName} size="sm" />
                </div>
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1 text-xs font-extrabold">
                  <span className="max-w-[96px] truncate text-amber-300">{activeEvent.senderName}</span>
                  <ArrowRight className="h-3 w-3 shrink-0 text-white/60" />
                  <span className="max-w-[96px] truncate text-rose-300">{activeEvent.recipientName}</span>
                </div>
                <p className="font-mono-tabular mt-0.5 text-[10px] font-bold text-amber-100/90">
                  {activeEvent.giftName} · +{activeEvent.diamondsCredited.toLocaleString("en-IN")}{" "}
                  {PARTY_WALLET_CONFIG.diamondShortName}
                </p>
              </div>

              {/* Dynamic Combo Counter Badge (updates live WITHOUT restarting animation) */}
              <motion.div
                key={`combo-${activeEvent.quantity}`}
                initial={{ scale: 0.65 }}
                animate={{ scale: [0.65, 1.32, 1] }}
                transition={{ duration: 0.35 }}
                className={`font-mono-tabular rounded-2xl px-3 py-1 text-sm font-black shadow-lg ${
                  effectTier === 5 ? "bg-amber-400 text-stone-950" : "bg-[#E11D48] text-white"
                }`}
              >
                ×{activeEvent.quantity}
              </motion.div>
            </motion.div>

            {/* Scene & Duration Ribbon */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`mt-2.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-black tracking-wider uppercase backdrop-blur-xs ${
                scene === "angry"
                  ? "border border-red-400/50 bg-red-600/30 text-red-100"
                  : scene === "sad"
                    ? "border border-sky-300/40 bg-sky-500/20 text-sky-100"
                    : effectTier >= 4
                      ? "border border-amber-300/60 bg-amber-400/25 text-amber-100"
                      : "border border-rose-300/40 bg-rose-500/20 text-rose-100"
              }`}
            >
              {effectTier >= 4 ? (
                <Crown className="h-3.5 w-3.5 text-amber-300" />
              ) : (
                <Sparkles className="h-3 w-3" />
              )}
              <span>{moodTag}</span>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
