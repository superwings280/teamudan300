import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Coins,
  Crown,
  Gem,
  Gift,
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

/* ==================== BESPOKE VECTOR GIFT EMBLEM ICONS ==================== */

export function GiftEmblemArtwork({
  effectId,
  className = "h-10 w-10",
}: {
  effectId: PartyGiftEffectId;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");

  switch (effectId) {
    case "lucky_clover":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M32 34 C32 45 28 54 22 58" stroke="#15803D" strokeWidth="4" strokeLinecap="round" fill="none" />
          <circle cx="24" cy="22" r="10" fill="#10B981" />
          <circle cx="40" cy="22" r="10" fill="#059669" />
          <circle cx="24" cy="36" r="10" fill="#059669" />
          <circle cx="40" cy="36" r="10" fill="#34D399" />
          <circle cx="32" cy="29" r="5" fill="#FDE047" />
        </svg>
      );
    case "heart_pop":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-hp`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FB7185" />
              <stop offset="100%" stopColor="#E11D48" />
            </linearGradient>
          </defs>
          <path
            d="M32 54 C14 42 8 30 8 21 C8 13 14 8 21 8 C26 8 30 11 32 15 C34 11 38 8 43 8 C50 8 56 13 56 21 C56 30 50 42 32 54 Z"
            fill={`url(#${uid}-hp)`}
          />
          <ellipse cx="21" cy="18" rx="4.5" ry="2.6" transform="rotate(-25 21 18)" fill="#FFE4E6" opacity="0.65" />
        </svg>
      );
    case "rose_petals":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}-rose`} cx="45%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FB7185" />
              <stop offset="60%" stopColor="#E11D48" />
              <stop offset="100%" stopColor="#881337" />
            </radialGradient>
          </defs>
          <path d="M32 34 L32 58" stroke="#15803D" strokeWidth="4" strokeLinecap="round" />
          <path d="M32 46 Q45 41 47 49 Q37 53 32 46 Z" fill="#22C55E" />
          <path d="M32 42 Q19 37 17 45 Q27 49 32 42 Z" fill="#16A34A" />
          <circle cx="32" cy="24" r="15" fill={`url(#${uid}-rose)`} />
          <path d="M22 22 C24 14 40 14 42 22 C43 29 36 35 32 35 C28 35 21 29 22 22 Z" fill="#F43F5E" />
          <path d="M27 21 C28 17 36 17 37 21 C37 25 34 28 32 28 C30 28 27 25 27 21 Z" fill="#FFE4E6" opacity="0.45" />
        </svg>
      );
    case "neon_mic":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-mic`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
          </defs>
          <rect x="22" y="8" width="20" height="28" rx="10" fill={`url(#${uid}-mic)`} />
          <path d="M16 28 A16 16 0 0 0 48 28" stroke="#334155" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M32 44 V56 M23 56 H41" stroke="#334155" strokeWidth="4" strokeLinecap="round" />
          <line x1="25" y1="16" x2="39" y2="16" stroke="#92400E" strokeWidth="2" />
          <line x1="25" y1="22" x2="39" y2="22" stroke="#92400E" strokeWidth="2" />
        </svg>
      );
    case "champagne_toast":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M18 14 L28 14 L26 32 L16 30 Z" fill="#FDE047" stroke="#D97706" strokeWidth="2" />
          <path d="M36 14 L46 14 L48 30 L38 32 Z" fill="#FEF08A" stroke="#D97706" strokeWidth="2" />
          <path d="M21 31 L18 52 M13 52 H24" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
          <path d="M43 31 L46 52 M40 52 H51" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
          <circle cx="32" cy="10" r="3" fill="#FBBF24" />
          <circle cx="27" cy="7" r="2" fill="#FDE047" />
          <circle cx="37" cy="8" r="2" fill="#FDE047" />
        </svg>
      );
    case "crystal_perfume":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-perf`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#C4B5FD" />
              <stop offset="55%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#5B21B6" />
            </linearGradient>
          </defs>
          <rect x="25" y="10" width="14" height="8" rx="3" fill="#FDE047" />
          <rect x="28" y="18" width="8" height="4" fill="#CBD5E1" />
          <polygon points="18,24 46,24 52,44 32,56 12,44" fill={`url(#${uid}-perf)`} />
          <polygon points="22,27 32,27 29,50 17,42" fill="#EDE9FE" opacity="0.45" />
          <circle cx="48" cy="18" r="3" fill="#FDE047" />
        </svg>
      );
    case "velvet_teddy":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="19" cy="17" r="7" fill="#D97706" />
          <circle cx="45" cy="17" r="7" fill="#D97706" />
          <circle cx="32" cy="26" r="14" fill="#F59E0B" />
          <ellipse cx="32" cy="46" rx="14" ry="11" fill="#D97706" />
          <ellipse cx="32" cy="30" rx="6" ry="4.5" fill="#FEF3C7" />
          <circle cx="27" cy="23" r="2.2" fill="#1E293B" />
          <circle cx="37" cy="23" r="2.2" fill="#1E293B" />
          <path d="M32 51 C26 47 23 42 26 39 C29 37 32 40 32 41 C32 40 35 37 38 39 C41 42 38 47 32 51 Z" fill="#E11D48" />
        </svg>
      );
    case "firework_burst":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="28" r="6" fill="#FDE047" />
          <path d="M32 6 V17 M32 39 V52 M10 28 H21 M43 28 H54 M16 12 L24 20 M40 36 L48 44 M48 12 L40 20 M24 36 L16 44" stroke="#F97316" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="32" cy="6" r="3" fill="#FB7185" />
          <circle cx="16" cy="12" r="3" fill="#38BDF8" />
          <circle cx="48" cy="12" r="3" fill="#FDE047" />
          <circle cx="10" cy="28" r="3" fill="#34D399" />
          <circle cx="54" cy="28" r="3" fill="#FB7185" />
        </svg>
      );
    case "solitaire_ring":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-ring`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="50%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
          </defs>
          <circle cx="32" cy="39" r="16" fill="none" stroke={`url(#${uid}-ring)`} strokeWidth="6" />
          <polygon points="32,8 43,17 32,28 21,17" fill="#38BDF8" />
          <polygon points="32,8 43,17 32,19" fill="#BAE6FD" />
          <polygon points="32,28 43,17 32,19" fill="#0284C7" />
          <path d="M50 12 L52 17 L57 19 L52 21 L50 26 L48 21 L43 19 L48 17 Z" fill="#FDE047" />
        </svg>
      );
    case "royal_scepter":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <line x1="16" y1="52" x2="42" y2="24" stroke="#B45309" strokeWidth="6" strokeLinecap="round" />
          <line x1="16" y1="52" x2="42" y2="24" stroke="#FDE047" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="46" cy="18" r="10" fill="#F59E0B" stroke="#FEF08A" strokeWidth="2" />
          <polygon points="46,11 51,18 46,25 41,18" fill="#E11D48" />
        </svg>
      );
    case "empress_crown":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-crn`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          <path d="M10 46 L14 20 L25 32 L32 14 L39 32 L50 20 L54 46 Z" fill={`url(#${uid}-crn)`} />
          <rect x="10" y="46" width="44" height="7" rx="3" fill="#92400E" />
          <circle cx="32" cy="13" r="4" fill="#F43F5E" />
          <circle cx="14" cy="19" r="3" fill="#38BDF8" />
          <circle cx="50" cy="19" r="3" fill="#38BDF8" />
          <circle cx="32" cy="36" r="4" fill="#E11D48" />
        </svg>
      );
    case "diamond_chandelier":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <line x1="32" y1="6" x2="32" y2="20" stroke="#F59E0B" strokeWidth="3" />
          <path d="M14 28 Q32 18 50 28" stroke="#FDE047" strokeWidth="3" fill="none" />
          <polygon points="32,20 39,30 32,42 25,30" fill="#38BDF8" />
          <polygon points="16,28 21,36 16,45 11,36" fill="#7DD3FC" />
          <polygon points="48,28 53,36 48,45 43,36" fill="#7DD3FC" />
          <circle cx="32" cy="52" r="4" fill="#BAE6FD" />
        </svg>
      );
    case "golden_supercar":
      return (
        <svg viewBox="0 0 96 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-car`} x1="0" y1="0" x2="1" y2="0.4">
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="50%" stopColor="#F97316" />
              <stop offset="100%" stopColor="#EA580C" />
            </linearGradient>
          </defs>
          <path d="M8 42 L16 28 L34 22 L58 22 L76 30 L88 35 L88 44 L8 44 Z" fill={`url(#${uid}-car)`} />
          <polygon points="34,24 55,24 67,31 28,31" fill="#0F172A" />
          <circle cx="25" cy="45" r="9" fill="#1E293B" />
          <circle cx="25" cy="45" r="4.5" fill="#FDE047" />
          <circle cx="71" cy="45" r="9" fill="#1E293B" />
          <circle cx="71" cy="45" r="4.5" fill="#FDE047" />
          <ellipse cx="86" cy="36" rx="4" ry="2.2" fill="#FEF9C3" />
        </svg>
      );
    case "luxury_yacht":
      return (
        <svg viewBox="0 0 96 64" className={className} aria-hidden="true">
          <path d="M12 42 L84 42 L74 52 L20 52 Z" fill="#0284C7" />
          <path d="M22 42 L32 28 L66 28 L76 42 Z" fill="#F8FAFC" />
          <rect x="38" y="20" width="20" height="8" rx="2" fill="#38BDF8" />
          <path d="M6 55 Q24 50 42 55 T78 55 T92 55" stroke="#7DD3FC" strokeWidth="2.5" fill="none" />
        </svg>
      );
    case "private_jet":
      return (
        <svg viewBox="0 0 96 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-jet`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="60%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
          </defs>
          <path d="M12 36 L68 24 C78 22 86 26 86 30 C86 34 77 38 66 40 L16 44 Z" fill={`url(#${uid}-jet)`} />
          <polygon points="36,30 56,12 61,13 48,30" fill="#F59E0B" />
          <polygon points="36,39 58,54 63,52 49,38" fill="#D97706" />
          <polygon points="14,35 20,18 28,18 22,35" fill="#0F766E" />
          <ellipse cx="72" cy="29" rx="7" ry="2.5" fill="#0F172A" />
        </svg>
      );
    case "royal_throne":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="18" y="12" width="28" height="32" rx="6" fill="#E11D48" stroke="#F59E0B" strokeWidth="3" />
          <rect x="14" y="34" width="36" height="12" rx="3" fill="#F59E0B" />
          <rect x="16" y="46" width="6" height="10" fill="#B45309" />
          <rect x="42" y="46" width="6" height="10" fill="#B45309" />
          <polygon points="24,12 28,4 32,9 36,4 40,12" fill="#FDE047" />
        </svg>
      );
    case "imperial_phoenix":
      return (
        <svg viewBox="0 0 96 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-phx`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#F97316" />
              <stop offset="100%" stopColor="#DC2626" />
            </linearGradient>
          </defs>
          <path d="M48 34 C34 20 12 10 6 22 C16 28 24 34 36 42 Z" fill={`url(#${uid}-phx)`} />
          <path d="M48 34 C62 20 84 10 90 22 C80 28 72 34 60 42 Z" fill={`url(#${uid}-phx)`} />
          <path d="M48 16 C53 24 53 38 48 56 C43 38 43 24 48 16 Z" fill="#FDE047" />
          <circle cx="48" cy="18" r="5" fill="#FEF08A" />
        </svg>
      );
    case "cosmic_dragon":
      return (
        <svg viewBox="0 0 96 64" className={className} aria-hidden="true">
          <path d="M12 46 C22 18 46 12 68 24 C78 30 84 22 86 16 C78 34 66 44 46 42 C34 40 24 50 12 46 Z" fill="#9333EA" />
          <path d="M22 36 C32 22 50 18 68 28" stroke="#FDE047" strokeWidth="3" fill="none" />
          <circle cx="72" cy="22" r="4" fill="#FDE047" />
          <polygon points="75,25 90,22 82,31" fill="#F97316" />
        </svg>
      );
    case "galaxy_castle":
      return (
        <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-cas`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#DDD6FE" />
              <stop offset="100%" stopColor="#6D28D9" />
            </linearGradient>
          </defs>
          <rect x="20" y="30" width="40" height="26" rx="2" fill={`url(#${uid}-cas)`} />
          <rect x="13" y="24" width="11" height="32" fill="#7C3AED" />
          <rect x="56" y="24" width="11" height="32" fill="#7C3AED" />
          <rect x="33" y="16" width="14" height="40" fill="#8B5CF6" />
          <polygon points="18.5,12 11,24 26,24" fill="#F59E0B" />
          <polygon points="61.5,12 54,24 69,24" fill="#F59E0B" />
          <polygon points="40,4 30,17 50,17" fill="#FDE047" />
          <path d="M35 56 V44 A5 5 0 0 1 45 44 V56 Z" fill="#1E1B4B" />
        </svg>
      );
    case "sovereign_universe":
      return (
        <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
          <ellipse cx="40" cy="34" rx="32" ry="11" transform="rotate(-14 40 34)" fill="none" stroke="#FDE047" strokeWidth="3.5" />
          <circle cx="40" cy="32" r="15" fill="#F59E0B" />
          <circle cx="40" cy="32" r="10" fill="#7C3AED" />
          <path d="M31 28 L35 20 L40 25 L45 20 L49 28 Z" fill="#FEF08A" />
        </svg>
      );
  }
}

/* ==================== COMPACT STICKY BOTTOM GIFT DRAWER ==================== */

const GIFT_CATEGORY_TABS: { id: "all" | PartyGiftCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "classic", label: "Classic" },
  { id: "romance", label: "Romance" },
  { id: "luxury", label: "Luxury" },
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
      // Keep drawer compact & ready for combo taps unless user closes it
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
        className="flex h-[50dvh] max-h-[450px] min-h-[320px] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border-t border-x border-stone-200 bg-white text-stone-900 shadow-[0_-16px_45px_rgba(0,0,0,0.38)]"
      >
        {/* Compact Sticky Top Bar + Recipient Strip */}
        <div className="shrink-0 border-b border-stone-100 bg-white px-3 pt-2.5 pb-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#E11D48]">
                <Gift className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-extrabold text-stone-950">Send Gift</h3>
                  <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[9px] font-extrabold text-[#E11D48]">
                    75% Host Share
                  </span>
                </div>
                <p className="truncate text-[10px] text-stone-500">
                  {canUseGifting
                    ? isAdminTrial
                      ? "Admin Trial · Wealth XP +1/Coin"
                      : "Wealth XP +1/Coin · Sticky Screen FX"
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

          {/* Recipient Selector (includes Host & Self) */}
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

          {/* Category Tabs */}
          <div className="mt-1.5 flex items-center gap-1 overflow-x-auto">
            {GIFT_CATEGORY_TABS.map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setCategoryFilter(tabItem.id)}
                className={`h-7 shrink-0 rounded-lg px-2.5 text-[11px] font-extrabold transition-colors ${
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

        {/* Scrollable Compact Mini-Tile Gift Grid */}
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
              className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-colors sm:max-w-[230px] ${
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

/* ==================== STICKY ON-SCREEN LIVE GIFT BANNER ==================== */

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
    const t = window.setTimeout(() => {
      onClearRef.current?.(latest.eventId);
    }, 20_000);
    return () => window.clearTimeout(t);
  }, [latest?.eventId]);

  if (!latest) return null;

  return (
    <AnimatePresence mode="popLayout">
      <motion.div
        key={latest.eventId}
        initial={{ opacity: 0, x: -24, scale: 0.94 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        exit={{ opacity: 0, x: 24, scale: 0.94 }}
        className="pointer-events-none mx-auto mb-1 flex w-fit max-w-[94vw] items-center gap-2 rounded-2xl border border-[#FDE047]/55 bg-gradient-to-r from-[#2D0A18]/92 via-[#6D132B]/90 to-[#1F0A14]/92 px-2.5 py-1.5 text-white shadow-lg backdrop-blur-md"
      >
        <PartyAvatar dp={latest.senderDp} name={latest.senderName} level={latest.senderLevel} size="xs" />
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1 text-[10px] font-extrabold">
            <span className="max-w-[78px] truncate text-[#FDE047]">{latest.senderName}</span>
            <ArrowRight className="h-2.5 w-2.5 shrink-0 text-amber-200" />
            <span className="max-w-[78px] truncate text-rose-200">{latest.recipientName}</span>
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
        <span className="font-mono-tabular rounded-xl bg-[#E11D48] px-2 py-0.5 text-xs font-black text-white shadow-xs">
          ×{latest.quantity}
        </span>
      </motion.div>
    </AnimatePresence>
  );
}

/* ==================== 5-TIER VALUE-SCALED CINEMATIC GIFT OVERLAY ==================== */

function resolveGiftEffectTier(totalCoins: number): 1 | 2 | 3 | 4 | 5 {
  const c = Math.max(0, Number(totalCoins || 0));
  if (c >= 20000) return 5; // Mythic Sovereign Premiere
  if (c >= 5000) return 4; // Royal Cinema Flyby / Drive
  if (c >= 500) return 3; // Luxury Spotlight Gala
  if (c >= 100) return 2; // Spark Celebration Shower
  return 1; // Starter Soft Pop
}

const PARTICLE_SEEDS = Array.from({ length: 34 }, (_, idx) => ({
  id: idx,
  leftPct: ((idx * 37 + 11) % 92) + 4,
  delay: (idx % 7) * 0.12,
  driftX: ((idx % 5) - 2) * 38,
  scale: 0.65 + (idx % 5) * 0.2,
  rotate: ((idx % 7) - 3) * 50,
}));

const FIREWORK_ORIGINS = [
  { left: "22%", top: "24%", delay: 0.15, color: "#FDE047" },
  { left: "78%", top: "20%", delay: 0.45, color: "#FB7185" },
  { left: "50%", top: "18%", delay: 0.85, color: "#38BDF8" },
  { left: "30%", top: "48%", delay: 1.25, color: "#C084FC" },
  { left: "72%", top: "45%", delay: 1.6, color: "#F59E0B" },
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

  useEffect(() => {
    if (!activeEvent) return;
    playGiftTierSound(activeEvent.totalCoins, muted);
    const tier = resolveGiftEffectTier(activeEvent.totalCoins);
    const defaultMs = tier === 5 ? 6500 : tier === 4 ? 5200 : tier === 3 ? 3900 : tier === 2 ? 2900 : 2100;
    const duration = Math.max(1900, Math.min(7200, activeEvent.durationMs || defaultMs));
    const timer = window.setTimeout(() => {
      onConsumeHeadRef.current(activeEvent.eventId);
    }, duration);
    return () => window.clearTimeout(timer);
  }, [activeEvent?.eventId, activeEvent?.durationMs, activeEvent?.totalCoins, muted]);

  const effectTier = activeEvent ? resolveGiftEffectTier(activeEvent.totalCoins) : 1;
  const particleCount = effectTier === 5 ? 34 : effectTier === 4 ? 26 : effectTier === 3 ? 18 : effectTier === 2 ? 12 : 6;
  const visibleParticles = PARTICLE_SEEDS.slice(0, particleCount);

  const isRisingEffect =
    effectTier >= 5 ||
    activeEvent?.effectId === "imperial_phoenix" ||
    activeEvent?.effectId === "galaxy_castle" ||
    activeEvent?.effectId === "cosmic_dragon" ||
    activeEvent?.effectId === "sovereign_universe" ||
    activeEvent?.effectId === "firework_burst";

  const isVehicleHorizontal =
    activeEvent?.effectId === "golden_supercar" || activeEvent?.effectId === "luxury_yacht";

  return (
    <AnimatePresence mode="wait">
      {activeEvent && (
        <motion.div
          key={activeEvent.eventId}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="pointer-events-none fixed inset-0 z-[220] overflow-hidden"
        >
          {/* Tier-Scaled Atmospheric Lighting Wash */}
          {effectTier >= 2 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{
                opacity:
                  effectTier === 5
                    ? [0, 0.96, 0.9, 0]
                    : effectTier === 4
                      ? [0, 0.88, 0.8, 0]
                      : effectTier === 3
                        ? [0, 0.65, 0.55, 0]
                        : [0, 0.35, 0.25, 0],
              }}
              transition={{
                duration: (activeEvent.durationMs || 3800) / 1000,
                times: [0, 0.14, 0.82, 1],
              }}
              className="absolute inset-0"
              style={{
                background:
                  effectTier === 5
                    ? `radial-gradient(circle at 50% 42%, ${activeEvent.accentHex}75 0%, rgba(30, 10, 48, 0.82) 52%, rgba(7, 5, 14, 0.94) 100%)`
                    : effectTier === 4
                      ? `radial-gradient(circle at 50% 48%, ${activeEvent.accentHex}60 0%, rgba(16, 10, 24, 0.74) 60%, rgba(8, 6, 14, 0.88) 100%)`
                      : effectTier === 3
                        ? `radial-gradient(circle at 50% 45%, ${activeEvent.accentHex}45 0%, rgba(15, 10, 26, 0.42) 68%, transparent 100%)`
                        : `radial-gradient(circle at 50% 50%, ${activeEvent.accentHex}2A 0%, transparent 62%)`,
              }}
            />
          )}

          {/* Tier 3-5 Rotating Volumetric Light Rays */}
          {effectTier >= 3 && (
            <motion.div
              initial={{ rotate: 0, opacity: 0 }}
              animate={{ rotate: effectTier === 5 ? 180 : 90, opacity: [0, effectTier === 5 ? 0.55 : 0.32, 0] }}
              transition={{ duration: (activeEvent.durationMs || 4200) / 1000, ease: "linear" }}
              className="absolute left-1/2 top-1/2 h-[140vmax] w-[140vmax] -translate-x-1/2 -translate-y-1/2"
              style={{
                background: `conic-gradient(from 0deg, transparent 0deg 22deg, ${activeEvent.accentHex}38 30deg, transparent 42deg 82deg, #FDE04730 92deg, transparent 106deg 160deg, ${activeEvent.accentHex}30 172deg, transparent 190deg 260deg, #FDE04735 272deg, transparent 288deg 360deg)`,
              }}
            />
          )}

          {/* Tier 3-5 Expanding Shockwave Rings */}
          {effectTier >= 3 &&
            Array.from({ length: effectTier === 5 ? 3 : effectTier === 4 ? 2 : 1 }).map((_, idx) => (
              <motion.div
                key={`ring-${idx}`}
                initial={{ scale: 0.25, opacity: 0.85 }}
                animate={{ scale: [0.25, effectTier === 5 ? 2.6 : 2.0], opacity: [0.85, 0] }}
                transition={{
                  duration: effectTier === 5 ? 1.8 : 1.45,
                  delay: idx * 0.42,
                  repeat: Infinity,
                  ease: "easeOut",
                }}
                className="absolute left-1/2 top-1/2 h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
                style={{
                  borderColor: idx % 2 === 0 ? "#FDE047CC" : `${activeEvent.accentHex}CC`,
                }}
              />
            ))}

          {/* Tier 5 Mythic Multi-Burst Fireworks */}
          {effectTier === 5 &&
            FIREWORK_ORIGINS.map((fw, idx) => (
              <motion.div
                key={`fw-${idx}`}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: [0, 2.2, 2.6], opacity: [0, 1, 0] }}
                transition={{
                  duration: 1.4,
                  delay: fw.delay,
                  repeat: 2,
                  repeatDelay: 0.7,
                  ease: "easeOut",
                }}
                className="absolute h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  left: fw.left,
                  top: fw.top,
                  boxShadow: `0 0 0 3px ${fw.color}88, 0 0 36px ${fw.color}CC, inset 0 0 24px ${fw.color}66`,
                }}
              />
            ))}

          {/* Value-Scaled Particle Field */}
          {visibleParticles.map((p) => (
            <motion.div
              key={p.id}
              initial={{
                y: isRisingEffect ? "104vh" : effectTier === 1 ? "42vh" : "-8vh",
                x: effectTier === 1 ? "50vw" : `${p.leftPct}vw`,
                opacity: 0,
                rotate: 0,
                scale: p.scale * (effectTier >= 4 ? 1.25 : 0.9),
              }}
              animate={{
                y: isRisingEffect
                  ? "-14vh"
                  : effectTier === 1
                    ? `${30 + (p.id % 3) * 8}vh`
                    : "105vh",
                x:
                  effectTier === 1
                    ? `${36 + p.id * 6}vw`
                    : `calc(${p.leftPct}vw + ${p.driftX}px)`,
                opacity: [0, 1, 1, 0],
                rotate: p.rotate,
              }}
              transition={{
                duration: effectTier === 1 ? 1.5 : 2.3 + (p.id % 4) * 0.42,
                delay: effectTier === 1 ? p.id * 0.05 : p.delay,
                ease: "easeInOut",
              }}
              className="absolute top-0 left-0"
            >
              {activeEvent.effectId === "rose_petals" || activeEvent.effectId === "heart_pop" ? (
                <div
                  className="h-4 w-3 shadow-sm"
                  style={{
                    background: p.id % 3 === 0 ? "#FDE047" : "#FB7185",
                    borderRadius: "75% 15% 75% 15%",
                  }}
                />
              ) : (
                <Sparkles
                  className={effectTier >= 4 ? "h-5 w-5 drop-shadow-md" : "h-3.5 w-3.5 drop-shadow"}
                  style={{
                    color: p.id % 2 === 0 ? "#FDE047" : activeEvent.accentHex,
                  }}
                />
              )}
            </motion.div>
          ))}

          {/* Center-Stage Hero Motion Choreography scaled strictly by Coin Value */}
          <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
            {effectTier === 1 ? (
              <motion.div
                initial={{ scale: 0.4, y: 26, opacity: 0 }}
                animate={{ scale: [0.4, 1.15, 1], y: [26, -8, -14], opacity: [0, 1, 0] }}
                transition={{ duration: 1.9, times: [0, 0.4, 1], ease: "easeOut" }}
                className="relative flex flex-col items-center"
              >
                <GiftEmblemArtwork effectId={activeEvent.effectId} className="h-24 w-24 drop-shadow-xl" />
              </motion.div>
            ) : isVehicleHorizontal ? (
              <motion.div
                initial={{ x: "-95vw", scale: 0.72, opacity: 0 }}
                animate={{
                  x: ["-95vw", "-4vw", "4vw", "98vw"],
                  scale: [0.72, 1.48, 1.48, 0.85],
                  opacity: [0, 1, 1, 0],
                }}
                transition={{ duration: 4.5, times: [0, 0.34, 0.72, 1], ease: "easeInOut" }}
                className="relative flex flex-col items-center"
              >
                <div className="h-4 w-80 rounded-full bg-amber-400/45 blur-xl" />
                <GiftEmblemArtwork effectId={activeEvent.effectId} className="h-48 w-72 drop-shadow-2xl" />
              </motion.div>
            ) : activeEvent.effectId === "private_jet" ? (
              <motion.div
                initial={{ x: "-92vw", y: "30vh", rotate: -14, scale: 0.65, opacity: 0 }}
                animate={{
                  x: ["-92vw", "0vw", "6vw", "96vw"],
                  y: ["30vh", "-4vh", "-6vh", "-38vh"],
                  scale: [0.65, 1.55, 1.5, 0.8],
                  opacity: [0, 1, 1, 0],
                }}
                transition={{ duration: 4.9, times: [0, 0.38, 0.7, 1], ease: "easeInOut" }}
                className="relative flex flex-col items-center"
              >
                <GiftEmblemArtwork effectId="private_jet" className="h-48 w-72 drop-shadow-2xl" />
              </motion.div>
            ) : effectTier === 5 ? (
              <motion.div
                initial={{ y: "38vh", scale: 0.35, opacity: 0 }}
                animate={{
                  y: ["38vh", "-4vh", "-2vh", "-8vh"],
                  scale: [0.35, 1.65, 1.45, 1.52],
                  opacity: [0, 1, 1, 0],
                }}
                transition={{ duration: 5.8, times: [0, 0.32, 0.76, 1], ease: "easeOut" }}
                className="relative flex flex-col items-center"
              >
                <div className="absolute inset-0 rounded-full bg-amber-400/45 blur-3xl" />
                <GiftEmblemArtwork effectId={activeEvent.effectId} className="relative h-60 w-80 drop-shadow-[0_24px_55px_rgba(0,0,0,0.75)]" />
              </motion.div>
            ) : (
              <motion.div
                initial={{ scale: 0.38, y: 36, opacity: 0, rotate: effectTier >= 3 ? -10 : 0 }}
                animate={{
                  scale:
                    effectTier === 4
                      ? [0.38, 1.42, 1.24, 1.3]
                      : effectTier === 3
                        ? [0.38, 1.26, 1.12, 1.16]
                        : [0.42, 1.12, 1.0],
                  y: [36, -12, 0, -6],
                  opacity: [0, 1, 1, 0.92],
                  rotate: effectTier >= 3 ? [-10, 4, 0, 0] : [0, 0, 0, 0],
                }}
                transition={{
                  duration: Math.min(4.2, (activeEvent.durationMs || 3200) / 1000),
                  ease: "easeOut",
                }}
                className="relative flex flex-col items-center"
              >
                {effectTier >= 3 && (
                  <div
                    className="absolute inset-0 rounded-full blur-3xl"
                    style={{ backgroundColor: `${activeEvent.accentHex}60` }}
                  />
                )}
                <GiftEmblemArtwork
                  effectId={activeEvent.effectId}
                  className={
                    effectTier === 4
                      ? "relative h-48 w-52 drop-shadow-[0_20px_44px_rgba(0,0,0,0.68)] sm:h-56 sm:w-60"
                      : effectTier === 3
                        ? "relative h-40 w-44 drop-shadow-[0_16px_36px_rgba(0,0,0,0.58)] sm:h-44 sm:w-48"
                        : "relative h-32 w-32 drop-shadow-2xl"
                  }
                />
              </motion.div>
            )}

            {/* Sender → Recipient Celebration Banner (Compact on Tier 1-2, Royal Framed on Tier 4-5) */}
            <motion.div
              initial={{ y: 24, scale: 0.9, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ delay: 0.12, duration: 0.32 }}
              className={`mt-4 flex max-w-[92vw] items-center gap-2.5 rounded-3xl px-3.5 py-2 text-white shadow-2xl backdrop-blur-md ${
                effectTier === 5
                  ? "border-2 border-amber-300/80 bg-gradient-to-r from-[#28093B]/92 via-[#5E1148]/92 to-[#28093B]/92"
                  : effectTier === 4
                    ? "border border-amber-300/60 bg-stone-950/88"
                    : "border border-white/20 bg-stone-950/76"
              }`}
            >
              <PartyAvatar
                dp={activeEvent.senderDp}
                name={activeEvent.senderName}
                level={activeEvent.senderLevel}
                size={effectTier >= 4 ? "sm" : "xs"}
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold">
                  <span className="max-w-[110px] truncate text-amber-300">
                    {activeEvent.senderName}
                  </span>
                  <span className="text-white/70">sent</span>
                  <span className="text-white">{activeEvent.giftName}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-amber-300" />
                  <span className="max-w-[120px] truncate text-rose-300">
                    {activeEvent.recipientName}
                  </span>
                </div>
                <p className="font-mono-tabular mt-0.5 text-[10px] font-bold text-amber-200/90">
                  +{activeEvent.diamondsCredited.toLocaleString("en-IN")}{" "}
                  {PARTY_WALLET_CONFIG.diamondShortName}
                </p>
              </div>
              {effectTier >= 3 && (
                <PartyAvatar
                  dp={activeEvent.recipientDp}
                  name={activeEvent.recipientName}
                  size="xs"
                />
              )}
              <motion.div
                initial={{ scale: 0.5 }}
                animate={{ scale: [0.5, 1.25, 1] }}
                transition={{ duration: 0.42 }}
                className={`font-mono-tabular ml-0.5 rounded-2xl px-2.5 py-1 text-sm font-black text-white shadow-lg ${
                  effectTier === 5 ? "bg-amber-500 text-stone-950" : "bg-[#E11D48]"
                }`}
              >
                ×{activeEvent.quantity}
              </motion.div>
            </motion.div>

            {effectTier >= 4 && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`mt-2 inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-[11px] font-extrabold backdrop-blur-xs ${
                  effectTier === 5
                    ? "border border-amber-300/60 bg-amber-400/25 text-amber-100"
                    : "bg-amber-400/20 text-amber-200"
                }`}
              >
                <Crown className="h-3.5 w-3.5 text-amber-300" />
                <span>{effectTier === 5 ? "MYTHIC FULL-SCREEN PREMIERE" : "ROYAL CINEMA GIFT"}</span>
              </motion.div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
