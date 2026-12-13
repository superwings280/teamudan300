import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  Ban,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Edit3,
  Globe,
  Heart,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  MessageSquareOff,
  Mic,
  MicOff,
  MoreVertical,
  Plus,
  Power,
  RefreshCw,
  Search,
  Send,
  Share2,
  ShieldAlert,
  Smile,
  Sparkles,
  Unlock,
  Upload,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from "lucide-react";
import royalCrownPartyBg from "../assets/images/royal_crown_party_bg_1796962861587.jpg";
import { clearSavedMicPermission, usePartyVoice } from "../hooks/usePartyVoice";
import { compressDpImageFile } from "../lib/dpImage";
import {
  FirebaseUnauthorizedDomainError,
  signInWithGooglePopup,
  signOutFirebaseGoogle,
} from "../lib/firebase";
import {
  authPartyWithGoogle,
  claimPartyReferralXp,
  claimPartyShareXp,
  claimPartyWatchXp,
  closePartyRoomApi,
  createPartyRoom,
  fetchPartyMe,
  fetchPartyNotifications,
  fetchPartyUserCard,
  logoutPartySession,
  markPartyNotificationsRead,
  searchPartyUsers,
  togglePartyBlacklist,
  togglePartyFollow,
  updatePartyProfile,
} from "../lib/partyApi";
import {
  PARTY_COUNTRIES,
  PARTY_XP_REWARDS,
  calculateAgeFromDob,
  calculatePartyLevel,
  formatRemainingRestriction,
  getCountryMeta,
  isTimeRestrictionActive,
} from "../lib/partyEngine";
import type {
  PartyChatMessage,
  PartyGender,
  PartyNotification,
  PartyPublicUserCard,
  PartyRoomSnapshot,
  PartyRoomSummary,
  PartyRoomTheme,
  PartySeatInvite,
  PartySeatState,
  PartyUserProfile,
} from "../types/party";
import { PartyAvatar, PartyLevelBadge } from "./PartyLevelBadge";
import { SLOT_PRESET_AVATARS } from "./SlotArtwork";

interface LivePartyRoomViewProps {
  initialRoomId?: string;
  initialRefPartyId?: string;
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

const THEME_OVERLAY_CLASSES: Record<PartyRoomTheme, string> = {
  "vanijya-crown":
    "from-[#16080E]/82 via-[#210A14]/68 to-[#12060B]/92",
  "imperial-ruby":
    "from-[#220610]/85 via-[#3D0B1D]/70 to-[#14040A]/92",
  "sapphire-darbar":
    "from-[#071024]/86 via-[#0C1C3D]/72 to-[#050B18]/94",
};

const QUICK_REACTIONS = ["👑", "🔥", "❤️", "👏", "🎉", "💎"] as const;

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

interface FloatingReaction {
  id: string;
  emoji: string;
  senderName: string;
  leftPct: number;
}

interface PermissionPromptState {
  kind: "mic" | "notifications";
  blocked: boolean;
  reason?: string;
  pendingAction?: "unmute" | "take_seat" | "accept_invite" | "create_room";
  seatIndex?: number;
}

export function LivePartyRoomView({
  initialRoomId = "",
  initialRefPartyId = "",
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

  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [authDomainError, setAuthDomainError] = useState<{
    hostname: string;
    projectId: string;
  } | null>(null);
  const [profile, setProfile] = useState<PartyUserProfile | null>(null);
  const [rooms, setRooms] = useState<PartyRoomSummary[]>([]);
  const [blacklistedUsers, setBlacklistedUsers] = useState<PartyPublicUserCard[]>([]);

  // Notifications & Seat Invites
  const [notifications, setNotifications] = useState<PartyNotification[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [showNotifModal, setShowNotifModal] = useState(false);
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

  const [roomSearchQuery, setRoomSearchQuery] = useState("");
  const [roomFilterType, setRoomFilterType] = useState<
    "all" | "public" | "locked" | "open_seats"
  >("all");
  const [roomCountryFilter, setRoomCountryFilter] = useState<string>("ALL");

  // Instant On-the-Spot Permission Access Prompt Modal
  const [permissionPromptModal, setPermissionPromptModal] =
    useState<PermissionPromptState | null>(null);
  const [retryingPermission, setRetryingPermission] = useState(false);

  // Active Live Room state
  const [activeRoom, setActiveRoom] = useState<PartyRoomSnapshot | null>(null);
  activeRoomIdRef.current = activeRoom?.roomId || null;
  const [wsConnected, setWsConnected] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);
  const [showShareReminder, setShowShareReminder] = useState(false);
  const [entryBanner, setEntryBanner] = useState<PartyChatMessage | null>(null);
  const [showRoomMenu, setShowRoomMenu] = useState(false);
  const [showReactionsPopover, setShowReactionsPopover] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [closingRoom, setClosingRoom] = useState(false);

  // Modals / Sheets
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showBlacklistModal, setShowBlacklistModal] = useState(false);
  const [showViewersModal, setShowViewersModal] = useState(false);
  const [pinPromptRoom, setPinPromptRoom] = useState<{ roomId: string; title: string } | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [inspectedUser, setInspectedUser] = useState<PartyPublicUserCard | null>(null);
  const [inspectedSeat, setInspectedSeat] = useState<PartySeatState | null>(null);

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
  const [roomTitle, setRoomTitle] = useState("");
  const [roomNotice, setRoomNotice] = useState(
    "Welcome to our Royal Vanijya Crown Party Room! Take a Crown Seat & talk live."
  );
  const [roomPin, setRoomPin] = useState("");
  const [roomTheme, setRoomTheme] = useState<PartyRoomTheme>("vanijya-crown");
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
    micError,
    micPermission,
    speakerMutedAll,
    setSpeakerMutedAll,
    requestMicPermission,
    unlockRoomAudio,
    handleIncomingSignal,
    stopVoice,
  } = usePartyVoice({
    myPartyId: profile?.partyId || null,
    activeRoom,
    sendSignal: sendWsMessage,
    onVoiceError: (msg) => onToast(msg),
  });

  const handleIncomingSignalRef = useRef(handleIncomingSignal);
  const stopVoiceRef = useRef(stopVoice);
  const onToastRef = useRef(onToast);
  useEffect(() => {
    handleIncomingSignalRef.current = handleIncomingSignal;
  }, [handleIncomingSignal]);
  useEffect(() => {
    stopVoiceRef.current = stopVoice;
  }, [stopVoice]);
  useEffect(() => {
    onToastRef.current = onToast;
  }, [onToast]);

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

  // Instant On-the-Spot Microphone Access: ALWAYS fires native browser prompt directly;
  // only opens the interactive Grant Access modal if browser itself blocks or denies.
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
      setPermissionPromptModal({
        kind: "mic",
        blocked: Boolean(micRes.denied),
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
      const res = await fetchPartyNotifications(tokenRef.current);
      setNotifications(res.notifications || []);
      setUnreadNotifCount(res.unreadCount || 0);
    } catch {
      // Ignore transient notification fetch error
    }
  }, []);

  // Load saved session & active rooms on mount
  const loadLobbyState = useCallback(async () => {
    try {
      const res = await fetchPartyMe(tokenRef.current || undefined);
      setRooms(res.rooms || []);
      setBlacklistedUsers(res.blacklistedUsers || []);
      if (res.profile) {
        setProfile(res.profile);
        if (res.sessionToken) updateToken(res.sessionToken);
        syncProfileForm(res.profile);
        if (!res.profile.profileCompleted && !isTimeRestrictionActive(res.profile.bannedUntilIso)) {
          setShowProfileModal(true);
        }
        void refreshNotifications();
      } else {
        setProfile(null);
        setNotifications([]);
        setUnreadNotifCount(0);
        if (tokenRef.current) updateToken("");
      }
    } catch (err) {
      onToastRef.current(err instanceof Error ? err.message : "Could not load Live Party Room");
    } finally {
      setLoading(false);
    }
  }, [refreshNotifications, syncProfileForm, updateToken]);

  const loadLobbyStateRef = useRef(loadLobbyState);
  useEffect(() => {
    loadLobbyStateRef.current = loadLobbyState;
  }, [loadLobbyState]);

  useEffect(() => {
    void loadLobbyState();
  }, [loadLobbyState]);

  // Refresh lobby rooms periodically while in lobby
  useEffect(() => {
    if (activeRoom || !profile) return;
    const id = window.setInterval(() => {
      void loadLobbyStateRef.current();
    }, 12000);
    return () => window.clearInterval(id);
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

    function connect() {
      if (cancelled) return;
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
        heartbeatTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "ping" }));
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        const type = String(msg.type || "");

        if (type === "auth_ok") {
          wsAuthedRef.current = true;
          // Auto-rejoin current active room cleanly on reconnect
          if (activeRoomIdRef.current && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "join_room", roomId: activeRoomIdRef.current }));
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

        if (type === "room_joined" || type === "room_snapshot") {
          const room = msg.room as PartyRoomSnapshot;
          if (room) {
            setActiveRoom(room);
            setPinPromptRoom(null);
            setPinInput("");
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
          if (chatMsg.type === "entry" && chatMsg.senderLevel >= 10) {
            setEntryBanner(chatMsg);
            window.setTimeout(() => {
              setEntryBanner((curr) => (curr?.id === chatMsg.id ? null : curr));
            }, 3500);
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
          const rx: FloatingReaction = {
            id: String(msg.id || Math.random()),
            emoji: String(msg.emoji || "👑"),
            senderName: String(msg.senderName || ""),
            leftPct: 14 + Math.floor(Math.random() * 72),
          };
          setFloatingReactions((prev) => [...prev.slice(-10), rx]);
          window.setTimeout(() => {
            setFloatingReactions((prev) => prev.filter((item) => item.id !== rx.id));
          }, 2100);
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
            fireBrowserNotification("TEAM UDAN Party Room", notif.message);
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
          stopVoiceRef.current();
          setActiveRoom(null);
          setShowRoomMenu(false);
          setShowInviteModal(false);
          setShowViewersModal(false);
          onToastRef.current(String(msg.reason || "Party Room closed."));
          void loadLobbyStateRef.current();
          return;
        }

        if (type === "banned") {
          stopVoiceRef.current();
          setActiveRoom(null);
          setShowRoomMenu(false);
          onToastRef.current(String(msg.reason || "Your account has been suspended."));
          void loadLobbyStateRef.current();
          return;
        }

        if (
          type === "webrtc_offer" ||
          type === "webrtc_answer" ||
          type === "webrtc_ice" ||
          type === "webrtc_peer_left"
        ) {
          void handleIncomingSignalRef.current(msg);
        }
      };

      ws.onclose = () => {
        wsAuthedRef.current = false;
        if (heartbeatTimer !== null) window.clearInterval(heartbeatTimer);
        setWsConnected(false);
        if (!cancelled) {
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    }

    connect();

    return () => {
      cancelled = true;
      wsAuthedRef.current = false;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (heartbeatTimer !== null) window.clearInterval(heartbeatTimer);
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

  // Watch XP Heartbeat: +15 XP every 60s while watching/active in a live room
  useEffect(() => {
    if (!activeRoom || !profile) return;
    const roomId = activeRoom.roomId;
    const id = window.setInterval(async () => {
      try {
        const res = await claimPartyWatchXp(roomId, tokenRef.current || undefined);
        if (res.profile) setProfile(res.profile);
        if (res.leveledUp && res.newLevel) {
          onToast(`Level Up! You reached 3D Level ${res.newLevel}!`);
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

  // Global Team Party ID / Name Search (debounced)
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const t = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await searchPartyUsers(q, tokenRef.current || undefined);
        setSearchResults(res.users || []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 280);
    return () => window.clearTimeout(t);
  }, [searchQuery]);

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    setAuthDomainError(null);
    try {
      const gUser = await signInWithGooglePopup();
      const res = await authPartyWithGoogle(gUser.idToken);
      updateToken(res.sessionToken);
      setProfile(res.profile);
      setRooms(res.rooms || []);
      syncProfileForm(res.profile);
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
      setSigningIn(false);
    }
  };

  const handleLogout = async () => {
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
    if (roomPin.trim() && !/^\d{4,8}$/.test(roomPin.trim())) {
      onToast("PIN must be 4–8 digits (or leave empty for Public Room).");
      return;
    }
    // Directly prompt native Mic & Notification access right inside the user gesture if not yet granted
    unlockRoomAudio();
    if (micPermission !== "granted") {
      void requestMicPermission({ silentToast: true });
    }
    if (browserNotifPerm === "default") {
      void handleRequestBrowserNotifications({ silentIfAlreadyGranted: true });
    }
    setCreatingRoom(true);
    try {
      const res = await createPartyRoom(
        {
          title: roomTitle.trim() || `${profile.name}'s Royal Lounge`,
          notice: roomNotice.trim(),
          pin: roomPin.trim() || undefined,
          theme: roomTheme,
        },
        tokenRef.current || undefined
      );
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
    sendWsMessage({
      type: "join_room",
      roomId: pinPromptRoom.roomId,
      pin: pinInput.trim(),
    });
  };

  const handleLeaveRoom = () => {
    sendWsMessage({ type: "leave_room", roomId: activeRoom?.roomId });
    stopVoice();
    setActiveRoom(null);
    setShowRoomMenu(false);
    setShowInviteModal(false);
    setShowReactionsPopover(false);
    setShowViewersModal(false);
    setInspectedUser(null);
    setInspectedSeat(null);
    void loadLobbyState();
  };

  // Guaranteed Room Close: fires BOTH live WebSocket close AND authoritative REST close
  const handleEndRoom = async () => {
    if (!activeRoom || closingRoom) return;
    const targetRoomId = activeRoom.roomId;
    setClosingRoom(true);
    setShowRoomMenu(false);
    try {
      sendWsMessage({ type: "host_close_room", roomId: targetRoomId });
      const res = await closePartyRoomApi(targetRoomId, tokenRef.current || undefined);
      setRooms(res.rooms || []);
      stopVoice();
      setActiveRoom(null);
      setShowInviteModal(false);
      setShowViewersModal(false);
      setInspectedUser(null);
      setInspectedSeat(null);
      onToast(res.message || "Party Room closed.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not close Party Room");
    } finally {
      setClosingRoom(false);
    }
  };

  const handleOpenNotifications = async () => {
    setShowNotifModal(true);
    setShowRoomMenu(false);
    // Request browser notification access directly on tap if not yet granted
    if (browserNotifPerm === "default") {
      void handleRequestBrowserNotifications({ silentIfAlreadyGranted: true });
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
      setInspectedUser((prev) =>
        prev && prev.partyId === targetPartyId ? res.targetUser : prev
      );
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
    if (accept) {
      await ensureMicAccessNow("accept_invite", invite.seatIndex);
    }
    sendWsMessage({
      type: "seat_invite_respond",
      inviteId: invite.inviteId,
      accept,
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
      // Keep fallback card if already visible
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

  const isBanned = Boolean(profile && isTimeRestrictionActive(profile.bannedUntilIso));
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

  const filteredRooms = useMemo(() => {
    const q = roomSearchQuery.trim().toLowerCase();
    return rooms.filter((r) => {
      if (roomFilterType === "public" && r.isLocked) return false;
      if (roomFilterType === "locked" && !r.isLocked) return false;
      if (roomFilterType === "open_seats" && r.seatedCount >= 9) return false;
      if (roomCountryFilter !== "ALL" && r.hostCountry !== roomCountryFilter) return false;
      if (q) {
        const hay = `${r.title} ${r.hostName} ${r.hostPartyId} ${r.roomId} ${r.hostCountry}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [roomCountryFilter, roomFilterType, roomSearchQuery, rooms]);

  // Direct user-gesture Mic Unmute + Instant Browser Permission Request
  const handleToggleMyMic = async () => {
    if (!mySeat || !activeRoom) return;
    unlockRoomAudio();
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
    const ok = await ensureMicAccessNow("take_seat", seatIndex);
    sendWsMessage({ type: "seat_take", roomId: activeRoom.roomId, seatIndex });
    if (ok) {
      // Unmute right away when user taps a seat & grants mic permission
      window.setTimeout(() => {
        sendWsMessage({
          type: "seat_toggle_self_mute",
          roomId: activeRoom.roomId,
          muted: false,
        });
      }, 280);
    }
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
              sendWsMessage({ type: "seat_take", roomId: activeRoom.roomId, seatIndex: seatIdx });
            }
            window.setTimeout(() => {
              sendWsMessage({
                type: "seat_toggle_self_mute",
                roomId: activeRoom.roomId,
                muted: false,
              });
            }, 220);
          }
        } else {
          setPermissionPromptModal((prev) =>
            prev
              ? {
                  ...prev,
                  blocked: Boolean(micRes.denied),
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

  const renderCrownSeat = (seat: PartySeatState, isHostThrone = false) => {
    const occ = seat.occupant;
    const isMe = Boolean(occ && profile && occ.partyId === profile.partyId);
    const effectivelyMuted = seat.isSelfMuted || seat.isMutedByHost;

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
      if (seat.isLocked) {
        if (amIHost) {
          sendWsMessage({
            type: "host_seat_action",
            roomId: activeRoom?.roomId,
            seatIndex: seat.seatIndex,
            action: "unlock",
          });
          onToast(`Crown Seat #${seat.seatIndex} unlocked.`);
        } else {
          onToast("This Crown Seat is locked by the Host.");
        }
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
            isHostThrone ? "px-3 py-1" : "w-full py-0.5"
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
                  ? "h-5 w-5 fill-[#F59E0B]/40 drop-shadow-[0_2px_10px_rgba(251,191,36,0.9)]"
                  : "h-3.5 w-3.5 fill-[#C8923E]/30 drop-shadow-[0_1px_5px_rgba(226,178,87,0.7)]"
              }
            />
          </div>

          {/* Seat Avatar Circle with Speaking Wave */}
          <div className="relative flex items-center justify-center">
            {seat.isSpeaking && occ && (
              <>
                <span className="pointer-events-none absolute -inset-1.5 animate-ping rounded-full border-2 border-[#FDE047]/80" />
                <span className="pointer-events-none absolute -inset-0.5 rounded-full ring-2 ring-[#FBBF24] shadow-[0_0_20px_rgba(251,191,36,0.95)]" />
              </>
            )}

            {occ ? (
              <PartyAvatar
                dp={occ.dp}
                name={occ.name}
                size={isHostThrone ? "lg" : "md"}
                className={
                  isHostThrone
                    ? "border-[2.5px] border-[#FDE047] shadow-[0_0_22px_rgba(245,158,11,0.55)]"
                    : isMe
                      ? "border-[#FDE047]"
                      : "border-[#E2B257]/80"
                }
              />
            ) : (
              <div
                className={`flex items-center justify-center rounded-full border-2 border-dashed transition-colors ${
                  isHostThrone ? "h-14 w-14 sm:h-16 sm:w-16" : "h-11 w-11 sm:h-12 sm:w-12"
                } ${
                  seat.isLocked
                    ? "border-rose-300/45 bg-black/55 text-rose-300/80"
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

            {/* Mic Status Dot */}
            {occ && (
              <span
                className={`absolute -right-0.5 -bottom-0.5 flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-full border border-black/70 shadow-sm ${
                  effectivelyMuted
                    ? "bg-rose-600 text-white"
                    : "bg-emerald-500 text-white"
                }`}
                title={
                  seat.isMutedByHost
                    ? "Muted by Host"
                    : seat.isSelfMuted
                      ? "Mic Muted"
                      : "Live Mic ON"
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

          {/* Seat Name & Compact Level */}
          <div className="mt-1 flex max-w-[82px] sm:max-w-[96px] flex-col items-center text-center">
            <p className="w-full truncate text-[10px] sm:text-[11px] font-extrabold text-[#FFFDF7] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              {occ
                ? occ.name
                : isHostThrone
                  ? "Host Throne"
                  : seat.isLocked
                    ? `Locked`
                    : `Seat ${seat.seatIndex}`}
            </p>
            {occ && (
              <div className="mt-0.5">
                <PartyLevelBadge level={occ.level} size="xs" />
              </div>
            )}
          </div>
        </button>

        {/* Host quick Lock toggle on empty seats */}
        {amIHost && !isHostThrone && !occ && (
          <button
            type="button"
            onClick={() =>
              sendWsMessage({
                type: "host_seat_action",
                roomId: activeRoom?.roomId,
                seatIndex: seat.seatIndex,
                action: seat.isLocked ? "unlock" : "lock",
              })
            }
            className="text-[9px] font-bold text-amber-200/75 hover:text-[#FDE047]"
          >
            {seat.isLocked ? "Unlock" : "Lock"}
          </button>
        )}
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
          {/* Bespoke Royal Vanijya Crown Palace Full-Bleed Background */}
          <img
            src={royalCrownPartyBg}
            alt="Royal Vanijya Crown Party Stage"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
          />
          <div
            className={`pointer-events-none absolute inset-0 bg-gradient-to-b ${
              THEME_OVERLAY_CLASSES[activeRoom.theme] || THEME_OVERLAY_CLASSES["vanijya-crown"]
            }`}
          />

          {/* SLIM PRO AUDIO TOP HEADER (Back · Title · Audience · Notifications · 3-Dot Menu) */}
          <header className="relative z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#E2B257]/20 bg-black/45 px-3 backdrop-blur-md sm:px-5">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={handleLeaveRoom}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-black/40 text-amber-100 hover:bg-white/10"
                title="Leave Party Room"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  {activeRoom.isLocked && (
                    <Lock className="h-3.5 w-3.5 shrink-0 text-[#FDE047]" />
                  )}
                  <h1 className="font-display truncate text-sm font-extrabold text-white sm:text-base">
                    {activeRoom.title}
                  </h1>
                </div>
                <p className="truncate text-[10px] font-medium text-amber-100/75 sm:text-[11px]">
                  ID {activeRoom.roomId} · {activeRoom.hostName} ·{" "}
                  {getCountryMeta(activeRoom.hostCountry).flag}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {/* Live Audience Counter Button */}
              <button
                type="button"
                onClick={() => setShowViewersModal(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E2B257]/35 bg-black/45 px-2.5 text-xs font-bold text-amber-100 hover:bg-white/10"
                title="Room Audience"
              >
                <Users className="h-3.5 w-3.5 text-[#FDE047]" />
                <span className="font-mono-tabular">{activeRoom.viewerCount}</span>
              </button>

              {/* Notification Bell */}
              <button
                type="button"
                onClick={() => void handleOpenNotifications()}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-black/45 text-amber-100 hover:bg-white/10"
                title="Notifications"
              >
                {unreadNotifCount > 0 ? (
                  <BellRing className="h-4 w-4 text-[#FDE047]" />
                ) : (
                  <Bell className="h-4 w-4" />
                )}
                {unreadNotifCount > 0 && (
                  <span className="font-mono-tabular absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-extrabold text-white">
                    {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
                  </span>
                )}
              </button>

              {/* 3-DOT ROOM MENU BUTTON */}
              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowRoomMenu((prev) => !prev);
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2B257]/40 bg-black/50 text-[#FDE047] hover:bg-white/15"
                  aria-label="Room menu"
                  title="Room Options & Level"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>

                {/* 3-DOT DROPDOWN SHEET */}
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
                        {/* Moved Level & XP Progress Card neatly inside 3-dot menu */}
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
                            <span>
                              Watch +{PARTY_XP_REWARDS.WATCH_PER_MINUTE}/m
                            </span>
                          </div>
                        </div>

                        <div className="mt-2 space-y-1">
                          {amIHost && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowRoomMenu(false);
                                setShowInviteModal(true);
                              }}
                              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-[#FDE047] hover:bg-white/10"
                            >
                              <UserPlus className="h-4 w-4" />
                              <span>Invite Audience to Seat</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => void handleShareActiveRoom()}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-amber-100 hover:bg-white/10"
                          >
                            <Share2 className="h-4 w-4 text-[#FDE047]" />
                            <span>Share Invite Link (+{PARTY_XP_REWARDS.SHARE_ROOM} XP)</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setShowRoomMenu(false);
                              setShowProfileModal(true);
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-amber-100 hover:bg-white/10"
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
                            className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold text-amber-100 hover:bg-white/10"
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
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-amber-100 hover:bg-white/10"
                          >
                            <Ban className="h-4 w-4 text-rose-300" />
                            <span>Blacklist ({blacklistedUsers.length})</span>
                          </button>

                          <div className="my-1 border-t border-white/10" />

                          {amIHost && (
                            <button
                              type="button"
                              disabled={closingRoom}
                              onClick={() => void handleEndRoom()}
                              className="flex w-full items-center gap-2.5 rounded-xl bg-rose-700/85 px-3 py-2.5 text-left text-xs font-extrabold text-white hover:bg-rose-600 disabled:opacity-60"
                            >
                              <Power className="h-4 w-4" />
                              <span>{closingRoom ? "Closing Room..." : "End Party Room"}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={handleLeaveRoom}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-rose-200 hover:bg-white/10"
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

          {/* MAIN FULL-SCREEN AUDIO STAGE + TRANSPARENT LIVE CHAT */}
          <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden lg:grid lg:grid-cols-12">
            {/* Floating Reactions Layer */}
            <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
              <AnimatePresence>
                {floatingReactions.map((rx) => (
                  <motion.div
                    key={rx.id}
                    initial={{ opacity: 0, y: 70, scale: 0.7 }}
                    animate={{ opacity: [0, 1, 1, 0], y: -150, scale: 1.25 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 2.0, ease: "easeOut" }}
                    style={{ left: `${rx.leftPct}%` }}
                    className="absolute bottom-20 text-3xl drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
                  >
                    {rx.emoji}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {/* CROWN STAGE: Host Royal Throne + 8 Golden Crown Seats (Always Visible!) */}
            <div className="relative flex shrink-0 flex-col items-center justify-center px-3 pt-2 pb-1 sm:px-6 lg:col-span-7 lg:h-full lg:border-r lg:border-[#E2B257]/18 lg:py-4">
              {/* High-Level Royal Entry Banner */}
              <AnimatePresence>
                {entryBanner && (
                  <motion.div
                    initial={{ opacity: 0, y: -10, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="mb-1.5 flex max-w-md items-center justify-center gap-2 rounded-xl border border-[#FDE047]/65 bg-gradient-to-r from-[#5A1127]/95 via-[#9F1239]/95 to-[#92400E]/95 px-3 py-1.5 text-[11px] font-extrabold text-[#FFFDF7] shadow-lg"
                  >
                    <PartyLevelBadge level={entryBanner.senderLevel} size="xs" />
                    <span className="truncate">
                      {entryBanner.senderName} {entryBanner.text}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Periodic Share-for-Bonus-XP Reminder */}
              <AnimatePresence>
                {showShareReminder && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="mb-1.5 flex w-full max-w-lg items-center justify-between gap-2 rounded-xl border border-[#FDE047]/65 bg-[#3D1D06]/90 px-3 py-1.5 shadow-lg backdrop-blur-md"
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#FDE047]" />
                      <p className="truncate text-[11px] font-bold text-amber-100">
                        Share room for +{PARTY_XP_REWARDS.SHARE_ROOM} Bonus XP!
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

              {/* Host Royal Throne (Seat 0) */}
              {activeRoom.seats[0] && renderCrownSeat(activeRoom.seats[0], true)}

              {/* 8 Golden Crown Seats (4×2 Compact Stage Grid) */}
              <div className="mt-1.5 grid w-full max-w-xl grid-cols-4 gap-x-1.5 gap-y-1.5 sm:mt-3 sm:gap-x-3 sm:gap-y-3">
                {activeRoom.seats.slice(1, 9).map((seat) => renderCrownSeat(seat, false))}
              </div>

              {/* Direct Mic Access Tap Action if Mic was denied */}
              {micError && (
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

            {/* TRANSLUCENT LIVE CHAT STREAM (Clean, Floating, No Bottom Level Bar Clutter!) */}
            <div className="flex min-h-0 flex-1 flex-col bg-gradient-to-t from-black/75 via-black/35 to-transparent lg:col-span-5 lg:bg-black/45 lg:backdrop-blur-md">
              <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3 py-2 sm:px-4">
                {activeRoom.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`w-fit max-w-[94%] rounded-xl px-2.5 py-1.5 text-xs leading-snug backdrop-blur-sm ${
                      m.type === "system"
                        ? "border border-[#E2B257]/30 bg-[#3B190B]/65 text-amber-100"
                        : m.type === "share"
                          ? "border border-emerald-400/35 bg-emerald-950/70 text-emerald-100"
                          : m.type === "entry"
                            ? "bg-black/40 text-amber-200/90"
                            : "bg-black/50 text-white"
                    }`}
                  >
                    {m.type === "system" ? (
                      <p className="font-semibold">{m.text}</p>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PartyLevelBadge level={m.senderLevel} size="xs" />
                        <button
                          type="button"
                          onClick={() => void handleInspectUser(m.senderPartyId)}
                          className="font-extrabold text-[#FDE68A] hover:underline"
                        >
                          {m.senderName}
                        </button>
                        <span className="text-white/95">
                          {m.type === "chat" ? `: ${m.text}` : ` ${m.text}`}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
                <div ref={chatBottomRef} />
              </div>
            </div>
          </div>

          {/* FLOATING QUICK REACTIONS BAR (Opened on tap of Smile button) */}
          <AnimatePresence>
            {showReactionsPopover && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.95 }}
                onClick={(e) => e.stopPropagation()}
                className="fixed right-3 bottom-16 z-40 flex items-center gap-1.5 rounded-2xl border border-[#E2B257]/45 bg-[#1B0A12]/95 p-2 shadow-2xl backdrop-blur-xl sm:right-5"
              >
                {QUICK_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      sendWsMessage({
                        type: "reaction_send",
                        roomId: activeRoom.roomId,
                        emoji,
                      });
                      setShowReactionsPopover(false);
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/8 text-xl transition-transform hover:scale-110 active:scale-95"
                    title={`Send ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* SLEEK SINGLE-ROW BOTTOM AUDIO PARTY DOCK */}
          <footer className="relative z-30 shrink-0 border-t border-[#E2B257]/25 bg-black/75 px-2.5 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-lg sm:px-4">
            <div className="mx-auto flex max-w-6xl items-center gap-1.5 sm:gap-2">
              {/* Chat Input */}
              <form onSubmit={handleSendChat} className="flex min-w-0 flex-1 items-center gap-1.5">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  maxLength={260}
                  placeholder="Say hi..."
                  className="h-10 min-w-0 flex-1 rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white placeholder:text-white/50 focus:border-[#E2B257] focus:outline-none"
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

              {/* PRIMARY MIC / TAKE SEAT CONTROL */}
              {mySeat ? (
                <>
                  <button
                    type="button"
                    onClick={() => void handleToggleMyMic()}
                    disabled={mySeat.isMutedByHost}
                    className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold whitespace-nowrap shadow-md transition-colors disabled:opacity-60 ${
                      mySeat.isSelfMuted || mySeat.isMutedByHost
                        ? "bg-rose-600 text-white hover:bg-rose-500"
                        : "bg-emerald-600 text-white hover:bg-emerald-500"
                    }`}
                    title={
                      mySeat.isMutedByHost
                        ? "Muted by Host"
                        : mySeat.isSelfMuted
                          ? "Tap to Allow Mic & Unmute"
                          : "Tap to Mute Mic"
                    }
                  >
                    {mySeat.isSelfMuted || mySeat.isMutedByHost ? (
                      <MicOff className="h-4 w-4" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                    <span className="hidden sm:inline">
                      {mySeat.isMutedByHost
                        ? "Host Muted"
                        : mySeat.isSelfMuted
                          ? micPermission === "denied"
                            ? "Allow Mic"
                            : "Unmute"
                          : micActive
                            ? "Live Mic"
                            : "Connecting..."}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      sendWsMessage({ type: "seat_leave", roomId: activeRoom.roomId })
                    }
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-amber-100 hover:bg-white/20"
                    title="Step Down from Seat"
                  >
                    <UserMinus className="h-4 w-4" />
                  </button>
                </>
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

              {/* Speaker Toggle */}
              <button
                type="button"
                onClick={() => {
                  unlockRoomAudio();
                  setSpeakerMutedAll((p) => !p);
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-amber-100 hover:bg-white/20"
                title={speakerMutedAll ? "Unmute Room Speakers" : "Mute Room Speakers"}
              >
                {speakerMutedAll ? (
                  <VolumeX className="h-4 w-4 text-rose-300" />
                ) : (
                  <Volume2 className="h-4 w-4 text-emerald-300" />
                )}
              </button>

              {/* Invite Audience / Share Link Button */}
              <button
                type="button"
                onClick={() => {
                  if (amIHost) {
                    setShowInviteModal(true);
                  } else {
                    void handleShareActiveRoom();
                  }
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E2B257]/40 bg-[#C8923E]/20 text-[#FDE047] hover:bg-[#C8923E]/35"
                title={amIHost ? "Invite Audience to Seat / Copy Link" : "Share Room Invite Link"}
              >
                {amIHost ? <UserPlus className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
              </button>

              {/* Reactions Popover Trigger */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowReactionsPopover((p) => !p);
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#FDE047] hover:bg-white/20"
                title="Send Reactions"
              >
                <Smile className="h-4 w-4" />
              </button>
            </div>
          </footer>
        </div>
      ) : (
        /* ================================================================= */
        /* LOBBY / GOOGLE SIGN-IN / SUSPENSION VIEW                          */
        /* ================================================================= */
        <div className="relative flex h-full w-full flex-col overflow-hidden bg-gradient-to-b from-[#16080E] via-[#1C0B13] to-[#11060A]">
          {/* Subtle Royal Background Accent */}
          <img
            src={royalCrownPartyBg}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
          />

          {/* Compact Top App Bar */}
          <header className="relative z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#E2B257]/25 bg-black/50 px-4 backdrop-blur-md sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-amber-100 hover:bg-white/15"
                title="Back to TEAM UDAN Portal"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2">
                <Crown className="h-5 w-5 text-[#FDE047]" />
                <span className="font-display text-base font-extrabold tracking-tight text-white sm:text-lg whitespace-nowrap">
                  TEAM UDAN Party Room
                </span>
              </div>
            </div>

            {profile && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleOpenNotifications()}
                  className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-amber-100 hover:bg-white/15"
                  title="Notifications"
                >
                  {unreadNotifCount > 0 ? (
                    <BellRing className="h-4 w-4 text-[#FDE047]" />
                  ) : (
                    <Bell className="h-4 w-4" />
                  )}
                  {unreadNotifCount > 0 && (
                    <span className="font-mono-tabular absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-extrabold text-white">
                      {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowProfileModal(true)}
                  className="flex items-center gap-2 rounded-xl border border-[#E2B257]/35 bg-white/8 px-2.5 py-1.5 text-left hover:bg-white/14"
                >
                  <PartyAvatar dp={profile.dp} name={profile.name} size="xs" />
                  <div className="hidden min-w-0 sm:block">
                    <p className="max-w-[120px] truncate text-xs font-extrabold text-white">
                      {profile.name}
                    </p>
                    <p className="font-mono-tabular text-[10px] font-bold text-[#FDE68A]">
                      {profile.partyId}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 text-xs font-bold text-rose-200 hover:bg-rose-900/50"
                  title="Logout"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            )}
          </header>

          {/* Main Lobby Body */}
          <main className="relative z-10 min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
            <div className="mx-auto max-w-6xl">
              {loading ? (
                <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-amber-100">
                  <RefreshCw className="h-6 w-6 animate-spin text-[#FDE047]" />
                  <p className="text-sm font-semibold">Loading Live Party Rooms...</p>
                </div>
              ) : !profile ? (
                /* GOOGLE SIGN-IN GATE */
                <div className="mx-auto my-8 max-w-md rounded-3xl border border-[#E2B257]/45 bg-[#1B0B12]/90 p-7 text-center shadow-2xl backdrop-blur-md">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#FDE047]/50 bg-gradient-to-br from-[#9F1239] to-[#78350F] shadow-lg">
                    <Crown className="h-8 w-8 text-[#FDE047]" />
                  </div>
                  <h2 className="font-display mt-4 text-2xl font-extrabold text-white">
                    Join Royal Voice Party Rooms
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-amber-100/80">
                    Sign in with Google to get your permanent unique{" "}
                    <strong className="text-[#FDE047]">Team Party ID</strong>, open public or
                    PIN-locked Crown Rooms, talk live on Crown Seats, and unlock 3D Level Badges.
                  </p>

                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={handleGoogleLogin}
                    className="mt-6 flex h-12 w-full items-center justify-center gap-3 rounded-2xl bg-white px-5 text-sm font-extrabold text-stone-900 shadow-lg transition-transform hover:bg-amber-50 active:scale-[0.98] disabled:opacity-60"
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
                    <span>{signingIn ? "Signing in with Google..." : "Continue with Google"}</span>
                  </button>

                  {authDomainError && (
                    <div className="mt-4 rounded-2xl border border-rose-400/50 bg-rose-950/65 p-3.5 text-left">
                      <p className="text-xs font-extrabold text-rose-200">
                        Domain not authorized in Firebase Auth
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-amber-100/85">
                        Add this exact domain in{" "}
                        <strong>Firebase Console → Authentication → Settings → Authorized domains</strong>:
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/45 px-2.5 py-2">
                        <code className="truncate font-mono-tabular text-[11px] font-bold text-[#FDE047]">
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
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#FDE047] px-2.5 py-1 text-[10px] font-extrabold text-[#1E0B0E]"
                        >
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </button>
                      </div>
                      {authDomainError.projectId && (
                        <p className="mt-1.5 text-[10px] text-amber-200/75">
                          Project ID: <span className="font-mono-tabular font-bold">{authDomainError.projectId}</span>
                        </p>
                      )}
                    </div>
                  )}

                  <p className="mt-4 text-xs text-amber-200/70">
                    Your Team Party ID stays logged in on this browser until you tap Logout.
                  </p>
                </div>
              ) : isBanned ? (
                /* ACCOUNT SUSPENDED SCREEN */
                <div className="mx-auto my-8 max-w-md rounded-3xl border border-rose-500/50 bg-[#240911]/95 p-7 text-center shadow-2xl">
                  <ShieldAlert className="mx-auto h-12 w-12 text-rose-400" />
                  <h2 className="font-display mt-3 text-xl font-extrabold text-white">
                    Account Suspended
                  </h2>
                  <p className="mt-2 text-sm text-rose-200">
                    {profile.banReason || "Your Party Room account has been suspended by Agency Admin."}
                  </p>
                  <p className="font-mono-tabular mt-3 text-xs font-extrabold text-amber-300">
                    Status: {formatRemainingRestriction(profile.bannedUntilIso)}
                  </p>
                  <p className="mt-2 text-xs text-white/65">
                    Team Party ID: {profile.partyId}
                  </p>
                </div>
              ) : (
                /* AUTHENTICATED PARTY LOBBY */
                <div className="space-y-6">
                  {/* Luxury Tier-Matched My Profile Showcase Card */}
                  {(() => {
                    const palette = getProfileCardPalette(myLevelMeta.level);
                    return (
                      <div
                        className={`relative overflow-hidden rounded-3xl border ${palette.cardBorder} bg-gradient-to-br from-[#230B15]/95 via-[#180810]/95 to-[#12060B]/95 ${palette.glowShadow} backdrop-blur-md`}
                      >
                        {/* Metallic Royal Tier Banner Strip */}
                        <div
                          className={`relative h-16 bg-gradient-to-r ${palette.bannerGradient} px-5 sm:h-20`}
                        >
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_20%,rgba(254,240,138,0.28),transparent_55%)]"
                          />
                          <Crown
                            aria-hidden="true"
                            className="pointer-events-none absolute top-2 right-5 h-14 w-14 text-white/12 sm:h-16 sm:w-16"
                          />
                          <div className="relative z-10 flex h-full items-center justify-between">
                            <span
                              className={`text-[11px] font-extrabold tracking-[0.16em] uppercase ${palette.accentText}`}
                            >
                              {palette.tierName} · {myLevelMeta.tierTitle}
                            </span>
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
                                  watchMinutesTotal: profile.watchMinutesTotal,
                                  sharesCount: profile.sharesCount,
                                  isBanned,
                                  isGlobalCommentMuted: isTimeRestrictionActive(
                                    profile.globalCommentMutedUntilIso
                                  ),
                                  followersCount: profile.followers?.length || 0,
                                  followingCount: profile.following?.length || 0,
                                })
                              }
                              className="rounded-xl border border-white/25 bg-black/30 px-3 py-1.5 text-[11px] font-extrabold text-white backdrop-blur-sm transition-colors hover:bg-black/50"
                            >
                              Preview My Card
                            </button>
                          </div>
                        </div>

                        <div className="-mt-9 px-5 pb-5 sm:-mt-10 sm:px-6 sm:pb-6">
                          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-end">
                            {/* Left: Avatar + Name + Meta + XP */}
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-end lg:col-span-7">
                              <div className="relative w-fit shrink-0">
                                <PartyAvatar
                                  dp={profile.dp}
                                  name={profile.name}
                                  size="xl"
                                  className={`border-[3px] ${palette.avatarRing} shadow-2xl`}
                                />
                                {myAge !== null && (
                                  <span className="font-mono-tabular absolute -right-1 -bottom-1 rounded-lg border border-white/25 bg-[#190910] px-1.5 py-0.5 text-[10px] font-extrabold text-amber-100 shadow-md">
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
                                  <h2 className="font-display truncate text-xl font-extrabold text-white">
                                    {profile.name}
                                  </h2>
                                  <PartyLevelBadge xp={profile.xp} size="sm" />
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-100/85">
                                  <button
                                    type="button"
                                    onClick={copyMyPartyId}
                                    className="font-mono-tabular inline-flex items-center gap-1 font-extrabold text-[#FDE047] hover:underline"
                                  >
                                    <span>{profile.partyId}</span>
                                    {copiedId ? (
                                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                  <span className="text-white/30">·</span>
                                  <span>
                                    {getCountryMeta(profile.country).flag} {profile.country}
                                  </span>
                                </div>

                                {/* Metallic XP Progress Gauge */}
                                <div className="mt-2.5 max-w-md">
                                  <div className="flex items-center justify-between text-[11px] font-bold">
                                    <span className="text-amber-200/80">
                                      Level {myLevelMeta.level} Progress
                                    </span>
                                    <span className="font-mono-tabular text-amber-100">
                                      {profile.xp.toLocaleString("en-IN")} /{" "}
                                      {myLevelMeta.nextLevelXp.toLocaleString("en-IN")} XP
                                    </span>
                                  </div>
                                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white/10">
                                    <div
                                      className={`h-full rounded-full bg-gradient-to-r ${palette.xpBarGradient}`}
                                      style={{ width: `${myLevelMeta.progressPercent}%` }}
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Right: 3-Column Tabular Stats Strip + Quick Actions */}
                            <div className="space-y-3 lg:col-span-5">
                              <div className="grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10 bg-black/35 py-2.5 text-center">
                                <div className="px-2">
                                  <p className="font-mono-tabular text-base font-extrabold text-white">
                                    {(profile.followers?.length ?? 0).toLocaleString("en-IN")}
                                  </p>
                                  <p className="text-[10px] font-bold tracking-wider text-amber-200/70 uppercase">
                                    Followers
                                  </p>
                                </div>
                                <div className="px-2">
                                  <p className="font-mono-tabular text-base font-extrabold text-white">
                                    {(profile.following?.length ?? 0).toLocaleString("en-IN")}
                                  </p>
                                  <p className="text-[10px] font-bold tracking-wider text-amber-200/70 uppercase">
                                    Following
                                  </p>
                                </div>
                                <div className="px-2">
                                  <p className="font-mono-tabular text-base font-extrabold text-[#FDE047]">
                                    {formatWatchDuration(profile.watchMinutesTotal)}
                                  </p>
                                  <p className="text-[10px] font-bold tracking-wider text-amber-200/70 uppercase">
                                    Watch Time
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                                <button
                                  type="button"
                                  onClick={() => setShowProfileModal(true)}
                                  className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 text-xs font-bold text-amber-100 hover:bg-white/15 sm:flex-none"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  <span>Edit</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setShowBlacklistModal(true)}
                                  className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 text-xs font-bold text-amber-100 hover:bg-white/15 sm:flex-none"
                                >
                                  <Ban className="h-3.5 w-3.5 text-rose-300" />
                                  <span>Blocked ({blacklistedUsers.length})</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setShowCreateModal(true)}
                                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#9F1239] via-[#B42A4E] to-[#C8923E] px-5 text-xs font-extrabold text-white shadow-lg hover:brightness-110 sm:w-auto sm:flex-1"
                                >
                                  <Crown className="h-4 w-4 text-[#FDE047]" />
                                  <span>Open Party Room</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Global Team Party ID / Name Search + Interactive Filters */}
                  <div className="rounded-2xl border border-[#E2B257]/30 bg-[#1B0A12]/85 p-4 backdrop-blur-md">
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-amber-200/60" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search users by Team Party ID (e.g. TP-501001) or Name..."
                          className="h-11 w-full rounded-xl border border-white/15 bg-black/40 pr-9 pl-10 text-sm text-white placeholder:text-white/45 focus:border-[#E2B257] focus:outline-none"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery("")}
                            aria-label="Clear user search"
                            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-amber-200/70 hover:bg-white/10 hover:text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: "all", label: "All" },
                            { id: "live", label: "Live" },
                            { id: "male", label: "Male" },
                            { id: "female", label: "Female" },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setUserFilterType(tab.id)}
                            className={`h-9 rounded-xl px-3 text-xs font-extrabold whitespace-nowrap transition-colors ${
                              userFilterType === tab.id
                                ? "bg-gradient-to-r from-[#C8923E] to-[#E5B85C] text-[#1E0B0E] shadow-sm"
                                : "border border-white/12 bg-white/6 text-amber-100/80 hover:bg-white/12"
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                        <select
                          aria-label="Filter users by country"
                          value={userCountryFilter}
                          onChange={(e) => setUserCountryFilter(e.target.value)}
                          className="h-9 rounded-xl border border-white/15 bg-black/45 px-2.5 text-xs font-bold text-amber-100 focus:border-[#E2B257] focus:outline-none"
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
                          <p className="text-xs text-amber-200/70">Searching Team Party IDs...</p>
                        ) : filteredSearchResults.length === 0 ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-3 py-2.5 text-xs text-amber-200/80">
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
                                className="font-extrabold text-[#FDE047] hover:underline"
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
                                  className={`group relative overflow-hidden rounded-2xl border ${uPalette.cardBorder} bg-gradient-to-br from-[#260D18]/90 to-[#14070D]/95 p-3 text-left transition-transform hover:-translate-y-0.5`}
                                >
                                  <div
                                    className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${uPalette.bannerGradient}`}
                                  />
                                  <div className="flex items-center justify-between gap-2.5">
                                    <div className="flex min-w-0 items-center gap-2.5">
                                      <PartyAvatar
                                        dp={u.dp}
                                        name={u.name}
                                        size="md"
                                        className={`border-2 ${uPalette.avatarRing}`}
                                      />
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                          <p className="truncate text-xs font-extrabold text-white">
                                            {u.name}
                                          </p>
                                          <PartyLevelBadge level={u.level} size="xs" />
                                        </div>
                                        <p className="font-mono-tabular mt-0.5 text-[11px] font-bold text-[#FDE68A]">
                                          {u.partyId} · {getCountryMeta(u.country).flag}
                                          {u.age !== null ? ` · ${u.age}y` : ""}
                                        </p>
                                        <p className="font-mono-tabular mt-0.5 text-[10px] text-amber-100/70">
                                          {u.followersCount ?? 0} Followers ·{" "}
                                          {formatWatchDuration(u.watchMinutesTotal)} watch
                                        </p>
                                      </div>
                                    </div>
                                    {u.liveRoomId && (
                                      <span className="shrink-0 text-[10px] font-extrabold text-emerald-300">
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

                  {/* Active Public & PIN-Locked Party Rooms Grid + Search & Filter Bar */}
                  <div>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-extrabold text-white">
                        Live Party Rooms ({filteredRooms.length}
                        {filteredRooms.length !== rooms.length ? ` / ${rooms.length}` : ""})
                      </h3>
                      <button
                        type="button"
                        onClick={() => void loadLobbyState()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/12 bg-white/6 px-3 text-xs font-bold text-amber-200 hover:bg-white/12 hover:text-white"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Refresh</span>
                      </button>
                    </div>

                    {/* Interactive Room Search & Filter Controls */}
                    <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-[#E2B257]/25 bg-[#1B0A12]/80 p-3 backdrop-blur-md lg:flex-row lg:items-center lg:justify-between">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-amber-200/60" />
                        <input
                          type="text"
                          value={roomSearchQuery}
                          onChange={(e) => setRoomSearchQuery(e.target.value)}
                          placeholder="Filter live rooms by title, host name, Party ID, or country..."
                          className="h-10 w-full rounded-xl border border-white/15 bg-black/40 pr-9 pl-10 text-xs text-white placeholder:text-white/45 focus:border-[#E2B257] focus:outline-none sm:text-sm"
                        />
                        {roomSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setRoomSearchQuery("")}
                            aria-label="Clear room search"
                            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-amber-200/70 hover:bg-white/10 hover:text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: "all", label: "All Rooms" },
                            { id: "public", label: "Public" },
                            { id: "locked", label: "PIN Locked" },
                            { id: "open_seats", label: "Open Seats" },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setRoomFilterType(tab.id)}
                            className={`h-9 rounded-xl px-3 text-xs font-extrabold whitespace-nowrap transition-colors ${
                              roomFilterType === tab.id
                                ? "bg-gradient-to-r from-[#9F1239] to-[#C8923E] text-white shadow-sm"
                                : "border border-white/12 bg-white/6 text-amber-100/80 hover:bg-white/12"
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}

                        <select
                          aria-label="Filter rooms by country"
                          value={roomCountryFilter}
                          onChange={(e) => setRoomCountryFilter(e.target.value)}
                          className="h-9 rounded-xl border border-white/15 bg-black/45 px-2.5 text-xs font-bold text-amber-100 focus:border-[#E2B257] focus:outline-none"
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

                    {rooms.length === 0 ? (
                      <div className="rounded-3xl border border-[#E2B257]/30 bg-[#1B0A12]/80 px-6 py-12 text-center">
                        <Crown className="mx-auto h-10 w-10 text-[#E2B257]/70" />
                        <h4 className="font-display mt-3 text-base font-extrabold text-white">
                          No Live Party Rooms Open Right Now
                        </h4>
                        <p className="mx-auto mt-1 max-w-md text-xs text-amber-100/75">
                          Be the first host! Open a Public or PIN-Locked Royal Vanijya Crown Room,
                          invite creators on Crown Seats, and start talking live.
                        </p>
                        <button
                          type="button"
                          onClick={() => setShowCreateModal(true)}
                          className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[#9F1239] to-[#C8923E] px-6 text-xs font-extrabold text-white shadow-lg"
                        >
                          <Plus className="h-4 w-4" />
                          <span>Create Your Party Room</span>
                        </button>
                      </div>
                    ) : filteredRooms.length === 0 ? (
                      <div className="rounded-3xl border border-[#E2B257]/30 bg-[#1B0A12]/80 px-6 py-10 text-center">
                        <Search className="mx-auto h-8 w-8 text-[#E2B257]/70" />
                        <h4 className="font-display mt-2.5 text-base font-extrabold text-white">
                          No Party Rooms Match Your Filter
                        </h4>
                        <p className="mx-auto mt-1 max-w-md text-xs text-amber-100/75">
                          Try clearing your room search or switching back to All Rooms.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setRoomSearchQuery("");
                            setRoomFilterType("all");
                            setRoomCountryFilter("ALL");
                          }}
                          className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#C8923E] to-[#E5B85C] px-4 text-xs font-extrabold text-[#1E0B0E]"
                        >
                          <span>Clear Filters</span>
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {filteredRooms.map((room) => (
                          <button
                            key={room.roomId}
                            type="button"
                            onClick={() => handleJoinRoom(room.roomId, room.isLocked, room.title)}
                            className="group relative overflow-hidden rounded-2xl border border-[#E2B257]/40 bg-[#230E18]/90 text-left shadow-lg transition-transform hover:-translate-y-0.5 hover:border-[#FDE047]"
                          >
                            <img
                              src={royalCrownPartyBg}
                              alt=""
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35 transition-transform duration-300 group-hover:scale-105"
                            />
                            <div className="relative z-10 bg-gradient-to-t from-black/90 via-black/55 to-black/35 p-4">
                              <div className="flex items-start justify-between gap-2">
                                <PartyAvatar dp={room.hostDp} name={room.hostName} size="md" />
                                <div className="flex items-center gap-2 text-xs font-bold text-amber-100">
                                  {room.isLocked && (
                                    <span className="inline-flex items-center gap-1 text-[#FDE047]">
                                      <Lock className="h-3.5 w-3.5" />
                                      <span>PIN</span>
                                    </span>
                                  )}
                                  <span className="font-mono-tabular inline-flex items-center gap-1">
                                    <Users className="h-3.5 w-3.5 text-emerald-300" />
                                    {room.viewerCount}
                                  </span>
                                </div>
                              </div>

                              <h4 className="font-display mt-3 truncate text-base font-extrabold text-white">
                                {room.title}
                              </h4>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-amber-100/80">
                                <span className="truncate font-semibold">{room.hostName}</span>
                                <PartyLevelBadge level={room.hostLevel} size="xs" />
                                <span>·</span>
                                <span>{getCountryMeta(room.hostCountry).flag}</span>
                                <span>·</span>
                                <span>{room.seatedCount}/9 Crown Seats</span>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </main>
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
      {/* MODAL 2: CREATE PUBLIC / PIN-LOCKED PARTY ROOM                    */}
      {/* ================================================================= */}
      <AnimatePresence>
        {showCreateModal && profile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCreateModal(false)}
            className="fixed inset-0 z-[150] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <motion.form
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleCreateRoom}
              className="w-full max-w-md rounded-3xl border border-[#E2B257]/50 bg-[#1B0A12] p-5 text-white shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display flex items-center gap-2 text-lg font-extrabold text-white">
                  <Crown className="h-5 w-5 text-[#FDE047]" />
                  <span>Open Royal Party Room</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl p-2 text-amber-200 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-bold text-amber-100/85">
                    Room Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={48}
                    value={roomTitle}
                    onChange={(e) => setRoomTitle(e.target.value)}
                    placeholder="e.g. Royal Vanijya Music Lounge"
                    className="h-11 w-full rounded-xl border border-white/15 bg-black/40 px-3.5 text-sm text-white focus:border-[#E2B257] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-amber-100/85">
                    Room Welcome Notice
                  </label>
                  <input
                    type="text"
                    maxLength={140}
                    value={roomNotice}
                    onChange={(e) => setRoomNotice(e.target.value)}
                    className="h-11 w-full rounded-xl border border-white/15 bg-black/40 px-3.5 text-sm text-white focus:border-[#E2B257] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-amber-100/85">
                    Royal Stage Background
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: "vanijya-crown", label: "Vanijya Crown" },
                        { id: "imperial-ruby", label: "Imperial Ruby" },
                        { id: "sapphire-darbar", label: "Sapphire Hall" },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setRoomTheme(t.id)}
                        className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors ${
                          roomTheme === t.id
                            ? "border-[#FDE047] bg-[#C8923E]/25 text-[#FDE047]"
                            : "border-white/15 bg-white/5 text-amber-100/80 hover:bg-white/10"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-amber-100/85">
                    <KeyRound className="h-3.5 w-3.5 text-[#FDE047]" />
                    <span>Optional Room PIN (Leave empty for Public Room)</span>
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={roomPin}
                    onChange={(e) => setRoomPin(e.target.value.replace(/\D/g, ""))}
                    placeholder="4–8 digit PIN (optional)"
                    className="h-11 w-full rounded-xl border border-white/15 bg-black/40 px-3.5 text-sm text-white placeholder:text-white/40 focus:border-[#E2B257] focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-amber-200/70">
                    {roomPin.trim()
                      ? "Private PIN Room: Visible in lobby with lock icon; only users who enter this PIN can join."
                      : "Public Room: Visible to everyone (except blacklisted users) for instant entry."}
                  </p>
                </div>
              </div>

              <button
                type="submit"
                disabled={creatingRoom}
                className="mt-5 h-12 w-full rounded-xl bg-gradient-to-r from-[#9F1239] via-[#B42A4E] to-[#C8923E] text-sm font-extrabold text-white shadow-lg hover:brightness-110 disabled:opacity-60"
              >
                {creatingRoom ? "Opening Crown Stage..." : "Launch Live Party Room"}
              </button>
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
          const lv = calculatePartyLevel(inspectedUser.xp);
          const palette = getProfileCardPalette(lv.level);
          const genderGlyph =
            inspectedUser.gender === "female"
              ? "♀"
              : inspectedUser.gender === "male"
                ? "♂"
                : "✦";

          return (
            <motion.div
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
                {/* Tier-Matched Royal Metallic Banner */}
                <div
                  className={`relative h-28 bg-gradient-to-r ${palette.bannerGradient} px-5 pt-4`}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_25%,rgba(255,255,255,0.22),transparent_55%),radial-gradient(circle_at_85%_80%,rgba(254,240,138,0.24),transparent_50%)]"
                  />
                  <Crown
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-2 bottom-1 h-24 w-24 rotate-12 text-white/12"
                  />
                  <div className="relative z-10 flex items-center justify-between">
                    <div>
                      <p
                        className={`text-[10px] font-extrabold tracking-[0.18em] uppercase ${palette.accentText}`}
                      >
                        {palette.tierName}
                      </p>
                      <p className="font-display text-sm font-extrabold text-white/95">
                        {lv.tierTitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setInspectedUser(null);
                        setInspectedSeat(null);
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-black/35 text-white backdrop-blur-sm hover:bg-black/60"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="-mt-12 px-5 pb-5">
                  {/* Glowing Portrait Avatar + 3D Level Emblem */}
                  <div className="relative z-10 flex items-end justify-between gap-3">
                    <div className="relative">
                      <PartyAvatar
                        dp={inspectedUser.dp}
                        name={inspectedUser.name}
                        size="xl"
                        className={`border-[3px] ${palette.avatarRing} shadow-2xl`}
                      />
                      {inspectedUser.age !== null && (
                        <span className="font-mono-tabular absolute -right-1 -bottom-1 rounded-lg border border-white/25 bg-[#190910] px-1.5 py-0.5 text-[10px] font-extrabold text-amber-100 shadow-lg">
                          {genderGlyph} {inspectedUser.age}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-1 pb-0.5">
                      <PartyLevelBadge xp={inspectedUser.xp} size="lg" />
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
                    <h3 className="font-display text-2xl leading-tight font-extrabold text-white">
                      {inspectedUser.name}
                    </h3>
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

                    {/* Clean 3-Column Tabular Stats Strip */}
                    <div className="mt-3.5 grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/12 bg-black/40 py-3 text-center">
                      <div className="px-2">
                        <p className="font-mono-tabular text-lg font-extrabold text-white">
                          {(inspectedUser.followersCount ?? 0).toLocaleString("en-IN")}
                        </p>
                        <p className="text-[10px] font-bold tracking-wider text-amber-200/70 uppercase">
                          Followers
                        </p>
                      </div>
                      <div className="px-2">
                        <p className="font-mono-tabular text-lg font-extrabold text-white">
                          {(inspectedUser.followingCount ?? 0).toLocaleString("en-IN")}
                        </p>
                        <p className="text-[10px] font-bold tracking-wider text-amber-200/70 uppercase">
                          Following
                        </p>
                      </div>
                      <div className="px-2">
                        <p className="font-mono-tabular text-lg font-extrabold text-[#FDE047]">
                          {formatWatchDuration(inspectedUser.watchMinutesTotal)}
                        </p>
                        <p className="text-[10px] font-bold tracking-wider text-amber-200/70 uppercase">
                          Watch Time
                        </p>
                      </div>
                    </div>

                    {/* Metallic XP Progression Bar */}
                    <div className="mt-3 rounded-2xl border border-white/10 bg-black/35 p-3">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className={palette.accentText}>
                          Level {lv.level} · {lv.tierTitle}
                        </span>
                        <span className="font-mono-tabular text-amber-100/85">
                          {inspectedUser.xp.toLocaleString("en-IN")} /{" "}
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

                  {/* Follow / Unfollow + Host Invite to Seat */}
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
                          inspectedUser.isFollowingByMe
                            ? "border border-[#E2B257]/50 bg-white/10 text-[#FDE68A] hover:bg-white/15"
                            : "bg-gradient-to-r from-[#9F1239] to-[#C8923E] text-white shadow-md hover:brightness-110"
                        }`}
                      >
                        <Heart
                          className={`h-4 w-4 ${
                            inspectedUser.isFollowingByMe ? "fill-[#FDE047] text-[#FDE047]" : ""
                          }`}
                        />
                        <span>{inspectedUser.isFollowingByMe ? "Following" : "Follow"}</span>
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

                  {/* Host Room Moderation Controls (When Host taps another participant inside room) */}
                  {amIHost && profile && inspectedUser.partyId !== profile.partyId && activeRoom && (
                    <div className="mt-3 space-y-2 rounded-2xl border border-[#E2B257]/30 bg-black/40 p-3">
                      <p className="text-[11px] font-extrabold text-[#FDE047]">
                        Host Room Controls
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {inspectedSeat && inspectedSeat.seatIndex > 0 && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                sendWsMessage({
                                  type: "host_seat_action",
                                  roomId: activeRoom.roomId,
                                  seatIndex: inspectedSeat.seatIndex,
                                  action: inspectedSeat.isMutedByHost ? "unmute" : "mute",
                                });
                                onToast(
                                  inspectedSeat.isMutedByHost
                                    ? "Seat mic unmuted"
                                    : "Seat mic muted by Host"
                                );
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-amber-100 hover:bg-white/20"
                            >
                              {inspectedSeat.isMutedByHost ? (
                                <Mic className="h-3 w-3" />
                              ) : (
                                <MicOff className="h-3 w-3" />
                              )}
                              <span>
                                {inspectedSeat.isMutedByHost ? "Unmute Mic" : "Mute Mic"}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                sendWsMessage({
                                  type: "host_seat_action",
                                  roomId: activeRoom.roomId,
                                  seatIndex: inspectedSeat.seatIndex,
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
                      </div>
                    </div>
                  )}

                  {/* User-to-User Blacklist / Unblock Action */}
                  {profile && inspectedUser.partyId !== profile.partyId && (
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void handleToggleBlacklist(
                            inspectedUser.partyId,
                            Boolean(inspectedUser.isBlacklistedByMe)
                          )
                        }
                        className={`flex h-10 flex-1 items-center justify-center gap-2 rounded-xl text-xs font-extrabold transition-colors ${
                          inspectedUser.isBlacklistedByMe
                            ? "bg-emerald-700 text-white hover:bg-emerald-600"
                            : "border border-rose-400/45 bg-rose-950/70 text-rose-200 hover:bg-rose-900"
                        }`}
                      >
                        {inspectedUser.isBlacklistedByMe ? (
                          <>
                            <UserCheck className="h-4 w-4" />
                            <span>Remove from Blacklist</span>
                          </>
                        ) : (
                          <>
                            <Ban className="h-4 w-4" />
                            <span>Blacklist User (Hide Rooms)</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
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
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-xs font-extrabold text-white">{v.name}</p>
                            <PartyLevelBadge level={v.level} size="xs" />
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
      {/* MODAL 7: LIVE NOTIFICATIONS DRAWER (FOLLOW, LIVE ROOM, INVITES)   */}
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
              <div className="flex items-center justify-between">
                <h3 className="font-display flex items-center gap-2 text-base font-extrabold">
                  <BellRing className="h-4 w-4 text-[#FDE047]" />
                  <span>Party Notifications</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowNotifModal(false)}
                  className="rounded-lg p-1.5 text-amber-200 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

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
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-extrabold text-white">
                            {n.fromName}
                          </span>
                          <PartyLevelBadge level={n.fromLevel} size="xs" />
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
                                handleJoinRoom(n.roomId!, false, n.roomTitle || "Live Room");
                              }}
                              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-extrabold text-white hover:bg-emerald-500"
                            >
                              Join Live Room
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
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
                  Tap Invite to send an instant Accept / Reject Crown Seat popup.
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
                          onClick={() => handleInviteUserToSeat(v.partyId)}
                          className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-[#9F1239] to-[#C8923E] px-3 text-xs font-extrabold text-white shadow-sm hover:brightness-110"
                        >
                          <Crown className="h-3.5 w-3.5 text-[#FDE047]" />
                          <span>Invite Seat</span>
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
                  ? "Allow Microphone Access"
                  : "Allow Live Notifications"}
              </h3>

              <p className="mt-1.5 text-xs leading-relaxed text-amber-100/85">
                {permissionPromptModal.kind === "mic"
                  ? "Grant Microphone access right now to talk live on Crown Seats. Once allowed, it stays saved on this browser until Logout."
                  : "Enable Notifications right now to get instant Follow, Room Live, and Crown Seat Invite alerts."}
              </p>

              {permissionPromptModal.blocked && (
                <div className="mt-3 rounded-xl border border-amber-400/35 bg-black/45 px-3 py-2.5 text-left text-[11px] leading-relaxed text-amber-100/90">
                  <strong className="text-[#FDE047]">Browser blocked previous prompt:</strong>{" "}
                  Tap the lock / site-settings icon in your browser address bar, set{" "}
                  <strong>
                    {permissionPromptModal.kind === "mic" ? "Microphone" : "Notifications"}
                  </strong>{" "}
                  to <strong>Allow</strong>, then tap the button below.
                </div>
              )}

              <div className="mt-4 flex flex-col gap-2">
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
    </div>
  );
}
