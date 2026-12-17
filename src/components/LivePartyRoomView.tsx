import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Copyright,
  Crown,
  Dices,
  Edit3,
  ExternalLink,
  FileText,
  Flag,
  Globe,
  Heart,
  LayoutGrid,
  Link2,
  Lock,
  LogOut,
  Megaphone,
  MessageCircle,
  MessageSquareOff,
  Mic,
  MicOff,
  Minus,
  MoreVertical,
  Music2,
  Package,
  Palette,
  Plus,
  Power,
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
  X,
  XCircle,
} from "lucide-react";
import royalCrownPartyBg from "../assets/images/royal_crown_party_bg_1796962861587.jpg";
import rubyPalaceBg from "../assets/images/party_theme_ruby_palace_1797137220013.jpg";
import sapphireDarbarBg from "../assets/images/party_theme_sapphire_darbar_1797137218222.jpg";
import emeraldMajlisBg from "../assets/images/party_theme_emerald_majlis_1797137221568.jpg";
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
  claimPartyReferralXp,
  claimPartyShareXp,
  claimPartyWatchXp,
  clearPartyDmConversation,
  clearPartyNotifications,
  closePartyRoomApi,
  createPartyRoom,
  deletePartyDmMessage,
  equipPartyBaggage,
  fetchPartyConnections,
  fetchPartyDmMessages,
  fetchPartyDmThreads,
  fetchPartyMe,
  fetchPartyNotifications,
  fetchPartySystemMessages,
  fetchPartyUserCard,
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
  lookupPartyUserInFirestoreById,
  markFirestoreDmsRead,
  saveFollowEdgeToFirestore,
  syncPartyDmToFirestore,
  syncPartyUserToFirestore,
} from "../lib/partyFirestore";
import {
  PARTY_CHAT_BUBBLES,
  PARTY_COUNTRIES,
  PARTY_ENTRY_BADGES,
  PARTY_PROFILE_FRAMES,
  PARTY_ROOM_MAPS,
  PARTY_ROOM_THEMES,
  PARTY_SEAT_REACTIONS,
  PARTY_XP_REWARDS,
  calculateAgeFromDob,
  calculatePartyLevel,
  formatRemainingRestriction,
  getCountryMeta,
  getDailyShareUsage,
  getPartyChatBubble,
  getPartyEntryBadge,
  getPartyProfileFrame,
  isOfficialPlatformId,
  isTimeRestrictionActive,
  normalizePartyIdInput,
} from "../lib/partyEngine";
import type {
  PartyChatMessage,
  PartyDirectMessage,
  PartyDmThreadSummary,
  PartyGender,
  PartyNotification,
  PartyProfileFrameId,
  PartyPublicUserCard,
  PartyRoomMap,
  PartyRoomSnapshot,
  PartyRoomSummary,
  PartyRoomTheme,
  PartySeatInvite,
  PartySeatState,
  PartySystemMessage,
  PartyUserProfile,
} from "../types/party";
import type { LanguageCode } from "../types/portal";
import { LegalPolicyView, type LegalTabId } from "./LegalPolicyView";
import { PartyAvatar, PartyEntryVehicleArtwork, PartyLevelBadge } from "./PartyLevelBadge";
import { PartyLevelRulesModal } from "./PartyLevelRulesModal";
import { PartyLobbySlideBanner } from "./PartyLobbySlideBanner";
import { PartyLudoGameModal } from "./PartyLudoGameModal";
import { PartyMusicDeckModal } from "./PartyMusicDeckModal";
import { PartyPlatformAdminConsoleModal } from "./PartyPlatformAdminConsoleModal";
import { PartyPmModal } from "./PartyPmModal";
import {
  PartyReactionGraphic,
  PartyStageReactionLayer,
  type PartyStageReactionBurst,
} from "./PartyReactionStudio";
import { SlotArcadeView } from "./SlotArcadeView";
import { SLOT_PRESET_AVATARS, SlotSymbolGraphic } from "./SlotArtwork";

interface LivePartyRoomViewProps {
  agencyName?: string;
  balanceRefreshVersion?: number;
  initialRoomId?: string;
  initialRefPartyId?: string;
  lang?: LanguageCode;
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
  "imperial-ruby": rubyPalaceBg,
  "sapphire-darbar": sapphireDarbarBg,
  "emerald-majlis": emeraldMajlisBg,
};

const THEME_OVERLAY_CLASSES: Record<PartyRoomTheme, string> = {
  "vanijya-crown":
    "from-[#1B0810]/62 via-[#290D19]/38 to-[#14060C]/78",
  "imperial-ruby":
    "from-[#260712]/64 via-[#410C1F]/40 to-[#16050B]/78",
  "sapphire-darbar":
    "from-[#09132B]/66 via-[#0F234B]/42 to-[#060D1C]/80",
  "emerald-majlis":
    "from-[#042119]/64 via-[#083B2D]/40 to-[#03140F]/78",
};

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

function formatWatchDuration(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes || 0));
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
  }
  return `${mins}m`;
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
  onClose,
  onToast,
}: LivePartyRoomViewProps) {
  const tokenRef = useRef<string>(readPartyToken());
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

  const [lobbyTab, setLobbyTab] = useState<"rooms" | "profile" | "settings">("rooms");
  const [roomVisibilityFilter, setRoomVisibilityFilter] = useState<"all" | "public" | "private">("all");
  const [roomSearchQuery, setRoomSearchQuery] = useState("");
  const [homeUserSearching, setHomeUserSearching] = useState(false);
  const [homeUserSearchResults, setHomeUserSearchResults] = useState<PartyPublicUserCard[]>([]);
  const [roomFilterType, setRoomFilterType] = useState<"all" | "open_seats">("all");
  const [roomCountryFilter, setRoomCountryFilter] = useState<string>("ALL");
  const [agreedToPrivacy, setAgreedToPrivacy] = useState(false);
  const firestoreSyncedPartyIdRef = useRef<string>("");

  // Instant On-the-Spot Permission Access Prompt Modal
  const [permissionPromptModal, setPermissionPromptModal] =
    useState<PermissionPromptState | null>(null);
  const [retryingPermission, setRetryingPermission] = useState(false);

  // Active Live Room state
  const [activeRoom, setActiveRoom] = useState<PartyRoomSnapshot | null>(null);
  activeRoomIdRef.current = activeRoom?.roomId || null;
  const [inRoomSlotMode, setInRoomSlotMode] = useState<"closed" | "split" | "minimized">("closed");
  const [wsConnected, setWsConnected] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const [stageReactionBursts, setStageReactionBursts] = useState<PartyStageReactionBurst[]>([]);
  const [seatReactions, setSeatReactions] = useState<Record<number, SeatReactionBurst>>({});
  const seatReactionTimersRef = useRef<Record<number, number>>({});
  const [reactionTargetSeatIdx, setReactionTargetSeatIdx] = useState<number | null>(null);
  const [equippingBaggage, setEquippingBaggage] = useState(false);
  const [showShareReminder, setShowShareReminder] = useState(false);
  const [entryBanner, setEntryBanner] = useState<PartyChatMessage | null>(null);
  const [showRoomMenu, setShowRoomMenu] = useState(false);
  const [showRoomHubSheet, setShowRoomHubSheet] = useState(false);
  const [showReactionsPopover, setShowReactionsPopover] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteSeatTarget, setInviteSeatTarget] = useState<number | undefined>(undefined);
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
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showBlacklistModal, setShowBlacklistModal] = useState(false);
  const [showViewersModal, setShowViewersModal] = useState(false);
  const [showLevelRulesModal, setShowLevelRulesModal] = useState(false);
  const [showMusicDeckModal, setShowMusicDeckModal] = useState(false);
  const [showRoomAdminsModal, setShowRoomAdminsModal] = useState(false);
  const [newRoomAdminIdInput, setNewRoomAdminIdInput] = useState("");
  const [roomAdminProfileCache, setRoomAdminProfileCache] = useState<
    Record<string, PartyPublicUserCard>
  >({});
  const [showLudoModal, setShowLudoModal] = useState(false);
  const [ludoDefaultMode, setLudoDefaultMode] = useState<"solo" | "room">("solo");
  const [showPlatformAdminModal, setShowPlatformAdminModal] = useState(false);
  const [baggageOpen, setBaggageOpen] = useState(false);
  const [baggageCategory, setBaggageCategory] = useState<"frames" | "badges" | "bubbles">("frames");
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
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingDp, setUploadingDp] = useState(false);

  // Create Room Form State
  const [roomVisibility, setRoomVisibility] = useState<"public" | "private">("public");
  const [roomTitle, setRoomTitle] = useState("");
  const [roomNotice, setRoomNotice] = useState(
    "Welcome to our Royal Vanijya Crown Party Room! Take a Crown Seat & talk live."
  );
  const [roomPin, setRoomPin] = useState("");
  const [roomTheme, setRoomTheme] = useState<PartyRoomTheme>("vanijya-crown");
  const [roomMap, setRoomMap] = useState<PartyRoomMap>("royal-grid");
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const updateToken = useCallback((next: string) => {
    const clean = next.trim();
    tokenRef.current = clean;
    writePartyToken(clean);
  }, []);

  const syncProfileForm = useCallback((p: PartyUserProfile) => {
    setEditName(p.name || "");
    setEditGender(p.gender || "male");
    setEditDob(p.dob || "");
    setEditCountry(p.country || "India");
    setEditDp(p.dp || SLOT_PRESET_AVATARS[0].id);
    setEditBio(p.bio || "");
    setRoomTitle((prev) => prev || `${p.name}'s Royal Lounge`);
  }, []);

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
    micError,
    micPermission,
    speakerMutedAll,
    setSpeakerMutedAll,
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
      setNotifications(notifRes.notifications || []);
      setUnreadNotifCount(notifRes.unreadCount || 0);
      if (Array.isArray(sysRes.systemMessages)) {
        setSystemMessages(sysRes.systemMessages);
      }
    } catch {
      // Ignore transient notification fetch error
    }
  }, []);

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
    try {
      const res = await fetchPartyMe(tokenRef.current || undefined);
      setRooms(res.rooms || []);
      setBlacklistedUsers(res.blacklistedUsers || []);
      if (Array.isArray(res.systemMessages)) {
        setSystemMessages(res.systemMessages);
      }
      if (res.profile) {
        manualLogoutRef.current = false;
        setProfile(res.profile);
        if (res.sessionToken) updateToken(res.sessionToken);
        syncProfileForm(res.profile);
        if (!res.profile.profileCompleted && !isTimeRestrictionActive(res.profile.bannedUntilIso)) {
          setShowProfileModal(true);
        }
        void syncPartyProfileAndFollowsFromFirestore(res.profile);
        void refreshNotifications();
        void refreshDmThreads();
      } else {
        if (!manualLogoutRef.current && !signingInRef.current) {
          const fbIdToken = await getSavedFirebaseIdToken(false);
          if (fbIdToken && !manualLogoutRef.current && !signingInRef.current) {
            try {
              const restored = await authPartyWithGoogle(fbIdToken, true);
              if (restored.profile) {
                updateToken(restored.sessionToken);
                setProfile(restored.profile);
                setRooms(restored.rooms || []);
                if (Array.isArray(restored.systemMessages)) {
                  setSystemMessages(restored.systemMessages);
                }
                syncProfileForm(restored.profile);
                if (
                  !restored.profile.profileCompleted &&
                  !isTimeRestrictionActive(restored.profile.bannedUntilIso)
                ) {
                  setShowProfileModal(true);
                }
                void syncPartyProfileAndFollowsFromFirestore(restored.profile, true);
                void refreshNotifications();
                void refreshDmThreads();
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
  }, [refreshDmThreads, refreshNotifications, syncPartyProfileAndFollowsFromFirestore, syncProfileForm, updateToken]);

  const loadLobbyStateRef = useRef(loadLobbyState);
  useEffect(() => {
    loadLobbyStateRef.current = loadLobbyState;
  }, [loadLobbyState]);

  useEffect(() => {
    void loadLobbyState();
  }, [loadLobbyState]);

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
            const entrySpec = getPartyEntryBadge(chatMsg.senderLevel, chatMsg.entryBadgeId);
            setEntryBanner(chatMsg);
            window.setTimeout(
              () => {
                setEntryBanner((curr) => (curr?.id === chatMsg.id ? null : curr));
              },
              entrySpec.grandEntrance ? 4200 : 3000
            );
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
          const reactionId = String(msg.reactionId || "flying-kiss");
          const spec = PARTY_SEAT_REACTIONS.find((r) => r.id === reactionId);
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

          const burst: PartyStageReactionBurst = {
            id,
            reactionId,
            label,
            accentHex,
            secondaryHex,
            senderPartyId: String(msg.senderPartyId || ""),
            senderName: String(msg.senderName || "Guest"),
            senderDp: String(msg.senderDp || "avatar:champagne-crown"),
            senderLevel: typeof msg.senderLevel === "number" ? msg.senderLevel : 1,
            senderSeatIndex: senderSeatIdx,
            targetSeatIndex: targetSeatIdx,
            targetPartyId: msg.targetPartyId ? String(msg.targetPartyId) : null,
            targetName: msg.targetName ? String(msg.targetName) : null,
          };

          setStageReactionBursts((prev) => [...prev.slice(-8), burst]);
          window.setTimeout(() => {
            setStageReactionBursts((prev) => prev.filter((item) => item.id !== id));
          }, 2200);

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
          if (notif) {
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
            setProfile(nextProf);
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
              if (
                t.conversationId === conversationId &&
                t.lastMessage.toPartyId.toLowerCase() === readerPartyId
              ) {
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
          setSeatReactions({});
          setActiveRoom(null);
          setShowRoomMenu(false);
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
          setSeatReactions({});
          setActiveRoom(null);
          setShowRoomMenu(false);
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
    if (initialRefPartyId && initialRefPartyId !== profile.partyId) {
      void claimPartyReferralXp(initialRoomId, initialRefPartyId, tokenRef.current || undefined);
    }
  }, [initialRoomId, initialRefPartyId, wsConnected, profile, sendWsMessage]);

  // Auto-scroll live chat smoothly
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeRoom?.messages.length]);

  // Live elapsed timer tick (1s) ONLY while inside an active room
  useEffect(() => {
    if (!activeRoom) return;
    setLiveClockNowMs(Date.now());
    const id = window.setInterval(() => {
      setLiveClockNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeRoom?.roomId]);

  // Watch / Live Time XP Heartbeat (active tab OR active live mic in background)
  useEffect(() => {
    if (!activeRoom || !profile) return;
    const roomId = activeRoom.roomId;
    const id = window.setInterval(async () => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden" &&
        !micActiveRef.current
      ) {
        return;
      }
      try {
        const res = await claimPartyWatchXp(roomId, tokenRef.current || undefined);
        if (res.profile) setProfile(res.profile);
        if (res.leveledUp && res.newLevel) {
          onToast(`Level Up! You reached Level ${res.newLevel}!`);
        }
      } catch {
        // Ignore transient heartbeat errors
      }
    }, 60_000);
    return () => window.clearInterval(id);
  }, [activeRoom?.roomId, profile?.partyId, onToast]);

  // Periodic Share-for-Bonus-XP Reminder inside live room (gentle non-blocking prompt)
  useEffect(() => {
    if (!activeRoom) {
      setShowShareReminder(false);
      return;
    }
    const firstTimer = window.setTimeout(() => {
      setShowShareReminder(true);
    }, 90_000);
    const repeatTimer = window.setInterval(() => {
      setShowShareReminder(true);
    }, 5 * 60_000);
    return () => {
      window.clearTimeout(firstTimer);
      window.clearInterval(repeatTimer);
    };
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
        const [apiUsers, fsUsers] = await Promise.all([
          searchPartyUsers(q, tokenRef.current || undefined)
            .then((r) => r.users || [])
            .catch(() => [] as PartyPublicUserCard[]),
          lookupPartyUserInFirestoreById(q, profile?.following || []).catch(
            () => [] as PartyPublicUserCard[]
          ),
        ]);
        if (cancelled) return;
        const mergedMap = new Map<string, PartyPublicUserCard>();
        for (const u of apiUsers) {
          mergedMap.set(u.partyId.toLowerCase(), u);
        }
        for (const u of fsUsers) {
          const key = u.partyId.toLowerCase();
          if (!mergedMap.has(key)) {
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
        const [apiUsers, fsUsers] = await Promise.all([
          searchPartyUsers(q, tokenRef.current || undefined)
            .then((r) => r.users || [])
            .catch(() => [] as PartyPublicUserCard[]),
          lookupPartyUserInFirestoreById(q, profile.following || []).catch(
            () => [] as PartyPublicUserCard[]
          ),
        ]);
        if (cancelled) return;
        const mergedMap = new Map<string, PartyPublicUserCard>();
        for (const u of apiUsers) {
          mergedMap.set(u.partyId.toLowerCase(), u);
        }
        for (const u of fsUsers) {
          const key = u.partyId.toLowerCase();
          if (!mergedMap.has(key)) {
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
      if (Array.isArray(res.profile.notifications)) {
        setNotifications(res.profile.notifications);
        setUnreadNotifCount(res.profile.notifications.filter((n) => !n.read).length);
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
  }) => {
    if (equippingBaggage) return;
    setEquippingBaggage(true);
    try {
      const res = await equipPartyBaggage(payload, tokenRef.current || undefined);
      setProfile(res.profile);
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
    setUploadingDp(true);
    try {
      const compressed = await compressDpImageFile(file);
      setEditDp(compressed);
      onToast("Profile photo ready — tap Save Profile.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not process photo");
    } finally {
      setUploadingDp(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (editName.trim().length < 2) {
      onToast("Please enter your Display Name (min 2 characters).");
      return;
    }
    if (!editDob) {
      onToast("Please select your Date of Birth so your age shows on profile.");
      return;
    }
    setSavingProfile(true);
    try {
      const res = await updatePartyProfile(
        {
          name: editName.trim(),
          gender: editGender,
          dob: editDob,
          country: !profile.profileCompleted ? editCountry : undefined,
          dp: editDp,
          bio: editBio.trim(),
        },
        tokenRef.current || undefined
      );
      setProfile(res.profile);
      syncProfileForm(res.profile);
      void syncPartyUserToFirestore(res.profile).catch(() => {});
      setShowProfileModal(false);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not save profile");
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
          roomMap,
        },
        tokenRef.current || undefined
      );
      setRoomVisibilityFilter("all");
      setShowCreateModal(false);
      setRoomPin("");
      onToast(res.message);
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
    setSeatReactions({});
    setStageReactionBursts([]);
    setReactionTargetSeatIdx(null);
    setActiveRoom(null);
    setShowRoomMenu(false);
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
    const targetRoomId = activeRoom.roomId;
    activeRoomPinRef.current = null;
    setClosingRoom(true);
    setShowRoomMenu(false);
    setShowRoomHubSheet(false);
    setInRoomSlotMode("closed");
    setSeatReactions({});
    setStageReactionBursts([]);
    setReactionTargetSeatIdx(null);
    try {
      sendWsMessage({ type: "host_close_room", roomId: targetRoomId });
      const res = await closePartyRoomApi(targetRoomId, tokenRef.current || undefined);
      setRooms(res.rooms || []);
      stopVoice();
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
            setNotifications(r.notifications || []);
            setUnreadNotifCount(r.unreadCount || 0);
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
    setShowRoomMenu(false);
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
        setNotifications(res.notifications || []);
        setUnreadNotifCount(res.unreadCount || 0);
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

    setShowShareReminder(false);
    setShowRoomMenu(false);
    try {
      const res = await claimPartyShareXp(activeRoom.roomId, tokenRef.current || undefined);
      if (res.profile) setProfile(res.profile);
      onToast(res.message || "Room invite link copied!");
    } catch {
      onToast("Party Room invite link copied!");
    }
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
  };

  const handleInspectUser = async (
    partyId: string,
    fallbackCard?: PartyPublicUserCard | null,
    seat?: PartySeatState | null
  ) => {
    if (fallbackCard) {
      setInspectedUser(fallbackCard);
      setInspectedSeat(seat || null);
    }
    try {
      const res = await fetchPartyUserCard(partyId, tokenRef.current || undefined);
      setInspectedUser(res.user);
      setInspectedSeat(seat || null);
    } catch {
      if (!fallbackCard) {
        try {
          const fsMatches = await lookupPartyUserInFirestoreById(
            partyId,
            profile?.following || []
          );
          if (fsMatches[0]) {
            setInspectedUser(fsMatches[0]);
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
  const allSeatsLocked = Boolean(
    activeRoom && activeRoom.seats.slice(1, 9).every((s) => s.isLocked)
  );
  const activeRoomMap: PartyRoomMap = activeRoom?.roomMap || "royal-grid";
  const myShareQuota = useMemo(
    () =>
      profile
        ? getDailyShareUsage(profile)
        : {
            dateKey: "",
            usedToday: 0,
            remainingToday: PARTY_XP_REWARDS.SHARE_MAX_PER_DAY,
            maxPerDay: PARTY_XP_REWARDS.SHARE_MAX_PER_DAY,
          },
    [profile]
  );
  const roomLiveElapsedSec = useMemo(() => {
    if (!activeRoom?.createdAtIso) return 0;
    const startedMs = Date.parse(activeRoom.createdAtIso);
    if (Number.isNaN(startedMs)) return 0;
    return Math.max(0, Math.floor((liveClockNowMs - startedMs) / 1000));
  }, [activeRoom?.createdAtIso, liveClockNowMs]);
  const activeHostSeatMenu = useMemo(() => {
    if (!activeRoom || !amIHost || !hostSeatMenuTarget) return null;
    return (
      activeRoom.seats.find(
        (s) => s.seatIndex === hostSeatMenuTarget.seatIndex && !s.occupantPartyId
      ) || null
    );
  }, [activeRoom, amIHost, hostSeatMenuTarget]);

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
      if (!activeRoom || !amIHost) return;
      sendWsMessage({
        type: "host_lock_all_seats",
        roomId: activeRoom.roomId,
        lock,
      });
    },
    [activeRoom, amIHost, sendWsMessage]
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
    (nextTheme?: PartyRoomTheme, nextMap?: PartyRoomMap) => {
      if (!activeRoom || !amIHost) return;
      sendWsMessage({
        type: "host_update_room_style",
        roomId: activeRoom.roomId,
        ...(nextTheme ? { theme: nextTheme } : {}),
        ...(nextMap ? { roomMap: nextMap } : {}),
      });
    },
    [activeRoom, amIHost, sendWsMessage]
  );

  const handleClearNotifications = useCallback(async (notificationId?: string) => {
    try {
      const res = await clearPartyNotifications(notificationId, tokenRef.current || undefined);
      setNotifications(res.notifications || []);
      setUnreadNotifCount(res.unreadCount || 0);
      if (!notificationId) {
        onToastRef.current("All notifications cleared.");
      }
    } catch (err) {
      onToastRef.current(
        err instanceof Error ? err.message : "Could not clear notifications"
      );
    }
  }, []);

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
    return source.filter((r) => {
      if (roomFilterType === "open_seats" && r.seatedCount >= 9) return false;
      if (roomCountryFilter !== "ALL" && r.hostCountry !== roomCountryFilter) return false;
      if (q) {
        const hay = `${r.title} ${r.hostName} ${r.hostPartyId} ${r.roomId} ${r.hostCountry}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [privateRooms, publicRooms, roomCountryFilter, roomFilterType, roomSearchQuery, roomVisibilityFilter, rooms]);

  const isSplitSlot = Boolean(activeRoom && inRoomSlotMode === "split");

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
      onToast("All Crown Seats are currently full or locked.");
      return;
    }
    void handleTakeSeat(openSeat.seatIndex);
  };

  const renderCrownSeat = (
    seat: PartySeatState,
    isHostThrone = false,
    compact = false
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
      if (amIHost) {
        setHostSeatMenuTarget(seat);
        return;
      }
      if (seat.isLocked) {
        onToast("This Crown Seat is locked (Host Invite-Only).");
        return;
      }
      void handleTakeSeat(seat.seatIndex);
    };

    return (
      <div key={seat.seatIndex} className="flex flex-col items-center">
        <button
          type="button"
          onClick={handleTapSeat}
          className={`group relative flex flex-col items-center justify-center rounded-2xl transition-transform active:scale-95 ${
            isHostThrone ? "px-2.5 py-0.5" : compact ? "w-[64px] py-0.5 sm:w-[78px]" : "w-full py-0.5"
          }`}
        >
          {/* Floating Golden Royal Crown */}
          <div
            className={`mb-0.5 flex items-center justify-center ${
              isHostThrone ? "text-[#FDE047]" : "text-[#E2B257]"
            }`}
          >
            <Crown
              className={
                isHostThrone
                  ? compact
                    ? "h-4 w-4 fill-[#F59E0B]/40 drop-shadow-[0_2px_10px_rgba(251,191,36,0.9)]"
                    : "h-5 w-5 fill-[#F59E0B]/40 drop-shadow-[0_2px_10px_rgba(251,191,36,0.9)]"
                  : "h-3.5 w-3.5 fill-[#C8923E]/30 drop-shadow-[0_1px_5px_rgba(226,178,87,0.7)]"
              }
            />
          </div>

          {/* Seat Avatar Circle with Voice-Activity Green Sensor & In-DP Animated Dino/Mascot */}
          <div
            data-seat-dp-idx={seat.seatIndex}
            className="relative flex items-center justify-center"
          >
            {isVoiceActive && occ && (
              <>
                <span className="pointer-events-none absolute -inset-1.5 animate-ping rounded-full border-2 border-emerald-400/85" />
                <span className="pointer-events-none absolute -inset-0.5 rounded-full ring-2 ring-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.95)]" />
              </>
            )}

            {occ ? (
              <PartyAvatar
                dp={occ.dp}
                name={occ.name}
                level={occ.level}
                frameId={occ.equippedFrameId}
                showFrame
                size={isHostThrone ? (compact ? "md" : "lg") : compact ? "sm" : "md"}
              />
            ) : (
              <div
                className={`flex items-center justify-center rounded-full border-2 border-dashed transition-colors ${
                  isHostThrone
                    ? compact
                      ? "h-12 w-12 sm:h-14 sm:w-14"
                      : "h-14 w-14 sm:h-16 sm:w-16"
                    : compact
                      ? "h-10 w-10 sm:h-11 sm:w-11"
                      : "h-11 w-11 sm:h-12 sm:w-12"
                } ${
                  seat.isLocked
                    ? "border-rose-300/50 bg-black/60 text-rose-300/90 group-hover:border-[#FDE047]"
                    : "border-[#E2B257]/60 bg-[#2A111A]/65 text-[#FDE68A]/85 group-hover:border-[#FDE047] group-hover:bg-[#3A1624]/80"
                }`}
              >
                {seat.isLocked ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
              </div>
            )}

            {/* Animated Dino / Mascot Reaction Directly Inside the Seat DP Circle */}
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
                className="absolute -top-0.5 -left-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-amber-300/60 bg-black/80 text-[#FDE047] shadow-sm"
                title="Locked Seat (Invite-Only)"
              >
                <Lock className="h-2.5 w-2.5" />
              </span>
            )}

            {/* Room Admin Shield Dot */}
            {occ && isOccAdmin && !isHostThrone && (
              <span
                className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-cyan-200/80 bg-cyan-700 text-white shadow-sm"
                title="Room Admin"
              >
                <ShieldCheck className="h-2.5 w-2.5" />
              </span>
            )}

            {/* Official 501001 Crown Dot */}
            {occ && isOccOfficial && (
              <span
                className="absolute -top-0.5 -left-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-[#FEF08A] bg-gradient-to-br from-[#FDE047] to-[#D97706] text-[#1E0B0E] shadow-sm"
                title="Official Platform Admin (501001)"
              >
                <Crown className="h-2.5 w-2.5" />
              </span>
            )}

            {/* Mic Status Dot — blinks emerald ONLY when voice sound is detected */}
            {occ && (
              <span
                className={`absolute -right-0.5 -bottom-0.5 flex h-4 w-4 items-center justify-center rounded-full border shadow-sm sm:h-5 sm:w-5 ${
                  effectivelyMuted
                    ? "border-black/70 bg-rose-600 text-white"
                    : isVoiceActive
                      ? "animate-pulse border-emerald-200 bg-emerald-500 text-white shadow-[0_0_12px_rgba(52,211,153,0.95)]"
                      : "border-amber-300/45 bg-slate-800/90 text-amber-200"
                }`}
                title={
                  seat.isMutedByHost
                    ? "Muted by Host / Admin"
                    : seat.isSelfMuted
                      ? "Mic Muted"
                      : isVoiceActive
                        ? "Speaking Live"
                        : "Mic Ready (Speak to light up green)"
                }
              >
                {effectivelyMuted ? (
                  <MicOff className="h-2.5 w-2.5" />
                ) : (
                  <Mic className="h-2.5 w-2.5" />
                )}
              </span>
            )}
          </div>

          {/* Seat Name (with Room Admin / Official Logo) & Compact Level */}
          <div
            className={`mt-0.5 flex flex-col items-center text-center ${
              compact ? "max-w-[72px] sm:max-w-[86px]" : "max-w-[86px] sm:max-w-[100px]"
            }`}
          >
            <div className="flex w-full items-center justify-center gap-0.5">
              {occ && isOccOfficial && (
                <Crown
                  className="h-3 w-3 shrink-0 text-[#FDE047]"
                  aria-label="Official 501001"
                />
              )}
              {occ && isOccAdmin && (
                <ShieldCheck
                  className="h-3 w-3 shrink-0 text-cyan-300 drop-shadow"
                  aria-label="Room Admin"
                />
              )}
              <p className="truncate text-[10px] sm:text-[11px] font-extrabold text-[#FFFDF7] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                {occ
                  ? occ.name
                  : isHostThrone
                    ? "Host Throne"
                    : seat.isLocked
                      ? `🔒 #${seat.seatIndex}`
                      : `Seat ${seat.seatIndex}`}
              </p>
            </div>
            {occ && (
              <div className="mt-0.5 flex items-center gap-0.5">
                <PartyLevelBadge level={occ.level} size="xs" />
              </div>
            )}
          </div>
        </button>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[120] flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#12070C] text-[#FFFDF8]">
      {/* ================================================================= */}
      {/* FULL-SCREEN PRO AUDIO PARTY ROOM STAGE (WHEN INSIDE A ROOM)       */}
      {/* ================================================================= */}
      {activeRoom && profile ? (
        <div
          onClick={unlockRoomAudio}
          className="relative flex h-[100dvh] w-screen flex-col overflow-hidden"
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

          {/* SLIM PRO AUDIO TOP HEADER (Back · Title + Live Timer & ID · Audience · PM · Bell · Account Menu) */}
          <header
            className={`relative z-30 flex shrink-0 items-center justify-between gap-2 border-b border-[#E2B257]/20 bg-black/45 backdrop-blur-md ${
              isSplitSlot ? "h-12 px-2.5 sm:px-4" : "h-14 px-3 sm:px-5"
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={handleLeaveRoom}
                className={`flex shrink-0 items-center justify-center rounded-xl border border-white/15 bg-black/40 text-amber-100 hover:bg-white/10 ${
                  isSplitSlot ? "h-8 w-8" : "h-9 w-9"
                }`}
                title="Leave Party Room"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1.5">
                  {activeRoom.isLocked && (
                    <Lock className="h-3.5 w-3.5 shrink-0 text-[#FDE047]" />
                  )}
                  <h1 className="font-display truncate text-sm font-extrabold text-white sm:text-base">
                    {activeRoom.title}
                  </h1>
                </div>
                <p className="font-mono-tabular mt-0.5 flex items-center gap-1.5 truncate text-[10px] font-bold text-amber-100/80">
                  <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-emerald-400" />
                  <span>{formatElapsedClock(roomLiveElapsedSec)}</span>
                  <span className="text-white/35">·</span>
                  <span className="truncate">ID {activeRoom.roomId}</span>
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {isSplitSlot && mySeat && (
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

              {/* Live Audience Counter Button */}
              <button
                type="button"
                onClick={() => setShowViewersModal(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl border border-[#E2B257]/35 bg-black/45 px-2.5 text-xs font-bold text-amber-100 hover:bg-white/10 ${
                  isSplitSlot ? "h-8" : "h-9"
                }`}
                title="Room Audience"
              >
                <Users className="h-3.5 w-3.5 text-[#FDE047]" />
                <span className="font-mono-tabular">{activeRoom.viewerCount}</span>
              </button>

              {/* Private Messages (PM) Inbox Button */}
              <button
                type="button"
                onClick={() => void handleOpenPmInbox()}
                className={`relative flex items-center justify-center rounded-xl border border-white/15 bg-black/45 text-amber-100 hover:bg-white/10 ${
                  isSplitSlot ? "h-8 w-8" : "h-9 w-9"
                }`}
                title="Private Messages (PM)"
              >
                <MessageCircle className="h-4 w-4 text-sky-300" />
                {dmTotalUnread > 0 && (
                  <span className="font-mono-tabular absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-extrabold text-white">
                    {dmTotalUnread > 9 ? "9+" : dmTotalUnread}
                  </span>
                )}
              </button>

              {/* Notification & System Messages Bell */}
              <button
                type="button"
                onClick={() => void handleOpenNotifications()}
                className={`relative flex items-center justify-center rounded-xl border border-white/15 bg-black/45 text-amber-100 hover:bg-white/10 ${
                  isSplitSlot ? "h-8 w-8" : "h-9 w-9"
                }`}
                title="Notifications & System Messages"
              >
                {totalBellUnread > 0 ? (
                  <BellRing className="h-4 w-4 text-[#FDE047]" />
                ) : (
                  <Bell className="h-4 w-4" />
                )}
                {totalBellUnread > 0 && (
                  <span className="font-mono-tabular absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-extrabold text-white">
                    {totalBellUnread > 9 ? "9+" : totalBellUnread}
                  </span>
                )}
              </button>

              {/* Desktop 1-Tap Host Close Room Button (on mobile lives cleanly inside Room Hub & 3-Dot Menu) */}
              {amIHost && (
                <button
                  type="button"
                  disabled={closingRoom}
                  onClick={() => void handleEndRoom()}
                  className="hidden h-9 items-center gap-1 rounded-xl border border-rose-400/50 bg-rose-700/85 px-2.5 text-[11px] font-extrabold text-white shadow-sm hover:bg-rose-600 disabled:opacity-60 sm:inline-flex"
                  title="Close Party Room Everywhere"
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>{closingRoom ? "Closing..." : "Close Room"}</span>
                </button>
              )}

              {/* SLIM 3-DOT ACCOUNT & SETTINGS MENU BUTTON */}
              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowRoomHubSheet(false);
                    setShowRoomMenu((prev) => !prev);
                  }}
                  className={`flex items-center justify-center rounded-xl border border-[#E2B257]/40 bg-black/50 text-[#FDE047] hover:bg-white/15 ${
                    isSplitSlot ? "h-8 w-8" : "h-9 w-9"
                  }`}
                  aria-label="Account and settings menu"
                  title="Account, Profile & Settings"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>

                {/* SLIM 3-DOT DROPDOWN (Account · Profile · Alerts · Rules · Exit) */}
                <AnimatePresence>
                  {showRoomMenu && (
                    <>
                      <div
                        onClick={() => setShowRoomMenu(false)}
                        className="fixed inset-0 z-40"
                      />
                      <motion.div
                        initial={{ opacity: 0, y: -8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.96 }}
                        onClick={(e) => e.stopPropagation()}
                        className="absolute top-11 right-0 z-50 w-72 overflow-hidden rounded-2xl border border-[#E2B257]/50 bg-[#1B0A12]/96 p-3 text-white shadow-2xl backdrop-blur-xl"
                      >
                        {/* Level & XP Progress Card */}
                        <div className="rounded-xl border border-white/10 bg-black/45 p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <PartyLevelBadge xp={profile.xp} size="sm" />
                            <span className="truncate text-[11px] font-extrabold text-[#FDE68A]">
                              {myLevelMeta.tierTitle}
                            </span>
                          </div>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#C8923E] to-[#FDE047]"
                              style={{ width: `${myLevelMeta.progressPercent}%` }}
                            />
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[10px] text-amber-200/80">
                            <span className="font-mono-tabular font-bold">
                              {profile.xp.toLocaleString("en-IN")} /{" "}
                              {myLevelMeta.nextLevelXp.toLocaleString("en-IN")} XP
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setShowRoomMenu(false);
                                setShowLevelRulesModal(true);
                              }}
                              className="font-extrabold text-[#FDE047] hover:underline"
                            >
                              Level Rules →
                            </button>
                          </div>
                        </div>

                        <div className="mt-2 space-y-1">
                          <button
                            type="button"
                            onClick={() => {
                              setShowRoomMenu(false);
                              void handleOpenConnections(profile.partyId, profile.name, "friends");
                            }}
                            className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-amber-100 hover:bg-white/10"
                          >
                            <Users className="h-4 w-4 text-[#FDE047]" />
                            <span>
                              My Friends &amp; Followers ({myFriendsCount} Friends)
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setShowRoomMenu(false);
                              setShowProfileModal(true);
                            }}
                            className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-amber-100 hover:bg-white/10"
                          >
                            <Edit3 className="h-4 w-4 text-amber-300" />
                            <span>Edit My Profile</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setShowRoomMenu(false);
                              void handleRequestBrowserNotifications({ openModalIfBlocked: true });
                            }}
                            className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold text-amber-100 hover:bg-white/10"
                          >
                            <span className="flex items-center gap-2.5">
                              <BellRing className="h-4 w-4 text-emerald-300" />
                              <span>Browser Alerts</span>
                            </span>
                            <span className="text-[10px] font-extrabold text-amber-300 uppercase">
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
                              setShowRoomMenu(false);
                              setShowBlacklistModal(true);
                            }}
                            className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-amber-100 hover:bg-white/10"
                          >
                            <Ban className="h-4 w-4 text-rose-300" />
                            <span>Blacklist ({blacklistedUsers.length})</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setShowRoomMenu(false);
                              setLegalModalTab("privacy");
                            }}
                            className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-amber-100 hover:bg-white/10"
                          >
                            <FileText className="h-4 w-4 text-amber-300" />
                            <span>Privacy Policy &amp; Copyright</span>
                          </button>

                          {amIPlatformAdmin && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowRoomMenu(false);
                                setShowPlatformAdminModal(true);
                              }}
                              className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl border border-[#FDE047]/40 bg-amber-950/50 px-3 py-2 text-left text-xs font-extrabold text-[#FDE047] hover:bg-amber-900/60"
                            >
                              <Crown className="h-4 w-4" />
                              <span>Platform Admin Powers</span>
                            </button>
                          )}

                          <div className="my-1 border-t border-white/10" />

                          {amIHost && (
                            <button
                              type="button"
                              disabled={closingRoom}
                              onClick={() => void handleEndRoom()}
                              className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl bg-rose-700/85 px-3 py-2 text-left text-xs font-extrabold text-white hover:bg-rose-600 disabled:opacity-60"
                            >
                              <Power className="h-4 w-4" />
                              <span>{closingRoom ? "Closing Room..." : "End Party Room"}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={handleLeaveRoom}
                            className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-rose-200 hover:bg-white/10"
                          >
                            <LogOut className="h-4 w-4" />
                            <span>Leave Room</span>
                          </button>
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </header>

          {/* MAIN AUDIO STAGE + CHAT OR HALF-SCREEN 3D SLOT SPLIT VIEW */}
          <div
            className={`relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden ${
              isSplitSlot ? "" : "lg:grid lg:grid-cols-12"
            }`}
          >
            {/* CROWN STAGE: Clean Pro-Live Host Throne + Golden Crown Seats (Zero Side Clutter) */}
            <div
              ref={stageContainerRef}
              className={
                isSplitSlot
                  ? "relative flex h-[40dvh] shrink-0 flex-col items-center justify-center overflow-hidden px-2 py-1 sm:h-[42dvh]"
                  : "relative flex shrink-0 flex-col items-center justify-center px-3 pt-2 pb-1 sm:px-6 lg:col-span-7 lg:h-full lg:border-r lg:border-[#E2B257]/18 lg:py-4"
              }
            >
              {/* DP-to-DP Custom SVG Stage Reaction Flight & Shockwave Layer */}
              <PartyStageReactionLayer
                stageRef={stageContainerRef}
                bursts={stageReactionBursts}
              />

              {/* Level-Tiered Luxury Vehicle & Glowing Dome Room Entrance */}
              <AnimatePresence>
                {!isSplitSlot &&
                  entryBanner &&
                  (() => {
                    const badge = getPartyEntryBadge(
                      entryBanner.senderLevel,
                      entryBanner.entryBadgeId
                    );
                    return (
                      <motion.div
                        key={entryBanner.id}
                        initial={{ opacity: 0, x: -48, scale: 0.9 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        exit={{ opacity: 0, x: 48, scale: 0.92 }}
                        transition={{ type: "spring", stiffness: 260, damping: 22 }}
                        className={`relative mb-2 flex w-full max-w-md items-center gap-3 overflow-hidden rounded-2xl border-2 bg-gradient-to-r px-3.5 py-2 text-xs text-[#FFFDF7] backdrop-blur-md ${badge.bannerGradient} ${badge.borderClass} ${badge.glowClass}`}
                      >
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_50%,rgba(255,255,255,0.2),transparent_55%)]"
                        />
                        <PartyEntryVehicleArtwork
                          level={entryBanner.senderLevel}
                          entryBadgeId={entryBanner.entryBadgeId}
                          size="sm"
                          className="relative z-10"
                        />
                        <div className="relative z-10 min-w-0 flex-1 leading-tight">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <PartyLevelBadge level={entryBanner.senderLevel} size="xs" />
                            <p className="truncate text-xs font-black text-white">
                              {entryBanner.senderName}
                            </p>
                          </div>
                          <p className={`mt-0.5 truncate text-[10px] font-extrabold ${badge.textClass}`}>
                            {badge.icon} {badge.vehicleName} · {badge.domeLabel}
                          </p>
                        </div>
                      </motion.div>
                    );
                  })()}
              </AnimatePresence>

              {/* Periodic Share-for-Bonus-XP Reminder */}
              <AnimatePresence>
                {!isSplitSlot && showShareReminder && myShareQuota.remainingToday > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="mb-1.5 flex w-full max-w-lg items-center justify-between gap-2 rounded-xl border border-[#FDE047]/65 bg-[#3D1D06]/90 px-3 py-1.5 shadow-lg backdrop-blur-md"
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#FDE047]" />
                      <p className="truncate text-[11px] font-bold text-amber-100">
                        Share for +{PARTY_XP_REWARDS.SHARE_ROOM} XP ({myShareQuota.remainingToday}/
                        {myShareQuota.maxPerDay} left today)
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleShareActiveRoom()}
                        className="rounded-lg bg-[#FDE047] px-2 py-0.5 text-[10px] font-extrabold text-[#230E07]"
                      >
                        Share
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowShareReminder(false)}
                        className="rounded-lg p-1 text-amber-200 hover:bg-white/10"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* STAGE MAP RENDERER: Split Upper Stage OR 4 Full Stage Maps */}
              {isSplitSlot ? (
                <div className="flex w-full max-w-xl flex-col items-center justify-center gap-1.5">
                  <div className="flex justify-center">
                    {activeRoom.seats[0] && renderCrownSeat(activeRoom.seats[0], true, true)}
                  </div>
                  <div className="grid w-full grid-cols-4 place-items-center gap-1.5 px-1">
                    {activeRoom.seats.slice(1, 5).map((seat) => renderCrownSeat(seat, false, true))}
                  </div>
                </div>
              ) : activeRoomMap === "heart-stage" ? (
                <div className="relative mx-auto my-1 h-[304px] w-[332px] shrink-0 sm:h-[364px] sm:w-[420px]">
                  {/* Glowing ❤️ Heart Romance Contour */}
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

                  {/* Host Royal Throne at Upper Heart Cleft */}
                  {activeRoom.seats[0] && (
                    <div className="absolute top-[24%] left-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
                      {renderCrownSeat(activeRoom.seats[0], true, true)}
                    </div>
                  )}

                  {/* 8 Crown Seats Arranged Along the ❤️ Heart Curve */}
                  {activeRoom.seats.slice(1, 9).map((seat, idx) => {
                    const heartCoords = [
                      { x: 24, y: 15 },
                      { x: 76, y: 15 },
                      { x: 11, y: 39 },
                      { x: 89, y: 39 },
                      { x: 22, y: 65 },
                      { x: 78, y: 65 },
                      { x: 37, y: 85 },
                      { x: 63, y: 85 },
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
                <div className="relative mx-auto my-1 h-[278px] w-[312px] shrink-0 sm:h-[348px] sm:w-[400px]">
                  {/* Glowing Royal Orbit Ring */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[36px] rounded-full border border-dashed border-[#FDE047]/40 bg-black/20 shadow-[inset_0_0_40px_rgba(250,204,21,0.12)] sm:inset-[44px]"
                  />
                  {/* Center Host Royal Throne */}
                  {activeRoom.seats[0] && (
                    <div className="absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
                      {renderCrownSeat(activeRoom.seats[0], true, true)}
                    </div>
                  )}
                  {/* 8 Crown Seats Orbiting Host */}
                  {activeRoom.seats.slice(1, 9).map((seat, idx) => {
                    const angleRad = ((idx * 45 - 90) * Math.PI) / 180;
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
                <div className="flex w-full max-w-xl flex-col items-center">
                  {/* Centered Host Royal Throne */}
                  <div className="flex justify-center">
                    {activeRoom.seats[0] && renderCrownSeat(activeRoom.seats[0], true)}
                  </div>

                  {/* Opposing Ruby Wing vs Sapphire Wing Stage */}
                  <div className="relative mt-2 grid w-full grid-cols-2 gap-2.5 sm:gap-4">
                    <div className="rounded-2xl border border-rose-400/40 bg-gradient-to-b from-rose-950/55 to-black/45 p-2 backdrop-blur-sm">
                      <p className="mb-1 text-center text-[10px] font-extrabold tracking-widest text-rose-200 uppercase">
                        🔥 Ruby Wing
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {activeRoom.seats.slice(1, 5).map((seat) =>
                          renderCrownSeat(seat, false, true)
                        )}
                      </div>
                    </div>

                    <div className="pointer-events-none absolute top-1/2 left-1/2 z-20 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#FDE047] bg-gradient-to-br from-[#9F1239] to-[#B45309] text-[10px] font-black text-[#FEF08A] shadow-[0_0_18px_rgba(250,204,21,0.55)]">
                      VS
                    </div>

                    <div className="rounded-2xl border border-sky-400/40 bg-gradient-to-b from-sky-950/55 to-black/45 p-2 backdrop-blur-sm">
                      <p className="mb-1 text-center text-[10px] font-extrabold tracking-widest text-sky-200 uppercase">
                        ⚡ Sapphire Wing
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {activeRoom.seats.slice(5, 9).map((seat) =>
                          renderCrownSeat(seat, false, true)
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* Default Royal Darbar Grid: Clean Centered Host Throne + 4×2 Crown Seats */}
                  <div className="flex justify-center">
                    {activeRoom.seats[0] && renderCrownSeat(activeRoom.seats[0], true)}
                  </div>

                  <div className="mt-1.5 grid w-full max-w-xl grid-cols-4 gap-x-1.5 gap-y-1.5 sm:mt-3 sm:gap-x-3 sm:gap-y-3">
                    {activeRoom.seats.slice(1, 9).map((seat) => renderCrownSeat(seat, false))}
                  </div>
                </>
              )}

              {/* Direct Mic Access Tap Action if Mic was denied */}
              {!isSplitSlot && micError && (
                <button
                  type="button"
                  onClick={() => void ensureMicAccessNow("unmute")}
                  className="mt-1.5 inline-flex items-center gap-1.5 rounded-xl border border-[#FDE047]/55 bg-gradient-to-r from-[#9F1239] to-[#B45309] px-3 py-1.5 text-[11px] font-extrabold text-white shadow-md hover:brightness-110"
                >
                  <Mic className="h-3.5 w-3.5 text-[#FDE047]" />
                  <span>Allow Microphone Now</span>
                </button>
              )}

              {/* Subtle TEAM PARTY Stage Watermark */}
              {!isSplitSlot && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none mt-1.5 flex items-center gap-1.5 text-[9px] font-bold tracking-[0.22em] text-[#FDE68A]/45 uppercase select-none"
                >
                  <span>© TEAM PARTY</span>
                  <span>·</span>
                  <span>LIVE AUDIO STAGE</span>
                </div>
              )}
            </div>

            {/* HALF-SCREEN BOTTOM 3D SLOT GAMEPLAY PANEL OR LIVE CHAT STREAM */}
            {isSplitSlot ? (
              <div className="relative z-20 min-h-0 flex-1 overflow-hidden border-t-2 border-[#FDE047]/65 bg-[#12060B] shadow-[0_-10px_30px_rgba(0,0,0,0.65)]">
                <SlotArcadeView
                  embeddedMode
                  agencyName={agencyName}
                  refreshSignal={balanceRefreshVersion}
                  partySessionToken={tokenRef.current}
                  partyUser={profile}
                  onMinimize={() => setInRoomSlotMode("minimized")}
                  onClose={() => setInRoomSlotMode("closed")}
                  onToast={onToast}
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
                            {entryBadge && (
                              <span
                                className={`rounded-md bg-black/35 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide ${entryBadge.textClass}`}
                              >
                                {entryBadge.icon} {entryBadge.vehicleName}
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

          {/* FLOATING 10 CUSTOM TEAM PARTY REACTIONS PICKER WITH SEAT TARGETING */}
          <AnimatePresence>
            {!isSplitSlot && showReactionsPopover && (() => {
              const targetableSeats = activeRoom.seats.filter(
                (s) => s.occupant && (!profile || s.occupant.partyId !== profile.partyId)
              );
              const selectedTarget =
                reactionTargetSeatIdx !== null
                  ? targetableSeats.find((s) => s.seatIndex === reactionTargetSeatIdx) || null
                  : null;
              return (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.95 }}
                  onClick={(e) => e.stopPropagation()}
                  className="fixed right-3 bottom-16 z-40 w-[308px] overflow-hidden rounded-2xl border border-[#C8923E]/65 bg-[#FCF7EF]/98 text-[#240F19] shadow-2xl backdrop-blur-xl sm:right-5 sm:w-[336px]"
                >
                  {/* Top Target Selector Strip: Send onto My DP or Throw to a Seated User's DP */}
                  <div className="border-b border-[#E4D1B4] bg-gradient-to-r from-[#2D0E1B] to-[#5E162F] px-3 py-2 text-white">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-extrabold tracking-wide text-[#FDE68A] uppercase">
                        {selectedTarget?.occupant
                          ? `Throw to ${selectedTarget.occupant.name.split(" ")[0]}'s DP`
                          : "Blast from My DP"}
                      </span>
                      <span className="text-[9px] font-semibold text-amber-100/75">
                        Dino &amp; Mascots
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      <button
                        type="button"
                        onClick={() => setReactionTargetSeatIdx(null)}
                        className={`shrink-0 rounded-lg border px-2 py-1 text-[10px] font-extrabold whitespace-nowrap transition-colors ${
                          selectedTarget === null
                            ? "border-[#FDE047] bg-[#FDE047] text-[#240F19]"
                            : "border-white/20 bg-white/10 text-amber-100 hover:bg-white/20"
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
                              ? "border-[#FDE047] bg-[#FDE047] text-[#240F19]"
                              : "border-white/20 bg-white/10 text-white hover:bg-white/20"
                          }`}
                          title={`Send directly to ${s.occupant?.name} (Seat #${s.seatIndex})`}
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

                  {/* 5x2 Custom SVG Reaction Grid */}
                  <div className="grid grid-cols-5 gap-1.5 p-2.5">
                    {PARTY_SEAT_REACTIONS.map((rx) => (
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
                        className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-[#E5D3B8] bg-white px-1 py-1.5 shadow-sm transition-transform hover:scale-105 hover:border-[#C8923E] active:scale-95"
                        title={`Send ${rx.label}`}
                      >
                        <PartyReactionGraphic reactionId={rx.id} size="sm" />
                        <span className="max-w-full truncate text-[9px] font-extrabold text-[#3B1323]">
                          {rx.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              );
            })()}
          </AnimatePresence>

          {/* CLEAN PRO-LIVE BOTTOM DOCK: Always-Visible Comment Bar + Mic/Sit + Speaker + Reactions + Room Hub */}
          {!isSplitSlot && (
            <footer className="relative z-30 shrink-0 border-t border-[#E2B257]/25 bg-black/80 px-2.5 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-lg sm:px-4">
              <div className="mx-auto flex max-w-6xl items-center gap-1.5 sm:gap-2">
                {/* Wide Always-Visible Comment Input */}
                <form onSubmit={handleSendChat} className="flex min-w-[120px] flex-1 items-center gap-1.5">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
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
                    return (
                      <button
                        type="button"
                        onClick={() => void handleToggleMyMic()}
                        disabled={mySeat.isMutedByHost || isMicBanned}
                        className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold whitespace-nowrap shadow-md transition-colors disabled:opacity-60 ${
                          mySeat.isSelfMuted || mySeat.isMutedByHost || isMicBanned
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
                                  ? "Speaking Live (Tap to Mute)"
                                  : "Mic Ready — Speak to light green (Tap to Mute)"
                        }
                      >
                        {mySeat.isSelfMuted || mySeat.isMutedByHost || isMicBanned ? (
                          <MicOff className="h-4 w-4" />
                        ) : (
                          <Mic className="h-4 w-4" />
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
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#C8923E] to-[#E5B85C] px-3 text-xs font-extrabold whitespace-nowrap text-[#1E0B0E] shadow-md hover:brightness-105"
                    title="Take an Open Crown Seat & Speak"
                  >
                    <Mic className="h-4 w-4" />
                    <span>Sit</span>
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

                {/* Room Hub Trigger (Games, Music, Share, Keep Screen On & Host Controls) */}
                <button
                  type="button"
                  onClick={() => {
                    setShowRoomMenu(false);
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
        /* LOBBY / GOOGLE SIGN-IN / SUSPENSION VIEW (LIGHT-DARK ROYAL THEME) */
        /* ================================================================= */
        <div className="relative flex h-full w-full flex-col overflow-hidden bg-gradient-to-b from-[#FBF6EE] via-[#F4E8D7] to-[#EAD7BE] text-[#240F19]">
          {/* Subtle Royal Background Accent */}
          <img
            src={royalCrownPartyBg}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.07]"
          />

          {/* Compact Dark Velvet Royal Top App Bar */}
          <header className="relative z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#C8923E]/40 bg-[#2C101D]/96 px-4 text-white shadow-md backdrop-blur-md sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-amber-100 hover:bg-white/20"
                title="Back to TEAM UDAN Portal"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2">
                <Crown className="h-5 w-5 text-[#FDE047]" />
                <span className="font-display text-base font-extrabold tracking-tight text-white whitespace-nowrap sm:text-lg">
                  TEAM PARTY
                </span>
              </div>
            </div>

            {profile && (
              <div className="flex items-center gap-2">
                {amIPlatformAdmin && (
                  <button
                    type="button"
                    onClick={() => setShowPlatformAdminModal(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#FDE047]/65 bg-gradient-to-r from-[#C8923E] to-[#E5B85C] px-2.5 text-[11px] font-black text-[#1E0B0E] shadow-sm hover:brightness-105"
                    title="Platform Admin Powers Console"
                  >
                    <Crown className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Admin Powers</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setLudoDefaultMode("solo");
                    setShowLudoModal(true);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-900/60 px-2.5 text-[11px] font-extrabold text-emerald-100 hover:bg-emerald-800/80"
                  title="Play Royal Ludo Game"
                >
                  <Dices className="h-4 w-4 text-[#FDE047]" />
                  <span className="hidden sm:inline">Play Ludo</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleOpenPmInbox()}
                  className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-amber-100 hover:bg-white/20"
                  title="Private Messages (PM)"
                >
                  <MessageCircle className="h-4 w-4 text-sky-300" />
                  {dmTotalUnread > 0 && (
                    <span className="font-mono-tabular absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-extrabold text-white">
                      {dmTotalUnread > 9 ? "9+" : dmTotalUnread}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleOpenNotifications()}
                  className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-amber-100 hover:bg-white/20"
                  title="Notifications & System Messages"
                >
                  {totalBellUnread > 0 ? (
                    <BellRing className="h-4 w-4 text-[#FDE047]" />
                  ) : (
                    <Bell className="h-4 w-4" />
                  )}
                  {totalBellUnread > 0 && (
                    <span className="font-mono-tabular absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-extrabold text-white">
                      {totalBellUnread > 9 ? "9+" : totalBellUnread}
                    </span>
                  )}
                </button>
              </div>
            )}
          </header>

          {/* Main Lobby Body */}
          <main className="relative z-10 min-h-0 flex-1 overflow-y-auto px-3.5 py-4 sm:px-6">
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
                /* TAB 1: CLEAN LIVE ROOMS ONLY HOMEPAGE WITH TOP SEARCH & BOTTOM GO-LIVE ICON */
                <div className="space-y-3.5 pb-4">
                  {/* Top Search Bar + Compact Filter Row */}
                  <div className="flex flex-col gap-2 rounded-2xl border border-[#D4B48C] bg-white/95 p-2.5 shadow-[0_8px_24px_rgba(44,16,29,0.06)] sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8E6A75]" />
                      <input
                        type="text"
                        value={roomSearchQuery}
                        onChange={(e) => setRoomSearchQuery(e.target.value)}
                        placeholder="Search live rooms, User ID (e.g. TP-501001), or Name..."
                        className="h-10 w-full rounded-xl border border-[#DEC49E] bg-[#FCF7EF] pr-8 pl-9 text-xs font-medium text-[#240F19] placeholder:text-[#8E6A75] focus:border-[#8E1E3B] focus:outline-none sm:text-sm"
                      />
                      {roomSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setRoomSearchQuery("")}
                          aria-label="Clear room search"
                          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1 text-[#7D5B66] hover:bg-black/5"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label="Filter by room visibility"
                        value={roomVisibilityFilter}
                        onChange={(e) =>
                          setRoomVisibilityFilter(e.target.value as "all" | "public" | "private")
                        }
                        className="h-10 flex-1 rounded-xl border border-[#DEC49E] bg-[#FCF7EF] px-2.5 text-[11px] font-extrabold text-[#240F19] focus:border-[#8E1E3B] focus:outline-none sm:flex-none sm:text-xs"
                      >
                        <option value="all">All Live ({rooms.length})</option>
                        <option value="public">Public ({publicRooms.length})</option>
                        <option value="private">🔒 Locked ({privateRooms.length})</option>
                      </select>

                      <select
                        aria-label="Filter by seat availability"
                        value={roomFilterType}
                        onChange={(e) =>
                          setRoomFilterType(e.target.value as "all" | "open_seats")
                        }
                        className="h-10 flex-1 rounded-xl border border-[#DEC49E] bg-[#FCF7EF] px-2.5 text-[11px] font-extrabold text-[#240F19] focus:border-[#8E1E3B] focus:outline-none sm:flex-none sm:text-xs"
                      >
                        <option value="all">All Seats</option>
                        <option value="open_seats">Open Seats</option>
                      </select>

                      <select
                        aria-label="Filter rooms by country"
                        value={roomCountryFilter}
                        onChange={(e) => setRoomCountryFilter(e.target.value)}
                        className="hidden h-10 rounded-xl border border-[#DEC49E] bg-[#FCF7EF] px-2.5 text-xs font-extrabold text-[#240F19] focus:border-[#8E1E3B] focus:outline-none md:block"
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
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DEC49E] bg-[#FCF7EF] text-[#8E1E3B] hover:bg-[#F3E6D2]"
                        title="Refresh Live Rooms"
                        aria-label="Refresh Live Rooms"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Direct User & Team Party ID Lookup Results on Homepage */}
                  {roomSearchQuery.trim() && (
                    <div className="rounded-2xl border border-[#D4B48C] bg-white/95 p-3.5 shadow-sm">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <p className="text-[11px] font-extrabold tracking-wide text-[#8E1E3B] uppercase">
                          Matching Users &amp; Team Party IDs
                        </p>
                        {homeUserSearching && (
                          <span className="text-[11px] font-semibold text-[#6E4D59]">
                            Searching IDs...
                          </span>
                        )}
                      </div>
                      {!homeUserSearching && homeUserSearchResults.length === 0 ? (
                        <p className="text-xs text-[#6E4D59]">
                          No user profile found for &ldquo;{roomSearchQuery.trim()}&rdquo;.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {homeUserSearchResults.map((u) => {
                            const uPalette = getProfileCardPalette(u.level);
                            return (
                              <button
                                key={`home-user-${u.partyId}`}
                                type="button"
                                onClick={() => void handleInspectUser(u.partyId, u)}
                                className="group relative overflow-hidden rounded-2xl border border-[#D4B48C] bg-[#FCF7EF] p-3 text-left transition-transform hover:-translate-y-0.5 hover:border-[#8E1E3B]"
                              >
                                <div
                                  className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${uPalette.bannerGradient}`}
                                />
                                <div className="flex items-center justify-between gap-2.5">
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
                                      <div className="flex items-center gap-1.5">
                                        <p className="truncate text-xs font-extrabold text-[#240F19]">
                                          {u.name}
                                        </p>
                                        <PartyLevelBadge level={u.level} size="xs" />
                                      </div>
                                      <p className="font-mono-tabular mt-0.5 text-[11px] font-bold text-[#8E1E3B]">
                                        {u.partyId} · {getCountryMeta(u.country).flag}
                                        {u.age !== null ? ` · ${u.age}y` : ""}
                                      </p>
                                      <p className="font-mono-tabular mt-0.5 text-[10px] text-[#6E4D59]">
                                        {u.followersCount ?? 0} Followers ·{" "}
                                        {u.isFollowingByMe ? "Following" : "Tap to inspect / Follow"}
                                      </p>
                                    </div>
                                  </div>
                                  {u.liveRoomId && (
                                    <span className="shrink-0 text-[10px] font-extrabold text-emerald-700">
                                      LIVE
                                    </span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Party Homepage Slide Banner Carousel (Advance Agency + Feature Suggestions) */}
                  <PartyLobbySlideBanner
                    lang={lang}
                    agencyName={agencyName}
                    userPartyId={profile.partyId}
                    userName={profile.name}
                    onToast={onToast}
                  />

                  {rooms.length === 0 ? (
                    homeUserSearchResults.length === 0 && !homeUserSearching && (
                      <div className="rounded-3xl border border-[#D4B48C] bg-white/92 px-6 py-12 text-center shadow-sm">
                        <Crown className="mx-auto h-10 w-10 text-[#C8923E]" />
                        <h4 className="font-display mt-3 text-base font-extrabold text-[#240F19]">
                          No Party Rooms Live Right Now
                        </h4>
                        <p className="mx-auto mt-1 max-w-md text-xs text-[#6E4D59]">
                          Tap the Go Live icon at the bottom to start your Party Room ({profile.partyId})
                          — your followers get notified instantly!
                        </p>
                      </div>
                    )
                  ) : filteredRooms.length === 0 ? (
                    homeUserSearchResults.length === 0 && !homeUserSearching && (
                      <div className="rounded-3xl border border-[#D4B48C] bg-white/92 px-6 py-10 text-center shadow-sm">
                        <Search className="mx-auto h-8 w-8 text-[#C8923E]" />
                        <h4 className="font-display mt-2.5 text-base font-extrabold text-[#240F19]">
                          No Rooms Match Your Filter
                        </h4>
                        <button
                          type="button"
                          onClick={() => {
                            setRoomVisibilityFilter("all");
                            setRoomSearchQuery("");
                            setRoomFilterType("all");
                            setRoomCountryFilter("ALL");
                          }}
                          className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#2C101D] px-4 text-xs font-extrabold text-[#FDE047]"
                        >
                          <span>Clear Filters</span>
                        </button>
                      </div>
                    )
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {filteredRooms.map((room) => {
                        const mapSpec =
                          PARTY_ROOM_MAPS.find((m) => m.id === (room.roomMap || "royal-grid")) ||
                          PARTY_ROOM_MAPS[0];
                        const themeSpec =
                          PARTY_ROOM_THEMES.find((t) => t.id === room.theme) ||
                          PARTY_ROOM_THEMES[0];
                        const publicSeated = !room.isLocked ? room.seatedUsers || [] : [];
                        return (
                          <button
                            key={room.roomId}
                            type="button"
                            onClick={() => handleJoinRoom(room.roomId, room.isLocked, room.title)}
                            className={`group flex flex-col overflow-hidden rounded-2xl border bg-white/96 text-left shadow-md transition-all hover:-translate-y-0.5 hover:shadow-xl ${
                              room.isLocked
                                ? "border-[#C8923E] ring-1 ring-[#C8923E]/35"
                                : "border-[#D9BE98] hover:border-[#8E1E3B]"
                            }`}
                          >
                            {/* Crisp Room Cover Picture — Matches Room Interior Theme Exactly */}
                            <div className="relative h-28 w-full overflow-hidden bg-[#2C101D] sm:h-32">
                              <img
                                src={THEME_BG_IMAGES[room.theme] || royalCrownPartyBg}
                                alt={`${room.title} cover`}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#19070F]/90 via-[#19070F]/20 to-transparent" />

                              {/* Top Cover Status Strip */}
                              <div className="absolute top-2 right-2 left-2 flex items-center justify-between gap-2">
                                <span className="rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-bold text-[#FDE68A] backdrop-blur-sm">
                                  {themeSpec.name}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  {room.isLocked && (
                                    <span className="inline-flex items-center gap-1 rounded-md border border-[#FDE047]/70 bg-[#2C101D]/90 px-2 py-0.5 text-[10px] font-black text-[#FDE047]">
                                      <Lock className="h-3 w-3" />
                                      <span>PIN LOCKED</span>
                                    </span>
                                  )}
                                  <span className="font-mono-tabular inline-flex items-center gap-1 rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-extrabold text-white backdrop-blur-sm">
                                    <Users className="h-3 w-3 text-emerald-300" />
                                    {room.viewerCount}
                                  </span>
                                </div>
                              </div>

                              {/* Bottom Cover Title & Host Overlay */}
                              <div className="absolute right-2.5 bottom-2 left-2.5 flex items-end gap-2.5">
                                <PartyAvatar
                                  dp={room.hostDp}
                                  name={room.hostName}
                                  level={room.hostLevel}
                                  showFrame
                                  size="sm"
                                />
                                <div className="min-w-0 flex-1 text-white">
                                  <h4 className="font-display flex items-center gap-1 truncate text-sm font-extrabold drop-shadow sm:text-base">
                                    {room.isLocked && (
                                      <Lock className="h-3.5 w-3.5 shrink-0 text-[#FDE047]" />
                                    )}
                                    <span className="truncate">{room.title}</span>
                                  </h4>
                                  <p className="truncate text-[10px] font-semibold text-amber-100/90">
                                    {room.hostName} · {room.roomId} ·{" "}
                                    {getCountryMeta(room.hostCountry).flag} · {mapSpec.name}
                                  </p>
                                </div>
                              </div>
                            </div>

                            {/* Card Footer: Live Seated Users for PUBLIC rooms ONLY (Hidden for Private) */}
                            <div className="flex flex-1 flex-col justify-between bg-[#FCF7EF] px-3 py-2.5">
                              {room.isLocked ? (
                                <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#6E4D59]">
                                  <span className="inline-flex items-center gap-1.5 text-[#8E1E3B]">
                                    <Lock className="h-3.5 w-3.5" />
                                    <span>Private Room · Seated users hidden</span>
                                  </span>
                                  <span className="font-mono-tabular text-[10px] font-extrabold text-[#B45309]">
                                    Enter PIN →
                                  </span>
                                </div>
                              ) : (
                                <div>
                                  <div className="flex items-center justify-between text-[10px] font-extrabold text-[#6E4D59] uppercase">
                                    <span>On Stage Live ({room.seatedCount}/9)</span>
                                    <span className="text-[#8E1E3B]">Join Room →</span>
                                  </div>
                                  {publicSeated.length === 0 ? (
                                    <p className="mt-1 text-[11px] font-semibold text-[#7D5B66]">
                                      Crown seats open — tap to take a seat!
                                    </p>
                                  ) : (
                                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                      {publicSeated.slice(0, 5).map((occ) => (
                                        <div
                                          key={occ.partyId}
                                          className="flex items-center gap-1 rounded-lg border border-[#E2CFAF] bg-white px-1.5 py-0.5 shadow-xs"
                                        >
                                          <PartyAvatar
                                            dp={occ.dp}
                                            name={occ.name}
                                            level={occ.level}
                                            size="xs"
                                          />
                                          <span className="max-w-[66px] truncate text-[10px] font-bold text-[#240F19]">
                                            {occ.isHost ? "👑 " : ""}
                                            {occ.name.split(" ")[0]}
                                          </span>
                                        </div>
                                      ))}
                                      {publicSeated.length > 5 && (
                                        <span className="font-mono-tabular rounded-lg bg-[#2C101D] px-1.5 py-0.5 text-[10px] font-extrabold text-[#FDE047]">
                                          +{publicSeated.length - 5}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : lobbyTab === "profile" ? (
                /* TAB 2: DEDICATED PROFILE & USER SEARCH PAGE (LIGHT-DARK ROYAL) */
                <div className="space-y-4 pb-4">
                  {/* Luxury Tier-Matched My Profile Showcase Card */}
                  {(() => {
                    const palette = getProfileCardPalette(myLevelMeta.level);
                    const myFrame = getPartyProfileFrame(
                      myLevelMeta.level,
                      profile.equippedFrameId
                    );
                    const myEntryBadge = getPartyEntryBadge(
                      myLevelMeta.level,
                      profile.equippedEntryBadgeId
                    );
                    return (
                      <div className="relative overflow-hidden rounded-3xl border border-[#D4B48C] bg-white/95 text-[#240F19] shadow-lg">
                        <div
                          className={`relative h-28 overflow-hidden bg-gradient-to-r ${palette.bannerGradient} px-5 pt-4 pb-8 sm:h-32`}
                        >
                          {/* Royal Arch & Filigree Luxury Backdrop */}
                          <svg
                            viewBox="0 0 400 120"
                            preserveAspectRatio="none"
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 h-full w-full opacity-30"
                          >
                            <path
                              d="M0 110 Q100 35 200 110 T400 110"
                              fill="none"
                              stroke="#FDE68A"
                              strokeWidth="1.5"
                            />
                            <path
                              d="M20 120 Q120 15 200 75 T380 120"
                              fill="none"
                              stroke="#FFFFFF"
                              strokeOpacity="0.6"
                              strokeWidth="1"
                            />
                            <circle cx="320" cy="36" r="24" stroke="#FDE047" strokeOpacity="0.35" strokeWidth="1" fill="none" />
                            <circle cx="320" cy="36" r="14" stroke="#FDE047" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="3 3" fill="none" />
                          </svg>
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_25%,rgba(255,255,255,0.22),transparent_50%),radial-gradient(circle_at_85%_25%,rgba(254,240,138,0.32),transparent_55%)]"
                          />
                          <div className="relative z-10 flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold text-[#FEF3C7]">
                                <span>{getCountryMeta(profile.country).flag}</span>
                                <span>{profile.country}</span>
                                <span aria-hidden="true" className="text-white/40">·</span>
                                <span className="text-[#FDE047]">{palette.tierName}</span>
                              </div>
                              <p className="truncate text-[11px] font-semibold text-white/85">
                                {myEntryBadge.vehicleName} · {myEntryBadge.domeLabel}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setShowLevelRulesModal(true)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-[#FDE047]/45 bg-black/35 px-3 py-1.5 text-[11px] font-extrabold text-[#FDE68A] backdrop-blur-sm transition-colors hover:bg-black/55"
                              >
                                <Trophy className="h-3.5 w-3.5 text-[#FDE047]" />
                                <span>Level Rules</span>
                              </button>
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
                                    watchMinutesTotal: profile.watchMinutesTotal,
                                    liveMinutesTotal: profile.liveMinutesTotal || 0,
                                    sharesCount: profile.sharesCount,
                                    isBanned,
                                    isGlobalCommentMuted: isTimeRestrictionActive(
                                      profile.globalCommentMutedUntilIso
                                    ),
                                    isOfficialAdmin: amIOfficialAdmin,
                                    isPlatformAdmin: amIPlatformAdmin,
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
                                className="rounded-xl border border-white/25 bg-black/30 px-3 py-1.5 text-[11px] font-extrabold text-white backdrop-blur-sm transition-colors hover:bg-black/50"
                              >
                                Preview Card
                              </button>
                            </div>
                          </div>
                          <div className="pointer-events-none absolute right-5 bottom-1.5 opacity-85">
                            <PartyEntryVehicleArtwork
                              level={myLevelMeta.level}
                              entryBadgeId={profile.equippedEntryBadgeId}
                              size="sm"
                            />
                          </div>
                        </div>

                        <div className="-mt-11 px-5 pb-5 sm:-mt-12 sm:px-6 sm:pb-6">
                          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-end">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-end lg:col-span-7">
                              <div className="relative w-fit shrink-0">
                                <PartyAvatar
                                  dp={profile.dp}
                                  name={profile.name}
                                  level={myLevelMeta.level}
                                  frameId={profile.equippedFrameId}
                                  showFrame
                                  size="xl"
                                />
                                {myAge !== null && (
                                  <span className="font-mono-tabular absolute right-0 bottom-0 z-20 rounded-lg border border-white/40 bg-[#2C101D] px-1.5 py-0.5 text-[10px] font-extrabold text-[#FDE047] shadow-md">
                                    {profile.gender === "female"
                                      ? "♀"
                                      : profile.gender === "male"
                                        ? "♂"
                                        : "✦"}{" "}
                                    {myAge}
                                  </span>
                                )}
                              </div>

                              <div className="min-w-0 flex-1 pt-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h2 className="font-display truncate text-xl font-extrabold text-[#240F19]">
                                    {profile.name}
                                  </h2>
                                  <PartyLevelBadge xp={profile.xp} size="sm" />
                                  {amIOfficialAdmin ? (
                                    <span className="inline-flex items-center gap-1 rounded-lg border border-[#FDE047] bg-[#2C101D] px-2 py-0.5 text-[10px] font-black text-[#FDE047] shadow-xs">
                                      <Crown className="h-3 w-3" />
                                      <span>OFFICIAL ID · 501001</span>
                                    </span>
                                  ) : amIPlatformAdmin ? (
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-700 px-2 py-0.5 text-[10px] font-extrabold text-white shadow-xs">
                                      <ShieldCheck className="h-3 w-3" />
                                      <span>PLATFORM ADMIN</span>
                                    </span>
                                  ) : null}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-[#6E4D59]">
                                  <button
                                    type="button"
                                    onClick={copyMyPartyId}
                                    className="font-mono-tabular inline-flex items-center gap-1 font-extrabold text-[#8E1E3B] hover:underline"
                                  >
                                    <span>{profile.partyId}</span>
                                    {copiedId ? (
                                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                  <span className="text-[#C8B29A]">·</span>
                                  <span>
                                    {getCountryMeta(profile.country).flag} {profile.country}
                                  </span>
                                  <span className="text-[#C8B29A]">·</span>
                                  <span className="text-[11px] font-bold text-[#8E1E3B]">
                                    {myFrame.name}
                                  </span>
                                  <span className="text-[#C8B29A]">·</span>
                                  <span className="text-[11px] font-bold text-[#9A5B13]">
                                    {myEntryBadge.icon} {myEntryBadge.title}
                                  </span>
                                </div>

                                <div className="mt-2.5 max-w-md">
                                  <div className="flex items-center justify-between text-[11px] font-bold">
                                    <span className="text-[#6E4D59]">
                                      Level {myLevelMeta.level} · {myLevelMeta.tierTitle}
                                    </span>
                                    <span className="font-mono-tabular text-[#240F19]">
                                      {profile.xp.toLocaleString("en-IN")} /{" "}
                                      {myLevelMeta.nextLevelXp.toLocaleString("en-IN")} XP
                                    </span>
                                  </div>
                                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#EFE2CF]">
                                    <div
                                      className={`h-full rounded-full bg-gradient-to-r ${palette.xpBarGradient}`}
                                      style={{ width: `${myLevelMeta.progressPercent}%` }}
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="space-y-3 lg:col-span-5">
                              <div className="grid grid-cols-4 divide-x divide-[#E5D3B8] rounded-2xl border border-[#DEC49E] bg-[#FCF7EF] py-2 text-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleOpenConnections(
                                      profile.partyId,
                                      profile.name,
                                      "friends"
                                    )
                                  }
                                  className="rounded-l-2xl px-1.5 py-0.5 transition-colors hover:bg-[#F3E7D4]"
                                >
                                  <p className="font-mono-tabular text-base font-extrabold text-[#8E1E3B]">
                                    {myFriendsCount.toLocaleString("en-IN")}
                                  </p>
                                  <p className="text-[9px] font-bold tracking-wider text-[#6E4D59] uppercase sm:text-[10px]">
                                    Friends
                                  </p>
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
                                  className="px-1.5 py-0.5 transition-colors hover:bg-[#F3E7D4]"
                                >
                                  <p className="font-mono-tabular text-base font-extrabold text-[#240F19]">
                                    {(profile.followers?.length ?? 0).toLocaleString("en-IN")}
                                  </p>
                                  <p className="text-[9px] font-bold tracking-wider text-[#6E4D59] uppercase sm:text-[10px]">
                                    Followers
                                  </p>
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
                                  className="px-1.5 py-0.5 transition-colors hover:bg-[#F3E7D4]"
                                >
                                  <p className="font-mono-tabular text-base font-extrabold text-[#240F19]">
                                    {(profile.following?.length ?? 0).toLocaleString("en-IN")}
                                  </p>
                                  <p className="text-[9px] font-bold tracking-wider text-[#6E4D59] uppercase sm:text-[10px]">
                                    Following
                                  </p>
                                </button>
                                <div className="px-1.5 py-0.5">
                                  <p className="font-mono-tabular text-sm font-extrabold text-rose-700 sm:text-base">
                                    {formatWatchDuration(profile.liveMinutesTotal || 0)}
                                  </p>
                                  <p className="text-[9px] font-bold tracking-wider text-[#6E4D59] uppercase sm:text-[10px]">
                                    Live · {formatWatchDuration(profile.watchMinutesTotal)} Watch
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                                {amIPlatformAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => setShowPlatformAdminModal(true)}
                                    className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#C8923E] bg-[#2C101D] px-3 text-xs font-black text-[#FDE047] shadow-sm hover:brightness-110 sm:flex-none"
                                  >
                                    <ShieldCheck className="h-4 w-4" />
                                    <span>Admin Powers</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => setLobbyTab("settings")}
                                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#C8923E] bg-[#FCF7EF] px-3 text-xs font-bold text-[#240F19] hover:bg-[#F3E6D2] sm:flex-none"
                                >
                                  <Package className="h-3.5 w-3.5 text-[#8E1E3B]" />
                                  <span>Baggage &amp; Settings</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setRoomVisibility("public");
                                    setShowCreateModal(true);
                                  }}
                                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8E1E3B] via-[#B42A4E] to-[#C8923E] px-5 text-xs font-extrabold text-white shadow-md hover:brightness-110 sm:w-auto sm:flex-1"
                                >
                                  <Crown className="h-4 w-4 text-[#FDE047]" />
                                  <span>Go Live · {profile.partyId}</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Platform System Messages Banner inside User Account */}
                        <div className="border-t border-[#E6D2B5] bg-[#FAF2E4]/90 px-5 py-3 sm:px-6">
                          <button
                            type="button"
                            onClick={() => void handleOpenNotifications("system")}
                            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#D4A85B]/60 bg-white/90 px-3.5 py-2.5 text-left shadow-sm transition-colors hover:bg-[#FFF9EE]"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8E1E3B] to-[#C8923E] text-white">
                                <Megaphone className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-extrabold text-[#240F19]">
                                    System Messages
                                  </span>
                                  {unreadSystemCount > 0 && (
                                    <span className="font-mono-tabular rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                                      {unreadSystemCount} New
                                    </span>
                                  )}
                                </div>
                                <p className="truncate text-[11px] font-medium text-[#6E4D59]">
                                  {systemMessages[0]
                                    ? `${systemMessages[0].title}: ${systemMessages[0].message}`
                                    : "Official TEAM PARTY Admin notices appear here."}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 rounded-lg bg-[#8E1E3B]/10 px-2.5 py-1 text-[11px] font-extrabold text-[#8E1E3B]">
                              View ({systemMessages.length})
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Party Slide Banner Carousel right beside User ID Search */}
                  <PartyLobbySlideBanner
                    lang={lang}
                    agencyName={agencyName}
                    userPartyId={profile.partyId}
                    userName={profile.name}
                    onToast={onToast}
                  />

                  {/* Global Team Party ID / Name Search with Compact Dropdowns */}
                  <div className="rounded-2xl border border-[#D4B48C] bg-white/95 p-4 text-[#240F19] shadow-sm">
                    <p className="mb-2.5 text-xs font-extrabold tracking-wide text-[#8E1E3B] uppercase">
                      Find Party Hosts &amp; Friends
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8E6A75]" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search by Team Party ID (e.g. TP-501001) or Name..."
                          className="h-10 w-full rounded-xl border border-[#DEC49E] bg-[#FCF7EF] pr-9 pl-10 text-sm text-[#240F19] placeholder:text-[#8E6A75] focus:border-[#8E1E3B] focus:outline-none"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery("")}
                            aria-label="Clear user search"
                            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-[#7D5B66] hover:bg-black/5"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 sm:flex sm:items-center">
                        <select
                          aria-label="Filter users by status or gender"
                          value={userFilterType}
                          onChange={(e) =>
                            setUserFilterType(e.target.value as "all" | "live" | "male" | "female")
                          }
                          className="h-10 rounded-xl border border-[#DEC49E] bg-[#FCF7EF] px-2.5 text-xs font-bold text-[#240F19] focus:border-[#8E1E3B] focus:outline-none"
                        >
                          <option value="all">All Users</option>
                          <option value="live">Live Now</option>
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                        </select>
                        <select
                          aria-label="Filter users by country"
                          value={userCountryFilter}
                          onChange={(e) => setUserCountryFilter(e.target.value)}
                          className="h-10 rounded-xl border border-[#DEC49E] bg-[#FCF7EF] px-2.5 text-xs font-bold text-[#240F19] focus:border-[#8E1E3B] focus:outline-none"
                        >
                          <option value="ALL">All Countries</option>
                          {PARTY_COUNTRIES.map((c) => (
                            <option key={c.name} value={c.name}>
                              {c.flag} {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {searchQuery.trim() && (
                      <div className="mt-3 space-y-2">
                        {searching ? (
                          <p className="text-xs text-[#6E4D59]">Searching Team Party IDs...</p>
                        ) : filteredSearchResults.length === 0 ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DEC49E] bg-[#FCF7EF] px-3 py-2.5 text-xs text-[#6E4D59]">
                            <span>
                              No matching user found for &ldquo;{searchQuery.trim()}&rdquo;
                              {userFilterType !== "all" || userCountryFilter !== "ALL"
                                ? " with current filters."
                                : "."}
                            </span>
                            {(userFilterType !== "all" || userCountryFilter !== "ALL") && (
                              <button
                                type="button"
                                onClick={() => {
                                  setUserFilterType("all");
                                  setUserCountryFilter("ALL");
                                }}
                                className="font-extrabold text-[#8E1E3B] hover:underline"
                              >
                                Reset Filters
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                            {filteredSearchResults.map((u) => {
                              const uPalette = getProfileCardPalette(u.level);
                              return (
                                <button
                                  key={u.partyId}
                                  type="button"
                                  onClick={() => void handleInspectUser(u.partyId, u)}
                                  className="group relative overflow-hidden rounded-2xl border border-[#D4B48C] bg-[#FCF7EF] p-3 text-left transition-transform hover:-translate-y-0.5 hover:border-[#8E1E3B]"
                                >
                                  <div
                                    className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${uPalette.bannerGradient}`}
                                  />
                                  <div className="flex items-center justify-between gap-2.5">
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
                                          <p className="truncate text-xs font-extrabold text-[#240F19]">
                                            {u.name}
                                          </p>
                                          <PartyLevelBadge level={u.level} size="xs" />
                                          {(u.isOfficialAdmin || isOfficialPlatformId(u.partyId)) ? (
                                            <span className="inline-flex items-center gap-0.5 rounded bg-[#2C101D] px-1.5 py-0.5 text-[9px] font-black text-[#FDE047]">
                                              <Crown className="h-2.5 w-2.5" />
                                              <span>501001</span>
                                            </span>
                                          ) : u.isPlatformAdmin ? (
                                            <span className="inline-flex items-center gap-0.5 rounded bg-indigo-700 px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                                              <ShieldCheck className="h-2.5 w-2.5" />
                                              <span>P-ADMIN</span>
                                            </span>
                                          ) : null}
                                        </div>
                                        <p className="font-mono-tabular mt-0.5 text-[11px] font-bold text-[#8E1E3B]">
                                          {u.partyId} · {getCountryMeta(u.country).flag}
                                          {u.age !== null ? ` · ${u.age}y` : ""}
                                        </p>
                                        <p className="font-mono-tabular mt-0.5 text-[10px] text-[#6E4D59]">
                                          {u.followersCount ?? 0} Followers · Live{" "}
                                          {formatWatchDuration(u.liveMinutesTotal || 0)} · Watch{" "}
                                          {formatWatchDuration(u.watchMinutesTotal)}
                                        </p>
                                      </div>
                                    </div>
                                    {u.liveRoomId && (
                                      <span className="shrink-0 text-[10px] font-extrabold text-emerald-700">
                                        LIVE
                                      </span>
                                    )}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* TAB 3: SETTINGS · BAGGAGE INVENTORY · PRIVACY POLICY · LOGOUT (LIGHT-DARK ROYAL) */
                <div className="space-y-4 pb-4">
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
                            {getPartyEntryBadge(myLevelMeta.level, profile.equippedEntryBadgeId).title}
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
                            ) : (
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

          {/* STICKY DARK VELVET ROYAL BOTTOM NAVIGATION (LIVE ROOMS · GO LIVE · PROFILE · SETTINGS) */}
          {profile && !isBanned && (
            <nav
              aria-label="TEAM PARTY navigation"
              className="relative z-20 shrink-0 border-t border-[#C8923E]/40 bg-[#2C101D]/96 px-3 py-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] backdrop-blur-xl"
            >
              <div className="mx-auto grid max-w-lg grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => setLobbyTab("rooms")}
                  className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-extrabold transition-all ${
                    lobbyTab === "rooms"
                      ? "bg-gradient-to-r from-[#9F1239] to-[#C8923E] text-white shadow-[0_0_18px_rgba(200,146,62,0.35)]"
                      : "text-amber-100/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Radio className={`h-4 w-4 ${lobbyTab === "rooms" ? "text-[#FDE047]" : ""}`} />
                  <span>Live Rooms</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="flex h-12 flex-col items-center justify-center gap-0.5 rounded-2xl border border-[#FDE047]/55 bg-gradient-to-r from-[#B91C1C] via-[#9F1239] to-[#C8923E] text-[11px] font-extrabold text-white shadow-[0_4px_18px_rgba(225,29,72,0.4)] transition-transform hover:brightness-110 active:scale-95"
                  title="Open Party Room / Go Live"
                >
                  <Mic className="h-4 w-4 text-[#FDE047]" />
                  <span>Go Live</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLobbyTab("profile")}
                  className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-extrabold transition-all ${
                    lobbyTab === "profile"
                      ? "bg-gradient-to-r from-[#9F1239] to-[#C8923E] text-white shadow-[0_0_18px_rgba(200,146,62,0.35)]"
                      : "text-amber-100/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <User className={`h-4 w-4 ${lobbyTab === "profile" ? "text-[#FDE047]" : ""}`} />
                  <span>Profile</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLobbyTab("settings")}
                  className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-extrabold transition-all ${
                    lobbyTab === "settings"
                      ? "bg-gradient-to-r from-[#9F1239] to-[#C8923E] text-white shadow-[0_0_18px_rgba(200,146,62,0.35)]"
                      : "text-amber-100/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Settings
                    className={`h-4 w-4 ${lobbyTab === "settings" ? "text-[#FDE047]" : ""}`}
                  />
                  <span>Settings</span>
                </button>
              </div>
            </nav>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 1: PROFILE SETUP & EDITOR (COUNTRY LOCKED TO ADMIN)         */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showProfileModal && profile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <motion.form
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onSubmit={handleSaveProfile}
              className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#E2B257]/50 bg-[#1B0A12] p-5 text-white shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-lg font-extrabold text-white">
                    {profile.profileCompleted ? "Edit Party Profile" : "Complete Your Party Profile"}
                  </h3>
                  <p className="font-mono-tabular text-xs font-bold text-[#FDE047]">
                    Unique Team Party ID: {profile.partyId}
                  </p>
                </div>
                {profile.profileCompleted && (
                  <button
                    type="button"
                    onClick={() => setShowProfileModal(false)}
                    className="rounded-xl p-2 text-amber-200 hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* My Private Social Circle Directly Inside Profile (Friends · Followers · Following) */}
              {profile.profileCompleted && (
                <div className="mt-4 rounded-2xl border border-[#E2B257]/35 bg-black/40 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#FDE68A]">
                      <Users className="h-3.5 w-3.5 text-[#FDE047]" />
                      <span>My Social Circle</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-200/70">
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
                      className="rounded-xl border border-[#FDE047]/35 bg-[#C8923E]/15 px-2 py-2 text-center transition-colors hover:bg-[#C8923E]/30"
                    >
                      <p className="font-mono-tabular text-base font-extrabold text-[#FDE047]">
                        {myFriendsCount.toLocaleString("en-IN")}
                      </p>
                      <p className="text-[10px] font-extrabold text-amber-100">Friends</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileModal(false);
                        void handleOpenConnections(profile.partyId, profile.name, "followers");
                      }}
                      className="rounded-xl border border-white/12 bg-white/6 px-2 py-2 text-center transition-colors hover:bg-white/14"
                    >
                      <p className="font-mono-tabular text-base font-extrabold text-white">
                        {(profile.followers?.length ?? 0).toLocaleString("en-IN")}
                      </p>
                      <p className="text-[10px] font-extrabold text-amber-100/85">Followers</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileModal(false);
                        void handleOpenConnections(profile.partyId, profile.name, "following");
                      }}
                      className="rounded-xl border border-white/12 bg-white/6 px-2 py-2 text-center transition-colors hover:bg-white/14"
                    >
                      <p className="font-mono-tabular text-base font-extrabold text-white">
                        {(profile.following?.length ?? 0).toLocaleString("en-IN")}
                      </p>
                      <p className="text-[10px] font-extrabold text-amber-100/85">Following</p>
                    </button>
                  </div>
                </div>
              )}

              {/* Avatar Preview + Upload + Presets */}
              <div className="mt-4 flex items-center gap-4">
                <PartyAvatar dp={editDp} name={editName || profile.name} size="lg" />
                <div className="min-w-0 flex-1 space-y-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E2B257]/45 bg-white/8 px-3 py-2 text-xs font-bold text-amber-100 hover:bg-white/15">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingDp ? "Processing..." : "Upload Photo DP"}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => void handleDpFileUpload(e.target.files?.[0])}
                    />
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {SLOT_PRESET_AVATARS.slice(0, 5).map((av) => (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() => setEditDp(av.id)}
                        className={`rounded-full p-0.5 ${
                          editDp === av.id ? "ring-2 ring-[#FDE047]" : "opacity-75 hover:opacity-100"
                        }`}
                      >
                        <PartyAvatar dp={av.id} name={av.label} size="xs" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-amber-100/85">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={42}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="h-11 w-full rounded-xl border border-white/15 bg-black/40 px-3.5 text-sm text-white focus:border-[#E2B257] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-amber-100/85">
                      Gender
                    </label>
                    <select
                      value={editGender}
                      onChange={(e) => setEditGender(e.target.value as PartyGender)}
                      className="h-11 w-full rounded-xl border border-white/15 bg-[#12070C] px-3 text-sm text-white focus:border-[#E2B257] focus:outline-none"
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-amber-100/85">
                      Date of Birth{" "}
                      {editDob && calculateAgeFromDob(editDob) !== null && (
                        <span className="text-[#FDE047]">
                          ({calculateAgeFromDob(editDob)} yrs)
                        </span>
                      )}
                    </label>
                    <input
                      type="date"
                      required
                      value={editDob}
                      onChange={(e) => setEditDob(e.target.value)}
                      className="h-11 w-full rounded-xl border border-white/15 bg-[#12070C] px-3 text-sm text-white focus:border-[#E2B257] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 flex items-center justify-between text-xs font-bold text-amber-100/85">
                    <span className="flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5 text-[#FDE047]" />
                      <span>Country</span>
                    </span>
                    {profile.profileCompleted && (
                      <span className="text-[10px] font-semibold text-amber-300">
                        Locked · Only Admin can change Country
                      </span>
                    )}
                  </label>
                  <select
                    value={editCountry}
                    disabled={profile.profileCompleted}
                    onChange={(e) => setEditCountry(e.target.value)}
                    className="h-11 w-full rounded-xl border border-white/15 bg-[#12070C] px-3 text-sm text-white disabled:cursor-not-allowed disabled:opacity-65"
                  >
                    {PARTY_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.name}>
                        {c.flag} {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-amber-100/85">
                    Short Bio
                  </label>
                  <textarea
                    rows={2}
                    maxLength={140}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    placeholder="Tell party guests about yourself..."
                    className="w-full rounded-xl border border-white/15 bg-black/40 p-3 text-sm text-white placeholder:text-white/40 focus:border-[#E2B257] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="mt-5 h-12 w-full rounded-xl bg-gradient-to-r from-[#9F1239] to-[#C8923E] text-sm font-extrabold text-white shadow-lg hover:brightness-110 disabled:opacity-60"
              >
                {savingProfile ? "Saving Profile..." : "Save Party Profile"}
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 2: COMPACT DROPDOWN CREATE PARTY ROOM WITH LIVE COVER PIC   */}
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
              className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#C8923E]/60 bg-[#FCF7EF] text-[#240F19] shadow-2xl"
            >
              <div className="flex items-center justify-between bg-gradient-to-r from-[#2D0E1B] via-[#5E162F] to-[#8E1E3B] px-5 py-3.5 text-white">
                <div>
                  <h3 className="font-display flex items-center gap-2 text-base font-extrabold">
                    <Crown className="h-5 w-5 text-[#FDE047]" />
                    <span>Open Royal Party Room</span>
                  </h3>
                  <p className="font-mono-tabular mt-0.5 text-[11px] font-bold text-[#FDE68A]">
                    Permanent Room ID: {profile.partyId}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl p-1.5 text-amber-200 hover:bg-white/15"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3 p-5">
                {/* Live Room Cover Preview matching Selected Theme */}
                <div className="relative h-28 w-full overflow-hidden rounded-2xl border border-[#DEC49E] shadow-sm">
                  <img
                    src={THEME_BG_IMAGES[roomTheme] || royalCrownPartyBg}
                    alt="Room cover preview"
                    className="h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <div className="absolute right-3 bottom-2 left-3 flex items-center justify-between text-xs font-extrabold text-white">
                    <span className="truncate">{roomTitle.trim() || `${profile.name}'s Royal Lounge`}</span>
                    <span className="rounded-md bg-black/60 px-2 py-0.5 text-[10px] text-[#FDE047]">
                      Cover Pic
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#5C3A47]">
                      Room Name
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={48}
                      value={roomTitle}
                      onChange={(e) => setRoomTitle(e.target.value)}
                      placeholder="e.g. Royal Vanijya Music Lounge"
                      className="h-10 w-full rounded-xl border border-[#DEC49E] bg-white px-3 text-sm font-medium text-[#240F19] focus:border-[#8E1E3B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#5C3A47]">
                      Room Privacy
                    </label>
                    <select
                      value={roomVisibility}
                      onChange={(e) => {
                        const v = e.target.value as "public" | "private";
                        setRoomVisibility(v);
                        if (v === "public") setRoomPin("");
                      }}
                      className="h-10 w-full rounded-xl border border-[#DEC49E] bg-white px-3 text-xs font-bold text-[#240F19] focus:border-[#8E1E3B] focus:outline-none"
                    >
                      <option value="public">Public Room (Open)</option>
                      <option value="private">🔒 Private PIN Room</option>
                    </select>
                  </div>
                </div>

                {roomVisibility === "private" && (
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#8E1E3B]">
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
                      className="h-10 w-full rounded-xl border border-[#8E1E3B]/60 bg-white px-3.5 font-mono-tabular text-sm font-bold text-[#240F19] focus:border-[#8E1E3B] focus:outline-none"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 flex items-center gap-1 text-xs font-bold text-[#5C3A47]">
                      <Palette className="h-3.5 w-3.5 text-[#8E1E3B]" />
                      <span>Theme &amp; Cover Pic</span>
                    </label>
                    <select
                      value={roomTheme}
                      onChange={(e) => setRoomTheme(e.target.value as PartyRoomTheme)}
                      className="h-10 w-full rounded-xl border border-[#DEC49E] bg-white px-3 text-xs font-bold text-[#240F19] focus:border-[#8E1E3B] focus:outline-none"
                    >
                      {PARTY_ROOM_THEMES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.subtitle})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 flex items-center gap-1 text-xs font-bold text-[#5C3A47]">
                      <LayoutGrid className="h-3.5 w-3.5 text-[#8E1E3B]" />
                      <span>Stage Map Layout</span>
                    </label>
                    <select
                      value={roomMap}
                      onChange={(e) => setRoomMap(e.target.value as PartyRoomMap)}
                      className="h-10 w-full rounded-xl border border-[#DEC49E] bg-white px-3 text-xs font-bold text-[#240F19] focus:border-[#8E1E3B] focus:outline-none"
                    >
                      {PARTY_ROOM_MAPS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-[#5C3A47]">
                    Room Welcome Notice
                  </label>
                  <input
                    type="text"
                    maxLength={140}
                    value={roomNotice}
                    onChange={(e) => setRoomNotice(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#DEC49E] bg-white px-3 text-xs text-[#240F19] focus:border-[#8E1E3B] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={creatingRoom}
                  className="mt-2 h-11 w-full rounded-xl bg-gradient-to-r from-[#8E1E3B] via-[#B42A4E] to-[#C8923E] text-sm font-extrabold text-white shadow-lg hover:brightness-110 disabled:opacity-60"
                >
                  {creatingRoom
                    ? "Opening Crown Stage..."
                    : roomVisibility === "private"
                      ? "Go Live · Private PIN Room"
                      : "Go Live Directly"}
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
              className="w-full max-w-sm rounded-3xl border border-[#E2B257]/55 bg-[#1B0A12] p-5 text-white shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display flex items-center gap-2 text-base font-extrabold">
                  <Lock className="h-4 w-4 text-[#FDE047]" />
                  <span>Enter Room PIN</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setPinPromptRoom(null)}
                  className="rounded-lg p-1.5 text-amber-200 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1.5 text-xs text-amber-100/80">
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
                className="mt-4 h-12 w-full rounded-xl border border-white/20 bg-black/45 px-4 text-center font-mono-tabular text-lg font-extrabold tracking-widest text-white focus:border-[#FDE047] focus:outline-none"
              />
              <button
                type="submit"
                disabled={pinInput.length < 4}
                className="mt-4 h-11 w-full rounded-xl bg-gradient-to-r from-[#C8923E] to-[#E5B85C] text-sm font-extrabold text-[#1E0B0E] disabled:opacity-45"
              >
                Unlock &amp; Enter Room
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 4: LUXURY 3D USER PROFILE INSPECTION CARD                   */}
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
          const palette = getProfileCardPalette(isInspectedOfficial ? Math.max(50, lv.level) : lv.level);
          const genderGlyph =
            inspectedUser.gender === "female"
              ? "♀"
              : inspectedUser.gender === "male"
                ? "♂"
                : "✦";

          return (
            <motion.div
              key="inspected-user-card-modal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setInspectedUser(null);
                setInspectedSeat(null);
              }}
              className="fixed inset-0 z-[170] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
            >
              <motion.div
                initial={{ scale: 0.93, y: 16 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.93, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className={`max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl border-2 ${palette.cardBorder} bg-gradient-to-b from-[#230B15] via-[#17070F] to-[#0F050A] text-white ${palette.glowShadow}`}
              >
                {/* Rich Royal Profile Card Cover Header — Filigree Arch, Country, Tier Crest & Vehicle Preview */}
                {(() => {
                  const inspectedFrame = getPartyProfileFrame(
                    lv.level,
                    inspectedUser.equippedFrameId
                  );
                  const inspectedEntry = getPartyEntryBadge(
                    lv.level,
                    inspectedUser.equippedEntryBadgeId
                  );
                  const inspectedBubble = getPartyChatBubble(
                    lv.level,
                    inspectedUser.equippedChatBubbleId
                  );
                  return (
                    <div
                      className={`relative h-32 overflow-hidden bg-gradient-to-r ${palette.bannerGradient} px-5 pt-4 pb-10 sm:h-36`}
                    >
                      {/* Royal Filigree Palace Arch & Radial Luxury Spotlight */}
                      <svg
                        viewBox="0 0 420 140"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
                      >
                        <path
                          d="M0 125 Q105 40 210 125 T420 125"
                          fill="none"
                          stroke="#FDE68A"
                          strokeWidth="1.6"
                        />
                        <path
                          d="M24 135 Q130 22 210 82 T396 135"
                          fill="none"
                          stroke="#FFFFFF"
                          strokeOpacity="0.65"
                          strokeWidth="1.1"
                        />
                        <circle cx="330" cy="48" r="32" stroke="#FDE047" strokeOpacity="0.4" strokeWidth="1.2" fill="none" />
                        <circle cx="330" cy="48" r="20" stroke="#FDE047" strokeOpacity="0.55" strokeWidth="1" strokeDasharray="3 3" fill="none" />
                      </svg>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_22%,rgba(255,255,255,0.22),transparent_52%),radial-gradient(circle_at_84%_72%,rgba(254,240,138,0.26),transparent_55%)]"
                      />

                      <div className="relative z-10 flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          {isInspectedOfficial ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-[#FEF08A]/80 bg-black/50 px-2.5 py-1 text-[10px] font-black tracking-wide text-[#FEF08A] backdrop-blur-sm">
                              <Crown className="h-3 w-3" />
                              <span>OFFICIAL FOUNDER · 501001</span>
                            </span>
                          ) : isInspectedPlatformAdmin ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-indigo-300/65 bg-indigo-950/65 px-2.5 py-1 text-[10px] font-extrabold text-indigo-100 backdrop-blur-sm">
                              <ShieldCheck className="h-3 w-3" />
                              <span>PLATFORM ADMIN</span>
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1 text-[11px] font-extrabold text-[#FEF3C7] backdrop-blur-sm">
                              <span>{getCountryMeta(inspectedUser.country).flag}</span>
                              <span>{inspectedUser.country}</span>
                              <span aria-hidden="true" className="text-white/40">·</span>
                              <span className="text-[#FDE047]">{palette.tierName}</span>
                            </div>
                          )}
                          <p className="truncate text-[11px] font-bold text-white/90 drop-shadow-xs">
                            {inspectedFrame.name} · {inspectedBubble.gemEmoji} {inspectedBubble.name}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setInspectedUser(null);
                            setInspectedSeat(null);
                          }}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-black/40 text-white backdrop-blur-sm hover:bg-black/65"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      {/* Cover Right-Bottom Showcase: User's Entry Vehicle + Dome */}
                      <div className="pointer-events-none absolute right-5 bottom-2 flex items-center gap-2">
                        <div className="hidden text-right sm:block">
                          <p className="text-[10px] font-extrabold text-[#FEF08A]">
                            {inspectedEntry.vehicleName}
                          </p>
                          <p className="text-[9px] font-semibold text-white/80">
                            {inspectedEntry.domeLabel}
                          </p>
                        </div>
                        <PartyEntryVehicleArtwork
                          level={lv.level}
                          entryBadgeId={inspectedUser.equippedEntryBadgeId}
                          size="sm"
                        />
                      </div>
                    </div>
                  );
                })()}

                <div className="px-5 pb-5">
                  {/* Unclipped Level-Framed Portrait Avatar + 3D Level Emblem */}
                  <div className="relative z-20 -mt-12 flex items-end justify-between gap-3">
                    <div className="relative">
                      <PartyAvatar
                        dp={inspectedUser.dp}
                        name={inspectedUser.name}
                        level={lv.level}
                        frameId={inspectedUser.equippedFrameId}
                        showFrame
                        size="xl"
                      />
                      {inspectedUser.age !== null && (
                        <span className="font-mono-tabular absolute right-0 bottom-0 z-20 rounded-lg border border-white/25 bg-[#190910] px-1.5 py-0.5 text-[10px] font-extrabold text-amber-100 shadow-lg">
                          {genderGlyph} {inspectedUser.age}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-1 pb-0.5">
                      <PartyLevelBadge xp={safeXp} size="lg" />
                      {inspectedUser.liveRoomId && (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-300">
                          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                          <span>LIVE IN ROOM</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Verified Identity Block */}
                  <div className="mt-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-2xl leading-tight font-extrabold text-white">
                        {inspectedUser.name}
                      </h3>
                      {isInspectedOfficial && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-[#FEF08A] bg-gradient-to-r from-[#FDE047] to-[#D97706] px-2 py-0.5 text-[10px] font-black text-[#1E0B0E] shadow-sm">
                          <Crown className="h-3 w-3" />
                          <span>OFFICIAL PLATFORM ADMIN</span>
                        </span>
                      )}
                      {!isInspectedOfficial && isInspectedPlatformAdmin && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-indigo-300/60 bg-indigo-700/80 px-2 py-0.5 text-[10px] font-extrabold text-white">
                          <ShieldCheck className="h-3 w-3" />
                          <span>PLATFORM ADMIN</span>
                        </span>
                      )}
                      {inspectedUser.isFriendWithMe && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-300/55 bg-emerald-900/55 px-2 py-0.5 text-[10px] font-extrabold text-emerald-200">
                          <UserCheck className="h-3 w-3" />
                          <span>FRIEND</span>
                        </span>
                      )}
                      {activeRoom && inspectedUser.partyId === activeRoom.hostPartyId && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-[#FDE047]/55 bg-[#C8923E]/25 px-2 py-0.5 text-[10px] font-extrabold text-[#FDE047]">
                          <Crown className="h-3 w-3" />
                          <span>HOST</span>
                        </span>
                      )}
                      {activeRoom &&
                        inspectedUser.partyId !== activeRoom.hostPartyId &&
                        (activeRoom.roomAdmins || []).some(
                          (id) => id.toLowerCase() === inspectedUser.partyId.toLowerCase()
                        ) && (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-cyan-300/55 bg-cyan-900/55 px-2 py-0.5 text-[10px] font-extrabold text-cyan-200">
                            <ShieldCheck className="h-3 w-3" />
                            <span>ROOM ADMIN</span>
                          </span>
                        )}
                    </div>

                    {isInspectedOfficial && (
                      <div className="mt-2.5 rounded-2xl border border-[#FDE047]/60 bg-gradient-to-r from-[#3D1D06]/90 via-[#5C240E]/85 to-[#2D0E1B]/90 px-3.5 py-2.5 shadow-md">
                        <p className="flex items-center gap-1.5 text-[11px] font-black text-[#FEF08A]">
                          <Crown className="h-3.5 w-3.5 text-[#FDE047]" />
                          <span>Official TEAM PARTY Platform ID (501001)</span>
                        </p>
                        <p className="mt-0.5 text-[10px] font-semibold text-amber-100/90">
                          {inspectedUser.officialTitle ||
                            "All Platform Admin Powers Built-In · Permanently Protected Founder Account"}
                        </p>
                      </div>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-100/85">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(inspectedUser.partyId).catch(() => {});
                          onToast(`Copied ID ${inspectedUser.partyId}`);
                        }}
                        className="font-mono-tabular inline-flex items-center gap-1 font-extrabold text-[#FDE047] hover:underline"
                      >
                        <span>{inspectedUser.partyId}</span>
                        <Copy className="h-3 w-3" />
                      </button>
                      <span className="text-white/30">·</span>
                      <span className="capitalize">{inspectedUser.gender}</span>
                      <span className="text-white/30">·</span>
                      <span>
                        {getCountryMeta(inspectedUser.country).flag} {inspectedUser.country}
                      </span>
                    </div>

                    {inspectedUser.bio && (
                      <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
                        <p className="text-xs leading-relaxed text-amber-50/90">
                          &ldquo;{inspectedUser.bio}&rdquo;
                        </p>
                      </div>
                    )}

                    {/* Clean 4-Column Tabular Stats Strip (STRICT PRIVACY: Clickable ONLY on Own Profile!) */}
                    {(() => {
                      const isOwnProfileCard = Boolean(
                        profile && inspectedUser.partyId === profile.partyId
                      );
                      return (
                        <div className="mt-3.5">
                          <div className="grid grid-cols-4 divide-x divide-white/10 rounded-2xl border border-white/12 bg-black/40 py-2.5 text-center">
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
                                  className="rounded-l-2xl px-1.5 py-0.5 transition-colors hover:bg-white/10"
                                >
                                  <p className="font-mono-tabular text-base font-extrabold text-[#FDE047]">
                                    {(inspectedUser.friendsCount ?? myFriendsCount).toLocaleString(
                                      "en-IN"
                                    )}
                                  </p>
                                  <p className="text-[9px] font-bold tracking-wider text-amber-200/85 uppercase underline decoration-amber-400/40 underline-offset-2 sm:text-[10px]">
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
                                  className="px-1.5 py-0.5 transition-colors hover:bg-white/10"
                                >
                                  <p className="font-mono-tabular text-base font-extrabold text-white">
                                    {(inspectedUser.followersCount ?? 0).toLocaleString("en-IN")}
                                  </p>
                                  <p className="text-[9px] font-bold tracking-wider text-amber-200/80 uppercase underline decoration-amber-400/40 underline-offset-2 sm:text-[10px]">
                                    Followers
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
                                  className="px-1.5 py-0.5 transition-colors hover:bg-white/10"
                                >
                                  <p className="font-mono-tabular text-base font-extrabold text-white">
                                    {(inspectedUser.followingCount ?? 0).toLocaleString("en-IN")}
                                  </p>
                                  <p className="text-[9px] font-bold tracking-wider text-amber-200/80 uppercase underline decoration-amber-400/40 underline-offset-2 sm:text-[10px]">
                                    Following
                                  </p>
                                </button>
                              </>
                            ) : (
                              <>
                                <div className="px-1.5 py-0.5">
                                  <p className="font-mono-tabular text-base font-extrabold text-[#FDE047]">
                                    {(inspectedUser.friendsCount ?? 0).toLocaleString("en-IN")}
                                  </p>
                                  <p className="text-[9px] font-bold tracking-wider text-amber-200/65 uppercase sm:text-[10px]">
                                    Friends
                                  </p>
                                </div>
                                <div className="px-1.5 py-0.5">
                                  <p className="font-mono-tabular text-base font-extrabold text-white">
                                    {(inspectedUser.followersCount ?? 0).toLocaleString("en-IN")}
                                  </p>
                                  <p className="text-[9px] font-bold tracking-wider text-amber-200/65 uppercase sm:text-[10px]">
                                    Followers
                                  </p>
                                </div>
                                <div className="px-1.5 py-0.5">
                                  <p className="font-mono-tabular text-base font-extrabold text-white">
                                    {(inspectedUser.followingCount ?? 0).toLocaleString("en-IN")}
                                  </p>
                                  <p className="text-[9px] font-bold tracking-wider text-amber-200/65 uppercase sm:text-[10px]">
                                    Following
                                  </p>
                                </div>
                              </>
                            )}
                            <div className="px-1.5 py-0.5">
                              <p className="font-mono-tabular text-sm font-extrabold text-rose-300 sm:text-base">
                                {formatWatchDuration(inspectedUser.liveMinutesTotal || 0)}
                              </p>
                              <p className="text-[9px] font-bold tracking-wider text-amber-200/70 uppercase sm:text-[10px]">
                                Live · {formatWatchDuration(inspectedUser.watchMinutesTotal)} Watch
                              </p>
                            </div>
                          </div>
                          {!isOwnProfileCard && (
                            <p className="mt-1.5 flex items-center justify-center gap-1 text-[10px] font-semibold text-amber-200/60">
                              <Lock className="h-2.5 w-2.5" />
                              <span>Followers, Following &amp; Friends lists are private</span>
                            </p>
                          )}
                        </div>
                      );
                    })()}

                    {/* Metallic XP Progression Bar */}
                    <div className="mt-3 rounded-2xl border border-white/10 bg-black/35 p-3">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className={palette.accentText}>
                          Level {lv.level} · {lv.tierTitle}
                        </span>
                        <span className="font-mono-tabular text-amber-100/85">
                          {safeXp.toLocaleString("en-IN")} /{" "}
                          {lv.nextLevelXp.toLocaleString("en-IN")} XP
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${palette.xpBarGradient}`}
                          style={{ width: `${lv.progressPercent}%` }}
                        />
                      </div>
                    </div>

                  {/* Follow / Follow Back / Friends + Host Invite to Seat */}
                  {profile && inspectedUser.partyId !== profile.partyId && (
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={followBusyId === inspectedUser.partyId}
                        onClick={() =>
                          void handleToggleFollow(
                            inspectedUser.partyId,
                            Boolean(inspectedUser.isFollowingByMe)
                          )
                        }
                        className={`flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-xs font-extrabold transition-colors disabled:opacity-60 ${
                          inspectedUser.isFriendWithMe
                            ? "border border-emerald-400/55 bg-emerald-950/65 text-emerald-200 hover:bg-emerald-900/70"
                            : inspectedUser.isFollowingByMe
                              ? "border border-[#E2B257]/50 bg-white/10 text-[#FDE68A] hover:bg-white/15"
                              : "bg-gradient-to-r from-[#9F1239] to-[#C8923E] text-white shadow-md hover:brightness-110"
                        }`}
                      >
                        {inspectedUser.isFriendWithMe ? (
                          <UserCheck className="h-4 w-4 text-emerald-300" />
                        ) : (
                          <Heart
                            className={`h-4 w-4 ${
                              inspectedUser.isFollowingByMe ? "fill-[#FDE047] text-[#FDE047]" : ""
                            }`}
                          />
                        )}
                        <span>
                          {inspectedUser.isFriendWithMe
                            ? "Friends"
                            : inspectedUser.isFollowingByMe
                              ? "Following"
                              : inspectedUser.followsMe
                                ? "Follow Back (Friend)"
                                : "Follow"}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const target = inspectedUser;
                          setInspectedUser(null);
                          setInspectedSeat(null);
                          void handleOpenPmWithUser(target.partyId, target);
                        }}
                        className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-950/70 text-xs font-extrabold text-sky-200 transition-colors hover:bg-sky-900/80"
                      >
                        <MessageCircle className="h-4 w-4 text-sky-300" />
                        <span>PM</span>
                      </button>

                      {amIHost &&
                        activeRoom &&
                        !activeRoom.seats.some(
                          (s) => s.occupantPartyId === inspectedUser.partyId
                        ) && (
                          <button
                            type="button"
                            onClick={() => {
                              handleInviteUserToSeat(inspectedUser.partyId);
                              setInspectedUser(null);
                              setInspectedSeat(null);
                            }}
                            className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#C8923E] to-[#E5B85C] text-xs font-extrabold text-[#1E0B0E] shadow-md hover:brightness-105"
                          >
                            <UserPlus className="h-4 w-4" />
                            <span>Invite Seat</span>
                          </button>
                        )}
                    </div>
                  )}

                  {/* Quick Seat-to-Seat Custom Team Party Reaction Strip */}
                  {activeRoom &&
                    profile &&
                    inspectedUser.partyId !== profile.partyId &&
                    (() => {
                      const targetSeatOnStage =
                        inspectedSeat ||
                        activeRoom.seats.find(
                          (s) => s.occupantPartyId === inspectedUser.partyId
                        ) ||
                        null;
                      if (!targetSeatOnStage) return null;
                      const quickReactions = PARTY_SEAT_REACTIONS.filter((rx) =>
                        (
                          [
                            "flying-kiss",
                            "hii-wave",
                            "hello-salute",
                            "dil-love",
                            "royal-rose",
                            "crown-salute",
                          ] as const
                        ).includes(rx.id as never)
                      );
                      const firstName = inspectedUser.name.split(" ")[0] || inspectedUser.name;
                      return (
                        <div className="mt-3 rounded-2xl border border-[#FDE047]/30 bg-gradient-to-r from-[#2D0E1B]/90 via-[#1E0913]/90 to-[#2A140B]/90 p-2.5">
                          <div className="flex items-center justify-between gap-2 px-1">
                            <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#FDE047]">
                              <Sparkles className="h-3.5 w-3.5" />
                              <span>Throw Effect to {firstName}&apos;s DP (Seat #{targetSeatOnStage.seatIndex})</span>
                            </p>
                          </div>
                          <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                            {quickReactions.map((rx) => (
                              <button
                                key={rx.id}
                                type="button"
                                onClick={() => {
                                  sendWsMessage({
                                    type: "reaction_send",
                                    roomId: activeRoom.roomId,
                                    reactionId: rx.id,
                                    targetSeatIndex: targetSeatOnStage.seatIndex,
                                  });
                                  onToast(`Threw ${rx.label} to ${firstName}'s DP!`);
                                  setInspectedUser(null);
                                  setInspectedSeat(null);
                                }}
                                className="flex flex-col items-center justify-center gap-1 rounded-xl border border-white/12 bg-white/[0.06] px-1.5 py-1.5 text-center transition-all hover:scale-[1.04] hover:border-[#FDE047]/65 hover:bg-white/12 active:scale-95"
                              >
                                <PartyReactionGraphic reactionId={rx.id} size="xs" />
                                <span className="truncate text-[9px] font-bold text-amber-100">
                                  {rx.shortTag}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                  {/* Host: Promote / Demote Room Admin Button */}
                  {amIHost &&
                    activeRoom &&
                    profile &&
                    inspectedUser.partyId !== profile.partyId &&
                    (() => {
                      const targetIsAdmin = (activeRoom.roomAdmins || []).includes(
                        inspectedUser.partyId
                      );
                      return (
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleRoomAdmin(inspectedUser.partyId, !targetIsAdmin)
                          }
                          className={`mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-xl border text-xs font-extrabold transition-colors ${
                            targetIsAdmin
                              ? "border-cyan-400/55 bg-cyan-950/65 text-cyan-200 hover:bg-cyan-900/70"
                              : "border-cyan-300/35 bg-white/8 text-cyan-200 hover:bg-cyan-950/50"
                          }`}
                        >
                          <ShieldCheck className="h-4 w-4" />
                          <span>
                            {targetIsAdmin
                              ? "Remove Room Admin Role"
                              : "Make Room Admin (Can Kick/Mute Lower Levels)"}
                          </span>
                        </button>
                      );
                    })()}

                  {/* Join Live Room button if searching from Lobby */}
                  {!activeRoom && inspectedUser.liveRoomId && !inspectedUser.isBlacklistedByMe && (
                    <button
                      type="button"
                      onClick={() => {
                        const rid = inspectedUser.liveRoomId!;
                        const locked = Boolean(inspectedUser.liveRoomLocked);
                        const title = inspectedUser.liveRoomTitle || `${inspectedUser.name}'s Room`;
                        setInspectedUser(null);
                        handleJoinRoom(rid, locked, title);
                      }}
                      className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-xs font-extrabold text-white shadow-md"
                    >
                      <Crown className="h-4 w-4 text-[#FDE047]" />
                      <span>Join {inspectedUser.liveRoomTitle || "Live Room"}</span>
                    </button>
                  )}

                  {/* Host & Room Admin Moderation Controls (Strict Level Hierarchy Enforced!) */}
                  {(amIHost || amIRoomAdmin) &&
                    profile &&
                    activeRoom &&
                    inspectedUser.partyId !== profile.partyId &&
                    inspectedUser.partyId !== activeRoom.hostPartyId &&
                    (() => {
                      const modCheck = canIModerateUser(inspectedUser.partyId, lv.level);
                      const liveSeat =
                        inspectedSeat ||
                        activeRoom.seats.find(
                          (s) => s.occupantPartyId === inspectedUser.partyId
                        ) ||
                        null;
                      return (
                        <div className="mt-3 space-y-2 rounded-2xl border border-[#E2B257]/30 bg-black/40 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#FDE047]">
                              <Shield className="h-3.5 w-3.5" />
                              <span>
                                {amIHost ? "Host Room Controls" : "Room Admin Controls"}
                              </span>
                            </p>
                            {amIRoomAdmin && (
                              <span className="font-mono-tabular text-[10px] font-bold text-cyan-200/85">
                                You Lv.{myLevelMeta.level} vs Lv.{lv.level}
                              </span>
                            )}
                          </div>

                          {!modCheck.allowed ? (
                            <p className="rounded-xl border border-amber-400/30 bg-amber-950/40 px-2.5 py-2 text-[11px] font-semibold text-amber-200">
                              🛡️ Level Guard: {modCheck.reason || "Higher level required to moderate this user."}
                            </p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {liveSeat && liveSeat.seatIndex > 0 && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      sendWsMessage({
                                        type: "host_seat_action",
                                        roomId: activeRoom.roomId,
                                        seatIndex: liveSeat.seatIndex,
                                        action: liveSeat.isMutedByHost ? "unmute" : "mute",
                                      });
                                      onToast(
                                        liveSeat.isMutedByHost
                                          ? "Seat mic unmuted"
                                          : "Seat mic muted"
                                      );
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-amber-100 hover:bg-white/20"
                                  >
                                    {liveSeat.isMutedByHost ? (
                                      <Mic className="h-3 w-3" />
                                    ) : (
                                      <MicOff className="h-3 w-3" />
                                    )}
                                    <span>
                                      {liveSeat.isMutedByHost ? "Unmute Mic" : "Mute Mic"}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      sendWsMessage({
                                        type: "host_seat_action",
                                        roomId: activeRoom.roomId,
                                        seatIndex: liveSeat.seatIndex,
                                        action: "kick",
                                      });
                                      setInspectedUser(null);
                                      setInspectedSeat(null);
                                      onToast("Removed user from Crown Seat");
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg bg-rose-700/80 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700"
                                  >
                                    <UserMinus className="h-3 w-3" />
                                    <span>Remove Seat</span>
                                  </button>
                                </>
                              )}

                              {(["10m", "1h", "24h", "unmute"] as const).map((dur) => (
                                <button
                                  key={dur}
                                  type="button"
                                  onClick={() => {
                                    sendWsMessage({
                                      type: "host_mute_comment",
                                      roomId: activeRoom.roomId,
                                      targetPartyId: inspectedUser.partyId,
                                      duration: dur,
                                    });
                                    onToast(
                                      dur === "unmute"
                                        ? `Unmuted ${inspectedUser.name} in room chat`
                                        : `Muted ${inspectedUser.name} from commenting (${dur})`
                                    );
                                  }}
                                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                                    dur === "unmute"
                                      ? "bg-emerald-700/80 text-white"
                                      : "bg-amber-600/30 text-amber-200 hover:bg-amber-600/45"
                                  }`}
                                >
                                  <MessageSquareOff className="h-3 w-3" />
                                  <span>{dur === "unmute" ? "Unmute Chat" : `Mute ${dur}`}</span>
                                </button>
                              ))}

                              <button
                                type="button"
                                onClick={() => {
                                  handleKickFromRoom(inspectedUser.partyId);
                                  setInspectedUser(null);
                                  setInspectedSeat(null);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-rose-500"
                              >
                                <UserX className="h-3 w-3" />
                                <span>Kick from Room</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                  {/* User-to-User Blacklist & Account Report Actions */}
                  {profile && inspectedUser.partyId !== profile.partyId && (
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <button
                        type="button"
                        onClick={() =>
                          void handleToggleBlacklist(
                            inspectedUser.partyId,
                            Boolean(inspectedUser.isBlacklistedByMe)
                          )
                        }
                        className={`flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-xs font-extrabold transition-colors ${
                          inspectedUser.isBlacklistedByMe
                            ? "bg-emerald-700 text-white hover:bg-emerald-600"
                            : "border border-rose-400/45 bg-rose-950/70 text-rose-200 hover:bg-rose-900"
                        }`}
                      >
                        {inspectedUser.isBlacklistedByMe ? (
                          <>
                            <UserCheck className="h-4 w-4" />
                            <span>Remove Blacklist</span>
                          </>
                        ) : (
                          <>
                            <Ban className="h-4 w-4" />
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
                          setInspectedUser(null);
                          setInspectedSeat(null);
                          openReportAccountModal(target);
                        }}
                        className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-amber-950/60 text-xs font-extrabold text-[#FDE68A] transition-colors hover:bg-amber-900/75"
                      >
                        <Flag className="h-4 w-4" />
                        <span>Report Account</span>
                      </button>
                    </div>
                  )}
                  {/* Subtle TEAM PARTY Card Footer Watermark */}
                  <p className="mt-4 text-center font-mono-tabular text-[9px] font-bold tracking-[0.2em] text-[#E2B257]/50 uppercase">
                    © 2026 TEAM PARTY ·{" "}
                    {getPartyProfileFrame(lv.level, inspectedUser.equippedFrameId).name}
                  </p>
                </div>
              </div>
              </motion.div>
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
              className="max-h-[82dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#E2B257]/45 bg-[#1B0A12] p-5 text-white shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display flex items-center gap-2 text-base font-extrabold">
                  <Ban className="h-4 w-4 text-rose-400" />
                  <span>Blacklisted Users ({blacklistedUsers.length})</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowBlacklistModal(false)}
                  className="rounded-lg p-1.5 text-amber-200 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-xs text-amber-100/75">
                Blacklisted users cannot see your Party Rooms or enter them.
              </p>

              <div className="mt-4 space-y-2">
                {blacklistedUsers.length === 0 ? (
                  <p className="py-6 text-center text-xs text-amber-200/65">
                    Your Blacklist is currently empty.
                  </p>
                ) : (
                  blacklistedUsers.map((u) => (
                    <div
                      key={u.partyId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/6 p-3"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <PartyAvatar dp={u.dp} name={u.name} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold">{u.name}</p>
                          <p className="font-mono-tabular text-[11px] text-amber-200/75">
                            {u.partyId}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleBlacklist(u.partyId, true)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-600"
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
      {/* MODAL 5B: HOST EMPTY SEAT '+' ACTION SHEET (JOIN / INVITE / LOCK) */}
      {/* ================================================================= */}
      <AnimatePresence>
        {activeHostSeatMenu && activeRoom && amIHost && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setHostSeatMenuTarget(null)}
            className="fixed inset-0 z-[165] flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center"
          >
            <motion.div
              initial={{ scale: 0.95, y: 14 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm overflow-hidden rounded-3xl border border-[#E2B257]/55 bg-[#1B0A12] text-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#2D0E1B] to-[#5E162F] px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <Crown className="h-4 w-4 text-[#FDE047]" />
                  <h3 className="font-display text-sm font-extrabold">
                    Crown Seat #{activeHostSeatMenu.seatIndex}
                  </h3>
                  <span className="text-[11px] font-bold text-amber-200/80">
                    ({activeHostSeatMenu.isLocked ? "Locked" : "Open"})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setHostSeatMenuTarget(null)}
                  className="rounded-lg p-1 text-amber-200 hover:bg-white/10"
                  aria-label="Close seat options"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-2.5 p-4">
                <button
                  type="button"
                  onClick={() => {
                    const idx = activeHostSeatMenu.seatIndex;
                    setHostSeatMenuTarget(null);
                    void handleTakeSeat(idx);
                  }}
                  className="flex min-h-[46px] w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-[#C8923E] to-[#E5B85C] px-4 text-left text-xs font-extrabold text-[#1E0B0E] shadow-md hover:brightness-105"
                >
                  <Crown className="h-4 w-4 shrink-0" />
                  <span>Join This Seat Myself</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const idx = activeHostSeatMenu.seatIndex;
                    setHostSeatMenuTarget(null);
                    setInviteSeatTarget(idx);
                    setShowInviteModal(true);
                  }}
                  className="flex min-h-[46px] w-full items-center gap-3 rounded-2xl border border-[#E2B257]/40 bg-white/8 px-4 text-left text-xs font-extrabold text-[#FDE047] hover:bg-white/15"
                >
                  <UserPlus className="h-4 w-4 shrink-0" />
                  <span>Invite Audience to Seat #{activeHostSeatMenu.seatIndex}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const idx = activeHostSeatMenu.seatIndex;
                    const nextAction = activeHostSeatMenu.isLocked ? "unlock" : "lock";
                    setHostSeatMenuTarget(null);
                    sendWsMessage({
                      type: "host_seat_action",
                      roomId: activeRoom.roomId,
                      seatIndex: idx,
                      action: nextAction,
                    });
                  }}
                  className={`flex min-h-[46px] w-full items-center gap-3 rounded-2xl border px-4 text-left text-xs font-extrabold transition-colors ${
                    activeHostSeatMenu.isLocked
                      ? "border-emerald-400/45 bg-emerald-950/55 text-emerald-200 hover:bg-emerald-900/60"
                      : "border-rose-400/45 bg-rose-950/55 text-rose-200 hover:bg-rose-900/60"
                  }`}
                >
                  {activeHostSeatMenu.isLocked ? (
                    <Unlock className="h-4 w-4 shrink-0" />
                  ) : (
                    <Lock className="h-4 w-4 shrink-0" />
                  )}
                  <span>
                    {activeHostSeatMenu.isLocked
                      ? "Unlock Seat (Make Open)"
                      : "Lock Seat (Invite-Only)"}
                  </span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 6: LIVE ROOM VIEWERS LIST                                   */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showViewersModal && activeRoom && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowViewersModal(false)}
            className="fixed inset-0 z-[165] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[82dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#E2B257]/45 bg-[#1B0A12] p-5 text-white shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display flex items-center gap-2 text-base font-extrabold">
                  <Users className="h-4 w-4 text-[#FDE047]" />
                  <span>Room Audience ({activeRoom.viewers.length})</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowViewersModal(false)}
                  className="rounded-lg p-1.5 text-amber-200 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {activeRoom.viewers.map((v) => {
                  const isAlreadySeated = activeRoom.seats.some(
                    (s) => s.occupantPartyId === v.partyId
                  );
                  const isRoomAdmin = (activeRoom.roomAdmins || []).includes(v.partyId);
                  return (
                    <div
                      key={v.partyId}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/6 p-2.5 hover:bg-white/10"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setShowViewersModal(false);
                          void handleInspectUser(v.partyId, v);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <PartyAvatar dp={v.dp} name={v.name} size="sm" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-xs font-extrabold text-white">{v.name}</p>
                            <PartyLevelBadge level={v.level} size="xs" />
                            {isRoomAdmin && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-cyan-900/70 px-1.5 py-0.5 text-[9px] font-extrabold text-cyan-200">
                                <ShieldCheck className="h-2.5 w-2.5" />
                                ADMIN
                              </span>
                            )}
                          </div>
                          <p className="font-mono-tabular text-[10px] text-amber-200/75">
                            {v.partyId} · {getCountryMeta(v.country).flag} {v.country}
                            {v.age !== null ? ` · ${v.age}y` : ""}
                          </p>
                        </div>
                      </button>

                      {v.partyId === activeRoom.hostPartyId ? (
                        <Crown className="h-4 w-4 shrink-0 text-[#FDE047]" />
                      ) : amIHost && !isAlreadySeated ? (
                        <button
                          type="button"
                          onClick={() => handleInviteUserToSeat(v.partyId)}
                          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-gradient-to-r from-[#C8923E] to-[#E5B85C] px-2.5 text-[11px] font-extrabold text-[#1E0B0E] hover:brightness-105"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          <span>Invite</span>
                        </button>
                      ) : isAlreadySeated ? (
                        <span className="shrink-0 text-[10px] font-bold text-emerald-300">
                          On Seat
                        </span>
                      ) : null}
                    </div>
                  );
                })}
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
              className="max-h-[84dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#E2B257]/50 bg-[#1B0A12] p-5 text-white shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display flex items-center gap-2 text-base font-extrabold">
                  {notifDrawerTab === "system" ? (
                    <Megaphone className="h-4 w-4 text-[#FDE047]" />
                  ) : (
                    <BellRing className="h-4 w-4 text-[#FDE047]" />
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
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-400/40 bg-rose-950/60 px-2.5 text-[11px] font-extrabold text-rose-200 hover:bg-rose-900/75"
                      title="Clear all notifications"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Clear All</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowNotifModal(false)}
                    className="rounded-lg p-1.5 text-amber-200 hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Tabs: System Messages (Admin) vs Activity & Invites */}
              <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-black/35 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setNotifDrawerTab("system");
                    markAllSystemMessagesRead();
                  }}
                  className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-extrabold transition-colors ${
                    notifDrawerTab === "system"
                      ? "bg-gradient-to-r from-[#C8923E] to-[#E5B85C] text-[#1E0B0E]"
                      : "text-amber-100/80 hover:bg-white/5"
                  }`}
                >
                  <Megaphone className="h-3.5 w-3.5" />
                  <span>System Messages</span>
                  {systemMessages.length > 0 && (
                    <span className="font-mono-tabular rounded-full bg-black/20 px-1.5 py-0.5 text-[10px]">
                      {systemMessages.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setNotifDrawerTab("activity")}
                  className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-extrabold transition-colors ${
                    notifDrawerTab === "activity"
                      ? "bg-gradient-to-r from-[#C8923E] to-[#E5B85C] text-[#1E0B0E]"
                      : "text-amber-100/80 hover:bg-white/5"
                  }`}
                >
                  <Bell className="h-3.5 w-3.5" />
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
                    <div className="rounded-2xl border border-white/10 bg-white/5 py-8 text-center text-xs text-amber-200/70">
                      No active System Messages from Admin right now.
                    </div>
                  ) : (
                    systemMessages.map((sm) => (
                      <div
                        key={sm.id}
                        className={`rounded-2xl border p-3.5 ${
                          sm.priority === "urgent"
                            ? "border-rose-400/55 bg-rose-950/50"
                            : sm.priority === "important"
                              ? "border-[#E2B257]/55 bg-[#2B121D]"
                              : "border-white/12 bg-white/6"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[9px] font-extrabold uppercase ${
                                sm.priority === "urgent"
                                  ? "bg-rose-600 text-white"
                                  : sm.priority === "important"
                                    ? "bg-[#FDE047] text-[#1E0B0E]"
                                    : "bg-white/15 text-amber-100"
                              }`}
                            >
                              {sm.priority === "urgent"
                                ? "Urgent"
                                : sm.priority === "important"
                                  ? "Important"
                                  : "System"}
                            </span>
                            <span className="text-xs font-extrabold text-white">
                              {sm.title}
                            </span>
                          </div>
                          <span className="font-mono-tabular text-[10px] text-amber-200/65">
                            {new Date(sm.createdAtIso).toLocaleDateString()}{" "}
                            {new Date(sm.createdAtIso).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-amber-100/95">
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
                    <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-[#E2B257]/35 bg-[#2A111A] p-3">
                      <p className="text-[11px] font-medium text-amber-100">
                        Enable instant browser alerts for new Followers &amp; Crown Seat Invites.
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          void handleRequestBrowserNotifications({ openModalIfBlocked: true })
                        }
                        className="shrink-0 rounded-xl bg-gradient-to-r from-[#C8923E] to-[#E5B85C] px-3 py-1.5 text-[11px] font-extrabold text-[#1E0B0E]"
                      >
                        Allow
                      </button>
                    </div>
                  )}

                  <div className="mt-3 space-y-2">
                    {notifications.length === 0 ? (
                      <p className="py-8 text-center text-xs text-amber-200/65">
                        No notifications yet. Follow creators or join rooms to receive live updates!
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`flex items-start gap-2.5 rounded-xl border p-2.5 ${
                            n.read
                              ? "border-white/10 bg-white/5"
                              : "border-[#E2B257]/45 bg-[#2B121D]"
                          }`}
                        >
                          <PartyAvatar dp={n.fromDp} name={n.fromName} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <span className="truncate text-xs font-extrabold text-white">
                                  {n.fromName}
                                </span>
                                <PartyLevelBadge level={n.fromLevel} size="xs" />
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleClearNotifications(n.id)}
                                aria-label="Clear notification"
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-amber-200/60 hover:bg-white/10 hover:text-white"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <p className="mt-0.5 text-xs leading-snug text-amber-100/90">
                              {n.message}
                            </p>
                            <div className="mt-1.5 flex items-center justify-between gap-2">
                              <span className="text-[10px] text-amber-200/60">
                                {new Date(n.createdAtIso).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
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
      {/* MODAL 8: HOST INVITE AUDIENCE TO CROWN SEAT & DIRECT LINK         */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showInviteModal && activeRoom && amIHost && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowInviteModal(false)}
            className="fixed inset-0 z-[175] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[84dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#E2B257]/55 bg-[#1B0A12] p-5 text-white shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display flex items-center gap-2 text-base font-extrabold">
                  <UserPlus className="h-4 w-4 text-[#FDE047]" />
                  <span>Invite Audience to Crown Seat</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="rounded-lg p-1.5 text-amber-200 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* All-Seats Lock / Unlock Control + Target Seat Picker */}
              <div className="mt-3 rounded-2xl border border-[#E2B257]/35 bg-black/45 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-extrabold text-[#FDE68A]">
                      Crown Seat Lock Control
                    </p>
                    <p className="text-[10px] text-amber-100/75">
                      {allSeatsLocked
                        ? "All seats locked — only Host-invited guests can sit."
                        : "Lock all 8 seats at once; Host invites still work while locked."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleLockAllSeats(!allSeatsLocked)}
                    className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-xl px-3 text-[11px] font-extrabold ${
                      allSeatsLocked
                        ? "bg-emerald-600 text-white hover:bg-emerald-500"
                        : "bg-rose-700 text-white hover:bg-rose-600"
                    }`}
                  >
                    {allSeatsLocked ? (
                      <Unlock className="h-3.5 w-3.5" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )}
                    <span>{allSeatsLocked ? "Unlock All" : "Lock All"}</span>
                  </button>
                </div>

                {/* Specific Seat Target Picker (Works on Locked Seats Too!) */}
                <div className="mt-2.5">
                  <p className="mb-1.5 text-[10px] font-bold text-amber-200/80">
                    Target Seat for Invite (even if 🔒 locked):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInviteSeatTarget(undefined)}
                      className={`h-7 rounded-lg px-2.5 text-[10px] font-extrabold ${
                        inviteSeatTarget === undefined
                          ? "bg-[#FDE047] text-[#1E0B0E]"
                          : "border border-white/15 bg-white/8 text-amber-100 hover:bg-white/15"
                      }`}
                    >
                      Auto
                    </button>
                    {activeRoom.seats.slice(1, 9).map((s) => {
                      const occupied = Boolean(s.occupantPartyId);
                      const selected = inviteSeatTarget === s.seatIndex;
                      return (
                        <button
                          key={s.seatIndex}
                          type="button"
                          disabled={occupied}
                          onClick={() => setInviteSeatTarget(s.seatIndex)}
                          className={`h-7 rounded-lg px-2 text-[10px] font-extrabold disabled:cursor-not-allowed disabled:opacity-35 ${
                            selected
                              ? "bg-[#FDE047] text-[#1E0B0E]"
                              : "border border-white/15 bg-white/8 text-amber-100 hover:bg-white/15"
                          }`}
                        >
                          {s.isLocked ? "🔒" : ""}#{s.seatIndex}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Direct Invite Link Box */}
              <div className="mt-3 rounded-2xl border border-[#E2B257]/35 bg-black/45 p-3">
                <p className="text-[11px] font-bold text-[#FDE68A]">
                  Direct Room Invite Link
                </p>
                <p className="mt-0.5 text-[11px] text-amber-100/75">
                  Send this link on WhatsApp/Telegram to invite friends directly into your live room (+
                  {PARTY_XP_REWARDS.SHARE_ROOM} XP).
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyInviteLinkOnly()}
                    className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 text-xs font-extrabold text-white hover:bg-white/15"
                  >
                    <Link2 className="h-3.5 w-3.5 text-[#FDE047]" />
                    <span>Copy Link</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShareActiveRoom()}
                    className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#C8923E] to-[#E5B85C] text-xs font-extrabold text-[#1E0B0E] hover:brightness-105"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Share Room</span>
                  </button>
                </div>
              </div>

              {/* Live Room Audience List with 1-Tap Seat Invite */}
              <div className="mt-4">
                <p className="text-xs font-extrabold text-amber-100">
                  Audience in Room ({unseatedViewers.length})
                </p>
                <p className="mt-0.5 text-[11px] text-amber-200/70">
                  Tap Invite to send an instant Accept / Reject Crown Seat popup
                  {inviteSeatTarget ? ` for Seat #${inviteSeatTarget}` : ""}.
                </p>
                <div className="mt-2.5 space-y-2">
                  {unseatedViewers.length === 0 ? (
                    <p className="rounded-xl border border-white/10 bg-white/5 py-6 text-center text-xs text-amber-200/65">
                      No unseated audience members right now. Share your room link above to bring
                      guests in!
                    </p>
                  ) : (
                    unseatedViewers.map((v) => (
                      <div
                        key={v.partyId}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/6 p-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <PartyAvatar dp={v.dp} name={v.name} size="sm" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-xs font-extrabold text-white">
                                {v.name}
                              </p>
                              <PartyLevelBadge level={v.level} size="xs" />
                            </div>
                            <p className="font-mono-tabular text-[10px] text-amber-200/75">
                              {v.partyId} · {getCountryMeta(v.country).flag}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleInviteUserToSeat(v.partyId, inviteSeatTarget)}
                          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-[#9F1239] to-[#C8923E] px-3 text-xs font-extrabold text-white shadow-sm hover:brightness-110"
                        >
                          <Crown className="h-3.5 w-3.5 text-[#FDE047]" />
                          <span>
                            {inviteSeatTarget ? `Invite #${inviteSeatTarget}` : "Invite Seat"}
                          </span>
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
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
              className="w-full max-w-sm overflow-hidden rounded-3xl border-2 border-[#FDE047]/70 bg-gradient-to-b from-[#2E0F1D] to-[#14060C] p-5 text-center text-white shadow-[0_0_50px_rgba(251,191,36,0.28)]"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FDE047]/50 bg-[#C8923E]/25">
                <Crown className="h-6 w-6 text-[#FDE047]" />
              </div>

              <h3 className="font-display mt-3 text-lg font-extrabold text-white">
                Crown Seat Invitation!
              </h3>

              <div className="mt-3 flex items-center justify-center gap-2.5 rounded-2xl border border-white/10 bg-black/40 p-3 text-left">
                <PartyAvatar
                  dp={pendingSeatInvite.fromDp}
                  name={pendingSeatInvite.fromName}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-extrabold text-white">
                      {pendingSeatInvite.fromName}
                    </p>
                    <PartyLevelBadge level={pendingSeatInvite.fromLevel} size="xs" />
                  </div>
                  <p className="mt-0.5 text-xs text-amber-100/85">
                    Invited you to <strong className="text-[#FDE047]">Crown Seat #{pendingSeatInvite.seatIndex}</strong>
                  </p>
                  <p className="truncate text-[11px] text-amber-200/70">
                    Room: {pendingSeatInvite.roomTitle}
                  </p>
                </div>
              </div>

              <p className="font-mono-tabular mt-2.5 text-[11px] font-bold text-amber-300">
                Expires in {inviteCountdownSec}s
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleRespondSeatInvite(false)}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-rose-400/45 bg-rose-950/75 text-xs font-extrabold text-rose-200 hover:bg-rose-900"
                >
                  <XCircle className="h-4 w-4" />
                  <span>Reject</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleRespondSeatInvite(true)}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 text-xs font-extrabold text-white shadow-lg hover:brightness-110"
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
              className="w-full max-w-sm overflow-hidden rounded-3xl border-2 border-[#FDE047]/65 bg-gradient-to-b from-[#2C0E1B] to-[#13060C] p-5 text-center text-white shadow-[0_0_50px_rgba(251,191,36,0.25)]"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#FDE047]/50 bg-gradient-to-br from-[#9F1239] to-[#B45309] shadow-lg">
                {permissionPromptModal.kind === "mic" ? (
                  <Mic className="h-7 w-7 text-[#FDE047]" />
                ) : (
                  <BellRing className="h-7 w-7 text-[#FDE047]" />
                )}
              </div>

              <h3 className="font-display mt-3.5 text-lg font-extrabold text-white">
                {permissionPromptModal.kind === "mic"
                  ? permissionPromptModal.micReason === "iframe_blocked"
                    ? "Open Direct Tab for Live Mic"
                    : "Allow Microphone Access"
                  : "Allow Live Notifications"}
              </h3>

              <p className="mt-1.5 text-xs leading-relaxed text-amber-100/85">
                {permissionPromptModal.kind === "mic"
                  ? permissionPromptModal.reason ||
                    "Grant Microphone access right now to talk live on Crown Seats."
                  : "Enable Notifications right now to get instant Follow, Room Live, and Crown Seat Invite alerts."}
              </p>

              {permissionPromptModal.kind === "mic" &&
                permissionPromptModal.micReason === "denied" && (
                  <div className="mt-2.5 space-y-1.5 rounded-xl border border-amber-400/35 bg-black/45 px-3 py-2.5 text-left text-[11px] leading-relaxed text-amber-100/90">
                    <p className="font-bold text-[#FDE047]">
                      Chrome paused the Allow popup for this site:
                    </p>
                    <p>
                      1. Tap the address-bar icon → <strong>Permissions</strong> → tap{" "}
                      <strong className="text-[#FDE047]">Reset permissions</strong> (this clears
                      Chrome&apos;s hidden auto-block immediately).
                    </p>
                    <p>
                      2. Make sure Chrome <strong>⋮ → Settings → Site settings → Microphone</strong>{" "}
                      is <strong>ON</strong>.
                    </p>
                    <p className="text-amber-200/75">
                      Then tap <strong>Allow Microphone Now</strong> below — Chrome&apos;s native
                      Allow popup will appear right away.
                    </p>
                  </div>
                )}

              {permissionPromptModal.kind === "notifications" && permissionPromptModal.blocked && (
                <p className="mt-2.5 rounded-xl border border-amber-400/35 bg-black/45 px-3 py-2 text-[11px] leading-relaxed text-amber-100/90">
                  Switch <strong className="text-[#FDE047]">Notifications → Allow</strong> in the
                  browser address bar icon, then tap below.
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
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 text-xs font-extrabold text-white shadow-lg hover:brightness-110"
                    >
                      <ExternalLink className="h-4 w-4" />
                      <span>Open Direct Tab & Allow Mic</span>
                    </a>
                    <button
                      type="button"
                      disabled={retryingPermission}
                      onClick={() => void handleRetryGrantPermissionModal()}
                      className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#FDE047]/40 bg-[#FDE047]/10 text-xs font-extrabold text-[#FEF08A] hover:bg-[#FDE047]/20 disabled:opacity-60"
                    >
                      <Mic className="h-4 w-4" />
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
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 text-xs font-extrabold text-white shadow-lg hover:brightness-110 disabled:opacity-60"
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
                  className="h-10 w-full rounded-xl border border-white/15 bg-white/8 text-xs font-bold text-amber-100/85 hover:bg-white/15"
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
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setConnectionsModal(null)}
                className="fixed inset-0 z-[185] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
              >
                <motion.div
                  initial={{ scale: 0.94, y: 14 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.94, opacity: 0 }}
                  onClick={(e) => e.stopPropagation()}
                  className="flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-[#E2B257]/55 bg-[#1B0A12] p-5 text-white shadow-2xl"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-display truncate text-base font-extrabold text-white">
                        My Social Circle
                      </h3>
                      <p className="flex items-center gap-1 text-[11px] font-bold text-amber-200/75">
                        <Lock className="h-3 w-3 text-[#FDE047]" />
                        <span>Private · Only visible to you</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConnectionsModal(null)}
                      className="rounded-xl p-1.5 text-amber-200 hover:bg-white/10"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Friends / Followers / Following 3-Tab Switcher */}
                  <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-black/40 p-1">
                    <button
                      type="button"
                      onClick={() =>
                        setConnectionsModal((prev) =>
                          prev ? { ...prev, tab: "friends" } : null
                        )
                      }
                      className={`h-9 rounded-xl text-[11px] font-extrabold transition-colors ${
                        connectionsModal.tab === "friends"
                          ? "bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow"
                          : "text-amber-100/75 hover:bg-white/8"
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
                          ? "bg-gradient-to-r from-[#9F1239] to-[#C8923E] text-white shadow"
                          : "text-amber-100/75 hover:bg-white/8"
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
                          ? "bg-gradient-to-r from-[#9F1239] to-[#C8923E] text-white shadow"
                          : "text-amber-100/75 hover:bg-white/8"
                      }`}
                    >
                      Following ({connectionsModal.following.length})
                    </button>
                  </div>

                  {/* Search Input */}
                  <div className="relative mt-3">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-amber-200/60" />
                    <input
                      type="text"
                      value={connectionsModal.search}
                      onChange={(e) =>
                        setConnectionsModal((prev) =>
                          prev ? { ...prev, search: e.target.value } : null
                        )
                      }
                      placeholder="Search by name or Team Party ID..."
                      className="h-10 w-full rounded-xl border border-white/15 bg-black/40 pr-3 pl-9 text-xs text-white placeholder:text-white/45 focus:border-[#E2B257] focus:outline-none"
                    />
                  </div>

                  {/* Scrollable Connections List */}
                  <div className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
                    {connectionsModal.loading ? (
                      <div className="flex flex-col items-center justify-center gap-2 py-10 text-amber-200/75">
                        <RefreshCw className="h-5 w-5 animate-spin text-[#FDE047]" />
                        <p className="text-xs font-semibold">Loading your list...</p>
                      </div>
                    ) : visibleList.length === 0 ? (
                      <p className="py-10 text-center text-xs text-amber-200/65">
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
                        return (
                          <div
                            key={u.partyId}
                            className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/6 p-2.5"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setConnectionsModal(null);
                                void handleInspectUser(u.partyId, u);
                              }}
                              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                            >
                              <PartyAvatar dp={u.dp} name={u.name} size="sm" />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="truncate text-xs font-extrabold text-white">
                                    {u.name}
                                  </p>
                                  <PartyLevelBadge level={u.level} size="xs" />
                                  {u.isFriendWithMe && (
                                    <span className="rounded bg-emerald-900/70 px-1 py-0.5 text-[8px] font-extrabold text-emerald-200">
                                      FRIEND
                                    </span>
                                  )}
                                  {u.liveRoomId && (
                                    <span className="text-[9px] font-extrabold text-emerald-300">
                                      LIVE
                                    </span>
                                  )}
                                </div>
                                <p className="font-mono-tabular text-[10px] text-amber-200/75">
                                  {u.partyId} · {getCountryMeta(u.country).flag} {u.country}
                                </p>
                              </div>
                            </button>

                            {!isSelf && (
                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConnectionsModal(null);
                                    void handleOpenPmWithUser(u.partyId, u);
                                  }}
                                  title={`Send PM to ${u.name}`}
                                  aria-label={`Send PM to ${u.name}`}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-400/45 bg-sky-950/70 text-sky-200 hover:bg-sky-900/80"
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
                                      ? "border border-emerald-400/50 bg-emerald-950/65 text-emerald-200 hover:bg-emerald-900/70"
                                      : u.isFollowingByMe
                                        ? "border border-[#E2B257]/45 bg-white/10 text-[#FDE68A] hover:bg-white/15"
                                        : "bg-gradient-to-r from-[#9F1239] to-[#C8923E] text-white hover:brightness-110"
                                  }`}
                                >
                                  {u.isFriendWithMe ? (
                                    <UserCheck className="h-3 w-3 text-emerald-300" />
                                  ) : (
                                    <Heart
                                      className={`h-3 w-3 ${
                                        u.isFollowingByMe ? "fill-[#FDE047] text-[#FDE047]" : ""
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
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </motion.div>
              </motion.div>
            );
          })()}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 12: LIVE ROOM THEME & STAGE MAP STUDIO (HOST LIVE SWITCHER) */}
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
              className="w-full max-w-md overflow-hidden rounded-3xl border border-[#D8BE94] bg-[#FCF7EF] text-[#240F19] shadow-2xl"
            >
              {/* Royal Dark Header */}
              <div className="flex items-center justify-between bg-gradient-to-r from-[#2D0E1B] to-[#54152D] px-5 py-3.5 text-white">
                <div>
                  <h3 className="font-display flex items-center gap-2 text-base font-extrabold">
                    <Palette className="h-4 w-4 text-[#FDE047]" />
                    <span>Room Cover, Theme &amp; Map</span>
                  </h3>
                  <p className="text-[11px] font-semibold text-amber-100/80">
                    Syncs Cover Pic &amp; Stage backdrop live for everyone
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRoomStyleModal(false)}
                  className="rounded-lg p-1.5 text-amber-200 hover:bg-white/15"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3.5 p-5">
                {/* Live Matching Cover Pic Preview */}
                <div className="relative h-28 overflow-hidden rounded-2xl border border-[#D8BE94] shadow-sm">
                  <img
                    src={THEME_BG_IMAGES[activeRoom.theme] || royalCrownPartyBg}
                    alt="Current room cover"
                    className="h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#240F19]/85 via-[#240F19]/30 to-transparent" />
                  <div className="absolute right-3 bottom-2.5 left-3 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-extrabold tracking-wider text-[#FDE047] uppercase">
                        Active Cover &amp; Stage Backdrop
                      </p>
                      <p className="text-sm font-extrabold text-white">
                        {PARTY_ROOM_THEMES.find((t) => t.id === activeRoom.theme)?.name ||
                          "Royal Velvet"}
                      </p>
                    </div>
                    <span className="rounded-lg border border-white/25 bg-black/45 px-2 py-0.5 text-[10px] font-bold text-amber-100 backdrop-blur-sm">
                      {PARTY_ROOM_MAPS.find((m) => m.id === activeRoomMap)?.name || "Crown Plaza"}
                    </span>
                  </div>
                </div>

                {/* Compact Dropdown Controls */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-extrabold text-[#5C3A47]">
                      Theme &amp; Cover Pic
                    </label>
                    <select
                      value={activeRoom.theme}
                      onChange={(e) =>
                        handleUpdateRoomStyle(e.target.value as PartyRoomTheme, undefined)
                      }
                      className="h-10 w-full rounded-xl border border-[#D8BE94] bg-white px-2.5 text-xs font-extrabold text-[#240F19] focus:border-[#8E1E3B] focus:outline-none"
                    >
                      {PARTY_ROOM_THEMES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} — {t.subtitle}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-extrabold text-[#5C3A47]">
                      Stage Map Layout
                    </label>
                    <select
                      value={activeRoomMap}
                      onChange={(e) =>
                        handleUpdateRoomStyle(undefined, e.target.value as PartyRoomMap)
                      }
                      className="h-10 w-full rounded-xl border border-[#D8BE94] bg-white px-2.5 text-xs font-extrabold text-[#240F19] focus:border-[#8E1E3B] focus:outline-none"
                    >
                      {PARTY_ROOM_MAPS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} — {m.subtitle}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowRoomStyleModal(false)}
                  className="h-10 w-full rounded-xl bg-gradient-to-r from-[#2D0E1B] to-[#8E1E3B] text-xs font-extrabold text-white shadow hover:brightness-110"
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
              className="w-full max-w-sm overflow-hidden rounded-3xl border border-[#E2B257]/55 bg-[#1B0A12] text-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#2D0E1B] to-[#5E162F] px-5 py-3.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <PartyAvatar
                    dp={selectedCommentTarget.senderDp}
                    name={selectedCommentTarget.senderName}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-white">
                      {selectedCommentTarget.senderName}
                    </p>
                    <p className="font-mono-tabular text-[10px] font-bold text-[#FDE68A]">
                      {selectedCommentTarget.senderPartyId}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCommentTarget(null)}
                  className="rounded-lg p-1 text-amber-200 hover:bg-white/10"
                  aria-label="Close comment options"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3 p-4">
                <div className="rounded-2xl border border-amber-300/30 bg-black/35 p-3">
                  <p className="text-[10px] font-extrabold tracking-wide text-amber-200/75 uppercase">
                    Selected Comment
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-white">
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
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 text-xs font-extrabold text-white shadow-md hover:bg-rose-500"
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
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/8 px-4 text-xs font-bold text-amber-100 hover:bg-white/15"
                >
                  <User className="h-4 w-4" />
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
              className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#E2B257]/55 bg-[#1B0A12] p-5 text-white shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-white">
                  <Flag className="h-4 w-4 text-rose-400" />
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
                  className="rounded-lg p-1.5 text-amber-200 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/6 p-3">
                <PartyAvatar
                  dp={reportModalTarget.targetDp}
                  name={reportModalTarget.targetName}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-white">
                    {reportModalTarget.targetName}
                  </p>
                  <p className="font-mono-tabular text-[11px] font-bold text-[#FDE68A]">
                    ID: {reportModalTarget.targetPartyId}
                  </p>
                </div>
              </div>

              {reportModalTarget.reportType === "comment" &&
                reportModalTarget.evidenceCommentText && (
                  <div className="mt-3 rounded-2xl border border-amber-400/45 bg-amber-950/40 p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-extrabold tracking-wide text-[#FDE047] uppercase">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>Attached Evidence (Name, ID &amp; Comment)</span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-white">
                      {reportModalTarget.targetName} ({reportModalTarget.targetPartyId}):{" "}
                      <span className="italic text-amber-100">
                        &ldquo;{reportModalTarget.evidenceCommentText}&rdquo;
                      </span>
                    </p>
                    {reportModalTarget.evidenceRoomTitle && (
                      <p className="mt-1 text-[10px] text-amber-200/75">
                        Room: {reportModalTarget.evidenceRoomTitle} ({reportModalTarget.evidenceRoomId})
                      </p>
                    )}
                  </div>
                )}

              <div className="mt-4">
                <label className="mb-1.5 block text-[11px] font-bold text-amber-200/85 uppercase">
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
                          ? "border-[#FDE047] bg-[#FDE047] text-[#1E0B0E]"
                          : "border-white/15 bg-white/6 text-amber-100 hover:bg-white/12"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {reportReason === "Other" && (
                <div className="mt-3">
                  <label className="mb-1 block text-[11px] font-bold text-amber-200/85">
                    Write Reason *
                  </label>
                  <input
                    type="text"
                    value={reportCustomReason}
                    onChange={(e) => setReportCustomReason(e.target.value)}
                    maxLength={80}
                    required
                    placeholder="Enter report reason..."
                    className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2.5 text-xs text-white placeholder:text-white/40 focus:border-[#FDE047] focus:outline-none"
                  />
                </div>
              )}

              <div className="mt-3">
                <label className="mb-1 block text-[11px] font-bold text-amber-200/85">
                  Additional Details (Optional)
                </label>
                <textarea
                  rows={2}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  maxLength={400}
                  placeholder="Add extra context for Admin review..."
                  className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#FDE047] focus:outline-none"
                />
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  disabled={submittingReport}
                  onClick={() => setReportModalTarget(null)}
                  className="h-11 flex-1 rounded-xl border border-white/15 bg-white/8 text-xs font-bold text-amber-100 hover:bg-white/15"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 text-xs font-extrabold text-white shadow-md hover:bg-rose-500 disabled:opacity-50"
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
              className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#E2B257]/60 bg-[#1B0A12] p-5 text-white shadow-2xl sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FDE047] via-[#E5A933] to-[#C8841E] text-[#1E0B0E] shadow-lg">
                    <Crown className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold tracking-[0.16em] text-[#FDE047] uppercase">
                      Official Welcome · {profile.partyId}
                    </p>
                    <h3 className="font-display text-lg font-extrabold text-white">
                      Welcome to TEAM PARTY!
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismissWelcomeSpotlight()}
                  aria-label="Close welcome message"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-amber-200 hover:bg-white/15"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 rounded-2xl border border-[#E2B257]/35 bg-[#2B121D] p-3.5 text-xs leading-relaxed text-amber-100">
                <p className="font-semibold text-white">{activeWelcomeNotif.message}</p>
                <p className="font-mono-tabular mt-2 text-[11px] font-extrabold text-[#FDE047]">
                  Starter Gift: +50 XP Unlocked · Level {myLevelMeta.level} ({myLevelMeta.tierTitle})
                </p>
              </div>

              <div className="mt-3.5 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                  <p className="font-extrabold text-[#FDE047]">9-Seat Live Audio</p>
                  <p className="mt-0.5 text-[11px] text-amber-100/75">
                    Public &amp; PIN-locked rooms, Music Deck &amp; Dino Reactions
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                  <p className="font-extrabold text-[#FDE047]">3D Royal Slot</p>
                  <p className="mt-0.5 text-[11px] text-amber-100/75">
                    Play live right inside any Party Room while chatting
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                  <p className="font-extrabold text-[#FDE047]">Baggage Unlocks</p>
                  <p className="mt-0.5 text-[11px] text-amber-100/75">
                    Earn XP to unlock Animated Frames &amp; Grand Entry
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                  <p className="font-extrabold text-[#FDE047]">Safe &amp; Private</p>
                  <p className="mt-0.5 text-[11px] text-amber-100/75">
                    1-on-1 PM inbox, TP-ID search &amp; instant Report shield
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => dismissWelcomeSpotlight("baggage")}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E2B257]/50 bg-white/8 px-3 text-xs font-extrabold text-[#FDE047] hover:bg-white/15"
                >
                  <Package className="h-4 w-4" />
                  <span>Open Baggage</span>
                </button>
                <button
                  type="button"
                  onClick={() => dismissWelcomeSpotlight("rooms")}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FDE047] via-[#E5A933] to-[#C8841E] px-4 text-xs font-black text-[#1E0B0E] shadow-md hover:brightness-105"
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
              className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-cyan-400/45 bg-[#1B0A12] text-white shadow-2xl"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-5 w-5 text-cyan-300" />
                  <div>
                    <h3 className="font-display text-base font-extrabold text-white">
                      Room Admin List ({(activeRoom.roomAdmins || []).length})
                    </h3>
                    <p className="text-[11px] text-amber-100/75">
                      Saved permanently until you remove them
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRoomAdminsModal(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-amber-200 hover:bg-white/15"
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
                    className="h-10 flex-1 rounded-xl border border-white/15 bg-black/45 px-3 text-xs text-white placeholder:text-white/40 focus:border-cyan-400 focus:outline-none"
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
                  <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 text-center text-xs text-amber-100/75">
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
                          className="flex items-center justify-between gap-2 rounded-2xl border border-cyan-400/30 bg-cyan-950/25 p-3"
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
                                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                                <p className="truncate text-xs font-extrabold text-white">
                                  {cached?.name || adminPid}
                                </p>
                              </div>
                              <p className="font-mono-tabular text-[11px] font-bold text-[#FDE047]">
                                {adminPid}{" "}
                                <span className="text-[10px] text-emerald-300">
                                  {liveOcc ? "· In Room Now" : "· Saved Admin"}
                                </span>
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleRoomAdmin(adminPid, false)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-rose-600/85 px-2.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-rose-600"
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
              className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border-t-2 border-[#E2B257]/55 bg-gradient-to-b from-[#230B15] via-[#180810] to-[#10050B] p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-white shadow-2xl sm:rounded-3xl sm:border-2"
            >
              {/* Drag Grab Handle on Mobile */}
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/25 sm:hidden" />

              <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div>
                  <h3 className="font-display text-base font-extrabold text-white">
                    Room Hub
                  </h3>
                  <p className="text-[11px] font-medium text-amber-200/75">
                    Games, music, invite link &amp; stage controls
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRoomHubSheet(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-amber-100 hover:bg-white/20"
                  aria-label="Close Room Hub"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 space-y-4">
                {/* SECTION 1: GAMES & MUSIC */}
                <div>
                  <p className="mb-2 px-1 text-[10px] font-extrabold tracking-widest text-amber-200/65 uppercase">
                    Games &amp; Music
                  </p>
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowRoomHubSheet(false);
                        unlockRoomAudio();
                        setLudoDefaultMode("room");
                        setShowLudoModal(true);
                      }}
                      className="flex min-h-[46px] w-full items-center justify-between gap-2 rounded-2xl border border-emerald-400/35 bg-gradient-to-r from-emerald-950/80 to-teal-950/60 px-3.5 py-2.5 text-left text-xs font-extrabold text-emerald-100 hover:brightness-110"
                    >
                      <span className="flex items-center gap-3">
                        <Dices className="h-4 w-4 text-[#FDE047]" />
                        <span>Play Royal Ludo</span>
                      </span>
                      {activeRoom.ludoGame && activeRoom.ludoGame.players.length > 0 ? (
                        <span className="font-mono-tabular rounded-lg bg-emerald-500/25 px-2 py-0.5 text-[10px] font-extrabold text-emerald-200">
                          {activeRoom.ludoGame.players.length} Playing
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-emerald-300/80">Fun</span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowRoomHubSheet(false);
                        unlockRoomAudio();
                        setInRoomSlotMode("split");
                      }}
                      className="flex min-h-[46px] w-full items-center justify-between gap-2 rounded-2xl border border-[#FDE047]/40 bg-gradient-to-r from-[#8E1E3B]/75 to-[#C8923E]/45 px-3.5 py-2.5 text-left text-xs font-extrabold text-[#FEF08A] hover:brightness-110"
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
                      <span className="text-[10px] font-bold text-amber-200/85">Live</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowRoomHubSheet(false);
                        unlockRoomAudio();
                        setShowMusicDeckModal(true);
                      }}
                      className="flex min-h-[46px] w-full items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-left text-xs font-bold text-amber-100 hover:bg-white/10"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Music2 className="h-4 w-4 shrink-0 text-emerald-300" />
                        <span className="truncate">
                          {currentTrack && musicPlaying
                            ? `Playing: ${currentTrack.name}`
                            : "Phone Music & Audio"}
                        </span>
                      </span>
                      {musicPlaying && (
                        <span className="shrink-0 rounded bg-emerald-500/25 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-300 uppercase">
                          Live
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                {/* SECTION 2: ROOM & DISPLAY */}
                <div>
                  <p className="mb-2 px-1 text-[10px] font-extrabold tracking-widest text-amber-200/65 uppercase">
                    Room &amp; Display
                  </p>
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowRoomHubSheet(false);
                        void handleShareActiveRoom();
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2 text-left text-xs font-bold text-amber-100 hover:bg-white/10"
                    >
                      <span className="flex items-center gap-3">
                        <Share2 className="h-4 w-4 text-[#FDE047]" />
                        <span>
                          {myShareQuota.remainingToday > 0
                            ? `Share Room Invite (+${PARTY_XP_REWARDS.SHARE_ROOM} XP)`
                            : "Copy Room Share Link"}
                        </span>
                      </span>
                      <span className="font-mono-tabular text-[10px] font-extrabold text-[#FDE047]">
                        {myShareQuota.usedToday}/{myShareQuota.maxPerDay}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleToggleKeepScreenAwake()}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2 text-left text-xs font-bold text-amber-100 hover:bg-white/10"
                    >
                      <span className="flex items-center gap-3">
                        <Sun
                          className={`h-4 w-4 ${keepScreenAwake ? "text-[#FDE047]" : "text-amber-200/70"}`}
                        />
                        <span>Keep Screen On</span>
                      </span>
                      <span
                        className={`text-[10px] font-extrabold uppercase ${
                          keepScreenAwake ? "text-emerald-300" : "text-white/50"
                        }`}
                      >
                        {keepScreenAwake ? "Active" : "Off"}
                      </span>
                    </button>

                    {mySeat && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowRoomHubSheet(false);
                          sendWsMessage({ type: "seat_leave", roomId: activeRoom.roomId });
                        }}
                        className="flex min-h-[44px] w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2 text-left text-xs font-bold text-rose-200 hover:bg-white/10"
                      >
                        <UserMinus className="h-4 w-4 text-rose-300" />
                        <span>Step Down from Crown Seat</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* SECTION 3: HOST ROOM CONTROLS */}
                {amIHost && (
                  <div>
                    <p className="mb-2 px-1 text-[10px] font-extrabold tracking-widest text-amber-200/65 uppercase">
                      Host Room Controls
                    </p>
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setShowRoomHubSheet(false);
                          setInviteSeatTarget(undefined);
                          setShowInviteModal(true);
                        }}
                        className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-[#E2B257]/35 bg-[#C8923E]/15 px-3.5 py-2 text-left text-xs font-extrabold text-[#FDE047] hover:bg-[#C8923E]/25"
                      >
                        <span className="flex items-center gap-3">
                          <UserPlus className="h-4 w-4" />
                          <span>Invite Audience to Seat</span>
                        </span>
                        {allSeatsLocked && (
                          <span className="text-[10px] font-bold text-amber-200/80">
                            Locked OK
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowRoomHubSheet(false);
                          handleToggleLockAllSeats(!allSeatsLocked);
                        }}
                        className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2 text-left text-xs font-bold text-amber-100 hover:bg-white/10"
                      >
                        <span className="flex items-center gap-3">
                          {allSeatsLocked ? (
                            <Unlock className="h-4 w-4 text-emerald-300" />
                          ) : (
                            <Lock className="h-4 w-4 text-rose-300" />
                          )}
                          <span>{allSeatsLocked ? "Unlock All Seats" : "Lock All Seats"}</span>
                        </span>
                        <span className="text-[10px] font-extrabold text-amber-300 uppercase">
                          {allSeatsLocked ? "Locked" : "Open"}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowRoomHubSheet(false);
                          setShowRoomStyleModal(true);
                        }}
                        className="flex min-h-[44px] w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2 text-left text-xs font-bold text-amber-100 hover:bg-white/10"
                      >
                        <Palette className="h-4 w-4 text-fuchsia-300" />
                        <span>Theme &amp; Stage Map</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowRoomHubSheet(false);
                          setShowRoomAdminsModal(true);
                        }}
                        className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-cyan-400/25 bg-cyan-950/35 px-3.5 py-2 text-left text-xs font-bold text-cyan-200 hover:bg-cyan-900/45"
                      >
                        <span className="flex items-center gap-3">
                          <ShieldCheck className="h-4 w-4 text-cyan-300" />
                          <span>Saved Room Admins</span>
                        </span>
                        <span className="font-mono-tabular rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] font-extrabold text-cyan-200">
                          {(activeRoom.roomAdmins || []).length}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={closingRoom}
                        onClick={() => void handleEndRoom()}
                        className="flex min-h-[44px] w-full items-center gap-3 rounded-2xl bg-rose-700/90 px-3.5 py-2 text-left text-xs font-extrabold text-white hover:bg-rose-600 disabled:opacity-60"
                      >
                        <Power className="h-4 w-4" />
                        <span>{closingRoom ? "Closing Room..." : "End Party Room"}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 13: TEAM PARTY ROYAL LUDO GAME (SOLO & LIVE ROOM TABLE)     */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showLudoModal && profile && (
          <PartyLudoGameModal
            profile={profile}
            activeRoom={activeRoom}
            defaultMode={ludoDefaultMode}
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
    </div>
  );
}
