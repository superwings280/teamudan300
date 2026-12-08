import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Gift,
  Grid3X3,
  Lock,
  LogIn,
  LogOut,
  Minus,
  PauseCircle,
  Plus,
  Send,
  Sparkles,
  Trophy,
  Upload,
  UserPlus,
  Volume2,
  VolumeX,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import {
  ApiError,
  claimSlotDailyReward,
  convertSlotCoinsToCredits,
  fetchSlotOverview,
  loginSlotProfile,
  logoutSlotProfile,
  redeemSlotPoppoCoins,
  registerSlotProfile,
  saveSlotProfile,
  spinSlotReels,
} from "../lib/api";
import { compressDpImageFile } from "../lib/dpImage";
import {
  playAnticipationSound,
  playCoinRewardSound,
  playReelLockSound,
  playSlotWinSound,
  playSpinLaunchSound,
  setSlotAudioMuted,
  stopSlotCelebrationSound,
  unlockSlotAudio,
} from "../lib/slotAudio";
import {
  PROGRESSIVE_JACKPOT_SEED,
  SLOT_BET_OPTIONS,
  SLOT_PAYLINES,
  SLOT_SYMBOLS,
  formatIndianCredits,
  getIndianWinTierLabel,
  getIstDateKey,
  getNextIstMidnightIso,
} from "../lib/slotEngine";
import type {
  SlotGameConfig,
  SlotLeaderboardRow,
  SlotMatchedPayline,
  SlotPlayerProfile,
  SlotPublicTop3WinnerRecord,
  SlotRedemptionRecord,
  SlotSymbolId,
  SlotWinTier,
} from "../types/slot";
import { BigWinCelebration } from "./BigWinCelebration";
import {
  LeaderboardCrownGraphic,
  PlayerDpAvatar,
  SLOT_PRELOAD_IMAGE_URLS,
  SLOT_PRESET_AVATARS,
  SlotSymbolGraphic,
} from "./SlotArtwork";
import { SlotGameLoader } from "./SlotGameLoader";
import { ReelColumnPhase, SlotReelColumn } from "./SlotReelColumn";
import { UnderwaterAtmosphere } from "./UnderwaterAtmosphere";

interface SlotArcadeViewProps {
  agencyName: string;
  refreshSignal?: number;
  onClose: () => void;
  onToast: (message: string) => void;
}

type ActiveOverlay = "none" | "ranking" | "wallet" | "profile" | "paytable" | "dailyGift";
type Grid5x3 = [
  [SlotSymbolId, SlotSymbolId, SlotSymbolId],
  [SlotSymbolId, SlotSymbolId, SlotSymbolId],
  [SlotSymbolId, SlotSymbolId, SlotSymbolId],
  [SlotSymbolId, SlotSymbolId, SlotSymbolId],
  [SlotSymbolId, SlotSymbolId, SlotSymbolId],
];
type ReelPhases5 = [
  ReelColumnPhase,
  ReelColumnPhase,
  ReelColumnPhase,
  ReelColumnPhase,
  ReelColumnPhase,
];

const STORAGE_MUTED_KEY = "UDAN_SLOT_AUDIO_MUTED";

// 5 columns x 3 rows = 15 compact square 3D marine tiles
const INITIAL_GRID: Grid5x3 = [
  ["crown", "mic", "star"],
  ["diamond", "crown", "ruby"],
  ["trophy", "diamond", "ring"],
  ["star", "clover", "crown"],
  ["ruby", "trophy", "clover"],
];

const IDLE_PHASES: ReelPhases5 = ["idle", "idle", "idle", "idle", "idle"];
const SPINNING_PHASES: ReelPhases5 = [
  "spinning",
  "spinning",
  "spinning",
  "spinning",
  "spinning",
];

function toGrid5x3(grid: SlotSymbolId[][]): Grid5x3 {
  return [0, 1, 2, 3, 4].map((c) => [
    grid[c]?.[0] || INITIAL_GRID[c][0],
    grid[c]?.[1] || INITIAL_GRID[c][1],
    grid[c]?.[2] || INITIAL_GRID[c][2],
  ]) as Grid5x3;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function SlotArcadeView({
  refreshSignal = 0,
  onClose,
  onToast,
}: SlotArcadeViewProps) {
  // Player auth token kept strictly in JS/React memory (HttpOnly cookie restores returning sessions across reloads)
  const playerTokenRef = useRef<string>("");

  const updatePlayerToken = useCallback((nextToken: string) => {
    playerTokenRef.current = nextToken;
  }, []);

  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_MUTED_KEY) === "1";
    } catch {
      return false;
    }
  });

  // Dedicated Game Loader state (real image preloading + API hydration)
  const [showSplashLoader, setShowSplashLoader] = useState(true);
  const [loaderProgress, setLoaderProgress] = useState(10);
  const [loaderStatus, setLoaderStatus] = useState("Loading 3D Reef Treasures assets...");
  const [assetsLoadedCount, setAssetsLoadedCount] = useState(0);
  const [overviewHydrated, setOverviewHydrated] = useState(false);

  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<SlotGameConfig>({
    dailyRewardCredits: 100000,
    top1Coins: 10000,
    top2Coins: 8000,
    top3Coins: 6000,
    top4To10Coins: 1000,
    coinsPerConversionUnit: 5000,
    creditsPerConversionUnit: 100000,
    minRedeemCoins: 500,
    rankingRetentionDays: 1,
  });
  const [profile, setProfile] = useState<SlotPlayerProfile | null>(null);
  const [leaderboard, setLeaderboard] = useState<SlotLeaderboardRow[]>([]);
  const [recentTop3Winners, setRecentTop3Winners] = useState<SlotPublicTop3WinnerRecord[]>([]);
  const [rankingTab, setRankingTab] = useState<"today" | "top3">("today");
  const [redemptions, setRedemptions] = useState<SlotRedemptionRecord[]>([]);
  const [progressiveJackpot, setProgressiveJackpot] = useState<number>(
    PROGRESSIVE_JACKPOT_SEED
  );
  const [istDayKey, setIstDayKey] = useState<string>(() => getIstDateKey());
  const [nextResetIso, setNextResetIso] = useState<string>(() =>
    getNextIstMidnightIso()
  );

  // 5-column x 3-row vertical scrolling reel choreography state
  const [displayGrid, setDisplayGrid] = useState<Grid5x3>(INITIAL_GRID);
  const [prevGrid, setPrevGrid] = useState<Grid5x3>(INITIAL_GRID);
  const [reelPhases, setReelPhases] = useState<ReelPhases5>(IDLE_PHASES);
  const [spinNonce, setSpinNonce] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [betIndex, setBetIndex] = useState<number>(1); // Default 1,000
  const [matchedPaylines, setMatchedPaylines] = useState<SlotMatchedPayline[]>([]);
  const [lastWinCredits, setLastWinCredits] = useState(0);
  const [lastJackpotBonus, setLastJackpotBonus] = useState(0);
  const [lastWinTier, setLastWinTier] = useState<SlotWinTier>("NONE");
  const [showBigWin, setShowBigWin] = useState(false);
  const [turboMode, setTurboMode] = useState(false);
  const [autoSpinsLeft, setAutoSpinsLeft] = useState(0);
  const [tickerIdx, setTickerIdx] = useState(0);
  const [isAnticipationActive, setIsAnticipationActive] = useState(false);

  // Single-screen modal overlay state (pauses game while open)
  const [activeOverlay, setActiveOverlay] = useState<ActiveOverlay>("none");
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Permanent Profile & Auth modal state (Register / Login / Logout)
  const [authTab, setAuthTab] = useState<"register" | "login">("register");
  const [profileName, setProfileName] = useState("");
  const [profilePoppoId, setProfilePoppoId] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profilePassword, setProfilePassword] = useState("");
  const [profileDp, setProfileDp] = useState<string>(SLOT_PRESET_AVATARS[0].id);
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginVerifyPhone, setLoginVerifyPhone] = useState("");
  const [needsPasswordSetup, setNeedsPasswordSetup] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingDp, setSavingDp] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [claimingDaily, setClaimingDaily] = useState(false);
  const initialEmptyGiftPromptedRef = useRef(false);

  // Wallet form state
  const [redeemTargetId, setRedeemTargetId] = useState("");
  const [redeemCoinsInput, setRedeemCoinsInput] = useState("500");
  const [redeeming, setRedeeming] = useState(false);
  const [convertCoinsInput, setConvertCoinsInput] = useState("5000");
  const [converting, setConverting] = useState(false);

  const timersRef = useRef<number[]>([]);
  const mountedRef = useRef(true);
  const lastMidnightRefreshKeyRef = useRef<string>(getIstDateKey());
  const displayGridRef = useRef<Grid5x3>(INITIAL_GRID);

  const betCredits = SLOT_BET_OPTIONS[betIndex] ?? SLOT_BET_OPTIONS[0];
  const isGamePaused = activeOverlay !== "none" || showSplashLoader;

  useEffect(() => {
    displayGridRef.current = displayGrid;
  }, [displayGrid]);

  const clearSpinTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearSpinTimers();
      stopSlotCelebrationSound();
    };
  }, [clearSpinTimers]);

  useEffect(() => {
    setSlotAudioMuted(muted);
  }, [muted]);

  // Preload all 6 3D bioluminescent assets in parallel for instant reel clarity
  useEffect(() => {
    let settled = 0;
    let cancelled = false;
    const total = SLOT_PRELOAD_IMAGE_URLS.length;

    SLOT_PRELOAD_IMAGE_URLS.forEach((url) => {
      const img = new Image();
      const markDone = () => {
        if (cancelled) return;
        settled += 1;
        setAssetsLoadedCount(settled);
      };
      img.onload = markDone;
      img.onerror = markDone;
      img.src = url;
    });

    // Safety failsafe so the splash loader never hangs even on slow networks
    const failsafe = window.setTimeout(() => {
      if (!cancelled) {
        setAssetsLoadedCount(total);
        setOverviewHydrated(true);
      }
    }, 2600);

    return () => {
      cancelled = true;
      window.clearTimeout(failsafe);
    };
  }, []);

  // Synchronize loader progress bar with actual asset preload + server overview hydration
  useEffect(() => {
    if (!showSplashLoader) return;
    const totalAssets = Math.max(1, SLOT_PRELOAD_IMAGE_URLS.length);
    const assetShare = Math.round((assetsLoadedCount / totalAssets) * 68);
    const apiShare = overviewHydrated ? 32 : 8;
    const nextProgress = Math.min(100, assetShare + apiShare);
    setLoaderProgress(nextProgress);

    if (assetsLoadedCount < totalAssets) {
      setLoaderStatus("Polishing 3D bioluminescent reef symbols...");
    } else if (!overviewHydrated) {
      setLoaderStatus("Syncing live wallet leaderboard & jackpot...");
    } else {
      setLoaderStatus("Reef Treasures ready!");
      const doneTimer = window.setTimeout(() => {
        if (mountedRef.current) setShowSplashLoader(false);
      }, 360);
      return () => window.clearTimeout(doneTimer);
    }
  }, [assetsLoadedCount, overviewHydrated, showSplashLoader]);

  // 1-second clock for Daily 1 Lakh Gift & 12:00 AM IST midnight reset
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Rotate top live wallet leader ticker gently every 4 seconds
  useEffect(() => {
    if (leaderboard.length <= 1) return;
    const id = window.setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % Math.min(leaderboard.length, 6));
    }, 4000);
    return () => window.clearInterval(id);
  }, [leaderboard.length]);

  // Lock page scroll while full-screen slot machine is open
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const loadOverview = useCallback(
    async (forceSheetRefresh = false) => {
      try {
        const res = await fetchSlotOverview(
          playerTokenRef.current || undefined,
          forceSheetRefresh
        );
        if (!mountedRef.current) return;
        setConfig(res.config);
        setProfile(res.profile);
        if (res.sessionToken) {
          updatePlayerToken(res.sessionToken);
        }
        setLeaderboard(res.leaderboard);
        if (Array.isArray(res.recentTop3Winners)) {
          setRecentTop3Winners(res.recentTop3Winners);
        }
        setRedemptions(res.redemptions);
        setProgressiveJackpot(
          typeof res.progressiveJackpotCredits === "number"
            ? res.progressiveJackpotCredits
            : PROGRESSIVE_JACKPOT_SEED
        );
        setIstDayKey(res.istDayKey || getIstDateKey());
        setNextResetIso(res.nextResetIso || getNextIstMidnightIso());
        if (res.profile) {
          setProfileName(res.profile.name);
          setProfilePoppoId(res.profile.poppoId);
          setProfilePhone(res.profile.phone || "");
          setProfileDp(res.profile.dp || SLOT_PRESET_AVATARS[0].id);
          setRedeemTargetId((prev) => prev || res.profile?.poppoId || "");
          if (
            !initialEmptyGiftPromptedRef.current &&
            res.profile.credits < SLOT_BET_OPTIONS[0]
          ) {
            initialEmptyGiftPromptedRef.current = true;
            setActiveOverlay("dailyGift");
          }
        }
      } catch (error) {
        onToast(
          error instanceof Error ? error.message : "Unable to load Reef Treasures"
        );
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setOverviewHydrated(true);
        }
      }
    },
    [onToast, updatePlayerToken]
  );

  useEffect(() => {
    void loadOverview(false);
  }, [loadOverview]);

  // Immediately refresh user balances & leaderboard from Google Sheet whenever an Admin performs an update action
  useEffect(() => {
    if (!refreshSignal) return;
    void loadOverview(true);
  }, [refreshSignal, loadOverview]);

  // Auto-refresh Daily Leaderboard right at 12:00 AM IST midnight for every user
  useEffect(() => {
    const currentIstKey = getIstDateKey(nowMs);
    if (currentIstKey !== lastMidnightRefreshKeyRef.current) {
      lastMidnightRefreshKeyRef.current = currentIstKey;
      void loadOverview(true);
    }
  }, [nowMs, loadOverview]);

  // Keep Today's 24h Ranking live while the Ranking popup is open
  useEffect(() => {
    if (activeOverlay !== "ranking") return;
    const timer = window.setInterval(() => {
      void loadOverview(true);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [activeOverlay, loadOverview]);

  const openOverlayAndPause = useCallback(
    (overlay: ActiveOverlay) => {
      setActiveOverlay(overlay);
      if (overlay === "ranking") {
        void loadOverview(true);
      }
    },
    [loadOverview]
  );

  const groupedRecentTop3 = useMemo(() => {
    const map = new Map<string, SlotPublicTop3WinnerRecord[]>();
    for (const rec of recentTop3Winners) {
      const list = map.get(rec.istDayKey) || [];
      list.push(rec);
      map.set(rec.istDayKey, list);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([dayKey, rows]) => ({
        istDayKey: dayKey,
        rows: [...rows].sort((a, b) => a.rank - b.rank),
      }));
  }, [recentTop3Winners]);

  const handleSessionExpiredError = useCallback(
    (error: unknown, fallbackMessage: string) => {
      if (error instanceof ApiError && (error.status === 401 || error.authRequired)) {
        updatePlayerToken("");
        setProfile(null);
        setRedemptions([]);
        setAutoSpinsLeft(0);
        setAuthTab("login");
        setActiveOverlay("profile");
        onToast(error.message || "Please login to continue playing.");
        return;
      }
      onToast(error instanceof Error ? error.message : fallbackMessage);
    },
    [onToast, updatePlayerToken]
  );

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_MUTED_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const dailyCooldownMs = useMemo(() => {
    if (!profile?.lastDailyClaimIso) return 0;
    const lastTs = Date.parse(profile.lastDailyClaimIso);
    if (Number.isNaN(lastTs)) return 0;
    const claimedTodayIst = getIstDateKey(lastTs) === getIstDateKey(nowMs);
    if (!claimedTodayIst) return 0;
    const midnightTarget = Date.parse(getNextIstMidnightIso(nowMs));
    if (Number.isNaN(midnightTarget)) return 0;
    return Math.max(0, midnightTarget - nowMs);
  }, [profile?.lastDailyClaimIso, nowMs]);

  const istResetCountdownMs = useMemo(() => {
    const target = Date.parse(nextResetIso);
    if (Number.isNaN(target)) return 0;
    return Math.max(0, target - nowMs);
  }, [nextResetIso, nowMs]);

  const minBetCredits = SLOT_BET_OPTIONS[0];
  const isWalletEmpty = Boolean(profile) && (profile?.credits || 0) < minBetCredits;
  const canClaimDaily = Boolean(profile) && dailyCooldownMs === 0;

  const pendingCoins = useMemo(
    () =>
      redemptions
        .filter((r) => r.status === "PENDING")
        .reduce((sum, r) => sum + Math.max(0, Number(r.coins || 0)), 0),
    [redemptions]
  );

  const availableCoins = Math.max(0, (profile?.poppoCoins || 0) - pendingCoins);

  const winningCellKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const line of matchedPaylines) {
      for (const [c, r] of line.cells) {
        keys.add(`${c}-${r}`);
      }
    }
    return keys;
  }, [matchedPaylines]);

  const handleBetDown = () => {
    if (isSpinning || isGamePaused) return;
    setBetIndex((prev) => Math.max(0, prev - 1));
  };

  const handleBetUp = () => {
    if (isSpinning || isGamePaused) return;
    setBetIndex((prev) => Math.min(SLOT_BET_OPTIONS.length - 1, prev + 1));
  };

  const handleSelectBetAmount = (amount: number) => {
    if (isSpinning || isGamePaused) return;
    const idx = SLOT_BET_OPTIONS.findIndex((opt) => opt === amount);
    if (idx !== -1) {
      setBetIndex(idx);
    }
  };

  const quickBetChips = [
    { label: "1K", amount: 1000 },
    { label: "10K", amount: 10000 },
    { label: "50K", amount: 50000 },
    { label: "1L", amount: 100000 },
    { label: "MAX 2.4L", amount: 240000 },
  ] as const;

  const handleLightningToggle = () => {
    if (isGamePaused) return;
    if (autoSpinsLeft > 0) {
      setAutoSpinsLeft(0);
      setTurboMode(false);
      onToast("Auto-spin stopped");
    } else if (!turboMode) {
      setTurboMode(true);
      onToast("Turbo spin ON — tap again for Auto 5x");
    } else {
      setAutoSpinsLeft(5);
      onToast("Turbo Auto 5x started");
    }
  };

  const applyAuthenticatedProfileResponse = (res: {
    sessionToken?: string;
    profile: SlotPlayerProfile;
    overview: {
      config: SlotGameConfig;
      leaderboard: SlotLeaderboardRow[];
      redemptions: SlotRedemptionRecord[];
      progressiveJackpotCredits?: number;
      istDayKey?: string;
      nextResetIso?: string;
    };
    message: string;
  }) => {
    if (res.sessionToken) {
      updatePlayerToken(res.sessionToken);
    }
    setProfile(res.profile);
    setConfig(res.overview.config);
    setLeaderboard(res.overview.leaderboard);
    setRedemptions(res.overview.redemptions);
    setProgressiveJackpot(
      res.overview.progressiveJackpotCredits ?? PROGRESSIVE_JACKPOT_SEED
    );
    setIstDayKey(res.overview.istDayKey || getIstDateKey());
    setNextResetIso(res.overview.nextResetIso || getNextIstMidnightIso());
    setProfileName(res.profile.name);
    setProfilePoppoId(res.profile.poppoId);
    setProfilePhone(res.profile.phone || "");
    setProfileDp(res.profile.dp || SLOT_PRESET_AVATARS[0].id);
    setRedeemTargetId(res.profile.poppoId);
    setProfilePassword("");
    setLoginPassword("");
    setLoginVerifyPhone("");
    setNeedsPasswordSetup(false);
    setActiveOverlay("none");
    onToast(res.message);
    playCoinRewardSound(muted);
  };

  const handleRegisterProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = profilePoppoId.trim();
    const cleanName = profileName.trim();
    const cleanPhone = profilePhone.trim();
    const phoneDigits = cleanPhone.replace(/\D/g, "");

    if (!cleanId || !cleanName || !cleanPhone) {
      onToast("Please enter your Poppo ID, Display Name, and Phone Number");
      return;
    }
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      onToast("Please enter a valid 10–15 digit phone number");
      return;
    }
    if (profilePassword.length < 4) {
      onToast("Please create a password / PIN (at least 4 characters)");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await registerSlotProfile({
        poppoId: cleanId,
        name: cleanName,
        phone: cleanPhone,
        password: profilePassword,
        dp: profileDp,
      });
      applyAuthenticatedProfileResponse(res);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409 && (error.field === "poppoId" || error.field === "phone")) {
        setLoginIdentifier(error.field === "phone" ? cleanPhone : cleanId);
        setAuthTab("login");
      }
      onToast(error instanceof Error ? error.message : "Could not create profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLoginProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanIdentifier = loginIdentifier.trim();
    if (!cleanIdentifier) {
      onToast("Enter your registered Poppo ID or Phone Number");
      return;
    }
    if (loginPassword.length < 4) {
      onToast("Enter your password / PIN (at least 4 characters)");
      return;
    }
    if (needsPasswordSetup && loginVerifyPhone.replace(/\D/g, "").length < 10) {
      onToast("Enter your registered 10–15 digit phone number to verify ownership");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await loginSlotProfile({
        identifier: cleanIdentifier,
        password: loginPassword,
        verifyPhone: needsPasswordSetup ? loginVerifyPhone.trim() : undefined,
      });
      applyAuthenticatedProfileResponse(res);
    } catch (error) {
      if (error instanceof ApiError && error.needsPasswordSetup) {
        setNeedsPasswordSetup(true);
      }
      onToast(error instanceof Error ? error.message : "Could not login");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const cleanName = profileName.trim();
    if (cleanName.length < 2) {
      onToast("Please enter a display name (at least 2 characters)");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await saveSlotProfile(
        {
          name: cleanName,
          dp: profileDp,
        },
        playerTokenRef.current || undefined
      );
      applyAuthenticatedProfileResponse({
        ...res,
        sessionToken: playerTokenRef.current || undefined,
      });
    } catch (error) {
      handleSessionExpiredError(error, "Could not update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogoutProfile = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logoutSlotProfile(playerTokenRef.current || undefined);
    } catch {
      // Clear local session state even if network hiccups during logout
    } finally {
      updatePlayerToken("");
      setAutoSpinsLeft(0);
      setProfile(null);
      setRedemptions([]);
      setProfileName("");
      setProfilePoppoId("");
      setProfilePhone("");
      setProfilePassword("");
      setLoginIdentifier("");
      setLoginPassword("");
      setLoginVerifyPhone("");
      setNeedsPasswordSetup(false);
      setAuthTab("login");
      setActiveOverlay("none");
      setLoggingOut(false);
      onToast("Logged out safely. Sign in anytime with your Poppo ID or Phone.");
    }
  };

  const autoSaveLoggedInDp = async (nextDp: string) => {
    if (!profile) return;
    const safeName = profileName.trim().length >= 2 ? profileName.trim() : profile.name;
    setSavingDp(true);
    try {
      const res = await saveSlotProfile(
        {
          name: safeName,
          dp: nextDp,
        },
        playerTokenRef.current || undefined
      );
      if (!mountedRef.current) return;
      setProfile(res.profile);
      setProfileName(res.profile.name);
      setProfileDp(res.profile.dp || nextDp);
      if (res.overview) {
        setConfig(res.overview.config);
        setLeaderboard(res.overview.leaderboard);
        setRedemptions(res.overview.redemptions);
      }
      onToast(res.message);
    } catch (error) {
      handleSessionExpiredError(error, "Could not save DP to Google Sheet");
    } finally {
      if (mountedRef.current) {
        setSavingDp(false);
      }
    }
  };

  const handleSelectLoggedInPresetDp = (presetId: string) => {
    setProfileDp(presetId);
    if (profile && !savingDp) {
      void autoSaveLoggedInDp(presetId);
    }
  };

  const handleDpFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onToast("Please choose a valid image file (PNG, JPG, WebP)");
      e.target.value = "";
      return;
    }
    try {
      const dataUrl = await compressDpImageFile(file);
      setProfileDp(dataUrl);
      if (profile) {
        await autoSaveLoggedInDp(dataUrl);
      } else {
        onToast("Photo ready — click Create Permanent Profile to save!");
      }
    } catch (error) {
      onToast(
        error instanceof Error ? error.message : "Could not process image"
      );
    } finally {
      e.target.value = "";
    }
  };

  const openDailyGiftOverlay = () => {
    if (!profile) {
      openOverlayAndPause("profile");
      onToast("Login or create your free profile to claim 1,00,000 Daily Free Credits!");
      return;
    }
    openOverlayAndPause("dailyGift");
  };

  const handleClaimDaily = async () => {
    if (!profile) {
      openOverlayAndPause("profile");
      return;
    }
    if (!canClaimDaily) {
      openOverlayAndPause("dailyGift");
      onToast(
        `Today's 1 Lakh Gift is already claimed. Next unlocks at 12:00 AM IST (${formatCountdown(dailyCooldownMs)} left).`
      );
      return;
    }
    if (claimingDaily) return;

    setClaimingDaily(true);
    try {
      unlockSlotAudio();
      const res = await claimSlotDailyReward(playerTokenRef.current || undefined);
      setProfile(res.profile);
      if (Array.isArray(res.leaderboard)) {
        setLeaderboard(res.leaderboard);
      }
      playCoinRewardSound(muted);
      setActiveOverlay("none");
      onToast(res.message);
    } catch (error) {
      handleSessionExpiredError(error, "Daily 1 Lakh gift unlocks at 12:00 AM IST");
    } finally {
      setClaimingDaily(false);
    }
  };

  const triggerSpin = useCallback(async () => {
    if (isSpinning || isGamePaused) return;
    if (!profile) {
      openOverlayAndPause("profile");
      onToast(
        "Login or create your unique profile to claim 1,00,000 free fun credits"
      );
      return;
    }
    if (profile.credits < SLOT_BET_OPTIONS[0]) {
      setAutoSpinsLeft(0);
      openOverlayAndPause("dailyGift");
      return;
    }
    if (profile.credits < betCredits) {
      setAutoSpinsLeft(0);
      onToast(
        "Not enough credits for this stake — lower your bet or tap the Gift icon for your Daily 1 Lakh refill."
      );
      return;
    }

    clearSpinTimers();
    stopSlotCelebrationSound();
    unlockSlotAudio();

    const snapshotPrev = displayGridRef.current;
    setPrevGrid(snapshotPrev);
    setSpinNonce((n) => n + 1);
    setIsSpinning(true);
    setIsAnticipationActive(false);
    setMatchedPaylines([]);
    setLastWinCredits(0);
    setLastJackpotBonus(0);
    setLastWinTier("NONE");
    setShowBigWin(false);
    setReelPhases(SPINNING_PHASES);
    playSpinLaunchSound(muted);

    try {
      const response = await spinSlotReels(
        betCredits,
        playerTokenRef.current || undefined
      );
      if (!mountedRef.current) return;

      const finalGrid = toGrid5x3(response.grid);
      const nearMissSet = new Set<number>(response.nearMissCols || []);

      // Authentic left-to-right staggered top-to-bottom cascade stops
      // When Reels 4 or 5 trigger Near-Miss Anticipation, add dramatic slow-down + cyan-gold rim glow!
      const baseDelays = turboMode
        ? [280, 410, 540, 670, 800]
        : [480, 700, 920, 1140, 1360];
      const settleDuration = turboMode ? 220 : 340;
      const anticipationExtraMs = turboMode ? 360 : 620;

      const stopSchedule: number[] = [];
      let extraShift = 0;

      for (let colIdx = 0; colIdx < 5; colIdx++) {
        if (nearMissSet.has(colIdx)) {
          const antStart =
            colIdx > 0 ? stopSchedule[colIdx - 1] + 90 : baseDelays[colIdx];
          extraShift += anticipationExtraMs;

          // Trigger anticipation highlight & rising chime right after the preceding reel locks
          const antTimer = window.setTimeout(() => {
            if (!mountedRef.current) return;
            setIsAnticipationActive(true);
            setReelPhases((prev) => {
              const next = [...prev] as ReelPhases5;
              if (next[colIdx] === "spinning") {
                next[colIdx] = "anticipating";
              }
              return next;
            });
            playAnticipationSound(muted);
          }, antStart);
          timersRef.current.push(antTimer);
        }

        const colStopAt = baseDelays[colIdx] + extraShift;
        stopSchedule.push(colStopAt);

        const settleTimer = window.setTimeout(() => {
          if (!mountedRef.current) return;
          setDisplayGrid((prev) => {
            const next = [...prev] as Grid5x3;
            next[colIdx] = finalGrid[colIdx];
            return next;
          });
          setReelPhases((prev) => {
            const next = [...prev] as ReelPhases5;
            next[colIdx] = "settling";
            return next;
          });
          playReelLockSound(colIdx, muted);

          // Transition from elastic settle bounce into crisp idle state
          const idleTimer = window.setTimeout(() => {
            if (!mountedRef.current) return;
            setReelPhases((prev) => {
              const next = [...prev] as ReelPhases5;
              next[colIdx] = "idle";
              return next;
            });

            if (colIdx === 4) {
              clearSpinTimers();
              setIsSpinning(false);
              setIsAnticipationActive(false);
              setProfile(response.profile);
              setLeaderboard(response.leaderboard);
              setConfig(response.config);
              setProgressiveJackpot(response.progressiveJackpotCredits);
              setIstDayKey(response.istDayKey || getIstDateKey());
              setNextResetIso(
                response.nextResetIso || getNextIstMidnightIso()
              );
              setMatchedPaylines(response.matchedPaylines);
              setLastWinCredits(response.totalWinCredits);
              setLastJackpotBonus(response.jackpotWonCredits || 0);
              setLastWinTier(response.winTier);

              if (response.totalWinCredits > 0) {
                playSlotWinSound(response.winTier, muted);
                if (
                  response.winTier === "BIG" ||
                  response.winTier === "MEGA" ||
                  response.winTier === "JACKPOT"
                ) {
                  setShowBigWin(true);
                  setAutoSpinsLeft(0);
                }
              }

              // Automatically open Daily 1 Lakh Gift popup whenever wallet drops empty (< min bet 500)
              if (response.profile.credits < SLOT_BET_OPTIONS[0]) {
                setAutoSpinsLeft(0);
                const emptyPopupTimer = window.setTimeout(() => {
                  if (!mountedRef.current) return;
                  openOverlayAndPause("dailyGift");
                }, 420);
                timersRef.current.push(emptyPopupTimer);
              }
            }
          }, settleDuration);
          timersRef.current.push(idleTimer);
        }, colStopAt);
        timersRef.current.push(settleTimer);
      }
    } catch (error) {
      clearSpinTimers();
      setReelPhases(IDLE_PHASES);
      setIsSpinning(false);
      setIsAnticipationActive(false);
      setAutoSpinsLeft(0);
      handleSessionExpiredError(error, "Spin could not complete");
    }
  }, [
    isSpinning,
    isGamePaused,
    profile,
    betCredits,
    clearSpinTimers,
    muted,
    turboMode,
    onToast,
    openOverlayAndPause,
    handleSessionExpiredError,
  ]);

  // Auto-spin engine automatically pauses when Ranking/Wallet/Profile/Paytable/BigWin/Loader is open
  useEffect(() => {
    if (autoSpinsLeft <= 0 || isSpinning || showBigWin || isGamePaused) return;
    const id = window.setTimeout(
      () => {
        setAutoSpinsLeft((prev) => Math.max(0, prev - 1));
        void triggerSpin();
      },
      turboMode ? 480 : 800
    );
    return () => window.clearTimeout(id);
  }, [
    autoSpinsLeft,
    isSpinning,
    showBigWin,
    isGamePaused,
    turboMode,
    triggerSpin,
  ]);

  const handleRedeemCoins = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      openOverlayAndPause("profile");
      return;
    }
    const coins = Math.round(Number(redeemCoinsInput || 0));
    if (!Number.isFinite(coins) || coins < config.minRedeemCoins) {
      onToast(
        `Minimum redemption is ${formatIndianCredits(config.minRedeemCoins)} Poppo Coins`
      );
      return;
    }
    setRedeeming(true);
    try {
      const res = await redeemSlotPoppoCoins(
        {
          targetPoppoId: redeemTargetId.trim() || profile.poppoId,
          coins,
        },
        playerTokenRef.current || undefined
      );
      setProfile(res.profile);
      setRedemptions(res.redemptions);
      onToast(res.message);
      playCoinRewardSound(muted);
    } catch (error) {
      handleSessionExpiredError(error, "Could not submit redemption");
    } finally {
      setRedeeming(false);
    }
  };

  const handleConvertCoins = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      openOverlayAndPause("profile");
      return;
    }
    const coins = Math.round(Number(convertCoinsInput || 0));
    if (!Number.isFinite(coins) || coins <= 0) {
      onToast("Enter a valid Poppo Coin amount to convert");
      return;
    }
    setConverting(true);
    try {
      const res = await convertSlotCoinsToCredits(
        { coins },
        playerTokenRef.current || undefined
      );
      setProfile(res.profile);
      if (Array.isArray(res.leaderboard)) {
        setLeaderboard(res.leaderboard);
      }
      onToast(res.message);
      playCoinRewardSound(muted);
    } catch (error) {
      handleSessionExpiredError(error, "Conversion failed");
    } finally {
      setConverting(false);
    }
  };

  const estimatedConvertedCredits = useMemo(() => {
    const c = Math.max(0, Math.round(Number(convertCoinsInput || 0)));
    const unit = Math.max(1, config.coinsPerConversionUnit || 5000);
    const rate = Math.max(1, config.creditsPerConversionUnit || 100000);
    return Math.floor((c / unit) * rate);
  }, [
    convertCoinsInput,
    config.coinsPerConversionUnit,
    config.creditsPerConversionUnit,
  ]);

  const currentTickerLeader = leaderboard[tickerIdx] || leaderboard[0] || null;
  const selfRank = useMemo(() => {
    if (!profile) return null;
    const found = leaderboard.find((row) => row.poppoId === profile.poppoId);
    return found ? found.rank : null;
  }, [leaderboard, profile]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex h-dvh w-screen flex-col justify-between overflow-hidden bg-[#040B1B] text-white select-none"
    >
      {/* DEDICATED GAME LOADING SPLASH SCREEN (Asset Preload + Overview Hydration) */}
      <SlotGameLoader
        visible={showSplashLoader}
        progress={loaderProgress}
        statusText={loaderStatus}
      />

      {/* LAYERED 3D BIOLUMINESCENT DEEP-SEA AQUARIUM ATMOSPHERE */}
      <UnderwaterAtmosphere />

      {/* DUAL PREMIUM BIG WIN CELEBRATION WITH COLLECT BUTTON */}
      <BigWinCelebration
        tier={lastWinTier}
        amount={lastWinCredits}
        jackpotBonus={lastJackpotBonus}
        visible={showBigWin}
        muted={muted}
        onDismiss={() => setShowBigWin(false)}
      />

      {/* ==================================================================== */}
      {/* TOP ANCHORED HUD BAR: ZERO OVERLAPS, CRISP ALIGNMENT ACROSS DEVICES  */}
      {/* ==================================================================== */}
      <header className="relative z-20 shrink-0 px-2.5 pt-2 pb-1 sm:px-5 sm:pt-3">
        <div className="mx-auto flex w-full max-w-[740px] flex-col gap-1.5">
          {/* Primary Anchored HUD Row: Left Wallet Anchors | Right Ranking & Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cyan-300/25 bg-[#071530]/85 px-2 py-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.45)] backdrop-blur-md sm:flex-nowrap sm:px-2.5">
            {/* Left Group: Profile + Fun Credits + Poppo Coins (Strictly Anchored, h-10) */}
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => openOverlayAndPause("profile")}
                title={
                  profile
                    ? `${profile.name} (ID ${profile.poppoId})`
                    : "Register Free Profile"
                }
                className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[#F5C451]/45 bg-[#0C2147] px-1.5 pr-2.5 text-left transition-colors hover:border-[#F5C451]/80 hover:bg-[#132E5E]"
              >
                {profile ? (
                  <PlayerDpAvatar dp={profile.dp} name={profile.name} size="sm" />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-b from-[#22D3EE] to-[#0284C7] text-[#041126]">
                    <UserPlus className="h-3.5 w-3.5" />
                  </span>
                )}
                <span className="hidden max-w-[74px] truncate text-xs font-bold text-white md:inline">
                  {profile ? profile.name : "Join"}
                </span>
              </button>

              {/* Anchored Fun Credit Wallet Display */}
              <div className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-cyan-300/35 bg-[#051026]/95 pl-2.5 pr-1 shadow-inner">
                <div className="leading-tight">
                  <p className="text-[9px] font-bold tracking-wider text-cyan-200/75 uppercase">
                    Credits
                  </p>
                  <p className="font-mono-tabular text-xs font-extrabold text-[#FFE57F] sm:text-sm">
                    {loading ? "..." : formatIndianCredits(profile?.credits || 0)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    canClaimDaily || isWalletEmpty
                      ? openDailyGiftOverlay()
                      : openOverlayAndPause("wallet")
                  }
                  aria-label="Open Daily 1 Lakh Gift or Wallet"
                  title={
                    canClaimDaily || isWalletEmpty
                      ? "Claim Daily 1,00,000 Free Gift (12:00 AM IST)"
                      : "Open Poppo Coin Wallet"
                  }
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-b from-[#22D3EE] to-[#0284C7] text-[#041126] shadow-xs transition-colors hover:brightness-110"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.8]" />
                </button>
              </div>

              {/* Anchored Poppo Coins Balance Display */}
              <button
                type="button"
                onClick={() => openOverlayAndPause("wallet")}
                title="Open Poppo Coin Reward Wallet"
                className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[#F5C451]/45 bg-[#121D3D]/95 px-2.5 shadow-inner transition-colors hover:border-[#FDE047]/80 hover:bg-[#192852]"
              >
                <Coins className="h-4 w-4 shrink-0 text-[#FACC15]" />
                <div className="text-left leading-tight">
                  <p className="text-[9px] font-bold tracking-wider text-amber-200/80 uppercase">
                    Coins
                  </p>
                  <p className="font-mono-tabular text-xs font-extrabold text-white sm:text-sm">
                    {loading
                      ? "..."
                      : formatIndianCredits(profile?.poppoCoins || 0)}
                  </p>
                </div>
              </button>
            </div>

            {/* Right Group: Prominently Anchored RANKING Button + Utility Controls (All h-10) */}
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => openOverlayAndPause("ranking")}
                aria-label="Daily Wallet Ranking"
                title="Daily 12:00 AM IST Wallet Leaderboard (Pauses Game)"
                className={`flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold shadow-sm transition-colors sm:px-3.5 ${
                  activeOverlay === "ranking"
                    ? "border-[#FDE047] bg-gradient-to-b from-[#06B6D4] to-[#0E7490] text-white"
                    : "border-[#F5C451]/80 bg-gradient-to-b from-[#D97706] via-[#B45309] to-[#78350F] text-[#FFFBEB] hover:brightness-110"
                }`}
              >
                <Trophy className="h-4 w-4 shrink-0 text-[#FDE047]" />
                <span>Ranking</span>
                {selfRank && (
                  <span className="font-mono-tabular hidden rounded bg-black/35 px-1.5 py-0.5 text-[10px] font-black text-[#FFE57F] sm:inline">
                    #{selfRank}
                  </span>
                )}
              </button>

              <button
                type="button"
                disabled={claimingDaily}
                onClick={openDailyGiftOverlay}
                title={
                  canClaimDaily || !profile
                    ? `Claim ${formatIndianCredits(config.dailyRewardCredits)} Daily Free Credits (12:00 AM IST Reset)`
                    : `Next 1,00,000 Free Gift at 12:00 AM IST (${formatCountdown(dailyCooldownMs)})`
                }
                aria-label="Daily 1 Lakh Free Credits (12 AM IST)"
                className={`relative flex h-10 shrink-0 flex-col items-center justify-center rounded-xl border px-2 transition-all sm:min-w-[42px] ${
                  !profile || canClaimDaily
                    ? "border-[#FEF08A]/90 bg-gradient-to-b from-[#FBBF24] via-[#F59E0B] to-[#B45309] text-white shadow-[0_0_16px_rgba(251,191,36,0.5),inset_0_1.5px_0_rgba(255,255,255,0.55)] hover:brightness-110"
                    : "border-cyan-300/25 bg-[#0A1D3D]/85 text-cyan-100/70 hover:border-amber-300/45 hover:text-amber-200"
                }`}
              >
                {(!profile || canClaimDaily) && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 -right-1 flex h-3.5 items-center rounded-full border border-[#FEF08A] bg-[#061830] px-1 text-[8px] leading-none font-black text-[#FEF08A]"
                  >
                    1L
                  </span>
                )}
                <Gift className={`h-3.5 w-3.5 ${!profile || canClaimDaily ? "animate-bounce" : ""}`} />
                {profile && !canClaimDaily && (
                  <span className="font-mono-tabular mt-0.5 text-[8px] leading-none font-bold text-amber-200/85">
                    {formatCountdown(dailyCooldownMs).slice(0, 5)}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => openOverlayAndPause("paytable")}
                aria-label="Paytable and 20 paylines"
                title="3D Fish Paytable & 20 Paylines"
                className="flex h-10 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F5C451]/45 bg-[#122040] text-[#FFE57F] transition-colors hover:bg-[#1A2F5E] sm:w-10"
              >
                <Grid3X3 className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? "Unmute sound" : "Mute sound"}
                title={muted ? "Unmute Audio" : "Mute Audio"}
                className="flex h-10 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/30 bg-[#0D2147] text-cyan-100 transition-colors hover:bg-[#16336B] sm:w-10"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-rose-300" />
                ) : (
                  <Volume2 className="h-4 w-4 text-[#67E8F9]" />
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Exit game"
                title="Exit to Portal"
                className="flex h-10 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-300/30 bg-[#2C1232]/90 text-white transition-colors hover:bg-rose-700/85 sm:w-10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Slim Sub-Bar: Left Live Wallet Leader Ticker | Right Live Progressive Reef Jackpot */}
          <div className="flex h-7 items-center justify-between gap-2 rounded-xl border border-cyan-300/20 bg-[#041026]/80 px-2.5 text-[11px] backdrop-blur-sm">
            <div className="flex min-w-0 items-center gap-1.5 truncate">
              <span className="shrink-0 font-black tracking-wide text-[#22D3EE]">
                TOP WALLET
              </span>
              <span aria-hidden="true" className="text-white/30">
                ·
              </span>
              {currentTickerLeader ? (
                <span className="truncate font-medium text-cyan-50/90">
                  <strong className="text-white">
                    #{currentTickerLeader.rank} {currentTickerLeader.name}
                  </strong>{" "}
                  holds{" "}
                  <strong className="font-mono-tabular text-[#FFE57F]">
                    {formatIndianCredits(
                      currentTickerLeader.currentCredits ||
                        currentTickerLeader.totalScore
                    )}
                  </strong>{" "}
                  Credits
                </span>
              ) : (
                <span className="truncate font-medium text-cyan-100/80">
                  Ranked by live Fun Credit balance · Resets 12:00 AM IST
                </span>
              )}
            </div>

            <div
              title="Progressive Reef Jackpot — Awarded on 5× Golden Imperial Koi Wilds"
              className="flex shrink-0 items-center gap-1.5 rounded-md border border-[#F5C451]/55 bg-gradient-to-r from-[#2D1A06] via-[#4A2B0A] to-[#2D1A06] px-2 py-0.5 shadow-xs"
            >
              <Crown className="h-3 w-3 shrink-0 text-[#FDE047]" />
              <span className="hidden text-[9px] font-extrabold tracking-wider text-amber-200 uppercase sm:inline">
                Reef Jackpot
              </span>
              <span className="font-mono-tabular text-[11px] font-black text-[#FFE57F]">
                {formatIndianCredits(progressiveJackpot)}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* ==================================================================== */}
      {/* CENTER STAGE: ENLARGED 5×3 LIVE ROYAL CASINO REEL CABINET            */}
      {/* ==================================================================== */}
      <main className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-2 py-0.5 sm:px-5 sm:py-1">
        <div className="relative flex w-full min-w-[290px] max-w-[min(97vw,calc((100dvh-238px)*1.66),840px)] flex-col items-center sm:max-w-[min(93vw,calc((100dvh-248px)*1.66),900px)]">
          {/* Sculpted Royal 24K Gold Casino Top Crest Plaque */}
          <div className="relative z-20 -mb-2.5 flex items-center gap-2 rounded-t-2xl rounded-b-lg border-2 border-[#FEF08A] bg-gradient-to-b from-[#FFF9D8] via-[#F4C251] to-[#9A5B0B] px-5 py-1 shadow-[0_8px_22px_rgba(0,0,0,0.65),0_0_24px_rgba(245,196,81,0.45)] sm:px-7">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399]"
            />
            <span className="font-display text-[11px] font-black tracking-[0.18em] text-[#1A0D02] uppercase sm:text-sm">
              Samundra Khazana · 20 Lines
            </span>
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399]"
            />
          </div>

          {/* Outer Ornate 24K Gold & Chasing Marquee Bulb Casino Cabinet Frame */}
          <div
            className={`relative w-full rounded-[24px] border-[3px] bg-gradient-to-b from-[#FFF3C4] via-[#C98A26] to-[#683A09] p-2 transition-shadow duration-300 sm:p-2.5 ${
              isAnticipationActive
                ? "border-[#67E8F9] shadow-[0_28px_65px_-14px_rgba(0,0,0,0.88),0_0_52px_rgba(34,211,238,0.72)]"
                : matchedPaylines.length > 0 && !isSpinning
                  ? "border-[#FEF08A] shadow-[0_28px_65px_-14px_rgba(0,0,0,0.88),0_0_54px_rgba(250,204,21,0.58)]"
                  : "border-[#F5C451] shadow-[0_28px_65px_-14px_rgba(0,0,0,0.84),0_0_38px_rgba(245,196,81,0.28)]"
            }`}
          >
            {/* Top Chasing Casino Marquee Bulbs */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-[2px] right-6 left-6 z-20 flex items-center justify-between"
            >
              {Array.from({ length: 12 }).map((_, bulbIdx) => (
                <motion.span
                  key={`top-bulb-${bulbIdx}`}
                  animate={{
                    opacity:
                      matchedPaylines.length > 0 && !isSpinning
                        ? [0.45, 1, 0.45]
                        : [0.35, 0.95, 0.35],
                    scale:
                      matchedPaylines.length > 0 && !isSpinning
                        ? [0.85, 1.25, 0.85]
                        : [0.9, 1.1, 0.9],
                  }}
                  transition={{
                    duration: matchedPaylines.length > 0 && !isSpinning ? 0.45 : 1.4,
                    repeat: Infinity,
                    delay: (bulbIdx % 2) * 0.25,
                    ease: "easeInOut",
                  }}
                  className="h-1.5 w-1.5 rounded-full bg-[#FFFBEB] shadow-[0_0_8px_#FDE047,0_0_12px_#F59E0B] sm:h-2 sm:w-2"
                />
              ))}
            </div>

            {/* Bottom Chasing Casino Marquee Bulbs */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-6 bottom-[2px] left-6 z-20 flex items-center justify-between"
            >
              {Array.from({ length: 12 }).map((_, bulbIdx) => (
                <motion.span
                  key={`bot-bulb-${bulbIdx}`}
                  animate={{
                    opacity:
                      matchedPaylines.length > 0 && !isSpinning
                        ? [1, 0.45, 1]
                        : [0.95, 0.35, 0.95],
                    scale:
                      matchedPaylines.length > 0 && !isSpinning
                        ? [1.25, 0.85, 1.25]
                        : [1.1, 0.9, 1.1],
                  }}
                  transition={{
                    duration: matchedPaylines.length > 0 && !isSpinning ? 0.45 : 1.4,
                    repeat: Infinity,
                    delay: ((bulbIdx + 1) % 2) * 0.25,
                    ease: "easeInOut",
                  }}
                  className="h-1.5 w-1.5 rounded-full bg-[#FFFBEB] shadow-[0_0_8px_#FDE047,0_0_12px_#F59E0B] sm:h-2 sm:w-2"
                />
              ))}
            </div>

            {/* Left "20" Paylines Royal Enamel Medallion */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 -left-3 z-20 flex h-9 w-6 -translate-y-1/2 items-center justify-center rounded-lg border-2 border-[#FEF08A] bg-gradient-to-b from-[#B91C1C] via-[#991B1B] to-[#450A0A] text-[11px] font-black text-[#FFE57F] shadow-[0_4px_14px_rgba(0,0,0,0.65)] sm:-left-4 sm:h-10 sm:w-8 sm:text-xs"
            >
              20
            </div>
            {/* Right "20" Paylines Royal Enamel Medallion */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 -right-3 z-20 flex h-9 w-6 -translate-y-1/2 items-center justify-center rounded-lg border-2 border-[#FEF08A] bg-gradient-to-b from-[#B91C1C] via-[#991B1B] to-[#450A0A] text-[11px] font-black text-[#FFE57F] shadow-[0_4px_14px_rgba(0,0,0,0.65)] sm:-right-4 sm:h-10 sm:w-8 sm:text-xs"
            >
              20
            </div>

            {/* Inner Deep Royal-Sapphire Velvet Reel Chamber */}
            <div className="relative overflow-hidden rounded-[17px] border border-[#FDE047]/45 bg-gradient-to-b from-[#081530] via-[#040B1D] to-[#030816] p-1 shadow-[inset_0_16px_34px_rgba(0,0,0,0.82),inset_0_-14px_26px_rgba(0,0,0,0.75)] sm:p-1.5">
              {/* Subtle Overhead Casino Spotlight Rim Reflection */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 z-10 h-6 bg-gradient-to-b from-[#FEF08A]/12 to-transparent"
              />

              {/* 5 Independent GPU-Composited Vertical-Scrolling Reel Columns */}
              <div className="relative grid w-full grid-cols-5 divide-x divide-[#F5C451]/40">
                {([0, 1, 2, 3, 4] as const).map((colIdx) => (
                  <div key={colIdx} className="px-0.5">
                    <SlotReelColumn
                      colIdx={colIdx}
                      symbols={displayGrid[colIdx]}
                      prevSymbols={prevGrid[colIdx]}
                      phase={reelPhases[colIdx]}
                      spinNonce={spinNonce}
                      turboMode={turboMode}
                      hasAnyWin={!isSpinning && matchedPaylines.length > 0}
                      winningRows={[
                        !isSpinning && winningCellKeys.has(`${colIdx}-0`),
                        !isSpinning && winningCellKeys.has(`${colIdx}-1`),
                        !isSpinning && winningCellKeys.has(`${colIdx}-2`),
                      ]}
                    />
                  </div>
                ))}

                {/* Animated Glowing Laser Payline Vector Overlay (Straight + Teda-Meda) */}
                {!isSpinning && matchedPaylines.length > 0 && (
                  <svg
                    viewBox="0 0 500 300"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 z-20 h-full w-full"
                    aria-hidden="true"
                  >
                    <defs>
                      <filter
                        id="casinoLaserGlow"
                        x="-20%"
                        y="-20%"
                        width="140%"
                        height="140%"
                      >
                        <feGaussianBlur stdDeviation="3.5" result="blur" />
                        <feMerge>
                          <feMergeNode in="blur" />
                          <feMergeNode in="SourceGraphic" />
                        </feMerge>
                      </filter>
                    </defs>
                    {matchedPaylines.map((line, lineIdx) => {
                      const points = line.cells
                        .map(([c, r]) => `${c * 100 + 50},${r * 100 + 50}`)
                        .join(" ");
                      return (
                        <g key={line.paylineId} filter="url(#casinoLaserGlow)">
                          <motion.polyline
                            points={points}
                            fill="none"
                            stroke="#FFFBEB"
                            strokeWidth="10"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            initial={{ pathLength: 0, opacity: 0.35 }}
                            animate={{ pathLength: 1, opacity: [0.65, 0.95, 0.65] }}
                            transition={{
                              pathLength: {
                                duration: 0.38,
                                delay: lineIdx * 0.08,
                                ease: "easeOut",
                              },
                              opacity: {
                                duration: 1.1,
                                repeat: Infinity,
                                ease: "easeInOut",
                              },
                            }}
                          />
                          <motion.polyline
                            points={points}
                            fill="none"
                            stroke={line.color}
                            strokeWidth="5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            initial={{ pathLength: 0, opacity: 0.7 }}
                            animate={{ pathLength: 1, opacity: 1 }}
                            transition={{
                              duration: 0.38,
                              delay: lineIdx * 0.08,
                              ease: "easeOut",
                            }}
                          />
                          {line.cells.map(([c, r], cellIdx) => (
                            <motion.circle
                              key={`${line.paylineId}-${c}-${r}`}
                              cx={c * 100 + 50}
                              cy={r * 100 + 50}
                              r="7"
                              fill={line.color}
                              stroke="#FFFDF9"
                              strokeWidth="2.4"
                              initial={{ scale: 0, opacity: 0 }}
                              animate={{ scale: [1, 1.25, 1], opacity: 1 }}
                              transition={{
                                duration: 0.85,
                                delay: lineIdx * 0.08 + cellIdx * 0.05,
                                repeat: Infinity,
                                repeatType: "reverse",
                              }}
                            />
                          ))}
                        </g>
                      );
                    })}
                  </svg>
                )}

                {/* Crisp Floating Line-Win Callout Banner (Bottom-Center of Chamber) */}
                <AnimatePresence>
                  {!isSpinning &&
                    matchedPaylines.length > 0 &&
                    lastWinCredits > 0 &&
                    !showBigWin && (
                      <motion.div
                        initial={{ opacity: 0, y: 12, scale: 0.88 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.92 }}
                        transition={{ duration: 0.28 }}
                        className="pointer-events-none absolute bottom-2 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border-2 border-[#FEF08A] bg-gradient-to-r from-[#450A0A]/95 via-[#991B1B]/95 to-[#450A0A]/95 px-4 py-1 shadow-[0_10px_28px_rgba(0,0,0,0.75),0_0_24px_rgba(250,204,21,0.55)] backdrop-blur-xs"
                      >
                        <span className="text-[10px] font-black tracking-wider whitespace-nowrap text-[#FDE047] uppercase sm:text-xs">
                          {getIndianWinTierLabel(lastWinTier)}
                        </span>
                        <span aria-hidden="true" className="text-amber-200/50">
                          ·
                        </span>
                        <span className="font-mono-tabular text-xs font-black whitespace-nowrap text-white sm:text-sm">
                          +{formatIndianCredits(lastWinCredits)}
                        </span>
                      </motion.div>
                    )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Strictly Fixed-Height Sub-Reel Status Line (Never Shifts Layout) */}
          <div className="mt-1 flex h-5 items-center justify-center">
            <p className="truncate text-[11px] font-bold tracking-wide text-amber-100/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
              {isGamePaused
                ? "Game Paused"
                : isAnticipationActive
                  ? "NEAR MISS DHAMAKA · Final Reels Par Nazar Rakhein!"
                  : isSpinning
                    ? "20 Seedhi & Teda-Meda Casino Paylines Spin Ho Rahi Hain..."
                    : matchedPaylines.length > 0
                      ? `${getIndianWinTierLabel(lastWinTier)} · ${matchedPaylines.length} ${matchedPaylines.length === 1 ? "Line" : "Lines"} Match!`
                      : "20 Paylines (Seedhi + Teda-Meda) · 5× Sona Koi Wild = MAHA JACKPOT"}
            </p>
          </div>
        </div>
      </main>

      {/* ==================================================================== */}
      {/* LUXURY LIVE CASINO CONSOLE DECK (QUICK BET UP TO 2,40,000 + SPIN)    */}
      {/* ==================================================================== */}
      <footer className="relative z-20 shrink-0 border-t-2 border-[#F5C451]/55 bg-gradient-to-b from-[#111D38]/95 via-[#091229]/98 to-[#040916] px-2.5 pt-1.5 pb-2.5 shadow-[0_-18px_46px_rgba(0,0,0,0.75)] backdrop-blur-md sm:px-5 sm:pt-2 sm:pb-3">
        <div className="mx-auto flex w-full max-w-[820px] flex-col items-center gap-1.5 sm:gap-2">
          {/* Top Console Strip: Centered/Left JEET (WIN) Readout + Right Quick-Bet Casino Chips */}
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            {/* Radiant Sculpted JEET / WIN Readout */}
            <div className="flex items-baseline gap-2 rounded-xl border border-[#F5C451]/35 bg-[#050C1F]/90 px-3 py-1 shadow-[inset_0_2px_8px_rgba(0,0,0,0.65)]">
              <span className="text-[10px] font-extrabold tracking-[0.16em] text-amber-200/85 uppercase">
                JEET
              </span>
              <p className="font-mono-tabular bg-gradient-to-b from-[#FFF9C4] via-[#FDE047] to-[#D97706] bg-clip-text text-xl leading-none font-black tracking-tight text-transparent drop-shadow-[0_2px_10px_rgba(250,204,21,0.45)] sm:text-2xl">
                {formatIndianCredits(lastWinCredits)}
              </p>
              {lastJackpotBonus > 0 && (
                <span className="rounded-md border border-[#FDE047]/80 bg-[#78350F]/85 px-1.5 py-0.5 text-[9px] font-black tracking-wider text-[#FFE57F] uppercase">
                  +JACKPOT
                </span>
              )}
            </div>

            {/* Quick-Bet Casino Chips (Jump straight to 1K, 10K, 50K, 1L, MAX 2.4L) */}
            <div
              role="group"
              aria-label="Quick bet chips"
              className="flex items-center gap-1 sm:gap-1.5"
            >
              {quickBetChips.map((chip) => {
                const isSelected = betCredits === chip.amount;
                const isMaxChip = chip.amount === 240000;
                return (
                  <button
                    key={chip.amount}
                    type="button"
                    disabled={isSpinning || isGamePaused}
                    onClick={() => handleSelectBetAmount(chip.amount)}
                    className={`rounded-lg border px-2 py-1 text-[10px] font-black tracking-wide whitespace-nowrap transition-all active:scale-95 disabled:opacity-45 sm:px-2.5 sm:text-[11px] ${
                      isSelected
                        ? isMaxChip
                          ? "border-[#FEF08A] bg-gradient-to-b from-[#DC2626] to-[#7F1D1D] text-[#FEF08A] shadow-[0_0_14px_rgba(250,204,21,0.55)]"
                          : "border-[#FEF08A] bg-gradient-to-b from-[#F59E0B] to-[#92400E] text-[#1A0D02] shadow-[0_0_12px_rgba(245,158,11,0.5)]"
                        : isMaxChip
                          ? "border-[#F5C451]/60 bg-[#3B1018]/90 text-[#FFE57F] hover:border-[#FEF08A] hover:bg-[#5B1623]"
                          : "border-amber-200/25 bg-[#0D1C3A]/90 text-amber-100/90 hover:border-[#F5C451]/60 hover:bg-[#172C56]"
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Console Controls: Turbo/Auto | - TOTAL BET + (up to 2,40,000) | ROYAL SPIN */}
          <div className="flex w-full items-center justify-between gap-2 sm:gap-3">
            {/* Left Cluster: Electric Cyan-Sapphire Lightning Turbo / Auto Orb */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                disabled={isGamePaused}
                onClick={handleLightningToggle}
                title="Tap for Turbo Speed · Tap again for Auto 5x"
                aria-label="Toggle Turbo or Auto Spin"
                className={`relative flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-full border-2 shadow-lg transition-all active:scale-95 disabled:opacity-45 sm:h-13 sm:w-13 ${
                  autoSpinsLeft > 0
                    ? "border-[#FDE047] bg-gradient-to-b from-[#E11D74] to-[#9D174D] text-white"
                    : turboMode
                      ? "border-[#67E8F9] bg-gradient-to-b from-[#0891B2] to-[#155E75] text-[#FDE047] shadow-[0_0_18px_rgba(34,211,238,0.55)]"
                      : "border-[#F5C451]/50 bg-gradient-to-b from-[#1E3A8A] to-[#0F1E4D] text-amber-100 hover:brightness-110"
                }`}
              >
                <Zap className="h-5 w-5 fill-current" />
                {autoSpinsLeft > 0 && (
                  <span className="font-mono-tabular absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-[#FDE047] bg-[#071530] px-1 text-[10px] font-black text-[#FDE047]">
                    {autoSpinsLeft}
                  </span>
                )}
              </button>
            </div>

            {/* Center: Royal 24K Gold-Trimmed - / TOTAL BET / + Capsule */}
            <div className="flex items-center gap-1.5 rounded-full border-2 border-[#F5C451]/55 bg-[#050C1F]/95 p-1 shadow-[inset_0_3px_12px_rgba(0,0,0,0.8)] sm:gap-3 sm:p-1.5 sm:px-2.5">
              <button
                type="button"
                disabled={isSpinning || isGamePaused || betIndex <= 0}
                onClick={handleBetDown}
                aria-label="Decrease Bet"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#FEF08A]/70 bg-gradient-to-b from-[#F59E0B] via-[#B45309] to-[#78350F] text-white shadow-md transition-transform active:scale-95 disabled:opacity-35 sm:h-10 sm:w-10"
              >
                <Minus className="h-4 w-4 stroke-[3]" />
              </button>

              <div className="min-w-[86px] text-center leading-tight sm:min-w-[122px]">
                <p className="font-mono-tabular text-sm font-black text-[#FFF7D6] sm:text-base">
                  {formatIndianCredits(betCredits)}
                </p>
                <p className="text-[9px] font-bold tracking-[0.14em] text-amber-200/80 uppercase">
                  Total Bet
                </p>
              </div>

              <button
                type="button"
                disabled={
                  isSpinning ||
                  isGamePaused ||
                  betIndex >= SLOT_BET_OPTIONS.length - 1
                }
                onClick={handleBetUp}
                aria-label="Increase Bet"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#FEF08A]/70 bg-gradient-to-b from-[#F59E0B] via-[#B45309] to-[#78350F] text-white shadow-md transition-transform active:scale-95 disabled:opacity-35 sm:h-10 sm:w-10"
              >
                <Plus className="h-4 w-4 stroke-[3]" />
              </button>
            </div>

            {/* Right: Sculpted 3D Royal Emerald-Gold Vegas SPIN Orb Button */}
            <motion.button
              whileHover={!isSpinning && !isGamePaused ? { scale: 1.06 } : undefined}
              whileTap={!isSpinning && !isGamePaused ? { scale: 0.92 } : undefined}
              type="button"
              disabled={isSpinning || isGamePaused}
              onClick={() => void triggerSpin()}
              aria-label="Spin Reels"
              className="group relative flex h-13 w-13 shrink-0 items-center justify-center overflow-hidden rounded-full border-[3px] border-[#FEF08A] bg-[radial-gradient(circle_at_35%_22%,#86EFAC_0%,#10B981_32%,#047857_66%,#022C22_100%)] text-xs font-black tracking-wider whitespace-nowrap text-white uppercase shadow-[0_0_28px_rgba(16,185,129,0.68),0_8px_20px_-4px_rgba(0,0,0,0.78),inset_0_4px_8px_rgba(255,255,255,0.75),inset_0_-6px_12px_rgba(2,32,24,0.82)] ring-2 ring-[#F59E0B]/70 transition-all hover:brightness-110 disabled:opacity-55 sm:h-15 sm:w-15 sm:text-sm"
            >
              {/* Curved Top-Glass Specular Dome Highlight */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 left-1/2 h-[44%] w-[78%] -translate-x-1/2 rounded-full bg-gradient-to-b from-white/85 via-white/35 to-transparent"
              />
              {/* Bottom Rim Golden Bounce Reflection */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-1 left-1/2 h-[20%] w-[58%] -translate-x-1/2 rounded-full bg-gradient-to-t from-[#FDE047]/65 to-transparent blur-[1px]"
              />
              {/* Animated Diagonal Glass Specular Sheen */}
              {!isSpinning && !isGamePaused && (
                <motion.span
                  aria-hidden="true"
                  initial={{ x: "-140%" }}
                  animate={{ x: "180%" }}
                  transition={{
                    duration: 2.3,
                    repeat: Infinity,
                    repeatDelay: 1.5,
                    ease: "easeInOut",
                  }}
                  className="pointer-events-none absolute inset-y-0 w-7 -skew-x-24 bg-gradient-to-r from-transparent via-white/55 to-transparent"
                />
              )}
              <span className="relative z-10 drop-shadow-[0_2px_4px_rgba(2,24,18,0.95)]">
                {isSpinning ? "..." : "SPIN"}
              </span>
            </motion.button>
          </div>
        </div>
      </footer>

      {/* ==================================================================== */}
      {/* IN-SCREEN OVERLAYS (GAME PAUSED AUTOMATICALLY WHILE ANY IS OPEN)     */}
      {/* ==================================================================== */}

      {/* 1. DAILY 12:00 AM IST WALLET-BALANCE RANKING MODAL */}
      <AnimatePresence>
        {activeOverlay === "ranking" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveOverlay("none")}
            className="fixed inset-0 z-[130] flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[86dvh] w-full max-w-lg flex-col rounded-3xl border-2 border-[#D4A85B]/75 bg-[#FFFDF9] p-5 text-stone-900 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#9D2B48] uppercase">
                    <PauseCircle className="h-3.5 w-3.5" />
                    <span>Game Paused · Daily IST Ranking ({istDayKey})</span>
                  </p>
                  <h2 className="font-display mt-0.5 text-lg font-extrabold text-stone-950">
                    Top Fun Credit Wallet Holders
                  </h2>
                  <p className="mt-0.5 text-[11px] font-medium text-stone-600">
                    Ranked strictly by current Fun Credit wallet balance among active players today.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveOverlay("none")}
                  aria-label="Resume game"
                  className="rounded-xl border border-stone-200 bg-white p-2 text-stone-600 hover:bg-stone-100 hover:text-stone-950"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 rounded-2xl border border-[#D4A85B]/45 bg-gradient-to-r from-[#FFF9EB] via-[#FAF0DC] to-[#EEF8F7] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                  <span className="text-[#8A5D1B] uppercase">
                    Auto-Paid Daily Top 3 Rewards
                  </span>
                  <span className="font-mono-tabular inline-flex items-center gap-1 text-[#0F766E]">
                    <Clock className="h-3.5 w-3.5" />
                    Resets 12:00 AM IST ({formatCountdown(istResetCountdownMs)})
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl border border-[#D4A85B]/45 bg-white/92 p-2">
                    <p className="text-[10px] font-bold text-[#9A6716] uppercase">
                      1st Rank
                    </p>
                    <p className="font-mono-tabular text-sm font-extrabold text-stone-950">
                      {formatIndianCredits(config.top1Coins)}
                    </p>
                    <p className="text-[10px] font-semibold text-stone-500">
                      Coins
                    </p>
                  </div>
                  <div className="rounded-xl border border-stone-300/70 bg-white/92 p-2">
                    <p className="text-[10px] font-bold text-stone-600 uppercase">
                      2nd Rank
                    </p>
                    <p className="font-mono-tabular text-sm font-extrabold text-stone-950">
                      {formatIndianCredits(config.top2Coins)}
                    </p>
                    <p className="text-[10px] font-semibold text-stone-500">
                      Coins
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-300/70 bg-white/92 p-2">
                    <p className="text-[10px] font-bold text-amber-800 uppercase">
                      3rd Rank
                    </p>
                    <p className="font-mono-tabular text-sm font-extrabold text-stone-950">
                      {formatIndianCredits(config.top3Coins)}
                    </p>
                    <p className="text-[10px] font-semibold text-stone-500">
                      Coins
                    </p>
                  </div>
                </div>
              </div>

              {/* 2-Tab Switcher: Today's Live 24h Board | Yesterday & Past Top 3 Winners */}
              <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl border border-stone-200/90 bg-stone-100/80 p-1">
                <button
                  type="button"
                  onClick={() => setRankingTab("today")}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-extrabold transition-all ${
                    rankingTab === "today"
                      ? "bg-white text-stone-950 shadow-xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <Trophy className="h-3.5 w-3.5 text-[#C58A28]" />
                  <span>Today Live ({leaderboard.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRankingTab("top3")}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-extrabold transition-all ${
                    rankingTab === "top3"
                      ? "bg-white text-stone-950 shadow-xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <Crown className="h-3.5 w-3.5 text-[#9D2B48]" />
                  <span>Past Top 3 ({groupedRecentTop3.length})</span>
                </button>
              </div>

              <div className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
                {rankingTab === "today" ? (
                  leaderboard.length === 0 ? (
                    <div className="rounded-2xl border border-stone-200 bg-[#FDFBF7] px-4 py-8 text-center">
                      <p className="text-xs font-bold text-stone-700">
                        New 24-hour IST race started at 12:00 AM!
                      </p>
                      <p className="mt-1 text-[11px] text-stone-500">
                        Spin once to join Today&apos;s live board. Every active player stays listed all day until 12:00 AM IST.
                      </p>
                    </div>
                  ) : (
                    <>
                      {leaderboard.map((row) => {
                        const isSelf = profile && row.poppoId === profile.poppoId;
                        const walletBalance = row.currentCredits ?? row.totalScore;
                        return (
                          <div
                            key={row.poppoId}
                            className={`flex items-center justify-between gap-2.5 rounded-2xl border px-3 py-2.5 ${
                              isSelf
                                ? "border-[#9D2B48] bg-[#FCF2F5]"
                                : row.rank === 1
                                  ? "border-[#D4A85B] bg-gradient-to-r from-[#FFFDF7] to-[#FAF0DC]"
                                  : "border-stone-200/80 bg-white"
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <div className="flex w-8 shrink-0 items-center justify-center">
                                {row.rank <= 3 ? (
                                  <LeaderboardCrownGraphic
                                    rank={row.rank as 1 | 2 | 3}
                                  />
                                ) : (
                                  <span className="font-mono-tabular text-xs font-extrabold text-stone-500">
                                    #{row.rank}
                                  </span>
                                )}
                              </div>
                              <PlayerDpAvatar dp={row.dp} name={row.name} size="sm" />
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-stone-950">
                                  {row.name}{" "}
                                  {isSelf && (
                                    <span className="text-[10px] font-extrabold text-[#9D2B48]">
                                      (You)
                                    </span>
                                  )}
                                </p>
                                <p className="font-mono-tabular text-[11px] font-semibold text-[#0F766E]">
                                  Wallet: {formatIndianCredits(walletBalance)} Credits
                                </p>
                                <p className="font-mono-tabular text-[10px] text-stone-500">
                                  ID {row.poppoId}
                                  {row.bestWinToday > 0
                                    ? ` · Best Win ${formatIndianCredits(row.bestWinToday)}`
                                    : ""}
                                </p>
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="font-mono-tabular text-xs font-extrabold text-[#8A5D1B]">
                                +{formatIndianCredits(row.rewardCoins)}
                              </p>
                              <p className="text-[10px] font-semibold text-stone-500">
                                Coins
                              </p>
                            </div>
                          </div>
                        );
                      })}
                      <p className="pt-1 text-center text-[10px] font-medium text-stone-500">
                        Top 3 winners are archived permanently &amp; Poppo Coins auto-credit at 12:00 AM IST.
                      </p>
                    </>
                  )
                ) : groupedRecentTop3.length === 0 ? (
                  <div className="rounded-2xl border border-stone-200 bg-[#FDFBF7] px-4 py-8 text-center">
                    <p className="text-xs font-bold text-stone-700">
                      No completed daily Top 3 archive yet
                    </p>
                    <p className="mt-1 text-[11px] text-stone-500">
                      Tonight&apos;s Top 3 wallet leaders will automatically lock here and receive their Poppo Coins at 12:00 AM IST.
                    </p>
                  </div>
                ) : (
                  groupedRecentTop3.map((group) => (
                    <div
                      key={group.istDayKey}
                      className="rounded-2xl border border-[#D4A85B]/45 bg-[#FFFDF8] p-3"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-[11px] font-extrabold text-[#9D2B48]">
                          IST Date · {group.istDayKey}
                        </span>
                        <span className="text-[10px] font-bold text-stone-500 uppercase">
                          Daily Top {group.rows.length} Champions
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {group.rows.map((rec) => {
                          const isSelf = profile && rec.poppoId === profile.poppoId;
                          return (
                            <div
                              key={rec.archiveId}
                              className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${
                                isSelf
                                  ? "border-[#9D2B48] bg-[#FCF2F5]"
                                  : "border-stone-200/80 bg-white"
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <LeaderboardCrownGraphic rank={rec.rank} />
                                <PlayerDpAvatar dp={rec.dp} name={rec.name} size="sm" />
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-bold text-stone-950">
                                    {rec.name}{" "}
                                    {isSelf && (
                                      <span className="text-[10px] font-extrabold text-[#9D2B48]">
                                        (You)
                                      </span>
                                    )}
                                  </p>
                                  <p className="font-mono-tabular text-[10px] font-semibold text-[#0F766E]">
                                    Wallet: {formatIndianCredits(rec.walletCredits)} · ID {rec.poppoId}
                                  </p>
                                </div>
                              </div>
                              <div className="shrink-0 text-right">
                                <p className="font-mono-tabular text-xs font-extrabold text-[#8A5D1B]">
                                  +{formatIndianCredits(rec.rewardCoins)}
                                </p>
                                <span
                                  className={`mt-0.5 inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${
                                    rec.payoutStatus === "PAID"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : "bg-amber-100 text-amber-900"
                                  }`}
                                >
                                  {rec.payoutStatus === "PAID" && (
                                    <CheckCircle2 className="h-2.5 w-2.5" />
                                  )}
                                  <span>
                                    {rec.payoutStatus === "PAID" ? "Auto-Paid" : "Pending"}
                                  </span>
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <button
                type="button"
                onClick={() => setActiveOverlay("none")}
                className="btn-luxury-primary mt-4 inline-flex w-full items-center justify-center rounded-xl py-2.5 text-sm font-bold text-white"
              >
                Resume Game
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. REWARD WALLET MODAL (Redeem Poppo Coins + Scalable 5,000 -> 1,00,000 Conversion) */}
      <AnimatePresence>
        {activeOverlay === "wallet" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveOverlay("none")}
            className="fixed inset-0 z-[130] flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-3xl border-2 border-[#D4A85B]/75 bg-[#FFFDF9] p-5 text-stone-900 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#0F766E] uppercase">
                    <Wallet className="h-3.5 w-3.5" />
                    <span>Game Paused · Poppo Reward Wallet</span>
                  </p>
                  <h2 className="font-display mt-0.5 text-lg font-extrabold text-stone-950">
                    Redeem &amp; Convert Coins
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveOverlay("none")}
                  aria-label="Close wallet"
                  className="rounded-xl border border-stone-200 bg-white p-2 text-stone-600 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-[#D4A85B]/45 bg-[#FDF9F1] p-3">
                  <p className="text-[10px] font-bold text-stone-500 uppercase">
                    Fun Credits
                  </p>
                  <p className="font-mono-tabular mt-0.5 text-lg font-extrabold text-stone-950">
                    {formatIndianCredits(profile?.credits || 0)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#9D2B48]/30 bg-[#FCF2F5] p-3">
                  <p className="text-[10px] font-bold text-[#9D2B48] uppercase">
                    Available Poppo Coins
                  </p>
                  <p className="font-mono-tabular mt-0.5 text-lg font-extrabold text-[#8A1F3B]">
                    {formatIndianCredits(availableCoins)}
                  </p>
                  {pendingCoins > 0 && (
                    <p className="font-mono-tabular text-[10px] font-semibold text-amber-800">
                      {formatIndianCredits(pendingCoins)} pending payout
                    </p>
                  )}
                </div>
              </div>

              {/* Redeem to Poppo ID */}
              <form
                onSubmit={(e) => void handleRedeemCoins(e)}
                className="mt-4 space-y-2.5 rounded-2xl border border-[#D4A85B]/45 bg-white p-4"
              >
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-stone-900">
                  <Send className="h-3.5 w-3.5 text-[#9D2B48]" />
                  <span>Redeem Poppo Coins to Poppo ID</span>
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-[11px] font-bold text-stone-600">
                      Target Poppo ID
                    </span>
                    <input
                      type="text"
                      value={redeemTargetId}
                      onChange={(e) => setRedeemTargetId(e.target.value)}
                      placeholder="e.g. 49201844"
                      className="font-mono-tabular mt-1 w-full rounded-xl border border-stone-300 bg-[#FDFBF7] px-3 py-2 text-xs font-bold text-stone-900 focus:border-[#9D2B48] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-bold text-stone-600">
                      Coins (Min {formatIndianCredits(config.minRedeemCoins)})
                    </span>
                    <input
                      type="number"
                      min={config.minRedeemCoins}
                      value={redeemCoinsInput}
                      onChange={(e) => setRedeemCoinsInput(e.target.value)}
                      className="font-mono-tabular mt-1 w-full rounded-xl border border-stone-300 bg-[#FDFBF7] px-3 py-2 text-xs font-bold text-stone-900 focus:border-[#9D2B48] focus:outline-none"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={redeeming || availableCoins < config.minRedeemCoins}
                  className="btn-luxury-primary inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold text-white disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>
                    {redeeming ? "Submitting..." : "Request Coin Redemption"}
                  </span>
                </button>
              </form>

              {/* Convert Poppo Coins -> Fun Credits (5,000 Coins = 1,00,000 Credits, scalable) */}
              <form
                onSubmit={(e) => void handleConvertCoins(e)}
                className="mt-3 space-y-2.5 rounded-2xl border border-[#0F766E]/30 bg-[#F2FAF9] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F766E]">
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    <span>Convert Coins to Fun Credits</span>
                  </p>
                  <span className="font-mono-tabular text-[11px] font-bold text-[#0F766E]">
                    {formatIndianCredits(config.coinsPerConversionUnit)} ={" "}
                    {formatIndianCredits(config.creditsPerConversionUnit)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, availableCoins)}
                    value={convertCoinsInput}
                    onChange={(e) => setConvertCoinsInput(e.target.value)}
                    className="font-mono-tabular w-full rounded-xl border border-[#0F766E]/35 bg-white px-3 py-2 text-xs font-bold text-stone-900 focus:border-[#0F766E] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setConvertCoinsInput(String(availableCoins || 5000))
                    }
                    className="shrink-0 rounded-xl border border-[#0F766E]/35 bg-white px-3 py-2 text-xs font-bold text-[#0F766E] hover:bg-[#E0F2F1]"
                  >
                    Max
                  </button>
                </div>

                <p className="font-mono-tabular text-xs font-bold text-stone-700">
                  You receive:{" "}
                  <span className="text-[#0F766E]">
                    +{formatIndianCredits(estimatedConvertedCredits)} Fun Credits
                  </span>
                </p>

                <button
                  type="submit"
                  disabled={
                    converting ||
                    availableCoins <= 0 ||
                    estimatedConvertedCredits <= 0
                  }
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F766E] py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#0D655E] disabled:opacity-50"
                >
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                  <span>
                    {converting ? "Converting..." : "Convert to Fun Credits"}
                  </span>
                </button>
              </form>

              {redemptions.length > 0 && (
                <div className="mt-4">
                  <p className="mb-2 text-[11px] font-bold tracking-wider text-stone-500 uppercase">
                    Recent Redemptions
                  </p>
                  <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                    {redemptions.map((rec) => (
                      <div
                        key={rec.redemptionId}
                        className="flex items-center justify-between gap-2 rounded-xl border border-stone-200/80 bg-[#FDFBF7] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-mono-tabular font-bold text-stone-900">
                            {formatIndianCredits(rec.coins)} Coins → ID{" "}
                            {rec.targetPoppoId}
                          </p>
                          <p className="truncate text-[10px] text-stone-500">
                            {rec.requestedAt}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            rec.status === "PAID"
                              ? "bg-emerald-100 text-emerald-800"
                              : rec.status === "REJECTED"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          {rec.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. PERMANENT PROFILE, LOGIN & LOGOUT MODAL */}
      <AnimatePresence>
        {activeOverlay === "profile" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveOverlay("none")}
            className="fixed inset-0 z-[130] flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border-2 border-[#D4A85B]/75 bg-[#FFFDF9] p-6 text-stone-900 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold tracking-wider text-[#9D2B48] uppercase">
                    Permanent Creator Profile
                  </p>
                  <h3 className="font-display text-lg font-bold text-stone-950">
                    {profile
                      ? "Your Profile & Account"
                      : authTab === "login"
                        ? "Player Login"
                        : "Create Free Profile"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveOverlay("none")}
                  aria-label="Close profile modal"
                  className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {!profile ? (
                <>
                  {/* Switch between Login (returning player) and Create Profile (one unique account per ID/Name/Phone) */}
                  <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-2xl border border-[#D4A85B]/45 bg-[#FAF0DC]/60 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab("login");
                        setNeedsPasswordSetup(false);
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition-colors ${
                        authTab === "login"
                          ? "bg-[#9D2B48] text-white shadow-xs"
                          : "text-stone-700 hover:bg-white/70"
                      }`}
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      <span>Login</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab("register");
                        setNeedsPasswordSetup(false);
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition-colors ${
                        authTab === "register"
                          ? "bg-[#9D2B48] text-white shadow-xs"
                          : "text-stone-700 hover:bg-white/70"
                      }`}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Create Profile</span>
                    </button>
                  </div>

                  {authTab === "login" ? (
                    <form
                      onSubmit={(e) => void handleLoginProfile(e)}
                      className="mt-4 space-y-4"
                    >
                      <p className="rounded-xl border border-[#D4A85B]/40 bg-[#FDF9F1] px-3 py-2 text-[11px] font-medium text-stone-600">
                        Returning player? Sign in with your registered Poppo ID or Phone Number to continue with your saved wallet.
                      </p>

                      <label className="block">
                        <span className="text-xs font-bold text-stone-700">
                          Poppo ID or Phone Number
                        </span>
                        <input
                          type="text"
                          required
                          value={loginIdentifier}
                          onChange={(e) => {
                            setLoginIdentifier(e.target.value);
                            if (needsPasswordSetup) setNeedsPasswordSetup(false);
                          }}
                          placeholder="e.g. 49201844 or +91 98765 43210"
                          className="font-mono-tabular mt-1 w-full rounded-xl border border-[#D4A85B]/50 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-900 focus:border-[#9D2B48] focus:outline-none"
                        />
                      </label>

                      {needsPasswordSetup && (
                        <label className="block">
                          <span className="text-xs font-bold text-[#9D2B48]">
                            Verify Registered Phone Number (One-Time Security Setup)
                          </span>
                          <input
                            type="tel"
                            required
                            value={loginVerifyPhone}
                            onChange={(e) => setLoginVerifyPhone(e.target.value)}
                            placeholder="Enter the phone number linked to this ID"
                            className="font-mono-tabular mt-1 w-full rounded-xl border border-[#9D2B48]/50 bg-[#FFF7F9] px-3.5 py-2.5 text-sm font-semibold text-stone-900 focus:border-[#9D2B48] focus:outline-none"
                          />
                        </label>
                      )}

                      <label className="block">
                        <span className="text-xs font-bold text-stone-700">
                          {needsPasswordSetup ? "Set New Password / PIN" : "Password / PIN"}
                        </span>
                        <input
                          type="password"
                          required
                          minLength={4}
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="Enter your 4+ character password / PIN"
                          className="mt-1 w-full rounded-xl border border-[#D4A85B]/50 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-900 focus:border-[#9D2B48] focus:outline-none"
                        />
                      </label>

                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="btn-luxury-primary inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white disabled:opacity-60"
                      >
                        <LogIn className="h-4 w-4" />
                        <span>
                          {savingProfile
                            ? "Signing in..."
                            : needsPasswordSetup
                              ? "Verify & Unlock Profile"
                              : "Login to Profile"}
                        </span>
                      </button>
                    </form>
                  ) : (
                    <form
                      onSubmit={(e) => void handleRegisterProfile(e)}
                      className="mt-4 space-y-3.5"
                    >
                      <div className="flex items-center gap-4">
                        <PlayerDpAvatar
                          dp={profileDp}
                          name={profileName || "Creator"}
                          size="lg"
                        />
                        <div className="flex-1">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D4A85B]/60 bg-[#FAF0DC] px-3 py-2 text-xs font-bold text-[#7D4F14] transition-colors hover:bg-[#F3DFB7]">
                            <Upload className="h-3.5 w-3.5" />
                            <span>Upload Custom DP</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => void handleDpFileUpload(e)}
                              className="hidden"
                            />
                          </label>
                          <p className="mt-1 text-[11px] text-stone-500">
                            Or pick a reef emblem below
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-6 gap-2">
                        {SLOT_PRESET_AVATARS.map((preset) => {
                          const selected = profileDp === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => setProfileDp(preset.id)}
                              title={preset.label}
                              className={`flex flex-col items-center justify-center rounded-xl border p-1.5 transition-all ${
                                selected
                                  ? "border-[#9D2B48] bg-[#FCECEF] ring-2 ring-[#9D2B48]/25"
                                  : "border-stone-200 bg-white hover:border-[#D4A85B]"
                              }`}
                            >
                              <PlayerDpAvatar
                                dp={preset.id}
                                name={profileName || "TU"}
                                size="sm"
                              />
                            </button>
                          );
                        })}
                      </div>

                      <label className="block">
                        <span className="text-xs font-bold text-stone-700">
                          Poppo User ID (Unique)
                        </span>
                        <input
                          type="text"
                          required
                          value={profilePoppoId}
                          onChange={(e) => setProfilePoppoId(e.target.value)}
                          placeholder="Enter your Poppo ID (e.g. 49201844)"
                          className="font-mono-tabular mt-1 w-full rounded-xl border border-[#D4A85B]/50 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-900 focus:border-[#9D2B48] focus:outline-none"
                        />
                      </label>

                      <label className="block">
                        <span className="text-xs font-bold text-stone-700">
                          Display Name (Unique)
                        </span>
                        <input
                          type="text"
                          required
                          value={profileName}
                          onChange={(e) => setProfileName(e.target.value)}
                          placeholder="Your unique display name"
                          className="mt-1 w-full rounded-xl border border-[#D4A85B]/50 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-900 focus:border-[#9D2B48] focus:outline-none"
                        />
                      </label>

                      <label className="block">
                        <span className="text-xs font-bold text-stone-700">
                          Phone Number (Unique)
                        </span>
                        <input
                          type="tel"
                          required
                          value={profilePhone}
                          onChange={(e) => setProfilePhone(e.target.value)}
                          placeholder="Enter phone number (e.g. +91 98765 43210)"
                          className="font-mono-tabular mt-1 w-full rounded-xl border border-[#D4A85B]/50 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-900 focus:border-[#9D2B48] focus:outline-none"
                        />
                      </label>

                      <label className="block">
                        <span className="text-xs font-bold text-stone-700">
                          Create Password / PIN
                        </span>
                        <input
                          type="password"
                          required
                          minLength={4}
                          value={profilePassword}
                          onChange={(e) => setProfilePassword(e.target.value)}
                          placeholder="Min 4 characters (for future login)"
                          className="mt-1 w-full rounded-xl border border-[#D4A85B]/50 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-900 focus:border-[#9D2B48] focus:outline-none"
                        />
                      </label>

                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="btn-luxury-primary inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          {savingProfile ? "Creating..." : "Create Permanent Profile"}
                        </span>
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <form
                  onSubmit={(e) => void handleSaveProfile(e)}
                  className="mt-4 space-y-4"
                >
                  <div className="flex items-center gap-4">
                    <PlayerDpAvatar
                      dp={profileDp}
                      name={profileName || "Creator"}
                      size="lg"
                    />
                    <div className="flex-1">
                      <label
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D4A85B]/60 bg-[#FAF0DC] px-3 py-2 text-xs font-bold text-[#7D4F14] transition-colors hover:bg-[#F3DFB7] ${
                          savingDp ? "pointer-events-none opacity-65" : ""
                        }`}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>{savingDp ? "Saving DP to Sheet..." : "Upload Custom DP"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={savingDp}
                          onChange={(e) => void handleDpFileUpload(e)}
                          className="hidden"
                        />
                      </label>
                      <p className="mt-1 text-[11px] text-stone-500">
                        {savingDp
                          ? "Syncing photo permanently to Google Sheet..."
                          : "Auto-saves to Google Sheet on upload or avatar pick"}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-6 gap-2">
                    {SLOT_PRESET_AVATARS.map((preset) => {
                      const selected = profileDp === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          disabled={savingDp}
                          onClick={() => handleSelectLoggedInPresetDp(preset.id)}
                          title={preset.label}
                          className={`flex flex-col items-center justify-center rounded-xl border p-1.5 transition-all disabled:opacity-60 ${
                            selected
                              ? "border-[#9D2B48] bg-[#FCECEF] ring-2 ring-[#9D2B48]/25"
                              : "border-stone-200 bg-white hover:border-[#D4A85B]"
                          }`}
                        >
                          <PlayerDpAvatar
                            dp={preset.id}
                            name={profileName || "TU"}
                            size="sm"
                          />
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-[#D4A85B]/40 bg-[#FDF9F1] p-3">
                    <div>
                      <p className="flex items-center gap-1 text-[10px] font-bold text-stone-500 uppercase">
                        <Lock className="h-3 w-3" />
                        <span>Poppo ID</span>
                      </p>
                      <p className="font-mono-tabular mt-0.5 truncate text-xs font-extrabold text-stone-900">
                        {profile.poppoId}
                      </p>
                    </div>
                    <div>
                      <p className="flex items-center gap-1 text-[10px] font-bold text-stone-500 uppercase">
                        <Lock className="h-3 w-3" />
                        <span>Registered Phone</span>
                      </p>
                      <p className="font-mono-tabular mt-0.5 truncate text-xs font-extrabold text-stone-900">
                        {profile.phone || "Linked"}
                      </p>
                    </div>
                  </div>

                  <label className="block">
                    <span className="text-xs font-bold text-stone-700">
                      Display Name
                    </span>
                    <input
                      type="text"
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      placeholder="Your display name"
                      className="mt-1 w-full rounded-xl border border-[#D4A85B]/50 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-900 focus:border-[#9D2B48] focus:outline-none"
                    />
                  </label>

                  <div className="space-y-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="btn-luxury-primary inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        {savingProfile ? "Saving..." : "Update Profile & DP"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={loggingOut}
                      onClick={() => void handleLogoutProfile()}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>
                        {loggingOut
                          ? "Logging out..."
                          : "Logout / Switch or Create Another Profile"}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3B. DAILY 1 LAKH FREE GIFT POPUP (12:00 AM IST RESET & EMPTY-WALLET PROMPT) */}
      <AnimatePresence>
        {activeOverlay === "dailyGift" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveOverlay("none")}
            className="fixed inset-0 z-[135] flex items-center justify-center bg-[#020A1A]/75 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.94, y: 14 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md overflow-hidden rounded-3xl border-2 border-[#F5C451]/85 bg-gradient-to-b from-[#0A1F44] via-[#071633] to-[#040D21] p-6 text-white shadow-[0_24px_70px_rgba(0,0,0,0.65)]"
            >
              <button
                type="button"
                onClick={() => setActiveOverlay("none")}
                aria-label="Close Daily 1 Lakh Gift popup"
                className="absolute top-4 right-4 rounded-lg p-1.5 text-cyan-200/75 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex flex-col items-center text-center">
                <div
                  className={`flex h-16 w-16 items-center justify-center rounded-2xl border-2 shadow-[0_0_28px_rgba(251,191,36,0.45)] ${
                    canClaimDaily
                      ? "border-[#FEF08A] bg-gradient-to-b from-[#FBBF24] via-[#F59E0B] to-[#B45309] text-white"
                      : "border-cyan-300/40 bg-[#0D254E] text-[#FDE047]"
                  }`}
                >
                  {canClaimDaily ? (
                    <Gift className="h-8 w-8 animate-bounce" />
                  ) : (
                    <Clock className="h-8 w-8" />
                  )}
                </div>

                <p className="mt-3 text-[11px] font-extrabold tracking-widest text-[#FDE047] uppercase">
                  {isWalletEmpty
                    ? "Wallet Empty · Free Daily Refill"
                    : "Daily 12:00 AM IST Bonus"}
                </p>

                <h3 className="font-display mt-1 text-2xl font-extrabold text-white">
                  {canClaimDaily
                    ? `+${formatIndianCredits(config.dailyRewardCredits)} Free Credits`
                    : "Today's 1,00,000 Gift Claimed"}
                </h3>

                <div className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-cyan-300/25 bg-[#051026]/85 px-3.5 py-2 text-xs">
                  <span className="font-semibold text-cyan-200/80">
                    Current Credits:
                  </span>
                  <span className="font-mono-tabular font-black text-[#FFE57F]">
                    {formatIndianCredits(profile?.credits || 0)}
                  </span>
                </div>

                {canClaimDaily ? (
                  <>
                    <p className="mt-3 max-w-xs text-xs leading-relaxed text-cyan-100/85">
                      Claim your daily{" "}
                      <strong className="text-[#FFE57F]">
                        {formatIndianCredits(config.dailyRewardCredits)} Fun Credits
                      </strong>{" "}
                      refill right now. Resets automatically every night at{" "}
                      <strong className="text-white">12:00 AM IST</strong>.
                    </p>

                    <button
                      type="button"
                      disabled={claimingDaily}
                      onClick={() => void handleClaimDaily()}
                      className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#FEF08A] bg-gradient-to-b from-[#FACC15] via-[#F59E0B] to-[#B45309] px-5 py-3.5 text-sm font-black tracking-wide text-[#071426] shadow-[0_10px_28px_rgba(245,158,11,0.45),inset_0_2px_0_rgba(255,255,255,0.6)] transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>
                        {claimingDaily
                          ? "Crediting 1,00,000..."
                          : `Claim ${formatIndianCredits(config.dailyRewardCredits)} Free Credits Now`}
                      </span>
                    </button>
                  </>
                ) : (
                  <>
                    <div className="mt-4 w-full rounded-2xl border border-[#F5C451]/40 bg-[#051026]/90 px-4 py-3.5">
                      <p className="text-[10px] font-bold tracking-wider text-amber-200/85 uppercase">
                        Next 1,00,000 Free Gift Unlocks In
                      </p>
                      <p className="font-mono-tabular mt-1 text-2xl font-black tracking-widest text-[#FFE57F]">
                        {formatCountdown(dailyCooldownMs)}
                      </p>
                      <p className="mt-1 text-[11px] text-cyan-200/75">
                        Auto-resets daily at 12:00 AM IST
                      </p>
                    </div>

                    {isWalletEmpty && (
                      <p className="mt-3 text-xs leading-relaxed text-amber-100/85">
                        Your Fun Credits are below the {formatIndianCredits(minBetCredits)} minimum spin bet. Wait until 12:00 AM IST for your next free 1,00,000 refill
                        {availableCoins > 0
                          ? " or convert your Poppo Coins right now."
                          : "."}
                      </p>
                    )}

                    {availableCoins > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveOverlay("wallet")}
                        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-cyan-300/60 bg-gradient-to-b from-[#06B6D4] to-[#0E7490] px-4 py-3 text-xs font-extrabold text-white shadow-md transition-all hover:brightness-110"
                      >
                        <ArrowRightLeft className="h-4 w-4" />
                        <span>
                          Convert Poppo Coins ({formatIndianCredits(availableCoins)}) to Credits
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setActiveOverlay("none")}
                      className="mt-3 inline-flex w-full items-center justify-center rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-bold text-cyan-100 transition-colors hover:bg-white/10"
                    >
                      Back to Reels
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4. 5x3 FISH PAYTABLE, INDIAN WIN TIERS & 20 PAYLINES MODAL */}
      <AnimatePresence>
        {activeOverlay === "paytable" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveOverlay("none")}
            className="fixed inset-0 z-[130] flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[86dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border-2 border-[#D4A85B]/75 bg-[#FFFDF9] p-6 text-stone-900 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold tracking-wider text-[#0F766E] uppercase">
                    Samundra Khazana 5×3 · Game Paused
                  </p>
                  <h3 className="font-display text-lg font-bold text-stone-950">
                    3D Fish Paytable, Indian Win Tiers &amp; 20 Paylines
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveOverlay("none")}
                  aria-label="Close paytable"
                  className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Indian Big Win Celebrations Guide */}
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="rounded-2xl border border-amber-300/70 bg-amber-50/90 p-2.5 text-center">
                  <p className="text-[10px] font-black tracking-wider text-amber-800 uppercase">
                    BADA DHAMAKA
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold text-stone-600">
                    4-Match (Seedhi ya Teda-Meda) ya 3×+ Win
                  </p>
                </div>
                <div className="rounded-2xl border border-rose-300/70 bg-rose-50/90 p-2.5 text-center">
                  <p className="text-[10px] font-black tracking-wider text-rose-800 uppercase">
                    MAHA DHAMAKA
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold text-stone-600">
                    5-Match Full Line ya 6×+ Mega Win
                  </p>
                </div>
                <div className="rounded-2xl border border-[#D4A85B] bg-gradient-to-b from-[#FFF8DC] to-[#FDE68A]/55 p-2.5 text-center">
                  <p className="text-[10px] font-black tracking-wider text-[#78350F] uppercase">
                    MAHA JACKPOT
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold text-stone-700">
                    5× Sona Koi Wild ya 11×+ Shahi Khazana
                  </p>
                </div>
              </div>

              {/* Progressive Reef Jackpot & Daily 1 Lakh Gift Info */}
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#D4A85B]/55 bg-gradient-to-br from-[#FFF9EB] to-[#FAF0DC] p-3">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#8A5D1B]">
                    <Crown className="h-3.5 w-3.5" />
                    <span>Progressive Maha Jackpot</span>
                  </p>
                  <p className="font-mono-tabular mt-1 text-base font-black text-stone-950">
                    {formatIndianCredits(progressiveJackpot)} Fun Credits
                  </p>
                  <p className="mt-0.5 text-[11px] text-stone-600">
                    Grows by 4% on every spin. Land 5× Sona Koi Wilds on any of the 20 lines (straight or teda-meda) to claim the pool.
                  </p>
                </div>

                <div className="rounded-2xl border border-[#0F766E]/35 bg-[#F2FAF9] p-3">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F766E]">
                    <Gift className="h-3.5 w-3.5" />
                    <span>Daily 1 Lakh Free Gift</span>
                  </p>
                  <p className="font-mono-tabular mt-1 text-base font-black text-stone-950">
                    +{formatIndianCredits(config.dailyRewardCredits)} Credits
                  </p>
                  <p className="mt-0.5 text-[11px] text-stone-600">
                    Claim once every day after 12:00 AM IST. Max bet available up to 2,40,000 Credits!
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {SLOT_SYMBOLS.map((sym) => (
                  <div
                    key={sym.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#D4A85B]/40 bg-[#FDF9F1] px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <SlotSymbolGraphic symbol={sym.id} size="sm" disableMotion />
                      <div>
                        <p className="text-xs font-bold text-stone-950">
                          {sym.name} {sym.isWild ? "(WILD)" : ""}
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {sym.shortLabel}
                        </p>
                      </div>
                    </div>
                    <div className="font-mono-tabular text-right text-[11px] font-bold text-[#8A1F3B]">
                      <p>3x: {sym.payout3}×</p>
                      <p>4x: {sym.payout4}×</p>
                      <p>5x: {sym.payout5}×</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5">
                <p className="mb-2.5 text-xs font-bold tracking-wider text-stone-600 uppercase">
                  All 20 Active Casino Paylines (Seedhi + Teda-Meda · 5×3 Grid)
                </p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {SLOT_PAYLINES.map((line) => (
                    <div
                      key={line.id}
                      className="rounded-xl border border-[#D4A85B]/35 bg-white p-2 text-center"
                    >
                      <p className="mb-1.5 truncate text-[10px] font-bold text-stone-700">
                        #{line.id} {line.name}
                      </p>
                      <div className="mx-auto grid w-fit grid-cols-5 gap-1">
                        {[0, 1, 2].map((r) =>
                          [0, 1, 2, 3, 4].map((c) => {
                            const hit = line.rows[c] === r;
                            return (
                              <span
                                key={`${r}-${c}`}
                                className="h-2.5 w-2.5 rounded-[3px]"
                                style={{
                                  backgroundColor: hit ? line.color : "#E4EFEF",
                                }}
                              />
                            );
                          })
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
