import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, MouseEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowLeft,
  AtSign,
  Ban,
  Bell,
  BellRing,
  Briefcase,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Coins,
  Copy,
  Copyright,
  Crown,
  Dices,
  Edit3,
  ExternalLink,
  FileText,
  Flag,
  Flame,
  Gem,
  Gift,
  Globe,
  Heart,
  Home,
  LayoutGrid,
  Link2,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  MessageCircle,
  MessageSquareOff,
  Mic,
  MicOff,
  Minus,
  MoreHorizontal,
  Music2,
  Package,
  Palette,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Send,
  Settings,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smile,
  Sparkles,
  Sun,
  Swords,
  Trash2,
  Trophy,
  Unlock,
  Upload,
  User,
  UserCheck,
  UserMinus,
  UserPlus,
  UserX,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import royalCrownPartyBg from "../assets/images/royal_crown_party_bg_1796962861587.jpg";
import rubyPalaceBg from "../assets/images/party_theme_ruby_palace_1797137220013.jpg";
import sapphireDarbarBg from "../assets/images/party_theme_sapphire_darbar_1797137218222.jpg";
import emeraldMajlisBg from "../assets/images/party_theme_emerald_majlis_1797137221568.jpg";
import romanticRoseBg from "../assets/images/party_theme_romantic_rose_1797668029016.jpg";
import attitudeNeonBg from "../assets/images/party_theme_attitude_neon_1797668029551.jpg";
import {
  clearSavedMicPermission,
  usePartyVoice,
  type MicRequestReason,
} from "../hooks/usePartyVoice";
import { compressDpImageFile } from "../lib/dpImage";
import {
  FirebaseUnauthorizedDomainError,
  getSavedFirebaseIdToken,
  signInWithGooglePopup,
  signOutFirebaseGoogle,
} from "../lib/firebase";
import {
  authPartyWithGoogle,
  clearPartyDmConversation,
  clearPartyNotifications,
  closePartyRoomApi,
  createPartyRoom,
  deletePartyDmMessage,
  reactToPartyDmMessage,
  equipPartyBaggage,
  fetchPartyConnections,
  fetchPartyDmMessages,
  fetchPartyDmThreads,
  fetchPartyLudoWallet,
  fetchPartyMe,
  fetchPartyNotifications,
  fetchPartySystemMessages,
  fetchPartyUserCard,
  fetchPartyWallet,
  logoutPartySession,
  markPartyNotificationsRead,
  searchPartyUsers,
  sendPartyDmMessage,
  submitPartyReport,
  syncPartyDmsWithServer,
  syncPartyFollowsWithServer,
  togglePartyBlacklist,
  togglePartyFollow,
  updatePartyProfile,
} from "../lib/partyApi";
import {
  clearFirestoreDmConversation,
  deleteFirestoreDm,
  loadFirestoreDmsForMe,
  loadFirestoreFollowState,
  logGiftEventToFirestore,
  lookupPartyUserInFirestoreById,
  markFirestoreDmsRead,
  saveFollowEdgeToFirestore,
  syncPartyDmToFirestore,
  syncPartyUserToFirestore,
  syncPartyWalletToFirestore,
  syncRoomDocToFirestore,
} from "../lib/partyFirestore";
import {
  PARTY_CHAT_BUBBLES,
  PARTY_COUNTRIES,
  PARTY_ENTRY_BADGES,
  PARTY_PROFILE_FRAMES,
  PARTY_REACTION_CATEGORIES,
  PARTY_ROOM_MAPS,
  PARTY_ROOM_THEMES,
  PARTY_SEAT_REACTIONS,
  calculateAgeFromDob,
  calculatePartyLevel,
  formatOnlinePresenceLabel,
  formatRemainingRestriction,
  formatSmartMessageTime,
  getCountryMeta,
  getPartyChatBubble,
  getPartyEntryBadge,
  getPartyProfileFrame,
  getPartyRoomTheme,
  isOfficialPlatformId,
  isPartyRoomThemeUnlocked,
  isTimeRestrictionActive,
  normalizePartyIdInput,
  pruneWeeklyTopGifters,
} from "../lib/partyEngine";
import type {
  PartyChatMessage,
  PartyDirectMessage,
  PartyDmThreadSummary,
  PartyGender,
  PartyGiftSendEvent,
  PartyLudoGameState,
  PartyLudoInvite,
  PartyNotification,
  PartyProfileFrameId,
  PartyPublicUserCard,
  PartyReactionCategory,
  PartyRoomMap,
  PartyRoomSeatCount,
  PartyRoomSnapshot,
  PartyRoomSummary,
  PartyRoomTheme,
  PartySeatInvite,
  PartySeatState,
  PartyServiceSettings,
  PartySystemMessage,
  PartyUserProfile,
  PartyVerifiedBadgeConfig,
  PartyWalletTransaction,
  PartyWeeklyTopSupporter,
} from "../types/party";
import type { LanguageCode } from "../types/portal";
import {
  DEFAULT_PARTY_SERVICE_SETTINGS,
  PARTY_ROOM_TAG_OPTIONS,
  PARTY_WALLET_CONFIG,
} from "../lib/partyWalletCatalog";
import { playVehicleEntrySound } from "../lib/partySoundEffects";
import { LegalPolicyView, type LegalTabId } from "./LegalPolicyView";
import { PartyAgencyModal } from "./PartyAgencyModal";
import { PartyAvatar, PartyEntryVehicleArtwork, PartyLevelBadge } from "./PartyLevelBadge";
import { PartyVerifiedVBadge } from "./PartyVerifiedVBadge";
import {
  PartyGiftDrawerModal,
  PartyFullScreenGiftOverlay,
  PartyStickyGiftBanner,
} from "./PartyGiftSystem";
import { PartyLevelRulesModal } from "./PartyLevelRulesModal";
import { PartyLobbySlideBanner } from "./PartyLobbySlideBanner";
import { PartyLudoGameModal } from "./PartyLudoGameModal";
import { PartyMusicDeckModal } from "./PartyMusicDeckModal";
import { PartyPlatformAdminConsoleModal } from "./PartyPlatformAdminConsoleModal";
import { PartyPmModal } from "./PartyPmModal";
import {
  PartyReactionGraphic,
  PartyReactionMatchOverlay,
  PartyStageReactionLayer,
  type PartyReactionMatchEvent,
  type PartyStageReactionBurst,
} from "./PartyReactionStudio";
import { PartyWalletModal } from "./PartyWalletModal";
import { SlotArcadeView } from "./SlotArcadeView";
import { PlayerDpAvatar, SLOT_PRESET_AVATARS, SlotSymbolGraphic } from "./SlotArtwork";

interface LivePartyRoomViewProps {
  agencyName?: string;
  balanceRefreshVersion?: number;
  initialRoomId?: string;
  initialRefPartyId?: string;
  lang?: LanguageCode;
  onBalanceChanged?: () => void;
  onClose: () => void;
  onToast: (message: string) => void;
}

const STORAGE_PARTY_TOKEN_KEY = "UDAN_PARTY_SESSION_TOKEN";
const STORAGE_PARTY_NOTIF_GRANTED_KEY = "UDAN_PARTY_NOTIF_GRANTED";

function readSavedNotifGranted(): boolean {
  try {
    return localStorage.getItem(STORAGE_PARTY_NOTIF_GRANTED_KEY) === "1";
  } catch {
    return false;
  }
}

function writeSavedNotifGranted(granted: boolean): void {
  try {
    if (granted) {
      localStorage.setItem(STORAGE_PARTY_NOTIF_GRANTED_KEY, "1");
    } else {
      localStorage.removeItem(STORAGE_PARTY_NOTIF_GRANTED_KEY);
    }
  } catch {
    // Ignore storage restriction
  }
}

function readPartyToken(): string {
  try {
    return (localStorage.getItem(STORAGE_PARTY_TOKEN_KEY) || "").trim();
  } catch {
    return "";
  }
}

function writePartyToken(token: string): void {
  try {
    const clean = token.trim();
    if (clean) {
      localStorage.setItem(STORAGE_PARTY_TOKEN_KEY, clean);
    } else {
      localStorage.removeItem(STORAGE_PARTY_TOKEN_KEY);
    }
  } catch {
    // Ignore storage restriction
  }
}

function getWsUrl(): string {
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}/ws/party`;
}

const THEME_BG_IMAGES: Record<PartyRoomTheme, string> = {
  "vanijya-crown": royalCrownPartyBg,
  "romantic-rose": romanticRoseBg,
  "attitude-neon": attitudeNeonBg,
  "imperial-ruby": rubyPalaceBg,
  "sapphire-darbar": sapphireDarbarBg,
  "emerald-majlis": emeraldMajlisBg,
};

const THEME_OVERLAY_CLASSES: Record<PartyRoomTheme, string> = {
  "vanijya-crown":
    "from-[#1B0810]/62 via-[#290D19]/38 to-[#14060C]/78",
  "romantic-rose":
    "from-[#2A0716]/62 via-[#4A0E28]/38 to-[#17040C]/78",
  "attitude-neon":
    "from-[#120726]/64 via-[#240B42]/40 to-[#090314]/80",
  "imperial-ruby":
    "from-[#260712]/64 via-[#410C1F]/40 to-[#16050B]/78",
  "sapphire-darbar":
    "from-[#09132B]/66 via-[#0F234B]/42 to-[#060D1C]/80",
  "emerald-majlis":
    "from-[#042119]/64 via-[#083B2D]/40 to-[#03140F]/78",
};

function RoomHostDpCover({ dp, name }: { dp: string; name: string }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [dp]);

  const isUrlOrData =
    !imgError && Boolean(dp) && (dp.startsWith("https://") || dp.startsWith("data:image/"));

  if (isUrlOrData) {
    return (
      <img
        src={dp}
        alt={`${name} profile`}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
      />
    );
  }

  if (dp && dp.startsWith("avatar:")) {
    const preset =
      SLOT_PRESET_AVATARS.find((item) => item.id === dp) || SLOT_PRESET_AVATARS[0];
    return (
      <div
        className="flex h-full w-full items-center justify-center transition-transform duration-300 group-hover:scale-105"
        style={{
          background: `radial-gradient(circle at 30% 25%, ${preset.bgFrom}, ${preset.bgTo})`,
        }}
      >
        <PlayerDpAvatar dp={dp} name={name} size="lg" />
      </div>
    );
  }

  const initials = (name || "U")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  return (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#3D1226] via-[#681837] to-[#230A14] font-display text-3xl font-extrabold text-[#FDE68A]">
      {initials || "U"}
    </div>
  );
}

function formatPmInboxTime(iso: string): string {
  return formatSmartMessageTime(iso);
}

interface ProfileCardPalette {
  tierName: string;
  bannerGradient: string;
  cardBorder: string;
  avatarRing: string;
  accentText: string;
  xpBarGradient: string;
  glowShadow: string;
}

function getProfileCardPalette(level: number): ProfileCardPalette {
  if (level >= 50) {
    return {
      tierName: "Sovereign Crown",
      bannerGradient: "from-[#2B1705] via-[#7C4A0A] to-[#D4A024]",
      cardBorder: "border-[#FDE047]/65",
      avatarRing: "border-[#FEF08A] ring-4 ring-[#F59E0B]/35",
      accentText: "text-[#FEF08A]",
      xpBarGradient: "from-[#D97706] via-[#FACC15] to-[#FEF08A]",
      glowShadow: "shadow-[0_18px_50px_rgba(245,158,11,0.28)]",
    };
  }
  if (level >= 25) {
    return {
      tierName: "Imperial Ruby",
      bannerGradient: "from-[#4C0519] via-[#9F1239] to-[#BE123C]",
      cardBorder: "border-[#FB7185]/55",
      avatarRing: "border-[#FDE047] ring-4 ring-[#F43F5E]/35",
      accentText: "text-[#FDA4AF]",
      xpBarGradient: "from-[#E11D48] via-[#F43F5E] to-[#FDE047]",
      glowShadow: "shadow-[0_18px_50px_rgba(225,29,72,0.26)]",
    };
  }
  if (level >= 10) {
    return {
      tierName: "Royal Sapphire",
      bannerGradient: "from-[#0C1D4A] via-[#1E3A8A] to-[#0E7490]",
      cardBorder: "border-[#38BDF8]/55",
      avatarRing: "border-[#7DD3FC] ring-4 ring-[#0284C7]/35",
      accentText: "text-[#BAE6FD]",
      xpBarGradient: "from-[#0284C7] via-[#38BDF8] to-[#FDE047]",
      glowShadow: "shadow-[0_18px_50px_rgba(14,165,233,0.24)]",
    };
  }
  return {
    tierName: "Velvet Gold",
    bannerGradient: "from-[#3D0B1D] via-[#7A1838] to-[#92400E]",
    cardBorder: "border-[#E2B257]/55",
    avatarRing: "border-[#FDE047] ring-4 ring-[#C8923E]/30",
    accentText: "text-[#FDE68A]",
    xpBarGradient: "from-[#B45309] via-[#D97706] to-[#FDE047]",
    glowShadow: "shadow-[0_18px_50px_rgba(200,146,62,0.22)]",
  };
}

function formatElapsedClock(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds || 0));
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;
  const mm = String(mins).padStart(2, "0");
  const ss = String(remSec).padStart(2, "0");
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

interface SeatReactionBurst {
  id: string;
  reactionId: string;
  label: string;
  shortTag: string;
  accentHex: string;
  secondaryHex: string;
}

interface PermissionPromptState {
  kind: "mic" | "notifications";
  blocked: boolean;
  micReason?: MicRequestReason;
  reason?: string;
  pendingAction?: "unmute" | "take_seat" | "accept_invite" | "create_room";
  seatIndex?: number;
}

export function LivePartyRoomView({
  agencyName = "TEAM UDAN",
  balanceRefreshVersion = 0,
  initialRoomId = "",
  initialRefPartyId = "",
  lang = "en",
  onBalanceChanged,
  onClose,
  onToast,
}: LivePartyRoomViewProps) {
  const tokenRef = useRef<string>(readPartyToken());
  const onBalanceChangedRef = useRef(onBalanceChanged);
  onBalanceChangedRef.current = onBalanceChanged;
  const wsRef = useRef<WebSocket | null>(null);
  const wsAuthedRef = useRef<boolean>(false);
  const pendingWsQueueRef = useRef<Record<string, unknown>[]>([]);
  const activeRoomIdRef = useRef<string | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);
  const autoJoinedInitialRef = useRef(false);
  const manualLogoutRef = useRef(false);
  const signingInRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [authDomainError, setAuthDomainError] = useState<{
    hostname: string;
    projectId: string;
  } | null>(null);
  const [profile, setProfile] = useState<PartyUserProfile | null>(null);
  const [rooms, setRooms] = useState<PartyRoomSummary[]>([]);
  const [blacklistedUsers, setBlacklistedUsers] = useState<PartyPublicUserCard[]>([]);

  // Notifications, System Messages & Seat Invites
  const [notifications, setNotifications] = useState<PartyNotification[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [systemMessages, setSystemMessages] = useState<PartySystemMessage[]>([]);
  const [readSystemMsgIds, setReadSystemMsgIds] = useState<string[]>([]);
  const [notifDrawerTab, setNotifDrawerTab] = useState<"system" | "activity">("system");
  const [showNotifModal, setShowNotifModal] = useState(false);

  // User & Comment Reporting with Evidence
  const [selectedCommentTarget, setSelectedCommentTarget] = useState<PartyChatMessage | null>(null);
  const [reportModalTarget, setReportModalTarget] = useState<{
    reportType: "account" | "comment";
    targetPartyId: string;
    targetName: string;
    targetDp: string;
    evidenceMessageId?: string;
    evidenceCommentText?: string;
    evidenceCommentAtIso?: string;
    evidenceRoomId?: string;
    evidenceRoomTitle?: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState("Abusing / Bad Language");
  const [reportCustomReason, setReportCustomReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);
  const [browserNotifPerm, setBrowserNotifPerm] = useState<
    "default" | "granted" | "denied" | "unsupported"
  >(() => {
    if (typeof window === "undefined" || typeof Notification === "undefined") {
      return "unsupported";
    }
    if (Notification.permission === "granted") {
      writeSavedNotifGranted(true);
      return "granted";
    }
    if (Notification.permission === "denied") {
      writeSavedNotifGranted(false);
      return "denied";
    }
    return readSavedNotifGranted() ? "granted" : "default";
  });
  const [pendingSeatInvite, setPendingSeatInvite] = useState<PartySeatInvite | null>(null);
  const [inviteCountdownSec, setInviteCountdownSec] = useState(45);
  const [followBusyId, setFollowBusyId] = useState<string | null>(null);

  // Search & Lobby Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<PartyPublicUserCard[]>([]);
  const [userFilterType, setUserFilterType] = useState<"all" | "live" | "male" | "female">("all");
  const [userCountryFilter, setUserCountryFilter] = useState<string>("ALL");

  const [lobbyTab, setLobbyTab] = useState<
    "rooms" | "following" | "messages" | "profile" | "settings"
  >("rooms");
  const [homeFeedMode, setHomeFeedMode] = useState<"explore" | "party">("explore");
  const [showHomeSearch, setShowHomeSearch] = useState(false);
  const [showPmSearch, setShowPmSearch] = useState(false);
  const [pmSearchQuery, setPmSearchQuery] = useState("");
  const [pmSearching, setPmSearching] = useState(false);
  const [pmSearchResults, setPmSearchResults] = useState<PartyPublicUserCard[]>([]);
  const [roomVisibilityFilter, setRoomVisibilityFilter] = useState<"all" | "public" | "private">("all");
  const [roomSearchQuery, setRoomSearchQuery] = useState("");
  const [homeUserSearching, setHomeUserSearching] = useState(false);
  const [homeUserSearchResults, setHomeUserSearchResults] = useState<PartyPublicUserCard[]>([]);
  const [roomFilterType, setRoomFilterType] = useState<"all" | "open_seats">("all");
  const [roomCountryFilter, setRoomCountryFilter] = useState<string>("ALL");
  const [roomSortMode, setRoomSortMode] = useState<"trending" | "gifts" | "new">("trending");
  const [roomTagFilter, setRoomTagFilter] = useState<string>("ALL");
  const [agreedToPrivacy, setAgreedToPrivacy] = useState(false);
  const firestoreSyncedPartyIdRef = useRef<string>("");
  const lastRoomFirestoreSyncAtRef = useRef<number>(0);

  // Instant On-the-Spot Permission Access Prompt Modal
  const [permissionPromptModal, setPermissionPromptModal] =
    useState<PermissionPromptState | null>(null);
  const [retryingPermission, setRetryingPermission] = useState(false);

  // Active Live Room state
  const [activeRoom, setActiveRoom] = useState<PartyRoomSnapshot | null>(null);
  activeRoomIdRef.current = activeRoom?.roomId || null;
  const [inRoomSlotMode, setInRoomSlotMode] = useState<"closed" | "split" | "minimized">("closed");
  const [inRoomLudoMode, setInRoomLudoMode] = useState<"closed" | "split">("closed");
  const [walletCredits, setWalletCredits] = useState<number>(0);
  const walletCreditsRef = useRef<number>(0);
  walletCreditsRef.current = walletCredits;
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [walletInitialTab, setWalletInitialTab] = useState<"coins" | "withdraw" | "history">("coins");
  const [showAgencyModal, setShowAgencyModal] = useState(false);
  const [showContributorsModal, setShowContributorsModal] = useState(false);
  const [showPkSetupModal, setShowPkSetupModal] = useState(false);
  const [pkTitleDraft, setPkTitleDraft] = useState("Crown Team PK");
  const [pkLeftTeamDraft, setPkLeftTeamDraft] = useState("Team Ruby");
  const [pkRightTeamDraft, setPkRightTeamDraft] = useState("Team Sapphire");
  const [pkDurationDraft, setPkDurationDraft] = useState<180 | 300 | 600>(180);
  const [announcementDraft, setAnnouncementDraft] = useState("");
  const [showGiftDrawer, setShowGiftDrawer] = useState(false);
  const [giftTargetPartyId, setGiftTargetPartyId] = useState<string | undefined>(undefined);
  const [serviceSettings, setServiceSettings] = useState<PartyServiceSettings>(
    DEFAULT_PARTY_SERVICE_SETTINGS
  );
  const [giftQueue, setGiftQueue] = useState<PartyGiftSendEvent[]>([]);
  const [stickyGiftEvents, setStickyGiftEvents] = useState<PartyGiftSendEvent[]>([]);
  const [pendingLudoInvite, setPendingLudoInvite] = useState<PartyLudoInvite | null>(null);
  const [privateLudoGame, setPrivateLudoGame] = useState<PartyLudoGameState | null>(null);
  const [ludoCodeError, setLudoCodeError] = useState<string>("");
  const [reactionCategoryFilter, setReactionCategoryFilter] = useState<"all" | PartyReactionCategory>("all");
  const [reactionMatchEvent, setReactionMatchEvent] = useState<PartyReactionMatchEvent | null>(null);
  const reactionMatchTimerRef = useRef<number | null>(null);
  const recentSeatReactionsRef = useRef<
    Array<{
      seatIndex: number;
      partyId: string;
      name: string;
      dp: string;
      level: number;
      reactionId: string;
      category: PartyReactionCategory;
      matchBanner: string;
      accentHex: string;
      secondaryHex: string;
      atMs: number;
    }>
  >([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const keyboardChatInputRef = useRef<HTMLInputElement | null>(null);
  const [isRoomChatFocused, setIsRoomChatFocused] = useState(false);
  const [lockedRoomHeightPx, setLockedRoomHeightPx] = useState<number | null>(null);
  const [keyboardInsetPx, setKeyboardInsetPx] = useState(0);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const [stageReactionBursts, setStageReactionBursts] = useState<PartyStageReactionBurst[]>([]);
  const [seatReactions, setSeatReactions] = useState<Record<number, SeatReactionBurst>>({});
  const seatReactionTimersRef = useRef<Record<number, number>>({});
  const [reactionTargetSeatIdx, setReactionTargetSeatIdx] = useState<number | null>(null);
  const [equippingBaggage, setEquippingBaggage] = useState(false);
  const [entryBanner, setEntryBanner] = useState<PartyChatMessage | null>(null);
  const entryBannerTimerRef = useRef<number | null>(null);
  const lastPlayedEntryIdRef = useRef<string | null>(null);
  const speakerMutedAllRef = useRef(false);
  const [showCloseRoomConfirm, setShowCloseRoomConfirm] = useState(false);
  const [showRoomHubSheet, setShowRoomHubSheet] = useState(false);
  const [showReactionsPopover, setShowReactionsPopover] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showChairSettings, setShowChairSettings] = useState(false);
  const [inviteSeatTarget, setInviteSeatTarget] = useState<number | undefined>(undefined);
  const [inviteSearchQuery, setInviteSearchQuery] = useState("");
  const [recentInvitedMap, setRecentInvitedMap] = useState<Record<string, number>>({});
  const [hostSeatMenuTarget, setHostSeatMenuTarget] = useState<PartySeatState | null>(null);
  const [liveClockNowMs, setLiveClockNowMs] = useState(() => Date.now());
  const [showRoomStyleModal, setShowRoomStyleModal] = useState(false);
  const [closingRoom, setClosingRoom] = useState(false);
  const [keepScreenAwake, setKeepScreenAwake] = useState(false);
  const keepScreenAwakeRef = useRef(false);
  keepScreenAwakeRef.current = keepScreenAwake;
  const wakeLockSentinelRef = useRef<WakeLockSentinel | null>(null);

  // Modals / Sheets
  const [showProfileModal, setShowProfileModal] = useState(false);
  const showProfileModalRef = useRef(false);
  showProfileModalRef.current = showProfileModal;
  const wasProfileModalOpenRef = useRef(false);
  const profileMutationSeqRef = useRef(0);
  const latestSavedProfileUpdatedAtRef = useRef("");
  const profileRef = useRef<PartyUserProfile | null>(null);
  profileRef.current = profile;
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showBlacklistModal, setShowBlacklistModal] = useState(false);
  const [showViewersModal, setShowViewersModal] = useState(false);
  const [showLevelRulesModal, setShowLevelRulesModal] = useState(false);
  const [showMusicDeckModal, setShowMusicDeckModal] = useState(false);
  const [showStageMicsModal, setShowStageMicsModal] = useState(false);
  const [showSeatLocksModal, setShowSeatLocksModal] = useState(false);
  const [showRoomAdminsModal, setShowRoomAdminsModal] = useState(false);
  const [newRoomAdminIdInput, setNewRoomAdminIdInput] = useState("");
  const [roomAdminProfileCache, setRoomAdminProfileCache] = useState<
    Record<string, PartyPublicUserCard>
  >({});
  const [showLudoModal, setShowLudoModal] = useState(false);
  const [ludoDefaultMode, setLudoDefaultMode] = useState<"solo" | "room">("solo");
  const [showPlatformAdminModal, setShowPlatformAdminModal] = useState(false);
  const [baggageOpen, setBaggageOpen] = useState(false);
  const [baggageCategory, setBaggageCategory] = useState<
    "frames" | "badges" | "bubbles" | "backgrounds"
  >("frames");
  const [legalModalTab, setLegalModalTab] = useState<LegalTabId | null>(null);
  const [dismissedWelcomeId, setDismissedWelcomeId] = useState("");

  // Private Messaging (PM / Direct 1-on-1 Chat) state
  const [showPmModal, setShowPmModal] = useState(false);
  const [dmThreads, setDmThreads] = useState<PartyDmThreadSummary[]>([]);
  const [dmTotalUnread, setDmTotalUnread] = useState(0);
  const [dmLoadingThreads, setDmLoadingThreads] = useState(false);
  const [dmActivePartner, setDmActivePartner] = useState<PartyPublicUserCard | null>(null);
  const dmActivePartnerRef = useRef<PartyPublicUserCard | null>(null);
  dmActivePartnerRef.current = dmActivePartner;
  const showPmModalRef = useRef(false);
  showPmModalRef.current = showPmModal;
  const [dmMessages, setDmMessages] = useState<PartyDirectMessage[]>([]);
  const [dmLoadingMessages, setDmLoadingMessages] = useState(false);
  const [dmSending, setDmSending] = useState(false);
  const [deletingDmId, setDeletingDmId] = useState<string | null>(null);

  const [pinPromptRoom, setPinPromptRoom] = useState<{ roomId: string; title: string } | null>(null);
  const [pinInput, setPinInput] = useState("");
  const activeRoomPinRef = useRef<{ roomId: string; pin: string } | null>(null);
  const [inspectedUser, setInspectedUser] = useState<PartyPublicUserCard | null>(null);
  const [inspectedSeat, setInspectedSeat] = useState<PartySeatState | null>(null);
  const [fullProfileUser, setFullProfileUser] = useState<PartyPublicUserCard | null>(null);
  const [fullProfileImgError, setFullProfileImgError] = useState(false);
  const [profileContributorsModal, setProfileContributorsModal] = useState<{
    partyId: string;
    name: string;
    supporters: PartyWeeklyTopSupporter[];
  } | null>(null);
  const [showProfileMoreMenu, setShowProfileMoreMenu] = useState(false);
  const dismissedNotifIdsRef = useRef<Set<string>>(new Set());
  const clearedNotifsBeforeMsRef = useRef<number>(0);
  const persistNotifClearState = useCallback((partyId?: string) => {
    if (!partyId) return;
    try {
      localStorage.setItem(
        `UDAN_NOTIF_CLEAR_MS_${partyId}`,
        String(clearedNotifsBeforeMsRef.current || 0)
      );
      localStorage.setItem(
        `UDAN_NOTIF_DISMISSED_${partyId}`,
        JSON.stringify(Array.from(dismissedNotifIdsRef.current).slice(0, 80))
      );
    } catch {
      // Ignore storage restrictions
    }
  }, []);
  const hydrateNotifClearState = useCallback((prof?: PartyUserProfile | null) => {
    if (!prof?.partyId) return;
    let nextClearMs = clearedNotifsBeforeMsRef.current || 0;
    const serverClearedTs = Date.parse(String(prof.notificationsClearedAtIso || "").trim());
    if (!Number.isNaN(serverClearedTs) && serverClearedTs > nextClearMs) {
      nextClearMs = serverClearedTs;
    }
    const mergedDismissed = new Set<string>(dismissedNotifIdsRef.current);
    if (Array.isArray(prof.dismissedNotificationIds)) {
      for (const id of prof.dismissedNotificationIds) {
        if (id) mergedDismissed.add(String(id));
      }
    }
    try {
      const savedMs = Number(localStorage.getItem(`UDAN_NOTIF_CLEAR_MS_${prof.partyId}`) || "0");
      if (Number.isFinite(savedMs) && savedMs > nextClearMs) {
        nextClearMs = savedMs;
      }
      const savedIdsRaw = localStorage.getItem(`UDAN_NOTIF_DISMISSED_${prof.partyId}`);
      if (savedIdsRaw) {
        const parsed = JSON.parse(savedIdsRaw);
        if (Array.isArray(parsed)) {
          for (const id of parsed) {
            if (id) mergedDismissed.add(String(id));
          }
        }
      }
    } catch {
      // Ignore storage restrictions
    }
    clearedNotifsBeforeMsRef.current = nextClearMs;
    dismissedNotifIdsRef.current = mergedDismissed;
  }, []);
  const filterClientNotifications = useCallback((list: PartyNotification[]) => {
    return (Array.isArray(list) ? list : []).filter((n) => {
      if (!n?.id || dismissedNotifIdsRef.current.has(n.id)) return false;
      if (clearedNotifsBeforeMsRef.current > 0) {
        const t = Date.parse(n.createdAtIso || "");
        if (!Number.isNaN(t) && t <= clearedNotifsBeforeMsRef.current) return false;
      }
      return true;
    });
  }, []);
  useEffect(() => {
    setShowProfileMoreMenu(false);
  }, [inspectedUser?.partyId]);
  useEffect(() => {
    setFullProfileImgError(false);
  }, [fullProfileUser?.dp]);
  const [connectionsModal, setConnectionsModal] = useState<{
    targetPartyId: string;
    targetName: string;
    tab: "friends" | "followers" | "following";
    loading: boolean;
    friends: PartyPublicUserCard[];
    followers: PartyPublicUserCard[];
    following: PartyPublicUserCard[];
    search: string;
  } | null>(null);

  // Profile Edit Form State
  const [editName, setEditName] = useState("");
  const [editGender, setEditGender] = useState<PartyGender>("male");
  const [editDob, setEditDob] = useState("");
  const [editCountry, setEditCountry] = useState("India");
  const [editDp, setEditDp] = useState<string>(SLOT_PRESET_AVATARS[0].id);
  const [editBio, setEditBio] = useState("");
  const [profileSaveError, setProfileSaveError] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingDp, setUploadingDp] = useState(false);
  const [dpUploadError, setDpUploadError] = useState("");
  const dpFileInputRef = useRef<HTMLInputElement | null>(null);

  // Create Room Form State
  const [roomVisibility, setRoomVisibility] = useState<"public" | "private">("public");
  const [roomTitle, setRoomTitle] = useState("");
  const [roomNotice, setRoomNotice] = useState(
    "Welcome to our Royal Vanijya Crown Party Room! Take a Crown Seat & talk live."
  );
  const [roomPin, setRoomPin] = useState("");
  const [roomTheme, setRoomTheme] = useState<PartyRoomTheme>("vanijya-crown");
  const [roomMap, setRoomMap] = useState<PartyRoomMap>("square-grid");
  const [roomSeatCount, setRoomSeatCount] = useState<PartyRoomSeatCount>(16);
  const [roomTags, setRoomTags] = useState<string[]>(["Chill"]);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const updateToken = useCallback((next: string) => {
    const clean = next.trim();
    tokenRef.current = clean;
    writePartyToken(clean);
  }, []);

  const applyWalletState = useCallback(
    (
      next: {
        walletCoins?: number;
        withdrawalDiamonds?: number;
        walletTransactions?: PartyWalletTransaction[];
      },
      notifyParent = true
    ) => {
      if (typeof next.walletCoins === "number" && Number.isFinite(next.walletCoins)) {
        const cleanCoins = Math.max(0, Math.round(next.walletCoins));
        const prevCoins = walletCreditsRef.current;
        walletCreditsRef.current = cleanCoins;
        setWalletCredits(cleanCoins);
        if (notifyParent && prevCoins !== cleanCoins) {
          window.setTimeout(() => {
            onBalanceChangedRef.current?.();
          }, 0);
        }
      }
      const currentProfile = profileRef.current;
      const mergedProfile: PartyUserProfile | null = currentProfile
        ? {
            ...currentProfile,
            walletCoins:
              typeof next.walletCoins === "number" && Number.isFinite(next.walletCoins)
                ? Math.max(0, Math.round(next.walletCoins))
                : currentProfile.walletCoins,
            withdrawalDiamonds:
              typeof next.withdrawalDiamonds === "number" && Number.isFinite(next.withdrawalDiamonds)
                ? Math.max(0, Math.round(next.withdrawalDiamonds))
                : currentProfile.withdrawalDiamonds,
            walletTransactions: Array.isArray(next.walletTransactions)
              ? next.walletTransactions
              : currentProfile.walletTransactions,
          }
        : null;
      setProfile((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          walletCoins:
            typeof next.walletCoins === "number" && Number.isFinite(next.walletCoins)
              ? Math.max(0, Math.round(next.walletCoins))
              : prev.walletCoins,
          withdrawalDiamonds:
            typeof next.withdrawalDiamonds === "number" && Number.isFinite(next.withdrawalDiamonds)
              ? Math.max(0, Math.round(next.withdrawalDiamonds))
              : prev.withdrawalDiamonds,
          walletTransactions: Array.isArray(next.walletTransactions)
            ? next.walletTransactions
            : prev.walletTransactions,
        };
      });
      if (mergedProfile) {
        void syncPartyWalletToFirestore(mergedProfile).catch(() => {});
      }
    },
    []
  );

  const handleOpenWalletCoins = useCallback(() => {
    setWalletInitialTab("coins");
    setShowWalletModal(true);
  }, []);

  const handleSlotWalletCoinsChange = useCallback(
    (coins: number) => {
      applyWalletState({ walletCoins: coins }, false);
    },
    [applyWalletState]
  );

  const handleLudoWalletCreditsChange = useCallback(
    (next: number) => {
      applyWalletState({ walletCoins: next }, true);
    },
    [applyWalletState]
  );

  const handleWalletUpdated = useCallback(
    (next: {
      walletCoins: number;
      withdrawalDiamonds: number;
      walletTransactions: PartyWalletTransaction[];
    }) => {
      applyWalletState(next, true);
    },
    [applyWalletState]
  );

  const handleConsumeGiftHead = useCallback((eventId: string) => {
    setGiftQueue((prev) => prev.filter((g) => g.eventId !== eventId));
  }, []);

  const handleClearStickyGift = useCallback((eventId: string) => {
    setStickyGiftEvents((prev) => prev.filter((g) => g.eventId !== eventId));
  }, []);

  // Combo dedup: sending the same gift to the same recipient rapidly plays the animation ONCE with updated ×N badge
  const mergeGiftIntoQueue = useCallback(
    (prev: PartyGiftSendEvent[], incoming: PartyGiftSendEvent): PartyGiftSendEvent[] => {
      if (prev.some((g) => g.eventId === incoming.eventId)) return prev;
      const matchIdx = prev.findIndex(
        (g) =>
          g.giftId === incoming.giftId &&
          g.senderPartyId.toLowerCase() === incoming.senderPartyId.toLowerCase() &&
          g.recipientPartyId.toLowerCase() === incoming.recipientPartyId.toLowerCase() &&
          g.targetMode === incoming.targetMode
      );
      if (matchIdx >= 0) {
        const existing = prev[matchIdx];
        const updated: PartyGiftSendEvent = {
          ...existing,
          quantity: existing.quantity + incoming.quantity,
          totalCoins: existing.totalCoins + incoming.totalCoins,
          diamondsCredited: existing.diamondsCredited + incoming.diamondsCredited,
        };
        const next = [...prev];
        next[matchIdx] = updated;
        return next;
      }
      return [...prev.slice(-14), incoming];
    },
    []
  );

  const syncProfileForm = useCallback((p: PartyUserProfile) => {
    setEditName(p.name || "");
    setEditGender(p.gender || "male");
    setEditDob(p.dob || "");
    setEditCountry(p.country || "India");
    setEditDp(p.dp || SLOT_PRESET_AVATARS[0].id);
    setEditBio(p.bio || "");
    setRoomTitle((prev) => prev || `${p.name}'s Royal Lounge`);
  }, []);

  const applyUserProfileSync = useCallback(
    (synced: {
      partyId: string;
      name: string;
      dp: string;
      bio?: string;
      gender?: PartyGender;
      dob?: string;
      xp?: number;
      level?: number;
      equippedFrameId?: PartyProfileFrameId;
      equippedEntryBadgeId?: string;
      equippedChatBubbleId?: string;
      equippedBgId?: PartyRoomTheme;
      verifiedBadge?: PartyVerifiedBadgeConfig | null;
    }) => {
      if (!synced?.partyId) return;
      const targetIdLower = synced.partyId.toLowerCase();
      const syncedAge = synced.dob ? calculateAgeFromDob(synced.dob) : null;
      const syncedLevel =
        typeof synced.level === "number"
          ? synced.level
          : typeof synced.xp === "number"
            ? calculatePartyLevel(synced.xp).level
            : undefined;

      const patchPublicCard = (card: PartyPublicUserCard): PartyPublicUserCard => ({
        ...card,
        name: synced.name,
        dp: synced.dp,
        bio: synced.bio ?? card.bio,
        gender: synced.gender ?? card.gender,
        dob: synced.dob ?? card.dob,
        age: syncedAge ?? card.age,
        xp: typeof synced.xp === "number" ? synced.xp : card.xp,
        level: syncedLevel ?? card.level,
        equippedFrameId: synced.equippedFrameId,
        equippedEntryBadgeId: synced.equippedEntryBadgeId,
        equippedChatBubbleId: synced.equippedChatBubbleId,
        equippedBgId: synced.equippedBgId,
        verifiedBadge:
          synced.verifiedBadge !== undefined ? synced.verifiedBadge : card.verifiedBadge,
      });

      setInspectedUser((prev) =>
        prev && prev.partyId.toLowerCase() === targetIdLower ? patchPublicCard(prev) : prev
      );
      setFullProfileUser((prev) =>
        prev && prev.partyId.toLowerCase() === targetIdLower ? patchPublicCard(prev) : prev
      );
      setActiveRoom((prev) => {
        if (!prev) return prev;
        const isHost = prev.hostPartyId.toLowerCase() === targetIdLower;
        const hasSeat = prev.seats.some(
          (s) => s.occupant && s.occupant.partyId.toLowerCase() === targetIdLower
        );
        const hasViewer = prev.viewers.some(
          (v) => v.partyId.toLowerCase() === targetIdLower
        );
        const hasRequest = (prev.seatRequests || []).some(
          (r) => r.partyId.toLowerCase() === targetIdLower
        );
        const hasMsg = prev.messages.some(
          (m) => m.senderPartyId.toLowerCase() === targetIdLower
        );
        if (!isHost && !hasSeat && !hasViewer && !hasRequest && !hasMsg) {
          return prev;
        }
        return {
          ...prev,
          hostName: isHost ? synced.name : prev.hostName,
          hostDp: isHost ? synced.dp : prev.hostDp,
          hostLevel: isHost && syncedLevel !== undefined ? syncedLevel : prev.hostLevel,
          seats: prev.seats.map((s) =>
            s.occupant && s.occupant.partyId.toLowerCase() === targetIdLower
              ? { ...s, occupant: patchPublicCard(s.occupant) }
              : s
          ),
          viewers: prev.viewers.map((v) =>
            v.partyId.toLowerCase() === targetIdLower ? patchPublicCard(v) : v
          ),
          seatRequests: (prev.seatRequests || []).map((r) =>
            r.partyId.toLowerCase() === targetIdLower
              ? {
                  ...r,
                  name: synced.name,
                  dp: synced.dp,
                  level: syncedLevel ?? r.level,
                  equippedFrameId: synced.equippedFrameId,
                }
              : r
          ),
          messages: prev.messages.map((m) =>
            m.senderPartyId.toLowerCase() === targetIdLower
              ? {
                  ...m,
                  senderName: synced.name,
                  senderDp: synced.dp,
                  senderLevel: syncedLevel ?? m.senderLevel,
                  senderChatBubbleId: synced.equippedChatBubbleId ?? m.senderChatBubbleId,
                }
              : m
          ),
        };
      });
      setRooms((prev) =>
        prev.map((r) => {
          const isHost = r.hostPartyId.toLowerCase() === targetIdLower;
          const hasSeated = (r.seatedUsers || []).some(
            (u) => u.partyId.toLowerCase() === targetIdLower
          );
          if (!isHost && !hasSeated) return r;
          return {
            ...r,
            hostName: isHost ? synced.name : r.hostName,
            hostDp: isHost ? synced.dp : r.hostDp,
            hostLevel: isHost && syncedLevel !== undefined ? syncedLevel : r.hostLevel,
            seatedUsers: (r.seatedUsers || []).map((u) =>
              u.partyId.toLowerCase() === targetIdLower
                ? {
                    ...u,
                    name: synced.name,
                    dp: synced.dp,
                    level: syncedLevel ?? u.level,
                  }
                : u
            ),
          };
        })
      );
    },
    []
  );

  const sendWsMessage = useCallback((payload: Record<string, unknown>) => {
    const enriched: Record<string, unknown> =
      activeRoomIdRef.current && payload.roomId === undefined
        ? { ...payload, roomId: activeRoomIdRef.current }
        : payload;
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN && wsAuthedRef.current) {
      ws.send(JSON.stringify(enriched));
    } else if (enriched.type !== "ping" && enriched.type !== "seat_speaking") {
      pendingWsQueueRef.current = [...pendingWsQueueRef.current.slice(-14), enriched];
    }
  }, []);

  const {
    micActive,
    isMicSpeakingLocal,
    localMicGain,
    localVoiceBands,
    micError,
    micPermission,
    speakerMutedAll,
    setSpeakerMutedAll,
    locallyMutedPartyIds,
    toggleLocalSpeakerMute,
    requestMicPermission,
    unlockRoomAudio,
    recoverAudioAndPeers,
    handleIncomingSignal,
    stopVoice,
    musicPlaylist,
    currentTrack,
    musicPlaying,
    musicCurrentTime,
    musicDuration,
    musicVolume,
    setMusicVolume,
    musicLoop,
    setMusicLoop,
    broadcastMusicToRoom,
    setBroadcastMusicToRoom,
    addLocalAudioFiles,
    removeLocalAudioTrack,
    playLocalTrack,
    toggleMusicPlay,
    nextLocalTrack,
    prevLocalTrack,
    seekLocalMusic,
  } = usePartyVoice({
    myPartyId: profile?.partyId || null,
    activeRoom,
    sendSignal: sendWsMessage,
    onVoiceError: onToast,
  });

  const handleIncomingSignalRef = useRef(handleIncomingSignal);
  const stopVoiceRef = useRef(stopVoice);
  const recoverAudioAndPeersRef = useRef(recoverAudioAndPeers);
  const micActiveRef = useRef(micActive);
  micActiveRef.current = micActive;
  speakerMutedAllRef.current = speakerMutedAll;
  const onToastRef = useRef(onToast);
  useEffect(() => {
    handleIncomingSignalRef.current = handleIncomingSignal;
  }, [handleIncomingSignal]);
  useEffect(() => {
    stopVoiceRef.current = stopVoice;
  }, [stopVoice]);
  useEffect(() => {
    recoverAudioAndPeersRef.current = recoverAudioAndPeers;
  }, [recoverAudioAndPeers]);
  useEffect(() => {
    onToastRef.current = onToast;
  }, [onToast]);

  const releaseScreenWakeLock = useCallback(() => {
    const sentinel = wakeLockSentinelRef.current;
    wakeLockSentinelRef.current = null;
    if (sentinel) {
      void sentinel.release().catch(() => {});
    }
  }, []);

  const requestScreenWakeLock = useCallback(async (silent = false): Promise<boolean> => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) {
      if (!silent) {
        onToastRef.current(
          "Keep Screen On is not supported on this browser — lock-screen audio & mic still stay active."
        );
      }
      return false;
    }
    try {
      if (wakeLockSentinelRef.current && !wakeLockSentinelRef.current.released) {
        return true;
      }
      const sentinel = await navigator.wakeLock.request("screen");
      wakeLockSentinelRef.current = sentinel;
      sentinel.addEventListener("release", () => {
        if (wakeLockSentinelRef.current === sentinel) {
          wakeLockSentinelRef.current = null;
        }
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  const handleToggleKeepScreenAwake = useCallback(async () => {
    if (keepScreenAwakeRef.current) {
      setKeepScreenAwake(false);
      releaseScreenWakeLock();
      onToastRef.current("Auto screen sleep restored. Lock-screen audio continues working.");
      return;
    }
    const acquired = await requestScreenWakeLock(false);
    if (acquired) {
      setKeepScreenAwake(true);
      onToastRef.current("Keep Screen On enabled for this Party session.");
    } else {
      setKeepScreenAwake(false);
    }
  }, [releaseScreenWakeLock, requestScreenWakeLock]);

  // Re-acquire Screen Wake Lock on returning to foreground when enabled, and release on room exit
  useEffect(() => {
    if (!activeRoom?.roomId || !keepScreenAwake) {
      releaseScreenWakeLock();
      if (!activeRoom?.roomId && keepScreenAwake) {
        setKeepScreenAwake(false);
      }
      return;
    }
    const reacquire = () => {
      if (document.visibilityState === "visible" && keepScreenAwakeRef.current && activeRoomIdRef.current) {
        void requestScreenWakeLock(true);
      }
    };
    document.addEventListener("visibilitychange", reacquire);
    return () => {
      document.removeEventListener("visibilitychange", reacquire);
    };
  }, [activeRoom?.roomId, keepScreenAwake, releaseScreenWakeLock, requestScreenWakeLock]);

  const fireBrowserNotification = useCallback((title: string, body: string) => {
    try {
      if (typeof window === "undefined" || typeof Notification === "undefined") return;
      if (Notification.permission === "granted") {
        new Notification(title, { body });
      }
    } catch {
      // Ignore browser notification restrictions inside iframe
    }
  }, []);

  const handleRequestBrowserNotifications = useCallback(
    async (options?: { silentIfAlreadyGranted?: boolean; openModalIfBlocked?: boolean }) => {
      if (typeof window === "undefined" || typeof Notification === "undefined") {
        setBrowserNotifPerm("unsupported");
        if (!options?.silentIfAlreadyGranted) {
          onToastRef.current("Browser notifications are not supported on this device.");
        }
        return false;
      }
      if (Notification.permission === "granted") {
        writeSavedNotifGranted(true);
        setBrowserNotifPerm("granted");
        if (!options?.silentIfAlreadyGranted) {
          onToastRef.current("Notifications are enabled & saved on this browser.");
        }
        return true;
      }
      if (Notification.permission === "denied") {
        writeSavedNotifGranted(false);
        setBrowserNotifPerm("denied");
        if (options?.openModalIfBlocked) {
          setPermissionPromptModal({
            kind: "notifications",
            blocked: true,
            reason:
              "Notifications are blocked by this browser. Tap Allow below or enable Notifications from the address bar lock icon.",
          });
        }
        return false;
      }
      try {
        const result = await Notification.requestPermission();
        setBrowserNotifPerm(result as "default" | "granted" | "denied");
        if (result === "granted") {
          writeSavedNotifGranted(true);
          setPermissionPromptModal((prev) =>
            prev?.kind === "notifications" ? null : prev
          );
          if (!options?.silentIfAlreadyGranted) {
            onToastRef.current(
              "Notifications enabled & saved! Follow & Invite alerts will pop up live."
            );
          }
          fireBrowserNotification(
            "TEAM UDAN Party Room",
            "Live Follow, Room & Crown Seat Invite notifications are now active."
          );
          return true;
        }
        if (result === "denied") {
          writeSavedNotifGranted(false);
          if (options?.openModalIfBlocked) {
            setPermissionPromptModal({
              kind: "notifications",
              blocked: true,
              reason:
                "Notification permission was denied. Enable Notifications to receive instant Follow & Crown Seat Invite alerts.",
            });
          }
        }
        return false;
      } catch {
        return false;
      }
    },
    [fireBrowserNotification]
  );

  // Instant On-the-Spot Microphone Access: ALWAYS calls getUserMedia directly inside the click gesture
  // so Chrome/Safari shows the native Allow popup immediately with zero intermediate dialog.
  const ensureMicAccessNow = useCallback(
    async (
      pendingAction?: PermissionPromptState["pendingAction"],
      seatIndex?: number
    ): Promise<boolean> => {
      const micRes = await requestMicPermission({ silentToast: true });
      if (micRes.ok) {
        setPermissionPromptModal((prev) => (prev?.kind === "mic" ? null : prev));
        return true;
      }
      // If user simply dismissed the native prompt, do NOT show an instruction modal —
      // permission is still "prompt", so the very next tap will pop up Chrome's native Allow dialog again!
      if (micRes.reason === "dismissed") {
        onToastRef.current("Tap Mic again and select Allow to speak live.");
        return false;
      }
      setPermissionPromptModal({
        kind: "mic",
        blocked: Boolean(micRes.denied),
        micReason: micRes.reason,
        reason:
          micRes.error ||
          "Microphone access is needed so everyone in the Party Room can hear you live.",
        pendingAction,
        seatIndex,
      });
      return false;
    },
    [requestMicPermission]
  );

  // Live auto-recovery:
  // 1) If browser Microphone permission switches to "granted", auto-connect mic and close modal.
  // 2) If user turns ON Chrome's global Microphone toggle or taps "Reset permissions" (state -> "prompt"),
  //    switch Modal 10 to ready state so tapping "Allow Microphone Now" fires Chrome's native Allow popup!
  const modalKind = permissionPromptModal?.kind;
  const modalBlocked = permissionPromptModal?.blocked;
  const modalPendingAction = permissionPromptModal?.pendingAction;
  const modalSeatIndex = permissionPromptModal?.seatIndex;

  useEffect(() => {
    if (modalKind !== "mic") return;
    if (micPermission === "prompt" && modalBlocked) {
      setPermissionPromptModal((prev) =>
        prev && prev.kind === "mic" && prev.blocked
          ? {
              ...prev,
              blocked: false,
              micReason: undefined,
              reason:
                "Microphone is ready! Tap 'Allow Microphone Now' below to get the browser Allow popup.",
            }
          : prev
      );
      return;
    }
    if (micPermission !== "granted") return;
    let cancelled = false;
    void (async () => {
      const res = await requestMicPermission({ silentToast: true });
      if (cancelled || !res.ok) return;
      setPermissionPromptModal(null);
      onToastRef.current("Microphone connected & saved!");
      const roomId = activeRoomIdRef.current;
      if (roomId) {
        if (modalPendingAction === "take_seat" && typeof modalSeatIndex === "number") {
          sendWsMessage({ type: "seat_take", roomId, seatIndex: modalSeatIndex, muted: false });
        } else if (
          modalPendingAction === "unmute" ||
          modalPendingAction === "accept_invite"
        ) {
          sendWsMessage({ type: "seat_toggle_self_mute", roomId, muted: false });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    micPermission,
    modalKind,
    modalBlocked,
    modalPendingAction,
    modalSeatIndex,
    requestMicPermission,
    sendWsMessage,
  ]);

  // Countdown timer for active Crown Seat Invite popup
  useEffect(() => {
    if (!pendingSeatInvite) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((pendingSeatInvite.expiresAtMs - Date.now()) / 1000));
      setInviteCountdownSec(left);
      if (left <= 0) {
        setPendingSeatInvite(null);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [pendingSeatInvite]);

  // Lock page scroll while full-screen Party Room is open
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!tokenRef.current) return;
    try {
      const [notifRes, sysRes] = await Promise.all([
        fetchPartyNotifications(tokenRef.current),
        fetchPartySystemMessages(tokenRef.current).catch(() => ({
          success: true,
          systemMessages: [] as PartySystemMessage[],
        })),
      ]);
      const filteredNotifs = filterClientNotifications(notifRes.notifications || []);
      setNotifications(filteredNotifs);
      setUnreadNotifCount(filteredNotifs.filter((n) => !n.read).length);
      if (Array.isArray(sysRes.systemMessages)) {
        setSystemMessages(sysRes.systemMessages);
      }
    } catch {
      // Ignore transient notification fetch error
    }
  }, [filterClientNotifications]);

  const refreshDmThreads = useCallback(async () => {
    if (!tokenRef.current) return;
    try {
      const res = await fetchPartyDmThreads(tokenRef.current);
      setDmThreads(res.threads || []);
      setDmTotalUnread(res.totalUnread || 0);
    } catch {
      // Ignore transient DM fetch error
    }
  }, []);

  const syncPartyProfileAndFollowsFromFirestore = useCallback(
    async (prof: PartyUserProfile, forceFollowReconcile = false) => {
      if (!prof?.partyId) return;
      try {
        await syncPartyUserToFirestore(prof);
      } catch (err) {
        console.warn("[PartyFirestore] Profile mirror skipped:", err);
      }
      const alreadyReconciled =
        !forceFollowReconcile && firestoreSyncedPartyIdRef.current === prof.partyId;
      if (alreadyReconciled) return;
      firestoreSyncedPartyIdRef.current = prof.partyId;
      try {
        const fsState = await loadFirestoreFollowState();
        if (fsState.followingIds.length > 0 || fsState.followerIds.length > 0) {
          const curFollowing = new Set((prof.following || []).map((id) => id.toLowerCase()));
          const curFollowers = new Set((prof.followers || []).map((id) => id.toLowerCase()));
          const hasMissing =
            fsState.followingIds.some((id) => !curFollowing.has(id.toLowerCase())) ||
            fsState.followerIds.some((id) => !curFollowers.has(id.toLowerCase()));
          if (hasMissing && tokenRef.current) {
            const synced = await syncPartyFollowsWithServer(
              {
                followingIds: fsState.followingIds,
                followerIds: fsState.followerIds,
              },
              tokenRef.current
            );
            if (synced?.profile) {
              setProfile(synced.profile);
            }
          }
        }
        const fsDms = await loadFirestoreDmsForMe().catch(() => [] as PartyDirectMessage[]);
        if (fsDms.length > 0 && tokenRef.current) {
          const dmSyncRes = await syncPartyDmsWithServer(fsDms, tokenRef.current).catch(() => null);
          if (dmSyncRes?.changed) {
            void refreshDmThreads();
          }
        }
      } catch (err) {
        console.warn("[PartyFirestore] Follow reconciliation skipped:", err);
      }
    },
    [refreshDmThreads]
  );

  // Load saved session & active rooms on mount (with silent Firebase auto-restore across deployments)
  const loadLobbyState = useCallback(async () => {
    const seqAtStart = profileMutationSeqRef.current;
    try {
      const res = await fetchPartyMe(tokenRef.current || undefined);
      setRooms(res.rooms || []);
      setBlacklistedUsers(res.blacklistedUsers || []);
      if (Array.isArray(res.systemMessages)) {
        setSystemMessages(res.systemMessages);
      }
      if (res.profile) {
        manualLogoutRef.current = false;
        if (res.sessionToken) updateToken(res.sessionToken);
        const savedAtTs = Date.parse(latestSavedProfileUpdatedAtRef.current || "");
        const fetchedAtTs = Date.parse(res.profile.updatedAtIso || "");
        const isStaleFetch =
          profileMutationSeqRef.current !== seqAtStart ||
          (!Number.isNaN(savedAtTs) && !Number.isNaN(fetchedAtTs) && fetchedAtTs < savedAtTs);
        if (!isStaleFetch) {
          setProfile(res.profile);
          if (!showProfileModalRef.current) {
            syncProfileForm(res.profile);
          }
        }
        if (!res.profile.profileCompleted && !isTimeRestrictionActive(res.profile.bannedUntilIso)) {
          setShowProfileModal(true);
        }
        hydrateNotifClearState(res.profile);
        void syncPartyProfileAndFollowsFromFirestore(res.profile);
        void refreshNotifications();
        void refreshDmThreads();
        void fetchPartyWallet(tokenRef.current || undefined)
          .then((w) => {
            if (w.serviceSettings) setServiceSettings(w.serviceSettings);
            applyWalletState(
              {
                walletCoins: w.walletCoins,
                withdrawalDiamonds: w.withdrawalDiamonds,
                walletTransactions: w.walletTransactions,
              },
              false
            );
          })
          .catch(() => {});
      } else {
        if (!manualLogoutRef.current && !signingInRef.current) {
          const fbIdToken = await getSavedFirebaseIdToken(false);
          if (fbIdToken && !manualLogoutRef.current && !signingInRef.current) {
            try {
              const restored = await authPartyWithGoogle(fbIdToken, true);
              if (restored.profile) {
                updateToken(restored.sessionToken);
                setRooms(restored.rooms || []);
                if (Array.isArray(restored.systemMessages)) {
                  setSystemMessages(restored.systemMessages);
                }
                const savedAtTs = Date.parse(latestSavedProfileUpdatedAtRef.current || "");
                const restoredAtTs = Date.parse(restored.profile.updatedAtIso || "");
                const isStaleRestore =
                  profileMutationSeqRef.current !== seqAtStart ||
                  (!Number.isNaN(savedAtTs) && !Number.isNaN(restoredAtTs) && restoredAtTs < savedAtTs);
                if (!isStaleRestore) {
                  setProfile(restored.profile);
                  if (!showProfileModalRef.current) {
                    syncProfileForm(restored.profile);
                  }
                }
                if (
                  !restored.profile.profileCompleted &&
                  !isTimeRestrictionActive(restored.profile.bannedUntilIso)
                ) {
                  setShowProfileModal(true);
                }
                void syncPartyProfileAndFollowsFromFirestore(restored.profile, true);
                void refreshNotifications();
                void refreshDmThreads();
                void fetchPartyWallet(tokenRef.current || undefined)
                  .then((w) => {
                    if (w.serviceSettings) setServiceSettings(w.serviceSettings);
                    applyWalletState(
                      {
                        walletCoins: w.walletCoins,
                        withdrawalDiamonds: w.withdrawalDiamonds,
                        walletTransactions: w.walletTransactions,
                      },
                      false
                    );
                  })
                  .catch(() => {});
                return;
              }
            } catch {
              // Fall through to signed-out state if silent Google token restore fails
            }
          }
        }
        firestoreSyncedPartyIdRef.current = "";
        setProfile(null);
        setNotifications([]);
        setUnreadNotifCount(0);
        setSystemMessages([]);
        setDmThreads([]);
        setDmTotalUnread(0);
        if (tokenRef.current) updateToken("");
      }
    } catch (err) {
      onToastRef.current(err instanceof Error ? err.message : "Could not load Live Party Room");
    } finally {
      setLoading(false);
    }
  }, [
    applyWalletState,
    refreshDmThreads,
    refreshNotifications,
    syncPartyProfileAndFollowsFromFirestore,
    syncProfileForm,
    updateToken,
  ]);

  const loadLobbyStateRef = useRef(loadLobbyState);
  useEffect(() => {
    loadLobbyStateRef.current = loadLobbyState;
  }, [loadLobbyState]);

  useEffect(() => {
    void loadLobbyState();
  }, [loadLobbyState]);

  useEffect(() => {
    if (typeof profile?.walletCoins === "number") {
      setWalletCredits(Math.max(0, Math.round(profile.walletCoins)));
    }
  }, [profile?.walletCoins]);

  useEffect(() => {
    if (!profile?.partyId) return;
    let cancelled = false;
    void fetchPartyLudoWallet(tokenRef.current || undefined)
      .then((res) => {
        if (!cancelled) {
          const coinsVal = res.walletCoins ?? res.credits;
          if (typeof coinsVal === "number") {
            setWalletCredits(coinsVal);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [balanceRefreshVersion, profile?.partyId]);

  // Refresh lobby rooms periodically while in lobby + immediately whenever PWA resumes to foreground
  useEffect(() => {
    let lastWakeSync = 0;
    const syncOnResume = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastWakeSync < 4000) return;
      lastWakeSync = now;
      void loadLobbyStateRef.current();
    };
    document.addEventListener("visibilitychange", syncOnResume);
    window.addEventListener("focus", syncOnResume);

    const id =
      !activeRoom && profile
        ? window.setInterval(() => {
            void loadLobbyStateRef.current();
          }, 12000)
        : null;

    return () => {
      document.removeEventListener("visibilitychange", syncOnResume);
      window.removeEventListener("focus", syncOnResume);
      if (id !== null) window.clearInterval(id);
    };
  }, [activeRoom, profile]);

  // Persistent, lag-free WebSocket connection while signed in & not banned
  useEffect(() => {
    if (!profile?.partyId || !tokenRef.current || isTimeRestrictionActive(profile.bannedUntilIso)) {
      wsAuthedRef.current = false;
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setWsConnected(false);
      return;
    }

    let cancelled = false;
    let reconnectTimer: number | null = null;
    let heartbeatTimer: number | null = null;
    let heartbeatWorker: Worker | null = null;
    let heartbeatWorkerUrl: string | null = null;

    function clearHeartbeat() {
      if (heartbeatTimer !== null) {
        window.clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
      if (heartbeatWorker) {
        heartbeatWorker.terminate();
        heartbeatWorker = null;
      }
      if (heartbeatWorkerUrl) {
        URL.revokeObjectURL(heartbeatWorkerUrl);
        heartbeatWorkerUrl = null;
      }
    }

    function sendHeartbeatPing() {
      const sock = wsRef.current;
      if (sock && sock.readyState === WebSocket.OPEN) {
        sock.send(JSON.stringify({ type: "ping" }));
      }
    }

    function startHeartbeat() {
      clearHeartbeat();
      try {
        const blob = new Blob(["setInterval(() => postMessage('tick'), 12000);"], {
          type: "application/javascript",
        });
        heartbeatWorkerUrl = URL.createObjectURL(blob);
        heartbeatWorker = new Worker(heartbeatWorkerUrl);
        heartbeatWorker.onmessage = () => {
          sendHeartbeatPing();
        };
      } catch {
        heartbeatTimer = window.setInterval(sendHeartbeatPing, 12000);
      }
    }

    function connect() {
      if (cancelled) return;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      const existing = wsRef.current;
      if (
        existing &&
        (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)
      ) {
        return;
      }
      const ws = new WebSocket(getWsUrl());
      wsRef.current = ws;
      wsAuthedRef.current = false;

      ws.onopen = () => {
        if (cancelled) {
          ws.close();
          return;
        }
        setWsConnected(true);
        ws.send(JSON.stringify({ type: "auth", token: tokenRef.current }));
        startHeartbeat();
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        const type = String(msg.type || "");
        if (type === "pong") {
          return;
        }

        if (type === "auth_ok") {
          wsAuthedRef.current = true;
          // Auto-rejoin current active room cleanly on reconnect (retaining PIN if locked)
          if (activeRoomIdRef.current && ws.readyState === WebSocket.OPEN) {
            const savedPin =
              activeRoomPinRef.current &&
              activeRoomPinRef.current.roomId === activeRoomIdRef.current
                ? activeRoomPinRef.current.pin
                : "";
            ws.send(
              JSON.stringify({
                type: "join_room",
                roomId: activeRoomIdRef.current,
                ...(savedPin ? { pin: savedPin } : {}),
              })
            );
          }
          // Flush queued actions
          const queued = pendingWsQueueRef.current.splice(0);
          for (const item of queued) {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify(item));
            }
          }
          return;
        }

        if (type === "auth_error") {
          void loadLobbyStateRef.current();
          return;
        }

        if (type === "rooms_updated") {
          const nextRooms = msg.rooms as PartyRoomSummary[] | undefined;
          if (Array.isArray(nextRooms)) {
            setRooms(nextRooms);
          }
          return;
        }

        if (type === "room_joined" || type === "room_snapshot") {
          const room = msg.room as PartyRoomSnapshot;
          if (room) {
            const wasAlreadyInSameRoom =
              type === "room_joined" && activeRoomIdRef.current === room.roomId;
            setActiveRoom(room);
            const curMe = profileRef.current;
            if (curMe && latestSavedProfileUpdatedAtRef.current) {
              applyUserProfileSync(curMe);
            }
            if (curMe && room.hostPartyId === curMe.partyId) {
              const nowMs = Date.now();
              if (type === "room_joined" || nowMs - lastRoomFirestoreSyncAtRef.current >= 8000) {
                lastRoomFirestoreSyncAtRef.current = nowMs;
                void syncRoomDocToFirestore(room).catch(() => {});
              }
            }
            setPinPromptRoom(null);
            setPinInput("");
            if (wasAlreadyInSameRoom) {
              window.setTimeout(() => recoverAudioAndPeersRef.current(), 120);
            }
          }
          return;
        }

        if (type === "ludo_state") {
          const nextLudo = (msg.ludoGame ?? null) as PartyRoomSnapshot["ludoGame"];
          const targetRoomId = msg.roomId ? String(msg.roomId) : "";
          setActiveRoom((prev) => {
            if (!prev) return prev;
            if (targetRoomId && prev.roomId !== targetRoomId) return prev;
            return { ...prev, ludoGame: nextLudo };
          });
          return;
        }

        if (type === "ludo_code_state") {
          setPrivateLudoGame((msg.ludoGame ?? null) as PartyLudoGameState | null);
          setLudoCodeError("");
          return;
        }

        if (type === "ludo_code_error") {
          setLudoCodeError(String(msg.message || "Unable to update Ludo table."));
          return;
        }

        if (type === "profile_updated") {
          const updated = msg.profile as PartyUserProfile | undefined;
          if (updated) {
            latestSavedProfileUpdatedAtRef.current = updated.updatedAtIso || latestSavedProfileUpdatedAtRef.current;
            setProfile(updated);
            applyUserProfileSync(updated);
            void syncPartyWalletToFirestore(updated).catch(() => {});
            if (!showProfileModalRef.current) {
              syncProfileForm(updated);
            }
          }
          return;
        }

        if (type === "chat_message") {
          const chatMsg = msg.message as PartyChatMessage;
          if (!chatMsg) return;
          setActiveRoom((prev) => {
            if (!prev || prev.roomId !== chatMsg.roomId) return prev;
            if (prev.messages.some((m) => m.id === chatMsg.id)) return prev;
            return {
              ...prev,
              messages: [...prev.messages.slice(-119), chatMsg],
            };
          });
          if (chatMsg.type === "entry") {
            if (entryBannerTimerRef.current !== null) {
              window.clearTimeout(entryBannerTimerRef.current);
              entryBannerTimerRef.current = null;
            }
            if (lastPlayedEntryIdRef.current !== chatMsg.id) {
              lastPlayedEntryIdRef.current = chatMsg.id;
              playVehicleEntrySound(chatMsg.entryBadgeId, speakerMutedAllRef.current);
            }
            setEntryBanner(chatMsg);
            entryBannerTimerRef.current = window.setTimeout(() => {
              setEntryBanner((curr) => (curr?.id === chatMsg.id ? null : curr));
              entryBannerTimerRef.current = null;
            }, 3900);
          }
          return;
        }

        if (type === "seat_speaking_update") {
          const seatIndex = Number(msg.seatIndex);
          const speaking = Boolean(msg.speaking);
          setActiveRoom((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              seats: prev.seats.map((s) =>
                s.seatIndex === seatIndex ? { ...s, isSpeaking: speaking } : s
              ),
            };
          });
          return;
        }

        if (type === "reaction_burst") {
          const id = String(msg.id || Math.random());
          const reactionId = String(msg.reactionId || "kiss-lips");
          const spec =
            PARTY_SEAT_REACTIONS.find((r) => r.id === reactionId) || PARTY_SEAT_REACTIONS[0];
          const category = (String(msg.category || spec?.category || "love") as PartyReactionCategory);
          const matchBanner = String(msg.matchBanner || spec?.matchBanner || "✨ MATCH CELEBRATION!");
          const label = String(msg.label || spec?.label || "Reaction");
          const shortTag = String(msg.shortTag || spec?.shortTag || "PARTY");
          const accentHex = String(msg.accentHex || spec?.accentHex || "#FDE047");
          const secondaryHex = String(msg.secondaryHex || spec?.secondaryHex || "#FEF08A");
          const senderSeatIdx =
            typeof msg.senderSeatIndex === "number" && Number.isInteger(msg.senderSeatIndex)
              ? msg.senderSeatIndex
              : null;
          const targetSeatIdx =
            typeof msg.targetSeatIndex === "number" && Number.isInteger(msg.targetSeatIndex)
              ? msg.targetSeatIndex
              : null;
          const senderPartyId = String(msg.senderPartyId || "");
          const senderName = String(msg.senderName || "Guest");
          const senderDp = String(msg.senderDp || "avatar:champagne-crown");
          const senderLevel = typeof msg.senderLevel === "number" ? msg.senderLevel : 1;

          const burst: PartyStageReactionBurst = {
            id,
            reactionId,
            label,
            accentHex,
            secondaryHex,
            senderPartyId,
            senderName,
            senderDp,
            senderLevel,
            senderSeatIndex: senderSeatIdx,
            targetSeatIndex: targetSeatIdx,
            targetPartyId: msg.targetPartyId ? String(msg.targetPartyId) : null,
            targetName: msg.targetName ? String(msg.targetName) : null,
          };

          setStageReactionBursts((prev) => [...prev.slice(-8), burst]);
          window.setTimeout(() => {
            setStageReactionBursts((prev) => prev.filter((item) => item.id !== id));
          }, 2200);

          // 2-3 Seated Users Simultaneous Mood Match Celebration (within 5.5 seconds)
          if (senderSeatIdx !== null && senderSeatIdx >= 0 && senderPartyId) {
            const nowMs = Date.now();
            const recent = recentSeatReactionsRef.current.filter(
              (item) =>
                nowMs - item.atMs <= 5500 &&
                item.partyId.toLowerCase() !== senderPartyId.toLowerCase()
            );
            recent.push({
              seatIndex: senderSeatIdx,
              partyId: senderPartyId,
              name: senderName,
              dp: senderDp,
              level: senderLevel,
              reactionId,
              category,
              matchBanner,
              accentHex,
              secondaryHex,
              atMs: nowMs,
            });
            recentSeatReactionsRef.current = recent;

            const matching = recent.filter(
              (item) => item.reactionId === reactionId || item.category === category
            );
            if (matching.length >= 2) {
              const participants = matching.slice(-3).map((item) => ({
                partyId: item.partyId,
                name: item.name,
                dp: item.dp,
                level: item.level,
                seatIndex: item.seatIndex,
              }));
              const matchId = `match-${id}`;
              setReactionMatchEvent({
                id: matchId,
                reactionId,
                bannerText: matchBanner,
                accentHex,
                secondaryHex,
                participants,
              });
              if (reactionMatchTimerRef.current) {
                window.clearTimeout(reactionMatchTimerRef.current);
              }
              reactionMatchTimerRef.current = window.setTimeout(() => {
                setReactionMatchEvent((prev) => (prev?.id === matchId ? null : prev));
              }, 3200);
            }
          }

          const isTargetedThrow =
            targetSeatIdx !== null &&
            targetSeatIdx >= 0 &&
            (senderSeatIdx === null || senderSeatIdx !== targetSeatIdx);
          const seatPopIdx = targetSeatIdx !== null ? targetSeatIdx : senderSeatIdx;
          if (seatPopIdx !== null && seatPopIdx >= 0) {
            const triggerSeatTakeover = () => {
              const prevTimer = seatReactionTimersRef.current[seatPopIdx];
              if (prevTimer) window.clearTimeout(prevTimer);
              setSeatReactions((prev) => ({
                ...prev,
                [seatPopIdx]: { id, reactionId, label, shortTag, accentHex, secondaryHex },
              }));
              seatReactionTimersRef.current[seatPopIdx] = window.setTimeout(() => {
                setSeatReactions((prev) => {
                  if (prev[seatPopIdx]?.id !== id) return prev;
                  const next = { ...prev };
                  delete next[seatPopIdx];
                  return next;
                });
              }, 2550);
            };
            if (isTargetedThrow) {
              window.setTimeout(triggerSeatTakeover, 520);
            } else {
              triggerSeatTakeover();
            }
          }
          return;
        }

        if (type === "notification") {
          const notif = msg.notification as PartyNotification | undefined;
          if (notif && filterClientNotifications([notif]).length > 0) {
            setNotifications((prev) => [
              notif,
              ...prev.filter((item) => item.id !== notif.id).slice(0, 39),
            ]);
            setUnreadNotifCount((c) => c + 1);
            onToastRef.current(notif.message);
            fireBrowserNotification("TEAM PARTY", notif.message);
          }
          return;
        }

        if (type === "system_message_created") {
          const sysMsg = msg.systemMessage as PartySystemMessage | undefined;
          if (sysMsg) {
            setSystemMessages((prev) => [
              sysMsg,
              ...prev.filter((item) => item.id !== sysMsg.id),
            ]);
            onToastRef.current(`📢 System Message: ${sysMsg.title}`);
            fireBrowserNotification(sysMsg.title, sysMsg.message);
          }
          return;
        }

        if (type === "system_message_deleted") {
          const deletedId = String(msg.id || "");
          if (deletedId) {
            setSystemMessages((prev) => prev.filter((item) => item.id !== deletedId));
          }
          return;
        }

        if (type === "system_messages_sync") {
          const list = Array.isArray(msg.systemMessages)
            ? (msg.systemMessages as PartySystemMessage[])
            : [];
          setSystemMessages(list);
          return;
        }

        if (type === "user_moderation_updated") {
          const nextProf = msg.profile as PartyUserProfile | undefined;
          if (nextProf) {
            let resolvedProfile: PartyUserProfile = nextProf;
            setProfile((prev) => {
              if (prev && prev.partyId === nextProf.partyId) {
                const prevTs = Date.parse(prev.updatedAtIso || "");
                const nextTs = Date.parse(nextProf.updatedAtIso || "");
                const savedTs = Date.parse(latestSavedProfileUpdatedAtRef.current || "");
                if (
                  (!Number.isNaN(prevTs) && !Number.isNaN(nextTs) && nextTs < prevTs) ||
                  (!Number.isNaN(savedTs) && !Number.isNaN(nextTs) && nextTs < savedTs)
                ) {
                  resolvedProfile = {
                    ...nextProf,
                    name: prev.name,
                    dp: prev.dp,
                    bio: prev.bio,
                    gender: prev.gender,
                    dob: prev.dob,
                    updatedAtIso: prev.updatedAtIso,
                  };
                  return resolvedProfile;
                }
              }
              return nextProf;
            });
            applyUserProfileSync(resolvedProfile);
            if (isTimeRestrictionActive(nextProf.globalMicBannedUntilIso)) {
              onToastRef.current(
                `Mic Banned (${formatRemainingRestriction(nextProf.globalMicBannedUntilIso)})${
                  nextProf.globalMicBanReason ? `: ${nextProf.globalMicBanReason}` : ""
                }`
              );
            }
          }
          return;
        }

        if (type === "dm_received") {
          const dm = msg.message as PartyDirectMessage | undefined;
          const sender = msg.sender as PartyPublicUserCard | undefined;
          if (dm && sender) {
            const viewingSamePartner =
              showPmModalRef.current &&
              dmActivePartnerRef.current?.partyId.toLowerCase() ===
                sender.partyId.toLowerCase();
            if (viewingSamePartner) {
              setDmMessages((prev) =>
                prev.some((x) => x.id === dm.id) ? prev : [...prev, { ...dm, read: true }]
              );
              // Mark read on server & Firestore right away so sender gets green double tick immediately
              void fetchPartyDmMessages(sender.partyId, tokenRef.current || undefined)
                .then((r) => setDmTotalUnread(r.totalUnread || 0))
                .catch(() => {});
              void markFirestoreDmsRead([dm.id]).catch(() => {});
            } else {
              if (typeof msg.totalUnread === "number") {
                setDmTotalUnread(msg.totalUnread);
              } else {
                setDmTotalUnread((c) => c + 1);
              }
              onToastRef.current(`💬 PM from ${sender.name}: ${dm.text.slice(0, 70)}`);
              fireBrowserNotification(`PM from ${sender.name}`, dm.text.slice(0, 120));
            }
            setDmThreads((prev) => {
              const filtered = prev.filter(
                (t) => t.partner.partyId.toLowerCase() !== sender.partyId.toLowerCase()
              );
              const existing = prev.find(
                (t) => t.partner.partyId.toLowerCase() === sender.partyId.toLowerCase()
              );
              const nextThread: PartyDmThreadSummary = {
                conversationId: dm.conversationId,
                partner: sender,
                lastMessage: viewingSamePartner ? { ...dm, read: true } : dm,
                unreadCount: viewingSamePartner ? 0 : (existing?.unreadCount || 0) + 1,
              };
              return [nextThread, ...filtered];
            });
          }
          return;
        }

        if (type === "dm_messages_read") {
          const conversationId = String(msg.conversationId || "");
          const readerPartyId = String(msg.readerPartyId || "").toLowerCase();
          const idsSet = new Set(
            Array.isArray(msg.messageIds)
              ? (msg.messageIds as unknown[]).map((id) => String(id || ""))
              : []
          );
          setDmMessages((prev) =>
            prev.map((m) => {
              const matchesId = idsSet.has(m.id);
              const matchesConv =
                conversationId &&
                m.conversationId === conversationId &&
                m.toPartyId.toLowerCase() === readerPartyId;
              return matchesId || matchesConv ? { ...m, read: true } : m;
            })
          );
          setDmThreads((prev) =>
            prev.map((t) => {
              const matchesId = idsSet.has(t.lastMessage.id);
              const matchesConv =
                conversationId &&
                t.conversationId === conversationId &&
                t.lastMessage.toPartyId.toLowerCase() === readerPartyId;
              if (matchesId || matchesConv) {
                return { ...t, lastMessage: { ...t.lastMessage, read: true } };
              }
              return t;
            })
          );
          return;
        }

        if (type === "dm_sent") {
          const dm = msg.message as PartyDirectMessage | undefined;
          const partner = msg.partner as PartyPublicUserCard | undefined;
          if (dm && partner) {
            if (
              dmActivePartnerRef.current?.partyId.toLowerCase() ===
              partner.partyId.toLowerCase()
            ) {
              setDmMessages((prev) => (prev.some((x) => x.id === dm.id) ? prev : [...prev, dm]));
            }
            setDmThreads((prev) => {
              const filtered = prev.filter(
                (t) => t.partner.partyId.toLowerCase() !== partner.partyId.toLowerCase()
              );
              const existing = prev.find(
                (t) => t.partner.partyId.toLowerCase() === partner.partyId.toLowerCase()
              );
              return [
                {
                  conversationId: dm.conversationId,
                  partner,
                  lastMessage: dm,
                  unreadCount: existing?.unreadCount || 0,
                },
                ...filtered,
              ];
            });
          }
          return;
        }

        if (type === "dm_message_deleted") {
          const messageId = String(msg.messageId || "");
          const partnerPartyId = String(msg.partnerPartyId || "").toLowerCase();
          const conversationId = String(msg.conversationId || "");
          const nextLastMessage =
            (msg.nextLastMessage as PartyDirectMessage | null | undefined) ?? null;
          if (messageId) {
            setDmMessages((prev) => prev.filter((x) => x.id !== messageId));
          }
          setDmThreads((prev) => {
            if (!nextLastMessage) {
              return prev.filter(
                (t) =>
                  t.conversationId !== conversationId &&
                  t.partner.partyId.toLowerCase() !== partnerPartyId
              );
            }
            return prev.map((t) =>
              t.conversationId === conversationId ||
              t.partner.partyId.toLowerCase() === partnerPartyId
                ? { ...t, lastMessage: nextLastMessage }
                : t
            );
          });
          if (typeof msg.totalUnread === "number") {
            setDmTotalUnread(msg.totalUnread);
          }
          return;
        }

        if (type === "dm_message_reacted") {
          const messageId = String(msg.messageId || "");
          const rawReactions = msg.reactions as Record<string, string> | undefined;
          if (messageId) {
            setDmMessages((prev) =>
              prev.map((m) =>
                m.id === messageId
                  ? {
                      ...m,
                      reactions:
                        rawReactions && Object.keys(rawReactions).length > 0
                          ? rawReactions
                          : undefined,
                    }
                  : m
              )
            );
          }
          return;
        }

        if (type === "dm_cleared") {
          const partnerPartyId = String(msg.partnerPartyId || "").toLowerCase();
          const conversationId = String(msg.conversationId || "");
          if (dmActivePartnerRef.current?.partyId.toLowerCase() === partnerPartyId) {
            setDmMessages([]);
          }
          setDmThreads((prev) =>
            prev.filter(
              (t) =>
                t.conversationId !== conversationId &&
                t.partner.partyId.toLowerCase() !== partnerPartyId
            )
          );
          if (typeof msg.totalUnread === "number") {
            setDmTotalUnread(msg.totalUnread);
          }
          return;
        }

        if (type === "seat_invite_received") {
          const invite = msg.invite as PartySeatInvite | undefined;
          if (invite) {
            setPendingSeatInvite(invite);
            onToastRef.current(
              `${invite.fromName} invited you to Crown Seat #${invite.seatIndex}!`
            );
            fireBrowserNotification(
              "Crown Seat Invite",
              `${invite.fromName} invited you to Crown Seat #${invite.seatIndex} in "${invite.roomTitle}"`
            );
          }
          return;
        }

        if (type === "ludo_invite_received") {
          const invite = msg.invite as PartyLudoInvite | undefined;
          if (invite) {
            setPendingLudoInvite(invite);
            onToastRef.current(
              `${invite.fromName} invited you to Royal Ludo${invite.betCredits > 0 ? ` (${invite.betCredits.toLocaleString("en-IN")} coins)` : ""}!`
            );
          }
          return;
        }

        if (type === "wallet_credits_updated") {
          const nextCredits = Number(msg.credits);
          if (Number.isFinite(nextCredits)) {
            applyWalletState({ walletCoins: Math.max(0, Math.floor(nextCredits)) });
          }
          if (msg.wonCredits && Number(msg.wonCredits) > 0) {
            onToastRef.current(
              `🏆 Royal Ludo Won +${Number(msg.wonCredits).toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.coinName}!`
            );
          }
          return;
        }

        if (type === "wallet_updated") {
          applyWalletState({
            walletCoins:
              typeof msg.walletCoins === "number" ? msg.walletCoins : undefined,
            withdrawalDiamonds:
              typeof msg.withdrawalDiamonds === "number"
                ? msg.withdrawalDiamonds
                : undefined,
            walletTransactions: Array.isArray(msg.walletTransactions)
              ? (msg.walletTransactions as PartyWalletTransaction[])
              : undefined,
          });
          return;
        }

        if (type === "gift_sent") {
          const giftEvent = msg.giftEvent as PartyGiftSendEvent | undefined;
          if (giftEvent?.eventId) {
            setGiftQueue((prev) => mergeGiftIntoQueue(prev, giftEvent));
            setStickyGiftEvents((prev) => mergeGiftIntoQueue(prev.slice(-5), giftEvent));
          }
          return;
        }

        if (type === "service_settings_updated") {
          const nextSettings = msg.serviceSettings as PartyServiceSettings | undefined;
          if (nextSettings) {
            setServiceSettings(nextSettings);
          }
          return;
        }

        if (type === "pin_required") {
          setPinPromptRoom({
            roomId: String(msg.roomId || ""),
            title: String(msg.title || "Private Party Room"),
          });
          setPinInput("");
          return;
        }

        if (type === "info") {
          if (msg.message) onToastRef.current(String(msg.message));
          return;
        }

        if (type === "join_error" || type === "error") {
          onToastRef.current(String(msg.message || "Action failed"));
          return;
        }

        if (type === "room_closed" || type === "kicked") {
          activeRoomPinRef.current = null;
          stopVoiceRef.current();
          setInRoomSlotMode("closed");
          setInRoomLudoMode("closed");
          setShowGiftDrawer(false);
          setShowContributorsModal(false);
          setShowPkSetupModal(false);
          setGiftQueue([]);
          setStickyGiftEvents([]);
          setPendingLudoInvite(null);
          setReactionMatchEvent(null);
          setSeatReactions({});
          setActiveRoom(null);
          setShowCloseRoomConfirm(false);
          setShowRoomHubSheet(false);
          setShowInviteModal(false);
          setShowRoomStyleModal(false);
          setShowRoomAdminsModal(false);
          setShowLudoModal(false);
          setShowViewersModal(false);
          onToastRef.current(String(msg.reason || "Party Room closed."));
          void loadLobbyStateRef.current();
          return;
        }

        if (type === "banned" || type === "account_deleted") {
          stopVoiceRef.current();
          setInRoomSlotMode("closed");
          setInRoomLudoMode("closed");
          setPendingLudoInvite(null);
          setReactionMatchEvent(null);
          setSeatReactions({});
          setActiveRoom(null);
          setShowCloseRoomConfirm(false);
          setShowRoomHubSheet(false);
          setShowRoomAdminsModal(false);
          setShowLudoModal(false);
          setShowPlatformAdminModal(false);
          if (type === "account_deleted") {
            manualLogoutRef.current = true;
            updateToken("");
            setProfile(null);
            setBlacklistedUsers([]);
            setNotifications([]);
            setUnreadNotifCount(0);
            setDmThreads([]);
            setDmMessages([]);
            setDmTotalUnread(0);
            void signOutFirebaseGoogle();
            onToastRef.current(
              String(msg.reason || "Your account was permanently deleted by Admin.")
            );
            return;
          }
          onToastRef.current(String(msg.reason || "Your account has been suspended."));
          void loadLobbyStateRef.current();
          return;
        }

        if (
          type === "webrtc_offer" ||
          type === "webrtc_answer" ||
          type === "webrtc_ice" ||
          type === "webrtc_peer_left" ||
          type === "webrtc_peer_ready"
        ) {
          void handleIncomingSignalRef.current(msg);
        }
      };

      ws.onclose = () => {
        wsAuthedRef.current = false;
        clearHeartbeat();
        setWsConnected(false);
        if (!cancelled) {
          reconnectTimer = window.setTimeout(connect, 1200);
        }
      };
    }

    const ensureConnectedNow = () => {
      if (cancelled) return;
      const cur = wsRef.current;
      if (!cur || cur.readyState === WebSocket.CLOSED || cur.readyState === WebSocket.CLOSING) {
        connect();
      } else if (cur.readyState === WebSocket.OPEN) {
        sendHeartbeatPing();
        if (document.visibilityState === "visible" && activeRoomIdRef.current) {
          recoverAudioAndPeersRef.current();
        }
      }
    };

    connect();
    document.addEventListener("visibilitychange", ensureConnectedNow);
    window.addEventListener("pageshow", ensureConnectedNow);
    window.addEventListener("online", ensureConnectedNow);

    return () => {
      cancelled = true;
      wsAuthedRef.current = false;
      document.removeEventListener("visibilitychange", ensureConnectedNow);
      window.removeEventListener("pageshow", ensureConnectedNow);
      window.removeEventListener("online", ensureConnectedNow);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      clearHeartbeat();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [profile?.partyId, profile?.bannedUntilIso, fireBrowserNotification]);

  // Auto-join shared room link (`?party=ROOM_ID&ref=PARTY_ID`) once authenticated & connected
  useEffect(() => {
    if (
      !initialRoomId ||
      autoJoinedInitialRef.current ||
      !wsConnected ||
      !profile ||
      !profile.profileCompleted ||
      isTimeRestrictionActive(profile.bannedUntilIso)
    ) {
      return;
    }
    autoJoinedInitialRef.current = true;
    sendWsMessage({ type: "join_room", roomId: initialRoomId });
  }, [initialRoomId, wsConnected, profile, sendWsMessage]);

  // Auto-scroll live chat smoothly
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeRoom?.messages.length]);

  // Lock full viewport height inside live room so mobile soft keyboard never pushes the bottom dock over seats
  useEffect(() => {
    if (!activeRoom?.roomId || typeof window === "undefined") {
      setLockedRoomHeightPx(null);
      setKeyboardInsetPx(0);
      setIsRoomChatFocused(false);
      return;
    }

    let baseHeight = Math.max(window.innerHeight, window.visualViewport?.height || 0);
    setLockedRoomHeightPx(baseHeight);

    const updateViewportMetrics = () => {
      const vv = window.visualViewport;
      const vvHeight = vv ? vv.height : window.innerHeight;
      const vvOffsetTop = vv ? vv.offsetTop : 0;

      // Refresh baseline height only when viewport grows (rotation or keyboard close)
      if (vvHeight >= baseHeight - 24) {
        baseHeight = Math.max(window.innerHeight, vvHeight);
        setLockedRoomHeightPx(baseHeight);
        setKeyboardInsetPx(0);
        return;
      }

      const inset = Math.max(0, Math.round(baseHeight - vvHeight - vvOffsetTop));
      setKeyboardInsetPx(inset > 70 ? inset : 0);
    };

    const handleOrientationReset = () => {
      window.setTimeout(() => {
        baseHeight = Math.max(window.innerHeight, window.visualViewport?.height || 0);
        setLockedRoomHeightPx(baseHeight);
        setKeyboardInsetPx(0);
      }, 180);
    };

    const vv = window.visualViewport;
    vv?.addEventListener("resize", updateViewportMetrics);
    vv?.addEventListener("scroll", updateViewportMetrics);
    window.addEventListener("orientationchange", handleOrientationReset);
    return () => {
      vv?.removeEventListener("resize", updateViewportMetrics);
      vv?.removeEventListener("scroll", updateViewportMetrics);
      window.removeEventListener("orientationchange", handleOrientationReset);
    };
  }, [activeRoom?.roomId]);

  // Sync profile fields only when Profile Edit modal transitions open (never clobber unsaved edits on focus resume)
  useEffect(() => {
    const justOpened = showProfileModal && !wasProfileModalOpenRef.current;
    wasProfileModalOpenRef.current = showProfileModal;
    if (justOpened && profile) {
      syncProfileForm(profile);
      setProfileSaveError("");
      setDpUploadError("");
    }
  }, [showProfileModal, profile, syncProfileForm]);

  // Keep live party room seated avatars, host header & lobby cards synced whenever profile changes
  useEffect(() => {
    if (!profile) return;
    applyUserProfileSync(profile);
  }, [
    applyUserProfileSync,
    profile?.partyId,
    profile?.dp,
    profile?.name,
    profile?.bio,
    profile?.level,
    profile?.equippedFrameId,
    profile?.equippedEntryBadgeId,
    profile?.equippedChatBubbleId,
  ]);

  // Live elapsed timer tick (1s) ONLY while inside an active room
  useEffect(() => {
    if (!activeRoom) return;
    setLiveClockNowMs(Date.now());
    const id = window.setInterval(() => {
      setLiveClockNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeRoom?.roomId]);

  // Global Team Party ID / Name Search (debounced — Express + Firebase Firestore exact ID fallback)
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    const t = window.setTimeout(async () => {
      setSearching(true);
      try {
        let apiFailed = false;
        let apiUsers: PartyPublicUserCard[] = [];
        try {
          const r = await searchPartyUsers(q, tokenRef.current || undefined);
          apiUsers = (r.users || []).filter((u) => !u.isBanned);
        } catch {
          apiFailed = true;
        }
        const fsUsers = apiFailed
          ? await lookupPartyUserInFirestoreById(q, profile?.following || []).catch(
              () => [] as PartyPublicUserCard[]
            )
          : ([] as PartyPublicUserCard[]);
        if (cancelled) return;
        const mergedMap = new Map<string, PartyPublicUserCard>();
        for (const u of apiUsers) {
          if (!u.isBanned) mergedMap.set(u.partyId.toLowerCase(), u);
        }
        for (const u of fsUsers) {
          const key = u.partyId.toLowerCase();
          if (!u.isBanned && !mergedMap.has(key)) {
            mergedMap.set(key, u);
          }
        }
        setSearchResults(Array.from(mergedMap.values()));
      } catch {
        if (!cancelled) setSearchResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 260);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [profile?.following, searchQuery]);

  // Homepage top search bar also searches offline & online users by Team Party ID or Name
  useEffect(() => {
    const q = roomSearchQuery.trim();
    if (!q || !profile) {
      setHomeUserSearchResults([]);
      setHomeUserSearching(false);
      return;
    }
    let cancelled = false;
    const t = window.setTimeout(async () => {
      setHomeUserSearching(true);
      try {
        let apiFailed = false;
        let apiUsers: PartyPublicUserCard[] = [];
        try {
          const r = await searchPartyUsers(q, tokenRef.current || undefined);
          apiUsers = (r.users || []).filter((u) => !u.isBanned);
        } catch {
          apiFailed = true;
        }
        const fsUsers = apiFailed
          ? await lookupPartyUserInFirestoreById(q, profile.following || []).catch(
              () => [] as PartyPublicUserCard[]
            )
          : ([] as PartyPublicUserCard[]);
        if (cancelled) return;
        const mergedMap = new Map<string, PartyPublicUserCard>();
        for (const u of apiUsers) {
          if (!u.isBanned) mergedMap.set(u.partyId.toLowerCase(), u);
        }
        for (const u of fsUsers) {
          const key = u.partyId.toLowerCase();
          if (!u.isBanned && !mergedMap.has(key)) {
            mergedMap.set(key, u);
          }
        }
        setHomeUserSearchResults(Array.from(mergedMap.values()));
      } catch {
        if (!cancelled) setHomeUserSearchResults([]);
      } finally {
        if (!cancelled) setHomeUserSearching(false);
      }
    }, 260);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [profile, roomSearchQuery]);

  // PM Tab User Search (by TP ID or Name)
  useEffect(() => {
    const q = pmSearchQuery.trim();
    if (!q || !profile) {
      setPmSearchResults([]);
      setPmSearching(false);
      return;
    }
    let cancelled = false;
    const t = window.setTimeout(async () => {
      setPmSearching(true);
      try {
        let apiFailed = false;
        let apiUsers: PartyPublicUserCard[] = [];
        try {
          const r = await searchPartyUsers(q, tokenRef.current || undefined);
          apiUsers = (r.users || []).filter((u) => !u.isBanned);
        } catch {
          apiFailed = true;
        }
        const fsUsers = apiFailed
          ? await lookupPartyUserInFirestoreById(q, profile.following || []).catch(
              () => [] as PartyPublicUserCard[]
            )
          : ([] as PartyPublicUserCard[]);
        if (cancelled) return;
        const mergedMap = new Map<string, PartyPublicUserCard>();
        for (const u of apiUsers) {
          if (!u.isBanned && u.partyId.toLowerCase() !== profile.partyId.toLowerCase()) {
            mergedMap.set(u.partyId.toLowerCase(), u);
          }
        }
        for (const u of fsUsers) {
          const key = u.partyId.toLowerCase();
          if (!u.isBanned && key !== profile.partyId.toLowerCase() && !mergedMap.has(key)) {
            mergedMap.set(key, u);
          }
        }
        setPmSearchResults(Array.from(mergedMap.values()));
      } catch {
        if (!cancelled) setPmSearchResults([]);
      } finally {
        if (!cancelled) setPmSearching(false);
      }
    }, 260);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [pmSearchQuery, profile]);

  useEffect(() => {
    if (lobbyTab === "messages" && profile) {
      void refreshDmThreads();
      void refreshNotifications();
    }
  }, [lobbyTab, profile, refreshDmThreads, refreshNotifications]);

  const handleGoogleLogin = async () => {
    if (signingInRef.current) return;
    if (!agreedToPrivacy) {
      onToast("Please accept the Privacy Policy, Terms & Copyright before continuing.");
      return;
    }
    manualLogoutRef.current = false;
    signingInRef.current = true;
    setSigningIn(true);
    setAuthDomainError(null);
    try {
      const gUser = await signInWithGooglePopup();
      const res = await authPartyWithGoogle(gUser.idToken, true);
      updateToken(res.sessionToken);
      setProfile(res.profile);
      setRooms(res.rooms || []);
      if (Array.isArray(res.systemMessages)) {
        setSystemMessages(res.systemMessages);
      }
      hydrateNotifClearState(res.profile);
      if (Array.isArray(res.profile.notifications)) {
        const filteredNotifs = filterClientNotifications(res.profile.notifications);
        setNotifications(filteredNotifs);
        setUnreadNotifCount(filteredNotifs.filter((n) => !n.read).length);
      }
      syncProfileForm(res.profile);
      void syncPartyProfileAndFollowsFromFirestore(res.profile, true);
      void refreshNotifications();
      void refreshDmThreads();
      onToast(res.message);
      if (!res.profile.profileCompleted) {
        setShowProfileModal(true);
      }
    } catch (err) {
      if (err instanceof FirebaseUnauthorizedDomainError) {
        setAuthDomainError({ hostname: err.hostname, projectId: err.projectId });
        onToast(`Unauthorized domain: ${err.hostname}`);
      } else {
        onToast(
          err instanceof Error ? err.message : "Google Sign-In was cancelled or failed."
        );
      }
    } finally {
      signingInRef.current = false;
      setSigningIn(false);
    }
  };

  const handleEquipBaggage = async (payload: {
    frameId?: PartyProfileFrameId;
    entryBadgeId?: string;
    chatBubbleId?: string;
    bgId?: PartyRoomTheme;
  }) => {
    if (equippingBaggage) return;
    setEquippingBaggage(true);
    try {
      const res = await equipPartyBaggage(payload, tokenRef.current || undefined);
      setProfile(res.profile);
      applyUserProfileSync(res.profile);
      void syncPartyUserToFirestore(res.profile).catch(() => {});
      onToast(res.message || "Baggage item equipped!");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not equip Baggage item");
    } finally {
      setEquippingBaggage(false);
    }
  };

  const handleLogout = async () => {
    manualLogoutRef.current = true;
    setInRoomSlotMode("closed");
    setInRoomLudoMode("closed");
    setShowWalletModal(false);
    setShowGiftDrawer(false);
    setGiftQueue([]);
    setStickyGiftEvents([]);
    setPendingLudoInvite(null);
    setReactionMatchEvent(null);
    setShowRoomAdminsModal(false);
    setShowLudoModal(false);
    setShowPlatformAdminModal(false);
    setSeatReactions({});
    if (activeRoom) {
      sendWsMessage({ type: "leave_room", roomId: activeRoom.roomId });
      stopVoice();
      setActiveRoom(null);
    }
    try {
      await logoutPartySession(tokenRef.current || undefined);
    } catch {
      // Ignore network hiccup
    }
    await signOutFirebaseGoogle();
    updateToken("");
    // Clear saved mic & notification permission flags ONLY when user explicitly logs out
    clearSavedMicPermission();
    writeSavedNotifGranted(false);
    if (typeof window !== "undefined" && typeof Notification !== "undefined") {
      setBrowserNotifPerm(Notification.permission as "default" | "granted" | "denied");
    }
    setProfile(null);
    setBlacklistedUsers([]);
    setNotifications([]);
    setUnreadNotifCount(0);
    setSystemMessages([]);
    setReadSystemMsgIds([]);
    setDmThreads([]);
    setDmMessages([]);
    setDmActivePartner(null);
    setDmTotalUnread(0);
    onToast("Signed out of Live Party Room.");
  };

  const handleDpFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setDpUploadError("");
    setUploadingDp(true);
    try {
      const compressed = await compressDpImageFile(file);
      setEditDp(compressed);
      onToast("Profile photo ready — tap Save Profile.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not process photo";
      setDpUploadError(msg);
      onToast(msg);
    } finally {
      setUploadingDp(false);
      if (dpFileInputRef.current) {
        dpFileInputRef.current.value = "";
      }
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setProfileSaveError("");

    const cleanName = editName.trim().replace(/\s+/g, " ").slice(0, 42);
    const cleanBio = editBio.trim().slice(0, 140);
    const cleanDob = editDob.trim();

    if (cleanName.length < 2) {
      const msg = "Please enter your Display Name (minimum 2 characters).";
      setProfileSaveError(msg);
      onToast(msg);
      return;
    }
    if (!profile.profileCompleted && !cleanDob) {
      const msg = "Please select your Date of Birth so your age appears on profile.";
      setProfileSaveError(msg);
      onToast(msg);
      return;
    }
    if (cleanDob && calculateAgeFromDob(cleanDob) === null) {
      const msg = "Please enter a valid Date of Birth (minimum age 13 years).";
      setProfileSaveError(msg);
      onToast(msg);
      return;
    }

    const previousProfile = profile;
    const optimisticDp = editDp || profile.dp;
    const optimisticDob = cleanDob || profile.dob || "";
    const optimisticCountry =
      !profile.profileCompleted && editCountry ? editCountry : profile.country;
    const optimisticNowIso = new Date().toISOString();
    const optimisticProfile: PartyUserProfile = {
      ...profile,
      name: cleanName,
      gender: editGender,
      dob: optimisticDob,
      country: optimisticCountry,
      dp: optimisticDp,
      bio: cleanBio,
      profileCompleted: true,
      updatedAtIso: optimisticNowIso,
    };

    profileMutationSeqRef.current += 1;
    latestSavedProfileUpdatedAtRef.current = optimisticNowIso;
    // Reflect immediately across seated avatars, host header & lobby before network finishes
    setProfile(optimisticProfile);
    applyUserProfileSync(optimisticProfile);
    setSavingProfile(true);
    try {
      const res = await updatePartyProfile(
        {
          name: cleanName,
          gender: editGender,
          dob: optimisticDob,
          country: !previousProfile.profileCompleted ? editCountry : undefined,
          dp: optimisticDp,
          bio: cleanBio,
        },
        tokenRef.current || undefined
      );
      const saved = res.profile;
      profileMutationSeqRef.current += 1;
      latestSavedProfileUpdatedAtRef.current = saved.updatedAtIso || new Date().toISOString();
      setProfile(saved);
      syncProfileForm(saved);
      applyUserProfileSync(saved);

      void syncPartyUserToFirestore(saved).catch(() => {});
      setShowProfileModal(false);
      onToast(res.message || "Profile saved!");
    } catch (err) {
      profileMutationSeqRef.current += 1;
      latestSavedProfileUpdatedAtRef.current = previousProfile.updatedAtIso || "";
      setProfile(previousProfile);
      applyUserProfileSync(previousProfile);
      const msg = err instanceof Error ? err.message : "Could not save profile";
      setProfileSaveError(msg);
      onToast(msg);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateRoom = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const isPrivate = roomVisibility === "private";
    const cleanPin = isPrivate ? roomPin.trim() : "";
    if (isPrivate && !/^\d{4,8}$/.test(cleanPin)) {
      onToast("Private Party Room requires a 4–8 digit PIN.");
      return;
    }
    // Unlock speaker playback on room creation; ask Microphone explicitly when user taps Mic / Crown Seat
    // so UI transitions never accidentally dismiss Chrome's native prompt or trigger Chrome's embargo.
    unlockRoomAudio();
    setCreatingRoom(true);
    try {
      const res = await createPartyRoom(
        {
          title: roomTitle.trim() || `${profile.name}'s Royal Lounge`,
          notice: roomNotice.trim(),
          pin: isPrivate ? cleanPin : undefined,
          theme: roomTheme,
          roomMap: "square-grid",
          seatCount: roomSeatCount,
          tags: roomTags.length > 0 ? roomTags : ["Chill"],
        },
        tokenRef.current || undefined
      );
      setRoomVisibilityFilter("all");
      setShowCreateModal(false);
      setRoomPin("");
      onToast(res.message);
      lastRoomFirestoreSyncAtRef.current = Date.now();
      void syncRoomDocToFirestore(res.room).catch(() => {});
      // Immediately join via WebSocket so live voice & chat activate
      sendWsMessage({ type: "join_room", roomId: res.room.roomId });
      setActiveRoom(res.room);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not create Party Room");
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleJoinRoom = (roomId: string, isLocked: boolean, title: string) => {
    if (!profile) return;
    if (!profile.profileCompleted) {
      setShowProfileModal(true);
      onToast("Complete your Party Profile first to enter live rooms.");
      return;
    }
    unlockRoomAudio();
    if (browserNotifPerm === "default") {
      void handleRequestBrowserNotifications({ silentIfAlreadyGranted: true });
    }
    if (isLocked && rooms.find((r) => r.roomId === roomId)?.hostPartyId !== profile.partyId) {
      setPinPromptRoom({ roomId, title });
      setPinInput("");
      return;
    }
    sendWsMessage({ type: "join_room", roomId });
  };

  const handleSubmitPinJoin = (e: FormEvent) => {
    e.preventDefault();
    if (!pinPromptRoom || !pinInput.trim()) return;
    unlockRoomAudio();
    if (browserNotifPerm === "default") {
      void handleRequestBrowserNotifications({ silentIfAlreadyGranted: true });
    }
    const cleanPin = pinInput.trim();
    activeRoomPinRef.current = { roomId: pinPromptRoom.roomId, pin: cleanPin };
    sendWsMessage({
      type: "join_room",
      roomId: pinPromptRoom.roomId,
      pin: cleanPin,
    });
  };

  const handleLeaveRoom = () => {
    activeRoomPinRef.current = null;
    sendWsMessage({ type: "leave_room", roomId: activeRoom?.roomId });
    stopVoice();
    setInRoomSlotMode("closed");
    setInRoomLudoMode("closed");
    setShowGiftDrawer(false);
    setGiftQueue([]);
    setStickyGiftEvents([]);
    setPendingLudoInvite(null);
    setReactionMatchEvent(null);
    setSeatReactions({});
    setStageReactionBursts([]);
    setReactionTargetSeatIdx(null);
    setActiveRoom(null);
    setShowCloseRoomConfirm(false);
    setShowRoomHubSheet(false);
    setShowInviteModal(false);
    setHostSeatMenuTarget(null);
    setShowRoomStyleModal(false);
    setShowRoomAdminsModal(false);
    setShowLudoModal(false);
    setShowReactionsPopover(false);
    setShowViewersModal(false);
    setInspectedUser(null);
    setInspectedSeat(null);
    void loadLobbyState();
  };

  // Guaranteed Room Close: fires BOTH live WebSocket close AND authoritative REST close
  // Immediately closes room across Public & Private lobbies for ALL users in real time!
  const handleEndRoom = async () => {
    if (!activeRoom || closingRoom) return;
    const closedRoomSnapshot = activeRoom;
    const targetRoomId = activeRoom.roomId;
    activeRoomPinRef.current = null;
    setClosingRoom(true);
    setShowCloseRoomConfirm(false);
    setShowRoomHubSheet(false);
    setInRoomSlotMode("closed");
    setInRoomLudoMode("closed");
    setShowGiftDrawer(false);
    setGiftQueue([]);
    setStickyGiftEvents([]);
    setPendingLudoInvite(null);
    setReactionMatchEvent(null);
    setSeatReactions({});
    setStageReactionBursts([]);
    setReactionTargetSeatIdx(null);
    try {
      sendWsMessage({ type: "host_close_room", roomId: targetRoomId });
      const res = await closePartyRoomApi(targetRoomId, tokenRef.current || undefined);
      setRooms(res.rooms || []);
      stopVoice();
      if (closedRoomSnapshot.hostPartyId === profile?.partyId) {
        void syncRoomDocToFirestore({ ...closedRoomSnapshot, isActive: false }).catch(() => {});
      }
      setActiveRoom(null);
      setShowInviteModal(false);
      setHostSeatMenuTarget(null);
      setShowRoomStyleModal(false);
      setShowRoomAdminsModal(false);
      setShowLudoModal(false);
      setShowViewersModal(false);
      setInspectedUser(null);
      setInspectedSeat(null);
      onToast(res.message || "Party Room closed everywhere.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not close Party Room");
    } finally {
      setClosingRoom(false);
    }
  };

  useEffect(() => {
    if (!profile?.partyId) {
      setReadSystemMsgIds([]);
      return;
    }
    try {
      const raw = localStorage.getItem(`UDAN_READ_SYS_MSGS_${profile.partyId}`);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      setReadSystemMsgIds(
        Array.isArray(parsed) ? parsed.map((x) => String(x)).filter(Boolean) : []
      );
    } catch {
      setReadSystemMsgIds([]);
    }
  }, [profile?.partyId]);

  const unreadSystemCount = useMemo(
    () => systemMessages.filter((sm) => !readSystemMsgIds.includes(sm.id)).length,
    [readSystemMsgIds, systemMessages]
  );

  const totalBellUnread = unreadNotifCount + unreadSystemCount;

  const activeWelcomeNotif = useMemo(() => {
    if (
      !profile?.profileCompleted ||
      isTimeRestrictionActive(profile.bannedUntilIso) ||
      showProfileModal ||
      activeRoom
    ) {
      return null;
    }
    return (
      notifications.find(
        (n) =>
          !n.read &&
          n.id.startsWith("NTF-WELCOME-") &&
          n.id !== dismissedWelcomeId
      ) || null
    );
  }, [
    activeRoom,
    dismissedWelcomeId,
    notifications,
    profile?.bannedUntilIso,
    profile?.profileCompleted,
    showProfileModal,
  ]);

  const dismissWelcomeSpotlight = (action?: "rooms" | "baggage") => {
    if (activeWelcomeNotif) {
      const targetId = activeWelcomeNotif.id;
      setDismissedWelcomeId(targetId);
      setNotifications((prev) =>
        prev.map((item) => (item.id === targetId ? { ...item, read: true } : item))
      );
      setUnreadNotifCount((prev) => Math.max(0, prev - 1));
      if (tokenRef.current) {
        void markPartyNotificationsRead(targetId, tokenRef.current)
          .then((r) => {
            const filtered = filterClientNotifications(r.notifications || []);
            setNotifications(filtered);
            setUnreadNotifCount(filtered.filter((n) => !n.read).length);
          })
          .catch(() => {});
      }
    }
    if (action === "rooms") {
      setLobbyTab("rooms");
    } else if (action === "baggage") {
      setLobbyTab("settings");
      setBaggageOpen(true);
    }
  };

  const markAllSystemMessagesRead = useCallback(() => {
    if (!profile?.partyId || systemMessages.length === 0) return;
    const allIds = Array.from(new Set(systemMessages.map((s) => s.id)));
    setReadSystemMsgIds(allIds);
    try {
      localStorage.setItem(`UDAN_READ_SYS_MSGS_${profile.partyId}`, JSON.stringify(allIds));
    } catch {
      // Ignore storage restriction
    }
  }, [profile?.partyId, systemMessages]);

  const handleOpenNotifications = async (preferredTab?: "system" | "activity") => {
    const nextTab: "system" | "activity" =
      preferredTab || (unreadSystemCount > 0 || systemMessages.length > 0 ? "system" : "activity");
    setNotifDrawerTab(nextTab);
    setShowNotifModal(true);
    if (nextTab === "system") {
      markAllSystemMessagesRead();
    }
    // Request browser notification access directly on tap if not yet granted
    if (browserNotifPerm === "default") {
      void handleRequestBrowserNotifications({ silentIfAlreadyGranted: true });
    }
    if (tokenRef.current) {
      void fetchPartySystemMessages(tokenRef.current)
        .then((r) => {
          if (Array.isArray(r.systemMessages)) {
            setSystemMessages(r.systemMessages);
          }
        })
        .catch(() => {});
    }
    if (unreadNotifCount > 0 && tokenRef.current) {
      try {
        const res = await markPartyNotificationsRead(undefined, tokenRef.current);
        const filtered = filterClientNotifications(res.notifications || []);
        setNotifications(filtered);
        setUnreadNotifCount(filtered.filter((n) => !n.read).length);
      } catch {
        // Ignore read receipt error
      }
    }
  };

  const handleToggleFollow = async (targetPartyId: string, currentlyFollowing: boolean) => {
    if (followBusyId === targetPartyId) return;
    // Prompt browser notification permission directly on Follow tap so user gets live alerts
    if (!currentlyFollowing && browserNotifPerm === "default") {
      void handleRequestBrowserNotifications({ silentIfAlreadyGranted: true });
    }
    setFollowBusyId(targetPartyId);
    try {
      const res = await togglePartyFollow(
        targetPartyId,
        currentlyFollowing ? "unfollow" : "follow",
        tokenRef.current || undefined
      );
      setProfile(res.profile);
      if (profile && res.targetUser) {
        void saveFollowEdgeToFirestore(
          res.profile,
          res.targetUser,
          currentlyFollowing ? "unfollow" : "follow",
          res.profile.following || []
        ).catch(() => {});
      }
      setInspectedUser((prev) =>
        prev && prev.partyId === targetPartyId ? res.targetUser : prev
      );
      setFullProfileUser((prev) =>
        prev && prev.partyId === targetPartyId ? res.targetUser : prev
      );
      setConnectionsModal((prev) => {
        if (!prev) return prev;
        const updatedCard = res.targetUser;
        const patchList = (list: PartyPublicUserCard[]) =>
          list.map((item) =>
            item.partyId === targetPartyId ? { ...item, ...updatedCard } : item
          );
        const nextFollowers = patchList(prev.followers);
        const nextFollowing = currentlyFollowing
          ? prev.following.filter((item) => item.partyId !== targetPartyId)
          : prev.following.some((item) => item.partyId === targetPartyId)
            ? patchList(prev.following)
            : [updatedCard, ...prev.following];
        const nextFriends = updatedCard.isFriendWithMe
          ? prev.friends.some((item) => item.partyId === targetPartyId)
            ? patchList(prev.friends)
            : [updatedCard, ...prev.friends]
          : prev.friends.filter((item) => item.partyId !== targetPartyId);
        return {
          ...prev,
          friends: nextFriends,
          followers: nextFollowers,
          following: nextFollowing,
        };
      });
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not update follow status");
    } finally {
      setFollowBusyId(null);
    }
  };

  const handleInviteUserToSeat = (targetPartyId: string, seatIndex?: number) => {
    if (!activeRoom) return;
    setRecentInvitedMap((prev) => ({ ...prev, [targetPartyId]: Date.now() }));
    window.setTimeout(() => {
      setRecentInvitedMap((prev) => {
        if (!prev[targetPartyId]) return prev;
        const next = { ...prev };
        delete next[targetPartyId];
        return next;
      });
    }, 4500);
    sendWsMessage({
      type: "host_invite_seat",
      roomId: activeRoom.roomId,
      targetPartyId,
      ...(seatIndex ? { seatIndex } : {}),
    });
  };

  const handleRespondSeatInvite = async (accept: boolean) => {
    if (!pendingSeatInvite) return;
    const invite = pendingSeatInvite;
    setPendingSeatInvite(null);
    unlockRoomAudio();
    const micBannedNow = Boolean(profile && isTimeRestrictionActive(profile.globalMicBannedUntilIso));
    let micOk = false;
    if (accept && !micBannedNow) {
      micOk = await ensureMicAccessNow("accept_invite", invite.seatIndex);
    } else if (accept && micBannedNow) {
      onToast(
        `Joined seat muted — Admin banned your mic (${formatRemainingRestriction(
          profile?.globalMicBannedUntilIso
        )}).`
      );
    }
    sendWsMessage({
      type: "seat_invite_respond",
      inviteId: invite.inviteId,
      accept,
      ...(accept ? { muted: micBannedNow || !micOk } : {}),
    });
  };

  const handleShareActiveRoom = async () => {
    if (!activeRoom || !profile) return;
    const shareUrl = `${window.location.origin}/?party=${encodeURIComponent(
      activeRoom.roomId
    )}&ref=${encodeURIComponent(profile.partyId)}`;
    const shareText = `Join my TEAM UDAN Live Party Room "${activeRoom.title}"! Crown Seats & Live Voice: ${shareUrl}`;

    let sharedNatively = false;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `${activeRoom.title} · TEAM UDAN Live Party`,
          text: shareText,
          url: shareUrl,
        });
        sharedNatively = true;
      } catch {
        // Fallback to clipboard copy
      }
    }
    if (!sharedNatively) {
      try {
        await navigator.clipboard.writeText(shareUrl);
      } catch {
        // Ignore clipboard failure
      }
    }

    onToast("Party Room invite link copied!");
  };

  const handleCopyInviteLinkOnly = async () => {
    if (!activeRoom || !profile) return;
    const shareUrl = `${window.location.origin}/?party=${encodeURIComponent(
      activeRoom.roomId
    )}&ref=${encodeURIComponent(profile.partyId)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      onToast("Direct Room Invite Link copied! Send it to anyone.");
    } catch {
      onToast(`Room Link: ${shareUrl}`);
    }
  };

  const handleSendChat = (e: FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || !activeRoom) return;
    unlockRoomAudio();
    sendWsMessage({ type: "chat_send", roomId: activeRoom.roomId, text });
    setChatInput("");
    setIsRoomChatFocused(false);
    chatInputRef.current?.blur();
    keyboardChatInputRef.current?.blur();
  };

  const handleInspectUser = async (
    partyId: string,
    fallbackCard?: PartyPublicUserCard | null,
    seat?: PartySeatState | null
  ) => {
    const isSelfInspect = Boolean(
      profile && profile.partyId.toLowerCase() === partyId.toLowerCase()
    );
    if (fallbackCard?.isBanned && !isSelfInspect) {
      onToast("This account is suspended. Profile is unavailable.");
      return;
    }
    if (fallbackCard) {
      setInspectedUser(fallbackCard);
      setInspectedSeat(seat || null);
    }
    try {
      const res = await fetchPartyUserCard(partyId, tokenRef.current || undefined);
      if (res.user.isBanned && !isSelfInspect) {
        setInspectedUser(null);
        setFullProfileUser((prev) =>
          prev && prev.partyId.toLowerCase() === partyId.toLowerCase() ? null : prev
        );
        onToast("This account is suspended. Profile is unavailable.");
        return;
      }
      setInspectedUser(res.user);
      setFullProfileUser((prev) =>
        prev && prev.partyId === res.user.partyId ? res.user : prev
      );
      setInspectedSeat(seat || null);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "";
      const errStatus = (err as { status?: number } | null)?.status;
      if (errStatus === 403 || errMsg.toLowerCase().includes("suspended")) {
        setInspectedUser(null);
        setFullProfileUser((prev) =>
          prev && prev.partyId.toLowerCase() === partyId.toLowerCase() ? null : prev
        );
        onToast("This account is suspended. Profile is unavailable.");
        return;
      }
      if (!fallbackCard) {
        try {
          const fsMatches = await lookupPartyUserInFirestoreById(
            partyId,
            profile?.following || []
          );
          if (fsMatches[0]) {
            if (fsMatches[0].isBanned && !isSelfInspect) {
              onToast("This account is suspended. Profile is unavailable.");
              return;
            }
            setInspectedUser(fsMatches[0]);
            setFullProfileUser((prev) =>
              prev && prev.partyId === fsMatches[0].partyId ? fsMatches[0] : prev
            );
            setInspectedSeat(seat || null);
            return;
          }
          onToast(`Could not load profile card for ${partyId}`);
        } catch {
          onToast(`Could not load profile card for ${partyId}`);
        }
      }
    }
  };

  const handleToggleBlacklist = async (targetPartyId: string, currentlyBlocked: boolean) => {
    try {
      const res = await togglePartyBlacklist(
        targetPartyId,
        currentlyBlocked ? "remove" : "add",
        tokenRef.current || undefined
      );
      setProfile(res.profile);
      void syncPartyUserToFirestore(res.profile).catch(() => {});
      setBlacklistedUsers(res.blacklistedUsers || []);
      setRooms(res.rooms || []);
      setInspectedUser((prev) =>
        prev && prev.partyId === targetPartyId
          ? { ...prev, isBlacklistedByMe: !currentlyBlocked }
          : prev
      );
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not update blacklist");
    }
  };

  const copyMyPartyId = async () => {
    if (!profile) return;
    try {
      await navigator.clipboard.writeText(profile.partyId);
      setCopiedId(true);
      onToast(`Team Party ID ${profile.partyId} copied!`);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      onToast(`Your Team Party ID: ${profile.partyId}`);
    }
  };

  const openReportAccountModal = (target: {
    partyId: string;
    name: string;
    dp: string;
  }) => {
    setReportReason("Abusing / Bad Language");
    setReportCustomReason("");
    setReportDetails("");
    setReportModalTarget({
      reportType: "account",
      targetPartyId: target.partyId,
      targetName: target.name,
      targetDp: target.dp,
    });
  };

  const openReportCommentModal = (msg: PartyChatMessage) => {
    setReportReason("Abusing / Bad Language");
    setReportCustomReason("");
    setReportDetails("");
    setReportModalTarget({
      reportType: "comment",
      targetPartyId: msg.senderPartyId,
      targetName: msg.senderName,
      targetDp: msg.senderDp,
      evidenceMessageId: msg.id,
      evidenceCommentText: msg.text,
      evidenceCommentAtIso: msg.createdAtIso,
      evidenceRoomId: activeRoom?.roomId || msg.roomId,
      evidenceRoomTitle: activeRoom?.title || "Live Party Room",
    });
  };

  const handleSubmitPartyReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!reportModalTarget || submittingReport) return;
    const finalReason =
      reportReason === "Other" ? reportCustomReason.trim() : reportReason.trim();
    if (finalReason.length < 3) {
      onToast("Please select or enter a report reason (minimum 3 characters).");
      return;
    }
    setSubmittingReport(true);
    try {
      const res = await submitPartyReport(
        {
          reportType: reportModalTarget.reportType,
          targetPartyId: reportModalTarget.targetPartyId,
          reason: finalReason,
          details: reportDetails.trim() || undefined,
          evidenceMessageId: reportModalTarget.evidenceMessageId,
          evidenceCommentText: reportModalTarget.evidenceCommentText,
          evidenceCommentAtIso: reportModalTarget.evidenceCommentAtIso,
          evidenceRoomId: reportModalTarget.evidenceRoomId,
          evidenceRoomTitle: reportModalTarget.evidenceRoomTitle,
        },
        tokenRef.current || undefined
      );
      setReportModalTarget(null);
      setReportDetails("");
      setReportCustomReason("");
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not submit report");
    } finally {
      setSubmittingReport(false);
    }
  };

  const isBanned = Boolean(profile && isTimeRestrictionActive(profile.bannedUntilIso));
  const isMicBanned = Boolean(
    profile && isTimeRestrictionActive(profile.globalMicBannedUntilIso)
  );
  const myLevelMeta = useMemo(
    () => calculatePartyLevel(profile?.xp || 0),
    [profile?.xp]
  );
  const myAge = useMemo(
    () => calculateAgeFromDob(profile?.dob || ""),
    [profile?.dob]
  );
  const mySeat = useMemo(
    () => activeRoom?.seats.find((s) => s.occupantPartyId === profile?.partyId) || null,
    [activeRoom, profile?.partyId]
  );
  const amIHost = Boolean(activeRoom && profile && activeRoom.hostPartyId === profile.partyId);
  const amIRoomAdmin = Boolean(
    activeRoom &&
      profile &&
      !amIHost &&
      (activeRoom.roomAdmins || []).some(
        (id) => id.toLowerCase() === profile.partyId.toLowerCase()
      )
  );
  const amIOfficialAdmin = Boolean(
    profile && (profile.isOfficialAdmin || isOfficialPlatformId(profile.partyId))
  );
  const amIPlatformAdmin = Boolean(
    profile && (amIOfficialAdmin || profile.isPlatformAdmin)
  );
  const canManageSeatLocks = amIHost || amIRoomAdmin || amIPlatformAdmin;
  const lockedGuestSeatsCount = useMemo(
    () => (activeRoom ? activeRoom.seats.slice(1).filter((s) => s.isLocked).length : 0),
    [activeRoom]
  );
  const allSeatsLocked = Boolean(
    activeRoom && activeRoom.seats.slice(1).every((s) => s.isLocked)
  );
  const seatRequests = useMemo(() => activeRoom?.seatRequests || [], [activeRoom?.seatRequests]);
  const hasPendingSeatRequest = Boolean(
    profile && seatRequests.some((r) => r.partyId.toLowerCase() === profile.partyId.toLowerCase())
  );
  const hasUnlockedOpenGuestSeat = Boolean(
    activeRoom?.seats.slice(1).some((s) => !s.occupantPartyId && !s.isLocked)
  );
  const activeRoomMap: PartyRoomMap = activeRoom?.roomMap || "square-grid";
  const roomLiveElapsedSec = useMemo(() => {
    if (!activeRoom?.createdAtIso) return 0;
    const startedMs = Date.parse(activeRoom.createdAtIso);
    if (Number.isNaN(startedMs)) return 0;
    return Math.max(0, Math.floor((liveClockNowMs - startedMs) / 1000));
  }, [activeRoom?.createdAtIso, liveClockNowMs]);
  const activeHostSeatMenu = useMemo(() => {
    if (!activeRoom || !canManageSeatLocks || !hostSeatMenuTarget) return null;
    return (
      activeRoom.seats.find(
        (s) => s.seatIndex === hostSeatMenuTarget.seatIndex && !s.occupantPartyId
      ) || null
    );
  }, [activeRoom, canManageSeatLocks, hostSeatMenuTarget]);

  const canIModerateUser = useCallback(
    (targetPartyId: string, targetLevel: number): { allowed: boolean; reason?: string } => {
      if (!activeRoom || !profile || targetPartyId === profile.partyId) {
        return { allowed: false };
      }
      if (targetPartyId === activeRoom.hostPartyId) {
        return { allowed: false, reason: "Room Host cannot be moderated" };
      }
      if (amIHost) return { allowed: true };
      if (amIRoomAdmin) {
        if (myLevelMeta.level > targetLevel) {
          return { allowed: true };
        }
        return {
          allowed: false,
          reason: `Admin needs Lv.${targetLevel + 1}+ (Your Lv.${myLevelMeta.level})`,
        };
      }
      return { allowed: false };
    },
    [activeRoom, amIHost, amIRoomAdmin, myLevelMeta.level, profile]
  );

  const locallyMutedSet = useMemo(
    () => new Set(locallyMutedPartyIds.map((id) => id.toLowerCase())),
    [locallyMutedPartyIds]
  );

  const seatedSpeakers = useMemo(
    () => (activeRoom ? activeRoom.seats.filter((s) => Boolean(s.occupant && s.occupantPartyId)) : []),
    [activeRoom]
  );

  const handleToggleHostSeatMic = useCallback(
    (seat: PartySeatState) => {
      if (!activeRoom || !seat.occupant) return;
      const nextAction = seat.isMutedByHost ? "unmute" : "mute";
      sendWsMessage({
        type: "host_seat_action",
        roomId: activeRoom.roomId,
        seatIndex: seat.seatIndex,
        action: nextAction,
      });
      onToast(
        nextAction === "mute"
          ? `Muted ${seat.occupant.name}'s mic on stage`
          : `Unmuted ${seat.occupant.name}'s mic on stage`
      );
    },
    [activeRoom, onToast, sendWsMessage]
  );

  const handleToggleLocalSpeaker = useCallback(
    (partyId: string, speakerName: string) => {
      unlockRoomAudio();
      const willMute = !locallyMutedSet.has(partyId.toLowerCase());
      toggleLocalSpeakerMute(partyId);
      onToast(
        willMute
          ? `Muted ${speakerName}'s audio for you`
          : `Unmuted ${speakerName}'s audio for you`
      );
    },
    [locallyMutedSet, onToast, toggleLocalSpeakerMute, unlockRoomAudio]
  );

  const myFriendsCount = useMemo(() => {
    if (!profile) return 0;
    const followers = Array.isArray(profile.followers) ? profile.followers : [];
    const followingSet = new Set(
      (Array.isArray(profile.following) ? profile.following : []).map((id) => id.toLowerCase())
    );
    return followers.filter((id) => followingSet.has(id.toLowerCase())).length;
  }, [profile]);

  const handleOpenConnections = useCallback(
    async (
      targetPartyId: string,
      targetName: string,
      tab: "friends" | "followers" | "following"
    ) => {
      // STRICT PRIVACY: Users can ONLY open their own Friends / Followers / Following list!
      if (!profile || targetPartyId.toLowerCase() !== profile.partyId.toLowerCase()) {
        onToastRef.current("Other users' Followers, Following & Friends lists are private.");
        return;
      }
      setConnectionsModal({
        targetPartyId,
        targetName,
        tab,
        loading: true,
        friends: [],
        followers: [],
        following: [],
        search: "",
      });
      try {
        const [res, fsState] = await Promise.all([
          fetchPartyConnections(targetPartyId, tokenRef.current || undefined),
          loadFirestoreFollowState().catch(() => ({
            followingIds: [] as string[],
            followerIds: [] as string[],
            followingCards: [] as PartyPublicUserCard[],
            followerCards: [] as PartyPublicUserCard[],
          })),
        ]);
        const mergeCards = (primary: PartyPublicUserCard[], extra: PartyPublicUserCard[]) => {
          const map = new Map<string, PartyPublicUserCard>();
          for (const item of primary) {
            map.set(item.partyId.toLowerCase(), item);
          }
          for (const item of extra) {
            const k = item.partyId.toLowerCase();
            if (!map.has(k)) map.set(k, item);
          }
          return Array.from(map.values());
        };
        const mergedFollowing = mergeCards(res.following || [], fsState.followingCards);
        const mergedFollowers = mergeCards(res.followers || [], fsState.followerCards);
        const followingIdSet = new Set(mergedFollowing.map((c) => c.partyId.toLowerCase()));
        const serverFriends = res.friends || [];
        const extraFriends = mergedFollowers.filter((c) =>
          followingIdSet.has(c.partyId.toLowerCase())
        );
        const mergedFriends = mergeCards(serverFriends, extraFriends);

        setConnectionsModal((prev) =>
          prev && prev.targetPartyId === targetPartyId
            ? {
                ...prev,
                loading: false,
                friends: mergedFriends,
                followers: mergedFollowers,
                following: mergedFollowing,
              }
            : prev
        );
      } catch (err) {
        onToastRef.current(
          err instanceof Error ? err.message : "Could not load your social list"
        );
        setConnectionsModal(null);
      }
    },
    [profile]
  );

  const handleToggleLockAllSeats = useCallback(
    (lock: boolean) => {
      if (!activeRoom || !canManageSeatLocks) return;
      sendWsMessage({
        type: "host_lock_all_seats",
        roomId: activeRoom.roomId,
        lock,
      });
    },
    [activeRoom, canManageSeatLocks, sendWsMessage]
  );

  const handleToggleSeatLock = useCallback(
    (seatIndex: number, lock: boolean, vacate = false) => {
      if (!activeRoom || !canManageSeatLocks || seatIndex < 1) return;
      sendWsMessage({
        type: "host_seat_action",
        roomId: activeRoom.roomId,
        seatIndex,
        action: lock ? "lock" : "unlock",
        vacate,
      });
      onToast(
        lock
          ? vacate
            ? `Removed speaker & locked Seat #${seatIndex + 1}`
            : `Locked Seat #${seatIndex + 1} — participants blocked`
          : `Unlocked Seat #${seatIndex + 1} — open to participants`
      );
    },
    [activeRoom, canManageSeatLocks, onToast, sendWsMessage]
  );

  const handleToggleRoomAdmin = useCallback(
    (targetPartyId: string, isAdmin: boolean) => {
      if (!activeRoom || !amIHost) return;
      sendWsMessage({
        type: "host_toggle_admin",
        roomId: activeRoom.roomId,
        targetPartyId,
        isAdmin,
      });
    },
    [activeRoom, amIHost, sendWsMessage]
  );

  // Hydrate saved Room Admin profiles (including offline admins) whenever the modal opens
  useEffect(() => {
    if (!showRoomAdminsModal || !activeRoom) return;
    const adminIds = activeRoom.roomAdmins || [];
    if (adminIds.length === 0) return;
    let cancelled = false;
    void Promise.all(
      adminIds.map(async (pid) => {
        const lower = pid.toLowerCase();
        const inRoom =
          activeRoom.viewers.find((v) => v.partyId.toLowerCase() === lower) ||
          activeRoom.seats.find((s) => s.occupant?.partyId.toLowerCase() === lower)?.occupant;
        if (inRoom) return [lower, inRoom] as const;
        try {
          const res = await fetchPartyUserCard(pid, tokenRef.current || undefined);
          return [lower, res.user] as const;
        } catch {
          return null;
        }
      })
    ).then((pairs) => {
      if (cancelled) return;
      const next: Record<string, PartyPublicUserCard> = {};
      for (const pair of pairs) {
        if (pair) next[pair[0]] = pair[1];
      }
      if (Object.keys(next).length > 0) {
        setRoomAdminProfileCache((prev) => ({ ...prev, ...next }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeRoom, showRoomAdminsModal]);

  const handleKickFromRoom = useCallback(
    (targetPartyId: string) => {
      if (!activeRoom) return;
      sendWsMessage({
        type: "room_kick_user",
        roomId: activeRoom.roomId,
        targetPartyId,
      });
    },
    [activeRoom, sendWsMessage]
  );

  const handleUpdateRoomStyle = useCallback(
    (
      nextTheme?: PartyRoomTheme,
      nextMap?: PartyRoomMap,
      nextSeatCount?: PartyRoomSeatCount
    ) => {
      if (!activeRoom || !amIHost) return;
      sendWsMessage({
        type: "host_update_room_style",
        roomId: activeRoom.roomId,
        ...(nextTheme ? { theme: nextTheme } : {}),
        ...(nextMap ? { roomMap: nextMap } : {}),
        ...(nextSeatCount ? { seatCount: nextSeatCount } : {}),
      });
    },
    [activeRoom, amIHost, sendWsMessage]
  );

  const handleClearNotifications = useCallback(
    async (notificationId?: string) => {
      const currentPid = profile?.partyId;
      if (notificationId) {
        dismissedNotifIdsRef.current.add(notificationId);
        persistNotifClearState(currentPid);
        setNotifications((prev) => {
          const next = prev.filter((item) => item.id !== notificationId);
          setUnreadNotifCount(next.filter((n) => !n.read).length);
          return next;
        });
      } else {
        let maxTs = Date.now();
        for (const item of notifications) {
          const t = Date.parse(item.createdAtIso || "");
          if (!Number.isNaN(t) && t > maxTs) maxTs = t;
        }
        clearedNotifsBeforeMsRef.current = Math.max(clearedNotifsBeforeMsRef.current, maxTs + 1);
        persistNotifClearState(currentPid);
        setNotifications([]);
        setUnreadNotifCount(0);
      }
      try {
        const res = await clearPartyNotifications(notificationId, tokenRef.current || undefined);
        if (res.clearedAtIso) {
          const srvMs = Date.parse(res.clearedAtIso);
          if (!Number.isNaN(srvMs) && srvMs > clearedNotifsBeforeMsRef.current) {
            clearedNotifsBeforeMsRef.current = srvMs;
          }
        }
        persistNotifClearState(currentPid);
        const next = filterClientNotifications(res.notifications || []);
        setNotifications(next);
        setUnreadNotifCount(next.filter((n) => !n.read).length);
        if (!notificationId) {
          onToastRef.current("All notifications cleared.");
        }
      } catch (err) {
        onToastRef.current(
          err instanceof Error ? err.message : "Could not clear notifications"
        );
      }
    },
    [filterClientNotifications, notifications, persistNotifClearState, profile?.partyId]
  );

  const handleOpenPmInbox = useCallback(async () => {
    setShowPmModal(true);
    setDmActivePartner(null);
    setDmLoadingThreads(true);
    try {
      const [res, fsDms] = await Promise.all([
        fetchPartyDmThreads(tokenRef.current || undefined),
        loadFirestoreDmsForMe().catch(() => [] as PartyDirectMessage[]),
      ]);
      if (fsDms.length > 0 && tokenRef.current) {
        const syncRes = await syncPartyDmsWithServer(fsDms, tokenRef.current).catch(() => null);
        if (syncRes?.changed) {
          const refreshed = await fetchPartyDmThreads(tokenRef.current || undefined);
          setDmThreads(refreshed.threads || []);
          setDmTotalUnread(refreshed.totalUnread || 0);
          return;
        }
      }
      setDmThreads(res.threads || []);
      setDmTotalUnread(res.totalUnread || 0);
    } catch (err) {
      onToastRef.current(
        err instanceof Error ? err.message : "Could not load private messages"
      );
    } finally {
      setDmLoadingThreads(false);
    }
  }, []);

  const handleOpenPmWithUser = useCallback(
    async (partnerPartyId: string, previewCard?: PartyPublicUserCard) => {
      if (!profile || partnerPartyId.toLowerCase() === profile.partyId.toLowerCase()) {
        return;
      }
      setShowPmModal(true);
      if (previewCard) {
        setDmActivePartner(previewCard);
      }
      setDmLoadingMessages(true);
      try {
        const [res, fsDms] = await Promise.all([
          fetchPartyDmMessages(partnerPartyId, tokenRef.current || undefined),
          loadFirestoreDmsForMe().catch(() => [] as PartyDirectMessage[]),
        ]);
        const serverMsgs = res.messages || [];
        const convId = res.conversationId;
        const fsConvMsgs = fsDms.filter((m) => m.conversationId === convId);
        const mergedById = new Map<string, PartyDirectMessage>();
        for (const m of serverMsgs) {
          mergedById.set(m.id, m);
        }
        const extraFromFs: PartyDirectMessage[] = [];
        for (const fm of fsConvMsgs) {
          const ex = mergedById.get(fm.id);
          if (!ex) {
            extraFromFs.push(fm);
            mergedById.set(fm.id, fm);
          } else if (fm.read && !ex.read) {
            ex.read = true;
          }
        }
        if (extraFromFs.length > 0 && tokenRef.current) {
          void syncPartyDmsWithServer(extraFromFs, tokenRef.current).catch(() => {});
        }
        const meLower = profile.partyId.toLowerCase();
        const unreadForMeInFs = fsConvMsgs
          .filter((m) => m.toPartyId.toLowerCase() === meLower && !m.read)
          .map((m) => m.id);
        const allIncomingReadIds = Array.from(
          new Set([
            ...unreadForMeInFs,
            ...serverMsgs
              .filter((m) => m.toPartyId.toLowerCase() === meLower)
              .map((m) => m.id),
          ])
        );
        if (allIncomingReadIds.length > 0) {
          void markFirestoreDmsRead(allIncomingReadIds).catch(() => {});
        }
        const finalMessages = Array.from(mergedById.values())
          .map((m) =>
            m.toPartyId.toLowerCase() === meLower ? { ...m, read: true } : m
          )
          .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso))
          .slice(-120);

        setDmActivePartner(res.partner);
        setDmMessages(finalMessages);
        setDmTotalUnread(res.totalUnread || 0);
        setDmThreads((prev) =>
          prev.map((t) =>
            t.partner.partyId.toLowerCase() === res.partner.partyId.toLowerCase()
              ? { ...t, unreadCount: 0 }
              : t
          )
        );
      } catch (err) {
        onToastRef.current(
          err instanceof Error ? err.message : "Could not open private chat"
        );
        setDmActivePartner(null);
      } finally {
        setDmLoadingMessages(false);
      }
    },
    [profile]
  );

  const handleSendPm = useCallback(
    async (toPartyId: string, text: string): Promise<boolean> => {
      setDmSending(true);
      try {
        const res = await sendPartyDmMessage(toPartyId, text, tokenRef.current || undefined);
        if (res.message) {
          void syncPartyDmToFirestore(res.message).catch(() => {});
          setDmMessages((prev) =>
            prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
          );
          setDmThreads((prev) => {
            const filtered = prev.filter(
              (t) => t.partner.partyId.toLowerCase() !== res.partner.partyId.toLowerCase()
            );
            return [
              {
                conversationId: res.message.conversationId,
                partner: res.partner,
                lastMessage: res.message,
                unreadCount: 0,
              },
              ...filtered,
            ];
          });
        }
        return true;
      } catch (err) {
        onToastRef.current(err instanceof Error ? err.message : "Failed to send PM");
        return false;
      } finally {
        setDmSending(false);
      }
    },
    []
  );

  const handleClearPm = useCallback(
    async (partnerPartyId: string) => {
      try {
        const res = await clearPartyDmConversation(partnerPartyId, tokenRef.current || undefined);
        if (profile?.partyId) {
          const convId = [
            profile.partyId.trim().toUpperCase(),
            partnerPartyId.trim().toUpperCase(),
          ]
            .sort()
            .join("::");
          void clearFirestoreDmConversation(convId).catch(() => {});
        }
        if (dmActivePartnerRef.current?.partyId.toLowerCase() === partnerPartyId.toLowerCase()) {
          setDmMessages([]);
        }
        setDmTotalUnread(res.totalUnread || 0);
        setDmThreads((prev) =>
          prev.filter((t) => t.partner.partyId.toLowerCase() !== partnerPartyId.toLowerCase())
        );
        onToastRef.current("Private chat cleared.");
      } catch (err) {
        onToastRef.current(err instanceof Error ? err.message : "Could not clear chat");
      }
    },
    [profile?.partyId]
  );

  const handleDeleteSinglePm = useCallback(
    async (messageId: string, partnerPartyId: string) => {
      if (deletingDmId) return;
      setDeletingDmId(messageId);
      try {
        const res = await deletePartyDmMessage(
          messageId,
          partnerPartyId,
          tokenRef.current || undefined
        );
        void deleteFirestoreDm(messageId).catch(() => {});
        setDmMessages((prev) => prev.filter((m) => m.id !== messageId));
        setDmTotalUnread(res.totalUnread || 0);
        setDmThreads((prev) => {
          if (!res.nextLastMessage) {
            return prev.filter(
              (t) =>
                t.conversationId !== res.conversationId &&
                t.partner.partyId.toLowerCase() !== partnerPartyId.toLowerCase()
            );
          }
          return prev.map((t) =>
            t.conversationId === res.conversationId ||
            t.partner.partyId.toLowerCase() === partnerPartyId.toLowerCase()
              ? { ...t, lastMessage: res.nextLastMessage! }
              : t
          );
        });
        onToastRef.current("Message deleted.");
      } catch (err) {
        onToastRef.current(err instanceof Error ? err.message : "Could not delete message");
      } finally {
        setDeletingDmId(null);
      }
    },
    [deletingDmId]
  );

  const handleReactPm = useCallback(
    async (messageId: string, emoji: string) => {
      const myPid = profile?.partyId;
      if (!myPid) return;
      // Optimistic toggle for crisp instant feedback
      setDmMessages((prev) =>
        prev.map((m) => {
          if (m.id !== messageId) return m;
          const nextReactions: Record<string, string> = { ...(m.reactions || {}) };
          if (nextReactions[myPid] === emoji) {
            delete nextReactions[myPid];
          } else {
            nextReactions[myPid] = emoji;
          }
          return {
            ...m,
            reactions: Object.keys(nextReactions).length > 0 ? nextReactions : undefined,
          };
        })
      );
      try {
        const res = await reactToPartyDmMessage(messageId, emoji, tokenRef.current || undefined);
        setDmMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  reactions:
                    res.reactions && Object.keys(res.reactions).length > 0
                      ? res.reactions
                      : undefined,
                }
              : m
          )
        );
      } catch (err) {
        onToastRef.current(err instanceof Error ? err.message : "Could not react to message");
      }
    },
    [profile?.partyId]
  );

  const unseatedViewers = useMemo(() => {
    if (!activeRoom) return [];
    const seatedSet = new Set(
      activeRoom.seats.map((s) => s.occupantPartyId).filter(Boolean) as string[]
    );
    return activeRoom.viewers.filter(
      (v) => v.partyId !== activeRoom.hostPartyId && !seatedSet.has(v.partyId)
    );
  }, [activeRoom]);

  const filteredSearchResults = useMemo(() => {
    return searchResults.filter((u) => {
      if (u.isBanned) return false;
      if (userFilterType === "live" && !u.liveRoomId) return false;
      if (userFilterType === "male" && u.gender !== "male") return false;
      if (userFilterType === "female" && u.gender !== "female") return false;
      if (userCountryFilter !== "ALL" && u.country !== userCountryFilter) return false;
      return true;
    });
  }, [searchResults, userCountryFilter, userFilterType]);

  const publicRooms = useMemo(() => rooms.filter((r) => !r.isLocked), [rooms]);
  const privateRooms = useMemo(() => rooms.filter((r) => r.isLocked), [rooms]);

  const filteredRooms = useMemo(() => {
    const source =
      roomVisibilityFilter === "public"
        ? publicRooms
        : roomVisibilityFilter === "private"
          ? privateRooms
          : rooms;
    const q = roomSearchQuery.trim().toLowerCase();
    const matched = source.filter((r) => {
      if (roomFilterType === "open_seats" && r.seatedCount >= (r.seatCount || 9)) return false;
      if (roomCountryFilter !== "ALL" && r.hostCountry !== roomCountryFilter) return false;
      if (roomTagFilter !== "ALL") {
        const roomTagsList = Array.isArray(r.tags) ? r.tags : [];
        if (!roomTagsList.includes(roomTagFilter)) return false;
      }
      if (q) {
        const tagsStr = Array.isArray(r.tags) ? r.tags.join(" ") : "";
        const hay = `${r.title} ${r.hostName} ${r.hostPartyId} ${r.roomId} ${r.hostCountry} ${tagsStr}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...matched].sort((a, b) => {
      if (roomSortMode === "gifts") {
        const giftDiff = (b.roomContributionCoins || 0) - (a.roomContributionCoins || 0);
        if (giftDiff !== 0) return giftDiff;
      } else if (roomSortMode === "new") {
        const timeDiff = Date.parse(b.createdAtIso || "") - Date.parse(a.createdAtIso || "");
        if (Number.isFinite(timeDiff) && timeDiff !== 0) return timeDiff;
      } else {
        const scoreA = a.trendingScore ?? a.viewerCount * 15 + a.seatedCount * 20 + Math.round((a.roomContributionCoins || 0) / 50);
        const scoreB = b.trendingScore ?? b.viewerCount * 15 + b.seatedCount * 20 + Math.round((b.roomContributionCoins || 0) / 50);
        if (scoreB !== scoreA) return scoreB - scoreA;
      }
      return b.viewerCount - a.viewerCount;
    });
  }, [
    privateRooms,
    publicRooms,
    roomCountryFilter,
    roomFilterType,
    roomSearchQuery,
    roomSortMode,
    roomTagFilter,
    roomVisibilityFilter,
    rooms,
  ]);

  const followedLiveRooms = useMemo(() => {
    const followingSet = new Set(
      (Array.isArray(profile?.following) ? profile.following : []).map((id) => id.toLowerCase())
    );
    if (followingSet.size === 0) return [];
    return rooms.filter(
      (r) =>
        followingSet.has(r.hostPartyId.toLowerCase()) ||
        (!r.isLocked &&
          (r.seatedUsers || []).some((occ) => followingSet.has(occ.partyId.toLowerCase())))
    );
  }, [profile?.following, rooms]);

  const isSplitSlot = Boolean(activeRoom && inRoomSlotMode === "split");
  const isSplitLudo = Boolean(activeRoom && inRoomLudoMode === "split" && !isSplitSlot);
  const isSplitView = isSplitSlot || isSplitLudo;

  // Direct user-gesture Mic Unmute + Instant Browser Permission Request
  const handleToggleMyMic = async () => {
    if (!mySeat || !activeRoom) return;
    unlockRoomAudio();
    if (isMicBanned) {
      onToast(
        `Your mic is banned by Admin (${formatRemainingRestriction(
          profile?.globalMicBannedUntilIso
        )})${profile?.globalMicBanReason ? ` — ${profile.globalMicBanReason}` : ""}.`
      );
      return;
    }
    if (mySeat.isMutedByHost) {
      onToast("Your mic is muted by the Host.");
      return;
    }
    if (mySeat.isSelfMuted) {
      const ok = await ensureMicAccessNow("unmute");
      if (!ok) return;
      sendWsMessage({
        type: "seat_toggle_self_mute",
        roomId: activeRoom.roomId,
        muted: false,
      });
    } else {
      sendWsMessage({
        type: "seat_toggle_self_mute",
        roomId: activeRoom.roomId,
        muted: true,
      });
    }
  };

  // Direct user-gesture Take Seat + Instant Mic Permission Prompt
  const handleTakeSeat = async (seatIndex: number) => {
    if (!activeRoom) return;
    unlockRoomAudio();
    if (isMicBanned) {
      onToast(
        `Mic Banned (${formatRemainingRestriction(
          profile?.globalMicBannedUntilIso
        )}) — seated in muted mode.`
      );
      sendWsMessage({
        type: "seat_take",
        roomId: activeRoom.roomId,
        seatIndex,
        muted: true,
      });
      return;
    }
    const ok = await ensureMicAccessNow("take_seat", seatIndex);
    sendWsMessage({
      type: "seat_take",
      roomId: activeRoom.roomId,
      seatIndex,
      muted: !ok,
    });
  };

  // Retry button inside the Instant Grant Access Modal
  const handleRetryGrantPermissionModal = async () => {
    if (!permissionPromptModal || retryingPermission) return;
    setRetryingPermission(true);
    try {
      if (permissionPromptModal.kind === "mic") {
        const micRes = await requestMicPermission({ silentToast: true });
        if (micRes.ok) {
          const action = permissionPromptModal.pendingAction;
          const seatIdx = permissionPromptModal.seatIndex;
          setPermissionPromptModal(null);
          onToast("Microphone access granted & saved!");
          if (activeRoom && (action === "unmute" || action === "take_seat" || action === "accept_invite")) {
            if (action === "take_seat" && typeof seatIdx === "number") {
              sendWsMessage({
                type: "seat_take",
                roomId: activeRoom.roomId,
                seatIndex: seatIdx,
                muted: false,
              });
            } else {
              sendWsMessage({
                type: "seat_toggle_self_mute",
                roomId: activeRoom.roomId,
                muted: false,
              });
            }
          }
        } else if (micRes.reason === "dismissed") {
          setPermissionPromptModal(null);
          onToast("Tap Mic again and select Allow to speak live.");
        } else {
          setPermissionPromptModal((prev) =>
            prev
              ? {
                  ...prev,
                  blocked: Boolean(micRes.denied),
                  micReason: micRes.reason,
                  reason: micRes.error || prev.reason,
                }
              : null
          );
        }
      } else {
        const granted = await handleRequestBrowserNotifications({
          openModalIfBlocked: true,
        });
        if (granted) {
          setPermissionPromptModal(null);
        }
      }
    } finally {
      setRetryingPermission(false);
    }
  };

  const handleQuickTakeOpenSeat = () => {
    if (!activeRoom) return;
    if (amIHost && !activeRoom.seats[0]?.occupantPartyId) {
      void handleTakeSeat(0);
      return;
    }
    const openSeat = activeRoom.seats.find(
      (s) => s.seatIndex >= 1 && !s.occupantPartyId && !s.isLocked
    );
    if (!openSeat) {
      if (hasPendingSeatRequest) {
        sendWsMessage({ type: "seat_request_cancel", roomId: activeRoom.roomId });
      } else {
        sendWsMessage({ type: "seat_request_send", roomId: activeRoom.roomId });
      }
      return;
    }
    void handleTakeSeat(openSeat.seatIndex);
  };

  const renderCrownSeat = (
    seat: PartySeatState,
    isHostThrone = false,
    compact = false,
    _square = false
  ) => {
    const occ = seat.occupant;
    const isMe = Boolean(occ && profile && occ.partyId === profile.partyId);
    const isOccAdmin = Boolean(
      occ &&
        activeRoom &&
        (activeRoom.roomAdmins || []).some(
          (id) => id.toLowerCase() === occ.partyId.toLowerCase()
        )
    );
    const isOccOfficial = Boolean(
      occ && (occ.isOfficialAdmin || isOfficialPlatformId(occ.partyId))
    );
    const effectivelyMuted = seat.isSelfMuted || seat.isMutedByHost;
    const isLocallyMuted = Boolean(occ && !isMe && locallyMutedSet.has(occ.partyId.toLowerCase()));
    const canModerateSeatMic = Boolean(
      occ &&
        !isMe &&
        activeRoom &&
        occ.partyId !== activeRoom.hostPartyId &&
        canIModerateUser(occ.partyId, calculatePartyLevel(Number(occ.xp ?? 0) || 0).level).allowed
    );
    const isVoiceActive = Boolean(
      occ && !effectivelyMuted && (seat.isSpeaking || (isMe && isMicSpeakingLocal))
    );
    const seatRx = seatReactions[seat.seatIndex];
    const seatRxSpec = seatRx
      ? PARTY_SEAT_REACTIONS.find((r) => r.id === seatRx.reactionId)
      : undefined;
    const rxAnimClass = seatRx
      ? seatRxSpec?.effectStyle === "kiss"
        ? "tp-seat-react-kiss"
        : seatRxSpec?.effectStyle === "wave"
          ? "tp-seat-react-wave"
          : seatRxSpec?.effectStyle === "crown"
            ? "tp-seat-react-crown"
            : "tp-seat-react-pop"
      : "";
    const displaySeatNumber = seat.seatIndex + 1;

    const handleTapSeat = () => {
      unlockRoomAudio();
      if (occ) {
        void handleInspectUser(occ.partyId, occ, seat);
        return;
      }
      if (isHostThrone) {
        if (amIHost) {
          void handleTakeSeat(0);
        } else {
          onToast("Host Throne is reserved for the Room Host.");
        }
        return;
      }
      if (canManageSeatLocks) {
        setHostSeatMenuTarget(seat);
        return;
      }
      if (seat.isLocked) {
        if (!activeRoom) return;
        if (hasPendingSeatRequest) {
          sendWsMessage({ type: "seat_request_cancel", roomId: activeRoom.roomId });
        } else {
          sendWsMessage({
            type: "seat_request_send",
            roomId: activeRoom.roomId,
            seatIndex: seat.seatIndex,
          });
        }
        return;
      }
      void handleTakeSeat(seat.seatIndex);
    };

    const handleTapSeatMicControl = (e: MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      unlockRoomAudio();
      if (!occ) return;
      if (isMe) {
        void handleToggleMyMic();
        return;
      }
      if (canModerateSeatMic) {
        handleToggleHostSeatMic(seat);
      }
    };

    const emptyOrbClass = isHostThrone
      ? compact
        ? "h-[50px] w-[50px] min-[390px]:h-[54px] min-[390px]:w-[54px] sm:h-[60px] sm:w-[60px]"
        : "h-[60px] w-[60px] min-[390px]:h-[66px] min-[390px]:w-[66px] sm:h-[76px] sm:w-[76px]"
      : compact
        ? "h-[41px] w-[41px] min-[390px]:h-[45px] min-[390px]:w-[45px] sm:h-[51px] sm:w-[51px]"
        : "h-[50px] w-[50px] min-[390px]:h-[54px] min-[390px]:w-[54px] sm:h-[60px] sm:w-[60px]";

    const micBadgeToneClass = effectivelyMuted
      ? "border-white/60 bg-black/85 text-rose-400"
      : isVoiceActive
        ? "tp-mic-live border-emerald-200 bg-emerald-500 text-white shadow-[0_0_12px_rgba(52,211,153,0.95)]"
        : "border-white/40 bg-emerald-600/90 text-white";

    const micBadgeTitle = isMe
      ? isMicBanned
        ? "Mic Banned by Admin"
        : seat.isMutedByHost
          ? "Muted by Host / Admin"
          : seat.isSelfMuted
            ? "Tap to Unmute Your Mic"
            : "Tap to Mute Your Mic"
      : canModerateSeatMic
        ? seat.isMutedByHost
          ? `Tap to Unmute ${occ?.name || "Speaker"}'s Mic`
          : `Tap to Mute ${occ?.name || "Speaker"}'s Mic`
        : seat.isMutedByHost
          ? "Muted by Host / Admin"
          : seat.isSelfMuted
            ? "Mic Muted"
            : isVoiceActive
              ? "Speaking Live"
              : "Mic On";

    const micBadgeInner = effectivelyMuted ? (
      <MicOff className="h-2 w-2 sm:h-2.5 sm:w-2.5" />
    ) : (
      <Mic className="h-2 w-2 sm:h-2.5 sm:w-2.5" />
    );

    return (
      <div key={seat.seatIndex} className="flex flex-col items-center">
        <div
          className={`group relative flex flex-col items-center justify-center ${
            isHostThrone
              ? "px-1 py-0.5"
              : compact
                ? "w-full max-w-[66px] py-0.5 min-[390px]:max-w-[74px] sm:max-w-[86px]"
                : "w-full max-w-[88px] py-0.5 min-[390px]:max-w-[98px] sm:max-w-[112px]"
          }`}
        >
          {/* Orb Container: Avatar Button + Sibling Interactive Mic Control Badge */}
          <div className="relative flex items-center justify-center">
            <button
              type="button"
              onClick={handleTapSeat}
              className="relative flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full transition-transform duration-150 ease-out active:scale-92"
              aria-label={
                occ
                  ? `${occ.name}, Seat ${displaySeatNumber}`
                  : isHostThrone
                    ? "Host Throne"
                    : seat.isLocked
                      ? `Locked Seat ${displaySeatNumber}`
                      : `Seat ${displaySeatNumber}`
              }
              title={
                !occ && !isHostThrone && seat.isLocked
                  ? canManageSeatLocks
                    ? `Seat #${displaySeatNumber} Locked — Tap to Unlock`
                    : `Seat #${displaySeatNumber} Locked — Participants cannot take`
                  : undefined
              }
            >
              {/* Seat Avatar / Poppo Frosted Crown-Chair Orb Container */}
              <div
                data-seat-dp-idx={seat.seatIndex}
                className="relative z-10 flex items-center justify-center"
              >
                {/* Subtle Ambient Glowing Pulse Behind Every Occupied Seat */}
                {occ && (
                  <span
                    aria-hidden="true"
                    className="tp-seat-occupied-glow pointer-events-none absolute -inset-2 rounded-full blur-[5px]"
                    style={{
                      background: isVoiceActive
                        ? "radial-gradient(circle, rgba(52,211,153,0.48) 0%, rgba(253,224,71,0.18) 55%, transparent 76%)"
                        : isHostThrone || isOccOfficial
                          ? "radial-gradient(circle, rgba(253,224,71,0.42) 0%, rgba(217,119,6,0.14) 55%, transparent 76%)"
                          : effectivelyMuted
                            ? "radial-gradient(circle, rgba(244,63,94,0.22) 0%, rgba(190,18,60,0.06) 55%, transparent 76%)"
                            : "radial-gradient(circle, rgba(251,191,36,0.32) 0%, rgba(245,158,11,0.1) 55%, transparent 76%)",
                    }}
                  />
                )}

                {isVoiceActive && occ && (
                  <>
                    <span className="tp-voice-wave-1 pointer-events-none absolute -inset-1 rounded-full border-2 border-emerald-400/85" />
                    <span className="tp-voice-wave-2 pointer-events-none absolute -inset-1 rounded-full border border-[#FDE047]/75" />
                    <span className="tp-voice-wave-3 pointer-events-none absolute -inset-1 rounded-full border border-emerald-300/65" />
                    <span className="pointer-events-none absolute -inset-0.5 rounded-full ring-2 ring-emerald-400/95 shadow-[0_0_20px_rgba(52,211,153,0.9)]" />
                  </>
                )}

                {occ ? (
                  <div
                    key={occ.partyId}
                    data-party-avatar-id={occ.partyId}
                    className={`tp-seat-enter transition-transform duration-200 ease-out ${
                      isVoiceActive ? "scale-[1.04]" : "group-hover:scale-[1.03]"
                    }`}
                  >
                    <PartyAvatar
                      dp={isMe && profile?.dp ? profile.dp : occ.dp}
                      name={isMe && profile?.name ? profile.name : occ.name}
                      level={isMe && profile?.level ? profile.level : occ.level}
                      frameId={isMe ? profile?.equippedFrameId : occ.equippedFrameId}
                      showFrame
                      size={isHostThrone ? (compact ? "seat-md" : "seat-lg") : compact ? "seat-sm" : "seat-md"}
                    />
                  </div>
                ) : (
                  <div
                    className={`flex items-center justify-center rounded-full border backdrop-blur-md transition-all duration-200 ease-out ${emptyOrbClass} ${
                      seat.isLocked
                        ? "border-rose-300/45 bg-black/45 text-rose-200 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_4px_12px_rgba(0,0,0,0.35)]"
                        : isHostThrone
                          ? "border-[#FDE047]/45 bg-[#2B101B]/55 text-[#FEF08A] shadow-[inset_0_1px_1px_rgba(254,240,138,0.4),0_4px_16px_rgba(0,0,0,0.35)] group-hover:scale-[1.04] group-hover:border-[#FDE047]/80 group-hover:bg-[#3A1624]/65"
                          : "border-white/25 bg-white/14 text-[#F8F1E3] shadow-[inset_0_1px_1px_rgba(255,255,255,0.36),0_4px_14px_rgba(0,0,0,0.28)] group-hover:scale-[1.04] group-hover:border-[#FDE047]/65 group-hover:bg-white/22"
                    }`}
                  >
                    {seat.isLocked ? (
                      <Lock className={compact ? "h-3.5 w-3.5" : "h-4.5 w-4.5"} />
                    ) : (
                      /* Authentic Poppo-Style Crowned Royal Armchair / Sofa Icon */
                      <svg
                        viewBox="0 0 28 24"
                        fill="none"
                        aria-hidden="true"
                        className={`tp-chair-sheen ${
                          isHostThrone
                            ? compact
                              ? "h-5 w-5"
                              : "h-6 w-6 sm:h-7 sm:w-7"
                            : compact
                              ? "h-4 w-4 sm:h-4.5 sm:w-4.5"
                              : "h-5 w-5 sm:h-6 sm:w-6"
                        }`}
                      >
                        <path
                          d="M5.5 11.5V7.8C5.5 5.6 7.3 4 9.5 4H10.6L14 1.6L17.4 4H18.5C20.7 4 22.5 5.6 22.5 7.8V11.5"
                          fill={isHostThrone ? "#FEF08A" : "#FAF3E6"}
                          fillOpacity="0.92"
                        />
                        <rect
                          x="3"
                          y="10.2"
                          width="3.6"
                          height="7.8"
                          rx="1.8"
                          fill={isHostThrone ? "#FDE68A" : "#FDF8EF"}
                        />
                        <rect
                          x="21.4"
                          y="10.2"
                          width="3.6"
                          height="7.8"
                          rx="1.8"
                          fill={isHostThrone ? "#FDE68A" : "#FDF8EF"}
                        />
                        <rect
                          x="6.2"
                          y="12.2"
                          width="15.6"
                          height="5.8"
                          rx="1.6"
                          fill={isHostThrone ? "#FCD34D" : "#EFE3CC"}
                        />
                        <path
                          d="M7.2 18.2V20.6M20.8 18.2V20.6"
                          stroke={isHostThrone ? "#FEF08A" : "#FAF3E6"}
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    )}
                  </div>
                )}

                {/* Animated Emoji Reaction Directly Inside the Circular Seat DP */}
                {seatRx && (
                  <div
                    key={seatRx.id}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center rounded-full"
                  >
                    <div
                      style={{
                        borderColor: seatRx.accentHex,
                        boxShadow: `0 0 24px ${seatRx.accentHex}, inset 0 0 14px ${seatRx.accentHex}75`,
                        background: `radial-gradient(circle, rgba(22,7,14,0.88) 38%, ${seatRx.accentHex}90 100%)`,
                      }}
                      className={`relative flex h-full w-full items-center justify-center rounded-full border-2 p-0.5 ${rxAnimClass}`}
                    >
                      <PartyReactionGraphic reactionId={seatRx.reactionId} size="fill" />
                      {seatRx.shortTag && (
                        <span
                          style={{
                            borderColor: seatRx.accentHex,
                            color: seatRx.secondaryHex,
                          }}
                          className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-md border bg-[#1B0810]/95 px-1.5 py-0.5 text-[7.5px] leading-none font-black tracking-wide whitespace-nowrap uppercase shadow-md"
                        >
                          {seatRx.shortTag}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Invite-Only Lock Indicator on Occupied Locked Seat */}
                {occ && seat.isLocked && !isHostThrone && (
                  <span
                    className="absolute -top-0.5 -left-0.5 z-20 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-amber-300/60 bg-black/80 text-[#FDE047] shadow-sm sm:h-4 sm:w-4"
                    title="Locked Seat (Invite-Only)"
                  >
                    <Lock className="h-2 w-2 sm:h-2.5 sm:w-2.5" />
                  </span>
                )}

                {/* Room Admin Shield Dot */}
                {occ && isOccAdmin && !isHostThrone && (
                  <span
                    className="absolute -top-0.5 -right-0.5 z-20 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-cyan-200/80 bg-cyan-700 text-white shadow-sm sm:h-4 sm:w-4"
                    title="Room Admin"
                  >
                    <ShieldCheck className="h-2 w-2 sm:h-2.5 sm:w-2.5" />
                  </span>
                )}

                {/* Official 501001 Crown Dot */}
                {occ && isOccOfficial && (
                  <span
                    className="absolute -top-0.5 -left-0.5 z-20 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#FEF08A] bg-gradient-to-br from-[#FDE047] to-[#D97706] text-[#1E0B0E] shadow-sm sm:h-4 sm:w-4"
                    title="Official Platform Admin (501001)"
                  >
                    <Crown className="h-2 w-2 sm:h-2.5 sm:w-2.5" />
                  </span>
                )}

                {/* Local Personal Speaker Audio Muted Badge (bottom-left) */}
                {occ && !isMe && isLocallyMuted && (
                  <span
                    className="absolute -bottom-0.5 -left-0.5 z-20 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-violet-200/80 bg-violet-700 text-white shadow-sm sm:h-4 sm:w-4"
                    title="Audio Muted for You"
                  >
                    <VolumeX className="h-2 w-2 sm:h-2.5 sm:w-2.5" />
                  </span>
                )}

                {/* Single 5-Band Audio Frequency Equalizer Visualizer Beside Speaking Seat */}
                {isVoiceActive && occ && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-[34%] -right-4 z-25 flex h-5 -translate-y-1/2 items-end gap-[1.5px] rounded-full border border-emerald-400/55 bg-black/75 px-1.5 py-0.5 shadow-[0_0_12px_rgba(52,211,153,0.65)] backdrop-blur-xs sm:-right-5 sm:h-5.5"
                  >
                    {isMe ? (
                      localVoiceBands.slice(0, 5).map((band, bandIdx) => (
                        <span
                          key={bandIdx}
                          className="w-[2px] rounded-full bg-gradient-to-t from-emerald-400 via-teal-300 to-[#FEF08A] transition-[height] duration-100"
                          style={{
                            height: `${Math.round(24 + Math.max(0.15, Math.min(1, band)) * 76)}%`,
                          }}
                        />
                      ))
                    ) : (
                      <>
                        <span className="tp-eq-bar-1 h-full w-[2px] rounded-full bg-gradient-to-t from-emerald-400 to-[#FEF08A]" />
                        <span className="tp-eq-bar-2 h-full w-[2px] rounded-full bg-gradient-to-t from-emerald-400 to-[#FEF08A]" />
                        <span className="tp-eq-bar-3 h-full w-[2px] rounded-full bg-gradient-to-t from-emerald-300 to-white" />
                        <span className="tp-eq-bar-4 h-full w-[2px] rounded-full bg-gradient-to-t from-emerald-400 to-[#FEF08A]" />
                        <span className="tp-eq-bar-5 h-full w-[2px] rounded-full bg-gradient-to-t from-emerald-400 to-[#FEF08A]" />
                      </>
                    )}
                  </div>
                )}
              </div>
            </button>

            {/* Individual Mic Control Badge — Directly Interactive for Self & Host/Room Admin Moderators */}
            {occ &&
              (isMe || canModerateSeatMic ? (
                <button
                  type="button"
                  onClick={handleTapSeatMicControl}
                  title={micBadgeTitle}
                  aria-label={micBadgeTitle}
                  className={`absolute right-0 bottom-0 z-25 flex items-center justify-center rounded-full border shadow-md transition-transform before:absolute before:-inset-1.5 before:content-[''] hover:scale-110 active:scale-95 ${
                    compact ? "h-4 w-4 sm:h-4.5 sm:w-4.5" : "h-4.5 w-4.5 sm:h-5 sm:w-5"
                  } ${micBadgeToneClass} ring-1 ring-white/40`}
                >
                  {micBadgeInner}
                </button>
              ) : (
                <span
                  className={`pointer-events-none absolute right-0 bottom-0 z-20 flex items-center justify-center rounded-full border shadow-sm transition-colors ${
                    compact ? "h-3.5 w-3.5 sm:h-4 sm:w-4" : "h-4 w-4 sm:h-4.5 sm:w-4.5"
                  } ${micBadgeToneClass}`}
                  title={micBadgeTitle}
                >
                  {micBadgeInner}
                </span>
              ))}
          </div>

          {/* Plain Name Only When Occupied; Clean Empty Chair Without Numbering */}
          {occ ? (
            <button
              type="button"
              onClick={handleTapSeat}
              className={`relative z-10 mt-1 flex items-center justify-center gap-0.5 text-center ${
                compact
                  ? "max-w-[66px] min-[390px]:max-w-[76px] sm:max-w-[92px]"
                  : "max-w-[92px] min-[390px]:max-w-[104px] sm:max-w-[120px]"
              }`}
            >
              <p className="truncate text-[10px] leading-tight font-semibold tracking-tight text-[#FFFDF9] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] min-[390px]:text-[10.5px] sm:text-[11px]">
                {occ.name}
              </p>
              <PartyVerifiedVBadge
                badge={occ.verifiedBadge}
                size="xs"
                showTag={false}
                variant="dark"
              />
            </button>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <div
      style={
        activeRoom && lockedRoomHeightPx
          ? { height: `${lockedRoomHeightPx}px` }
          : undefined
      }
      className="fixed inset-x-0 top-0 z-[120] flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#12070C] text-[#FFFDF8]"
    >
      {/* ================================================================= */}
      {/* FULL-SCREEN PRO AUDIO PARTY ROOM STAGE (WHEN INSIDE A ROOM)       */}
      {/* ================================================================= */}
      {activeRoom && profile ? (
        <div
          onClick={unlockRoomAudio}
          className="relative flex h-full w-screen flex-col overflow-hidden"
        >
          {/* Bespoke Royal Palace Full-Bleed Theme Background */}
          <img
            src={THEME_BG_IMAGES[activeRoom.theme] || royalCrownPartyBg}
            alt="Royal Party Room Stage"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-500"
          />
          <div
            className={`pointer-events-none absolute inset-0 bg-gradient-to-b ${
              THEME_OVERLAY_CLASSES[activeRoom.theme] || THEME_OVERLAY_CLASSES["vanijya-crown"]
            }`}
          />

          {/* SLIM PRO AUDIO TOP HEADER: Host Capsule + Incoming Audience Avatars/Count + Direct Close (X) */}
          <header
            className={`relative z-30 flex shrink-0 items-center justify-between gap-1.5 border-b border-[#E2B257]/20 bg-black/45 backdrop-blur-md min-[390px]:gap-2 ${
              isSplitView ? "h-12 px-2 min-[390px]:px-2.5 sm:px-4" : "h-13 px-2 min-[390px]:h-14 min-[390px]:px-2.5 sm:px-4"
            }`}
          >
            <div className="flex min-w-0 items-center gap-1 min-[390px]:gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={handleLeaveRoom}
                className={`flex shrink-0 items-center justify-center rounded-xl border border-white/15 bg-black/40 text-amber-100 hover:bg-white/10 ${
                  isSplitView ? "h-8 w-8" : "h-8 w-8 min-[390px]:h-9 min-[390px]:w-9"
                }`}
                title="Leave Party Room"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>

              {/* Clickable Host Capsule (DP + Title + Live Clock & ID) */}
              <button
                type="button"
                data-party-host-avatar={activeRoom.hostPartyId}
                onClick={() => {
                  const hostSeat = activeRoom.seats[0]?.occupant;
                  void handleInspectUser(activeRoom.hostPartyId, hostSeat || undefined);
                }}
                className="flex min-w-0 items-center gap-1.5 rounded-full border border-white/15 bg-black/40 py-0.5 pr-2 pl-1 text-left hover:bg-white/10 min-[390px]:gap-2 min-[390px]:pr-2.5"
              >
                <PartyAvatar
                  dp={
                    amIHost && profile?.dp
                      ? profile.dp
                      : activeRoom.seats[0]?.occupant?.dp || activeRoom.hostDp
                  }
                  name={
                    amIHost && profile?.name
                      ? profile.name
                      : activeRoom.seats[0]?.occupant?.name || activeRoom.hostName
                  }
                  level={
                    amIHost && profile?.level
                      ? profile.level
                      : activeRoom.seats[0]?.occupant?.level || activeRoom.hostLevel
                  }
                  frameId={
                    amIHost
                      ? profile?.equippedFrameId
                      : activeRoom.seats[0]?.occupant?.equippedFrameId
                  }
                  showFrame
                  size="xs"
                />
                <div className="min-w-0 leading-tight">
                  <div className="flex items-center gap-1">
                    {activeRoom.isLocked && (
                      <Lock className="h-3 w-3 shrink-0 text-[#FDE047]" />
                    )}
                    <h1 className="font-display max-w-[92px] truncate text-[11px] font-extrabold text-white min-[390px]:max-w-[125px] min-[390px]:text-xs sm:max-w-[200px] sm:text-sm">
                      {activeRoom.title}
                    </h1>
                  </div>
                  <p className="font-mono-tabular flex items-center gap-1 truncate text-[9px] font-bold text-amber-100/80 min-[390px]:text-[9.5px]">
                    <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-emerald-400" />
                    <span>{formatElapsedClock(roomLiveElapsedSec)}</span>
                    <span className="text-white/35">·</span>
                    <span className="truncate">ID:{activeRoom.roomId}</span>
                  </p>
                </div>
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 min-[390px]:gap-2">
              {isSplitView && mySeat && (
                <button
                  type="button"
                  disabled={mySeat.isMutedByHost || isMicBanned}
                  onClick={() => void handleToggleMyMic()}
                  className={`inline-flex h-8 items-center gap-1 rounded-xl px-2 text-[10px] font-extrabold text-white transition-colors disabled:opacity-50 ${
                    mySeat.isSelfMuted || mySeat.isMutedByHost || isMicBanned
                      ? "bg-rose-600 hover:bg-rose-500"
                      : isMicSpeakingLocal || mySeat.isSpeaking
                        ? "animate-pulse bg-emerald-500 ring-1 ring-emerald-200"
                        : "border border-amber-300/45 bg-slate-800/90 text-amber-100 hover:bg-slate-700"
                  }`}
                  title={
                    isMicBanned
                      ? "Mic Banned by Admin"
                      : mySeat.isSelfMuted
                        ? "Unmute Live Mic"
                        : "Mute Live Mic"
                  }
                >
                  {mySeat.isSelfMuted || mySeat.isMutedByHost || isMicBanned ? (
                    <MicOff className="h-3.5 w-3.5" />
                  ) : (
                    <Mic className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {isMicBanned
                      ? "Mic Ban"
                      : mySeat.isSelfMuted || mySeat.isMutedByHost
                        ? "Muted"
                        : isMicSpeakingLocal || mySeat.isSpeaking
                          ? "Speaking"
                          : "Mic"}
                  </span>
                </button>
              )}

              {/* Room Top Gifters & Contribution Counter Pill */}
              <button
                type="button"
                onClick={() => setShowContributorsModal(true)}
                className={`inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-black/50 px-2 text-[11px] font-extrabold text-[#FDE68A] hover:bg-white/15 ${
                  isSplitView ? "h-8" : "h-8 min-[390px]:h-9"
                }`}
                title="Top Room Gifters"
              >
                <Trophy className="h-3.5 w-3.5 text-[#FDE047]" />
                <span className="font-mono-tabular">
                  {(activeRoom.roomContributionCoins || 0) >= 1000
                    ? `${((activeRoom.roomContributionCoins || 0) / 1000).toFixed(1)}K`
                    : (activeRoom.roomContributionCoins || 0).toLocaleString("en-IN")}
                </span>
              </button>

              {/* Incoming Live Audience Avatars + Count Pill (Opens Bottom-to-Top Audience Sheet) */}
              <button
                type="button"
                onClick={() => setShowViewersModal(true)}
                className={`inline-flex items-center gap-1.5 rounded-full border border-[#E2B257]/35 bg-black/50 pr-2.5 pl-1.5 text-xs font-bold text-amber-100 hover:bg-white/15 ${
                  isSplitView ? "h-8" : "h-8 min-[390px]:h-9"
                }`}
                title="View Room Audience"
              >
                {activeRoom.viewers.length > 0 ? (
                  <div className="flex items-center -space-x-1.5">
                    {activeRoom.viewers.slice(0, 4).map((v, idx) => (
                      <div
                        key={v.partyId}
                        className={`relative rounded-full ring-1 ring-black/60 ${
                          idx >= 2 ? "hidden min-[390px]:block" : ""
                        }`}
                        style={{ zIndex: 4 - idx }}
                      >
                        <PartyAvatar
                          dp={v.dp}
                          name={v.name}
                          level={v.level}
                          frameId={v.equippedFrameId}
                          showFrame={idx === 0 && v.level >= 5}
                          size="xs"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <Users className="h-3.5 w-3.5 text-[#FDE047]" />
                )}
                <span className="font-mono-tabular px-0.5 text-[11px] font-extrabold text-white">
                  {activeRoom.viewerCount}
                </span>
              </button>

              {/* Direct Room Quit / Broadcast Close (X) Button for All Room Users */}
              <button
                type="button"
                disabled={amIHost && closingRoom}
                onClick={() => {
                  if (amIHost) {
                    setShowCloseRoomConfirm(true);
                  } else {
                    handleLeaveRoom();
                  }
                }}
                className={`flex shrink-0 items-center justify-center rounded-full border border-white/30 bg-black/50 text-white shadow-sm transition-colors hover:border-rose-400/70 hover:bg-rose-600 disabled:opacity-60 ${
                  isSplitView ? "h-9 w-9" : "h-10 w-10 min-[390px]:h-11 min-[390px]:w-11"
                }`}
                aria-label={amIHost ? "Close Live Room" : "Quit Room"}
                title={amIHost ? "Close Live Room" : "Quit Room"}
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
          </header>

          {/* ROOM ANNOUNCEMENT MARQUEE TICKER */}
          {activeRoom.roomAnnouncement && (
            <div className="relative z-20 flex h-7 shrink-0 items-center gap-2 border-b border-amber-300/20 bg-black/55 px-3 text-[11px] font-semibold text-amber-100 backdrop-blur-sm">
              <Megaphone className="h-3.5 w-3.5 shrink-0 text-[#FDE047]" />
              <div className="min-w-0 flex-1 overflow-hidden whitespace-nowrap">
                <span className="tp-marquee-track">{activeRoom.roomAnnouncement}</span>
              </div>
              {canManageSeatLocks && (
                <button
                  type="button"
                  onClick={() => {
                    setAnnouncementDraft(activeRoom.roomAnnouncement || "");
                    setShowRoomStyleModal(true);
                  }}
                  className="shrink-0 text-[10px] font-extrabold text-amber-300 hover:underline"
                >
                  Edit
                </button>
              )}
            </div>
          )}

          {/* MAIN AUDIO STAGE + CHAT OR HALF-SCREEN 3D SLOT / LUDO SPLIT VIEW */}
          <div
            className={`relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden ${
              isSplitView ? "" : "lg:grid lg:grid-cols-12"
            }`}
          >
            {/* CROWN STAGE: Clean Pro-Live Host Throne + Golden Crown Seats (Zero Side Clutter) */}
            <div
              ref={stageContainerRef}
              className={
                isSplitView
                  ? "relative flex h-[33dvh] min-h-[168px] shrink-0 flex-col items-center justify-center overflow-hidden px-2 py-1 sm:h-[36dvh]"
                  : "relative flex shrink-0 flex-col items-center justify-center px-2 pt-1.5 pb-1 min-[390px]:px-3 sm:px-6 lg:col-span-7 lg:h-full lg:border-r lg:border-[#E2B257]/18 lg:py-4"
              }
            >
              {/* DP-to-DP Custom SVG Stage Reaction Flight & Shockwave Layer + 2-3 Seat Match Overlay */}
              <PartyStageReactionLayer
                stageRef={stageContainerRef}
                bursts={stageReactionBursts}
              />
              <PartyReactionMatchOverlay matchEvent={reactionMatchEvent} />

              {/* Lower-Half Vehicle-Only Room Entry Animation (Never Covers Host Seat) */}
              <AnimatePresence>
                {!isSplitView && entryBanner && (
                  <motion.div
                    key={entryBanner.id}
                    initial={{ opacity: 0, x: "-65vw", scale: 0.92 }}
                    animate={{
                      opacity: [0, 1, 1, 1, 0],
                      x: ["-65vw", "-4vw", "0vw", "6vw", "70vw"],
                      scale: [0.92, 1.04, 1.06, 1.02, 0.95],
                    }}
                    exit={{ opacity: 0, x: "75vw" }}
                    transition={{
                      duration: 3.75,
                      times: [0, 0.18, 0.5, 0.82, 1],
                      ease: "easeInOut",
                    }}
                    className="pointer-events-none fixed inset-x-0 bottom-[25%] z-40 flex items-center justify-center sm:bottom-[20%]"
                    aria-hidden="true"
                  >
                    <PartyEntryVehicleArtwork
                      level={entryBanner.senderLevel}
                      entryBadgeId={entryBanner.entryBadgeId}
                      size="stage"
                      className="scale-110 sm:scale-125"
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Sticky gift banner moved to bottom lower-stage area so it never covers Host DP */}

              {/* LIVE HOST VS TEAM PK BATTLE SCOREBOARD */}
              {!isSplitView &&
                activeRoom.pkBattle &&
                (() => {
                  const pk = activeRoom.pkBattle;
                  const totalPk = Math.max(1, pk.leftScore + pk.rightScore);
                  const leftPct =
                    pk.leftScore === 0 && pk.rightScore === 0
                      ? 50
                      : Math.max(12, Math.min(88, Math.round((pk.leftScore / totalPk) * 100)));
                  const remainSec =
                    pk.status === "active"
                      ? Math.max(0, Math.ceil((pk.endsAtMs - liveClockNowMs) / 1000))
                      : 0;
                  const isUrgentCountdown = pk.status === "active" && remainSec > 0 && remainSec <= 30;
                  const mvpSupporter =
                    pk.mvpSupporter ||
                    (activeRoom.topContributors?.[0]
                      ? {
                          partyId: activeRoom.topContributors[0].partyId,
                          name: activeRoom.topContributors[0].name,
                          dp: activeRoom.topContributors[0].dp,
                          coins: activeRoom.topContributors[0].coins,
                        }
                      : undefined);
                  return (
                    <div
                      className={`relative z-20 mb-1.5 w-full max-w-lg rounded-2xl border px-3 py-2 text-white shadow-lg backdrop-blur-md transition-colors ${
                        isUrgentCountdown
                          ? "border-rose-400/80 bg-gradient-to-r from-rose-950/85 via-black/80 to-amber-950/85 ring-1 ring-rose-400/50"
                          : "border-amber-300/35 bg-black/65"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold">
                        <span className="flex items-center gap-1 truncate text-[#FDE047]">
                          <Swords className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{pk.title}</span>
                          {isUrgentCountdown && (
                            <span className="animate-pulse rounded bg-rose-600 px-1.5 py-0.5 text-[8.5px] font-black text-white uppercase">
                              Final 30s
                            </span>
                          )}
                        </span>
                        <div className="flex shrink-0 items-center gap-2">
                          <span
                            className={`font-mono-tabular inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 ${
                              isUrgentCountdown
                                ? "animate-pulse bg-rose-600/85 font-black text-white"
                                : "text-amber-100"
                            }`}
                          >
                            <Clock className="h-2.5 w-2.5" />
                            {pk.status === "active"
                              ? formatElapsedClock(remainSec)
                              : pk.winnerSide === "draw"
                                ? "Draw"
                                : pk.winnerSide === "left"
                                  ? `${pk.leftTeamName} Won`
                                  : `${pk.rightTeamName} Won`}
                          </span>
                          {canManageSeatLocks && (
                            <button
                              type="button"
                              onClick={() =>
                                sendWsMessage({
                                  type: "pk_end",
                                  roomId: activeRoom.roomId,
                                  clear: pk.status !== "active",
                                })
                              }
                              className="rounded-md bg-white/15 px-1.5 py-0.5 text-[9px] font-black text-white hover:bg-rose-600"
                            >
                              {pk.status === "active" ? "End PK" : "Clear"}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="mt-1 flex items-center justify-between text-[11px] font-black">
                        <span className="truncate text-rose-300">
                          {pk.leftTeamName} · {pk.leftScore.toLocaleString("en-IN")}
                        </span>
                        <span className="truncate text-sky-300">
                          {pk.rightScore.toLocaleString("en-IN")} · {pk.rightTeamName}
                        </span>
                      </div>

                      <div className="mt-1 flex h-2 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-gradient-to-r from-rose-600 to-amber-400 transition-all duration-300"
                          style={{ width: `${leftPct}%` }}
                        />
                        <div
                          className="h-full bg-gradient-to-r from-cyan-400 to-blue-600 transition-all duration-300"
                          style={{ width: `${100 - leftPct}%` }}
                        />
                      </div>

                      {(mvpSupporter || pk.leftTopSupporter || pk.rightTopSupporter) && (
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[9.5px] font-medium text-amber-100/85">
                          {mvpSupporter && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-amber-300/35 bg-amber-400/15 px-1.5 py-0.5 font-extrabold text-[#FDE047]">
                              <Crown className="h-2.5 w-2.5 shrink-0 text-[#FDE047]" />
                              <span className="max-w-[140px] truncate">
                                Top Crown: {mvpSupporter.name}
                              </span>
                              <span className="font-mono-tabular text-amber-200">
                                ({mvpSupporter.coins.toLocaleString("en-IN")})
                              </span>
                            </span>
                          )}
                          {(pk.leftTopSupporter || pk.rightTopSupporter) && (
                            <span className="ml-auto truncate text-[9px] text-amber-100/70">
                              {pk.leftTopSupporter
                                ? `L: ${pk.leftTopSupporter.name} (${pk.leftTopSupporter.coins.toLocaleString("en-IN")})`
                                : ""}
                              {pk.leftTopSupporter && pk.rightTopSupporter ? " · " : ""}
                              {pk.rightTopSupporter
                                ? `R: ${pk.rightTopSupporter.name} (${pk.rightTopSupporter.coins.toLocaleString("en-IN")})`
                                : ""}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

              {/* HOST / ADMIN FLOATING MIC QUEUE QUICK-ACCEPT BAR */}
              {!isSplitView && canManageSeatLocks && seatRequests.length > 0 && (
                <div className="relative z-20 mb-1.5 flex w-full max-w-lg items-center justify-between gap-2 rounded-2xl border border-amber-300/45 bg-black/75 px-3 py-1.5 text-white shadow-lg backdrop-blur-md">
                  <div className="flex min-w-0 items-center gap-2">
                    <PartyAvatar
                      dp={seatRequests[0].dp}
                      name={seatRequests[0].name}
                      level={seatRequests[0].level}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-extrabold text-white">
                        {seatRequests[0].name} wants Mic
                      </p>
                      <p className="text-[9.5px] text-amber-200/80">
                        Lv.{seatRequests[0].level}
                        {seatRequests.length > 1
                          ? ` · +${seatRequests.length - 1} waiting in queue`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        sendWsMessage({
                          type: "seat_request_resolve",
                          roomId: activeRoom.roomId,
                          targetPartyId: seatRequests[0].partyId,
                          decision: "reject",
                        })
                      }
                      className="h-8 rounded-xl border border-white/20 bg-white/10 px-2.5 text-[10px] font-extrabold text-white hover:bg-rose-600"
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        sendWsMessage({
                          type: "seat_request_resolve",
                          roomId: activeRoom.roomId,
                          targetPartyId: seatRequests[0].partyId,
                          decision: "approve",
                        })
                      }
                      className="h-8 rounded-xl bg-emerald-500 px-3 text-[10px] font-extrabold text-white hover:bg-emerald-400"
                    >
                      Accept
                    </button>
                  </div>
                </div>
              )}

              {/* STAGE MAP RENDERER: Split Upper Stage OR 6 Full Stage Maps (Poppo 6/9/12/16 Chair Stage Default) */}
              {isSplitView ? (
                <div className="flex w-full max-w-[340px] flex-col items-center justify-center gap-1 sm:max-w-lg">
                  <div className="flex justify-center">
                    {activeRoom.seats[0] &&
                      renderCrownSeat(activeRoom.seats[0], true, true)}
                  </div>
                  <div className="grid w-full grid-cols-4 place-items-center gap-1 px-1 sm:gap-2">
                    {activeRoom.seats.slice(1, 5).map((seat) =>
                      renderCrownSeat(seat, false, true)
                    )}
                  </div>
                </div>
              ) : activeRoomMap === "heart-stage" ? (
                <div className="relative mx-auto my-0.5 aspect-[1.08/1] w-full max-w-[336px] shrink-0 sm:my-1 sm:max-w-[430px]">
                  <svg
                    viewBox="0 0 100 94"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_0_24px_rgba(244,63,94,0.45)]"
                  >
                    <defs>
                      <linearGradient id="tpHeartStroke" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#FB7185" stopOpacity="0.9" />
                        <stop offset="50%" stopColor="#FDE047" stopOpacity="0.85" />
                        <stop offset="100%" stopColor="#E11D48" stopOpacity="0.9" />
                      </linearGradient>
                      <radialGradient id="tpHeartFill" cx="50%" cy="45%" r="55%">
                        <stop offset="0%" stopColor="#BE123C" stopOpacity="0.26" />
                        <stop offset="100%" stopColor="#1B0610" stopOpacity="0.06" />
                      </radialGradient>
                    </defs>
                    <path
                      d="M50 86 C26 70 8 54 8 33 C8 18 20 8 33 8 C42 8 47 13 50 19 C53 13 58 8 67 8 C80 8 92 18 92 33 C92 54 74 70 50 86 Z"
                      fill="url(#tpHeartFill)"
                      stroke="url(#tpHeartStroke)"
                      strokeWidth="1.4"
                      strokeDasharray="3 2"
                    />
                  </svg>

                  {activeRoom.seats[0] && (
                    <div className="absolute top-[24%] left-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
                      {renderCrownSeat(activeRoom.seats[0], true, true)}
                    </div>
                  )}

                  {activeRoom.seats.slice(1).map((seat, idx, arr) => {
                    const heartCoords =
                      arr.length <= 5
                        ? [
                            { x: 24, y: 17 },
                            { x: 76, y: 17 },
                            { x: 14, y: 48 },
                            { x: 86, y: 48 },
                            { x: 50, y: 84 },
                          ]
                        : arr.length <= 8
                          ? [
                              { x: 24, y: 15 },
                              { x: 76, y: 15 },
                              { x: 11, y: 39 },
                              { x: 89, y: 39 },
                              { x: 22, y: 65 },
                              { x: 78, y: 65 },
                              { x: 37, y: 85 },
                              { x: 63, y: 85 },
                            ]
                          : arr.length <= 11
                            ? [
                                { x: 24, y: 14 },
                                { x: 76, y: 14 },
                                { x: 10, y: 31 },
                                { x: 90, y: 31 },
                                { x: 12, y: 51 },
                                { x: 88, y: 51 },
                                { x: 24, y: 70 },
                                { x: 76, y: 70 },
                                { x: 37, y: 84 },
                                { x: 63, y: 84 },
                                { x: 50, y: 92 },
                              ]
                            : [
                                { x: 22, y: 13 },
                                { x: 78, y: 13 },
                                { x: 10, y: 27 },
                                { x: 90, y: 27 },
                                { x: 10, y: 45 },
                                { x: 90, y: 45 },
                                { x: 17, y: 61 },
                                { x: 83, y: 61 },
                                { x: 29, y: 74 },
                                { x: 71, y: 74 },
                                { x: 40, y: 85 },
                                { x: 60, y: 85 },
                                { x: 50, y: 52 },
                                { x: 34, y: 36 },
                                { x: 66, y: 36 },
                              ];
                    const pt = heartCoords[idx] || { x: 50, y: 50 };
                    return (
                      <div
                        key={seat.seatIndex}
                        style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                        className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
                      >
                        {renderCrownSeat(seat, false, true)}
                      </div>
                    );
                  })}
                </div>
              ) : activeRoomMap === "imperial-circle" ? (
                <div className="relative mx-auto my-0.5 aspect-[1.1/1] w-full max-w-[328px] shrink-0 sm:my-1 sm:max-w-[412px]">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[32px] rounded-full border border-dashed border-[#FDE047]/40 bg-black/20 shadow-[inset_0_0_40px_rgba(250,204,21,0.12)] sm:inset-[44px]"
                  />
                  {activeRoom.seats[0] && (
                    <div className="absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
                      {renderCrownSeat(activeRoom.seats[0], true, true)}
                    </div>
                  )}
                  {activeRoom.seats.slice(1).map((seat, idx, arr) => {
                    const stepDeg = 360 / Math.max(1, arr.length);
                    const angleRad = ((idx * stepDeg - 90) * Math.PI) / 180;
                    const xPct = 50 + 41 * Math.cos(angleRad);
                    const yPct = 50 + 41 * Math.sin(angleRad);
                    return (
                      <div
                        key={seat.seatIndex}
                        style={{ left: `${xPct}%`, top: `${yPct}%` }}
                        className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
                      >
                        {renderCrownSeat(seat, false, true)}
                      </div>
                    );
                  })}
                </div>
              ) : activeRoomMap === "pk-duel" ? (
                (() => {
                  const guestSeats = activeRoom.seats.slice(1);
                  const half = Math.ceil(guestSeats.length / 2);
                  const leftWing = guestSeats.slice(0, half);
                  const rightWing = guestSeats.slice(half);
                  return (
                    <div className="flex w-full max-w-xl flex-col items-center">
                      <div className="flex justify-center">
                        {activeRoom.seats[0] && renderCrownSeat(activeRoom.seats[0], true)}
                      </div>

                      <div className="relative mt-1.5 grid w-full grid-cols-2 gap-1.5 min-[390px]:mt-2 min-[390px]:gap-2 sm:gap-3.5">
                        <div className="rounded-2xl border border-rose-400/40 bg-gradient-to-b from-rose-950/55 to-black/45 px-1 py-1.5 backdrop-blur-sm min-[390px]:p-1.5 sm:p-2">
                          <p className="mb-1 text-center text-[9.5px] font-extrabold tracking-widest text-rose-200 uppercase sm:text-[10px]">
                            🔥 Ruby Wing
                          </p>
                          <div
                            className={`grid items-start justify-items-center ${
                              leftWing.length > 4
                                ? "grid-cols-3 gap-x-0.5 gap-y-1.5"
                                : "grid-cols-2 gap-1.5"
                            }`}
                          >
                            {leftWing.map((seat) => renderCrownSeat(seat, false, true))}
                          </div>
                        </div>

                        <div className="pointer-events-none absolute top-1/2 left-1/2 z-20 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#FDE047] bg-gradient-to-br from-[#9F1239] to-[#B45309] text-[9px] font-black text-[#FEF08A] shadow-[0_0_18px_rgba(250,204,21,0.55)] sm:h-8 sm:w-8 sm:text-[10px]">
                          VS
                        </div>

                        <div className="rounded-2xl border border-sky-400/40 bg-gradient-to-b from-sky-950/55 to-black/45 px-1 py-1.5 backdrop-blur-sm min-[390px]:p-1.5 sm:p-2">
                          <p className="mb-1 text-center text-[9.5px] font-extrabold tracking-widest text-sky-200 uppercase sm:text-[10px]">
                            ⚡ Sapphire Wing
                          </p>
                          <div
                            className={`grid items-start justify-items-center ${
                              rightWing.length > 4
                                ? "grid-cols-3 gap-x-0.5 gap-y-1.5"
                                : "grid-cols-2 gap-1.5"
                            }`}
                          >
                            {rightWing.map((seat) => renderCrownSeat(seat, false, true))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()
              ) : activeRoomMap === "vip-throne" ? (
                <div className="flex w-full max-w-xl flex-col items-center gap-1.5 sm:gap-2">
                  {/* Top VIP Podium Row: Co-Host + King Throne + Co-Host */}
                  <div className="flex w-full items-end justify-center gap-1.5 min-[390px]:gap-2.5 sm:gap-5">
                    {activeRoom.seats[1] && (
                      <div className="rounded-2xl border border-amber-300/35 bg-black/35 px-1.5 py-1 backdrop-blur-sm min-[390px]:px-2">
                        {renderCrownSeat(activeRoom.seats[1], false, true)}
                      </div>
                    )}
                    {activeRoom.seats[0] && (
                      <div className="rounded-3xl border-2 border-[#FDE047]/70 bg-gradient-to-b from-[#4B1429]/85 to-[#1F0712]/90 px-2.5 py-1 shadow-[0_0_24px_rgba(250,204,21,0.3)] min-[390px]:px-3 sm:py-1.5">
                        {renderCrownSeat(activeRoom.seats[0], true)}
                      </div>
                    )}
                    {activeRoom.seats[2] && (
                      <div className="rounded-2xl border border-amber-300/35 bg-black/35 px-1.5 py-1 backdrop-blur-sm min-[390px]:px-2">
                        {renderCrownSeat(activeRoom.seats[2], false, true)}
                      </div>
                    )}
                  </div>
                  {/* Terraced Royal Balcony Seats */}
                  <div
                    className={`grid w-full items-start justify-items-center gap-1 min-[390px]:gap-1.5 sm:gap-2.5 ${
                      activeRoom.seats.length <= 6
                        ? "grid-cols-3"
                        : activeRoom.seats.length <= 9
                          ? "grid-cols-3 sm:grid-cols-6"
                          : "grid-cols-5"
                    }`}
                  >
                    {activeRoom.seats.slice(3).map((seat) => renderCrownSeat(seat, false, true))}
                  </div>
                </div>
              ) : activeRoomMap === "royal-grid" ? (
                <>
                  {/* Classic Round Crown Plaza */}
                  <div className="flex justify-center">
                    {activeRoom.seats[0] && renderCrownSeat(activeRoom.seats[0], true)}
                  </div>

                  <div
                    className={`mt-1.5 grid w-full max-w-xl items-start justify-items-center gap-x-0.5 gap-y-1.5 min-[390px]:gap-x-1.5 sm:mt-3 sm:gap-x-3 sm:gap-y-3 ${
                      activeRoom.seats.length <= 6
                        ? "grid-cols-3"
                        : activeRoom.seats.length >= 12
                          ? "grid-cols-5"
                          : "grid-cols-4"
                    }`}
                  >
                    {activeRoom.seats.slice(1).map((seat) =>
                      renderCrownSeat(seat, false, activeRoom.seats.length > 9)
                    )}
                  </div>
                </>
              ) : (
                /* Default: Balanced Poppo Chair Stage (Row 1: 2 + Elevated Host + 3 · Row 2: 4,5,6 · Rows 3–4: 5-col Chairs for 12/16 Seats) */
                <div className="flex w-full max-w-[360px] flex-col items-center gap-y-1.5 py-0.5 min-[390px]:max-w-[400px] min-[390px]:gap-y-2 sm:max-w-[468px] sm:gap-y-3 sm:py-1">
                  {/* Top Row: Seat 2 | Elevated Host Seat | Seat 3 */}
                  <div className="grid w-full max-w-[296px] grid-cols-3 items-start justify-items-center gap-1.5 pt-1 min-[390px]:max-w-[330px] min-[390px]:gap-2 sm:max-w-[390px] sm:pt-1.5">
                    <div className="flex w-full justify-center pt-1.5">
                      {activeRoom.seats[1] && renderCrownSeat(activeRoom.seats[1], false, false)}
                    </div>
                    <div className="-mt-1 flex w-full justify-center">
                      {activeRoom.seats[0] && renderCrownSeat(activeRoom.seats[0], true, false)}
                    </div>
                    <div className="flex w-full justify-center pt-1.5">
                      {activeRoom.seats[2] && renderCrownSeat(activeRoom.seats[2], false, false)}
                    </div>
                  </div>

                  {/* Second Row: Seats 4, 5, 6 (or 4,5,6,7 when 12 seats) */}
                  <div
                    className={`grid w-full items-start justify-items-center gap-1.5 min-[390px]:gap-2 ${
                      activeRoom.seats.length === 12
                        ? "max-w-[344px] grid-cols-4 min-[390px]:max-w-[374px] sm:max-w-[436px]"
                        : "max-w-[296px] grid-cols-3 min-[390px]:max-w-[330px] sm:max-w-[390px]"
                    }`}
                  >
                    {(activeRoom.seats.length === 12
                      ? activeRoom.seats.slice(3, 7)
                      : activeRoom.seats.slice(3, 6)
                    ).map((seat) =>
                      renderCrownSeat(seat, false, activeRoom.seats.length === 12)
                    )}
                  </div>

                  {/* Third Row (9, 12, or 16 seats) */}
                  {activeRoom.seats.length === 9 && (
                    <div className="grid w-full max-w-[296px] grid-cols-3 items-start justify-items-center gap-1.5 min-[390px]:max-w-[330px] min-[390px]:gap-2 sm:max-w-[390px]">
                      {activeRoom.seats.slice(6, 9).map((seat) =>
                        renderCrownSeat(seat, false, false)
                      )}
                    </div>
                  )}

                  {activeRoom.seats.length === 12 && (
                    <div className="grid w-full grid-cols-5 items-start justify-items-center gap-0.5 min-[390px]:gap-1 sm:gap-2">
                      {activeRoom.seats.slice(7, 12).map((seat) =>
                        renderCrownSeat(seat, false, true)
                      )}
                    </div>
                  )}

                  {activeRoom.seats.length >= 16 && (
                    <>
                      <div className="grid w-full grid-cols-5 items-start justify-items-center gap-0.5 min-[390px]:gap-1 sm:gap-2">
                        {activeRoom.seats.slice(6, 11).map((seat) =>
                          renderCrownSeat(seat, false, true)
                        )}
                      </div>
                      <div className="grid w-full grid-cols-5 items-start justify-items-center gap-0.5 min-[390px]:gap-1 sm:gap-2">
                        {activeRoom.seats.slice(11, 16).map((seat) =>
                          renderCrownSeat(seat, false, true)
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Direct Mic Access Tap Action if Mic was denied */}
              {!isSplitView && micError && (
                <button
                  type="button"
                  onClick={() => void ensureMicAccessNow("unmute")}
                  className="mt-1.5 inline-flex items-center gap-1.5 rounded-xl border border-[#FDE047]/55 bg-gradient-to-r from-[#9F1239] to-[#B45309] px-3 py-1.5 text-[11px] font-extrabold text-white shadow-md hover:brightness-110"
                >
                  <Mic className="h-3.5 w-3.5 text-[#FDE047]" />
                  <span>Allow Microphone Now</span>
                </button>
              )}
            </div>

            {/* HALF-SCREEN BOTTOM 3D SLOT / ROYAL LUDO SPLIT PANEL OR LIVE CHAT STREAM */}
            {isSplitSlot ? (
              <div className="relative z-20 min-h-0 flex-1 overflow-hidden border-t-2 border-[#FDE047]/65 bg-[#12060B] shadow-[0_-10px_30px_rgba(0,0,0,0.65)]">
                <SlotArcadeView
                  embeddedMode
                  agencyName={agencyName}
                  refreshSignal={balanceRefreshVersion}
                  partySessionToken={tokenRef.current}
                  partyUser={profile}
                  canPlayCoinGames={serviceSettings.gameWalletServiceEnabled || amIPlatformAdmin}
                  onOpenWallet={handleOpenWalletCoins}
                  onWalletCoinsChange={handleSlotWalletCoinsChange}
                  onMinimize={() => setInRoomSlotMode("minimized")}
                  onClose={() => setInRoomSlotMode("closed")}
                  onToast={onToast}
                />
              </div>
            ) : isSplitLudo ? (
              <div className="relative z-20 min-h-0 flex-1 overflow-hidden border-t-2 border-[#FDE047]/65 bg-[#12060B] shadow-[0_-10px_30px_rgba(0,0,0,0.65)]">
                <PartyLudoGameModal
                  profile={profile}
                  activeRoom={activeRoom}
                  privateLudoGame={privateLudoGame}
                  ludoCodeError={ludoCodeError}
                  onClearLudoCodeError={() => setLudoCodeError("")}
                  defaultMode="room"
                  variant="split"
                  walletCredits={walletCredits}
                  canPlayCoinGames={serviceSettings.gameWalletServiceEnabled || amIPlatformAdmin}
                  onOpenWallet={handleOpenWalletCoins}
                  onWalletCreditsChange={handleLudoWalletCreditsChange}
                  sendWsMessage={sendWsMessage}
                  onExpandFull={() => {
                    setLudoDefaultMode("room");
                    setInRoomLudoMode("closed");
                    setShowLudoModal(true);
                  }}
                  onClose={() => setInRoomLudoMode("closed")}
                />
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col bg-gradient-to-t from-black/75 via-black/35 to-transparent lg:col-span-5 lg:bg-black/45 lg:backdrop-blur-md">
                <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3 py-2 sm:px-4">
                  {activeRoom.messages.map((m) => {
                    const entryBadge =
                      m.type === "entry"
                        ? getPartyEntryBadge(m.senderLevel, m.entryBadgeId)
                        : null;
                    const senderViewer =
                      activeRoom.viewers.find(
                        (v) => v.partyId.toLowerCase() === m.senderPartyId.toLowerCase()
                      ) ||
                      activeRoom.seats.find(
                        (s) => s.occupantPartyId?.toLowerCase() === m.senderPartyId.toLowerCase()
                      )?.occupant;
                    const chatBubble = getPartyChatBubble(
                      m.senderLevel,
                      m.senderChatBubbleId || senderViewer?.equippedChatBubbleId
                    );
                    const canReportComment = Boolean(
                      m.type === "chat" && profile && m.senderPartyId !== profile.partyId
                    );
                    const isSenderOfficial = Boolean(
                      m.senderIsOfficialAdmin || isOfficialPlatformId(m.senderPartyId)
                    );
                    const isSenderPlatformAdmin = Boolean(m.senderIsPlatformAdmin);
                    const isSenderHost = Boolean(
                      m.senderIsHost || m.senderPartyId === activeRoom.hostPartyId
                    );
                    const isSenderRoomAdmin = Boolean(
                      !isSenderHost &&
                        (m.senderIsRoomAdmin ||
                          (activeRoom.roomAdmins || []).some(
                            (id) => id.toLowerCase() === m.senderPartyId.toLowerCase()
                          ))
                    );
                    return (
                      <div
                        key={m.id}
                        className={`relative w-fit max-w-[94%] overflow-hidden rounded-2xl px-3 py-1.5 text-xs leading-snug backdrop-blur-md transition-colors ${
                          m.type === "system"
                            ? "border border-[#E2B257]/35 bg-[#3B190B]/75 text-amber-100"
                            : m.type === "gift"
                              ? "border border-amber-300/60 bg-gradient-to-r from-rose-950/85 to-amber-950/80 text-amber-100 shadow-xs"
                              : m.type === "share"
                                ? "border border-emerald-400/40 bg-emerald-950/75 text-emerald-100"
                                : m.type === "entry" && entryBadge
                                  ? `border bg-gradient-to-r ${entryBadge.bannerGradient} ${entryBadge.borderClass} text-white`
                                  : `${chatBubble.containerClass} ${chatBubble.bodyTextClass}`
                        }`}
                      >
                        {m.type === "chat" && (
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute inset-x-3 top-0 h-[1.5px] bg-gradient-to-r from-transparent ${chatBubble.topTrimClass} to-transparent opacity-85`}
                          />
                        )}
                        {m.type === "system" ? (
                          <p className="font-semibold">{m.text}</p>
                        ) : m.type === "entry" ? (
                          <div className="relative z-10 flex flex-wrap items-center gap-1.5">
                            <PartyAvatar
                              dp={m.senderDp}
                              name={m.senderName}
                              level={m.senderLevel}
                              size="xs"
                            />
                            <PartyLevelBadge level={m.senderLevel} size="xs" />
                            <button
                              type="button"
                              onClick={() => void handleInspectUser(m.senderPartyId)}
                              className="truncate font-extrabold text-[#FEF08A] hover:underline"
                            >
                              {m.senderName}
                            </button>
                            <span className="text-[11px] font-semibold text-white/90">
                              joined the room
                            </span>
                          </div>
                        ) : (
                          <div className="relative z-10 flex flex-wrap items-center gap-1.5">
                            <PartyLevelBadge level={m.senderLevel} size="xs" />
                            {isSenderOfficial ? (
                              <span
                                className="inline-flex items-center gap-0.5 rounded bg-gradient-to-r from-[#FDE047] to-[#D97706] px-1.5 py-0.5 text-[9px] font-black text-[#1E0B0E] shadow-xs"
                                title="Official Platform Admin 501001"
                              >
                                <Crown className="h-2.5 w-2.5" />
                                <span>501001</span>
                              </span>
                            ) : isSenderPlatformAdmin ? (
                              <span
                                className="inline-flex items-center gap-0.5 rounded bg-indigo-600/90 px-1.5 py-0.5 text-[9px] font-extrabold text-white"
                                title="Platform Admin"
                              >
                                <ShieldCheck className="h-2.5 w-2.5" />
                                <span>P-ADMIN</span>
                              </span>
                            ) : null}
                            {isSenderHost && (
                              <span
                                className="inline-flex items-center gap-0.5 rounded border border-[#FDE047]/60 bg-amber-500/25 px-1 py-0.5 text-[9px] font-extrabold text-[#FDE047]"
                                title="Room Host"
                              >
                                <Crown className="h-2.5 w-2.5" />
                                <span>HOST</span>
                              </span>
                            )}
                            {isSenderRoomAdmin && (
                              <span
                                className="inline-flex items-center gap-0.5 rounded border border-cyan-300/60 bg-cyan-700/80 px-1.5 py-0.5 text-[9px] font-extrabold text-cyan-100"
                                title="Room Admin"
                              >
                                <ShieldCheck className="h-2.5 w-2.5 text-cyan-200" />
                                <span>ADMIN</span>
                              </span>
                            )}
                            {m.type === "chat" && (
                              <span aria-hidden="true" className="text-[10px]">
                                {chatBubble.gemEmoji}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleInspectUser(m.senderPartyId)}
                              className={`font-extrabold hover:underline ${
                                m.type === "chat" ? chatBubble.nameTextClass : "text-[#FDE68A]"
                              }`}
                            >
                              {m.senderName}
                            </button>
                            <PartyVerifiedVBadge
                              badge={m.senderVerifiedBadge}
                              size="xs"
                              variant="dark"
                            />
                            {canReportComment ? (
                              <button
                                type="button"
                                onClick={() => setSelectedCommentTarget(m)}
                                className="inline-flex items-center gap-1 text-left text-white/95 hover:text-[#FDE68A]"
                                title="Click comment to Report or View Profile"
                              >
                                <span>: {m.text}</span>
                                <Flag className="h-3 w-3 shrink-0 text-amber-200/55" />
                              </button>
                            ) : (
                              <span className="text-white/95">
                                {m.type === "chat" ? `: ${m.text}` : ` ${m.text}`}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <div ref={chatBottomRef} />
                </div>
              </div>
            )}
          </div>

          {/* FLOATING CATEGORIZED EMOJI PACKAGE PICKER WITH SEAT TARGETING & 2-3 MATCH SYNC */}
          <AnimatePresence>
            {!isSplitView && showReactionsPopover && (() => {
              const targetableSeats = activeRoom.seats.filter(
                (s) => s.occupant && (!profile || s.occupant.partyId !== profile.partyId)
              );
              const selectedTarget =
                reactionTargetSeatIdx !== null
                  ? targetableSeats.find((s) => s.seatIndex === reactionTargetSeatIdx) || null
                  : null;
              const visibleReactions =
                reactionCategoryFilter === "all"
                  ? PARTY_SEAT_REACTIONS
                  : PARTY_SEAT_REACTIONS.filter((r) => r.category === reactionCategoryFilter);
              return (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.95 }}
                  onClick={(e) => e.stopPropagation()}
                  className="fixed right-3 bottom-16 z-40 w-[316px] overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl sm:right-5 sm:w-[356px]"
                >
                  {/* Top Target Selector Strip */}
                  <div className="border-b border-slate-200 bg-slate-50 px-3 py-2.5 text-slate-900">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-extrabold tracking-wide text-rose-600 uppercase">
                        {selectedTarget?.occupant
                          ? `Throw to ${selectedTarget.occupant.name.split(" ")[0]}'s DP`
                          : "Blast from My DP"}
                      </span>
                      <span className="text-[9px] font-semibold text-slate-500">
                        2–3 Match Mood Sync
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      <button
                        type="button"
                        onClick={() => setReactionTargetSeatIdx(null)}
                        className={`shrink-0 rounded-lg border px-2 py-1 text-[10px] font-extrabold whitespace-nowrap transition-colors ${
                          selectedTarget === null
                            ? "border-rose-600 bg-rose-600 text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        My DP / All
                      </button>
                      {targetableSeats.map((s) => (
                        <button
                          key={s.seatIndex}
                          type="button"
                          onClick={() => setReactionTargetSeatIdx(s.seatIndex)}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap transition-colors ${
                            selectedTarget?.seatIndex === s.seatIndex
                              ? "border-rose-600 bg-rose-600 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                          }`}
                          title={`Send directly to ${s.occupant?.name}`}
                        >
                          <PartyAvatar
                            dp={s.occupant!.dp}
                            name={s.occupant!.name}
                            size="xs"
                          />
                          <span className="max-w-[54px] truncate">
                            {s.occupant!.name.split(" ")[0]}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Category Tabs: All | Kiss | Dil | Attitude | Angry */}
                  <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-100 bg-white px-2 py-1.5">
                    {PARTY_REACTION_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setReactionCategoryFilter(cat.id)}
                        className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-extrabold whitespace-nowrap transition-colors ${
                          reactionCategoryFilter === cat.id
                            ? "bg-slate-900 text-white shadow-xs"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {/* 4-Column Animated Emoji Grid */}
                  <div className="grid max-h-[240px] grid-cols-4 gap-1.5 overflow-y-auto bg-white p-2.5">
                    {visibleReactions.map((rx) => (
                      <button
                        key={rx.id}
                        type="button"
                        onClick={() => {
                          sendWsMessage({
                            type: "reaction_send",
                            roomId: activeRoom.roomId,
                            reactionId: rx.id,
                            ...(selectedTarget ? { targetSeatIndex: selectedTarget.seatIndex } : {}),
                          });
                          setShowReactionsPopover(false);
                        }}
                        className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50/70 px-1 py-1.5 shadow-2xs transition-transform hover:scale-105 hover:border-rose-300 hover:bg-white active:scale-95"
                        title={`Send ${rx.label}`}
                      >
                        <PartyReactionGraphic reactionId={rx.id} size="sm" />
                        <span className="max-w-full truncate text-[9px] font-extrabold text-slate-800">
                          {rx.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              );
            })()}
          </AnimatePresence>

          {/* FLOATING KEYBOARD-DOCKED COMMENT BAR ON MOBILE (prevents bottom emoji/4-dot/mic/speaker dock from jumping over stage) */}
          {!isSplitView && isRoomChatFocused && keyboardInsetPx > 70 && (
            <div
              style={{ bottom: `${keyboardInsetPx}px` }}
              className="fixed inset-x-0 z-50 border-t border-slate-200 bg-white/98 px-2.5 py-2 shadow-[0_-8px_24px_rgba(0,0,0,0.18)] backdrop-blur-xl sm:hidden"
            >
              <form onSubmit={handleSendChat} className="mx-auto flex max-w-2xl items-center gap-2">
                <input
                  ref={keyboardChatInputRef}
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onFocus={() => setIsRoomChatFocused(true)}
                  onBlur={() => {
                    window.setTimeout(() => {
                      if (
                        document.activeElement !== chatInputRef.current &&
                        document.activeElement !== keyboardChatInputRef.current
                      ) {
                        setIsRoomChatFocused(false);
                      }
                    }, 120);
                  }}
                  maxLength={260}
                  placeholder="Write a comment..."
                  className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim()}
                  className="flex h-10 shrink-0 items-center justify-center gap-1 rounded-xl bg-rose-600 px-3.5 text-xs font-extrabold text-white shadow-sm hover:bg-rose-500 disabled:opacity-45"
                  aria-label="Send message"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Send</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsRoomChatFocused(false);
                    chatInputRef.current?.blur();
                    keyboardChatInputRef.current?.blur();
                  }}
                  aria-label="Close keyboard"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </form>
            </div>
          )}

          {/* CLEAN PRO-LIVE BOTTOM DOCK: Quick Emoji Strip + Comment Bar + Mic/Gain + Speaker + Reactions + Room Hub */}
          {!isSplitView && (
            <footer className="relative z-30 shrink-0 border-t border-[#E2B257]/25 bg-black/80 px-2.5 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-lg sm:px-4">
              {/* 1-Tap Quick Emoji Reaction Strip */}
              <div className="mx-auto mb-1.5 flex max-w-6xl items-center justify-between gap-1.5 overflow-x-auto [scrollbar-width:none]">
                <div className="flex items-center gap-1">
                  {[
                    { id: "dil-love", emoji: "❤️", label: "Dil" },
                    { id: "flame-roast", emoji: "🔥", label: "Fire" },
                    { id: "swag-crown", emoji: "👑", label: "King" },
                    { id: "diamond-flex", emoji: "💎", label: "VIP" },
                    { id: "flying-kiss", emoji: "😘", label: "Kiss" },
                    { id: "angry-rage", emoji: "😡", label: "Angry" },
                  ].map((qr) => (
                    <button
                      key={qr.id}
                      type="button"
                      onClick={() =>
                        sendWsMessage({
                          type: "reaction_send",
                          roomId: activeRoom.roomId,
                          reactionId: qr.id,
                          ...(reactionTargetSeatIdx !== null
                            ? { targetSeatIndex: reactionTargetSeatIdx }
                            : {}),
                        })
                      }
                      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/8 px-2 text-[11px] font-bold text-white/90 transition-transform hover:border-amber-300/50 hover:bg-white/15 active:scale-95"
                      title={`Quick Send ${qr.label}`}
                    >
                      <span>{qr.emoji}</span>
                      <span className="hidden text-[10px] text-amber-100/80 sm:inline">
                        {qr.label}
                      </span>
                    </button>
                  ))}
                </div>
                {mySeat && !mySeat.isSelfMuted && !mySeat.isMutedByHost && !isMicBanned && (
                  <div
                    className="flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-400/25 bg-emerald-950/50 px-2 py-1 text-[10px] font-bold text-emerald-200"
                    title={`Live Mic Gain: ${localMicGain}%`}
                  >
                    <span>Mic Gain</span>
                    <div className="flex h-2.5 items-end gap-0.5">
                      {[18, 38, 62, 84].map((threshold, barIdx) => (
                        <span
                          key={barIdx}
                          className={`w-1 rounded-xs transition-all duration-100 ${
                            localMicGain >= threshold ? "bg-emerald-400" : "bg-white/20"
                          }`}
                          style={{ height: `${5 + barIdx * 2}px` }}
                        />
                      ))}
                    </div>
                    <span className="font-mono-tabular w-7 text-right text-[9.5px] text-emerald-300">
                      {localMicGain}%
                    </span>
                  </div>
                )}
              </div>

              <div className="mx-auto flex max-w-6xl items-center gap-1.5 sm:gap-2">
                {/* Wide Always-Visible Comment Input */}
                <form onSubmit={handleSendChat} className="flex min-w-[120px] flex-1 items-center gap-1.5">
                  <input
                    ref={chatInputRef}
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onFocus={() => setIsRoomChatFocused(true)}
                    onBlur={() => {
                      window.setTimeout(() => {
                        if (
                          document.activeElement !== chatInputRef.current &&
                          document.activeElement !== keyboardChatInputRef.current
                        ) {
                          setIsRoomChatFocused(false);
                        }
                      }, 120);
                    }}
                    maxLength={260}
                    placeholder="Say hi..."
                    className="h-10 min-w-0 flex-1 rounded-xl border border-white/20 bg-white/10 px-3 text-sm text-white placeholder:text-white/55 focus:border-[#E2B257] focus:outline-none"
                  />
                  {chatInput.trim() && (
                    <button
                      type="submit"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-[#9F1239] to-[#C8923E] text-white shadow-md hover:brightness-110"
                      aria-label="Send message"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  )}
                </form>

                {/* Primary Voice Control (Mic Mute/Unmute when seated, or Sit when listener) */}
                {mySeat ? (
                  (() => {
                    const myMicSpeaking = Boolean(
                      !mySeat.isSelfMuted &&
                        !mySeat.isMutedByHost &&
                        !isMicBanned &&
                        (isMicSpeakingLocal || mySeat.isSpeaking)
                    );
                    const micMutedNow = mySeat.isSelfMuted || mySeat.isMutedByHost || isMicBanned;
                    return (
                      <button
                        type="button"
                        onClick={() => void handleToggleMyMic()}
                        disabled={mySeat.isMutedByHost || isMicBanned}
                        className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold whitespace-nowrap shadow-md transition-colors disabled:opacity-60 ${
                          micMutedNow
                            ? "bg-rose-600 text-white hover:bg-rose-500"
                            : myMicSpeaking
                              ? "animate-pulse bg-emerald-500 text-white ring-2 ring-emerald-300/80 shadow-[0_0_16px_rgba(52,211,153,0.75)]"
                              : "border border-amber-300/45 bg-slate-800/90 text-amber-100 hover:bg-slate-700"
                        }`}
                        title={
                          isMicBanned
                            ? `Mic Banned by Admin (${formatRemainingRestriction(profile?.globalMicBannedUntilIso)})`
                            : mySeat.isMutedByHost
                              ? "Muted by Host"
                              : mySeat.isSelfMuted
                                ? "Tap to Allow Mic & Unmute"
                                : myMicSpeaking
                                  ? `Speaking Live (${localMicGain}%) — Tap to Mute`
                                  : `Mic Ready (${localMicGain}%) — Tap to Mute`
                        }
                      >
                        {micMutedNow ? (
                          <MicOff className="h-4 w-4" />
                        ) : (
                          <Mic className="h-4 w-4" />
                        )}
                        {!micMutedNow && (
                          <span className="flex h-3 items-end gap-0.5 sm:hidden" aria-hidden="true">
                            {[20, 50, 80].map((t, idx) => (
                              <span
                                key={idx}
                                className={`w-0.5 rounded-xs ${
                                  localMicGain >= t ? "bg-emerald-200" : "bg-white/30"
                                }`}
                                style={{ height: `${5 + idx * 3}px` }}
                              />
                            ))}
                          </span>
                        )}
                        <span className="hidden sm:inline">
                          {isMicBanned
                            ? "Mic Banned"
                            : mySeat.isMutedByHost
                              ? "Host Muted"
                              : mySeat.isSelfMuted
                                ? micPermission === "denied"
                                  ? "Allow Mic"
                                  : "Unmute"
                                : myMicSpeaking
                                  ? "Speaking"
                                  : micActive
                                    ? "Mic Ready"
                                    : "Connecting..."}
                        </span>
                      </button>
                    );
                  })()
                ) : (
                  <button
                    type="button"
                    onClick={handleQuickTakeOpenSeat}
                    className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold whitespace-nowrap shadow-md transition-colors ${
                      hasPendingSeatRequest
                        ? "border border-amber-300/60 bg-amber-500/20 text-[#FDE047] hover:bg-amber-500/30"
                        : !hasUnlockedOpenGuestSeat
                          ? "bg-gradient-to-r from-rose-600 to-pink-600 text-white hover:brightness-105"
                          : "bg-gradient-to-r from-[#C8923E] to-[#E5B85C] text-[#1E0B0E] hover:brightness-105"
                    }`}
                    title={
                      hasPendingSeatRequest
                        ? "Tap to cancel your Mic Request"
                        : !hasUnlockedOpenGuestSeat
                          ? "Request Mic from Room Host"
                          : "Take an Open Crown Seat & Speak"
                    }
                  >
                    <Mic className="h-4 w-4" />
                    <span>
                      {hasPendingSeatRequest
                        ? "Requested"
                        : !hasUnlockedOpenGuestSeat
                          ? "Request Mic"
                          : "Sit"}
                    </span>
                  </button>
                )}

                {/* Speaker Mute/Unmute */}
                <button
                  type="button"
                  onClick={() => {
                    unlockRoomAudio();
                    setSpeakerMutedAll((p) => !p);
                  }}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-amber-100 hover:bg-white/20"
                  title={speakerMutedAll ? "Unmute Room Speakers" : "Mute Room Speakers"}
                  aria-label={speakerMutedAll ? "Unmute Room Speakers" : "Mute Room Speakers"}
                >
                  {speakerMutedAll ? (
                    <VolumeX className="h-4 w-4 text-rose-300" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-emerald-300" />
                  )}
                </button>

                {/* Live Gift Drawer Trigger */}
                <button
                  type="button"
                  onClick={() => {
                    setGiftTargetPartyId(undefined);
                    setShowGiftDrawer(true);
                  }}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-300/45 bg-gradient-to-br from-[#E11D48] to-[#D97706] text-white shadow-sm hover:brightness-110"
                  title="Send Live Full-Screen Gift"
                  aria-label="Send Live Gift"
                >
                  <Gift className="h-4 w-4" />
                </button>

                {/* Reactions Popover Trigger */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowReactionsPopover((p) => !p);
                  }}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#FDE047] hover:bg-white/20"
                  title="Send Animated Reactions"
                  aria-label="Send Animated Reactions"
                >
                  <Smile className="h-4 w-4" />
                </button>

                {/* Royal Chair Button: Audience Mic Requests + Seat Lock/Unlock Settings */}
                {canManageSeatLocks && (
                  <button
                    type="button"
                    onClick={() => {
                      setInviteSeatTarget(undefined);
                      setInviteSearchQuery("");
                      setShowChairSettings(false);
                      setShowInviteModal(true);
                    }}
                    className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                      seatRequests.length > 0
                        ? "border-rose-400/70 bg-rose-600 text-white hover:bg-rose-500"
                        : allSeatsLocked
                          ? "border-rose-400/60 bg-rose-950/75 text-rose-200 hover:bg-rose-900/80"
                          : "border-[#E2B257]/45 bg-[#2B121D]/90 text-[#FDE047] hover:bg-[#3E1828]"
                    }`}
                    title={
                      seatRequests.length > 0
                        ? `${seatRequests.length} pending mic request(s)`
                        : allSeatsLocked
                          ? "Seats Locked — Open Chair Menu"
                          : "Mic Requests & Seat Settings"
                    }
                    aria-label="Mic Requests and Seat Settings"
                  >
                    <svg
                      viewBox="0 0 28 24"
                      fill="none"
                      aria-hidden="true"
                      className="h-5 w-5"
                    >
                      <path
                        d="M5.5 11.5V7.8C5.5 5.6 7.3 4 9.5 4H10.6L14 1.6L17.4 4H18.5C20.7 4 22.5 5.6 22.5 7.8V11.5"
                        fill="currentColor"
                        fillOpacity="0.9"
                      />
                      <rect x="3" y="10.2" width="3.6" height="7.8" rx="1.8" fill="currentColor" />
                      <rect x="21.4" y="10.2" width="3.6" height="7.8" rx="1.8" fill="currentColor" />
                      <rect
                        x="6.2"
                        y="12.2"
                        width="15.6"
                        height="5.8"
                        rx="1.6"
                        fill="currentColor"
                        fillOpacity="0.82"
                      />
                      <path
                        d="M7.2 18.2V20.6M20.8 18.2V20.6"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                    {seatRequests.length > 0 ? (
                      <span className="font-mono-tabular absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[8.5px] font-black text-white ring-1 ring-white shadow-sm">
                        {seatRequests.length > 9 ? "9+" : seatRequests.length}
                      </span>
                    ) : lockedGuestSeatsCount > 0 ? (
                      <span className="font-mono-tabular absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[8.5px] font-black text-white shadow-sm">
                        {lockedGuestSeatsCount}
                      </span>
                    ) : amIHost && unseatedViewers.length > 0 ? (
                      <span className="font-mono-tabular absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FDE047] px-1 text-[9px] font-black text-[#1E0B0E] shadow-sm">
                        {unseatedViewers.length > 9 ? "9+" : unseatedViewers.length}
                      </span>
                    ) : null}
                  </button>
                )}

                {/* Room Hub Trigger (Games, Music, Themes, Admin, Seat & Room Controls) */}
                <button
                  type="button"
                  onClick={() => {
                    setShowRoomHubSheet(true);
                  }}
                  className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                    showRoomHubSheet ||
                    musicPlaying ||
                    activeRoom.ludoGame?.phase === "playing" ||
                    inRoomSlotMode === "minimized"
                      ? "border-[#E2B257]/70 bg-[#C8923E]/30 text-[#FDE047]"
                      : "border-white/15 bg-white/10 text-amber-100 hover:bg-white/20"
                  }`}
                  title="Room Hub: Games, Music, Invite & Controls"
                  aria-label="Open Room Hub"
                >
                  <LayoutGrid className="h-4 w-4" />
                  {(musicPlaying ||
                    activeRoom.ludoGame?.phase === "playing" ||
                    inRoomSlotMode === "minimized") && (
                    <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400 ring-1 ring-black" />
                  )}
                </button>
              </div>
            </footer>
          )}
        </div>
      ) : (
        /* ================================================================= */
        /* LOBBY / POPPO-INSPIRED CLEAN NAVIGATION (HOME / FOLLOW / PM / ME) */
        /* ================================================================= */
        <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#F7F6FA] text-stone-900">
          {/* Top Bar */}
          {!profile || loading || isBanned ? (
            <header className="relative z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 text-slate-900 shadow-xs sm:px-6">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  title="Back to TEAM UDAN Portal"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-2">
                  <Crown className="h-5 w-5 text-rose-600" />
                  <span className="font-display text-base font-extrabold tracking-tight text-slate-900 whitespace-nowrap sm:text-lg">
                    TEAM PARTY
                  </span>
                </div>
              </div>
            </header>
          ) : lobbyTab === "rooms" ? (
            /* 1ST HOMEPAGE TOP BAR: Sub-tabs on left, ONLY Search Icon on right */
            <header className="relative z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-stone-200/80 bg-white px-3 sm:px-6">
              <div className="flex min-w-0 items-center gap-1 sm:gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back to TEAM UDAN Portal"
                  title="Back to TEAM UDAN Portal"
                  className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900"
                >
                  <ArrowLeft className="h-4.5 w-4.5" />
                </button>
                <nav aria-label="Homepage feed sections" className="flex items-center gap-4 sm:gap-6">
                  <button
                    type="button"
                    onClick={() => setLobbyTab("following")}
                    className="relative flex min-h-[44px] items-center text-sm font-bold text-stone-500 transition-colors hover:text-stone-900 whitespace-nowrap"
                  >
                    Following
                  </button>
                  <button
                    type="button"
                    onClick={() => setHomeFeedMode("explore")}
                    className={`relative flex min-h-[44px] items-center text-base transition-colors whitespace-nowrap ${
                      homeFeedMode === "explore"
                        ? "font-extrabold text-stone-950"
                        : "font-bold text-stone-500 hover:text-stone-900"
                    }`}
                  >
                    <span>Explore</span>
                    {homeFeedMode === "explore" && (
                      <span className="absolute right-1 bottom-1.5 left-1 h-[3px] rounded-full bg-[#FF3B6F]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setHomeFeedMode("party")}
                    className={`relative flex min-h-[44px] items-center text-base transition-colors whitespace-nowrap ${
                      homeFeedMode === "party"
                        ? "font-extrabold text-stone-950"
                        : "font-bold text-stone-500 hover:text-stone-900"
                    }`}
                  >
                    <span>Party</span>
                    {homeFeedMode === "party" && (
                      <span className="absolute right-1 bottom-1.5 left-1 h-[3px] rounded-full bg-[#FF3B6F]" />
                    )}
                  </button>
                </nav>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowHomeSearch((prev) => {
                    if (prev) setRoomSearchQuery("");
                    return !prev;
                  });
                }}
                aria-label="Search live rooms and Party IDs"
                title="Search live rooms and Party IDs"
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors ${
                  showHomeSearch || roomSearchQuery.trim()
                    ? "bg-rose-50 text-[#E11D48]"
                    : "text-stone-700 hover:bg-stone-100"
                }`}
              >
                <Search className="h-5 w-5" />
              </button>
            </header>
          ) : lobbyTab === "following" ? (
            /* FOLLOWING LIVE ROOMS TOP BAR */
            <header className="relative z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-stone-200/80 bg-white px-3 sm:px-6">
              <div className="flex items-center gap-1.5 sm:gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back to TEAM UDAN Portal"
                  className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-100"
                >
                  <ArrowLeft className="h-4.5 w-4.5" />
                </button>
                <h1 className="text-base font-extrabold text-stone-950 whitespace-nowrap sm:text-lg">
                  Following Live
                </h1>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    void handleOpenConnections(profile.partyId, profile.name, "following")
                  }
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-stone-700 hover:bg-stone-100 whitespace-nowrap"
                >
                  <Users className="h-3.5 w-3.5 text-[#E11D48]" />
                  <span>My Following ({profile.following?.length || 0})</span>
                </button>
                <button
                  type="button"
                  onClick={() => void loadLobbyState()}
                  aria-label="Refresh following live rooms"
                  className="flex h-11 w-11 items-center justify-center rounded-full text-stone-600 hover:bg-stone-100"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>
            </header>
          ) : lobbyTab === "messages" ? (
            /* PM / MESSAGE SECTION TOP BAR */
            <header className="relative z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-stone-200/80 bg-white px-3 sm:px-6">
              <div className="flex items-center gap-1.5 sm:gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back to TEAM UDAN Portal"
                  className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-100"
                >
                  <ArrowLeft className="h-4.5 w-4.5" />
                </button>
                <h1 className="text-lg font-extrabold tracking-tight text-stone-950">
                  Message
                </h1>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowPmSearch((prev) => {
                      if (prev) setPmSearchQuery("");
                      return !prev;
                    });
                  }}
                  aria-label="Find user to message"
                  title="Search User ID or Name to start PM"
                  className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                    showPmSearch || pmSearchQuery.trim()
                      ? "bg-rose-50 text-[#E11D48]"
                      : "text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  <Search className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void refreshDmThreads();
                    void refreshNotifications();
                  }}
                  aria-label="Refresh messages"
                  className="flex h-11 w-11 items-center justify-center rounded-full text-stone-600 hover:bg-stone-100"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>
            </header>
          ) : lobbyTab === "profile" ? (
            /* ME / PROFILE SECTION TOP BAR */
            <header className="relative z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-stone-200/80 bg-white px-3 sm:px-6">
              <div className="flex items-center gap-1.5 sm:gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back to TEAM UDAN Portal"
                  className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-100"
                >
                  <ArrowLeft className="h-4.5 w-4.5" />
                </button>
                <h1 className="text-lg font-extrabold tracking-tight text-stone-950">
                  Me
                </h1>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    void handleInspectUser(profile.partyId, {
                      partyId: profile.partyId,
                      name: profile.name,
                      dp: profile.dp,
                      gender: profile.gender,
                      dob: profile.dob,
                      age: myAge,
                      country: profile.country,
                      bio: profile.bio,
                      xp: profile.xp,
                      level: myLevelMeta.level,
                      equippedFrameId: profile.equippedFrameId,
                      equippedEntryBadgeId: profile.equippedEntryBadgeId,
                      equippedChatBubbleId: profile.equippedChatBubbleId,
                      watchMinutesTotal: 0,
                      liveMinutesTotal: 0,
                      weeklyTopGifters: pruneWeeklyTopGifters(
                        profile.weeklyTopGifters,
                        profile.weeklyTopGiftersWeekKey,
                        Date.now(),
                        50
                      ),
                      weeklyTopGiftersWeekKey: profile.weeklyTopGiftersWeekKey,
                      liveRoomId:
                        activeRoom && activeRoom.hostPartyId === profile.partyId
                          ? activeRoom.roomId
                          : null,
                      liveRoomTitle:
                        activeRoom && activeRoom.hostPartyId === profile.partyId
                          ? activeRoom.title
                          : null,
                      liveRoomLocked:
                        activeRoom && activeRoom.hostPartyId === profile.partyId
                          ? Boolean(activeRoom.isLocked)
                          : false,
                      sharesCount: profile.sharesCount,
                      isBanned,
                      isGlobalCommentMuted: isTimeRestrictionActive(
                        profile.globalCommentMutedUntilIso
                      ),
                      isOfficialAdmin: amIOfficialAdmin,
                      isPlatformAdmin: amIPlatformAdmin,
                      verifiedBadge: profile.verifiedBadge || null,
                      officialTitle:
                        profile.officialTitle ||
                        (amIOfficialAdmin
                          ? "Official Platform Founder · Built-In Admin Powers (501001)"
                          : amIPlatformAdmin
                            ? "Authorized Platform Admin"
                            : undefined),
                      followersCount: profile.followers?.length || 0,
                      followingCount: profile.following?.length || 0,
                      friendsCount: myFriendsCount,
                    })
                  }
                  title="Preview Profile Card"
                  aria-label="Preview Profile Card"
                  className="flex h-11 w-11 items-center justify-center rounded-full text-stone-700 hover:bg-stone-100"
                >
                  <UserCheck className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleOpenNotifications()}
                  title="Notifications"
                  aria-label="Notifications"
                  className="relative flex h-11 w-11 items-center justify-center rounded-full text-stone-700 hover:bg-stone-100"
                >
                  {totalBellUnread > 0 ? (
                    <BellRing className="h-5 w-5 text-[#E11D48]" />
                  ) : (
                    <Bell className="h-5 w-5" />
                  )}
                  {totalBellUnread > 0 && (
                    <span className="font-mono-tabular absolute top-1.5 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E11D48] px-1 text-[9px] font-extrabold text-white">
                      {totalBellUnread > 9 ? "9+" : totalBellUnread}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setLobbyTab("settings")}
                  title="Settings & Baggage"
                  aria-label="Settings & Baggage"
                  className="flex h-11 w-11 items-center justify-center rounded-full text-stone-700 hover:bg-stone-100"
                >
                  <Settings className="h-5 w-5" />
                </button>
              </div>
            </header>
          ) : (
            /* SETTINGS & BAGGAGE SUB-VIEW TOP BAR */
            <header className="relative z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-stone-200/80 bg-white px-3 sm:px-6">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLobbyTab("profile")}
                  aria-label="Back to Me"
                  className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl text-stone-700 hover:bg-stone-100"
                >
                  <ArrowLeft className="h-4.5 w-4.5" />
                </button>
                <h1 className="text-base font-extrabold text-stone-950 sm:text-lg">
                  Baggage &amp; Settings
                </h1>
              </div>
            </header>
          )}

          {/* Main Lobby Body */}
          <main className="relative z-10 min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-6 sm:py-4">
            <div className="mx-auto max-w-6xl">
              {loading ? (
                <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-[#5A2036]">
                  <RefreshCw className="h-6 w-6 animate-spin text-[#B45309]" />
                  <p className="text-sm font-semibold">Loading Live Party Rooms...</p>
                </div>
              ) : !profile ? (
                /* GOOGLE SIGN-IN GATE WITH MANDATORY PRIVACY POLICY AGREEMENT */
                <div className="mx-auto my-6 max-w-md overflow-hidden rounded-3xl border border-[#C8923E]/55 bg-white/95 text-center text-[#240F19] shadow-2xl backdrop-blur-md">
                  <div className="bg-gradient-to-r from-[#2D0E1B] via-[#5E162F] to-[#8E1E3B] px-6 py-5 text-white">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#FDE047]/50 bg-black/25 shadow-lg">
                      <Crown className="h-7 w-7 text-[#FDE047]" />
                    </div>
                    <h2 className="font-display mt-3 text-xl font-extrabold text-white">
                      Join TEAM PARTY Live Audio
                    </h2>
                  </div>
                  <div className="p-6">
                    <p className="text-sm leading-relaxed text-[#5C3A47]">
                      Sign in with Google to get your permanent{" "}
                      <strong className="text-[#8E1E3B]">Team Party ID</strong>, host live voice
                      rooms, unlock animated Profile Frames, and play 3D Royal Slot live inside rooms.
                    </p>

                    {/* Pre-Login Mandatory Privacy Policy & Terms Checkbox */}
                    <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-2xl border border-[#DEC49E] bg-[#FAF3E8] p-3.5 text-left text-xs text-[#3B1726]">
                      <input
                        type="checkbox"
                        checked={agreedToPrivacy}
                        onChange={(e) => setAgreedToPrivacy(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#8E1E3B]"
                      />
                      <span className="leading-relaxed">
                        I have read and agree to TEAM PARTY&apos;s{" "}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setLegalModalTab("privacy");
                          }}
                          className="font-extrabold text-[#8E1E3B] underline"
                        >
                          Privacy Policy
                        </button>
                        ,{" "}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setLegalModalTab("terms");
                          }}
                          className="font-extrabold text-[#8E1E3B] underline"
                        >
                          Terms &amp; Rules
                        </button>
                        , and{" "}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setLegalModalTab("copyright");
                          }}
                          className="font-extrabold text-[#8E1E3B] underline"
                        >
                          Copyright
                        </button>
                        .
                      </span>
                    </label>

                    <button
                      type="button"
                      disabled={signingIn || !agreedToPrivacy}
                      onClick={handleGoogleLogin}
                      className="mt-4 flex h-12 w-full items-center justify-center gap-3 rounded-2xl bg-[#2C101D] px-5 text-sm font-extrabold text-white shadow-lg transition-transform hover:bg-[#3F1629] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                        />
                        <path
                          fill="#34A853"
                          d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                        />
                      </svg>
                      <span>
                        {signingIn
                          ? "Signing in with Google..."
                          : agreedToPrivacy
                            ? "Continue with Google"
                            : "Agree to Policies Above to Sign In"}
                      </span>
                    </button>

                    {authDomainError && (
                      <div className="mt-4 rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-left">
                        <p className="text-xs font-extrabold text-rose-800">
                          Domain not authorized in Firebase Auth
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-rose-700">
                          Add this exact domain in{" "}
                          <strong>Firebase Console → Authentication → Settings → Authorized domains</strong>:
                        </p>
                        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-white px-2.5 py-2">
                          <code className="truncate font-mono-tabular text-[11px] font-bold text-[#8E1E3B]">
                            {authDomainError.hostname}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard
                                .writeText(authDomainError.hostname)
                                .then(() => onToast(`Copied domain: ${authDomainError.hostname}`))
                                .catch(() => {});
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#2C101D] px-2.5 py-1 text-[10px] font-extrabold text-[#FDE047]"
                          >
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </button>
                        </div>
                        {authDomainError.projectId && (
                          <p className="mt-1.5 text-[10px] text-rose-700">
                            Project ID:{" "}
                            <span className="font-mono-tabular font-bold">
                              {authDomainError.projectId}
                            </span>
                          </p>
                        )}
                      </div>
                    )}

                    <p className="mt-4 text-xs text-[#7D5B66]">
                      © 2026 TEAM PARTY · Your Team Party ID stays logged in until Logout.
                    </p>
                  </div>
                </div>
              ) : isBanned ? (
                /* ACCOUNT SUSPENDED SCREEN */
                <div className="mx-auto my-8 max-w-md rounded-3xl border border-rose-300 bg-white p-7 text-center text-[#240F19] shadow-2xl">
                  <ShieldAlert className="mx-auto h-12 w-12 text-rose-600" />
                  <h2 className="font-display mt-3 text-xl font-extrabold">
                    Account Suspended
                  </h2>
                  <p className="mt-2 text-sm text-rose-700">
                    {profile.banReason || "Your Party Room account has been suspended by Agency Admin."}
                  </p>
                  <p className="font-mono-tabular mt-3 text-xs font-extrabold text-[#B45309]">
                    Status: {formatRemainingRestriction(profile.bannedUntilIso)}
                  </p>
                  <p className="mt-2 text-xs text-[#6E4D59]">
                    Team Party ID: {profile.partyId}
                  </p>
                </div>
              ) : lobbyTab === "rooms" ? (
                /* SECTION 1: HOMEPAGE (ONLY SEARCH ICON TOP-RIGHT · HOST DP COVERS · EXPLORE & PARTY) */
                <div className="space-y-3 pb-24">
                  {/* Expandable Search & Filters (Triggered by top-right Search icon) */}
                  {(showHomeSearch || roomSearchQuery.trim()) && (
                    <div className="space-y-2 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
                      <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
                        <input
                          type="text"
                          value={roomSearchQuery}
                          onChange={(e) => setRoomSearchQuery(e.target.value)}
                          placeholder="Search room, host name, or Team Party ID (e.g. TP-501001)..."
                          autoFocus
                          className="h-11 w-full rounded-xl border border-stone-200 bg-stone-50 pr-9 pl-9 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#E11D48] focus:bg-white focus:outline-none"
                        />
                        {roomSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setRoomSearchQuery("")}
                            aria-label="Clear search"
                            className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-stone-500 hover:bg-stone-200/70"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <select
                          aria-label="Filter by room visibility"
                          value={roomVisibilityFilter}
                          onChange={(e) =>
                            setRoomVisibilityFilter(e.target.value as "all" | "public" | "private")
                          }
                          className="h-10 flex-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 text-xs font-bold text-stone-800 focus:border-[#E11D48] focus:outline-none sm:flex-none"
                        >
                          <option value="all">All Live ({rooms.length})</option>
                          <option value="public">Public ({publicRooms.length})</option>
                          <option value="private">Locked ({privateRooms.length})</option>
                        </select>

                        <select
                          aria-label="Filter by seat availability"
                          value={roomFilterType}
                          onChange={(e) =>
                            setRoomFilterType(e.target.value as "all" | "open_seats")
                          }
                          className="h-10 flex-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 text-xs font-bold text-stone-800 focus:border-[#E11D48] focus:outline-none sm:flex-none"
                        >
                          <option value="all">All Seats</option>
                          <option value="open_seats">Open Seats</option>
                        </select>

                        <select
                          aria-label="Filter rooms by country"
                          value={roomCountryFilter}
                          onChange={(e) => setRoomCountryFilter(e.target.value)}
                          className="h-10 flex-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 text-xs font-bold text-stone-800 focus:border-[#E11D48] focus:outline-none sm:flex-none"
                        >
                          <option value="ALL">All Countries</option>
                          {PARTY_COUNTRIES.map((c) => (
                            <option key={c.name} value={c.name}>
                              {c.flag} {c.name}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => void loadLobbyState()}
                          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                          title="Refresh Live Rooms"
                          aria-label="Refresh Live Rooms"
                        >
                          <RefreshCw className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* User ID / Profile Matches when searching */}
                  {roomSearchQuery.trim() && (
                    <div className="rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <p className="text-[11px] font-extrabold tracking-wide text-stone-500 uppercase">
                          Matching Users &amp; Party IDs
                        </p>
                        {homeUserSearching && (
                          <span className="text-[11px] font-semibold text-stone-500">
                            Searching...
                          </span>
                        )}
                      </div>
                      {!homeUserSearching && homeUserSearchResults.length === 0 ? (
                        <p className="text-xs text-stone-500">
                          No user profile found for &ldquo;{roomSearchQuery.trim()}&rdquo;.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {homeUserSearchResults.map((u) => (
                            <button
                              key={`home-user-${u.partyId}`}
                              type="button"
                              onClick={() => void handleInspectUser(u.partyId, u)}
                              className="flex items-center justify-between gap-2.5 rounded-xl border border-stone-200 bg-stone-50/70 p-2.5 text-left transition-colors hover:border-[#E11D48]/50 hover:bg-white"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <PartyAvatar
                                  dp={u.dp}
                                  name={u.name}
                                  level={u.level}
                                  frameId={u.equippedFrameId}
                                  showFrame
                                  size="md"
                                />
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <p className="truncate text-xs font-extrabold text-stone-900">
                                      {u.name}
                                    </p>
                                    <PartyVerifiedVBadge badge={u.verifiedBadge} size="xs" />
                                    <PartyLevelBadge level={u.level} size="xs" />
                                  </div>
                                  <p className="font-mono-tabular mt-0.5 text-[11px] font-bold text-[#E11D48]">
                                    {u.partyId} · {getCountryMeta(u.country).flag}
                                    {u.age !== null ? ` · ${u.age}y` : ""}
                                  </p>
                                  <p className="font-mono-tabular mt-0.5 text-[10px] text-stone-500">
                                    {u.followersCount ?? 0} Followers ·{" "}
                                    {u.isFollowingByMe ? "Following" : "Tap to inspect"}
                                  </p>
                                </div>
                              </div>
                              {u.liveRoomId && (
                                <span className="shrink-0 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                                  LIVE
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Discovery Sort & Quick Filter Strip */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
                      <button
                        type="button"
                        onClick={() => setRoomSortMode("trending")}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                          roomSortMode === "trending"
                            ? "bg-stone-900 text-white"
                            : "bg-white text-stone-600 ring-1 ring-stone-200/80 hover:text-stone-900"
                        }`}
                      >
                        <Flame className="h-3.5 w-3.5 text-rose-500" />
                        <span>Trending</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRoomSortMode("gifts")}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                          roomSortMode === "gifts"
                            ? "bg-stone-900 text-white"
                            : "bg-white text-stone-600 ring-1 ring-stone-200/80 hover:text-stone-900"
                        }`}
                      >
                        <Gift className="h-3.5 w-3.5 text-amber-500" />
                        <span>Hot Gifts</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRoomSortMode("new")}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition-colors ${
                          roomSortMode === "new"
                            ? "bg-stone-900 text-white"
                            : "bg-white text-stone-600 ring-1 ring-stone-200/80 hover:text-stone-900"
                        }`}
                      >
                        <Sparkles className="h-3.5 w-3.5 text-sky-500" />
                        <span>New</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRoomCountryFilter((prev) => (prev === "India" ? "ALL" : "India"))
                        }
                        className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                          roomCountryFilter === "India"
                            ? "bg-[#FFE4EC] text-[#E11D48]"
                            : "bg-white text-stone-600 ring-1 ring-stone-200/80 hover:text-stone-900"
                        }`}
                      >
                        🇮🇳 India
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRoomVisibilityFilter((prev) => (prev === "public" ? "all" : "public"))
                        }
                        className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                          roomVisibilityFilter === "public"
                            ? "bg-[#FFE4EC] text-[#E11D48]"
                            : "bg-white text-stone-600 ring-1 ring-stone-200/80 hover:text-stone-900"
                        }`}
                      >
                        Public ({publicRooms.length})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRoomVisibilityFilter((prev) => (prev === "private" ? "all" : "private"))
                        }
                        className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                          roomVisibilityFilter === "private"
                            ? "bg-[#FFE4EC] text-[#E11D48]"
                            : "bg-white text-stone-600 ring-1 ring-stone-200/80 hover:text-stone-900"
                        }`}
                      >
                        Locked ({privateRooms.length})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRoomFilterType((prev) =>
                            prev === "open_seats" ? "all" : "open_seats"
                          )
                        }
                        className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                          roomFilterType === "open_seats"
                            ? "bg-[#FFE4EC] text-[#E11D48]"
                            : "bg-white text-stone-600 ring-1 ring-stone-200/80 hover:text-stone-900"
                        }`}
                      >
                        Open Seats
                      </button>
                      <button
                        type="button"
                        onClick={() => void loadLobbyState()}
                        aria-label="Refresh live feed"
                        className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-stone-500 ring-1 ring-stone-200/80 hover:text-stone-900"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Host Tag Filter Strip */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
                      <button
                        type="button"
                        onClick={() => setRoomTagFilter("ALL")}
                        className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                          roomTagFilter === "ALL"
                            ? "bg-[#FFE4EC] text-[#E11D48]"
                            : "bg-white text-stone-500 ring-1 ring-stone-200/80 hover:text-stone-900"
                        }`}
                      >
                        All Tags
                      </button>
                      {PARTY_ROOM_TAG_OPTIONS.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setRoomTagFilter((prev) => (prev === tag ? "ALL" : tag))}
                          className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                            roomTagFilter === tag
                              ? "bg-[#FFE4EC] text-[#E11D48]"
                              : "bg-white text-stone-500 ring-1 ring-stone-200/80 hover:text-stone-900"
                          }`}
                        >
                          #{tag}
                        </button>
                      ))}
                    </div>
                  </div>

                  {rooms.length === 0 ? (
                    <>
                      <PartyLobbySlideBanner
                        lang={lang}
                        agencyName={agencyName}
                        userPartyId={profile.partyId}
                        userName={profile.name}
                        onToast={onToast}
                      />
                      {homeUserSearchResults.length === 0 && !homeUserSearching && (
                        <div className="rounded-2xl border border-stone-200 bg-white px-6 py-12 text-center shadow-xs">
                          <Radio className="mx-auto h-10 w-10 text-[#FF3B6F]" />
                          <h4 className="mt-3 text-base font-extrabold text-stone-900">
                            No Live Party Rooms Right Now
                          </h4>
                          <p className="mx-auto mt-1 max-w-md text-xs text-stone-500">
                            Tap Go Live below to open your room ({profile.partyId}) — your host DP
                            and room card will appear right here.
                          </p>
                        </div>
                      )}
                    </>
                  ) : filteredRooms.length === 0 ? (
                    <>
                      <PartyLobbySlideBanner
                        lang={lang}
                        agencyName={agencyName}
                        userPartyId={profile.partyId}
                        userName={profile.name}
                        onToast={onToast}
                      />
                      {homeUserSearchResults.length === 0 && !homeUserSearching && (
                        <div className="rounded-2xl border border-stone-200 bg-white px-6 py-10 text-center shadow-xs">
                          <Search className="mx-auto h-8 w-8 text-stone-400" />
                          <h4 className="mt-2.5 text-base font-extrabold text-stone-900">
                            No Rooms Match This Filter
                          </h4>
                          <button
                            type="button"
                            onClick={() => {
                              setRoomVisibilityFilter("all");
                              setRoomSearchQuery("");
                              setRoomFilterType("all");
                              setRoomCountryFilter("ALL");
                              setRoomSortMode("trending");
                              setRoomTagFilter("ALL");
                            }}
                            className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-stone-900 px-4 text-xs font-extrabold text-white"
                          >
                            <span>Reset Filters</span>
                          </button>
                        </div>
                      )}
                    </>
                  ) : homeFeedMode === "explore" ? (
                    /* EXPLORE GRID: HOST DP PIC AS PUBLIC COVER + BANNER BETWEEN CARDS */
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                        {filteredRooms.slice(0, 4).map((room) => (
                          <button
                            key={room.roomId}
                            type="button"
                            onClick={() =>
                              handleJoinRoom(room.roomId, room.isLocked, room.title)
                            }
                            className="group relative aspect-[4/4.4] w-full overflow-hidden rounded-2xl bg-stone-900 text-left shadow-sm transition-transform active:scale-[0.985]"
                          >
                            <RoomHostDpCover dp={room.hostDp} name={room.hostName} />

                            <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/45 to-transparent" />
                            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

                            {/* Top Badges */}
                            <div className="absolute top-2 right-2 left-2 flex items-center justify-between gap-1.5">
                              <span className="font-mono-tabular inline-flex items-center gap-1 rounded-md bg-black/50 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
                                <Mic className="h-2.5 w-2.5 text-[#FF3B6F]" />
                                <span>{room.seatedCount}/{room.seatCount || 9}</span>
                              </span>

                              <div className="flex items-center gap-1">
                                {room.isLocked && (
                                  <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-stone-950">
                                    <Lock className="h-2.5 w-2.5" />
                                  </span>
                                )}
                                <span className="font-mono-tabular inline-flex items-center gap-1 rounded-md bg-black/50 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
                                  <Users className="h-2.5 w-2.5 text-emerald-300" />
                                  <span>{room.viewerCount}</span>
                                </span>
                              </div>
                            </div>

                            {/* Bottom Host & Room Title */}
                            <div className="absolute right-2.5 bottom-2.5 left-2.5 text-white">
                              {Array.isArray(room.tags) && room.tags.length > 0 && (
                                <div className="mb-1 flex flex-wrap gap-1">
                                  {room.tags.slice(0, 2).map((tag) => (
                                    <span
                                      key={tag}
                                      className="rounded bg-black/55 px-1.5 py-0.5 text-[9px] font-bold text-amber-200 backdrop-blur-xs"
                                    >
                                      #{tag}
                                    </span>
                                  ))}
                                </div>
                              )}
                              <p className="truncate text-[13px] leading-tight font-extrabold drop-shadow-sm">
                                {room.title}
                              </p>
                              <div className="mt-1 flex items-center justify-between gap-1.5 text-[11px] font-semibold text-white/90">
                                <span className="flex min-w-0 items-center gap-1 truncate">
                                  <span>{getCountryMeta(room.hostCountry).flag}</span>
                                  <span className="truncate">{room.hostName}</span>
                                </span>
                                <span className="font-mono-tabular shrink-0 text-[10px] text-white/75">
                                  Lv.{room.hostLevel}
                                </span>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>

                      {/* Promotional / Agency Slide Banner right after top cards (Poppo style) */}
                      <PartyLobbySlideBanner
                        lang={lang}
                        agencyName={agencyName}
                        userPartyId={profile.partyId}
                        userName={profile.name}
                        onToast={onToast}
                      />

                      {filteredRooms.length > 4 && (
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                          {filteredRooms.slice(4).map((room) => (
                            <button
                              key={room.roomId}
                              type="button"
                              onClick={() =>
                                handleJoinRoom(room.roomId, room.isLocked, room.title)
                              }
                              className="group relative aspect-[4/4.4] w-full overflow-hidden rounded-2xl bg-stone-900 text-left shadow-sm transition-transform active:scale-[0.985]"
                            >
                              <RoomHostDpCover dp={room.hostDp} name={room.hostName} />

                              <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/45 to-transparent" />
                              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

                              <div className="absolute top-2 right-2 left-2 flex items-center justify-between gap-1.5">
                                <span className="font-mono-tabular inline-flex items-center gap-1 rounded-md bg-black/50 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
                                  <Mic className="h-2.5 w-2.5 text-[#FF3B6F]" />
                                  <span>{room.seatedCount}/{room.seatCount || 9}</span>
                                </span>

                                <div className="flex items-center gap-1">
                                  {room.isLocked && (
                                    <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-stone-950">
                                      <Lock className="h-2.5 w-2.5" />
                                    </span>
                                  )}
                                  <span className="font-mono-tabular inline-flex items-center gap-1 rounded-md bg-black/50 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
                                    <Users className="h-2.5 w-2.5 text-emerald-300" />
                                    <span>{room.viewerCount}</span>
                                  </span>
                                </div>
                              </div>

                              <div className="absolute right-2.5 bottom-2.5 left-2.5 text-white">
                                {Array.isArray(room.tags) && room.tags.length > 0 && (
                                  <div className="mb-1 flex flex-wrap gap-1">
                                    {room.tags.slice(0, 2).map((tag) => (
                                      <span
                                        key={tag}
                                        className="rounded bg-black/55 px-1.5 py-0.5 text-[9px] font-bold text-amber-200 backdrop-blur-xs"
                                      >
                                        #{tag}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                <p className="truncate text-[13px] leading-tight font-extrabold drop-shadow-sm">
                                  {room.title}
                                </p>
                                <div className="mt-1 flex items-center justify-between gap-1.5 text-[11px] font-semibold text-white/90">
                                  <span className="flex min-w-0 items-center gap-1 truncate">
                                    <span>{getCountryMeta(room.hostCountry).flag}</span>
                                    <span className="truncate">{room.hostName}</span>
                                  </span>
                                  <span className="font-mono-tabular shrink-0 text-[10px] text-white/75">
                                    Lv.{room.hostLevel}
                                  </span>
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    /* PARTY LIST MODE: HORIZONTAL CARDS WITH HOST DP THUMBNAIL + SEATED AVATARS */
                    <div className="space-y-2.5">
                      <PartyLobbySlideBanner
                        lang={lang}
                        agencyName={agencyName}
                        userPartyId={profile.partyId}
                        userName={profile.name}
                        onToast={onToast}
                      />
                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                        {filteredRooms.map((room) => {
                          const publicSeated = !room.isLocked ? room.seatedUsers || [] : [];
                          return (
                            <button
                              key={`party-row-${room.roomId}`}
                              type="button"
                              onClick={() =>
                                handleJoinRoom(room.roomId, room.isLocked, room.title)
                              }
                              className="group flex items-center gap-3 rounded-2xl border border-stone-200/90 bg-white p-2.5 text-left shadow-xs transition-all hover:border-[#FF3B6F]/50"
                            >
                              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-stone-900">
                                <RoomHostDpCover dp={room.hostDp} name={room.hostName} />
                                {room.isLocked && (
                                  <span className="absolute top-1.5 left-1.5 rounded bg-amber-400 p-0.5 text-stone-950">
                                    <Lock className="h-3 w-3" />
                                  </span>
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <h4 className="truncate text-sm font-extrabold text-stone-950">
                                    {room.title}
                                  </h4>
                                  <span className="font-mono-tabular inline-flex shrink-0 items-center gap-1 text-xs font-bold text-stone-600">
                                    <Users className="h-3.5 w-3.5 text-[#FF3B6F]" />
                                    {room.viewerCount}
                                  </span>
                                </div>

                                <p className="mt-0.5 truncate text-xs font-medium text-stone-500">
                                  {getCountryMeta(room.hostCountry).flag} {room.hostName} ·{" "}
                                  <span className="font-mono-tabular">{room.roomId}</span>
                                </p>
                                {Array.isArray(room.tags) && room.tags.length > 0 && (
                                  <div className="mt-1 flex flex-wrap gap-1">
                                    {room.tags.slice(0, 3).map((tag) => (
                                      <span
                                        key={tag}
                                        className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700"
                                      >
                                        #{tag}
                                      </span>
                                    ))}
                                  </div>
                                )}

                                <div className="mt-2 flex items-center justify-between gap-2">
                                  {room.isLocked ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                                      <Lock className="h-3 w-3" />
                                      <span>Private Room · Tap to enter PIN</span>
                                    </span>
                                  ) : publicSeated.length > 0 ? (
                                    <div className="flex items-center gap-1">
                                      {publicSeated.slice(0, 4).map((occ) => (
                                        <PartyAvatar
                                          key={`${room.roomId}-occ-${occ.partyId}`}
                                          dp={occ.dp}
                                          name={occ.name}
                                          level={occ.level}
                                          size="xs"
                                        />
                                      ))}
                                      <span className="font-mono-tabular ml-1 text-[11px] font-bold text-stone-500">
                                        {room.seatedCount}/{room.seatCount || 9} on mic
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-[11px] font-semibold text-stone-500">
                                      Open seats · {room.seatedCount}/{room.seatCount || 9}
                                    </span>
                                  )}

                                  <span className="shrink-0 rounded-lg bg-[#FFF0F4] px-2.5 py-1 text-[11px] font-extrabold text-[#E11D48]">
                                    Join
                                  </span>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : lobbyTab === "following" ? (
                /* SECTION 2: FOLLOWING LIVE ROOMS */
                <div className="space-y-3.5 pb-24">
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white px-4 py-3 shadow-xs">
                    <div>
                      <h2 className="text-sm font-extrabold text-stone-950">
                        Followed Hosts &amp; Friends Live
                      </h2>
                      <p className="text-xs text-stone-500">
                        {followedLiveRooms.length > 0
                          ? `${followedLiveRooms.length} live room${followedLiveRooms.length === 1 ? "" : "s"} from people you follow`
                          : "Live rooms hosted or joined by accounts you follow appear here."}
                      </p>
                    </div>
                    <span className="font-mono-tabular shrink-0 rounded-xl bg-rose-50 px-2.5 py-1 text-xs font-extrabold text-[#E11D48]">
                      {followedLiveRooms.length} Live
                    </span>
                  </div>

                  {followedLiveRooms.length === 0 ? (
                    <div className="rounded-2xl border border-stone-200 bg-white px-6 py-12 text-center shadow-xs">
                      <Heart className="mx-auto h-10 w-10 text-rose-300" />
                      <h3 className="mt-3 text-base font-extrabold text-stone-900">
                        No Followed Hosts Are Live Right Now
                      </h3>
                      <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-stone-500">
                        Follow hosts inside live rooms or search Team Party IDs from the Home tab
                        to see their live rooms right here.
                      </p>
                      <button
                        type="button"
                        onClick={() => setLobbyTab("rooms")}
                        className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[#FF3B6F] to-[#FF6A88] px-5 text-xs font-extrabold text-white shadow-sm"
                      >
                        <Home className="h-4 w-4" />
                        <span>Explore Live Rooms</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                      {followedLiveRooms.map((room) => (
                        <button
                          key={`followed-${room.roomId}`}
                          type="button"
                          onClick={() =>
                            handleJoinRoom(room.roomId, room.isLocked, room.title)
                          }
                          className="group relative aspect-[4/4.4] w-full overflow-hidden rounded-2xl bg-stone-900 text-left shadow-sm transition-transform active:scale-[0.985]"
                        >
                          <RoomHostDpCover dp={room.hostDp} name={room.hostName} />

                          <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/45 to-transparent" />
                          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

                          <div className="absolute top-2 right-2 left-2 flex items-center justify-between gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#FF3B6F] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                              <Heart className="h-2.5 w-2.5 fill-current" />
                              <span>Following</span>
                            </span>
                            <div className="flex items-center gap-1">
                              {room.isLocked && (
                                <span className="inline-flex items-center rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-stone-950">
                                  <Lock className="h-2.5 w-2.5" />
                                </span>
                              )}
                              <span className="font-mono-tabular inline-flex items-center gap-1 rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                <Users className="h-2.5 w-2.5 text-emerald-300" />
                                <span>{room.viewerCount}</span>
                              </span>
                            </div>
                          </div>

                          <div className="absolute right-2.5 bottom-2.5 left-2.5 text-white">
                            <p className="truncate text-[13px] leading-tight font-extrabold drop-shadow-sm">
                              {room.title}
                            </p>
                            <div className="mt-1 flex items-center justify-between gap-1.5 text-[11px] font-semibold text-white/90">
                              <span className="flex min-w-0 items-center gap-1 truncate">
                                <span>{getCountryMeta(room.hostCountry).flag}</span>
                                <span className="truncate">{room.hostName}</span>
                              </span>
                              <span className="font-mono-tabular shrink-0 text-[10px] text-white/75">
                                {room.seatedCount}/{room.seatCount || 9}
                              </span>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : lobbyTab === "messages" ? (
                /* SECTION 3: PM / MESSAGES INBOX SECTION */
                <div className="space-y-3 pb-10">
                  {/* Expandable Search to Start New 1-on-1 PM */}
                  {(showPmSearch || pmSearchQuery.trim()) && (
                    <div className="space-y-2.5 rounded-2xl border border-stone-200 bg-white p-3 shadow-xs">
                      <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
                        <input
                          type="text"
                          value={pmSearchQuery}
                          onChange={(e) => setPmSearchQuery(e.target.value)}
                          placeholder="Search Team Party ID or Name to message..."
                          autoFocus
                          className="h-11 w-full rounded-xl border border-stone-200 bg-stone-50 pr-9 pl-9 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#E11D48] focus:bg-white focus:outline-none"
                        />
                        {pmSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setPmSearchQuery("")}
                            aria-label="Clear PM user search"
                            className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-stone-500 hover:bg-stone-200/70"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      {pmSearchQuery.trim() && (
                        <div>
                          {pmSearching ? (
                            <p className="text-xs text-stone-500">Searching users...</p>
                          ) : pmSearchResults.length === 0 ? (
                            <p className="text-xs text-stone-500">
                              No user found for &ldquo;{pmSearchQuery.trim()}&rdquo;.
                            </p>
                          ) : (
                            <div className="divide-y divide-stone-100">
                              {pmSearchResults.map((u) => (
                                <button
                                  key={`pm-find-${u.partyId}`}
                                  type="button"
                                  onClick={() => void handleOpenPmWithUser(u.partyId, u)}
                                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-stone-50"
                                >
                                  <div className="flex min-w-0 items-center gap-2.5">
                                    <PartyAvatar
                                      dp={u.dp}
                                      name={u.name}
                                      level={u.level}
                                      frameId={u.equippedFrameId}
                                      showFrame
                                      size="sm"
                                    />
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <p className="truncate text-sm font-bold text-stone-900">
                                          {u.name}
                                        </p>
                                        <PartyVerifiedVBadge badge={u.verifiedBadge} size="xs" />
                                        <PartyLevelBadge level={u.level} size="xs" />
                                      </div>
                                      <p className="font-mono-tabular text-[11px] text-stone-500">
                                        {u.partyId} · {getCountryMeta(u.country).flag}
                                      </p>
                                    </div>
                                  </div>
                                  <span className="shrink-0 rounded-xl bg-[#FFF0F4] px-3 py-1.5 text-xs font-extrabold text-[#E11D48]">
                                    Message
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Quick-Chat Partner Strip */}
                  {dmThreads.length > 0 && (
                    <div className="rounded-2xl border border-stone-200/80 bg-white px-3 py-3 shadow-xs">
                      <p className="mb-2 text-[11px] font-extrabold tracking-wide text-stone-400 uppercase">
                        Recent Chats
                      </p>
                      <div className="flex items-center gap-3 overflow-x-auto pb-1 [scrollbar-width:none]">
                        {dmThreads.slice(0, 12).map((thread) => (
                          <button
                            key={`quick-pm-${thread.conversationId}`}
                            type="button"
                            onClick={() =>
                              void handleOpenPmWithUser(thread.partner.partyId, thread.partner)
                            }
                            className="flex w-16 shrink-0 flex-col items-center gap-1 text-center"
                          >
                            <div className="relative">
                              <PartyAvatar
                                dp={thread.partner.dp}
                                name={thread.partner.name}
                                level={thread.partner.level}
                                frameId={thread.partner.equippedFrameId}
                                showFrame
                                size="md"
                              />
                              {thread.unreadCount > 0 && (
                                <span className="font-mono-tabular absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FF3B6F] px-1 text-[9px] font-extrabold text-white">
                                  {thread.unreadCount}
                                </span>
                              )}
                            </div>
                            <span className="w-full truncate text-[11px] font-semibold text-stone-700">
                              {thread.partner.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Inbox List: System Messages + Activity + 1-on-1 PM Threads */}
                  <div className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-xs">
                    <button
                      type="button"
                      onClick={() => void handleOpenNotifications("system")}
                      className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-stone-50"
                    >
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF3B6F] to-[#E11D48] text-white shadow-xs">
                        <Megaphone className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold text-stone-950">
                            System Messages
                          </span>
                          {systemMessages[0]?.createdAtIso && (
                            <span className="font-mono-tabular text-[11px] text-stone-400">
                              {formatPmInboxTime(systemMessages[0].createdAtIso)}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-stone-500">
                          {systemMessages[0]
                            ? `${systemMessages[0].title}: ${systemMessages[0].message}`
                            : "Official TEAM PARTY notices & broadcasts."}
                        </p>
                      </div>
                      {unreadSystemCount > 0 && (
                        <span className="font-mono-tabular flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[#FF3B6F] px-1.5 text-[10px] font-extrabold text-white">
                          {unreadSystemCount}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleOpenNotifications("activity")}
                      className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-stone-50"
                    >
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-xs">
                        <Bell className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold text-stone-950">
                            Followers &amp; Activity
                          </span>
                          {notifications[0]?.createdAtIso && (
                            <span className="font-mono-tabular text-[11px] text-stone-400">
                              {formatPmInboxTime(notifications[0].createdAtIso)}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-stone-500">
                          {notifications[0]
                            ? notifications[0].message
                            : "New followers, room alerts & level-up updates."}
                        </p>
                      </div>
                      {unreadNotifCount > 0 && (
                        <span className="font-mono-tabular flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[#FF3B6F] px-1.5 text-[10px] font-extrabold text-white">
                          {unreadNotifCount}
                        </span>
                      )}
                    </button>

                    {dmLoadingThreads && dmThreads.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs font-semibold text-stone-500">
                        Loading your private messages...
                      </div>
                    ) : dmThreads.length === 0 ? (
                      <div className="px-6 py-10 text-center">
                        <MessageCircle className="mx-auto h-9 w-9 text-stone-300" />
                        <p className="mt-2.5 text-sm font-extrabold text-stone-800">
                          No Private Messages Yet
                        </p>
                        <p className="mx-auto mt-1 max-w-xs text-xs text-stone-500">
                          Tap the Search icon above or tap PM on any user&apos;s profile to start a
                          1-on-1 chat.
                        </p>
                        <button
                          type="button"
                          onClick={() => setShowPmSearch(true)}
                          className="mt-3.5 inline-flex h-10 items-center gap-1.5 rounded-xl bg-stone-900 px-4 text-xs font-extrabold text-white"
                        >
                          <Search className="h-3.5 w-3.5" />
                          <span>Find User to PM</span>
                        </button>
                      </div>
                    ) : (
                      dmThreads.map((thread) => {
                        const isMine = thread.lastMessage.fromPartyId === profile.partyId;
                        return (
                          <button
                            key={thread.conversationId}
                            type="button"
                            onClick={() =>
                              void handleOpenPmWithUser(thread.partner.partyId, thread.partner)
                            }
                            className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-stone-50"
                          >
                            <div className="shrink-0">
                              <PartyAvatar
                                dp={thread.partner.dp}
                                name={thread.partner.name}
                                level={thread.partner.level}
                                frameId={thread.partner.equippedFrameId}
                                showFrame
                                size="md"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-1.5">
                                  <span className="truncate text-sm font-extrabold text-stone-950">
                                    {thread.partner.name}
                                  </span>
                                  <PartyLevelBadge level={thread.partner.level} size="xs" />
                                </div>
                                <span className="font-mono-tabular shrink-0 text-[11px] text-stone-400">
                                  {formatPmInboxTime(thread.lastMessage.createdAtIso)}
                                </span>
                              </div>
                              <div className="mt-0.5 flex items-center justify-between gap-2">
                                <p className="flex min-w-0 items-center gap-1 truncate text-xs text-stone-500">
                                  {isMine &&
                                    (thread.lastMessage.read ? (
                                      <CheckCheck
                                        className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                                        aria-label="Seen"
                                      />
                                    ) : (
                                      <Check
                                        className="h-3.5 w-3.5 shrink-0 text-stone-400"
                                        aria-label="Sent"
                                      />
                                    ))}
                                  <span className="truncate">{thread.lastMessage.text}</span>
                                </p>
                                {thread.unreadCount > 0 && (
                                  <span className="font-mono-tabular flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[#FF3B6F] px-1.5 text-[10px] font-extrabold text-white">
                                    {thread.unreadCount}
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : lobbyTab === "profile" ? (
                /* SECTION 4: ME / PROFILE SECTION (CLEAN POPPO LAYOUT WITH EXISTING FEATURES ONLY) */
                <div className="space-y-3 pb-10">
                  {(() => {
                    const buildMyFullProfileCard = (): PartyPublicUserCard => ({
                      partyId: profile.partyId,
                      name: profile.name,
                      dp: profile.dp,
                      gender: profile.gender,
                      dob: profile.dob,
                      age: myAge,
                      country: profile.country,
                      bio: profile.bio,
                      xp: profile.xp,
                      level: myLevelMeta.level,
                      equippedFrameId: profile.equippedFrameId,
                      equippedEntryBadgeId: profile.equippedEntryBadgeId,
                      equippedChatBubbleId: profile.equippedChatBubbleId,
                      watchMinutesTotal: 0,
                      liveMinutesTotal: 0,
                      sharesCount: profile.sharesCount,
                      isBanned,
                      isGlobalCommentMuted: isTimeRestrictionActive(
                        profile.globalCommentMutedUntilIso
                      ),
                      isOfficialAdmin: amIOfficialAdmin,
                      isPlatformAdmin: amIPlatformAdmin,
                      verifiedBadge: profile.verifiedBadge || null,
                      officialTitle:
                        profile.officialTitle ||
                        (amIOfficialAdmin
                          ? "Official Platform Founder · Built-In Admin Powers (501001)"
                          : amIPlatformAdmin
                            ? "Authorized Platform Admin"
                            : undefined),
                      followersCount: profile.followers?.length || 0,
                      followingCount: profile.following?.length || 0,
                      friendsCount: myFriendsCount,
                      isOnline: true,
                      lastOnlineAtIso: profile.lastOnlineAtIso,
                      lastOfflineAtIso: profile.lastOfflineAtIso,
                      liveRoomId:
                        activeRoom && activeRoom.hostPartyId === profile.partyId
                          ? activeRoom.roomId
                          : null,
                      liveRoomTitle:
                        activeRoom && activeRoom.hostPartyId === profile.partyId
                          ? activeRoom.title
                          : null,
                      liveRoomLocked:
                        activeRoom && activeRoom.hostPartyId === profile.partyId
                          ? Boolean(activeRoom.isLocked)
                          : false,
                      weeklyTopGifters: pruneWeeklyTopGifters(
                        profile.weeklyTopGifters,
                        profile.weeklyTopGiftersWeekKey,
                        Date.now(),
                        50
                      ),
                      weeklyTopGiftersWeekKey: profile.weeklyTopGiftersWeekKey,
                    });

                    const openMyCard = () =>
                      void handleInspectUser(profile.partyId, buildMyFullProfileCard());

                    const openMyFullProfile = () => {
                      setFullProfileUser(buildMyFullProfileCard());
                      void fetchPartyUserCard(profile.partyId)
                        .then((fresh) => {
                          if (fresh?.user) {
                            setFullProfileUser((prev) =>
                              prev && prev.partyId === fresh.user.partyId
                                ? { ...prev, ...fresh.user }
                                : prev
                            );
                          }
                        })
                        .catch(() => {});
                    };

                    return (
                      <>
                        {/* Identity Row + Clean 4-Stat Strip */}
                        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-4">
                              <button
                                type="button"
                                onClick={openMyCard}
                                aria-label="Preview profile card"
                                className="shrink-0 rounded-full p-1 transition-transform active:scale-95"
                              >
                                <PartyAvatar
                                  dp={profile.dp}
                                  name={profile.name}
                                  level={myLevelMeta.level}
                                  frameId={profile.equippedFrameId}
                                  showFrame
                                  size="lg"
                                />
                              </button>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <h2 className="truncate text-lg font-extrabold text-stone-950">
                                    {profile.name}
                                  </h2>
                                  <PartyVerifiedVBadge badge={profile.verifiedBadge} size="sm" />
                                  {amIOfficialAdmin ? (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-[#2C101D] px-1.5 py-0.5 text-[10px] font-black text-[#FDE047]">
                                      <Crown className="h-3 w-3" />
                                      <span>501001</span>
                                    </span>
                                  ) : amIPlatformAdmin ? (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-indigo-700 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                                      <ShieldCheck className="h-3 w-3" />
                                      <span>ADMIN</span>
                                    </span>
                                  ) : null}
                                </div>

                                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-semibold text-stone-600">
                                    {getCountryMeta(profile.country).flag}
                                  </span>
                                  <PartyLevelBadge xp={profile.xp} size="xs" />
                                  {myAge !== null && (
                                    <span
                                      className={`font-mono-tabular inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                                        profile.gender === "female"
                                          ? "border-rose-200 bg-rose-50 text-rose-600"
                                          : profile.gender === "male"
                                            ? "border-sky-200 bg-sky-50 text-sky-600"
                                            : "border-purple-200 bg-purple-50 text-purple-600"
                                      }`}
                                    >
                                      {profile.gender === "female"
                                        ? "♀"
                                        : profile.gender === "male"
                                          ? "♂"
                                          : "✦"}{" "}
                                      {myAge}
                                    </span>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={copyMyPartyId}
                                  className="font-mono-tabular mt-1 inline-flex items-center gap-1 text-xs font-bold text-stone-500 hover:text-[#E11D48]"
                                >
                                  <span>ID: {profile.partyId}</span>
                                  {copiedId ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={openMyFullProfile}
                              aria-label="Open full profile"
                              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                            >
                              <ChevronRight className="h-5 w-5" />
                            </button>
                          </div>

                          {/* Clean 4-Column Unboxed Metrics Strip */}
                          <div className="mt-4 grid grid-cols-4 border-t border-stone-100 pt-3 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                void handleOpenConnections(
                                  profile.partyId,
                                  profile.name,
                                  "friends"
                                )
                              }
                              className="rounded-xl py-1 hover:bg-stone-50"
                            >
                              <p className="font-mono-tabular text-base font-extrabold text-stone-950">
                                {myFriendsCount.toLocaleString("en-IN")}
                              </p>
                              <p className="text-[11px] font-medium text-stone-500">Friends</p>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleOpenConnections(
                                  profile.partyId,
                                  profile.name,
                                  "following"
                                )
                              }
                              className="rounded-xl py-1 hover:bg-stone-50"
                            >
                              <p className="font-mono-tabular text-base font-extrabold text-stone-950">
                                {(profile.following?.length ?? 0).toLocaleString("en-IN")}
                              </p>
                              <p className="text-[11px] font-medium text-stone-500">Following</p>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleOpenConnections(
                                  profile.partyId,
                                  profile.name,
                                  "followers"
                                )
                              }
                              className="rounded-xl py-1 hover:bg-stone-50"
                            >
                              <p className="font-mono-tabular text-base font-extrabold text-stone-950">
                                {(profile.followers?.length ?? 0).toLocaleString("en-IN")}
                              </p>
                              <p className="text-[11px] font-medium text-stone-500">Followers</p>
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowLevelRulesModal(true)}
                              className="rounded-xl py-1 hover:bg-stone-50"
                            >
                              <p className="font-mono-tabular text-sm font-extrabold text-[#E11D48] sm:text-base">
                                Lv.{myLevelMeta.level}
                              </p>
                              <p className="text-[11px] font-medium text-stone-500">
                                Level
                              </p>
                            </button>
                          </div>
                        </div>

                        {/* Clean White Dual-Currency Wallet Card */}
                        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                                <Wallet className="h-4 w-4" />
                              </div>
                              <div>
                                <p className="text-xs font-extrabold text-stone-950">Wallet</p>
                              </div>
                            </div>
                            <span
                              className={`rounded-lg px-2 py-1 text-[10px] font-extrabold ${
                                serviceSettings.walletServiceEnabled
                                  ? "bg-emerald-50 text-emerald-700"
                                  : amIPlatformAdmin
                                    ? "bg-amber-50 text-amber-800"
                                    : "bg-stone-100 text-stone-600"
                              }`}
                            >
                              {serviceSettings.walletServiceEnabled
                                ? "Live"
                                : amIPlatformAdmin
                                  ? "Admin Trial"
                                  : "Coming Soon"}
                            </span>
                          </div>

                          <div className="mt-3 grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                setWalletInitialTab("coins");
                                setShowWalletModal(true);
                              }}
                              aria-label={`Open ${PARTY_WALLET_CONFIG.coinName} wallet`}
                              className="group rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-left transition-colors hover:border-amber-300 hover:bg-amber-50 active:scale-[0.98]"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900">
                                  <Coins className="h-3.5 w-3.5 text-amber-600" />
                                  <span>{PARTY_WALLET_CONFIG.coinName}</span>
                                </div>
                                <ChevronRight className="h-3.5 w-3.5 text-amber-500/80 transition-transform group-hover:translate-x-0.5" />
                              </div>
                              <p className="font-mono-tabular mt-1.5 text-lg font-black text-stone-950">
                                {Math.max(0, Math.round(profile.walletCoins ?? walletCredits)).toLocaleString("en-IN")}
                              </p>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setWalletInitialTab("withdraw");
                                setShowWalletModal(true);
                              }}
                              aria-label={`Open ${PARTY_WALLET_CONFIG.diamondName} balance`}
                              className="group rounded-xl border border-sky-200/80 bg-sky-50/70 p-3.5 text-left transition-colors hover:border-sky-300 hover:bg-sky-50 active:scale-[0.98]"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-900">
                                  <Gem className="h-3.5 w-3.5 text-sky-600" />
                                  <span>{PARTY_WALLET_CONFIG.diamondName}</span>
                                </div>
                                <ChevronRight className="h-3.5 w-3.5 text-sky-500/80 transition-transform group-hover:translate-x-0.5" />
                              </div>
                              <p className="font-mono-tabular mt-1.5 text-lg font-black text-stone-950">
                                {Math.max(0, Math.round(profile.withdrawalDiamonds ?? 0)).toLocaleString("en-IN")}
                              </p>
                            </button>
                          </div>
                        </div>

                        {/* Poppo-Style 4-Column Feature Grid (Real Features Only) */}
                        <div className="grid grid-cols-4 gap-2 rounded-2xl border border-stone-200/80 bg-white p-3.5 shadow-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setRoomVisibility("public");
                              setRoomMap("square-grid");
                              setShowCreateModal(true);
                            }}
                            className="flex flex-col items-center gap-1.5 rounded-xl py-2 text-center hover:bg-stone-50"
                          >
                            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-[#E11D48]">
                              <Mic className="h-5 w-5" />
                            </span>
                            <span className="text-[11px] font-bold text-stone-800">Go Live</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setInRoomLudoMode("closed");
                              setLudoDefaultMode("solo");
                              setShowLudoModal(true);
                            }}
                            className="flex flex-col items-center gap-1.5 rounded-xl py-2 text-center hover:bg-stone-50"
                          >
                            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                              <Dices className="h-5 w-5" />
                            </span>
                            <span className="text-[11px] font-bold text-stone-800">Play Ludo</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setBaggageOpen(true);
                              setLobbyTab("settings");
                            }}
                            className="flex flex-col items-center gap-1.5 rounded-xl py-2 text-center hover:bg-stone-50"
                          >
                            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
                              <Package className="h-5 w-5" />
                            </span>
                            <span className="text-[11px] font-bold text-stone-800">Baggage</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setShowLevelRulesModal(true)}
                            className="flex flex-col items-center gap-1.5 rounded-xl py-2 text-center hover:bg-stone-50"
                          >
                            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-50 text-orange-600">
                              <Trophy className="h-5 w-5" />
                            </span>
                            <span className="text-[11px] font-bold text-stone-800">
                              Level Rules
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setLobbyTab("messages")}
                            className="relative flex flex-col items-center gap-1.5 rounded-xl py-2 text-center hover:bg-stone-50"
                          >
                            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                              <MessageCircle className="h-5 w-5" />
                            </span>
                            <span className="text-[11px] font-bold text-stone-800">Messages</span>
                            {dmTotalUnread > 0 && (
                              <span className="font-mono-tabular absolute top-1.5 right-3 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FF3B6F] px-1 text-[9px] font-extrabold text-white">
                                {dmTotalUnread}
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setShowBlacklistModal(true)}
                            className="flex flex-col items-center gap-1.5 rounded-xl py-2 text-center hover:bg-stone-50"
                          >
                            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-stone-100 text-stone-700">
                              <Ban className="h-5 w-5" />
                            </span>
                            <span className="text-[11px] font-bold text-stone-800">Blacklist</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleOpenNotifications()}
                            className="relative flex flex-col items-center gap-1.5 rounded-xl py-2 text-center hover:bg-stone-50"
                          >
                            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                              <Megaphone className="h-5 w-5" />
                            </span>
                            <span className="text-[11px] font-bold text-stone-800">Notices</span>
                            {totalBellUnread > 0 && (
                              <span className="font-mono-tabular absolute top-1.5 right-3 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FF3B6F] px-1 text-[9px] font-extrabold text-white">
                                {totalBellUnread}
                              </span>
                            )}
                          </button>

                          {amIPlatformAdmin ? (
                            <button
                              type="button"
                              onClick={() => setShowPlatformAdminModal(true)}
                              className="flex flex-col items-center gap-1.5 rounded-xl py-2 text-center hover:bg-stone-50"
                            >
                              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2C101D] text-[#FDE047]">
                                <ShieldCheck className="h-5 w-5" />
                              </span>
                              <span className="text-[11px] font-bold text-stone-800">
                                Admin Powers
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setLobbyTab("settings")}
                              className="flex flex-col items-center gap-1.5 rounded-xl py-2 text-center hover:bg-stone-50"
                            >
                              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-stone-100 text-stone-700">
                                <Settings className="h-5 w-5" />
                              </span>
                              <span className="text-[11px] font-bold text-stone-800">Settings</span>
                            </button>
                          )}
                        </div>

                        {/* Promo / Agency Banner */}
                        <PartyLobbySlideBanner
                          lang={lang}
                          agencyName={agencyName}
                          userPartyId={profile.partyId}
                          userName={profile.name}
                          onToast={onToast}
                        />

                        {/* Clean White Menu List Rows */}
                        <div className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-xs">
                          <button
                            type="button"
                            onClick={() => setShowAgencyModal(true)}
                            className="flex h-12 w-full items-center justify-between px-4 text-left hover:bg-stone-50"
                          >
                            <span className="flex items-center gap-3 text-sm font-bold text-stone-800">
                              <Briefcase className="h-4.5 w-4.5 text-indigo-600" />
                              <span>My Agency</span>
                            </span>
                            <span className="flex items-center gap-1.5 text-xs font-extrabold text-indigo-600">
                              <span>
                                {(profile.agentLevel || 0) >= 1
                                  ? `Agency Management · Lv.${profile.agentLevel}`
                                  : profile.connectedAgentPartyId
                                    ? "Joined"
                                    : "Join via Code"}
                              </span>
                              <ChevronRight className="h-4 w-4 text-stone-400" />
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setShowProfileModal(true)}
                            className="flex h-12 w-full items-center justify-between px-4 text-left hover:bg-stone-50"
                          >
                            <span className="flex items-center gap-3 text-sm font-bold text-stone-800">
                              <Edit3 className="h-4.5 w-4.5 text-[#E11D48]" />
                              <span>Edit Profile &amp; Bio</span>
                            </span>
                            <ChevronRight className="h-4 w-4 text-stone-400" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setBaggageOpen(true);
                              setLobbyTab("settings");
                            }}
                            className="flex h-12 w-full items-center justify-between px-4 text-left hover:bg-stone-50"
                          >
                            <span className="flex items-center gap-3 text-sm font-bold text-stone-800">
                              <Package className="h-4.5 w-4.5 text-violet-600" />
                              <span>My Baggage (Frames · Vehicles · Bubbles)</span>
                            </span>
                            <ChevronRight className="h-4 w-4 text-stone-400" />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void handleRequestBrowserNotifications({ openModalIfBlocked: true })
                            }
                            className="flex h-12 w-full items-center justify-between px-4 text-left hover:bg-stone-50"
                          >
                            <span className="flex items-center gap-3 text-sm font-bold text-stone-800">
                              <BellRing className="h-4.5 w-4.5 text-emerald-600" />
                              <span>Browser Room Alerts</span>
                            </span>
                            <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#E11D48] uppercase">
                              <span>
                                {browserNotifPerm === "granted"
                                  ? "ON"
                                  : browserNotifPerm === "denied"
                                    ? "Enable"
                                    : "Allow"}
                              </span>
                              <ChevronRight className="h-4 w-4 text-stone-400" />
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setShowBlacklistModal(true)}
                            className="flex h-12 w-full items-center justify-between px-4 text-left hover:bg-stone-50"
                          >
                            <span className="flex items-center gap-3 text-sm font-bold text-stone-800">
                              <Ban className="h-4.5 w-4.5 text-rose-600" />
                              <span>Blocked / Blacklist</span>
                            </span>
                            <span className="flex items-center gap-1.5 text-xs font-bold text-stone-500">
                              <span className="font-mono-tabular">{blacklistedUsers.length}</span>
                              <ChevronRight className="h-4 w-4 text-stone-400" />
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setLegalModalTab("privacy")}
                            className="flex h-12 w-full items-center justify-between px-4 text-left hover:bg-stone-50"
                          >
                            <span className="flex items-center gap-3 text-sm font-bold text-stone-800">
                              <FileText className="h-4.5 w-4.5 text-amber-600" />
                              <span>Privacy Policy &amp; Terms</span>
                            </span>
                            <ChevronRight className="h-4 w-4 text-stone-400" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setLegalModalTab("copyright")}
                            className="flex h-12 w-full items-center justify-between px-4 text-left hover:bg-stone-50"
                          >
                            <span className="flex items-center gap-3 text-sm font-bold text-stone-800">
                              <Copyright className="h-4.5 w-4.5 text-stone-600" />
                              <span>Copyright Notice</span>
                            </span>
                            <ChevronRight className="h-4 w-4 text-stone-400" />
                          </button>

                          <button
                            type="button"
                            onClick={onClose}
                            className="flex h-12 w-full items-center justify-between px-4 text-left hover:bg-stone-50"
                          >
                            <span className="flex items-center gap-3 text-sm font-bold text-stone-800">
                              <ArrowLeft className="h-4.5 w-4.5 text-stone-600" />
                              <span>Back to TEAM UDAN Portal</span>
                            </span>
                            <ChevronRight className="h-4 w-4 text-stone-400" />
                          </button>

                          <button
                            type="button"
                            onClick={handleLogout}
                            className="flex h-12 w-full items-center justify-between px-4 text-left hover:bg-rose-50"
                          >
                            <span className="flex items-center gap-3 text-sm font-bold text-rose-600">
                              <LogOut className="h-4.5 w-4.5" />
                              <span>Logout of TEAM PARTY</span>
                            </span>
                            <ChevronRight className="h-4 w-4 text-rose-300" />
                          </button>
                        </div>
                      </>
                    );
                  })()}
                </div>
              ) : (
                /* TAB 5: SETTINGS · BAGGAGE INVENTORY · PRIVACY POLICY · LOGOUT */
                <div className="space-y-4 pb-8">
                  {/* Account Actions */}
                  <div className="rounded-3xl border border-[#D4B48C] bg-white/95 p-5 text-[#240F19] shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <PartyAvatar
                          dp={profile.dp}
                          name={profile.name}
                          level={myLevelMeta.level}
                          frameId={profile.equippedFrameId}
                          showFrame
                          size="lg"
                        />
                        <div>
                          <h3 className="font-display text-lg font-extrabold text-[#240F19]">
                            {profile.name}
                          </h3>
                          <p className="font-mono-tabular text-xs font-bold text-[#8E1E3B]">
                            Permanent TP &amp; Room ID: {profile.partyId}
                          </p>
                          <p className="text-[11px] text-[#6E4D59]">
                            Level {myLevelMeta.level} · {myLevelMeta.tierTitle}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setShowProfileModal(true)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8E1E3B] to-[#C8923E] px-4 text-xs font-extrabold text-white shadow-md hover:brightness-110"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit Profile</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowLevelRulesModal(true)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#C8923E] bg-[#2C101D] px-3.5 text-xs font-extrabold text-[#FDE047] hover:bg-[#3F1629]"
                        >
                          <Trophy className="h-3.5 w-3.5" />
                          <span>Level Rules</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* BAGGAGE DROPDOWN ACCORDION: Collapsed by default + Horizontal Slide Inventory */}
                  <div className="overflow-hidden rounded-3xl border border-[#D4B48C] bg-white/95 text-[#240F19] shadow-sm">
                    <button
                      type="button"
                      onClick={() => setBaggageOpen((prev) => !prev)}
                      aria-expanded={baggageOpen}
                      className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-[#FCF7EF]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#DEC49E] bg-[#FCF7EF] text-[#8E1E3B]">
                          <Package className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-base font-extrabold text-[#240F19]">
                              My Baggage
                            </h3>
                            <PartyLevelBadge xp={profile.xp} size="xs" />
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[#6E4D59]">
                            {getPartyProfileFrame(myLevelMeta.level, profile.equippedFrameId).name} ·{" "}
                            {getPartyEntryBadge(myLevelMeta.level, profile.equippedEntryBadgeId).icon}{" "}
                            {getPartyEntryBadge(myLevelMeta.level, profile.equippedEntryBadgeId).title} ·{" "}
                            {getPartyRoomTheme(
                              myLevelMeta.level,
                              profile.equippedBgId,
                              Boolean(profile.isOfficialAdmin || profile.isPlatformAdmin)
                            ).name}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="hidden text-[11px] font-extrabold text-[#8E1E3B] sm:inline">
                          {baggageOpen ? "Hide" : "Open Props"}
                        </span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#DEC49E] bg-[#FCF7EF] text-[#8E1E3B]">
                          <ChevronDown
                            className={`h-4 w-4 transition-transform duration-200 ${
                              baggageOpen ? "rotate-180" : ""
                            }`}
                          />
                        </span>
                      </div>
                    </button>

                    <AnimatePresence initial={false}>
                      {baggageOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22 }}
                          className="overflow-hidden border-t border-[#EADBC7]"
                        >
                          <div className="space-y-3 px-5 py-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="inline-flex flex-wrap rounded-xl border border-[#DEC49E] bg-[#FCF7EF] p-1">
                                <button
                                  type="button"
                                  onClick={() => setBaggageCategory("frames")}
                                  className={`h-8 rounded-lg px-3 text-xs font-extrabold transition-colors ${
                                    baggageCategory === "frames"
                                      ? "bg-[#2C101D] text-[#FDE047]"
                                      : "text-[#6E4D59] hover:text-[#240F19]"
                                  }`}
                                >
                                  Royal Frames ({PARTY_PROFILE_FRAMES.length})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setBaggageCategory("badges")}
                                  className={`h-8 rounded-lg px-3 text-xs font-extrabold transition-colors ${
                                    baggageCategory === "badges"
                                      ? "bg-[#2C101D] text-[#FDE047]"
                                      : "text-[#6E4D59] hover:text-[#240F19]"
                                  }`}
                                >
                                  Vehicles &amp; Domes ({PARTY_ENTRY_BADGES.length})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setBaggageCategory("bubbles")}
                                  className={`h-8 rounded-lg px-3 text-xs font-extrabold transition-colors ${
                                    baggageCategory === "bubbles"
                                      ? "bg-[#2C101D] text-[#FDE047]"
                                      : "text-[#6E4D59] hover:text-[#240F19]"
                                  }`}
                                >
                                  Chat Bubbles ({PARTY_CHAT_BUBBLES.length})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setBaggageCategory("backgrounds")}
                                  className={`h-8 rounded-lg px-3 text-xs font-extrabold transition-colors ${
                                    baggageCategory === "backgrounds"
                                      ? "bg-[#2C101D] text-[#FDE047]"
                                      : "text-[#6E4D59] hover:text-[#240F19]"
                                  }`}
                                >
                                  Backgrounds ({PARTY_ROOM_THEMES.length})
                                </button>
                              </div>
                              <span className="text-[11px] font-bold text-[#8E6A75]">
                                Slide sideways →
                              </span>
                            </div>

                            {baggageCategory === "frames" ? (
                              <div className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-2">
                                {PARTY_PROFILE_FRAMES.map((frame) => {
                                  const unlocked = myLevelMeta.level >= frame.minLevel;
                                  const activeFrame = getPartyProfileFrame(
                                    myLevelMeta.level,
                                    profile.equippedFrameId
                                  );
                                  const isEquipped = unlocked && activeFrame.id === frame.id;
                                  return (
                                    <div
                                      key={frame.id}
                                      className={`flex w-52 shrink-0 snap-start flex-col justify-between rounded-2xl border p-3 transition-colors ${
                                        isEquipped
                                          ? "border-[#C8923E] bg-[#2C101D] text-white shadow-md"
                                          : unlocked
                                            ? "border-[#DEC49E] bg-[#FCF7EF] text-[#240F19] hover:border-[#8E1E3B]"
                                            : "border-[#E6D9C7] bg-[#F5EFE6] text-[#7D5B66] opacity-70"
                                      }`}
                                    >
                                      <div className="flex items-center gap-2.5">
                                        <PartyAvatar
                                          dp={profile.dp}
                                          name={profile.name}
                                          level={Math.max(myLevelMeta.level, frame.minLevel)}
                                          frameId={frame.id}
                                          showFrame
                                          size="md"
                                        />
                                        <div className="min-w-0">
                                          <p className="truncate text-xs font-extrabold">
                                            {frame.name}
                                          </p>
                                          <p
                                            className="font-mono-tabular text-[10px] font-bold"
                                            style={{
                                              color: isEquipped ? frame.secondaryHex : "#8E1E3B",
                                            }}
                                          >
                                            {unlocked
                                              ? `Unlocked · ${frame.rangeLabel}`
                                              : `🔒 Lv.${frame.minLevel}`}
                                          </p>
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        disabled={!unlocked || isEquipped || equippingBaggage}
                                        onClick={() => void handleEquipBaggage({ frameId: frame.id })}
                                        className={`mt-2.5 flex h-9 w-full items-center justify-center gap-1 rounded-xl text-[11px] font-extrabold transition-colors ${
                                          isEquipped
                                            ? "bg-emerald-600 text-white"
                                            : unlocked
                                              ? "bg-gradient-to-r from-[#8E1E3B] to-[#C8923E] text-white hover:brightness-105"
                                              : "border border-[#DEC49E] bg-white text-[#7D5B66]"
                                        }`}
                                      >
                                        {isEquipped ? (
                                          <>
                                            <Check className="h-3.5 w-3.5" />
                                            <span>Equipped</span>
                                          </>
                                        ) : unlocked ? (
                                          <span>Use Frame</span>
                                        ) : (
                                          <>
                                            <Lock className="h-3 w-3" />
                                            <span>Lv.{frame.minLevel}</span>
                                          </>
                                        )}
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : baggageCategory === "badges" ? (
                              <div className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-2">
                                {PARTY_ENTRY_BADGES.map((badge) => {
                                  const unlocked = myLevelMeta.level >= badge.minLevel;
                                  const activeBadge = getPartyEntryBadge(
                                    myLevelMeta.level,
                                    profile.equippedEntryBadgeId
                                  );
                                  const isEquipped = unlocked && activeBadge.id === badge.id;
                                  return (
                                    <div
                                      key={badge.id}
                                      className={`flex w-64 shrink-0 snap-start flex-col justify-between gap-2.5 rounded-2xl border p-3 ${
                                        isEquipped
                                          ? "border-[#C8923E] bg-[#2C101D] text-white shadow-md"
                                          : unlocked
                                            ? "border-[#DEC49E] bg-[#FCF7EF] text-[#240F19]"
                                            : "border-[#E6D9C7] bg-[#F5EFE6] text-[#7D5B66] opacity-70"
                                      }`}
                                    >
                                      <div className="flex min-w-0 items-center gap-2.5">
                                        <div
                                          className={`flex shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br p-1 ${badge.bannerGradient} ${badge.borderClass}`}
                                        >
                                          <PartyEntryVehicleArtwork
                                            level={badge.minLevel}
                                            entryBadgeId={badge.id}
                                            size="sm"
                                          />
                                        </div>
                                        <div className="min-w-0">
                                          <p className="truncate text-xs font-extrabold">
                                            {badge.vehicleName}
                                          </p>
                                          <p className="truncate text-[10px] font-semibold opacity-80">
                                            {badge.domeLabel}
                                          </p>
                                          <p
                                            className={`text-[10px] font-bold ${
                                              isEquipped ? badge.textClass : "text-[#8E1E3B]"
                                            }`}
                                          >
                                            {unlocked
                                              ? badge.rangeLabel
                                              : `🔒 Unlocks at Lv.${badge.minLevel}`}
                                          </p>
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        disabled={!unlocked || isEquipped || equippingBaggage}
                                        onClick={() =>
                                          void handleEquipBaggage({ entryBadgeId: badge.id })
                                        }
                                        className={`h-9 w-full rounded-xl text-[11px] font-extrabold ${
                                          isEquipped
                                            ? "bg-emerald-600 text-white"
                                            : unlocked
                                              ? "bg-[#2C101D] text-[#FDE047] hover:bg-[#3F1629]"
                                              : "border border-[#DEC49E] bg-white text-[#7D5B66]"
                                        }`}
                                      >
                                        {isEquipped
                                          ? "Equipped"
                                          : unlocked
                                            ? "Equip Vehicle"
                                            : `🔒 Lv.${badge.minLevel}`}
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : baggageCategory === "bubbles" ? (
                              <div className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-2">
                                {PARTY_CHAT_BUBBLES.map((bubble) => {
                                  const unlocked = myLevelMeta.level >= bubble.minLevel;
                                  const activeBubble = getPartyChatBubble(
                                    myLevelMeta.level,
                                    profile.equippedChatBubbleId
                                  );
                                  const isEquipped = unlocked && activeBubble.id === bubble.id;
                                  return (
                                    <div
                                      key={bubble.id}
                                      className={`flex w-64 shrink-0 snap-start flex-col justify-between gap-2.5 rounded-2xl border p-3 ${
                                        isEquipped
                                          ? "border-[#C8923E] bg-[#2C101D] text-white shadow-md"
                                          : unlocked
                                            ? "border-[#DEC49E] bg-[#FCF7EF] text-[#240F19]"
                                            : "border-[#E6D9C7] bg-[#F5EFE6] text-[#7D5B66] opacity-70"
                                      }`}
                                    >
                                      <div>
                                        <div
                                          className={`relative overflow-hidden rounded-xl px-2.5 py-2 text-[11px] ${bubble.containerClass} ${bubble.bodyTextClass}`}
                                        >
                                          <span
                                            aria-hidden="true"
                                            className={`pointer-events-none absolute inset-x-2 top-0 h-[1.5px] bg-gradient-to-r from-transparent ${bubble.topTrimClass} to-transparent`}
                                          />
                                          <span className="mr-1">{bubble.gemEmoji}</span>
                                          <span className={`font-extrabold ${bubble.nameTextClass}`}>
                                            {profile.name.split(" ")[0]}
                                          </span>
                                          <span>: Welcome to my Royal Party!</span>
                                        </div>
                                        <p className="mt-2 truncate text-xs font-extrabold">
                                          {bubble.name}
                                        </p>
                                        <p
                                          className="font-mono-tabular text-[10px] font-bold"
                                          style={{
                                            color: isEquipped ? bubble.accentHex : "#8E1E3B",
                                          }}
                                        >
                                          {unlocked
                                            ? `Unlocked · ${bubble.rangeLabel}`
                                            : `🔒 Unlocks at Lv.${bubble.minLevel}`}
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        disabled={!unlocked || isEquipped || equippingBaggage}
                                        onClick={() =>
                                          void handleEquipBaggage({ chatBubbleId: bubble.id })
                                        }
                                        className={`h-9 w-full rounded-xl text-[11px] font-extrabold ${
                                          isEquipped
                                            ? "bg-emerald-600 text-white"
                                            : unlocked
                                              ? "bg-[#2C101D] text-[#FDE047] hover:bg-[#3F1629]"
                                              : "border border-[#DEC49E] bg-white text-[#7D5B66]"
                                        }`}
                                      >
                                        {isEquipped
                                          ? "Equipped"
                                          : unlocked
                                            ? "Equip Bubble"
                                            : `🔒 Lv.${bubble.minLevel}`}
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-2">
                                {PARTY_ROOM_THEMES.map((theme) => {
                                  const isAdminUser = Boolean(
                                    profile.isOfficialAdmin || profile.isPlatformAdmin
                                  );
                                  const unlocked = isPartyRoomThemeUnlocked(
                                    myLevelMeta.level,
                                    theme.id,
                                    isAdminUser
                                  );
                                  const activeBg = getPartyRoomTheme(
                                    myLevelMeta.level,
                                    profile.equippedBgId,
                                    isAdminUser
                                  );
                                  const isEquipped = unlocked && activeBg.id === theme.id;
                                  return (
                                    <div
                                      key={theme.id}
                                      className={`flex w-60 shrink-0 snap-start flex-col justify-between gap-2.5 rounded-2xl border p-2.5 ${
                                        isEquipped
                                          ? "border-[#C8923E] bg-[#2C101D] text-white shadow-md"
                                          : unlocked
                                            ? "border-[#DEC49E] bg-[#FCF7EF] text-[#240F19]"
                                            : "border-[#E6D9C7] bg-[#F5EFE6] text-[#7D5B66] opacity-80"
                                      }`}
                                    >
                                      <div>
                                        <div className="relative h-20 w-full overflow-hidden rounded-xl border border-black/15">
                                          <img
                                            src={THEME_BG_IMAGES[theme.id] || royalCrownPartyBg}
                                            alt={theme.name}
                                            className={`h-full w-full object-cover ${!unlocked ? "grayscale-[45%] brightness-75" : ""}`}
                                          />
                                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                                          <span className="absolute top-1.5 left-1.5 rounded-md bg-black/65 px-1.5 py-0.5 text-[9px] font-black text-amber-200 backdrop-blur-xs">
                                            {theme.mood}
                                          </span>
                                          {!unlocked && (
                                            <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-xs font-black text-white">
                                              <Lock className="mr-1 h-3.5 w-3.5" />
                                              Lv.{theme.minLevel}
                                            </span>
                                          )}
                                        </div>
                                        <p className="mt-2 truncate text-xs font-extrabold">
                                          {theme.name}
                                        </p>
                                        <p
                                          className="font-mono-tabular text-[10px] font-bold"
                                          style={{
                                            color: isEquipped ? theme.accentHex : "#8E1E3B",
                                          }}
                                        >
                                          {unlocked
                                            ? `Unlocked · Lv.${theme.minLevel}+`
                                            : `🔒 Unlocks at Lv.${theme.minLevel}`}
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        disabled={!unlocked || isEquipped || equippingBaggage}
                                        onClick={() => {
                                          setRoomTheme(theme.id);
                                          void handleEquipBaggage({ bgId: theme.id });
                                        }}
                                        className={`h-9 w-full rounded-xl text-[11px] font-extrabold ${
                                          isEquipped
                                            ? "bg-emerald-600 text-white"
                                            : unlocked
                                              ? "bg-[#2C101D] text-[#FDE047] hover:bg-[#3F1629]"
                                              : "border border-[#DEC49E] bg-white text-[#7D5B66]"
                                        }`}
                                      >
                                        {isEquipped
                                          ? "Equipped"
                                          : unlocked
                                            ? "Use Background"
                                            : `🔒 Lv.${theme.minLevel}`}
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Privacy Policy, Safety, Notifications & Logout */}
                  <div className="rounded-3xl border border-[#D4B48C] bg-white/95 p-5 text-[#240F19] shadow-sm">
                    <h3 className="font-display flex items-center gap-2 text-base font-extrabold">
                      <Shield className="h-4 w-4 text-[#8E1E3B]" />
                      <span>Privacy, Safety &amp; Account</span>
                    </h3>
                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      <button
                        type="button"
                        onClick={() => setShowBlacklistModal(true)}
                        className="flex h-11 items-center justify-between rounded-xl border border-[#DEC49E] bg-[#FCF7EF] px-3.5 text-xs font-bold text-[#240F19] hover:bg-[#F3E7D4]"
                      >
                        <span className="flex items-center gap-2">
                          <Ban className="h-4 w-4 text-rose-600" />
                          <span>Blocked / Blacklist</span>
                        </span>
                        <span className="font-mono-tabular font-extrabold text-[#8E1E3B]">
                          {blacklistedUsers.length}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void handleRequestBrowserNotifications({ openModalIfBlocked: true })
                        }
                        className="flex h-11 items-center justify-between rounded-xl border border-[#DEC49E] bg-[#FCF7EF] px-3.5 text-xs font-bold text-[#240F19] hover:bg-[#F3E7D4]"
                      >
                        <span className="flex items-center gap-2">
                          <BellRing className="h-4 w-4 text-emerald-700" />
                          <span>Browser Alerts</span>
                        </span>
                        <span className="text-[10px] font-extrabold text-[#8E1E3B] uppercase">
                          {browserNotifPerm === "granted"
                            ? "ON"
                            : browserNotifPerm === "denied"
                              ? "Enable"
                              : "Allow"}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setLegalModalTab("privacy")}
                        className="flex h-11 items-center justify-between rounded-xl border border-[#DEC49E] bg-[#FCF7EF] px-3.5 text-xs font-bold text-[#240F19] hover:bg-[#F3E7D4]"
                      >
                        <span className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-[#B45309]" />
                          <span>Privacy Policy</span>
                        </span>
                        <span className="text-[10px] font-extrabold text-[#8E1E3B]">View →</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setLegalModalTab("terms")}
                        className="flex h-11 items-center justify-between rounded-xl border border-[#DEC49E] bg-[#FCF7EF] px-3.5 text-xs font-bold text-[#240F19] hover:bg-[#F3E7D4]"
                      >
                        <span className="flex items-center gap-2">
                          <ShieldCheck className="h-4 w-4 text-sky-700" />
                          <span>Terms &amp; Rules</span>
                        </span>
                        <span className="text-[10px] font-extrabold text-[#8E1E3B]">View →</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setLegalModalTab("copyright")}
                        className="flex h-11 items-center justify-between rounded-xl border border-[#DEC49E] bg-[#FCF7EF] px-3.5 text-xs font-bold text-[#240F19] hover:bg-[#F3E7D4]"
                      >
                        <span className="flex items-center gap-2">
                          <Copyright className="h-4 w-4 text-[#8E1E3B]" />
                          <span>Copyright Notice</span>
                        </span>
                        <span className="text-[10px] font-extrabold text-[#8E1E3B]">View →</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex h-11 items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 text-xs font-extrabold text-rose-700 hover:bg-rose-100"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>Logout of TEAM PARTY</span>
                      </button>
                    </div>

                    <div className="mt-4 flex items-center justify-center gap-2 border-t border-[#EADBC7] pt-3 text-center text-[10px] font-extrabold tracking-[0.18em] text-[#7D5B66] uppercase">
                      <Copyright className="h-3.5 w-3.5 text-[#8E1E3B]" />
                      <span>© 2026 TEAM PARTY · Official Copyright Watermark</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </main>

          {/* FLOATING GO LIVE CTA + CLEAN POPPO 4-TAB BOTTOM NAVIGATION (HOME · FOLLOWING · MESSAGE · ME) */}
          {profile && !isBanned && (
            <>
              {(lobbyTab === "rooms" || lobbyTab === "following") && (
                <button
                  type="button"
                  onClick={() => {
                    setRoomVisibility("public");
                    setShowCreateModal(true);
                  }}
                  title="Go Live · Start Party Room"
                  className="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-[#FF2E63] via-[#FF3B6F] to-[#FF6A88] px-4 text-xs font-extrabold text-white shadow-[0_10px_28px_rgba(255,46,99,0.38)] transition-transform hover:brightness-105 active:scale-95 sm:right-6"
                >
                  <Mic className="h-4 w-4" />
                  <span>Go Live</span>
                </button>
              )}

              <nav
                aria-label="TEAM PARTY navigation"
                className="relative z-20 shrink-0 border-t border-stone-200/90 bg-white/98 px-2 py-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] backdrop-blur-xl"
              >
                <div className="mx-auto grid max-w-lg grid-cols-4 gap-1">
                  <button
                    type="button"
                    onClick={() => setLobbyTab("rooms")}
                    className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] transition-colors ${
                      lobbyTab === "rooms"
                        ? "font-extrabold text-[#FF3B6F]"
                        : "font-semibold text-stone-500 hover:text-stone-900"
                    }`}
                  >
                    <Home className="h-5 w-5" />
                    <span>Home</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLobbyTab("following")}
                    className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] transition-colors ${
                      lobbyTab === "following"
                        ? "font-extrabold text-[#FF3B6F]"
                        : "font-semibold text-stone-500 hover:text-stone-900"
                    }`}
                  >
                    <Heart
                      className={`h-5 w-5 ${lobbyTab === "following" ? "fill-current" : ""}`}
                    />
                    <span>Following</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLobbyTab("messages")}
                    className={`relative flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] transition-colors ${
                      lobbyTab === "messages"
                        ? "font-extrabold text-[#FF3B6F]"
                        : "font-semibold text-stone-500 hover:text-stone-900"
                    }`}
                  >
                    <div className="relative">
                      <MessageCircle className="h-5 w-5" />
                      {dmTotalUnread + totalBellUnread > 0 && (
                        <span className="font-mono-tabular absolute -top-1 -right-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FF3B6F] px-1 text-[9px] font-extrabold text-white">
                          {dmTotalUnread + totalBellUnread > 99
                            ? "99+"
                            : dmTotalUnread + totalBellUnread}
                        </span>
                      )}
                    </div>
                    <span>Message</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLobbyTab("profile")}
                    className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] transition-colors ${
                      lobbyTab === "profile" || lobbyTab === "settings"
                        ? "font-extrabold text-[#FF3B6F]"
                        : "font-semibold text-stone-500 hover:text-stone-900"
                    }`}
                  >
                    <User className="h-5 w-5" />
                    <span>Me</span>
                  </button>
                </div>
              </nav>
            </>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* FULL-PAGE 1: PROFILE SETUP & EDITOR (COUNTRY LOCKED TO ADMIN)     */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showProfileModal && profile && (
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[150] flex h-[100dvh] w-screen flex-col overflow-hidden bg-slate-50 text-slate-900"
          >
            {/* Sticky Full-Page Header with Back Arrow */}
            <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                {profile.profileCompleted && (
                  <button
                    type="button"
                    onClick={() => setShowProfileModal(false)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    aria-label="Back"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                )}
                <div className="min-w-0">
                  <h3 className="font-display truncate text-base font-extrabold text-slate-900 sm:text-lg">
                    {profile.profileCompleted ? "Edit Party Profile" : "Complete Your Party Profile"}
                  </h3>
                  <p className="font-mono-tabular truncate text-[11px] font-bold text-rose-600">
                    Unique Team Party ID: {profile.partyId}
                  </p>
                </div>
              </div>
              <PartyLevelBadge xp={profile.xp} size="sm" />
            </header>

            <form
              onSubmit={handleSaveProfile}
              className="flex min-h-0 flex-1 flex-col overflow-y-auto"
            >
              <div className="mx-auto w-full max-w-lg flex-1 space-y-4 px-4 py-5 pb-10 sm:px-6">
                {/* My Private Social Circle Directly Inside Profile (Friends · Followers · Following) */}
                {profile.profileCompleted && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                        <Users className="h-3.5 w-3.5 text-rose-600" />
                        <span>My Social Circle</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500">
                        <Lock className="h-3 w-3" />
                        <span>Private · Only You</span>
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileModal(false);
                          void handleOpenConnections(profile.partyId, profile.name, "friends");
                        }}
                        className="rounded-xl border border-amber-200 bg-amber-50 px-2 py-2 text-center transition-colors hover:bg-amber-100"
                      >
                        <p className="font-mono-tabular text-base font-extrabold text-amber-800">
                          {myFriendsCount.toLocaleString("en-IN")}
                        </p>
                        <p className="text-[10px] font-extrabold text-amber-900">Friends</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileModal(false);
                          void handleOpenConnections(profile.partyId, profile.name, "followers");
                        }}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-center transition-colors hover:bg-slate-100"
                      >
                        <p className="font-mono-tabular text-base font-extrabold text-slate-900">
                          {(profile.followers?.length ?? 0).toLocaleString("en-IN")}
                        </p>
                        <p className="text-[10px] font-extrabold text-slate-600">Followers</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileModal(false);
                          void handleOpenConnections(profile.partyId, profile.name, "following");
                        }}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-center transition-colors hover:bg-slate-100"
                      >
                        <p className="font-mono-tabular text-base font-extrabold text-slate-900">
                          {(profile.following?.length ?? 0).toLocaleString("en-IN")}
                        </p>
                        <p className="text-[10px] font-extrabold text-slate-600">Following</p>
                      </button>
                    </div>
                  </div>
                )}

                {/* Avatar Preview + Upload + Presets */}
                <div className="flex items-center gap-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                  <div className="shrink-0 p-1.5">
                    <PartyAvatar
                      dp={editDp}
                      name={editName || profile.name}
                      level={myLevelMeta.level}
                      frameId={profile.equippedFrameId}
                      showFrame
                      size="lg"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100">
                        <Upload className="h-3.5 w-3.5 text-rose-600" />
                        <span>{uploadingDp ? "Processing..." : "Upload Photo DP"}</span>
                        <input
                          ref={dpFileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            void handleDpFileUpload(file);
                          }}
                        />
                      </label>
                      {editDp !== profile.dp && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[10px] font-extrabold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Ready to Save</span>
                        </span>
                      )}
                    </div>
                    {dpUploadError && (
                      <p className="text-[11px] font-semibold text-rose-600">{dpUploadError}</p>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      {SLOT_PRESET_AVATARS.map((av) => (
                        <button
                          key={av.id}
                          type="button"
                          onClick={() => {
                            setDpUploadError("");
                            setEditDp(av.id);
                          }}
                          className={`rounded-full p-0.5 ${
                            editDp === av.id ? "ring-2 ring-rose-600" : "opacity-75 hover:opacity-100"
                          }`}
                        >
                          <PartyAvatar dp={av.id} name={av.label} size="xs" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Display Name
                    </label>
                    <input
                      type="text"
                      maxLength={42}
                      value={editName}
                      onChange={(e) => {
                        setEditName(e.target.value);
                        if (profileSaveError) setProfileSaveError("");
                      }}
                      placeholder="Enter your display name"
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        Gender
                      </label>
                      <select
                        value={editGender}
                        onChange={(e) => setEditGender(e.target.value as PartyGender)}
                        className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none"
                      >
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        Date of Birth{" "}
                        {editDob && calculateAgeFromDob(editDob) !== null && (
                          <span className="text-rose-600">
                            ({calculateAgeFromDob(editDob)} yrs)
                          </span>
                        )}
                      </label>
                      <input
                        type="date"
                        value={editDob}
                        onChange={(e) => {
                          setEditDob(e.target.value);
                          if (profileSaveError) setProfileSaveError("");
                        }}
                        className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 flex items-center justify-between text-xs font-bold text-slate-700">
                      <span className="flex items-center gap-1.5">
                        <Globe className="h-3.5 w-3.5 text-rose-600" />
                        <span>Country</span>
                      </span>
                      {profile.profileCompleted && (
                        <span className="text-[10px] font-semibold text-amber-700">
                          Locked · Only Admin can change Country
                        </span>
                      )}
                    </label>
                    <select
                      value={editCountry}
                      disabled={profile.profileCompleted}
                      onChange={(e) => setEditCountry(e.target.value)}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 disabled:cursor-not-allowed disabled:opacity-65"
                    >
                      {PARTY_COUNTRIES.map((c) => (
                        <option key={c.code} value={c.name}>
                          {c.flag} {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 flex items-center justify-between text-xs font-bold text-slate-700">
                      <span>Short Bio</span>
                      <span className="font-mono-tabular text-[10px] text-slate-400">
                        {editBio.length}/140
                      </span>
                    </label>
                    <textarea
                      rows={3}
                      maxLength={140}
                      value={editBio}
                      onChange={(e) => {
                        setEditBio(e.target.value);
                        if (profileSaveError) setProfileSaveError("");
                      }}
                      placeholder="Tell party guests about yourself..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {profileSaveError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
                    {profileSaveError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingProfile || uploadingDp}
                  className="h-12 w-full rounded-xl bg-gradient-to-r from-[#FF3D71] to-[#E11D48] text-sm font-extrabold text-white shadow-md hover:brightness-105 disabled:opacity-60"
                >
                  {savingProfile ? "Saving Profile..." : "Save Party Profile"}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 2: CLEAN GO LIVE SETUP (6 / 9 / 12 SEAT GRID + SQUARE STAGE)*/}
      {/* ================================================================= */}
      <AnimatePresence>
        {showCreateModal && profile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCreateModal(false)}
            className="fixed inset-0 z-[150] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          >
            <motion.form
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleCreateRoom}
              className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5 text-slate-900">
                <div className="flex items-center gap-2.5">
                  <PartyAvatar dp={profile.dp} name={profile.name} size="sm" />
                  <div>
                    <h3 className="font-display flex items-center gap-1.5 text-base font-extrabold text-slate-900">
                      <Crown className="h-4 w-4 text-rose-600" />
                      <span>Go Live · Party Room</span>
                    </h3>
                    <p className="font-mono-tabular mt-0.5 text-[11px] font-bold text-rose-600">
                      Room ID: {profile.partyId} · DP Cover Auto-Synced
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3.5 p-5">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Room Name
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={48}
                      value={roomTitle}
                      onChange={(e) => setRoomTitle(e.target.value)}
                      placeholder="e.g. Royal Vanijya Music Lounge"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Room Privacy
                    </label>
                    <select
                      value={roomVisibility}
                      onChange={(e) => {
                        const v = e.target.value as "public" | "private";
                        setRoomVisibility(v);
                        if (v === "public") setRoomPin("");
                      }}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none"
                    >
                      <option value="public">Public Room (Open)</option>
                      <option value="private">🔒 Private PIN Room</option>
                    </select>
                  </div>
                </div>

                {roomVisibility === "private" && (
                  <div>
                    <label className="mb-1 block text-xs font-bold text-rose-600">
                      Private Room PIN (4–8 digits)
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      required
                      maxLength={8}
                      value={roomPin}
                      onChange={(e) => setRoomPin(e.target.value.replace(/\D/g, ""))}
                      placeholder="Enter 4–8 digit Private Room PIN"
                      className="h-10 w-full rounded-xl border border-rose-300 bg-slate-50 px-3.5 font-mono-tabular text-sm font-bold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                )}

                {/* Level-Gated Room Background Picker */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                      <Palette className="h-3.5 w-3.5 text-rose-600" />
                      <span>Room Background (Level Privilege)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowLevelRulesModal(true)}
                      className="text-[10px] font-extrabold text-rose-600 hover:underline"
                    >
                      View Unlocks
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {PARTY_ROOM_THEMES.map((t) => {
                      const isAdminUser = Boolean(
                        profile.isOfficialAdmin || profile.isPlatformAdmin
                      );
                      const unlocked = isPartyRoomThemeUnlocked(
                        myLevelMeta.level,
                        t.id,
                        isAdminUser
                      );
                      const selected =
                        roomTheme === t.id ||
                        (!roomTheme &&
                          getPartyRoomTheme(myLevelMeta.level, profile.equippedBgId, isAdminUser)
                            .id === t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            if (!unlocked) {
                              onToast(`Reach Lv.${t.minLevel} to unlock ${t.name} background.`);
                              return;
                            }
                            setRoomTheme(t.id);
                          }}
                          className={`group relative h-14 overflow-hidden rounded-xl border-2 text-left transition-all ${
                            selected && unlocked
                              ? "border-rose-600 ring-2 ring-rose-300"
                              : unlocked
                                ? "border-slate-200 opacity-95 hover:opacity-100"
                                : "border-slate-200 opacity-70"
                          }`}
                        >
                          <img
                            src={THEME_BG_IMAGES[t.id] || royalCrownPartyBg}
                            alt={t.name}
                            className={`h-full w-full object-cover ${!unlocked ? "grayscale-[50%] brightness-70" : ""}`}
                          />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                          <p className="absolute right-1.5 bottom-1 left-1.5 truncate text-[9.5px] font-extrabold text-white">
                            {t.name}
                          </p>
                          {!unlocked && (
                            <span className="absolute top-1 right-1 inline-flex items-center gap-0.5 rounded bg-black/75 px-1 py-0.5 text-[8px] font-black text-amber-200">
                              <Lock className="h-2.5 w-2.5" />
                              Lv.{t.minLevel}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Seat Grid Selector: 6 | 9 | 12 | 16 Seats */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                      <LayoutGrid className="h-3.5 w-3.5 text-rose-600" />
                      <span>Poppo Chair Stage (Seats)</span>
                    </label>
                    <span className="text-[10px] font-bold text-slate-500">
                      Layouts &amp; Themes in Hub
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {([6, 9, 12, 16] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setRoomSeatCount(cnt)}
                        className={`flex flex-col items-center justify-center rounded-2xl border-2 py-2.5 text-center transition-all ${
                          roomSeatCount === cnt
                            ? "border-rose-600 bg-rose-600 text-white shadow-sm"
                            : "border-slate-200 bg-slate-50 text-slate-900 hover:border-rose-300"
                        }`}
                      >
                        <span className="font-mono-tabular text-sm font-black sm:text-base">
                          {cnt}
                        </span>
                        <span
                          className={`text-[9.5px] font-bold ${
                            roomSeatCount === cnt ? "text-rose-100" : "text-slate-500"
                          }`}
                        >
                          Seats
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Host Room Tags (Pick up to 5)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {PARTY_ROOM_TAG_OPTIONS.map((tag) => {
                      const active = roomTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() =>
                            setRoomTags((prev) => {
                              if (prev.includes(tag)) {
                                const remaining = prev.filter((t) => t !== tag);
                                return remaining.length > 0 ? remaining : [tag];
                              }
                              if (prev.length >= 5) {
                                onToast("You can select up to 5 room tags.");
                                return prev;
                              }
                              return [...prev, tag];
                            })
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                            active
                              ? "border-rose-600 bg-rose-600 text-white"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:border-rose-300"
                          }`}
                        >
                          #{tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Room Welcome Notice
                  </label>
                  <input
                    type="text"
                    maxLength={140}
                    value={roomNotice}
                    onChange={(e) => setRoomNotice(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={creatingRoom}
                  className="mt-1 h-11 w-full rounded-xl bg-gradient-to-r from-[#FF3D71] to-[#E11D48] text-sm font-extrabold text-white shadow-md hover:brightness-105 disabled:opacity-60"
                >
                  {creatingRoom
                    ? "Opening Party Stage..."
                    : roomVisibility === "private"
                      ? `Go Live (${roomSeatCount} Seats · PIN)`
                      : `Go Live Directly (${roomSeatCount} Seats)`}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 3: ENTER PIN FOR LOCKED PARTY ROOM                          */}
      {/* ================================================================= */}
      <AnimatePresence>
        {pinPromptRoom && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPinPromptRoom(null)}
            className="fixed inset-0 z-[160] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <motion.form
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSubmitPinJoin}
              className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-slate-900">
                  <Lock className="h-4 w-4 text-rose-600" />
                  <span>Enter Room PIN</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setPinPromptRoom(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                &ldquo;{pinPromptRoom.title}&rdquo; is PIN-protected. Enter the room PIN to join.
              </p>
              <input
                type="password"
                inputMode="numeric"
                autoFocus
                maxLength={8}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ""))}
                placeholder="Enter 4–8 digit PIN"
                className="mt-4 h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-center font-mono-tabular text-lg font-extrabold tracking-widest text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={pinInput.length < 4}
                className="mt-4 h-11 w-full rounded-xl bg-rose-600 text-sm font-extrabold text-white shadow-sm hover:bg-rose-500 disabled:opacity-45"
              >
                Unlock &amp; Enter Room
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 4: COMPACT POPPO-LIVE STYLE PROFILE BOTTOM SHEET            */}
      {/* ================================================================= */}
      <AnimatePresence>
        {inspectedUser && (() => {
          const safeXp = Number(inspectedUser.xp ?? 0) || 0;
          const lv = calculatePartyLevel(safeXp);
          const isInspectedOfficial = Boolean(
            inspectedUser.isOfficialAdmin || isOfficialPlatformId(inspectedUser.partyId)
          );
          const isInspectedPlatformAdmin = Boolean(
            isInspectedOfficial || inspectedUser.isPlatformAdmin
          );
          const palette = getProfileCardPalette(
            isInspectedOfficial ? Math.max(50, lv.level) : lv.level
          );
          const genderGlyph =
            inspectedUser.gender === "female"
              ? "♀"
              : inspectedUser.gender === "male"
                ? "♂"
                : "✦";
          const isOwnProfileCard = Boolean(
            profile && inspectedUser.partyId === profile.partyId
          );
          const isTargetHost = Boolean(
            activeRoom && inspectedUser.partyId === activeRoom.hostPartyId
          );
          const isTargetRoomAdmin = Boolean(
            activeRoom &&
              !isTargetHost &&
              (activeRoom.roomAdmins || []).some(
                (id) => id.toLowerCase() === inspectedUser.partyId.toLowerCase()
              )
          );
          const liveSeat = activeRoom
            ? inspectedSeat ||
              activeRoom.seats.find(
                (s) => s.occupantPartyId === inspectedUser.partyId
              ) ||
              null
            : null;
          const isUserSeatedInRoom = Boolean(
            activeRoom &&
              activeRoom.seats.some((s) => s.occupantPartyId === inspectedUser.partyId)
          );
          const canShowModeration = Boolean(
            (amIHost || amIRoomAdmin) &&
              profile &&
              activeRoom &&
              !isOwnProfileCard &&
              !isTargetHost
          );
          const modCheck = canShowModeration
            ? canIModerateUser(inspectedUser.partyId, lv.level)
            : { allowed: false, reason: "" };

          const closeInspectedCard = () => {
            setShowProfileMoreMenu(false);
            setInspectedUser(null);
            setInspectedSeat(null);
          };

          const drawerHasHeroPhoto =
            Boolean(inspectedUser.dp) &&
            (inspectedUser.dp.startsWith("https://") ||
              inspectedUser.dp.startsWith("data:image/"));
          const drawerPresetSpec =
            SLOT_PRESET_AVATARS.find((item) => item.id === inspectedUser.dp) ||
            SLOT_PRESET_AVATARS[0];
          const drawerInitials = (inspectedUser.name || "U")
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0]?.toUpperCase() || "")
            .join("");
          const drawerPresence = formatOnlinePresenceLabel(inspectedUser);
          const drawerIsHostingLive = Boolean(inspectedUser.liveRoomId);

          return (
            <motion.div
              key="inspected-user-card-modal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeInspectedCard}
              className="fixed inset-0 z-[170] flex items-end justify-center bg-black/65 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
            >
              <motion.div
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 40, opacity: 0 }}
                transition={{ type: "spring", damping: 28, stiffness: 340 }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (showProfileMoreMenu) setShowProfileMoreMenu(false);
                }}
                className="relative flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] bg-[#FFFDF9] text-stone-900 shadow-[0_-12px_45px_rgba(0,0,0,0.42)] sm:rounded-[28px]"
              >
                {/* TOP HALF: Half-Screen Full-Bleed DP Hero (Unclipped, tap to open Full Profile) */}
                <div className="relative h-[42dvh] min-h-[250px] max-h-[340px] w-full shrink-0 overflow-hidden bg-[#1D0F16]">
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectedUser;
                      closeInspectedCard();
                      setFullProfileUser(target);
                    }}
                    title="Tap DP to view full profile"
                    aria-label={`Open full profile for ${inspectedUser.name}`}
                    className="block h-full w-full text-left"
                  >
                    {drawerHasHeroPhoto ? (
                      <img
                        key={inspectedUser.dp}
                        src={inspectedUser.dp}
                        alt={inspectedUser.name}
                        referrerPolicy="no-referrer"
                        decoding="async"
                        className="h-full w-full object-cover object-[50%_22%]"
                      />
                    ) : (
                      <div
                        className="relative flex h-full w-full items-center justify-center"
                        style={{
                          background: `linear-gradient(145deg, ${drawerPresetSpec.bgFrom}, ${drawerPresetSpec.bgTo})`,
                        }}
                      >
                        <div
                          className="flex h-28 w-28 items-center justify-center rounded-full border-4 shadow-[0_14px_40px_rgba(0,0,0,0.42)]"
                          style={{
                            borderColor: drawerPresetSpec.ring,
                            background: `linear-gradient(135deg, ${drawerPresetSpec.bgFrom}, ${drawerPresetSpec.bgTo})`,
                            color: drawerPresetSpec.accent,
                          }}
                        >
                          <span className="font-display text-4xl font-black tracking-tight">
                            {drawerInitials || "TU"}
                          </span>
                        </div>
                      </div>
                    )}
                  </button>

                  {/* Top/Bottom subtle scrims */}
                  <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/55 to-transparent" />
                  <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/50 to-transparent" />

                  {/* Top-Left Report & Clean Status (LIVE ONLY when hosting, else Online / Offline · X ago) */}
                  <div className="absolute top-3.5 left-3.5 z-20 flex items-center gap-1.5">
                    {!isOwnProfileCard && profile && (
                      <button
                        type="button"
                        onClick={() => {
                          const target = {
                            partyId: inspectedUser.partyId,
                            name: inspectedUser.name,
                            dp: inspectedUser.dp,
                          };
                          closeInspectedCard();
                          openReportAccountModal(target);
                        }}
                        title="Report Account"
                        aria-label="Report Account"
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md transition-colors hover:bg-rose-600"
                      >
                        <Flag className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {drawerIsHostingLive ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FF1744] to-[#E11D48] px-3 py-1 text-[10px] font-black tracking-wide text-white shadow-[0_3px_14px_rgba(225,29,72,0.55)] ring-1 ring-white/40">
                        <span className="inline-flex h-2 items-end gap-[2px]">
                          <span className="h-2 w-[2px] animate-pulse rounded-full bg-white" />
                          <span className="h-1.5 w-[2px] animate-bounce rounded-full bg-white" />
                          <span className="h-2 w-[2px] animate-pulse rounded-full bg-white" />
                        </span>
                        <span>LIVE</span>
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-extrabold backdrop-blur-md ${
                          drawerPresence.isOnline
                            ? "bg-emerald-950/65 text-emerald-100 ring-1 ring-emerald-400/70"
                            : "bg-black/45 text-stone-100 ring-1 ring-white/25"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            drawerPresence.isOnline ? "animate-pulse bg-emerald-400" : "bg-stone-300"
                          }`}
                        />
                        <span>{drawerPresence.combinedText}</span>
                      </span>
                    )}
                  </div>

                {/* Top-Right 3-Dot Menu (...) + Close */}
                <div className="absolute top-3.5 right-4 z-30 flex items-center gap-1.5">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowProfileMoreMenu((prev) => !prev);
                      }}
                      aria-label="More profile options"
                      className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                        showProfileMoreMenu
                          ? "bg-stone-900 text-white"
                          : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                      }`}
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>

                    {/* Popover Dropdown with Mute / Kick / Seat / Admin / Blacklist / Report */}
                    {showProfileMoreMenu && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute top-10 right-0 z-50 w-64 rounded-2xl border border-stone-200 bg-white p-2 text-left text-stone-800 shadow-[0_14px_40px_rgba(0,0,0,0.22)]"
                      >
                        {isOwnProfileCard ? (
                          <div className="space-y-1">
                            <button
                              type="button"
                              onClick={() => {
                                closeInspectedCard();
                                setShowProfileModal(true);
                              }}
                              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
                            >
                              <Edit3 className="h-3.5 w-3.5 text-stone-500" />
                              <span>Edit Profile</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                closeInspectedCard();
                                setBaggageOpen(true);
                              }}
                              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
                            >
                              <Package className="h-3.5 w-3.5 text-amber-600" />
                              <span>Baggage &amp; Frames</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard
                                  .writeText(inspectedUser.partyId)
                                  .catch(() => {});
                                onToast(`Copied ID ${inspectedUser.partyId}`);
                                setShowProfileMoreMenu(false);
                              }}
                              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
                            >
                              <Copy className="h-3.5 w-3.5 text-stone-500" />
                              <span>Copy Party ID</span>
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            {/* Host-only Seat Invite & Room Admin Role */}
                            {amIHost && activeRoom && (
                              <>
                                {!isUserSeatedInRoom && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleInviteUserToSeat(inspectedUser.partyId);
                                      closeInspectedCard();
                                    }}
                                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-50"
                                  >
                                    <UserPlus className="h-3.5 w-3.5" />
                                    <span>Invite to Seat</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleToggleRoomAdmin(
                                      inspectedUser.partyId,
                                      !isTargetRoomAdmin
                                    );
                                    setShowProfileMoreMenu(false);
                                  }}
                                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-cyan-700 hover:bg-cyan-50"
                                >
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  <span>
                                    {isTargetRoomAdmin
                                      ? "Remove Room Admin"
                                      : "Make Room Admin"}
                                  </span>
                                </button>
                                <div className="my-1 border-t border-stone-100" />
                              </>
                            )}

                            {/* Host & Room Admin Moderation Controls */}
                            {canShowModeration && (
                              <>
                                <div className="flex items-center justify-between px-3 pt-1 pb-0.5 text-[10px] font-extrabold tracking-wide text-stone-400 uppercase">
                                  <span>
                                    {amIHost ? "Host Controls" : "Admin Controls"}
                                  </span>
                                  {amIRoomAdmin && (
                                    <span className="font-mono-tabular text-cyan-700">
                                      Lv.{myLevelMeta.level} vs {lv.level}
                                    </span>
                                  )}
                                </div>

                                {!modCheck.allowed ? (
                                  <p className="mx-1 rounded-xl bg-amber-50 px-2.5 py-2 text-[11px] font-semibold text-amber-800">
                                    Level Guard: {modCheck.reason || "Higher level required."}
                                  </p>
                                ) : (
                                  <>
                                    {liveSeat && liveSeat.seatIndex > 0 && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            sendWsMessage({
                                              type: "host_seat_action",
                                              roomId: activeRoom!.roomId,
                                              seatIndex: liveSeat.seatIndex,
                                              action: liveSeat.isMutedByHost
                                                ? "unmute"
                                                : "mute",
                                            });
                                            onToast(
                                              liveSeat.isMutedByHost
                                                ? "Seat mic unmuted"
                                                : "Seat mic muted"
                                            );
                                            setShowProfileMoreMenu(false);
                                          }}
                                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
                                        >
                                          {liveSeat.isMutedByHost ? (
                                            <Mic className="h-3.5 w-3.5 text-emerald-600" />
                                          ) : (
                                            <MicOff className="h-3.5 w-3.5 text-amber-600" />
                                          )}
                                          <span>
                                            {liveSeat.isMutedByHost
                                              ? "Unmute Mic"
                                              : "Mute Mic"}
                                          </span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            handleToggleSeatLock(
                                              liveSeat.seatIndex,
                                              !liveSeat.isLocked
                                            );
                                            setShowProfileMoreMenu(false);
                                          }}
                                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
                                        >
                                          {liveSeat.isLocked ? (
                                            <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                                          ) : (
                                            <Lock className="h-3.5 w-3.5 text-rose-600" />
                                          )}
                                          <span>
                                            {liveSeat.isLocked
                                              ? `Unlock Seat #${liveSeat.seatIndex + 1}`
                                              : `Lock Seat #${liveSeat.seatIndex + 1}`}
                                          </span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            sendWsMessage({
                                              type: "host_seat_action",
                                              roomId: activeRoom!.roomId,
                                              seatIndex: liveSeat.seatIndex,
                                              action: "kick",
                                            });
                                            closeInspectedCard();
                                            onToast("Removed user from Crown Seat");
                                          }}
                                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
                                        >
                                          <UserMinus className="h-3.5 w-3.5" />
                                          <span>Remove Seat</span>
                                        </button>
                                        {!liveSeat.isLocked && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              handleToggleSeatLock(
                                                liveSeat.seatIndex,
                                                true,
                                                true
                                              );
                                              closeInspectedCard();
                                            }}
                                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
                                          >
                                            <Lock className="h-3.5 w-3.5" />
                                            <span>Remove &amp; Lock Seat</span>
                                          </button>
                                        )}
                                      </>
                                    )}

                                    <div className="px-2 py-1.5">
                                      <p className="mb-1 flex items-center gap-1.5 px-1 text-[10px] font-bold text-stone-500">
                                        <MessageSquareOff className="h-3 w-3" />
                                        <span>Comment Mute</span>
                                      </p>
                                      <div className="grid grid-cols-4 gap-1">
                                        {(["10m", "1h", "24h", "unmute"] as const).map(
                                          (dur) => (
                                            <button
                                              key={dur}
                                              type="button"
                                              onClick={() => {
                                                sendWsMessage({
                                                  type: "host_mute_comment",
                                                  roomId: activeRoom!.roomId,
                                                  targetPartyId: inspectedUser.partyId,
                                                  duration: dur,
                                                });
                                                onToast(
                                                  dur === "unmute"
                                                    ? `Unmuted ${inspectedUser.name} in room chat`
                                                    : `Muted ${inspectedUser.name} from commenting (${dur})`
                                                );
                                                setShowProfileMoreMenu(false);
                                              }}
                                              className={`rounded-lg py-1 text-[10px] font-extrabold transition-colors ${
                                                dur === "unmute"
                                                  ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                                  : "bg-amber-50 text-amber-800 hover:bg-amber-100"
                                              }`}
                                            >
                                              {dur === "unmute" ? "Unmute" : dur}
                                            </button>
                                          )
                                        )}
                                      </div>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleKickFromRoom(inspectedUser.partyId);
                                        closeInspectedCard();
                                      }}
                                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-extrabold text-rose-600 hover:bg-rose-50"
                                    >
                                      <UserX className="h-3.5 w-3.5" />
                                      <span>Kick from Room</span>
                                    </button>
                                  </>
                                )}
                                <div className="my-1 border-t border-stone-100" />
                              </>
                            )}

                            {/* User-to-User Safety Actions */}
                            {profile && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    void handleToggleBlacklist(
                                      inspectedUser.partyId,
                                      Boolean(inspectedUser.isBlacklistedByMe)
                                    );
                                    setShowProfileMoreMenu(false);
                                  }}
                                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold ${
                                    inspectedUser.isBlacklistedByMe
                                      ? "text-emerald-700 hover:bg-emerald-50"
                                      : "text-rose-700 hover:bg-rose-50"
                                  }`}
                                >
                                  {inspectedUser.isBlacklistedByMe ? (
                                    <>
                                      <UserCheck className="h-3.5 w-3.5" />
                                      <span>Remove Blacklist</span>
                                    </>
                                  ) : (
                                    <>
                                      <Ban className="h-3.5 w-3.5" />
                                      <span>Blacklist User</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const target = {
                                      partyId: inspectedUser.partyId,
                                      name: inspectedUser.name,
                                      dp: inspectedUser.dp,
                                    };
                                    closeInspectedCard();
                                    openReportAccountModal(target);
                                  }}
                                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-50"
                                >
                                  <Flag className="h-3.5 w-3.5" />
                                  <span>Report Account</span>
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={closeInspectedCard}
                    aria-label="Close profile"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md transition-colors hover:bg-black/60"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                </div>

                {/* BOTTOM HALF: Scrollable Profile Details Sheet */}
                <div className="relative z-10 -mt-5 min-h-0 flex-1 overflow-y-auto rounded-t-[26px] bg-[#FFFDF9] px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.16)] sm:pb-4">
                {/* Identity Block */}
                <div className="text-center">
                  <div className="flex flex-wrap items-center justify-center gap-1.5 px-4">
                    <h3 className="font-display max-w-[210px] truncate text-lg font-extrabold text-stone-900">
                      {inspectedUser.name}
                    </h3>
                    <PartyVerifiedVBadge badge={inspectedUser.verifiedBadge} size="sm" />
                    <span title={inspectedUser.country} className="text-base leading-none">
                      {getCountryMeta(inspectedUser.country).flag}
                    </span>
                    {isInspectedOfficial && (
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-gradient-to-r from-[#FDE047] to-[#D97706] px-1.5 py-0.5 text-[9px] font-black text-[#1E0B0E]">
                        <Crown className="h-2.5 w-2.5" />
                        <span>OFFICIAL</span>
                      </span>
                    )}
                    {!isInspectedOfficial && isInspectedPlatformAdmin && (
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-indigo-600 px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                        <ShieldCheck className="h-2.5 w-2.5" />
                        <span>ADMIN</span>
                      </span>
                    )}
                    {isTargetHost && (
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-100 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-800">
                        <Crown className="h-2.5 w-2.5" />
                        <span>HOST</span>
                      </span>
                    )}
                    {isTargetRoomAdmin && (
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-cyan-100 px-1.5 py-0.5 text-[9px] font-extrabold text-cyan-800">
                        <ShieldCheck className="h-2.5 w-2.5" />
                        <span>ROOM ADMIN</span>
                      </span>
                    )}
                  </div>

                  {/* Poppo Compact Badge Row: Level + Gender/Age + Copyable ID */}
                  <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
                    <PartyLevelBadge xp={safeXp} size="xs" />
                    <span
                      className={`font-mono-tabular inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${
                        inspectedUser.gender === "female"
                          ? "border-rose-200 bg-rose-50 text-rose-600"
                          : inspectedUser.gender === "male"
                            ? "border-sky-200 bg-sky-50 text-sky-600"
                            : "border-purple-200 bg-purple-50 text-purple-600"
                      }`}
                    >
                      {genderGlyph}
                      {inspectedUser.age !== null ? ` ${inspectedUser.age}` : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard
                          .writeText(inspectedUser.partyId)
                          .catch(() => {});
                        onToast(`Copied ID ${inspectedUser.partyId}`);
                      }}
                      className="font-mono-tabular inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-600 transition-colors hover:bg-stone-200"
                    >
                      <span>ID: {inspectedUser.partyId}</span>
                      <Copy className="h-2.5 w-2.5" />
                    </button>
                  </div>

                  {inspectedUser.bio && (
                    <p className="mt-2 line-clamp-2 px-3 text-xs font-medium text-stone-500">
                      {inspectedUser.bio}
                    </p>
                  )}
                </div>

                {/* Compact 2-Column Poppo Info Strip (Zero Scrolling Needed!) */}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {/* Card 1: Social Counts */}
                  <div className="rounded-2xl bg-[#F6F5FA] px-3 py-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold text-stone-800">
                        Social
                      </span>
                      {!isOwnProfileCard && (
                        <Lock className="h-3 w-3 text-stone-400" />
                      )}
                    </div>
                    <div className="mt-1.5 grid grid-cols-3 gap-1 text-center">
                      {isOwnProfileCard ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              void handleOpenConnections(
                                inspectedUser.partyId,
                                inspectedUser.name,
                                "friends"
                              )
                            }
                            className="rounded-lg py-0.5 hover:bg-white"
                          >
                            <p className="font-mono-tabular text-xs font-extrabold text-stone-900">
                              {(inspectedUser.friendsCount ?? myFriendsCount).toLocaleString(
                                "en-IN"
                              )}
                            </p>
                            <p className="text-[9px] font-semibold text-stone-500">
                              Friends
                            </p>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleOpenConnections(
                                inspectedUser.partyId,
                                inspectedUser.name,
                                "followers"
                              )
                            }
                            className="rounded-lg py-0.5 hover:bg-white"
                          >
                            <p className="font-mono-tabular text-xs font-extrabold text-stone-900">
                              {(inspectedUser.followersCount ?? 0).toLocaleString("en-IN")}
                            </p>
                            <p className="text-[9px] font-semibold text-stone-500">
                              Fans
                            </p>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleOpenConnections(
                                inspectedUser.partyId,
                                inspectedUser.name,
                                "following"
                              )
                            }
                            className="rounded-lg py-0.5 hover:bg-white"
                          >
                            <p className="font-mono-tabular text-xs font-extrabold text-stone-900">
                              {(inspectedUser.followingCount ?? 0).toLocaleString("en-IN")}
                            </p>
                            <p className="text-[9px] font-semibold text-stone-500">
                              Follow
                            </p>
                          </button>
                        </>
                      ) : (
                        <>
                          <div>
                            <p className="font-mono-tabular text-xs font-extrabold text-stone-900">
                              {(inspectedUser.friendsCount ?? 0).toLocaleString("en-IN")}
                            </p>
                            <p className="text-[9px] font-semibold text-stone-500">
                              Friends
                            </p>
                          </div>
                          <div>
                            <p className="font-mono-tabular text-xs font-extrabold text-stone-900">
                              {(inspectedUser.followersCount ?? 0).toLocaleString("en-IN")}
                            </p>
                            <p className="text-[9px] font-semibold text-stone-500">
                              Fans
                            </p>
                          </div>
                          <div>
                            <p className="font-mono-tabular text-xs font-extrabold text-stone-900">
                              {(inspectedUser.followingCount ?? 0).toLocaleString("en-IN")}
                            </p>
                            <p className="text-[9px] font-semibold text-stone-500">
                              Follow
                            </p>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Card 2: Wealth Rank & Weekly Top Contributors Preview */}
                  {(() => {
                    const quickAllGifters = pruneWeeklyTopGifters(
                      inspectedUser.weeklyTopGifters,
                      inspectedUser.weeklyTopGiftersWeekKey,
                      Date.now(),
                      50
                    );
                    const quickTop3 = quickAllGifters.slice(0, 3);
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          const targetId = inspectedUser.partyId;
                          const targetName = inspectedUser.name;
                          setProfileContributorsModal({
                            partyId: targetId,
                            name: targetName,
                            supporters: quickAllGifters,
                          });
                        }}
                        className="rounded-2xl bg-[#F6F5FA] px-3 py-2.5 text-left transition-colors hover:bg-amber-50/70"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-[11px] font-extrabold text-stone-800">
                            Top Contributors
                          </span>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-stone-400" />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          {quickTop3.length > 0 ? (
                            <div className="flex -space-x-2">
                              {quickTop3.map((sup, sIdx) => (
                                <div
                                  key={sup.partyId}
                                  className={`rounded-full ring-2 ${
                                    sIdx === 0
                                      ? "ring-amber-400"
                                      : sIdx === 1
                                        ? "ring-slate-300"
                                        : "ring-orange-300"
                                  }`}
                                >
                                  <PartyAvatar dp={sup.dp} name={sup.name} size="xs" />
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[10px] font-semibold text-stone-400">
                              No gifters yet
                            </span>
                          )}
                          <span className="font-mono-tabular text-[9px] font-bold text-amber-700">
                            {quickAllGifters.length > 0 ? `${quickAllGifters.length} total` : "View"}
                          </span>
                        </div>
                      </button>
                    );
                  })()}
                </div>

                {/* Seated Stage Individual Microphone Control Bar */}
                {activeRoom && liveSeat && liveSeat.occupant && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                          liveSeat.isMutedByHost || liveSeat.isSelfMuted
                            ? "bg-rose-100 text-rose-600"
                            : "bg-emerald-100 text-emerald-600"
                        }`}
                      >
                        {liveSeat.isMutedByHost || liveSeat.isSelfMuted ? (
                          <MicOff className="h-3.5 w-3.5" />
                        ) : (
                          <Mic className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div className="min-w-0 leading-tight">
                        <p className="text-[11px] font-extrabold text-stone-800">
                          {liveSeat.seatIndex === 0
                            ? "Host Throne"
                            : `Stage Seat #${liveSeat.seatIndex + 1}`}
                        </p>
                        <p className="truncate text-[10px] font-semibold text-stone-500">
                          {liveSeat.isMutedByHost
                            ? "Mic muted by Host / Admin"
                            : liveSeat.isSelfMuted
                              ? "Speaker self-muted"
                              : liveSeat.isSpeaking
                                ? "Speaking live on stage"
                                : "Microphone live"}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {isOwnProfileCard ? (
                        <button
                          type="button"
                          disabled={liveSeat.isMutedByHost || isMicBanned}
                          onClick={() => void handleToggleMyMic()}
                          className={`inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-extrabold transition-colors disabled:opacity-50 ${
                            liveSeat.isSelfMuted || liveSeat.isMutedByHost || isMicBanned
                              ? "bg-emerald-600 text-white hover:bg-emerald-500"
                              : "bg-rose-600 text-white hover:bg-rose-500"
                          }`}
                        >
                          {liveSeat.isSelfMuted || liveSeat.isMutedByHost || isMicBanned ? (
                            <>
                              <Mic className="h-3 w-3" />
                              <span>Unmute My Mic</span>
                            </>
                          ) : (
                            <>
                              <MicOff className="h-3 w-3" />
                              <span>Mute My Mic</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <>
                          {canShowModeration &&
                            liveSeat.seatIndex > 0 &&
                            (modCheck.allowed ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleToggleHostSeatMic(liveSeat)}
                                  className={`inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-extrabold transition-colors ${
                                    liveSeat.isMutedByHost
                                      ? "bg-emerald-600 text-white hover:bg-emerald-500"
                                      : "bg-amber-600 text-white hover:bg-amber-500"
                                  }`}
                                >
                                  {liveSeat.isMutedByHost ? (
                                    <>
                                      <Mic className="h-3 w-3" />
                                      <span>Unmute</span>
                                    </>
                                  ) : (
                                    <>
                                      <MicOff className="h-3 w-3" />
                                      <span>Mute</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleSeatLock(
                                      liveSeat.seatIndex,
                                      !liveSeat.isLocked
                                    )
                                  }
                                  className={`inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-extrabold transition-colors ${
                                    liveSeat.isLocked
                                      ? "bg-emerald-700 text-white hover:bg-emerald-600"
                                      : "bg-rose-600 text-white hover:bg-rose-500"
                                  }`}
                                  title={
                                    liveSeat.isLocked
                                      ? "Unlock this seat"
                                      : "Lock this seat"
                                  }
                                >
                                  {liveSeat.isLocked ? (
                                    <>
                                      <Unlock className="h-3 w-3" />
                                      <span>Unlock Seat</span>
                                    </>
                                  ) : (
                                    <>
                                      <Lock className="h-3 w-3" />
                                      <span>Lock Seat</span>
                                    </>
                                  )}
                                </button>
                              </>
                            ) : (
                              <span
                                className="rounded-lg bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700"
                                title={modCheck.reason}
                              >
                                Level Guard
                              </span>
                            ))}

                          <button
                            type="button"
                            onClick={() =>
                              handleToggleLocalSpeaker(
                                inspectedUser.partyId,
                                inspectedUser.name
                              )
                            }
                            className={`inline-flex h-8 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold transition-colors ${
                              locallyMutedSet.has(inspectedUser.partyId.toLowerCase())
                                ? "border-violet-600 bg-violet-600 text-white hover:bg-violet-500"
                                : "border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
                            }`}
                            title="Mute or unmute this speaker only for your device"
                          >
                            {locallyMutedSet.has(inspectedUser.partyId.toLowerCase()) ? (
                              <>
                                <Volume2 className="h-3 w-3" />
                                <span>Unmute (Me)</span>
                              </>
                            ) : (
                              <>
                                <VolumeX className="h-3 w-3" />
                                <span>Mute (Me)</span>
                              </>
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* Poppo-Style Clean Bottom Action Bar */}
                {profile && inspectedUser.partyId !== profile.partyId ? (
                  <div className="mt-3.5 flex items-center gap-2 border-t border-stone-100 pt-3">
                    {activeRoom && (
                      <button
                        type="button"
                        onClick={() => {
                          const mentionTag = `@${inspectedUser.name} `;
                          setChatInput((prev) =>
                            prev.trim() ? `${prev.trim()} ${mentionTag}` : mentionTag
                          );
                          closeInspectedCard();
                          setTimeout(() => chatInputRef.current?.focus(), 60);
                        }}
                        title="Mention in room chat"
                        aria-label="Mention in room chat"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-stone-50 text-stone-700 transition-colors hover:bg-stone-100"
                      >
                        <AtSign className="h-4 w-4" />
                      </button>
                    )}

                    {activeRoom && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetPartyId = inspectedUser.partyId;
                          closeInspectedCard();
                          setGiftTargetPartyId(targetPartyId);
                          setShowGiftDrawer(true);
                        }}
                        title="Send Gift"
                        aria-label="Send Gift"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-[#E11D48] transition-colors hover:bg-rose-100"
                      >
                        <Gift className="h-4 w-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        const target = inspectedUser;
                        closeInspectedCard();
                        void handleOpenPmWithUser(target.partyId, target);
                      }}
                      title="Private Message"
                      aria-label="Private Message"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-stone-50 text-stone-700 transition-colors hover:border-sky-200 hover:bg-sky-50 hover:text-sky-600"
                    >
                      <Mail className="h-4 w-4" />
                    </button>

                    {!activeRoom &&
                      inspectedUser.liveRoomId &&
                      !inspectedUser.isBlacklistedByMe && (
                        <button
                          type="button"
                          onClick={() => {
                            const rid = inspectedUser.liveRoomId!;
                            const locked = Boolean(inspectedUser.liveRoomLocked);
                            const title =
                              inspectedUser.liveRoomTitle ||
                              `${inspectedUser.name}'s Room`;
                            closeInspectedCard();
                            handleJoinRoom(rid, locked, title);
                          }}
                          className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FF1744] to-[#E11D48] px-3.5 text-xs font-extrabold text-white shadow-[0_4px_14px_rgba(225,29,72,0.4)] hover:brightness-105"
                        >
                          <Radio className="h-3.5 w-3.5 animate-pulse" />
                          <span>Join Live</span>
                        </button>
                      )}

                    <button
                      type="button"
                      disabled={followBusyId === inspectedUser.partyId}
                      onClick={() =>
                        void handleToggleFollow(
                          inspectedUser.partyId,
                          Boolean(inspectedUser.isFollowingByMe)
                        )
                      }
                      className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-extrabold transition-all disabled:opacity-60 ${
                        inspectedUser.isFriendWithMe
                          ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          : inspectedUser.isFollowingByMe
                            ? "border border-stone-200 bg-stone-100 text-stone-700 hover:bg-stone-200"
                            : "bg-gradient-to-r from-[#FF3D71] to-[#E11D48] text-white shadow-sm hover:brightness-105"
                      }`}
                    >
                      {inspectedUser.isFriendWithMe ? (
                        <UserCheck className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Heart
                          className={`h-4 w-4 ${
                            inspectedUser.isFollowingByMe
                              ? "fill-rose-500 text-rose-500"
                              : ""
                          }`}
                        />
                      )}
                      <span>
                        {inspectedUser.isFriendWithMe
                          ? "Friends"
                          : inspectedUser.isFollowingByMe
                            ? "Following"
                            : inspectedUser.followsMe
                              ? "Follow Back"
                              : "Follow"}
                      </span>
                    </button>
                  </div>
                ) : (
                  isOwnProfileCard && (
                    <div className="mt-3.5 flex items-center gap-2 border-t border-stone-100 pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          closeInspectedCard();
                          setBaggageOpen(true);
                        }}
                        className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-4 text-xs font-bold text-stone-700 hover:bg-stone-100"
                      >
                        <Package className="h-4 w-4 text-amber-600" />
                        <span>Baggage</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          closeInspectedCard();
                          setShowProfileModal(true);
                        }}
                        className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#FF3D71] to-[#E11D48] text-xs font-extrabold text-white shadow-sm hover:brightness-105"
                      >
                        <Edit3 className="h-4 w-4" />
                        <span>Edit Profile</span>
                      </button>
                    </div>
                  )
                )}
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 4B: FULL-VIEW USER PROFILE PAGE (HALF-SCREEN HERO DP)       */}
      {/* ================================================================= */}
      <AnimatePresence>
        {fullProfileUser && (() => {
          const safeXp = Number(fullProfileUser.xp ?? 0) || 0;
          const lv = calculatePartyLevel(safeXp);
          const isOfficial = Boolean(
            fullProfileUser.isOfficialAdmin || isOfficialPlatformId(fullProfileUser.partyId)
          );
          const isAdmin = Boolean(isOfficial || fullProfileUser.isPlatformAdmin);
          const palette = getProfileCardPalette(
            isOfficial ? Math.max(50, lv.level) : lv.level
          );
          const isOwnFullProfile = Boolean(
            profile && fullProfileUser.partyId === profile.partyId
          );
          const genderGlyph =
            fullProfileUser.gender === "female"
              ? "♀"
              : fullProfileUser.gender === "male"
                ? "♂"
                : "✦";
          const presence = formatOnlinePresenceLabel(fullProfileUser);
          const isActivelyHostingLive = Boolean(fullProfileUser.liveRoomId);
          const allContributors = pruneWeeklyTopGifters(
            fullProfileUser.weeklyTopGifters,
            fullProfileUser.weeklyTopGiftersWeekKey,
            Date.now(),
            50
          );
          const top3Contributors = allContributors.slice(0, 3);
          const hasHeroPhoto =
            !fullProfileImgError &&
            Boolean(fullProfileUser.dp) &&
            (fullProfileUser.dp.startsWith("https://") ||
              fullProfileUser.dp.startsWith("data:image/"));
          const presetSpec =
            SLOT_PRESET_AVATARS.find((item) => item.id === fullProfileUser.dp) ||
            SLOT_PRESET_AVATARS[0];
          const heroInitials = (fullProfileUser.name || "U")
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0]?.toUpperCase() || "")
            .join("");

          return (
            <motion.div
              key="full-profile-view-page"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.22 }}
              className="fixed inset-0 z-[180] flex h-[100dvh] w-screen flex-col bg-[#FFFDF9] text-stone-900"
            >
              {/* Single Scroll Container: Half-Screen Hero DP + Full Details Below (Zero Clipping) */}
              <div className="relative flex-1 overflow-y-auto bg-[#FFFDF9]">
                {/* TOP HALF: Full-Bleed Half-Screen Hero DP */}
                <div className="relative h-[46dvh] min-h-[300px] max-h-[460px] w-full overflow-hidden bg-[#1D0F16]">
                  {hasHeroPhoto ? (
                    <img
                      key={fullProfileUser.dp}
                      src={fullProfileUser.dp}
                      alt={fullProfileUser.name}
                      referrerPolicy="no-referrer"
                      decoding="async"
                      onError={() => setFullProfileImgError(true)}
                      className="h-full w-full object-cover object-[50%_22%]"
                    />
                  ) : (
                    <div
                      className="relative flex h-full w-full items-center justify-center"
                      style={{
                        background: `linear-gradient(145deg, ${presetSpec.bgFrom}, ${presetSpec.bgTo})`,
                      }}
                    >
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 opacity-35"
                        style={{
                          background: `radial-gradient(circle at 50% 44%, ${presetSpec.ring}, transparent 62%)`,
                        }}
                      />
                      <div className="relative flex flex-col items-center">
                        <div
                          className="flex h-36 w-36 items-center justify-center rounded-full border-4 shadow-[0_18px_48px_rgba(0,0,0,0.42)]"
                          style={{
                            borderColor: presetSpec.ring,
                            background: `linear-gradient(135deg, ${presetSpec.bgFrom}, ${presetSpec.bgTo})`,
                            color: presetSpec.accent,
                          }}
                        >
                          <span className="font-display text-5xl font-black tracking-tight">
                            {heroInitials || "TU"}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Top Scrim for Floating Header Controls */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/60 via-black/25 to-transparent"
                  />
                  {/* Bottom Scrim Blending Smoothly Into Details Sheet */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/55 via-black/15 to-transparent"
                  />

                  {/* Floating Top Bar */}
                  <div className="absolute inset-x-0 top-0 z-20 px-4 pt-[max(0.9rem,env(safe-area-inset-top))]">
                    <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setFullProfileUser(null)}
                        aria-label="Back from full profile"
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md transition-colors hover:bg-black/55"
                      >
                        <ArrowLeft className="h-5 w-5" />
                      </button>

                      <div className="flex items-center gap-2">
                        {isActivelyHostingLive ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FF1744] to-[#F43F5E] px-3 py-1 text-[11px] font-black tracking-wider text-white shadow-[0_4px_16px_rgba(255,23,68,0.55)] ring-1 ring-white/40">
                            <span className="inline-flex h-2.5 items-end gap-[2px]">
                              <span className="h-2.5 w-[2px] animate-pulse rounded-full bg-white" />
                              <span className="h-1.5 w-[2px] animate-bounce rounded-full bg-white" />
                              <span className="h-2 w-[2px] animate-pulse rounded-full bg-white" />
                            </span>
                            <span>LIVE</span>
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold backdrop-blur-md ${
                              presence.isOnline
                                ? "bg-emerald-950/60 text-emerald-100 ring-1 ring-emerald-400/70"
                                : "bg-black/45 text-stone-100 ring-1 ring-white/25"
                            }`}
                          >
                            <span
                              className={`h-2 w-2 rounded-full ${
                                presence.isOnline
                                  ? "animate-pulse bg-emerald-400"
                                  : "bg-stone-300"
                              }`}
                            />
                            <span>{presence.combinedText}</span>
                          </span>
                        )}

                        {!isOwnFullProfile && profile && (
                          <button
                            type="button"
                            onClick={() => {
                              const target = {
                                partyId: fullProfileUser.partyId,
                                name: fullProfileUser.name,
                                dp: fullProfileUser.dp,
                              };
                              setFullProfileUser(null);
                              openReportAccountModal(target);
                            }}
                            aria-label="Report account"
                            className="flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md hover:bg-rose-600/85"
                          >
                            <Flag className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* BOTTOM HALF: Details Sheet */}
                <div className="relative z-10 -mt-6 rounded-t-[28px] bg-[#FFFDF9] px-4 pt-5 pb-6 shadow-[0_-10px_28px_rgba(0,0,0,0.16)]">
                  <div className="mx-auto max-w-2xl">
                    {/* Identity Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-2xl font-extrabold text-stone-950">
                            {fullProfileUser.name}
                          </h2>
                          <PartyVerifiedVBadge badge={fullProfileUser.verifiedBadge} size="md" />
                          <span
                            className="text-xl leading-none"
                            title={fullProfileUser.country}
                          >
                            {getCountryMeta(fullProfileUser.country).flag}
                          </span>
                          {isOfficial && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#2C101D] px-2 py-0.5 text-[10px] font-black text-[#FDE047]">
                              <Crown className="h-3 w-3" />
                              <span>OFFICIAL</span>
                            </span>
                          )}
                          {!isOfficial && isAdmin && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-indigo-700 px-2 py-0.5 text-[10px] font-extrabold text-white">
                              <ShieldCheck className="h-3 w-3" />
                              <span>ADMIN</span>
                            </span>
                          )}
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <PartyLevelBadge xp={safeXp} size="sm" />
                          <span
                            className={`font-mono-tabular inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-extrabold ${
                              fullProfileUser.gender === "female"
                                ? "border-rose-200 bg-rose-50 text-rose-600"
                                : fullProfileUser.gender === "male"
                                  ? "border-sky-200 bg-sky-50 text-sky-600"
                                  : "border-purple-200 bg-purple-50 text-purple-600"
                            }`}
                          >
                            {genderGlyph}
                            {fullProfileUser.age !== null ? ` ${fullProfileUser.age}` : ""}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard
                                .writeText(fullProfileUser.partyId)
                                .catch(() => {});
                              onToast(`Copied ID ${fullProfileUser.partyId}`);
                            }}
                            className="font-mono-tabular inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-bold text-stone-700 hover:bg-stone-200"
                          >
                            <span>ID: {fullProfileUser.partyId}</span>
                            <Copy className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Attractive LIVE NOW Option — Shown ONLY when user is actively hosting LIVE */}
                    {isActivelyHostingLive && (
                      <button
                        type="button"
                        disabled={Boolean(fullProfileUser.isBlacklistedByMe)}
                        onClick={() => {
                          if (activeRoom && activeRoom.roomId === fullProfileUser.liveRoomId) {
                            setFullProfileUser(null);
                            return;
                          }
                          const rid = fullProfileUser.liveRoomId!;
                          const locked = Boolean(fullProfileUser.liveRoomLocked);
                          const title =
                            fullProfileUser.liveRoomTitle ||
                            `${fullProfileUser.name}'s Room`;
                          setFullProfileUser(null);
                          handleJoinRoom(rid, locked, title);
                        }}
                        className="group relative mt-4 flex w-full items-center justify-between gap-3 overflow-hidden rounded-2xl bg-gradient-to-r from-[#FF1744] via-[#E11D48] to-[#9F1239] p-3.5 text-left text-white shadow-[0_10px_24px_-6px_rgba(225,29,72,0.62)] transition-transform active:scale-[0.99] disabled:opacity-60"
                      >
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full bg-amber-300/25 blur-2xl"
                        />
                        <div className="relative flex min-w-0 items-center gap-3">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20 ring-1 ring-white/40 backdrop-blur-xs">
                            <Radio className="h-5 w-5 animate-pulse text-white" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="rounded bg-white px-1.5 py-0.5 text-[9px] font-black tracking-wider text-[#E11D48]">
                                LIVE NOW
                              </span>
                              <span className="text-[11px] font-bold text-rose-100">
                                {isOwnFullProfile ? "You are Live" : "Hosting a Room"}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-sm font-extrabold text-white">
                              {fullProfileUser.liveRoomTitle ||
                                `${fullProfileUser.name}'s Live Room`}
                            </p>
                          </div>
                        </div>
                        <span className="relative shrink-0 rounded-full bg-white px-3.5 py-1.5 text-xs font-black text-[#E11D48] shadow-sm transition-transform group-hover:scale-105">
                          {activeRoom && activeRoom.roomId === fullProfileUser.liveRoomId
                            ? "In Room"
                            : "Join Live"}
                        </span>
                      </button>
                    )}

                    {/* Bio */}
                    {fullProfileUser.bio && (
                      <p className="mt-3.5 rounded-2xl border border-stone-200/80 bg-white px-4 py-2.5 text-xs leading-relaxed font-medium text-stone-600 shadow-xs">
                        {fullProfileUser.bio}
                      </p>
                    )}

                    {/* Social Metrics Card */}
                    <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-2xl border border-stone-200/80 bg-white p-3.5 text-center shadow-xs">
                      <div>
                        <p className="font-mono-tabular text-lg font-extrabold text-stone-950">
                          {(fullProfileUser.friendsCount ?? 0).toLocaleString("en-IN")}
                        </p>
                        <p className="text-[11px] font-semibold text-stone-500">Friends</p>
                      </div>
                      <div>
                        <p className="font-mono-tabular text-lg font-extrabold text-stone-950">
                          {(fullProfileUser.followersCount ?? 0).toLocaleString("en-IN")}
                        </p>
                        <p className="text-[11px] font-semibold text-stone-500">Fans</p>
                      </div>
                      <div>
                        <p className="font-mono-tabular text-lg font-extrabold text-stone-950">
                          {(fullProfileUser.followingCount ?? 0).toLocaleString("en-IN")}
                        </p>
                        <p className="text-[11px] font-semibold text-stone-500">Following</p>
                      </div>
                    </div>

                    {/* Top Contributors Card — Top 3 DPs Visible Outside, Tap Opens Full Gifters Page */}
                    <button
                      type="button"
                      onClick={() =>
                        setProfileContributorsModal({
                          partyId: fullProfileUser.partyId,
                          name: fullProfileUser.name,
                          supporters: allContributors,
                        })
                      }
                      className="mt-3 flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50/90 via-white to-orange-50/70 p-3.5 text-left shadow-xs transition-all hover:border-amber-300 hover:shadow-sm active:scale-[0.99]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm">
                          <Trophy className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-stone-900">
                            Top Contributors
                          </p>
                          <p className="truncate text-[10px] font-semibold text-stone-500">
                            {allContributors.length > 0
                              ? `${allContributors.length} gifter${allContributors.length === 1 ? "" : "s"} · Tap to view all`
                              : "No gifts this week yet"}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {top3Contributors.length > 0 ? (
                          <div className="flex items-center -space-x-2.5">
                            {top3Contributors.map((sup, idx) => (
                              <div
                                key={sup.partyId}
                                className={`relative rounded-full p-[2px] shadow-sm ${
                                  idx === 0
                                    ? "z-30 bg-gradient-to-br from-amber-300 to-amber-500"
                                    : idx === 1
                                      ? "z-20 bg-gradient-to-br from-slate-200 to-slate-400"
                                      : "z-10 bg-gradient-to-br from-orange-300 to-amber-700"
                                }`}
                                title={`#${idx + 1} ${sup.name}`}
                              >
                                <PartyAvatar
                                  dp={sup.dp}
                                  name={sup.name}
                                  level={sup.level}
                                  size="sm"
                                />
                                <span
                                  className={`font-mono-tabular absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full px-1 text-[8px] leading-[12px] font-black shadow-xs ${
                                    idx === 0
                                      ? "bg-amber-400 text-stone-950"
                                      : idx === 1
                                        ? "bg-slate-200 text-slate-900"
                                        : "bg-amber-700 text-white"
                                  }`}
                                >
                                  {idx + 1}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="rounded-lg bg-amber-100/70 px-2 py-1 text-[10px] font-bold text-amber-800">
                            Open
                          </span>
                        )}
                        <ChevronRight className="h-4 w-4 text-amber-700" />
                      </div>
                    </button>

                    {/* Wealth Level Bar */}
                    <div className="mt-3 rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-extrabold text-stone-900">
                            Wealth Lv.{lv.level} · {lv.tierTitle}
                          </p>
                          <p className="font-mono-tabular mt-0.5 text-[11px] font-semibold text-stone-500">
                            {safeXp.toLocaleString("en-IN")} /{" "}
                            {lv.nextLevelXp.toLocaleString("en-IN")} Wealth XP
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono-tabular text-sm font-extrabold text-[#E11D48]">
                            {lv.progressPercent}%
                          </p>
                          <p className="text-[10px] font-semibold text-stone-500">
                            To Lv.{lv.level + 1}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-stone-200">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${palette.xpBarGradient}`}
                          style={{ width: `${lv.progressPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sticky Bottom Action Bar */}
              <div className="shrink-0 border-t border-stone-200 bg-white px-4 pt-3 pb-[max(0.9rem,env(safe-area-inset-bottom))]">
                <div className="mx-auto flex max-w-2xl items-center gap-2">
                  {profile && !isOwnFullProfile ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const target = fullProfileUser;
                          setFullProfileUser(null);
                          void handleOpenPmWithUser(target.partyId, target);
                        }}
                        className="flex h-11 items-center justify-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-5 text-xs font-extrabold text-stone-800 hover:bg-stone-100"
                      >
                        <Mail className="h-4 w-4 text-sky-600" />
                        <span>PM</span>
                      </button>

                      <button
                        type="button"
                        disabled={followBusyId === fullProfileUser.partyId}
                        onClick={() =>
                          void handleToggleFollow(
                            fullProfileUser.partyId,
                            Boolean(fullProfileUser.isFollowingByMe)
                          )
                        }
                        className={`flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-extrabold transition-all disabled:opacity-60 ${
                          fullProfileUser.isFriendWithMe
                            ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                            : fullProfileUser.isFollowingByMe
                              ? "border border-stone-200 bg-stone-100 text-stone-700"
                              : "bg-gradient-to-r from-[#FF3D71] to-[#E11D48] text-white shadow-sm"
                        }`}
                      >
                        {fullProfileUser.isFriendWithMe ? (
                          <UserCheck className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Heart
                            className={`h-4 w-4 ${
                              fullProfileUser.isFollowingByMe
                                ? "fill-rose-500 text-rose-500"
                                : ""
                            }`}
                          />
                        )}
                        <span>
                          {fullProfileUser.isFriendWithMe
                            ? "Friends"
                            : fullProfileUser.isFollowingByMe
                              ? "Following"
                              : fullProfileUser.followsMe
                                ? "Follow Back"
                                : "Follow"}
                        </span>
                      </button>
                    </>
                  ) : (
                    isOwnFullProfile && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setFullProfileUser(null);
                            setBaggageOpen(true);
                          }}
                          className="flex h-11 items-center justify-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-5 text-xs font-extrabold text-stone-800 hover:bg-stone-100"
                        >
                          <Package className="h-4 w-4 text-amber-600" />
                          <span>Baggage</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFullProfileUser(null);
                            setShowProfileModal(true);
                          }}
                          className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#FF3D71] to-[#E11D48] text-xs font-extrabold text-white shadow-sm"
                        >
                          <Edit3 className="h-4 w-4" />
                          <span>Edit Profile</span>
                        </button>
                      </>
                    )
                  )}
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 4C: DEDICATED FULL-SCREEN TOP CONTRIBUTORS (ALL GIFTERS)    */}
      {/* ================================================================= */}
      <AnimatePresence>
        {profileContributorsModal && (() => {
          const list = profileContributorsModal.supporters;
          const top1 = list[0];
          const top2 = list[1];
          const top3 = list[2];
          const openContributor = (partyId: string) => {
            setProfileContributorsModal(null);
            setFullProfileUser(null);
            void handleInspectUser(partyId);
          };

          return (
            <motion.div
              key="profile-contributors-full-page"
              initial={{ opacity: 0, x: 28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 28 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-[190] flex h-[100dvh] w-screen flex-col bg-[#FFFDF9] text-stone-900"
            >
              {/* Royal Header */}
              <div className="shrink-0 bg-gradient-to-r from-[#2D0E1D] via-[#6B1531] to-[#9A3412] px-4 pt-[max(0.9rem,env(safe-area-inset-top))] pb-4 text-white shadow-md">
                <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setProfileContributorsModal(null)}
                      aria-label="Back from contributors"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs hover:bg-white/25"
                    >
                      <ArrowLeft className="h-5 w-5" />
                    </button>
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-lg font-extrabold">
                        Top Contributors
                      </h2>
                      <p className="truncate text-[11px] font-medium text-amber-100/90">
                        {profileContributorsModal.name} · {list.length} weekly gifter
                        {list.length === 1 ? "" : "s"} (Mon–Sun IST)
                      </p>
                    </div>
                  </div>
                  <Trophy className="h-6 w-6 shrink-0 text-amber-300" />
                </div>
              </div>

              {/* Scrollable Podium + Full Ranked List */}
              <div className="flex-1 overflow-y-auto px-4 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                <div className="mx-auto max-w-2xl">
                  {list.length === 0 ? (
                    <div className="rounded-3xl border border-stone-200 bg-white p-10 text-center shadow-xs">
                      <Gift className="mx-auto h-10 w-10 text-amber-500" />
                      <p className="mt-3 text-sm font-extrabold text-stone-900">
                        No contributors yet this week
                      </p>
                      <p className="mt-1 text-xs text-stone-500">
                        Send a gift to become the #1 Top Contributor!
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Royal Top 3 Podium */}
                      <div className="mb-5 grid grid-cols-3 items-end gap-2 rounded-3xl border border-amber-200/80 bg-gradient-to-b from-[#3A1023] via-[#591832] to-[#260917] px-3 pt-6 pb-4 text-white shadow-lg">
                        {/* Rank #2 */}
                        <div className="flex flex-col items-center text-center">
                          {top2 ? (
                            <button
                              type="button"
                              onClick={() => openContributor(top2.partyId)}
                              className="flex flex-col items-center"
                            >
                              <div className="relative rounded-full bg-gradient-to-br from-slate-100 to-slate-400 p-[3px] shadow-md">
                                <PartyAvatar
                                  dp={top2.dp}
                                  name={top2.name}
                                  level={top2.level}
                                  frameId={top2.equippedFrameId}
                                  size="md"
                                />
                                <span className="font-mono-tabular absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-slate-200 px-1.5 text-[9px] font-black text-slate-900 shadow-xs">
                                  #2
                                </span>
                              </div>
                              <p className="mt-2.5 max-w-[92px] truncate text-[11px] font-extrabold text-white">
                                {top2.name}
                              </p>
                              <p className="font-mono-tabular mt-0.5 inline-flex items-center gap-0.5 text-[10px] font-bold text-slate-200">
                                <Coins className="h-3 w-3 text-amber-300" />
                                {top2.coins.toLocaleString("en-IN")}
                              </p>
                            </button>
                          ) : (
                            <div className="h-20" />
                          )}
                        </div>

                        {/* Rank #1 (Center Elevated) */}
                        <div className="flex flex-col items-center text-center">
                          {top1 && (
                            <button
                              type="button"
                              onClick={() => openContributor(top1.partyId)}
                              className="flex flex-col items-center"
                            >
                              <Crown className="mb-1 h-6 w-6 text-amber-300 drop-shadow-[0_2px_6px_rgba(251,191,36,0.7)]" />
                              <div className="relative rounded-full bg-gradient-to-br from-amber-200 via-yellow-400 to-amber-600 p-[3.5px] shadow-[0_0_24px_rgba(251,191,36,0.45)]">
                                <PartyAvatar
                                  dp={top1.dp}
                                  name={top1.name}
                                  level={top1.level}
                                  frameId={top1.equippedFrameId}
                                  size="lg"
                                />
                                <span className="font-mono-tabular absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-amber-400 px-2 text-[10px] font-black text-stone-950 shadow-xs">
                                  #1
                                </span>
                              </div>
                              <p className="mt-3 max-w-[106px] truncate text-xs font-extrabold text-amber-100">
                                {top1.name}
                              </p>
                              <p className="font-mono-tabular mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-black text-amber-300">
                                <Coins className="h-3.5 w-3.5" />
                                {top1.coins.toLocaleString("en-IN")}
                              </p>
                            </button>
                          )}
                        </div>

                        {/* Rank #3 */}
                        <div className="flex flex-col items-center text-center">
                          {top3 ? (
                            <button
                              type="button"
                              onClick={() => openContributor(top3.partyId)}
                              className="flex flex-col items-center"
                            >
                              <div className="relative rounded-full bg-gradient-to-br from-orange-300 to-amber-700 p-[3px] shadow-md">
                                <PartyAvatar
                                  dp={top3.dp}
                                  name={top3.name}
                                  level={top3.level}
                                  frameId={top3.equippedFrameId}
                                  size="md"
                                />
                                <span className="font-mono-tabular absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-amber-700 px-1.5 text-[9px] font-black text-white shadow-xs">
                                  #3
                                </span>
                              </div>
                              <p className="mt-2.5 max-w-[92px] truncate text-[11px] font-extrabold text-white">
                                {top3.name}
                              </p>
                              <p className="font-mono-tabular mt-0.5 inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-200">
                                <Coins className="h-3 w-3 text-amber-300" />
                                {top3.coins.toLocaleString("en-IN")}
                              </p>
                            </button>
                          ) : (
                            <div className="h-20" />
                          )}
                        </div>
                      </div>

                      {/* All Gifters Ranked List */}
                      <div className="space-y-2">
                        {list.map((sup, idx) => (
                          <button
                            key={sup.partyId}
                            type="button"
                            onClick={() => openContributor(sup.partyId)}
                            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white px-3.5 py-2.5 text-left shadow-xs transition-colors hover:border-amber-300 hover:bg-amber-50/50"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                className={`font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                                  idx === 0
                                    ? "bg-amber-400 text-stone-950"
                                    : idx === 1
                                      ? "bg-slate-300 text-slate-900"
                                      : idx === 2
                                        ? "bg-amber-700 text-white"
                                        : "bg-stone-100 text-stone-600"
                                }`}
                              >
                                {idx + 1}
                              </span>
                              <PartyAvatar
                                dp={sup.dp}
                                name={sup.name}
                                level={sup.level}
                                frameId={sup.equippedFrameId}
                                showFrame
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="truncate text-xs font-extrabold text-stone-900">
                                    {sup.name}
                                  </p>
                                  <PartyLevelBadge level={sup.level} size="xs" />
                                </div>
                                <p className="font-mono-tabular text-[10px] text-stone-500">
                                  ID: {sup.partyId} · {sup.giftsCount} gift
                                  {sup.giftsCount === 1 ? "" : "s"}
                                </p>
                              </div>
                            </div>
                            <span className="font-mono-tabular inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-100/85 px-2.5 py-1 text-xs font-black text-amber-900">
                              <Coins className="h-3.5 w-3.5 text-amber-600" />
                              {sup.coins.toLocaleString("en-IN")}
                            </span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 5: MY BLACKLIST MANAGER                                     */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showBlacklistModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowBlacklistModal(false)}
            className="fixed inset-0 z-[165] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[82dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-slate-900">
                  <Ban className="h-4 w-4 text-rose-600" />
                  <span>Blacklisted Users ({blacklistedUsers.length})</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowBlacklistModal(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Blacklisted users cannot see your Party Rooms or enter them.
              </p>

              <div className="mt-4 space-y-2">
                {blacklistedUsers.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    Your Blacklist is currently empty.
                  </p>
                ) : (
                  blacklistedUsers.map((u) => (
                    <div
                      key={u.partyId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <PartyAvatar dp={u.dp} name={u.name} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold text-slate-900">{u.name}</p>
                          <p className="font-mono-tabular text-[11px] text-slate-500">
                            {u.partyId}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleBlacklist(u.partyId, true)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                      >
                        <Unlock className="h-3 w-3" />
                        <span>Unblock</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 5B: ADMIN / HOST EMPTY SEAT LOCK & INVITE SHEET             */}
      {/* ================================================================= */}
      <AnimatePresence>
        {activeHostSeatMenu && activeRoom && canManageSeatLocks && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setHostSeatMenuTarget(null)}
            className="fixed inset-0 z-[165] flex items-end justify-center bg-black/55 backdrop-blur-[1px] sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 32, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 32, opacity: 0 }}
              transition={{ type: "spring", damping: 28, stiffness: 360 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md overflow-hidden rounded-t-[24px] bg-white pb-[max(0.5rem,env(safe-area-inset-bottom))] text-stone-900 shadow-2xl sm:rounded-[24px] sm:pb-0"
            >
              <div className="border-b border-stone-100 px-4 py-2.5 text-center">
                <span className="text-[11px] font-bold text-stone-500">
                  {activeHostSeatMenu.isLocked
                    ? "Locked Seat — Blocked for Participants"
                    : "Open Seat — Participants Can Sit"}
                </span>
              </div>

              {/* 1-Tap Quick Seat Invite Strip (Host) */}
              {amIHost && unseatedViewers.length > 0 && (
                <div className="border-b border-stone-100 bg-amber-50/60 px-3.5 py-2.5">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-950">
                      <UserPlus className="h-3.5 w-3.5 text-amber-700" />
                      <span>Quick Invite to Seat</span>
                    </span>
                    <span className="font-mono-tabular text-[10px] font-bold text-amber-700">
                      {unseatedViewers.length} listening
                    </span>
                  </div>
                  <div className="flex items-stretch gap-2 overflow-x-auto pb-0.5">
                    {unseatedViewers.slice(0, 12).map((v) => {
                      const sent = Boolean(recentInvitedMap[v.partyId]);
                      return (
                        <button
                          key={v.partyId}
                          type="button"
                          onClick={() => {
                            const targetIdx = activeHostSeatMenu.seatIndex;
                            handleInviteUserToSeat(v.partyId, targetIdx);
                          }}
                          className={`flex w-[74px] shrink-0 flex-col items-center gap-1 rounded-2xl border p-1.5 transition-all active:scale-95 ${
                            sent
                              ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                              : "border-amber-200/80 bg-white text-stone-900 hover:border-amber-400"
                          }`}
                        >
                          <PartyAvatar dp={v.dp} name={v.name} size="xs" />
                          <span className="w-full truncate text-center text-[10px] font-bold">
                            {v.name.split(" ")[0]}
                          </span>
                          <span
                            className={`w-full rounded-lg py-0.5 text-center text-[9px] font-extrabold ${
                              sent
                                ? "bg-emerald-600 text-white"
                                : "bg-gradient-to-r from-[#9F1239] to-[#C8923E] text-white"
                            }`}
                          >
                            {sent ? "Sent ✓" : "Invite"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="divide-y divide-stone-100">
                <button
                  type="button"
                  onClick={() => {
                    const idx = activeHostSeatMenu.seatIndex;
                    const shouldLock = !activeHostSeatMenu.isLocked;
                    setHostSeatMenuTarget(null);
                    handleToggleSeatLock(idx, shouldLock);
                  }}
                  className={`flex h-13 w-full items-center justify-center gap-2 text-sm font-extrabold hover:bg-stone-50 ${
                    activeHostSeatMenu.isLocked ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {activeHostSeatMenu.isLocked ? (
                    <>
                      <Unlock className="h-4 w-4" />
                      <span>Unlock This Seat</span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" />
                      <span>Lock This Seat</span>
                    </>
                  )}
                </button>

                {amIHost && (
                  <button
                    type="button"
                    onClick={() => {
                      const idx = activeHostSeatMenu.seatIndex;
                      setHostSeatMenuTarget(null);
                      setInviteSeatTarget(idx);
                      setInviteSearchQuery("");
                      setShowInviteModal(true);
                    }}
                    className="flex h-13 w-full items-center justify-center gap-1.5 text-sm font-bold text-stone-900 hover:bg-stone-50"
                  >
                    <UserPlus className="h-4 w-4 text-amber-700" />
                    <span>
                      {unseatedViewers.length > 0
                        ? "Invite Listener / Seat Controls"
                        : "Invite Users to Mic"}
                    </span>
                  </button>
                )}

                {(!activeHostSeatMenu.isLocked || amIHost) && (
                  <button
                    type="button"
                    onClick={() => {
                      const idx = activeHostSeatMenu.seatIndex;
                      setHostSeatMenuTarget(null);
                      void handleTakeSeat(idx);
                    }}
                    className="flex h-13 w-full items-center justify-center text-sm font-bold text-stone-800 hover:bg-stone-50"
                  >
                    Take Seat Myself
                  </button>
                )}
              </div>

              <div className="h-2 bg-stone-100" />
              <button
                type="button"
                onClick={() => setHostSeatMenuTarget(null)}
                className="flex h-13 w-full items-center justify-center text-sm font-bold text-stone-600 hover:bg-stone-50"
              >
                Cancel
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 6: LIVE ROOM VIEWERS LIST (BOTTOM-TO-TOP SHEET)             */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showViewersModal && activeRoom && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowViewersModal(false)}
            className="fixed inset-0 z-[165] flex items-end justify-center bg-black/70 backdrop-blur-sm"
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[82dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border-t border-x border-slate-200 bg-white p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-slate-900 shadow-2xl"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300" />
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-slate-900">
                  <Users className="h-4 w-4 text-rose-600" />
                  <span>Room Audience ({activeRoom.viewerCount})</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowViewersModal(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  aria-label="Close Room Audience"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {activeRoom.viewers.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    No audience in room yet. Share your room link to invite listeners!
                  </p>
                ) : (
                  activeRoom.viewers.map((v) => {
                  const isAlreadySeated = activeRoom.seats.some(
                    (s) => s.occupantPartyId === v.partyId
                  );
                  const isRoomAdmin = (activeRoom.roomAdmins || []).includes(v.partyId);
                  return (
                    <div
                      key={v.partyId}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 hover:bg-slate-100/80"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setShowViewersModal(false);
                          void handleInspectUser(v.partyId, v);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <PartyAvatar
                          dp={v.dp}
                          name={v.name}
                          level={v.level}
                          frameId={v.equippedFrameId}
                          showFrame
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-xs font-extrabold text-slate-900">{v.name}</p>
                            <PartyVerifiedVBadge badge={v.verifiedBadge} size="xs" />
                            <PartyLevelBadge level={v.level} size="xs" />
                            {isRoomAdmin && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-cyan-50 px-1.5 py-0.5 text-[9px] font-extrabold text-cyan-700 border border-cyan-200">
                                <ShieldCheck className="h-2.5 w-2.5" />
                                ADMIN
                              </span>
                            )}
                          </div>
                          <p className="font-mono-tabular text-[10px] text-slate-500">
                            {v.partyId} · {getCountryMeta(v.country).flag} {v.country}
                            {v.age !== null ? ` · ${v.age}y` : ""}
                          </p>
                        </div>
                      </button>

                      {v.partyId === activeRoom.hostPartyId ? (
                        <Crown className="h-4 w-4 shrink-0 text-amber-500" />
                      ) : amIHost && !isAlreadySeated ? (
                        <button
                          type="button"
                          onClick={() => handleInviteUserToSeat(v.partyId)}
                          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-rose-600 px-2.5 text-[11px] font-extrabold text-white hover:bg-rose-500"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          <span>Invite</span>
                        </button>
                      ) : isAlreadySeated ? (
                        <span className="shrink-0 text-[10px] font-bold text-emerald-600">
                          On Seat
                        </span>
                      ) : null}
                    </div>
                  );
                }))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 7: SYSTEM MESSAGES & LIVE NOTIFICATIONS DRAWER              */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showNotifModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowNotifModal(false)}
            className="fixed inset-0 z-[175] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[84dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-slate-900">
                  {notifDrawerTab === "system" ? (
                    <Megaphone className="h-4 w-4 text-rose-600" />
                  ) : (
                    <BellRing className="h-4 w-4 text-rose-600" />
                  )}
                  <span>
                    {notifDrawerTab === "system" ? "System Messages" : "Party Notifications"}
                  </span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {notifDrawerTab === "activity" && notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleClearNotifications()}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-extrabold text-rose-600 hover:bg-rose-100"
                      title="Clear all notifications"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Clear All</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowNotifModal(false)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Tabs: System Messages (Admin) vs Activity & Invites */}
              <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setNotifDrawerTab("system");
                    markAllSystemMessagesRead();
                  }}
                  className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-extrabold transition-colors ${
                    notifDrawerTab === "system"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Megaphone className="h-3.5 w-3.5 text-rose-600" />
                  <span>System Messages</span>
                  {systemMessages.length > 0 && (
                    <span className="font-mono-tabular rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] text-slate-700">
                      {systemMessages.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setNotifDrawerTab("activity")}
                  className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-extrabold transition-colors ${
                    notifDrawerTab === "activity"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Bell className="h-3.5 w-3.5 text-rose-600" />
                  <span>Activity</span>
                  {unreadNotifCount > 0 && (
                    <span className="font-mono-tabular rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] text-white">
                      {unreadNotifCount}
                    </span>
                  )}
                </button>
              </div>

              {notifDrawerTab === "system" ? (
                <div className="mt-3 space-y-2.5">
                  {systemMessages.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 py-8 text-center text-xs text-slate-500">
                      No active System Messages from Admin right now.
                    </div>
                  ) : (
                    systemMessages.map((sm) => (
                      <div
                        key={sm.id}
                        className={`rounded-2xl border p-3.5 ${
                          sm.priority === "urgent"
                            ? "border-rose-200 bg-rose-50/80"
                            : sm.priority === "important"
                              ? "border-amber-200 bg-amber-50/80"
                              : "border-slate-200 bg-slate-50"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[9px] font-extrabold uppercase ${
                                sm.priority === "urgent"
                                  ? "bg-rose-600 text-white"
                                  : sm.priority === "important"
                                    ? "bg-amber-500 text-white"
                                    : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {sm.priority === "urgent"
                                ? "Urgent"
                                : sm.priority === "important"
                                  ? "Important"
                                  : "System"}
                            </span>
                            <span className="text-xs font-extrabold text-slate-900">
                              {sm.title}
                            </span>
                          </div>
                          <span className="font-mono-tabular text-[10px] text-slate-500">
                            {formatSmartMessageTime(sm.createdAtIso)}
                          </span>
                        </div>
                        <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                          {sm.message}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <>
                  {/* Browser Push Notification Permission Strip */}
                  {browserNotifPerm !== "granted" && browserNotifPerm !== "unsupported" && (
                    <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3">
                      <p className="text-[11px] font-medium text-amber-900">
                        Enable instant browser alerts for new Followers &amp; Crown Seat Invites.
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          void handleRequestBrowserNotifications({ openModalIfBlocked: true })
                        }
                        className="shrink-0 rounded-xl bg-amber-600 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-amber-500"
                      >
                        Allow
                      </button>
                    </div>
                  )}

                  <div className="mt-3 space-y-2">
                    {notifications.length === 0 ? (
                      <p className="py-8 text-center text-xs text-slate-500">
                        No notifications yet. Follow creators or join rooms to receive live updates!
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`flex items-start gap-2.5 rounded-xl border p-2.5 ${
                            n.read
                              ? "border-slate-200 bg-slate-50"
                              : "border-rose-200 bg-rose-50/50"
                          }`}
                        >
                          <PartyAvatar dp={n.fromDp} name={n.fromName} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <span className="truncate text-xs font-extrabold text-slate-900">
                                  {n.fromName}
                                </span>
                                <PartyLevelBadge level={n.fromLevel} size="xs" />
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleClearNotifications(n.id)}
                                aria-label="Clear notification"
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <p className="mt-0.5 text-xs leading-snug text-slate-600">
                              {n.message}
                            </p>
                            <div className="mt-1.5 flex items-center justify-between gap-2">
                              <span className="font-mono-tabular text-[10px] text-slate-400">
                                {formatSmartMessageTime(n.createdAtIso)}
                              </span>
                              {n.type === "room_live" && n.roomId && !activeRoom && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowNotifModal(false);
                                    handleJoinRoom(
                                      n.roomId!,
                                      Boolean(n.roomLocked),
                                      n.roomTitle || "Live Room"
                                    );
                                  }}
                                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-extrabold text-white hover:bg-emerald-500"
                                >
                                  {n.roomLocked ? "Join Private Room" : "Join Live Room"}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 8: AUDIENCE MIC REQUESTS + SETTINGS LOCK/UNLOCK ALL SEATS   */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showInviteModal && activeRoom && canManageSeatLocks && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowInviteModal(false)}
            className="fixed inset-0 z-[175] flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 36, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 36, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border-t border-x border-slate-200 bg-white p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-slate-900 shadow-2xl sm:rounded-3xl sm:border"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300 sm:hidden" />

              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-slate-900">
                  <svg
                    viewBox="0 0 28 24"
                    fill="none"
                    aria-hidden="true"
                    className="h-4.5 w-4.5 text-rose-600"
                  >
                    <path
                      d="M5.5 11.5V7.8C5.5 5.6 7.3 4 9.5 4H10.6L14 1.6L17.4 4H18.5C20.7 4 22.5 5.6 22.5 7.8V11.5"
                      fill="currentColor"
                      fillOpacity="0.9"
                    />
                    <rect x="3" y="10.2" width="3.6" height="7.8" rx="1.8" fill="currentColor" />
                    <rect x="21.4" y="10.2" width="3.6" height="7.8" rx="1.8" fill="currentColor" />
                    <rect x="6.2" y="12.2" width="15.6" height="5.8" rx="1.6" fill="currentColor" />
                    <path
                      d="M7.2 18.2V20.6M20.8 18.2V20.6"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span>Mic Requests</span>
                  {seatRequests.length > 0 && (
                    <span className="font-mono-tabular rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                      {seatRequests.length}
                    </span>
                  )}
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowChairSettings((v) => !v)}
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
                      showChairSettings
                        ? "border-rose-300 bg-rose-50 text-rose-600"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                    aria-label="Seat Lock Settings"
                    title="Seat Lock Settings"
                  >
                    <Settings className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowInviteModal(false)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    aria-label="Close Mic Requests"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Hidden by Default: Settings Drawer for Lock All / Unlock All Seats */}
              {showChairSettings && (
                <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">
                        Seat Lock Settings
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {allSeatsLocked
                          ? "All guest seats are locked — participants must send a mic request."
                          : `${lockedGuestSeatsCount} of ${Math.max(0, activeRoom.seats.length - 1)} guest seats locked.`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowInviteModal(false);
                        setShowSeatLocksModal(true);
                      }}
                      className="text-[10px] font-extrabold text-rose-600 hover:underline"
                    >
                      Single Seats →
                    </button>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={allSeatsLocked}
                      onClick={() => {
                        handleToggleLockAllSeats(true);
                        onToast("All guest seats locked");
                      }}
                      className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-extrabold text-white hover:bg-rose-500 disabled:opacity-45"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>Lock All Seats</span>
                    </button>
                    <button
                      type="button"
                      disabled={lockedGuestSeatsCount === 0}
                      onClick={() => {
                        handleToggleLockAllSeats(false);
                        onToast("All guest seats unlocked");
                      }}
                      className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-extrabold text-white hover:bg-emerald-500 disabled:opacity-45"
                    >
                      <Unlock className="h-3.5 w-3.5" />
                      <span>Unlock All Seats</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Primary Queue: Audience Mic Requests with Approve / Reject */}
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold text-slate-900">
                    Audience Mic Requests ({seatRequests.length})
                  </p>
                  <span className="text-[10px] font-semibold text-slate-500">
                    Approve places speaker directly on stage
                  </span>
                </div>

                <div className="mt-2.5 space-y-2">
                  {seatRequests.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-7 text-center">
                      <Mic className="mx-auto h-6 w-6 text-slate-400" />
                      <p className="mt-1.5 text-xs font-bold text-slate-700">
                        No pending mic requests
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Audience members who tap Request Mic or a locked seat will appear here.
                      </p>
                    </div>
                  ) : (
                    seatRequests.map((req) => (
                      <div
                        key={req.partyId}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <PartyAvatar
                            dp={req.dp}
                            name={req.name}
                            level={req.level}
                            frameId={req.equippedFrameId}
                            showFrame
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-xs font-extrabold text-slate-900">
                                {req.name}
                              </p>
                              <PartyLevelBadge level={req.level} size="xs" />
                            </div>
                            <p className="font-mono-tabular text-[10px] text-slate-500">
                              {req.partyId}
                              {typeof req.preferredSeatIndex === "number"
                                ? ` · Seat #${req.preferredSeatIndex + 1}`
                                : ""}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              sendWsMessage({
                                type: "seat_request_resolve",
                                roomId: activeRoom.roomId,
                                targetPartyId: req.partyId,
                                decision: "reject",
                              })
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-extrabold text-rose-600 hover:bg-rose-50"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Reject</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              sendWsMessage({
                                type: "seat_request_resolve",
                                roomId: activeRoom.roomId,
                                targetPartyId: req.partyId,
                                decision: "approve",
                              })
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-[11px] font-extrabold text-white shadow-xs hover:bg-emerald-500"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Approve</span>
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {amIHost && (
                <>
                  {/* Direct Invite Link Box */}
                  <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[11px] font-extrabold text-slate-800">
                      Direct Room Invite Link
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Invite friends directly into your live party room.
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyInviteLinkOnly()}
                        className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-extrabold text-slate-800 hover:bg-slate-100"
                      >
                        <Link2 className="h-3.5 w-3.5 text-rose-600" />
                        <span>Copy Link</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleShareActiveRoom()}
                        className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 text-xs font-extrabold text-white hover:bg-rose-500"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        <span>Share Room</span>
                      </button>
                    </div>
                  </div>

                  {/* Live Room Audience List with 1-Tap Seat Invite */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-slate-900">
                        Audience in Room ({unseatedViewers.length})
                      </p>
                      {inviteSeatTarget !== undefined && (
                        <button
                          type="button"
                          onClick={() => setInviteSeatTarget(undefined)}
                          className="text-[10px] font-extrabold text-rose-600 hover:underline"
                        >
                          Seat #{inviteSeatTarget + 1} · Clear
                        </button>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Tap Invite to send a seat invitation popup to any listener.
                    </p>
                    {unseatedViewers.length > 2 && (
                      <input
                        type="text"
                        value={inviteSearchQuery}
                        onChange={(e) => setInviteSearchQuery(e.target.value)}
                        placeholder="Filter listener by name or ID..."
                        className="mt-2 h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none"
                      />
                    )}
                    <div className="mt-2.5 space-y-2">
                      {(() => {
                        const q = inviteSearchQuery.trim().toLowerCase();
                        const filtered = q
                          ? unseatedViewers.filter(
                              (v) =>
                                v.name.toLowerCase().includes(q) ||
                                v.partyId.toLowerCase().includes(q)
                            )
                          : unseatedViewers;
                        if (filtered.length === 0) {
                          return (
                            <p className="rounded-xl border border-slate-200 bg-slate-50 py-6 text-center text-xs text-slate-500">
                              {unseatedViewers.length === 0
                                ? "No unseated audience members right now. Share your room link above to bring guests in!"
                                : "No matching audience member found."}
                            </p>
                          );
                        }
                        return filtered.map((v) => {
                          const sent = Boolean(recentInvitedMap[v.partyId]);
                          return (
                            <div
                              key={v.partyId}
                              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <PartyAvatar dp={v.dp} name={v.name} size="sm" />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <p className="truncate text-xs font-extrabold text-slate-900">
                                      {v.name}
                                    </p>
                                    <PartyLevelBadge level={v.level} size="xs" />
                                  </div>
                                  <p className="font-mono-tabular text-[10px] text-slate-500">
                                    {v.partyId} · {getCountryMeta(v.country).flag}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleInviteUserToSeat(v.partyId, inviteSeatTarget)}
                                className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-extrabold shadow-xs transition-all ${
                                  sent
                                    ? "bg-emerald-600 text-white"
                                    : "bg-rose-600 text-white hover:bg-rose-500"
                                }`}
                              >
                                <UserPlus className="h-3.5 w-3.5" />
                                <span>{sent ? "Sent ✓" : "Invite Seat"}</span>
                              </button>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 9: INCOMING CROWN SEAT INVITE (ACCEPT / REJECT POPUP)       */}
      {/* ================================================================= */}
      <AnimatePresence>
        {pendingSeatInvite && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[190] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.92, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="w-full max-w-sm overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 text-center text-slate-900 shadow-2xl"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50">
                <Crown className="h-6 w-6 text-amber-600" />
              </div>

              <h3 className="font-display mt-3 text-lg font-extrabold text-slate-900">
                Crown Seat Invitation!
              </h3>

              <div className="mt-3 flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-left">
                <PartyAvatar
                  dp={pendingSeatInvite.fromDp}
                  name={pendingSeatInvite.fromName}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-extrabold text-slate-900">
                      {pendingSeatInvite.fromName}
                    </p>
                    <PartyLevelBadge level={pendingSeatInvite.fromLevel} size="xs" />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-700">
                    Invited you to <strong className="text-rose-600">Crown Seat #{pendingSeatInvite.seatIndex + 1}</strong>
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    Room: {pendingSeatInvite.roomTitle}
                  </p>
                </div>
              </div>

              <p className="font-mono-tabular mt-2.5 text-[11px] font-bold text-amber-700">
                Expires in {inviteCountdownSec}s
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleRespondSeatInvite(false)}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-extrabold text-rose-600 hover:bg-rose-50"
                >
                  <XCircle className="h-4 w-4" />
                  <span>Reject</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleRespondSeatInvite(true)}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-500"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Accept &amp; Speak</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 9B: INCOMING ROYAL LUDO INVITATION POPUP                    */}
      {/* ================================================================= */}
      <AnimatePresence>
        {pendingLudoInvite && activeRoom && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[192] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.92, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="w-full max-w-sm overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 text-center text-slate-900 shadow-2xl"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50">
                <Dices className="h-6 w-6 text-emerald-600" />
              </div>

              <h3 className="font-display mt-3 text-lg font-extrabold text-slate-900">
                Royal Ludo Invite!
              </h3>

              <div className="mt-3 flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-left">
                <PartyAvatar
                  dp={pendingLudoInvite.fromDp}
                  name={pendingLudoInvite.fromName}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-slate-900">
                    {pendingLudoInvite.fromName}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Invited you to join the live Ludo table
                  </p>
                  <p className="mt-0.5 font-mono-tabular text-[11px] font-extrabold text-emerald-700">
                    {pendingLudoInvite.betCredits > 0
                      ? `Stake: ${pendingLudoInvite.betCredits.toLocaleString("en-IN")} Coins`
                      : "Free Fun Match"}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPendingLudoInvite(null)}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-extrabold text-rose-600 hover:bg-rose-50"
                >
                  <XCircle className="h-4 w-4" />
                  <span>Decline</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const inv = pendingLudoInvite;
                    setPendingLudoInvite(null);
                    setInRoomSlotMode("closed");
                    setInRoomLudoMode("split");
                    sendWsMessage({ type: "ludo_join", roomId: inv.roomId });
                  }}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-500"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Join Table</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 10: INSTANT ON-THE-SPOT PERMISSION ACCESS PROMPT            */}
      {/* ================================================================= */}
      <AnimatePresence>
        {permissionPromptModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPermissionPromptModal(null)}
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.93, y: 14 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.93, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 text-center text-slate-900 shadow-2xl"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 shadow-xs">
                {permissionPromptModal.kind === "mic" ? (
                  <Mic className="h-7 w-7 text-rose-600" />
                ) : (
                  <BellRing className="h-7 w-7 text-rose-600" />
                )}
              </div>

              <h3 className="font-display mt-3.5 text-lg font-extrabold text-slate-900">
                {permissionPromptModal.kind === "mic"
                  ? permissionPromptModal.micReason === "iframe_blocked"
                    ? "Open Direct Tab for Live Mic"
                    : "Allow Microphone Access"
                  : "Allow Live Notifications"}
              </h3>

              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {permissionPromptModal.kind === "mic"
                  ? permissionPromptModal.reason ||
                    "Grant Microphone access right now to talk live on Crown Seats."
                  : "Enable Notifications right now to get instant Follow, Room Live, and Crown Seat Invite alerts."}
              </p>

              {permissionPromptModal.kind === "mic" &&
                permissionPromptModal.micReason === "denied" && (
                  <div className="mt-2.5 space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-left text-[11px] leading-relaxed text-amber-900">
                    <p className="font-bold text-amber-950">
                      Chrome paused the Allow popup for this site:
                    </p>
                    <p>
                      1. Tap the address-bar icon → <strong>Permissions</strong> → tap{" "}
                      <strong>Reset permissions</strong> (this clears Chrome&apos;s hidden
                      auto-block immediately).
                    </p>
                    <p>
                      2. Make sure Chrome <strong>⋮ → Settings → Site settings → Microphone</strong>{" "}
                      is <strong>ON</strong>.
                    </p>
                    <p className="text-amber-800">
                      Then tap <strong>Allow Microphone Now</strong> below — Chrome&apos;s native
                      Allow popup will appear right away.
                    </p>
                  </div>
                )}

              {permissionPromptModal.kind === "notifications" && permissionPromptModal.blocked && (
                <p className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-900">
                  Switch <strong>Notifications → Allow</strong> in the browser address bar icon,
                  then tap below.
                </p>
              )}

              <div className="mt-4 flex flex-col gap-2">
                {permissionPromptModal.kind === "mic" &&
                permissionPromptModal.micReason === "iframe_blocked" ? (
                  <>
                    <a
                      href={typeof window !== "undefined" ? window.location.href : "/"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-500"
                    >
                      <ExternalLink className="h-4 w-4" />
                      <span>Open Direct Tab & Allow Mic</span>
                    </a>
                    <button
                      type="button"
                      disabled={retryingPermission}
                      onClick={() => void handleRetryGrantPermissionModal()}
                      className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-extrabold text-slate-800 hover:bg-slate-100 disabled:opacity-60"
                    >
                      <Mic className="h-4 w-4 text-rose-600" />
                      <span>
                        {retryingPermission ? "Requesting Mic..." : "Try Allow Mic Here"}
                      </span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={retryingPermission}
                    onClick={() => void handleRetryGrantPermissionModal()}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-500 disabled:opacity-60"
                  >
                    {permissionPromptModal.kind === "mic" ? (
                      <Mic className="h-4 w-4" />
                    ) : (
                      <BellRing className="h-4 w-4" />
                    )}
                    <span>
                      {retryingPermission
                        ? "Requesting Access..."
                        : permissionPromptModal.kind === "mic"
                          ? "Allow Microphone Now"
                          : "Allow Notifications Now"}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPermissionPromptModal(null)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Not Now
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* ================================================================= */}
      {/* MODAL 11: PRIVATE MY SOCIAL CIRCLE (FRIENDS · FOLLOWERS · FOLLOWING) */}
      {/* ================================================================= */}
      <AnimatePresence>
        {connectionsModal &&
          profile &&
          connectionsModal.targetPartyId.toLowerCase() === profile.partyId.toLowerCase() &&
          (() => {
            const activeList =
              connectionsModal.tab === "friends"
                ? connectionsModal.friends
                : connectionsModal.tab === "followers"
                  ? connectionsModal.followers
                  : connectionsModal.following;
            const q = connectionsModal.search.trim().toLowerCase();
            const visibleList = q
              ? activeList.filter((u) =>
                  `${u.name} ${u.partyId} ${u.country}`.toLowerCase().includes(q)
                )
              : activeList;

            return (
              <motion.div
                key="connections-full-page"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 24 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-[185] flex h-[100dvh] w-screen flex-col bg-[#FFFDF9] text-slate-900"
              >
                {/* Sticky Top Header */}
                <div className="shrink-0 border-b border-slate-200 bg-white px-4 pt-[max(0.9rem,env(safe-area-inset-top))] pb-3">
                  <div className="mx-auto max-w-2xl">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setConnectionsModal(null)}
                          aria-label="Back from social circle"
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        >
                          <ArrowLeft className="h-5 w-5" />
                        </button>
                        <div className="min-w-0">
                          <h3 className="font-display truncate text-base font-extrabold text-slate-900">
                            My Social Circle
                          </h3>
                          <p className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
                            <Lock className="h-3 w-3 text-rose-600" />
                            <span>Private · Only visible to you</span>
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Friends / Followers / Following 3-Tab Switcher */}
                    <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() =>
                          setConnectionsModal((prev) =>
                            prev ? { ...prev, tab: "friends" } : null
                          )
                        }
                        className={`h-9 rounded-xl text-[11px] font-extrabold transition-colors ${
                          connectionsModal.tab === "friends"
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "text-slate-600 hover:bg-white/80"
                        }`}
                      >
                        Friends ({connectionsModal.friends.length})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConnectionsModal((prev) =>
                            prev ? { ...prev, tab: "followers" } : null
                          )
                        }
                        className={`h-9 rounded-xl text-[11px] font-extrabold transition-colors ${
                          connectionsModal.tab === "followers"
                            ? "bg-rose-600 text-white shadow-xs"
                            : "text-slate-600 hover:bg-white/80"
                        }`}
                      >
                        Followers ({connectionsModal.followers.length})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConnectionsModal((prev) =>
                            prev ? { ...prev, tab: "following" } : null
                          )
                        }
                        className={`h-9 rounded-xl text-[11px] font-extrabold transition-colors ${
                          connectionsModal.tab === "following"
                            ? "bg-rose-600 text-white shadow-xs"
                            : "text-slate-600 hover:bg-white/80"
                        }`}
                      >
                        Following ({connectionsModal.following.length})
                      </button>
                    </div>

                    {/* Search Input */}
                    <div className="relative mt-3">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={connectionsModal.search}
                        onChange={(e) =>
                          setConnectionsModal((prev) =>
                            prev ? { ...prev, search: e.target.value } : null
                          )
                        }
                        placeholder="Search by name or Team Party ID..."
                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Full-Height Scrollable Connections List */}
                <div className="flex-1 overflow-y-auto px-4 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                  <div className="mx-auto max-w-2xl space-y-2">
                    {connectionsModal.loading ? (
                      <div className="flex flex-col items-center justify-center gap-2 py-12 text-slate-500">
                        <RefreshCw className="h-5 w-5 animate-spin text-rose-600" />
                        <p className="text-xs font-semibold">Loading your list...</p>
                      </div>
                    ) : visibleList.length === 0 ? (
                      <p className="py-12 text-center text-xs text-slate-500">
                        {q
                          ? `No matches found for "${connectionsModal.search.trim()}".`
                          : connectionsModal.tab === "friends"
                            ? "No Friends yet — when both users follow each other, they automatically become Friends!"
                            : connectionsModal.tab === "followers"
                              ? "No followers yet."
                              : "Not following anyone yet."}
                      </p>
                    ) : (
                      visibleList.map((u) => {
                        const isSelf = Boolean(profile && u.partyId === profile.partyId);
                        const isUserSuspended = Boolean(u.isBanned && !isSelf);
                        return (
                          <div
                            key={u.partyId}
                            className={`flex items-center justify-between gap-2 rounded-xl border p-3 shadow-xs ${
                              isUserSuspended
                                ? "border-rose-200/80 bg-rose-50/45 opacity-85"
                                : "border-slate-200 bg-white"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (isUserSuspended) {
                                  onToast("This account is suspended. Profile cannot be viewed.");
                                  return;
                                }
                                setConnectionsModal(null);
                                void handleInspectUser(u.partyId, u);
                              }}
                              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                            >
                              <PartyAvatar
                                dp={u.dp}
                                name={u.name}
                                size="sm"
                                className={isUserSuspended ? "grayscale opacity-70" : ""}
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p
                                    className={`truncate text-xs font-extrabold ${
                                      isUserSuspended
                                        ? "text-stone-500 line-through"
                                        : "text-slate-900"
                                    }`}
                                  >
                                    {u.name}
                                  </p>
                                  {isUserSuspended ? (
                                    <span className="inline-flex items-center gap-1 rounded bg-rose-600 px-1.5 py-0.5 text-[8.5px] font-black tracking-wide text-white">
                                      SUSPENDED
                                    </span>
                                  ) : (
                                    <>
                                      <PartyVerifiedVBadge badge={u.verifiedBadge} size="xs" />
                                      <PartyLevelBadge level={u.level} size="xs" />
                                      {u.isFriendWithMe && (
                                        <span className="rounded bg-emerald-100 px-1 py-0.5 text-[8px] font-extrabold text-emerald-700">
                                          FRIEND
                                        </span>
                                      )}
                                      {u.liveRoomId && (
                                        <span className="text-[9px] font-extrabold text-emerald-600">
                                          LIVE
                                        </span>
                                      )}
                                    </>
                                  )}
                                </div>
                                <p className="font-mono-tabular text-[10px] text-slate-500">
                                  {isUserSuspended
                                    ? `${u.partyId} · Account suspended · Profile hidden`
                                    : `${u.partyId} · ${getCountryMeta(u.country).flag} ${u.country}`}
                                </p>
                              </div>
                            </button>

                            {!isSelf && isUserSuspended ? (
                              u.isFollowingByMe ? (
                                <button
                                  type="button"
                                  disabled={followBusyId === u.partyId}
                                  onClick={() => void handleToggleFollow(u.partyId, true)}
                                  className="inline-flex h-8 shrink-0 items-center rounded-lg border border-rose-200 bg-white px-2.5 text-[11px] font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                                >
                                  Unfollow
                                </button>
                              ) : (
                                <span className="shrink-0 text-[10px] font-bold text-rose-600">
                                  Unavailable
                                </span>
                              )
                            ) : !isSelf ? (
                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConnectionsModal(null);
                                    void handleOpenPmWithUser(u.partyId, u);
                                  }}
                                  title={`Send PM to ${u.name}`}
                                  aria-label={`Send PM to ${u.name}`}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-200 bg-sky-50 text-sky-600 hover:bg-sky-100"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={followBusyId === u.partyId}
                                  onClick={() =>
                                    void handleToggleFollow(u.partyId, Boolean(u.isFollowingByMe))
                                  }
                                  className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-[11px] font-extrabold transition-colors disabled:opacity-60 ${
                                    u.isFriendWithMe
                                      ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                      : u.isFollowingByMe
                                        ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                                        : "bg-rose-600 text-white hover:bg-rose-500"
                                  }`}
                                >
                                  {u.isFriendWithMe ? (
                                    <UserCheck className="h-3 w-3 text-emerald-600" />
                                  ) : (
                                    <Heart
                                      className={`h-3 w-3 ${
                                        u.isFollowingByMe ? "fill-rose-500 text-rose-500" : ""
                                      }`}
                                    />
                                  )}
                                  <span>
                                    {u.isFriendWithMe
                                      ? "Friends"
                                      : u.isFollowingByMe
                                        ? "Following"
                                        : u.followsMe
                                          ? "Follow Back"
                                          : "Follow"}
                                  </span>
                                </button>
                              </div>
                            ) : null}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })()}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 12: LIVE ROOM 6 BACKGROUNDS + 6 STAGE LAYOUTS STUDIO        */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showRoomStyleModal && activeRoom && amIHost && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowRoomStyleModal(false)}
            className="fixed inset-0 z-[185] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.94, y: 14 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl"
            >
              {/* Clean White Header */}
              <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5 text-slate-900">
                <div>
                  <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-slate-900">
                    <Palette className="h-4 w-4 text-rose-600" />
                    <span>Stage Layouts &amp; Backgrounds</span>
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-500">
                    6 Backgrounds · 6 Stage Layouts · 6 / 9 / 12 / 16 Seats Live Switcher
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRoomStyleModal(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
                {/* 6 Room Backgrounds Gallery */}
                <div>
                  <p className="mb-2 text-xs font-extrabold text-slate-700">
                    6 Room Backgrounds (Romantic · Attitude · Royal)
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {PARTY_ROOM_THEMES.map((t) => {
                      const active = activeRoom.theme === t.id;
                      const isAdminUser = Boolean(
                        profile?.isOfficialAdmin || profile?.isPlatformAdmin
                      );
                      const unlocked = isPartyRoomThemeUnlocked(
                        myLevelMeta.level,
                        t.id,
                        isAdminUser
                      );
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            if (!unlocked) {
                              onToast(`Reach Lv.${t.minLevel} to unlock ${t.name} background.`);
                              return;
                            }
                            handleUpdateRoomStyle(t.id, undefined);
                          }}
                          className={`group relative h-20 overflow-hidden rounded-2xl border-2 text-left transition-all ${
                            active
                              ? "border-rose-600 ring-2 ring-rose-300"
                              : unlocked
                                ? "border-slate-200 opacity-90 hover:opacity-100"
                                : "border-slate-200 opacity-75"
                          }`}
                        >
                          <img
                            src={THEME_BG_IMAGES[t.id] || royalCrownPartyBg}
                            alt={t.name}
                            className={`h-full w-full object-cover transition-transform ${
                              unlocked ? "group-hover:scale-105" : "grayscale-[45%] brightness-75"
                            }`}
                          />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                          <div className="absolute right-2 bottom-1.5 left-2 text-white">
                            <p className="truncate text-[11px] font-extrabold">{t.name}</p>
                            <p className="truncate text-[9px] text-amber-100/80">
                              {unlocked ? t.subtitle : `Unlocks at Wealth Lv.${t.minLevel}`}
                            </p>
                          </div>
                          {active ? (
                            <span className="absolute top-1.5 right-1.5 rounded-md bg-rose-600 px-1.5 py-0.5 text-[8px] font-black text-white">
                              ACTIVE
                            </span>
                          ) : !unlocked ? (
                            <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-0.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[8px] font-black text-amber-200">
                              <Lock className="h-2.5 w-2.5" />
                              Lv.{t.minLevel}
                            </span>
                          ) : (
                            <span className="absolute top-1.5 right-1.5 rounded-md bg-emerald-600/85 px-1.5 py-0.5 text-[8px] font-black text-white">
                              Lv.{t.minLevel}+
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 6 Stage Map Layouts */}
                <div>
                  <p className="mb-2 text-xs font-extrabold text-slate-700">
                    6 Stage Seat Layouts
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {PARTY_ROOM_MAPS.map((m) => {
                      const active = activeRoomMap === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleUpdateRoomStyle(undefined, m.id)}
                          className={`rounded-2xl border-2 px-3 py-2 text-left transition-all ${
                            active
                              ? "border-rose-600 bg-rose-600 text-white shadow-sm"
                              : "border-slate-200 bg-slate-50 text-slate-900 hover:border-rose-300"
                          }`}
                        >
                          <p className="truncate text-xs font-extrabold">{m.name}</p>
                          <p
                            className={`mt-0.5 truncate text-[10px] ${
                              active ? "text-rose-100" : "text-slate-500"
                            }`}
                          >
                            {m.subtitle}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Seat Count Live Switcher */}
                <div>
                  <p className="mb-2 text-xs font-extrabold text-slate-700">
                    Seat Capacity ({activeRoom.seatCount || activeRoom.seats.length} Seats)
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {([6, 9, 12, 16] as const).map((cnt) => {
                      const active = (activeRoom.seatCount || activeRoom.seats.length) === cnt;
                      return (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => handleUpdateRoomStyle(undefined, undefined, cnt)}
                          className={`h-10 rounded-xl border-2 text-xs font-black transition-all ${
                            active
                              ? "border-rose-600 bg-rose-600 text-white"
                              : "border-slate-200 bg-slate-50 text-slate-900 hover:border-rose-300"
                          }`}
                        >
                          {cnt} Seats
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Room Announcement Marquee Setter (Host / Admin) */}
                <div>
                  <p className="mb-2 text-xs font-extrabold text-slate-700">
                    Room Announcement Ticker (Marquee)
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={160}
                      value={announcementDraft}
                      onChange={(e) => setAnnouncementDraft(e.target.value)}
                      placeholder="Type room announcement banner..."
                      className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 outline-none focus:border-rose-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        sendWsMessage({
                          type: "room_announcement_set",
                          roomId: activeRoom.roomId,
                          text: announcementDraft.trim(),
                        });
                        onToast(
                          announcementDraft.trim()
                            ? "Room announcement updated!"
                            : "Room announcement cleared."
                        );
                      }}
                      className="h-10 shrink-0 rounded-xl bg-rose-600 px-3.5 text-xs font-extrabold text-white hover:bg-rose-500"
                    >
                      Save
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowRoomStyleModal(false)}
                  className="h-10 w-full rounded-xl bg-slate-900 text-xs font-extrabold text-white shadow-sm hover:bg-slate-800"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* LEVEL RULES, PHONE MUSIC DECK, PRIVATE MESSAGES & LEGAL MODALS    */}
      {/* ================================================================= */}
      {profile && (
        <>
          <PartyLevelRulesModal
            open={showLevelRulesModal}
            onClose={() => setShowLevelRulesModal(false)}
            currentXp={profile.xp}
            userName={profile.name}
            userDp={profile.dp}
            equippedFrameId={profile.equippedFrameId}
            equippedEntryBadgeId={profile.equippedEntryBadgeId}
            equippedChatBubbleId={profile.equippedChatBubbleId}
            equippedBgId={profile.equippedBgId}
            isAdmin={Boolean(profile.isOfficialAdmin || profile.isPlatformAdmin)}
            themeImages={THEME_BG_IMAGES}
            equipping={equippingBaggage}
            onEquip={(payload) => {
              if (payload.bgId) {
                setRoomTheme(payload.bgId);
              }
              void handleEquipBaggage(payload);
            }}
          />

          <PartyMusicDeckModal
            open={showMusicDeckModal}
            onClose={() => setShowMusicDeckModal(false)}
            playlist={musicPlaylist}
            currentTrack={currentTrack}
            playing={musicPlaying}
            currentTime={musicCurrentTime}
            duration={musicDuration}
            volume={musicVolume}
            loop={musicLoop}
            broadcastToRoom={broadcastMusicToRoom}
            onAddFiles={addLocalAudioFiles}
            onRemoveTrack={removeLocalAudioTrack}
            onPlayTrack={(id) => void playLocalTrack(id)}
            onTogglePlay={() => void toggleMusicPlay()}
            onNext={nextLocalTrack}
            onPrev={prevLocalTrack}
            onSeek={seekLocalMusic}
            onVolumeChange={setMusicVolume}
            onToggleLoop={() => setMusicLoop((v) => !v)}
            onToggleBroadcast={() => setBroadcastMusicToRoom((v) => !v)}
          />

          <PartyPmModal
            open={showPmModal}
            onClose={() => setShowPmModal(false)}
            myPartyId={profile.partyId}
            threads={dmThreads}
            loadingThreads={dmLoadingThreads}
            activePartner={dmActivePartner}
            messages={dmMessages}
            loadingMessages={dmLoadingMessages}
            sending={dmSending}
            deletingMessageId={deletingDmId}
            onSelectPartner={(pid) => void handleOpenPmWithUser(pid)}
            onBackToInbox={() => setDmActivePartner(null)}
            onSendMessage={handleSendPm}
            onClearConversation={(pid) => void handleClearPm(pid)}
            onDeleteMessage={(msgId, partnerPid) => void handleDeleteSinglePm(msgId, partnerPid)}
            onReactMessage={(msgId, emoji) => void handleReactPm(msgId, emoji)}
            onInspectUser={(pid) => {
              setShowPmModal(false);
              void handleInspectUser(pid);
            }}
          />
        </>
      )}

      <AnimatePresence>
        {legalModalTab && (
          <LegalPolicyView
            agencyName={agencyName}
            agencyId="2250342"
            lang="hinglish"
            initialTab={legalModalTab}
            zIndexClass="z-[230]"
            onCopyAgencyId={() => {
              void navigator.clipboard.writeText("2250342").catch(() => {});
              onToast("Copied Agency ID 2250342");
            }}
            onClose={() => setLegalModalTab(null)}
          />
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* COMMENT CLICK ACTION SHEET (VIEW PROFILE OR REPORT WITH EVIDENCE) */}
      {/* ================================================================= */}
      <AnimatePresence>
        {selectedCommentTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedCommentTarget(null)}
            className="fixed inset-0 z-[210] flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center"
          >
            <motion.div
              initial={{ scale: 0.95, y: 14 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm overflow-hidden rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <PartyAvatar
                    dp={selectedCommentTarget.senderDp}
                    name={selectedCommentTarget.senderName}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-slate-900">
                      {selectedCommentTarget.senderName}
                    </p>
                    <p className="font-mono-tabular text-[10px] font-bold text-slate-500">
                      {selectedCommentTarget.senderPartyId}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCommentTarget(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                  aria-label="Close comment options"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3 p-4">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[10px] font-extrabold tracking-wide text-slate-500 uppercase">
                    Selected Comment
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-800">
                    &ldquo;{selectedCommentTarget.text}&rdquo;
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const target = selectedCommentTarget;
                    setSelectedCommentTarget(null);
                    openReportCommentModal(target);
                  }}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 text-xs font-extrabold text-white shadow-sm hover:bg-rose-500"
                >
                  <Flag className="h-4 w-4" />
                  <span>Report Comment (Attach Evidence)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const pid = selectedCommentTarget.senderPartyId;
                    setSelectedCommentTarget(null);
                    void handleInspectUser(pid);
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-xs font-bold text-slate-800 hover:bg-slate-100"
                >
                  <User className="h-4 w-4 text-slate-600" />
                  <span>View User Profile</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* USER ACCOUNT & ROOM COMMENT REPORT MODAL (WITH EVIDENCE CARD)     */}
      {/* ================================================================= */}
      <AnimatePresence>
        {reportModalTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !submittingReport && setReportModalTarget(null)}
            className="fixed inset-0 z-[220] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <motion.form
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSubmitPartyReport}
              className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-slate-900">
                  <Flag className="h-4 w-4 text-rose-600" />
                  <span>
                    {reportModalTarget.reportType === "comment"
                      ? "Report Comment to Admin"
                      : "Report User Account"}
                  </span>
                </h3>
                <button
                  type="button"
                  disabled={submittingReport}
                  onClick={() => setReportModalTarget(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <PartyAvatar
                  dp={reportModalTarget.targetDp}
                  name={reportModalTarget.targetName}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-slate-900">
                    {reportModalTarget.targetName}
                  </p>
                  <p className="font-mono-tabular text-[11px] font-bold text-slate-500">
                    ID: {reportModalTarget.targetPartyId}
                  </p>
                </div>
              </div>

              {reportModalTarget.reportType === "comment" &&
                reportModalTarget.evidenceCommentText && (
                  <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-extrabold tracking-wide text-amber-800 uppercase">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>Attached Evidence (Name, ID &amp; Comment)</span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-slate-900">
                      {reportModalTarget.targetName} ({reportModalTarget.targetPartyId}):{" "}
                      <span className="italic text-slate-700">
                        &ldquo;{reportModalTarget.evidenceCommentText}&rdquo;
                      </span>
                    </p>
                    {reportModalTarget.evidenceRoomTitle && (
                      <p className="mt-1 text-[10px] text-slate-600">
                        Room: {reportModalTarget.evidenceRoomTitle} ({reportModalTarget.evidenceRoomId})
                      </p>
                    )}
                  </div>
                )}

              <div className="mt-4">
                <label className="mb-1.5 block text-[11px] font-bold text-slate-600 uppercase">
                  Select Reason
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    "Abusing / Bad Language",
                    "Harassment / Bullying",
                    "Spam / Scam",
                    "Inappropriate Content",
                    "Fake / Impersonation",
                    "Other",
                  ].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setReportReason(r)}
                      className={`min-h-[40px] rounded-xl border px-2.5 py-1.5 text-left text-[11px] font-bold transition-colors ${
                        reportReason === r
                          ? "border-rose-600 bg-rose-600 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {reportReason === "Other" && (
                <div className="mt-3">
                  <label className="mb-1 block text-[11px] font-bold text-slate-700">
                    Write Reason *
                  </label>
                  <input
                    type="text"
                    value={reportCustomReason}
                    onChange={(e) => setReportCustomReason(e.target.value)}
                    maxLength={80}
                    required
                    placeholder="Enter report reason..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <div className="mt-3">
                <label className="mb-1 block text-[11px] font-bold text-slate-700">
                  Additional Details (Optional)
                </label>
                <textarea
                  rows={2}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  maxLength={400}
                  placeholder="Add extra context for Admin review..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  disabled={submittingReport}
                  onClick={() => setReportModalTarget(null)}
                  className="h-11 flex-1 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 text-xs font-extrabold text-white shadow-sm hover:bg-rose-500 disabled:opacity-50"
                >
                  <Flag className="h-4 w-4" />
                  <span>{submittingReport ? "Submitting..." : "Submit Report"}</span>
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 11: ONE-TIME NEW USER WELCOME SPOTLIGHT                     */}
      {/* ================================================================= */}
      <AnimatePresence>
        {activeWelcomeNotif && profile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[178] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label="Welcome to TEAM PARTY"
            onClick={() => dismissWelcomeSpotlight()}
          >
            <motion.div
              initial={{ scale: 0.94, y: 14 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200">
                    <Crown className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold tracking-[0.16em] text-rose-600 uppercase">
                      Official Welcome · {profile.partyId}
                    </p>
                    <h3 className="font-display text-lg font-extrabold text-slate-900">
                      Welcome to TEAM PARTY!
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismissWelcomeSpotlight()}
                  aria-label="Close welcome message"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-slate-700">
                <p className="font-semibold text-slate-900">{activeWelcomeNotif.message}</p>
                <p className="font-mono-tabular mt-2 text-[11px] font-extrabold text-amber-800">
                  Starter Gift: +50 XP Unlocked · Level {myLevelMeta.level} ({myLevelMeta.tierTitle})
                </p>
              </div>

              <div className="mt-3.5 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                  <p className="font-extrabold text-slate-900">Multi-Seat Live Audio</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    6/9/12-seat rooms, 6 layouts, Music Deck &amp; Match Reactions
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                  <p className="font-extrabold text-slate-900">3D Royal Slot</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Play live right inside any Party Room while chatting
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                  <p className="font-extrabold text-slate-900">Baggage Unlocks</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Earn XP to unlock Animated Frames &amp; Grand Entry
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                  <p className="font-extrabold text-slate-900">Safe &amp; Private</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    1-on-1 PM inbox, TP-ID search &amp; instant Report shield
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => dismissWelcomeSpotlight("baggage")}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-extrabold text-slate-800 hover:bg-slate-50"
                >
                  <Package className="h-4 w-4 text-rose-600" />
                  <span>Open Baggage</span>
                </button>
                <button
                  type="button"
                  onClick={() => dismissWelcomeSpotlight("rooms")}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-black text-white shadow-sm hover:bg-rose-500"
                >
                  <Radio className="h-4 w-4" />
                  <span>Explore Live Rooms</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 12: HOST PERSISTENT SAVED ROOM ADMINS MANAGER               */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showRoomAdminsModal && activeRoom && amIHost && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowRoomAdminsModal(false)}
            className="fixed inset-0 z-[176] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.94, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-5 w-5 text-cyan-600" />
                  <div>
                    <h3 className="font-display text-base font-extrabold text-slate-900">
                      Room Admin List ({(activeRoom.roomAdmins || []).length})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Saved permanently until you remove them
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRoomAdminsModal(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const clean = normalizePartyIdInput(newRoomAdminIdInput);
                    if (!clean || clean === "TP-") return;
                    handleToggleRoomAdmin(clean, true);
                    setNewRoomAdminIdInput("");
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={newRoomAdminIdInput}
                    onChange={(e) => setNewRoomAdminIdInput(e.target.value)}
                    placeholder="Add Room Admin by ID (e.g. 501002)..."
                    className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!newRoomAdminIdInput.trim()}
                    className="inline-flex h-10 items-center gap-1 rounded-xl bg-cyan-600 px-3 text-xs font-extrabold text-white hover:bg-cyan-500 disabled:opacity-45"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </form>

                {(activeRoom.roomAdmins || []).length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center text-xs text-slate-500">
                    No Room Admins added yet. Add by Party ID above or tap any user in your room to Make Room Admin.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(activeRoom.roomAdmins || []).map((adminPid) => {
                      const lower = adminPid.toLowerCase();
                      const liveOcc =
                        activeRoom.seats.find((s) => s.occupant?.partyId.toLowerCase() === lower)
                          ?.occupant ||
                        activeRoom.viewers.find((v) => v.partyId.toLowerCase() === lower);
                      const cached = liveOcc || roomAdminProfileCache[lower];
                      return (
                        <div
                          key={adminPid}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-cyan-200 bg-cyan-50/70 p-3"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <PartyAvatar
                              dp={cached?.dp || "avatar:champagne-crown"}
                              name={cached?.name || adminPid}
                              level={cached?.level || 1}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-cyan-600" />
                                <p className="truncate text-xs font-extrabold text-slate-900">
                                  {cached?.name || adminPid}
                                </p>
                              </div>
                              <p className="font-mono-tabular text-[11px] font-bold text-slate-600">
                                {adminPid}{" "}
                                <span className="text-[10px] text-emerald-600">
                                  {liveOcc ? "· In Room Now" : "· Saved Admin"}
                                </span>
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleRoomAdmin(adminPid, false)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-rose-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-rose-500"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Remove</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* ROOM HUB BOTTOM SHEET: Games · Music · Invite · Display · Host    */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showRoomHubSheet && activeRoom && profile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowRoomHubSheet(false)}
            className="fixed inset-0 z-[155] flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border-t border-slate-200 bg-white p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-slate-900 shadow-2xl sm:rounded-3xl sm:border"
            >
              {/* Drag Grab Handle on Mobile */}
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300 sm:hidden" />

              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-display text-base font-extrabold text-slate-900">
                    Room Hub
                  </h3>
                  <p className="text-[11px] font-medium text-slate-500">
                    Messages, games, music, themes &amp; stage controls
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRoomHubSheet(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  aria-label="Close Room Hub"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 space-y-4">
                {/* SECTION 1: GAMES & MUSIC */}
                <div>
                  <p className="mb-2 px-1 text-[10px] font-extrabold tracking-widest text-slate-500 uppercase">
                    Games &amp; Music
                  </p>
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowRoomHubSheet(false);
                        unlockRoomAudio();
                        setInRoomSlotMode("closed");
                        setInRoomLudoMode("split");
                        sendWsMessage({ type: "ludo_open", roomId: activeRoom.roomId });
                      }}
                      className="flex min-h-[46px] w-full items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-left text-xs font-extrabold text-emerald-900 hover:bg-emerald-100/70"
                    >
                      <span className="flex items-center gap-3">
                        <Dices className="h-4 w-4 text-emerald-600" />
                        <span>Play Royal Ludo (Split View)</span>
                      </span>
                      {activeRoom.ludoGame && activeRoom.ludoGame.players.length > 0 ? (
                        <span className="font-mono-tabular rounded-lg bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                          {activeRoom.ludoGame.players.length} Playing
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-emerald-700">Split</span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowRoomHubSheet(false);
                        unlockRoomAudio();
                        setInRoomLudoMode("closed");
                        setInRoomSlotMode("split");
                      }}
                      className="flex min-h-[46px] w-full items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 text-left text-xs font-extrabold text-rose-900 hover:bg-rose-100/70"
                    >
                      <span className="flex items-center gap-3">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                          <SlotSymbolGraphic symbol="crown" size="sm" />
                        </span>
                        <span>
                          {inRoomSlotMode === "minimized"
                            ? "Resume 3D Royal Slot"
                            : "Play 3D Royal Slot (Split View)"}
                        </span>
                      </span>
                      <span className="text-[10px] font-bold text-rose-600">Live</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowRoomHubSheet(false);
                        unlockRoomAudio();
                        setShowMusicDeckModal(true);
                      }}
                      className="flex min-h-[46px] w-full items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-bold text-slate-800 hover:bg-slate-100"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Music2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span className="truncate">
                          {currentTrack && musicPlaying
                            ? `Playing: ${currentTrack.name}`
                            : "Phone Music & Audio"}
                        </span>
                      </span>
                      {musicPlaying && (
                        <span className="shrink-0 rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-extrabold text-white uppercase">
                          Live
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                {/* SECTION 2: MESSAGES, AUDIO & SETTINGS */}
                <div>
                  <p className="mb-2 px-1 text-[10px] font-extrabold tracking-widest text-slate-500 uppercase">
                    Messages, Audio &amp; Settings
                  </p>
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowRoomHubSheet(false);
                        setWalletInitialTab("coins");
                        setShowWalletModal(true);
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-left text-xs font-extrabold text-amber-950 hover:bg-amber-100/70"
                    >
                      <span className="flex items-center gap-3">
                        <Wallet className="h-4 w-4 text-amber-600" />
                        <span>My Wallet ({PARTY_WALLET_CONFIG.coinName} &amp; {PARTY_WALLET_CONFIG.diamondName})</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] font-black text-amber-800">
                        {Math.max(0, Math.round(profile?.walletCoins ?? walletCredits)).toLocaleString("en-IN")}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowRoomHubSheet(false);
                        void handleOpenPmInbox();
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-slate-100"
                    >
                      <span className="flex items-center gap-3">
                        <MessageCircle className="h-4 w-4 text-sky-600" />
                        <span>Private Messages (PM)</span>
                      </span>
                      {dmTotalUnread > 0 ? (
                        <span className="font-mono-tabular rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                          {dmTotalUnread > 99 ? "99+" : dmTotalUnread}
                        </span>
                      ) : (
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowRoomHubSheet(false);
                        void handleOpenNotifications();
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-slate-100"
                    >
                      <span className="flex items-center gap-3">
                        {totalBellUnread > 0 ? (
                          <BellRing className="h-4 w-4 text-rose-600" />
                        ) : (
                          <Bell className="h-4 w-4 text-amber-600" />
                        )}
                        <span>Notifications &amp; Alerts</span>
                      </span>
                      {totalBellUnread > 0 ? (
                        <span className="font-mono-tabular rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                          {totalBellUnread > 99 ? "99+" : totalBellUnread}
                        </span>
                      ) : (
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowRoomHubSheet(false);
                        setShowStageMicsModal(true);
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-left text-xs font-extrabold text-emerald-900 hover:bg-emerald-100/70"
                    >
                      <span className="flex items-center gap-3">
                        <Mic className="h-4 w-4 text-emerald-600" />
                        <span>Stage Speaker Mic Controls</span>
                      </span>
                      <span className="font-mono-tabular rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                        {seatedSpeakers.length} Seated
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowRoomHubSheet(false);
                        void handleShareActiveRoom();
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-slate-100"
                    >
                      <span className="flex items-center gap-3">
                        <Share2 className="h-4 w-4 text-rose-600" />
                        <span>Share Room Invite Link</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleToggleKeepScreenAwake()}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-slate-100"
                    >
                      <span className="flex items-center gap-3">
                        <Sun
                          className={`h-4 w-4 ${keepScreenAwake ? "text-amber-500" : "text-slate-500"}`}
                        />
                        <span>Keep Screen On</span>
                      </span>
                      <span
                        className={`text-[10px] font-extrabold uppercase ${
                          keepScreenAwake ? "text-emerald-600" : "text-slate-400"
                        }`}
                      >
                        {keepScreenAwake ? "Active" : "Off"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowRoomHubSheet(false);
                        void handleRequestBrowserNotifications({ openModalIfBlocked: true });
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-slate-100"
                    >
                      <span className="flex items-center gap-3">
                        <BellRing className="h-4 w-4 text-sky-600" />
                        <span>Browser Alerts</span>
                      </span>
                      <span className="text-[10px] font-extrabold text-rose-600 uppercase">
                        {browserNotifPerm === "granted"
                          ? "ON"
                          : browserNotifPerm === "denied"
                            ? "Enable"
                            : "Allow"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowRoomHubSheet(false);
                        setShowLevelRulesModal(true);
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-slate-100"
                    >
                      <span className="flex items-center gap-3">
                        <Trophy className="h-4 w-4 text-amber-600" />
                        <span>Level Rules &amp; Tier Perks</span>
                      </span>
                      <span className="font-mono-tabular text-[10px] font-extrabold text-amber-700">
                        Lv.{myLevelMeta.level}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowRoomHubSheet(false);
                        setShowBlacklistModal(true);
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-slate-100"
                    >
                      <span className="flex items-center gap-3">
                        <Ban className="h-4 w-4 text-rose-600" />
                        <span>Blacklist</span>
                      </span>
                      <span className="font-mono-tabular text-[10px] font-extrabold text-slate-600">
                        {blacklistedUsers.length}
                      </span>
                    </button>

                    {mySeat && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowRoomHubSheet(false);
                          sendWsMessage({ type: "seat_leave", roomId: activeRoom.roomId });
                        }}
                        className="flex min-h-[44px] w-full items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-left text-xs font-bold text-rose-700 hover:bg-rose-100"
                      >
                        <UserMinus className="h-4 w-4 text-rose-600" />
                        <span>Step Down from Seat</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setShowRoomHubSheet(false);
                        handleLeaveRoom();
                      }}
                      className="flex min-h-[44px] w-full items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-left text-xs font-bold text-rose-700 hover:bg-rose-100"
                    >
                      <LogOut className="h-4 w-4 text-rose-600" />
                      <span>Leave Room</span>
                    </button>
                  </div>
                </div>

                {/* SECTION 3: HOST, STAGE THEME & ADMIN CONTROLS */}
                {(canManageSeatLocks || amIPlatformAdmin) && (
                  <div>
                    <p className="mb-2 px-1 text-[10px] font-extrabold tracking-widest text-slate-500 uppercase">
                      {amIHost ? "Stage Style & Host Controls" : "Admin Controls"}
                    </p>
                    <div className="space-y-1.5">
                      {amIHost && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowRoomHubSheet(false);
                            setAnnouncementDraft(activeRoom.roomAnnouncement || "");
                            setShowRoomStyleModal(true);
                          }}
                          className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-fuchsia-200 bg-fuchsia-50/70 px-3.5 py-2 text-left text-xs font-extrabold text-fuchsia-900 hover:bg-fuchsia-100/70"
                        >
                          <span className="flex items-center gap-3">
                            <Palette className="h-4 w-4 text-fuchsia-600" />
                            <span>Stage Layouts, Themes &amp; Announcement</span>
                          </span>
                          <span className="rounded bg-fuchsia-600 px-2 py-0.5 text-[9px] font-black text-white">
                            6+6
                          </span>
                        </button>
                      )}

                      {canManageSeatLocks && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowRoomHubSheet(false);
                            setShowPkSetupModal(true);
                          }}
                          className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-left text-xs font-extrabold text-amber-950 hover:bg-amber-100/70"
                        >
                          <span className="flex items-center gap-3">
                            <Swords className="h-4 w-4 text-rose-600" />
                            <span>
                              {activeRoom.pkBattle?.status === "active"
                                ? "PK Battle Live Controls"
                                : "Start Host vs Team PK Battle"}
                            </span>
                          </span>
                          <span className="rounded bg-rose-600 px-2 py-0.5 text-[9px] font-black text-white uppercase">
                            {activeRoom.pkBattle?.status === "active" ? "LIVE" : "PK"}
                          </span>
                        </button>
                      )}

                      {canManageSeatLocks && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setShowRoomHubSheet(false);
                              handleToggleLockAllSeats(!allSeatsLocked);
                            }}
                            className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-slate-100"
                          >
                            <span className="flex items-center gap-3">
                              {allSeatsLocked ? (
                                <Unlock className="h-4 w-4 text-emerald-600" />
                              ) : (
                                <Lock className="h-4 w-4 text-rose-600" />
                              )}
                              <span>
                                {allSeatsLocked ? "Unlock All Seats" : "Lock All Seats"}
                              </span>
                            </span>
                            <span className="text-[10px] font-extrabold text-slate-600 uppercase">
                              {allSeatsLocked ? "Locked" : "Open"}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setShowRoomHubSheet(false);
                              setShowSeatLocksModal(true);
                            }}
                            className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50/70 px-3.5 py-2 text-left text-xs font-extrabold text-rose-900 hover:bg-rose-100/70"
                          >
                            <span className="flex items-center gap-3">
                              <Shield className="h-4 w-4 text-rose-600" />
                              <span>Individual Seat Locks</span>
                            </span>
                            <span className="font-mono-tabular rounded bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                              {lockedGuestSeatsCount}/{Math.max(0, activeRoom.seats.length - 1)} Locked
                            </span>
                          </button>
                        </>
                      )}

                      {amIHost && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setShowRoomHubSheet(false);
                              setInviteSeatTarget(undefined);
                              setShowChairSettings(false);
                              setShowInviteModal(true);
                            }}
                            className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-left text-xs font-extrabold text-amber-900 hover:bg-amber-100/70"
                          >
                            <span className="flex items-center gap-3">
                              <UserPlus className="h-4 w-4 text-amber-700" />
                              <span>Mic Requests &amp; Invite Audience</span>
                            </span>
                            {seatRequests.length > 0 ? (
                              <span className="font-mono-tabular rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                                {seatRequests.length} Pending
                              </span>
                            ) : allSeatsLocked ? (
                              <span className="text-[10px] font-bold text-amber-700">
                                Locked OK
                              </span>
                            ) : null}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setShowRoomHubSheet(false);
                              setShowRoomAdminsModal(true);
                            }}
                            className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-cyan-200 bg-cyan-50/70 px-3.5 py-2 text-left text-xs font-bold text-cyan-900 hover:bg-cyan-100/70"
                          >
                            <span className="flex items-center gap-3">
                              <ShieldCheck className="h-4 w-4 text-cyan-600" />
                              <span>Saved Room Admins</span>
                            </span>
                            <span className="font-mono-tabular rounded bg-cyan-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                              {(activeRoom.roomAdmins || []).length}
                            </span>
                          </button>
                        </>
                      )}

                      {amIPlatformAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowRoomHubSheet(false);
                            setShowPlatformAdminModal(true);
                          }}
                          className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-left text-xs font-extrabold text-amber-950 hover:bg-amber-100"
                        >
                          <span className="flex items-center gap-3">
                            <Crown className="h-4 w-4 text-amber-600" />
                            <span>Platform Admin Powers</span>
                          </span>
                          <span className="rounded bg-amber-600 px-2 py-0.5 text-[9px] font-black text-white uppercase">
                            Admin
                          </span>
                        </button>
                      )}

                      {amIHost && (
                        <button
                          type="button"
                          disabled={closingRoom}
                          onClick={() => {
                            setShowRoomHubSheet(false);
                            setShowCloseRoomConfirm(true);
                          }}
                          className="flex min-h-[44px] w-full items-center gap-3 rounded-2xl bg-rose-600 px-3.5 py-2 text-left text-xs font-extrabold text-white hover:bg-rose-500 disabled:opacity-60"
                        >
                          <X className="h-4 w-4 text-white" />
                          <span>{closingRoom ? "Closing Room..." : "Close Live Room"}</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* FULL-PAGE 13: TEAM PARTY ROYAL LUDO GAME (OFFLINE FULL PAGE)      */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showLudoModal && profile && (
          <PartyLudoGameModal
            profile={profile}
            activeRoom={activeRoom}
            privateLudoGame={privateLudoGame}
            ludoCodeError={ludoCodeError}
            onClearLudoCodeError={() => setLudoCodeError("")}
            defaultMode={ludoDefaultMode}
            variant="fullpage"
            walletCredits={walletCredits}
            canPlayCoinGames={serviceSettings.gameWalletServiceEnabled || amIPlatformAdmin}
            onOpenWallet={handleOpenWalletCoins}
            onWalletCreditsChange={handleLudoWalletCreditsChange}
            sendWsMessage={sendWsMessage}
            onClose={() => setShowLudoModal(false)}
          />
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 14: OFFICIAL 501001 & PLATFORM ADMIN POWERS CONSOLE         */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showPlatformAdminModal && profile && amIPlatformAdmin && (
          <PartyPlatformAdminConsoleModal
            profile={profile}
            sessionToken={tokenRef.current || undefined}
            onToast={onToast}
            onRefreshLobby={() => void loadLobbyState()}
            onClose={() => setShowPlatformAdminModal(false)}
          />
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 15: INDIVIDUAL STAGE SPEAKER MIC CONTROLS                   */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showStageMicsModal && activeRoom && profile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowStageMicsModal(false)}
            className="fixed inset-0 z-[172] flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 36, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 36, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[84dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border-t border-slate-200 bg-white p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-slate-900 shadow-2xl sm:rounded-3xl sm:border"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300 sm:hidden" />

              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-slate-900">
                    <Mic className="h-4 w-4 text-emerald-600" />
                    <span>Stage Speaker Mics</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {seatedSpeakers.length} seated ·{" "}
                    {
                      seatedSpeakers.filter(
                        (s) => !s.isSelfMuted && !s.isMutedByHost
                      ).length
                    }{" "}
                    mic live
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowStageMicsModal(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  aria-label="Close Stage Speaker Mics"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {(amIHost || amIRoomAdmin) &&
                seatedSpeakers.some(
                  (s) =>
                    s.seatIndex > 0 &&
                    s.occupant &&
                    canIModerateUser(
                      s.occupant.partyId,
                      calculatePartyLevel(Number(s.occupant.xp ?? 0) || 0).level
                    ).allowed
                ) && (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        sendWsMessage({
                          type: "host_mute_all_mics",
                          roomId: activeRoom.roomId,
                          muted: true,
                        });
                        onToast("Muted all stage guest mics");
                      }}
                      className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-extrabold text-rose-700 hover:bg-rose-100"
                    >
                      <MicOff className="h-3.5 w-3.5" />
                      <span>Mute All Guests</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sendWsMessage({
                          type: "host_mute_all_mics",
                          roomId: activeRoom.roomId,
                          muted: false,
                        });
                        onToast("Unmuted all stage guest mics");
                      }}
                      className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-extrabold text-emerald-700 hover:bg-emerald-100"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>Unmute All Guests</span>
                    </button>
                  </div>
                )}

              <div className="mt-3 space-y-2">
                {seatedSpeakers.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    No speakers are currently seated on stage.
                  </p>
                ) : (
                  seatedSpeakers.map((seat) => {
                    const occ = seat.occupant!;
                    const isMe = occ.partyId === profile.partyId;
                    const occLevel = calculatePartyLevel(Number(occ.xp ?? 0) || 0).level;
                    const isHostSeat = seat.seatIndex === 0 || occ.partyId === activeRoom.hostPartyId;
                    const modPerm = !isMe
                      ? canIModerateUser(occ.partyId, occLevel)
                      : { allowed: false };
                    const canHostMuteThisSeat = Boolean(
                      (amIHost || amIRoomAdmin) &&
                        !isMe &&
                        !isHostSeat &&
                        seat.seatIndex > 0 &&
                        modPerm.allowed
                    );
                    const isMutedOnStage = seat.isSelfMuted || seat.isMutedByHost;
                    const isVoiceLive = Boolean(
                      !isMutedOnStage && (seat.isSpeaking || (isMe && isMicSpeakingLocal))
                    );
                    const isLocalMuted = !isMe && locallyMutedSet.has(occ.partyId.toLowerCase());

                    return (
                      <div
                        key={seat.seatIndex}
                        className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setShowStageMicsModal(false);
                            void handleInspectUser(occ.partyId, occ, seat);
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <PartyAvatar
                            dp={occ.dp}
                            name={occ.name}
                            level={occ.level}
                            frameId={occ.equippedFrameId}
                            showFrame
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-extrabold text-slate-900">
                                {occ.name}
                              </span>
                              <span className="font-mono-tabular shrink-0 rounded bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold text-slate-700">
                                {seat.seatIndex === 0 ? "Host" : `#${seat.seatIndex + 1}`}
                              </span>
                            </div>
                            <p
                              className={`mt-0.5 truncate text-[10px] font-semibold ${
                                seat.isMutedByHost
                                  ? "text-rose-600"
                                  : seat.isSelfMuted
                                    ? "text-amber-600"
                                    : isVoiceLive
                                      ? "text-emerald-600"
                                      : "text-emerald-700"
                              }`}
                            >
                              {seat.isMutedByHost
                                ? "Muted by Host / Admin"
                                : seat.isSelfMuted
                                  ? "Self-Muted"
                                  : isVoiceLive
                                    ? "Speaking Live"
                                    : "Mic Ready"}
                              {isLocalMuted ? " · Muted for You" : ""}
                            </p>
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {isMe ? (
                            <button
                              type="button"
                              disabled={seat.isMutedByHost || isMicBanned}
                              onClick={() => void handleToggleMyMic()}
                              className={`inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-extrabold transition-colors disabled:opacity-50 ${
                                seat.isSelfMuted || seat.isMutedByHost || isMicBanned
                                  ? "bg-emerald-600 text-white hover:bg-emerald-500"
                                  : "bg-rose-600 text-white hover:bg-rose-500"
                              }`}
                            >
                              {seat.isSelfMuted || seat.isMutedByHost || isMicBanned ? (
                                <>
                                  <Mic className="h-3.5 w-3.5" />
                                  <span>Unmute</span>
                                </>
                              ) : (
                                <>
                                  <MicOff className="h-3.5 w-3.5" />
                                  <span>Mute</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <>
                              {canHostMuteThisSeat && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleHostSeatMic(seat)}
                                  className={`inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-extrabold transition-colors ${
                                    seat.isMutedByHost
                                      ? "bg-emerald-600 text-white hover:bg-emerald-500"
                                      : "bg-amber-600 text-white hover:bg-amber-500"
                                  }`}
                                  title={
                                    seat.isMutedByHost
                                      ? "Unmute speaker mic on stage"
                                      : "Mute speaker mic on stage"
                                  }
                                >
                                  {seat.isMutedByHost ? (
                                    <>
                                      <Mic className="h-3.5 w-3.5" />
                                      <span>Unmute</span>
                                    </>
                                  ) : (
                                    <>
                                      <MicOff className="h-3.5 w-3.5" />
                                      <span>Mute Mic</span>
                                    </>
                                  )}
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleLocalSpeaker(occ.partyId, occ.name)
                                }
                                className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-colors ${
                                  isLocalMuted
                                    ? "border-violet-600 bg-violet-600 text-white hover:bg-violet-500"
                                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                                }`}
                                title={
                                  isLocalMuted
                                    ? `Unmute ${occ.name} for your device`
                                    : `Mute ${occ.name} for your device`
                                }
                                aria-label={
                                  isLocalMuted
                                    ? `Unmute ${occ.name} for you`
                                    : `Mute ${occ.name} for you`
                                }
                              >
                                {isLocalMuted ? (
                                  <VolumeX className="h-3.5 w-3.5" />
                                ) : (
                                  <Volume2 className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 16: ADMIN INDIVIDUAL STAGE SEAT LOCKS MANAGER               */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showSeatLocksModal && activeRoom && profile && canManageSeatLocks && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowSeatLocksModal(false)}
            className="fixed inset-0 z-[172] flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 36, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 36, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[84dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border-t border-slate-200 bg-white p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-slate-900 shadow-2xl sm:rounded-3xl sm:border"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300 sm:hidden" />

              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-slate-900">
                    <Lock className="h-4 w-4 text-rose-600" />
                    <span>Stage Seat Locks</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {lockedGuestSeatsCount} of {Math.max(0, activeRoom.seats.length - 1)} guest seats locked · prevents uninvited participants from sitting
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSeatLocksModal(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  aria-label="Close Stage Seat Locks"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={allSeatsLocked}
                  onClick={() => {
                    handleToggleLockAllSeats(true);
                    onToast("Locked all guest seats on stage");
                  }}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-extrabold text-white hover:bg-rose-500 disabled:opacity-45"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Lock All Seats</span>
                </button>
                <button
                  type="button"
                  disabled={lockedGuestSeatsCount === 0}
                  onClick={() => {
                    handleToggleLockAllSeats(false);
                    onToast("Unlocked all guest seats on stage");
                  }}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-extrabold text-white hover:bg-emerald-500 disabled:opacity-45"
                >
                  <Unlock className="h-3.5 w-3.5" />
                  <span>Unlock All Seats</span>
                </button>
              </div>

              <div className="mt-3 space-y-2">
                {activeRoom.seats.slice(1).map((seat) => {
                  const occ = seat.occupant;
                  const occLevel = occ
                    ? calculatePartyLevel(Number(occ.xp ?? 0) || 0).level
                    : 1;
                  const canKickThisOccupant = Boolean(
                    occ && canIModerateUser(occ.partyId, occLevel).allowed
                  );
                  return (
                    <div
                      key={seat.seatIndex}
                      className={`flex items-center justify-between gap-2.5 rounded-2xl border px-3 py-2 ${
                        seat.isLocked
                          ? "border-rose-200 bg-rose-50/70"
                          : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        {occ ? (
                          <PartyAvatar
                            dp={occ.dp}
                            name={occ.name}
                            level={occ.level}
                            frameId={occ.equippedFrameId}
                            showFrame
                            size="xs"
                          />
                        ) : (
                          <span
                            className={`font-mono-tabular flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-black ${
                              seat.isLocked
                                ? "border-rose-200 bg-rose-100 text-rose-700"
                                : "border-slate-200 bg-white text-slate-700"
                            }`}
                          >
                            {seat.isLocked ? (
                              <Lock className="h-3.5 w-3.5" />
                            ) : (
                              <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                            )}
                          </span>
                        )}

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold text-slate-900">
                              {occ ? occ.name : `Stage Seat #${seat.seatIndex + 1}`}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                                seat.isLocked
                                  ? "bg-rose-100 text-rose-700"
                                  : "bg-emerald-100 text-emerald-700"
                              }`}
                            >
                              {seat.isLocked ? "Locked" : "Open"}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[10px] font-medium text-slate-500">
                            {occ
                              ? `Occupied by ${occ.name}`
                              : seat.isLocked
                                ? "Participants blocked from taking seat"
                                : "Available for any participant"}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {occ && !seat.isLocked && canKickThisOccupant && (
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleSeatLock(seat.seatIndex, true, true)
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-rose-200 bg-white px-2 text-[10px] font-extrabold text-rose-600 hover:bg-rose-50"
                            title={`Remove ${occ.name} and lock seat`}
                          >
                            <UserMinus className="h-3 w-3" />
                            <span>Kick &amp; Lock</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            handleToggleSeatLock(seat.seatIndex, !seat.isLocked)
                          }
                          className={`inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-extrabold transition-colors ${
                            seat.isLocked
                              ? "bg-emerald-600 text-white hover:bg-emerald-500"
                              : "bg-rose-600 text-white hover:bg-rose-500"
                          }`}
                        >
                          {seat.isLocked ? (
                            <>
                              <Unlock className="h-3.5 w-3.5" />
                              <span>Unlock</span>
                            </>
                          ) : (
                            <>
                              <Lock className="h-3.5 w-3.5" />
                              <span>Lock</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 17: DIRECT BROADCAST CUT-OFF CONFIRMATION POPUP             */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showCloseRoomConfirm && activeRoom && amIHost && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!closingRoom) setShowCloseRoomConfirm(false);
            }}
            className="fixed inset-0 z-[195] flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.94, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600">
                <X className="h-6 w-6" />
              </div>

              <h3 className="font-display mt-3.5 text-center text-base font-extrabold text-slate-900">
                Are you sure to close room?
              </h3>
              <p className="mt-1.5 text-center text-xs leading-relaxed text-slate-500">
                Confirming will end the live broadcast and close{" "}
                <span className="font-bold text-slate-800">{activeRoom.title}</span> for everyone.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={closingRoom}
                  onClick={() => setShowCloseRoomConfirm(false)}
                  className="flex h-11 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-xs font-extrabold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={closingRoom}
                  onClick={() => void handleEndRoom()}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-rose-600 text-xs font-extrabold text-white shadow-sm hover:bg-rose-500 disabled:opacity-60"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>{closingRoom ? "Closing..." : "Yes, Close Room"}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 18: CLEAN WHITE WALLET & ROYAL DIAMONDS WITHDRAWAL          */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showWalletModal && profile && (
          <PartyWalletModal
            profile={profile}
            sessionToken={tokenRef.current || undefined}
            initialTab={walletInitialTab}
            onWalletUpdated={handleWalletUpdated}
            onToast={onToast}
            onClose={() => setShowWalletModal(false)}
          />
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 19: LIVE GIFT DRAWER (FULL-SCREEN ANIMATED GIFTS)           */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showGiftDrawer && activeRoom && profile && (
          <PartyGiftDrawerModal
            room={activeRoom}
            profile={profile}
            sessionToken={tokenRef.current || undefined}
            initialTargetPartyId={giftTargetPartyId}
            canUseGifting={serviceSettings.giftingServiceEnabled || amIPlatformAdmin}
            onOpenWallet={handleOpenWalletCoins}
            onWalletUpdated={handleWalletUpdated}
            onProfileUpdated={(updated) => setProfile(updated)}
            onGiftSentLocal={(giftEvent) => {
              void logGiftEventToFirestore(giftEvent).catch(() => {});
              setGiftQueue((prev) => mergeGiftIntoQueue(prev, giftEvent));
              setStickyGiftEvents((prev) => mergeGiftIntoQueue(prev.slice(-5), giftEvent));
            }}
            onToast={onToast}
            onClose={() => setShowGiftDrawer(false)}
          />
        )}
      </AnimatePresence>

      {/* LOWER-STAGE COMPACT GIFT TICKER (NEVER COVERS HOST DP) */}
      {activeRoom && !isSplitView && stickyGiftEvents.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[76px] z-30 flex justify-center px-3">
          <PartyStickyGiftBanner
            events={stickyGiftEvents}
            onClearExpired={handleClearStickyGift}
          />
        </div>
      )}

      {/* FULL-SCREEN ANIMATED COUPLE & EMOTION GIFT OVERLAY */}
      <PartyFullScreenGiftOverlay
        queue={giftQueue}
        muted={speakerMutedAll}
        onConsumeHead={handleConsumeGiftHead}
      />

      {/* AGENCY DASHBOARD MODAL */}
      <AnimatePresence>
        {showAgencyModal && profile && (
          <PartyAgencyModal
            profile={profile}
            sessionToken={tokenRef.current || undefined}
            onProfileUpdated={(nextProfile) => setProfile(nextProfile)}
            onToast={onToast}
            onClose={() => setShowAgencyModal(false)}
          />
        )}
      </AnimatePresence>

      {/* ROOM TOP CONTRIBUTORS / GIFTERS DRAWER */}
      <AnimatePresence>
        {showContributorsModal && activeRoom && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowContributorsModal(false)}
            className="fixed inset-0 z-[185] flex items-end justify-center bg-stone-950/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 36, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 36, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[82dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-stone-200 bg-white text-stone-900 shadow-2xl sm:rounded-3xl"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-stone-100 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-stone-950">
                      Room Top Contributors
                    </h3>
                    <p className="font-mono-tabular text-xs font-semibold text-stone-500">
                      Session Total:{" "}
                      {(activeRoom.roomContributionCoins || 0).toLocaleString("en-IN")}{" "}
                      {PARTY_WALLET_CONFIG.coinName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowContributorsModal(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 text-stone-600 hover:bg-stone-50"
                  aria-label="Close Top Contributors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-2 overflow-y-auto bg-[#F8F9FA] p-4">
                {(activeRoom.topContributors || []).length === 0 ? (
                  <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center">
                    <Gift className="mx-auto h-8 w-8 text-rose-500" />
                    <p className="mt-2 text-sm font-extrabold text-stone-900">
                      No gifts sent in this session yet
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      Send a gift to claim the #1 Room Contributor crown!
                    </p>
                  </div>
                ) : (
                  (activeRoom.topContributors || []).map((c, idx) => (
                    <div
                      key={c.partyId}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-3.5 py-2.5 shadow-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                            idx === 0
                              ? "bg-amber-400 text-stone-950"
                              : idx === 1
                                ? "bg-stone-300 text-stone-900"
                                : idx === 2
                                  ? "bg-orange-200 text-orange-950"
                                  : "bg-stone-100 text-stone-600"
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setShowContributorsModal(false);
                            void handleInspectUser(c.partyId);
                          }}
                          className="flex min-w-0 items-center gap-2 text-left"
                        >
                          <PartyAvatar
                            dp={c.dp}
                            name={c.name}
                            level={c.level}
                            frameId={c.equippedFrameId}
                            showFrame
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-xs font-extrabold text-stone-950">
                                {c.name}
                              </p>
                              {idx === 0 && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-black text-amber-800">
                                  <Crown className="h-2.5 w-2.5 text-amber-600" />
                                  <span>MVP</span>
                                </span>
                              )}
                              <PartyLevelBadge level={c.level} size="xs" />
                            </div>
                            <p className="text-[10px] text-stone-500">
                              {c.giftsCount.toLocaleString("en-IN")} Gifts
                            </p>
                          </div>
                        </button>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-mono-tabular text-xs font-black text-amber-600">
                          {c.coins.toLocaleString("en-IN")}
                        </p>
                        <p className="text-[10px] text-stone-400">Coins</p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="shrink-0 border-t border-stone-100 bg-white p-3.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowContributorsModal(false);
                    setGiftTargetPartyId(activeRoom.hostPartyId);
                    setShowGiftDrawer(true);
                  }}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#E11D48] text-xs font-extrabold text-white hover:bg-rose-700"
                >
                  <Gift className="h-4 w-4" />
                  <span>Send Gift to Climb Ranking</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* HOST / ADMIN PK BATTLE SETUP MODAL */}
      <AnimatePresence>
        {showPkSetupModal && activeRoom && canManageSeatLocks && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowPkSetupModal(false)}
            className="fixed inset-0 z-[186] flex items-center justify-center bg-stone-950/55 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.94, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md overflow-hidden rounded-3xl border border-stone-200 bg-white p-5 text-stone-900 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-50 text-[#E11D48]">
                    <Swords className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-stone-950">
                      Host vs Team PK Battle
                    </h3>
                    <p className="text-xs text-stone-500">
                      Gifts to Host &amp; even seats score Left; odd seats score Right
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPkSetupModal(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 text-stone-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <label className="block">
                  <span className="text-xs font-bold text-stone-700">PK Match Title</span>
                  <input
                    type="text"
                    maxLength={42}
                    value={pkTitleDraft}
                    onChange={(e) => setPkTitleDraft(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-bold text-stone-950 outline-none focus:border-stone-900"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-xs font-bold text-rose-700">Left Team (Host)</span>
                    <input
                      type="text"
                      maxLength={20}
                      value={pkLeftTeamDraft}
                      onChange={(e) => setPkLeftTeamDraft(e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-xs font-bold text-stone-950 outline-none focus:border-stone-900"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-bold text-sky-700">Right Team (Challenger)</span>
                    <input
                      type="text"
                      maxLength={20}
                      value={pkRightTeamDraft}
                      onChange={(e) => setPkRightTeamDraft(e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-xs font-bold text-stone-950 outline-none focus:border-stone-900"
                    />
                  </label>
                </div>

                <div>
                  <span className="text-xs font-bold text-stone-700">Battle Duration</span>
                  <div className="mt-1.5 grid grid-cols-3 gap-2">
                    {([180, 300, 600] as const).map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setPkDurationDraft(sec)}
                        className={`h-10 rounded-xl border text-xs font-extrabold transition-colors ${
                          pkDurationDraft === sec
                            ? "border-stone-950 bg-stone-950 text-white"
                            : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                        }`}
                      >
                        {sec / 60} Minutes
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  {activeRoom.pkBattle?.status === "active" && (
                    <button
                      type="button"
                      onClick={() => {
                        sendWsMessage({ type: "pk_end", roomId: activeRoom.roomId });
                        setShowPkSetupModal(false);
                      }}
                      className="h-11 flex-1 rounded-2xl border border-rose-200 bg-rose-50 text-xs font-extrabold text-rose-700 hover:bg-rose-100"
                    >
                      End Current PK
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      sendWsMessage({
                        type: "pk_start",
                        roomId: activeRoom.roomId,
                        title: pkTitleDraft.trim() || "Crown Team PK",
                        leftTeamName: pkLeftTeamDraft.trim() || "Team Ruby",
                        rightTeamName: pkRightTeamDraft.trim() || "Team Sapphire",
                        durationSec: pkDurationDraft,
                      });
                      setShowPkSetupModal(false);
                    }}
                    className="h-11 flex-1 rounded-2xl bg-[#E11D48] text-xs font-extrabold text-white hover:bg-rose-700"
                  >
                    Start PK Battle
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
