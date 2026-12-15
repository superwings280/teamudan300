import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Copy,
  Database,
  ExternalLink,
  Gift,
  ImageOff,
  Link2,
  Phone,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
  Trophy,
  Upload,
  UserPlus,
  Users,
  X,
  XCircle,
} from "lucide-react";
import appsScriptRaw from "../../google-apps-script/Code.gs?raw";
import {
  adjustAdminSlotPlayer,
  awardAdminSlotLeaderboard,
  connectAdminSheetWebhook,
  createAdminSlotPlayer,
  deleteAdminSlotPlayer,
  deleteAdminSlotRedemption,
  payAdminSlotArchiveWinner,
  pruneAdminSlotRankings,
  saveAdminSlotConfig,
  snapshotAdminSlotTop3Archive,
  triggerAdminSheetSyncNow,
  updateAdminSlotRedemption,
} from "../lib/api";
import { compressDpImageFile } from "../lib/dpImage";
import {
  buildDailyIstLeaderboard,
  formatIndianCredits,
  getIstDateKey,
} from "../lib/slotEngine";
import type { AdminDashboardData } from "../types/portal";
import type {
  SlotDailyTop3ArchiveRecord,
  SlotGameConfig,
  SlotPlayerProfile,
  SlotRedemptionStatus,
} from "../types/slot";
import {
  LeaderboardCrownGraphic,
  PlayerDpAvatar,
  SLOT_PRESET_AVATARS,
} from "./SlotArtwork";

const DEFAULT_SPREADSHEET_ID = "19mfLAsrqVW5WBbGveG3W4ctYUpdJUL2JNiKWgYGb9SI";

const SHEET_TABS = {
  settings: "PortalSettings",
  nocPolicy: "NocPolicy",
  nocRequests: "NocRequests",
  profiles: "SlotProfiles",
  rankings: "SlotRankingHistory",
  dailyTop3Archive: "SlotDailyTop3Archive",
  redemptions: "SlotRedemptions",
  feedback: "CreatorFeedback",
} as const;

function extractSpreadsheetId(input: string): string {
  const trimmed = String(input || "").trim();
  if (!trimmed) return "";
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  if (/^[a-zA-Z0-9-_]{20,80}$/.test(trimmed)) return trimmed;
  return "";
}

function buildSpreadsheetUrl(spreadsheetId: string): string {
  const cleanId = extractSpreadsheetId(spreadsheetId) || DEFAULT_SPREADSHEET_ID;
  return `https://docs.google.com/spreadsheets/d/${cleanId}/edit`;
}

interface AdminSlotManagerTabProps {
  token: string;
  adminData: AdminDashboardData;
  onSyncAdminData: (data: AdminDashboardData, isUpdateAction?: boolean) => void;
  onToast: (message: string) => void;
}

export function AdminSlotManagerTab({
  token,
  adminData,
  onSyncAdminData,
  onToast,
}: AdminSlotManagerTabProps) {
  const slotData = adminData.slotData;

  const [cfg, setCfg] = useState<SlotGameConfig>(() => ({ ...slotData.config }));
  const [cfgInputs, setCfgInputs] = useState(() => ({
    top1Coins: String(slotData.config.top1Coins),
    top2Coins: String(slotData.config.top2Coins),
    top3Coins: String(slotData.config.top3Coins),
    top4To10Coins: String(slotData.config.top4To10Coins),
    dailyRewardCredits: String(slotData.config.dailyRewardCredits),
    minRedeemCoins: String(slotData.config.minRedeemCoins),
    coinsPerConversionUnit: String(slotData.config.coinsPerConversionUnit),
    creditsPerConversionUnit: String(slotData.config.creditsPerConversionUnit),
  }));
  const [isCfgDirty, setIsCfgDirty] = useState(false);
  const [savingCfg, setSavingCfg] = useState(false);

  const [statusFilter, setStatusFilter] = useState<"ALL" | SlotRedemptionStatus>("ALL");
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyRedeemId, setBusyRedeemId] = useState<string | null>(null);
  const [confirmDeleteRedeemId, setConfirmDeleteRedeemId] = useState<string | null>(null);
  const [awarding, setAwarding] = useState(false);
  const [pruning, setPruning] = useState(false);
  const [busyPlayerId, setBusyPlayerId] = useState<string | null>(null);
  const [confirmDeletePlayerId, setConfirmDeletePlayerId] = useState<string | null>(null);

  // Daily Top 3 Archive state (12:00 AM IST rollover + manual Coin payout)
  const [snapshottingArchive, setSnapshottingArchive] = useState(false);
  const [busyArchiveKey, setBusyArchiveKey] = useState<string | null>(null);
  const [confirmPayTarget, setConfirmPayTarget] = useState<
    | { mode: "single"; record: SlotDailyTop3ArchiveRecord }
    | { mode: "day"; istDayKey: string; count: number; totalCoins: number }
    | null
  >(null);

  // Real-Time Player Moderation, Creation & Search state
  const [playerSearch, setPlayerSearch] = useState("");
  const [showCreatePlayer, setShowCreatePlayer] = useState(false);
  const [creatingPlayer, setCreatingPlayer] = useState(false);
  const [newPlayerPoppoId, setNewPlayerPoppoId] = useState("");
  const [newPlayerName, setNewPlayerName] = useState("");
  const [newPlayerPhone, setNewPlayerPhone] = useState("");
  const [newPlayerPassword, setNewPlayerPassword] = useState("");
  const [newPlayerCredits, setNewPlayerCredits] = useState("100000");
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);
  const [playerDrafts, setPlayerDrafts] = useState<
    Record<string, { coinsInput: string; creditsInput: string; nameInput: string }>
  >({});

  // 24/7 Server 20-Second Apps Script Webhook state
  const [webhookInput, setWebhookInput] = useState<string>(
    adminData.config.GOOGLE_SHEET_WEBHOOK_URL || ""
  );
  const [connectingWebhook, setConnectingWebhook] = useState(false);
  const [syncingServerNow, setSyncingServerNow] = useState(false);
  const [serverCountdownSec, setServerCountdownSec] = useState<number>(20);

  useEffect(() => {
    if (isCfgDirty) return;
    setCfg({ ...slotData.config });
    setCfgInputs({
      top1Coins: String(slotData.config.top1Coins),
      top2Coins: String(slotData.config.top2Coins),
      top3Coins: String(slotData.config.top3Coins),
      top4To10Coins: String(slotData.config.top4To10Coins),
      dailyRewardCredits: String(slotData.config.dailyRewardCredits),
      minRedeemCoins: String(slotData.config.minRedeemCoins),
      coinsPerConversionUnit: String(slotData.config.coinsPerConversionUnit),
      creditsPerConversionUnit: String(slotData.config.creditsPerConversionUnit),
    });
  }, [slotData.config, isCfgDirty]);

  useEffect(() => {
    if (adminData.config.GOOGLE_SHEET_WEBHOOK_URL !== undefined) {
      setWebhookInput(adminData.config.GOOGLE_SHEET_WEBHOOK_URL || "");
    }
  }, [adminData.config.GOOGLE_SHEET_WEBHOOK_URL]);

  // Countdown tick for 24/7 Server 20-second sync loop
  useEffect(() => {
    const status = adminData.sheetSyncStatus;
    if (!status?.active || !status.nextSyncAtIso) {
      setServerCountdownSec(20);
      return;
    }
    const updateTick = () => {
      const remaining = Math.max(
        0,
        Math.ceil((Date.parse(status.nextSyncAtIso) - Date.now()) / 1000)
      );
      setServerCountdownSec(remaining);
    };
    updateTick();
    const timer = window.setInterval(updateTick, 1000);
    return () => window.clearInterval(timer);
  }, [adminData.sheetSyncStatus]);

  const todayIstKey = getIstDateKey();

  const leaderboard = useMemo(
    () => buildDailyIstLeaderboard(slotData.profiles, slotData.rankingHistory, cfg),
    [slotData.profiles, slotData.rankingHistory, cfg]
  );

  const filteredRedemptions = useMemo(() => {
    if (statusFilter === "ALL") return slotData.redemptions;
    return slotData.redemptions.filter((r) => r.status === statusFilter);
  }, [slotData.redemptions, statusFilter]);

  const pendingCount = useMemo(
    () => slotData.redemptions.filter((r) => r.status === "PENDING").length,
    [slotData.redemptions]
  );

  const totalPaidCoins = useMemo(
    () =>
      slotData.redemptions
        .filter((r) => r.status === "PAID")
        .reduce((sum, r) => sum + Math.max(0, Number(r.coins || 0)), 0),
    [slotData.redemptions]
  );

  const dailyTop3Archive = useMemo(
    () => slotData.dailyTop3Archive || [],
    [slotData.dailyTop3Archive]
  );

  const groupedArchiveDays = useMemo(() => {
    const map = new Map<string, SlotDailyTop3ArchiveRecord[]>();
    for (const rec of dailyTop3Archive) {
      const list = map.get(rec.istDayKey) || [];
      list.push(rec);
      map.set(rec.istDayKey, list);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([istDayKey, rows]) => {
        const sortedRows = [...rows].sort((x, y) => x.rank - y.rank);
        const pendingRows = sortedRows.filter((r) => r.payoutStatus === "PENDING");
        return {
          istDayKey,
          rows: sortedRows,
          pendingCount: pendingRows.length,
          pendingCoins: pendingRows.reduce((acc, r) => acc + Math.max(0, Number(r.rewardCoins || 0)), 0),
        };
      });
  }, [dailyTop3Archive]);

  const pendingArchiveCount = useMemo(
    () => dailyTop3Archive.filter((r) => r.payoutStatus === "PENDING").length,
    [dailyTop3Archive]
  );

  const filteredProfiles = useMemo(() => {
    const q = playerSearch.trim().toLowerCase();
    if (!q) return slotData.profiles;
    return slotData.profiles.filter(
      (p) =>
        p.poppoId.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        (p.phone || "").toLowerCase().includes(q)
    );
  }, [slotData.profiles, playerSearch]);

  type EditableCfgKey =
    | "top1Coins"
    | "top2Coins"
    | "top3Coins"
    | "top4To10Coins"
    | "dailyRewardCredits"
    | "minRedeemCoins"
    | "coinsPerConversionUnit"
    | "creditsPerConversionUnit";

  const handleCfgInputChange = (key: EditableCfgKey, raw: string) => {
    const digitsOnly = raw.replace(/[^\d]/g, "");
    setIsCfgDirty(true);
    setCfgInputs((prev) => ({ ...prev, [key]: digitsOnly }));
    if (digitsOnly !== "") {
      const parsed = Math.round(Number(digitsOnly));
      if (Number.isFinite(parsed)) {
        setCfg((prev) => ({ ...prev, [key]: parsed }));
      }
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const specs: Array<{ key: EditableCfgKey; label: string; min: number; max: number }> = [
      { key: "top1Coins", label: "1st Place Crown Reward", min: 0, max: 1000000 },
      { key: "top2Coins", label: "2nd Place Crown Reward", min: 0, max: 1000000 },
      { key: "top3Coins", label: "3rd Place Crown Reward", min: 0, max: 1000000 },
      { key: "top4To10Coins", label: "Rank #4–10 Bonus", min: 0, max: 1000000 },
      { key: "dailyRewardCredits", label: "24h Daily Free Credits", min: 1000, max: 10000000 },
      { key: "minRedeemCoins", label: "Min Coin Redemption", min: 10, max: 1000000 },
      { key: "coinsPerConversionUnit", label: "Exchange Unit Coins", min: 1, max: 100000 },
      { key: "creditsPerConversionUnit", label: "Credits Per Unit", min: 10, max: 10000000 },
    ];

    const nextCfg: SlotGameConfig = { ...cfg };
    for (const spec of specs) {
      const raw = cfgInputs[spec.key].trim();
      if (!raw) {
        onToast(`Please enter a number for ${spec.label}.`);
        return;
      }
      const parsed = Math.round(Number(raw));
      if (!Number.isFinite(parsed) || parsed < spec.min || parsed > spec.max) {
        onToast(`${spec.label} must be between ${spec.min.toLocaleString("en-IN")} and ${spec.max.toLocaleString("en-IN")}.`);
        return;
      }
      nextCfg[spec.key] = parsed;
    }

    setSavingCfg(true);
    try {
      const res = await saveAdminSlotConfig(token, nextCfg);
      const savedCfg = res.adminData.slotData.config;
      setCfg({ ...savedCfg });
      setCfgInputs({
        top1Coins: String(savedCfg.top1Coins),
        top2Coins: String(savedCfg.top2Coins),
        top3Coins: String(savedCfg.top3Coins),
        top4To10Coins: String(savedCfg.top4To10Coins),
        dailyRewardCredits: String(savedCfg.dailyRewardCredits),
        minRedeemCoins: String(savedCfg.minRedeemCoins),
        coinsPerConversionUnit: String(savedCfg.coinsPerConversionUnit),
        creditsPerConversionUnit: String(savedCfg.creditsPerConversionUnit),
      });
      setIsCfgDirty(false);
      onSyncAdminData(res.adminData, false);
      onToast(res.message);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Failed to save slot economy settings");
    } finally {
      setSavingCfg(false);
    }
  };

  const handleUpdateRedemption = async (redemptionId: string, status: SlotRedemptionStatus) => {
    setBusyRedeemId(redemptionId);
    try {
      const existing = slotData.redemptions.find((r) => r.redemptionId === redemptionId);
      const adminNote =
        noteDrafts[redemptionId] !== undefined
          ? noteDrafts[redemptionId]
          : existing?.adminNote || "";
      const res = await updateAdminSlotRedemption(token, {
        redemptionId,
        status,
        adminNote,
      });
      onSyncAdminData(res.adminData, false);
      onToast(res.message);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not update redemption status");
    } finally {
      setBusyRedeemId(null);
    }
  };

  const handleDeleteRedemption = async (redemptionId: string) => {
    setBusyRedeemId(redemptionId);
    try {
      const res = await deleteAdminSlotRedemption(token, redemptionId);
      onSyncAdminData(res.adminData, false);
      setConfirmDeleteRedeemId(null);
      onToast(res.message);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not delete redemption record");
    } finally {
      setBusyRedeemId(null);
    }
  };

  const handleAwardLeaderboard = async () => {
    setAwarding(true);
    try {
      const res = await awardAdminSlotLeaderboard(token);
      onSyncAdminData(res.adminData, false);
      onToast(res.message);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Failed to award leaderboard prizes");
    } finally {
      setAwarding(false);
    }
  };

  const handlePruneRankings = async () => {
    setPruning(true);
    try {
      const res = await pruneAdminSlotRankings(token);
      onSyncAdminData(res.adminData, false);
      onToast(res.message);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Failed to prune ranking logs");
    } finally {
      setPruning(false);
    }
  };

  const handleAdjustPlayer = async (
    poppoId: string,
    payload: {
      addCoins?: number;
      addCredits?: number;
      setCoins?: number;
      setCredits?: number;
      setName?: string;
      resetName?: boolean;
      removeDp?: boolean;
      setDp?: string;
    }
  ) => {
    setBusyPlayerId(poppoId);
    try {
      const res = await adjustAdminSlotPlayer(token, { poppoId, ...payload });
      onSyncAdminData(res.adminData, false);
      const updatedProf = res.adminData.slotData.profiles.find((p) => p.poppoId === poppoId);
      if (updatedProf) {
        setPlayerDrafts((prev) => ({
          ...prev,
          [poppoId]: {
            coinsInput: String(updatedProf.poppoCoins),
            creditsInput: String(updatedProf.credits),
            nameInput: updatedProf.name,
          },
        }));
      }
      onToast(res.message);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not update player profile");
    } finally {
      setBusyPlayerId(null);
    }
  };

  const handleAdminUploadPlayerDp = async (
    poppoId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressDpImageFile(file);
      await handleAdjustPlayer(poppoId, { setDp: dataUrl });
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not process player DP image");
    } finally {
      e.target.value = "";
    }
  };

  const handleToggleManagePlayer = (profile: SlotPlayerProfile) => {
    setConfirmDeletePlayerId(null);
    if (expandedPlayerId === profile.poppoId) {
      setExpandedPlayerId(null);
      return;
    }
    setPlayerDrafts((prev) => ({
      ...prev,
      [profile.poppoId]: {
        coinsInput: String(profile.poppoCoins),
        creditsInput: String(profile.credits),
        nameInput: profile.name,
      },
    }));
    setExpandedPlayerId(profile.poppoId);
  };

  const handleCreatePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    const poppoId = newPlayerPoppoId.trim();
    const name = newPlayerName.trim();
    const phone = newPlayerPhone.trim();
    const password = newPlayerPassword;
    const credits = Math.max(0, Math.round(Number(newPlayerCredits || cfg.dailyRewardCredits || 100000)));
    if (!poppoId || !name || !phone || password.length < 4) {
      onToast("Enter Poppo ID, Display Name, 10-digit Phone, and a 4+ char PIN/Password.");
      return;
    }
    setCreatingPlayer(true);
    try {
      const res = await createAdminSlotPlayer(token, {
        poppoId,
        name,
        phone,
        password,
        credits,
      });
      onSyncAdminData(res.adminData, false);
      setNewPlayerPoppoId("");
      setNewPlayerName("");
      setNewPlayerPhone("");
      setNewPlayerPassword("");
      setNewPlayerCredits(String(cfg.dailyRewardCredits || 100000));
      setShowCreatePlayer(false);
      onToast(res.message);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not create player profile");
    } finally {
      setCreatingPlayer(false);
    }
  };

  const handleDeletePlayer = async (poppoId: string) => {
    setBusyPlayerId(poppoId);
    try {
      const res = await deleteAdminSlotPlayer(token, poppoId);
      onSyncAdminData(res.adminData, false);
      setConfirmDeletePlayerId(null);
      if (expandedPlayerId === poppoId) {
        setExpandedPlayerId(null);
      }
      onToast(res.message);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not delete player profile");
    } finally {
      setBusyPlayerId(null);
    }
  };

  const handleSnapshotTop3Archive = async () => {
    setSnapshottingArchive(true);
    try {
      const res = await snapshotAdminSlotTop3Archive(token);
      onSyncAdminData(res.adminData, false);
      onToast(res.message);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not snapshot Daily Top 3 archive");
    } finally {
      setSnapshottingArchive(false);
    }
  };

  const handleConfirmArchivePayout = async () => {
    if (!confirmPayTarget) return;
    const key =
      confirmPayTarget.mode === "single"
        ? confirmPayTarget.record.archiveId
        : confirmPayTarget.istDayKey;
    setBusyArchiveKey(key);
    try {
      const res =
        confirmPayTarget.mode === "single"
          ? await payAdminSlotArchiveWinner(token, {
              archiveId: confirmPayTarget.record.archiveId,
            })
          : await payAdminSlotArchiveWinner(token, {
              istDayKey: confirmPayTarget.istDayKey,
            });
      onSyncAdminData(res.adminData, false);
      onToast(res.message);
      setConfirmPayTarget(null);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not credit Poppo Coins");
    } finally {
      setBusyArchiveKey(null);
    }
  };

  const handleConnectWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = webhookInput.trim();
    if (!cleaned || !cleaned.startsWith("https://script.google.com/")) {
      onToast("Paste your deployed Apps Script Web App URL (https://script.google.com/macros/s/.../exec)");
      return;
    }
    setConnectingWebhook(true);
    try {
      const res = await connectAdminSheetWebhook(token, cleaned);
      onSyncAdminData(res.adminData, false);
      onToast(res.message);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not connect Apps Script webhook");
    } finally {
      setConnectingWebhook(false);
    }
  };

  const handleServerSyncNow = async () => {
    setSyncingServerNow(true);
    try {
      const res = await triggerAdminSheetSyncNow(token);
      onSyncAdminData(res.adminData, false);
      onToast(res.message);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Server 8-tab sync failed");
    } finally {
      setSyncingServerNow(false);
    }
  };

  const handleCopyAppsScript = async () => {
    try {
      await navigator.clipboard.writeText(appsScriptRaw);
      onToast(
        "Unified 10-Tab Code.gs copied! Paste into Extensions → Apps Script in your Google Sheet and Deploy as Web App."
      );
    } catch {
      onToast("Copy blocked by browser clipboard permissions");
    }
  };

  const resolvedSpreadsheetId =
    extractSpreadsheetId(adminData.config.GOOGLE_SHEET_ID || "") || DEFAULT_SPREADSHEET_ID;

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#D4A85B]/40 bg-[#FDF9F1] p-4">
          <p className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">
            Permanent Profiles
          </p>
          <p className="font-mono-tabular mt-1 text-2xl font-extrabold text-stone-950">
            {slotData.profiles.length}
          </p>
          <p className="mt-0.5 text-[11px] text-stone-600">Saved permanently (never pruned)</p>
        </div>

        <div className="rounded-2xl border border-[#D4A85B]/40 bg-[#FDF9F1] p-4">
          <p className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">
            Today&apos;s IST Spin Logs
          </p>
          <p className="font-mono-tabular mt-1 text-2xl font-extrabold text-stone-950">
            {slotData.rankingHistory.length}
          </p>
          <p className="mt-0.5 text-[11px] text-stone-600">
            IST Date {todayIstKey} · Auto-resets 12:00 AM IST
          </p>
        </div>

        <div className="rounded-2xl border border-amber-300/60 bg-amber-50/70 p-4">
          <p className="text-[11px] font-bold tracking-wider text-amber-900 uppercase">
            Pending Payouts
          </p>
          <p className="font-mono-tabular mt-1 text-2xl font-extrabold text-amber-950">
            {pendingCount}
          </p>
          <p className="mt-0.5 text-[11px] text-amber-800">Mark Paid to auto-deduct Coins</p>
        </div>

        <div className="rounded-2xl border border-emerald-300/60 bg-emerald-50/70 p-4">
          <p className="text-[11px] font-bold tracking-wider text-emerald-900 uppercase">
            Total Coins Paid
          </p>
          <p className="font-mono-tabular mt-1 text-2xl font-extrabold text-emerald-950">
            {formatIndianCredits(totalPaidCoins)}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-800">Verified Poppo Coin payouts</p>
        </div>
      </div>

      {/* Economy & Leaderboard Reward Controls */}
      <form
        onSubmit={(e) => void handleSaveConfig(e)}
        className="rounded-2xl border border-[#D4A85B]/45 bg-white p-5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200/80 pb-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-stone-950">
              <Coins className="h-4 w-4 text-[#B8863B]" />
              <span>Live Economy, Rewards &amp; Conversion Rate</span>
            </h3>
            <p className="text-xs text-stone-600">
              Changes immediately update the 3D Slot Arcade leaderboard prizes, 24h daily credits, and coin-to-credit exchange rate.
            </p>
          </div>
          <button
            type="submit"
            disabled={savingCfg}
            className="btn-luxury-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{savingCfg ? "Saving..." : "Save Live Settings"}</span>
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="text-xs font-bold text-stone-700">1st Place Crown Reward (Poppo Coins)</span>
            <input
              type="text"
              inputMode="numeric"
              value={cfgInputs.top1Coins}
              onChange={(e) => handleCfgInputChange("top1Coins", e.target.value)}
              className="font-mono-tabular mt-1 w-full rounded-xl border border-stone-300 bg-[#FDFBF7] px-3 py-2 text-sm font-bold text-stone-900"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-stone-700">2nd Place Crown Reward (Poppo Coins)</span>
            <input
              type="text"
              inputMode="numeric"
              value={cfgInputs.top2Coins}
              onChange={(e) => handleCfgInputChange("top2Coins", e.target.value)}
              className="font-mono-tabular mt-1 w-full rounded-xl border border-stone-300 bg-[#FDFBF7] px-3 py-2 text-sm font-bold text-stone-900"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-stone-700">3rd Place Crown Reward (Poppo Coins)</span>
            <input
              type="text"
              inputMode="numeric"
              value={cfgInputs.top3Coins}
              onChange={(e) => handleCfgInputChange("top3Coins", e.target.value)}
              className="font-mono-tabular mt-1 w-full rounded-xl border border-stone-300 bg-[#FDFBF7] px-3 py-2 text-sm font-bold text-stone-900"
            />
          </label>

          <label className="block">
            <span className="text-xs font-bold text-stone-700">Rank #4–10 Bonus (Poppo Coins)</span>
            <input
              type="text"
              inputMode="numeric"
              value={cfgInputs.top4To10Coins}
              onChange={(e) => handleCfgInputChange("top4To10Coins", e.target.value)}
              className="font-mono-tabular mt-1 w-full rounded-xl border border-stone-300 bg-[#FDFBF7] px-3 py-2 text-sm font-bold text-stone-900"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-stone-700">24h Daily Free Credits (1 Lakh = 100000)</span>
            <input
              type="text"
              inputMode="numeric"
              value={cfgInputs.dailyRewardCredits}
              onChange={(e) => handleCfgInputChange("dailyRewardCredits", e.target.value)}
              className="font-mono-tabular mt-1 w-full rounded-xl border border-stone-300 bg-[#FDFBF7] px-3 py-2 text-sm font-bold text-stone-900"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-stone-700">Min Coin Redemption</span>
            <input
              type="text"
              inputMode="numeric"
              value={cfgInputs.minRedeemCoins}
              onChange={(e) => handleCfgInputChange("minRedeemCoins", e.target.value)}
              className="font-mono-tabular mt-1 w-full rounded-xl border border-stone-300 bg-[#FDFBF7] px-3 py-2 text-sm font-bold text-stone-900"
            />
          </label>

          <label className="block">
            <span className="text-xs font-bold text-stone-700">Exchange Unit (Default: 5,000 Coins)</span>
            <input
              type="text"
              inputMode="numeric"
              value={cfgInputs.coinsPerConversionUnit}
              onChange={(e) => handleCfgInputChange("coinsPerConversionUnit", e.target.value)}
              className="font-mono-tabular mt-1 w-full rounded-xl border border-stone-300 bg-[#FDFBF7] px-3 py-2 text-sm font-bold text-stone-900"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-stone-700">Credits Per Unit (Default: 1,00,000)</span>
            <input
              type="text"
              inputMode="numeric"
              value={cfgInputs.creditsPerConversionUnit}
              onChange={(e) => handleCfgInputChange("creditsPerConversionUnit", e.target.value)}
              className="font-mono-tabular mt-1 w-full rounded-xl border border-stone-300 bg-[#FDFBF7] px-3 py-2 text-sm font-bold text-stone-900"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-stone-700">Daily Leaderboard Reset</span>
            <div className="mt-1 flex h-[38px] items-center rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 text-xs font-bold text-emerald-900">
              Auto-Resets 12:00 AM IST ({todayIstKey})
            </div>
          </label>
        </div>
      </form>

      {/* Poppo Coin Redemption Queue */}
      <section className="rounded-2xl border border-[#D4A85B]/45 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200/80 pb-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-stone-950">
              <Gift className="h-4 w-4 text-[#9D2B48]" />
              <span>Poppo Coin Redemption Queue</span>
            </h3>
            <p className="text-xs text-stone-600">
              Marking a pending request as <strong>Paid</strong> automatically deducts Poppo Coins from the user&apos;s wallet and updates Google Sheets.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(["ALL", "PENDING", "PAID", "REJECTED"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  statusFilter === tab
                    ? "bg-[#9D2B48] text-white"
                    : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          {filteredRedemptions.length === 0 ? (
            <p className="rounded-xl border border-stone-200 bg-[#FDFBF7] py-6 text-center text-xs text-stone-500">
              No redemption requests match this filter.
            </p>
          ) : (
            filteredRedemptions.map((rec) => {
              const isBusy = busyRedeemId === rec.redemptionId;
              const noteVal =
                noteDrafts[rec.redemptionId] !== undefined
                  ? noteDrafts[rec.redemptionId]
                  : rec.adminNote;
              return (
                <div
                  key={rec.redemptionId}
                  className="flex flex-col gap-3 rounded-2xl border border-stone-200/90 bg-[#FDFBF7] p-3.5 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tabular text-xs font-extrabold text-stone-950">
                        {rec.redemptionId}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                          rec.status === "PAID"
                            ? "bg-emerald-100 text-emerald-800"
                            : rec.status === "REJECTED"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {rec.status}
                      </span>
                      <span className="font-mono-tabular text-xs font-extrabold text-[#9D2B48]">
                        {formatIndianCredits(rec.coins)} Poppo Coins
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-stone-800">
                      {rec.playerName} (Account ID: {rec.poppoId}) → Target Poppo ID:{" "}
                      <strong className="font-mono-tabular text-[#0F766E]">{rec.targetPoppoId}</strong>
                    </p>
                    <p className="text-[11px] text-stone-500">
                      Requested: {rec.requestedAt}
                      {rec.processedAt ? ` · Processed: ${rec.processedAt}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={noteVal}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({ ...prev, [rec.redemptionId]: e.target.value }))
                      }
                      placeholder="Txn ref / admin note..."
                      className="w-48 rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900"
                    />

                    {rec.status !== "PAID" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleUpdateRedemption(rec.redemptionId, "PAID")}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Mark Paid &amp; Deduct</span>
                      </button>
                    )}

                    {rec.status === "PENDING" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleUpdateRedemption(rec.redemptionId, "REJECTED")}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>
                    )}

                    {confirmDeleteRedeemId === rec.redemptionId ? (
                      <div className="inline-flex items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-2 py-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDeleteRedemption(rec.redemptionId)}
                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                        >
                          {isBusy ? "Deleting..." : "Confirm Delete"}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteRedeemId(null)}
                          className="rounded-lg px-2 py-1 text-[11px] font-bold text-stone-600 hover:bg-stone-200/70"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteRedeemId(rec.redemptionId)}
                        title="Permanently delete from Admin Panel & Google Sheet"
                        className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Daily 12:00 AM IST Leaderboard Actions & Preview */}
      <section className="rounded-2xl border border-[#D4A85B]/45 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200/80 pb-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-stone-950">
              <Trophy className="h-4 w-4 text-[#B8863B]" />
              <span>Daily Leaderboard (12:00 AM IST Reset) &amp; Coin Distribution</span>
            </h3>
            <p className="text-xs text-stone-600">
              Credit Poppo Coins to today&apos;s top ranked players (1st: {formatIndianCredits(cfg.top1Coins)} · 2nd: {formatIndianCredits(cfg.top2Coins)} · 3rd: {formatIndianCredits(cfg.top3Coins)}), or clear previous-day logs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={pruning}
              onClick={() => void handlePruneRankings()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{pruning ? "Refreshing..." : "Refresh IST Day Logs"}</span>
            </button>

            <button
              type="button"
              disabled={awarding || leaderboard.length === 0}
              onClick={() => void handleAwardLeaderboard()}
              className="btn-luxury-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              <Award className="h-3.5 w-3.5" />
              <span>{awarding ? "Distributing..." : "Award Today's Winners"}</span>
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {leaderboard.slice(0, 10).map((row) => (
            <div
              key={row.poppoId}
              className="flex items-center justify-between gap-2 rounded-xl border border-stone-200/80 bg-[#FDFBF7] px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2">
                {row.rank <= 3 ? (
                  <LeaderboardCrownGraphic rank={row.rank as 1 | 2 | 3} />
                ) : (
                  <span className="font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-stone-100 text-xs font-bold text-stone-700">
                    #{row.rank}
                  </span>
                )}
                <PlayerDpAvatar dp={row.dp} name={row.name} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-stone-950">{row.name}</p>
                  <p className="font-mono-tabular text-[11px] text-stone-500">
                    ID {row.poppoId} · {formatIndianCredits(row.currentCredits ?? row.totalScore)} Credits Wallet
                  </p>
                </div>
              </div>
              <span className="font-mono-tabular shrink-0 rounded-lg bg-[#FAF0DC] px-2 py-1 text-xs font-extrabold text-[#8A5D1B]">
                +{formatIndianCredits(row.rewardCoins)} Coins
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Daily Top 3 Winners Archive (12:00 AM IST Rollover + Manual Coin Payout) */}
      <section className="rounded-2xl border border-[#D4A85B]/45 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200/80 pb-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-stone-950">
              <Archive className="h-4 w-4 text-[#B45309]" />
              <span>Daily Top 3 Winners Archive (12:00 AM IST)</span>
              <span className="font-mono-tabular text-xs font-bold text-stone-500">
                ({dailyTop3Archive.length} saved · {pendingArchiveCount} pending)
              </span>
            </h3>
            <p className="text-xs text-stone-600">
              Automatically saves each completed IST day&apos;s Top 3 wallet-balance winners to{" "}
              <code>{SHEET_TABS.dailyTop3Archive}</code> as <strong>PENDING</strong>. Coins are credited only when you click{" "}
              <strong>Pay Coins</strong> here or change status to <strong>PAID</strong> in Google Sheets.
            </p>
          </div>

          <button
            type="button"
            disabled={snapshottingArchive || leaderboard.length === 0}
            onClick={() => void handleSnapshotTop3Archive()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4A85B]/70 bg-[#FAF0DC] px-3.5 py-2 text-xs font-bold text-[#6E4511] transition-colors hover:bg-[#F3DFB7] disabled:opacity-50"
          >
            <Archive className="h-3.5 w-3.5" />
            <span>{snapshottingArchive ? "Saving Snapshot..." : "Snapshot Today's Top 3 Now"}</span>
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {groupedArchiveDays.length === 0 ? (
            <p className="rounded-xl border border-stone-200 bg-[#FDFBF7] py-6 text-center text-xs text-stone-500">
              No archived IST days yet. At 12:00 AM IST rollover (or when you click &ldquo;Snapshot Today&apos;s Top 3 Now&rdquo;), Top 3 winners will appear here and sync to Google Sheets.
            </p>
          ) : (
            groupedArchiveDays.map((group) => (
              <div
                key={group.istDayKey}
                className="overflow-hidden rounded-xl border border-stone-200/90 bg-[#FDFBF7]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/80 bg-[#FAF6EE] px-3.5 py-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono-tabular font-extrabold text-stone-950">
                      IST Date: {group.istDayKey}
                    </span>
                    <span className="text-stone-400">·</span>
                    <span className="font-semibold text-stone-600">
                      {group.pendingCount === 0
                        ? "All Paid"
                        : `${group.pendingCount} Pending (${formatIndianCredits(group.pendingCoins)} Coins)`}
                    </span>
                  </div>

                  {group.pendingCount > 1 && (
                    <button
                      type="button"
                      disabled={busyArchiveKey === group.istDayKey}
                      onClick={() =>
                        setConfirmPayTarget({
                          mode: "day",
                          istDayKey: group.istDayKey,
                          count: group.pendingCount,
                          totalCoins: group.pendingCoins,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Pay All Pending ({formatIndianCredits(group.pendingCoins)} Coins)</span>
                    </button>
                  )}
                </div>

                <div className="divide-y divide-stone-200/70">
                  {group.rows.map((rec) => {
                    const isPaid = rec.payoutStatus === "PAID";
                    const isBusy =
                      busyArchiveKey === rec.archiveId || busyArchiveKey === group.istDayKey;
                    return (
                      <div
                        key={rec.archiveId}
                        className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <LeaderboardCrownGraphic rank={rec.rank} />
                          <PlayerDpAvatar dp={rec.dp} name={rec.name} size="sm" />
                          <div className="min-w-0">
                            <p className="flex flex-wrap items-center gap-x-2 text-xs font-bold text-stone-950">
                              <span className="truncate">{rec.name}</span>
                              <span className="font-mono-tabular font-normal text-stone-500">
                                ID {rec.poppoId}
                              </span>
                              {rec.phone && (
                                <span className="font-mono-tabular text-[11px] font-medium text-emerald-800">
                                  {rec.phone}
                                </span>
                              )}
                            </p>
                            <p className="font-mono-tabular text-[11px] text-stone-600">
                              Wallet: <strong>{formatIndianCredits(rec.walletCredits)}</strong> Credits · Prize:{" "}
                              <strong className="text-[#9D2B48]">
                                +{formatIndianCredits(rec.rewardCoins)} Poppo Coins
                              </strong>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span
                            className={`text-[11px] font-extrabold tracking-wide uppercase ${
                              isPaid ? "text-emerald-700" : "text-amber-700"
                            }`}
                          >
                            {isPaid
                              ? `PAID${rec.paidAtIso ? ` · ${new Date(rec.paidAtIso).toLocaleDateString()}` : ""}`
                              : "PENDING"}
                          </span>

                          {!isPaid && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmPayTarget({ mode: "single", record: rec })}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                            >
                              <Coins className="h-3 w-3" />
                              <span>Pay Coins</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Permanent Player Profiles & Real-Time Wallet / Nickname / DP Moderation */}
      <section className="rounded-2xl border border-[#D4A85B]/45 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200/80 pb-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-stone-950">
              <Users className="h-4 w-4 text-[#0F766E]" />
              <span>Permanent Creator Profiles &amp; Real-Time Control ({slotData.profiles.length})</span>
            </h3>
            <p className="text-xs text-stone-600">
              Increase or decrease Coins &amp; Credits, set custom Nicknames, or reset custom DPs in real time. Direct edits in Google Sheet{" "}
              <code>{SHEET_TABS.profiles}</code> also sync automatically every 20 seconds.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreatePlayer((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#0B5B55]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>{showCreatePlayer ? "Close Form" : "+ Create Player"}</span>
            </button>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={playerSearch}
                onChange={(e) => setPlayerSearch(e.target.value)}
                placeholder="Search ID, name, or phone..."
                className="w-full rounded-xl border border-stone-300 bg-[#FDFBF7] py-1.5 pr-8 pl-8 text-xs font-medium text-stone-900 focus:border-[#0F766E] focus:outline-none"
              />
              {playerSearch && (
                <button
                  type="button"
                  onClick={() => setPlayerSearch("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-stone-400 hover:text-stone-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {showCreatePlayer && (
          <form
            onSubmit={(e) => void handleCreatePlayer(e)}
            className="mt-4 rounded-2xl border border-[#0F766E]/30 bg-[#EEF8F7]/65 p-4"
          >
            <p className="text-xs font-extrabold text-[#0B5B55]">
              Create New Player Profile (Auto-Synced to Google Sheet)
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              <input
                type="text"
                required
                value={newPlayerPoppoId}
                onChange={(e) => setNewPlayerPoppoId(e.target.value)}
                placeholder="Poppo ID (e.g. 49201855)"
                className="font-mono-tabular rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900 focus:border-[#0F766E] focus:outline-none"
              />
              <input
                type="text"
                required
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
                placeholder="Display Name"
                className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900 focus:border-[#0F766E] focus:outline-none"
              />
              <input
                type="tel"
                required
                value={newPlayerPhone}
                onChange={(e) => setNewPlayerPhone(e.target.value)}
                placeholder="Phone (10 digits)"
                className="font-mono-tabular rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900 focus:border-[#0F766E] focus:outline-none"
              />
              <input
                type="password"
                required
                minLength={4}
                value={newPlayerPassword}
                onChange={(e) => setNewPlayerPassword(e.target.value)}
                placeholder="Login PIN (4+ chars)"
                className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900 focus:border-[#0F766E] focus:outline-none"
              />
              <input
                type="number"
                min={0}
                value={newPlayerCredits}
                onChange={(e) => setNewPlayerCredits(e.target.value)}
                placeholder="Starting Credits"
                className="font-mono-tabular rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900 focus:border-[#0F766E] focus:outline-none"
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreatePlayer(false)}
                className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingPlayer}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#0B5B55] disabled:opacity-50"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{creatingPlayer ? "Creating & Syncing..." : "Create Player"}</span>
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 max-h-[460px] space-y-2 overflow-y-auto pr-1">
          {filteredProfiles.length === 0 ? (
            <p className="rounded-xl border border-stone-200 bg-[#FDFBF7] py-6 text-center text-xs text-stone-500">
              No player profiles match &ldquo;{playerSearch}&rdquo;.
            </p>
          ) : (
            filteredProfiles.map((p) => {
              const busy = busyPlayerId === p.poppoId;
              const isExpanded = expandedPlayerId === p.poppoId;
              const draft = playerDrafts[p.poppoId] || {
                coinsInput: String(p.poppoCoins),
                creditsInput: String(p.credits),
                nameInput: p.name,
              };
              const hasCustomDp = Boolean(p.dp && p.dp.startsWith("data:image/"));
              const isDefaultDp = p.dp === "avatar:champagne-crown";

              return (
                <div
                  key={p.poppoId}
                  className="overflow-hidden rounded-xl border border-stone-200/90 bg-[#FDFBF7]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PlayerDpAvatar dp={p.dp} name={p.name} size="sm" />
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-stone-950">
                          <span className="truncate">{p.name}</span>
                          <span className="font-mono-tabular font-normal text-stone-500">
                            ID {p.poppoId}
                          </span>
                          {p.phone && (
                            <span className="font-mono-tabular inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800">
                              <Phone className="h-2.5 w-2.5" />
                              {p.phone}
                            </span>
                          )}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-stone-600">
                          Credits: <strong>{formatIndianCredits(p.credits)}</strong> · Poppo Coins:{" "}
                          <strong className="text-[#9D2B48]">{formatIndianCredits(p.poppoCoins)}</strong> · Spins:{" "}
                          {p.totalSpins}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy || p.poppoCoins <= 0}
                        onClick={() => void handleAdjustPlayer(p.poppoId, { addCoins: -500 })}
                        className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-45"
                      >
                        -500C
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleAdjustPlayer(p.poppoId, { addCoins: 500 })}
                        className="rounded-lg border border-[#9D2B48]/35 bg-[#FCF2F5] px-2 py-1 text-[11px] font-bold text-[#8A1F3B] hover:bg-[#F7DCE4] disabled:opacity-45"
                      >
                        +500C
                      </button>
                      <button
                        type="button"
                        disabled={busy || p.credits <= 0}
                        onClick={() => void handleAdjustPlayer(p.poppoId, { addCredits: -100000 })}
                        className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-45"
                      >
                        -1L
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleAdjustPlayer(p.poppoId, { addCredits: 100000 })}
                        className="rounded-lg border border-[#D4A85B]/60 bg-[#FAF0DC] px-2 py-1 text-[11px] font-bold text-[#7C4F14] hover:bg-[#F3DFB7] disabled:opacity-45"
                      >
                        +1L
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleManagePlayer(p)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                          isExpanded
                            ? "border-[#0F766E] bg-[#0F766E] text-white"
                            : "border-[#0F766E]/35 bg-white text-[#0F766E] hover:bg-[#EEF8F7]"
                        }`}
                      >
                        <SlidersHorizontal className="h-3 w-3" />
                        <span>Manage</span>
                        {isExpanded ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )}
                      </button>

                      {confirmDeletePlayerId === p.poppoId ? (
                        <div className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-1.5 py-0.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeletePlayer(p.poppoId)}
                            className="rounded bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            {busy ? "Deleting..." : "Confirm"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmDeletePlayerId(null)}
                            className="rounded px-1.5 py-0.5 text-[11px] font-bold text-stone-600 hover:bg-stone-200/70"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmDeletePlayerId(p.poppoId)}
                          title="Permanently delete player from Admin Panel & Google Sheet"
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 py-1 text-[11px] font-bold text-rose-700 hover:border-rose-400 hover:bg-rose-50 disabled:opacity-45"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-stone-200/80 bg-white px-3.5 py-3">
                      <div className="grid gap-3 md:grid-cols-2">
                        {/* Poppo Coins Real-Time Wallet Control */}
                        <div className="space-y-1.5">
                          <label className="block text-[11px] font-bold text-stone-700">
                            Poppo Coins Wallet (Set Exact or +/-)
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              value={draft.coinsInput}
                              onChange={(e) =>
                                setPlayerDrafts((prev) => ({
                                  ...prev,
                                  [p.poppoId]: { ...draft, coinsInput: e.target.value },
                                }))
                              }
                              className="font-mono-tabular w-full rounded-lg border border-stone-300 bg-[#FDFBF7] px-2.5 py-1.5 text-xs font-bold text-stone-900 focus:border-[#0F766E] focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                const val = Math.max(0, Math.round(Number(draft.coinsInput)));
                                if (!Number.isFinite(val)) return;
                                void handleAdjustPlayer(p.poppoId, { setCoins: val });
                              }}
                              className="shrink-0 rounded-lg bg-[#9D2B48] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#812039] disabled:opacity-50"
                            >
                              Set Coins
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {[-1000, -500, 500, 1000].map((delta) => (
                              <button
                                key={delta}
                                type="button"
                                disabled={busy || (delta < 0 && p.poppoCoins <= 0)}
                                onClick={() => void handleAdjustPlayer(p.poppoId, { addCoins: delta })}
                                className="font-mono-tabular rounded border border-stone-200 bg-stone-50 px-2 py-0.5 text-[10px] font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-45"
                              >
                                {delta > 0 ? `+${delta}` : delta}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Fun Credits Real-Time Wallet Control */}
                        <div className="space-y-1.5">
                          <label className="block text-[11px] font-bold text-stone-700">
                            Fun Credits Wallet (Set Exact or +/-)
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              step={1000}
                              value={draft.creditsInput}
                              onChange={(e) =>
                                setPlayerDrafts((prev) => ({
                                  ...prev,
                                  [p.poppoId]: { ...draft, creditsInput: e.target.value },
                                }))
                              }
                              className="font-mono-tabular w-full rounded-lg border border-stone-300 bg-[#FDFBF7] px-2.5 py-1.5 text-xs font-bold text-stone-900 focus:border-[#0F766E] focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                const val = Math.max(0, Math.round(Number(draft.creditsInput)));
                                if (!Number.isFinite(val)) return;
                                void handleAdjustPlayer(p.poppoId, { setCredits: val });
                              }}
                              className="shrink-0 rounded-lg bg-[#8A5D1B] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#704A14] disabled:opacity-50"
                            >
                              Set Credits
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {[
                              { label: "-5L", delta: -500000 },
                              { label: "-1L", delta: -100000 },
                              { label: "+1L", delta: 100000 },
                              { label: "+5L", delta: 500000 },
                            ].map((btn) => (
                              <button
                                key={btn.label}
                                type="button"
                                disabled={busy || (btn.delta < 0 && p.credits <= 0)}
                                onClick={() =>
                                  void handleAdjustPlayer(p.poppoId, { addCredits: btn.delta })
                                }
                                className="font-mono-tabular rounded border border-stone-200 bg-stone-50 px-2 py-0.5 text-[10px] font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-45"
                              >
                                {btn.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Nickname Replacement / Reset */}
                        <div className="space-y-1.5">
                          <label className="block text-[11px] font-bold text-stone-700">
                            Nickname Moderation (Custom Replacement or Default Reset)
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              maxLength={48}
                              value={draft.nameInput}
                              onChange={(e) =>
                                setPlayerDrafts((prev) => ({
                                  ...prev,
                                  [p.poppoId]: { ...draft, nameInput: e.target.value },
                                }))
                              }
                              placeholder={`Player ${p.poppoId}`}
                              className="w-full rounded-lg border border-stone-300 bg-[#FDFBF7] px-2.5 py-1.5 text-xs font-semibold text-stone-900 focus:border-[#0F766E] focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={busy || !draft.nameInput.trim()}
                              onClick={() =>
                                void handleAdjustPlayer(p.poppoId, {
                                  setName: draft.nameInput.trim(),
                                })
                              }
                              className="shrink-0 rounded-lg bg-[#0F766E] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#0B5B55] disabled:opacity-50"
                            >
                              Save Name
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleAdjustPlayer(p.poppoId, { resetName: true })
                              }
                              title={`Reset nickname to Player ${p.poppoId}`}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-[11px] font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Reset ID</span>
                            </button>
                          </div>
                        </div>

                        {/* DP Avatar Upload, Presets & Moderation */}
                        <div className="space-y-2">
                          <label className="block text-[11px] font-bold text-stone-700">
                            DP Avatar Control (Saves Permanently to Google Sheet)
                          </label>
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-[#FDFBF7] px-2.5 py-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <PlayerDpAvatar dp={p.dp} name={p.name} size="sm" />
                              <span className="truncate text-[11px] font-medium text-stone-700">
                                {hasCustomDp
                                  ? "Custom Photo (Synced)"
                                  : isDefaultDp
                                    ? "Default Emblem"
                                    : `Preset (${p.dp.replace("avatar:", "")})`}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <label
                                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0F766E] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0B5B55] ${
                                  busy ? "pointer-events-none opacity-50" : ""
                                }`}
                              >
                                <Upload className="h-3 w-3" />
                                <span>{busy ? "Saving..." : "Upload DP"}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={busy}
                                  onChange={(e) => void handleAdminUploadPlayerDp(p.poppoId, e)}
                                  className="hidden"
                                />
                              </label>
                              <button
                                type="button"
                                disabled={busy || isDefaultDp}
                                onClick={() =>
                                  void handleAdjustPlayer(p.poppoId, { removeDp: true })
                                }
                                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-45"
                              >
                                <ImageOff className="h-3 w-3" />
                                <span>Reset DP</span>
                              </button>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {SLOT_PRESET_AVATARS.map((preset) => {
                              const activePreset = p.dp === preset.id;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  disabled={busy}
                                  title={`Set ${preset.label} preset`}
                                  onClick={() =>
                                    void handleAdjustPlayer(p.poppoId, { setDp: preset.id })
                                  }
                                  className={`rounded-full p-0.5 transition-all disabled:opacity-50 ${
                                    activePreset
                                      ? "ring-2 ring-[#0F766E] ring-offset-1"
                                      : "opacity-80 hover:opacity-100"
                                  }`}
                                >
                                  <PlayerDpAvatar dp={preset.id} name={p.name} size="sm" />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Permanent Delete Player (Two-Way Sheet Sync) */}
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200/90 bg-rose-50/70 px-3 py-2.5">
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-rose-900">
                            Delete Player Permanently (Admin Panel &amp; Google Sheet)
                          </p>
                          <p className="text-[11px] text-rose-700/90">
                            Removes <strong>{p.name}</strong> ({p.poppoId}) and today&apos;s ranking logs from both portal and Google Sheet.
                          </p>
                        </div>

                        {confirmDeletePlayerId === p.poppoId ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDeletePlayer(p.poppoId)}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>{busy ? "Deleting..." : "Confirm Permanent Delete"}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmDeletePlayerId(null)}
                              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-stone-700 hover:bg-stone-100"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmDeletePlayerId(p.poppoId)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-600 hover:text-white disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete Player</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Primary Google Sheet · 20-Second Automatic Bidirectional Sync */}
      <section className="rounded-2xl border-2 border-[#D4A85B]/60 bg-[#FDF9F1] p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D4A85B]/30 pb-3.5">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-stone-950">
              <Database className="h-4 w-4 text-[#0F766E]" />
              <span>Primary Google Sheet · 20-Second Bidirectional Sync (All 8 Tabs)</span>
            </h3>
            <p className="mt-0.5 text-xs text-stone-600">
              Syncs Admin Portal (<code>{SHEET_TABS.settings}</code>, <code>{SHEET_TABS.nocPolicy}</code>,{" "}
              <code>{SHEET_TABS.feedback}</code>), NOC Certificates (<code>{SHEET_TABS.nocRequests}</code>),
              and Fish Slot Profiles, Daily Rankings, 12 AM IST Top 3 Archive &amp; Redemptions (
              <code>{SHEET_TABS.profiles}</code>, <code>{SHEET_TABS.rankings}</code>,{" "}
              <code>{SHEET_TABS.dailyTop3Archive}</code>, <code>{SHEET_TABS.redemptions}</code>) every 20 seconds.
            </p>
          </div>

          <a
            href={buildSpreadsheetUrl(resolvedSpreadsheetId)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F766E]/35 bg-white px-3 py-1.5 text-xs font-bold text-[#0F766E] transition-colors hover:bg-[#EEF8F7]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open Linked Sheet</span>
          </a>
        </div>

        {/* PART 1: 24/7 Server-Side 20-Second Sync via Code.gs Extension */}
        <div className="mt-4 rounded-2xl border border-[#D4A85B]/45 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold text-stone-950">
                1. 24/7 Server-Side 20-Second Sync (Code.gs Extension)
              </span>
              {adminData.sheetSyncStatus?.active ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
                  LIVE · Next sync in {serverCountdownSec}s
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                  <Clock className="h-3 w-3" />
                  Awaiting Apps Script Web App URL
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyAppsScript()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4A85B]/70 bg-[#FAF0DC] px-3 py-1.5 text-xs font-bold text-[#6E4511] transition-colors hover:bg-[#F3DFB7]"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Unified 10-Tab Code.gs</span>
              </button>
              {adminData.sheetSyncStatus?.webhookConfigured && (
                <button
                  type="button"
                  disabled={syncingServerNow}
                  onClick={() => void handleServerSyncNow()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F766E]/40 bg-[#EEF8F7] px-3 py-1.5 text-xs font-bold text-[#0F766E] hover:bg-[#DFF2F0] disabled:opacity-55"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncingServerNow ? "animate-spin" : ""}`} />
                  <span>{syncingServerNow ? "Syncing..." : "Sync Now"}</span>
                </button>
              )}
            </div>
          </div>

          <form
            onSubmit={(e) => void handleConnectWebhook(e)}
            className="mt-3 grid gap-2.5 md:grid-cols-[1fr_auto] md:items-end"
          >
            <label className="block">
              <span className="text-[11px] font-bold text-stone-700">
                Apps Script Web App URL (ends with /exec — runs 24/7 every 20s even when Admin is closed)
              </span>
              <input
                type="url"
                value={webhookInput}
                onChange={(e) => setWebhookInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className="font-mono-tabular mt-1 w-full rounded-xl border border-stone-300 bg-[#FDFBF7] px-3 py-2 text-xs font-semibold text-stone-900 focus:border-[#0F766E] focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={connectingWebhook}
              className="btn-luxury-primary inline-flex h-[38px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white disabled:opacity-55"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>{connectingWebhook ? "Connecting..." : "Connect & Start 20s Sync"}</span>
            </button>
          </form>

          {adminData.sheetSyncStatus && adminData.sheetSyncStatus.webhookConfigured && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-[#FDFBF7] px-3 py-2 text-[11px] text-stone-700">
              <span>
                Sync Cycles: <strong className="font-mono-tabular">{adminData.sheetSyncStatus.syncCount}</strong>
                {adminData.sheetSyncStatus.lastSyncAtIso
                  ? ` · Last Synced: ${new Date(adminData.sheetSyncStatus.lastSyncAtIso).toLocaleTimeString()}`
                  : " · Waiting for first cycle"}
                {adminData.sheetSyncStatus.lastPulledChanges > 0
                  ? ` · Pulled ${adminData.sheetSyncStatus.lastPulledChanges} Sheet edits`
                  : ""}
              </span>
              {adminData.sheetSyncStatus.lastError && (
                <span className="font-semibold text-rose-700">
                  Last error: {adminData.sheetSyncStatus.lastError}
                </span>
              )}
            </div>
          )}

          <ol className="mt-3 grid gap-2 text-[11px] text-stone-600 sm:grid-cols-3">
            <li className="rounded-xl border border-stone-200/80 bg-[#FDFBF7] p-2.5">
              <strong className="text-stone-900">Step 1:</strong> Open your linked Google Sheet →{" "}
              <strong>Extensions → Apps Script</strong> and paste <code>Code.gs</code>.
            </li>
            <li className="rounded-xl border border-stone-200/80 bg-[#FDFBF7] p-2.5">
              <strong className="text-stone-900">Step 2:</strong> Click <strong>Deploy → New deployment → Web app</strong>{" "}
              (Execute as <strong>Me</strong>, Who has access: <strong>Anyone</strong>).
            </li>
            <li className="rounded-xl border border-stone-200/80 bg-[#FDFBF7] p-2.5">
              <strong className="text-stone-900">Step 3:</strong> Paste the <code>/exec</code> URL above and click{" "}
              <strong>Connect &amp; Start 20s Sync</strong>.
            </li>
          </ol>
        </div>
      </section>

      {/* Manual Coin Payout Confirmation Modal for Daily Top 3 Archive */}
      {confirmPayTarget && (
        <div
          onClick={() => !busyArchiveKey && setConfirmPayTarget(null)}
          className="fixed inset-0 z-[200] flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border-2 border-[#D4A85B]/75 bg-[#FFFDF9] p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800">
                  <Coins className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[11px] font-bold tracking-wider text-emerald-800 uppercase">
                    Confirm Manual Coin Payout
                  </p>
                  <h4 className="font-display text-base font-extrabold text-stone-950">
                    {confirmPayTarget.mode === "single"
                      ? `Pay Rank #${confirmPayTarget.record.rank} Winner?`
                      : `Pay All Pending for ${confirmPayTarget.istDayKey}?`}
                  </h4>
                </div>
              </div>
              <button
                type="button"
                disabled={Boolean(busyArchiveKey)}
                onClick={() => setConfirmPayTarget(null)}
                aria-label="Close payout confirmation"
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {confirmPayTarget.mode === "single" ? (
              <p className="mt-3 text-xs leading-relaxed text-stone-700">
                This will credit{" "}
                <strong className="font-mono-tabular text-[#9D2B48]">
                  +{formatIndianCredits(confirmPayTarget.record.rewardCoins)} Poppo Coins
                </strong>{" "}
                to <strong>{confirmPayTarget.record.name}</strong> (Poppo ID{" "}
                <span className="font-mono-tabular font-bold">{confirmPayTarget.record.poppoId}</span>) for{" "}
                <strong>{confirmPayTarget.record.istDayKey}</strong> and permanently lock this archive row as{" "}
                <strong>PAID</strong>.
              </p>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-stone-700">
                This will credit a combined{" "}
                <strong className="font-mono-tabular text-[#9D2B48]">
                  +{formatIndianCredits(confirmPayTarget.totalCoins)} Poppo Coins
                </strong>{" "}
                across <strong>{confirmPayTarget.count} pending winner(s)</strong> for IST Date{" "}
                <span className="font-mono-tabular font-bold">{confirmPayTarget.istDayKey}</span> and mark them as{" "}
                <strong>PAID</strong>.
              </p>
            )}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={Boolean(busyArchiveKey)}
                onClick={() => setConfirmPayTarget(null)}
                className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(busyArchiveKey)}
                onClick={() => void handleConfirmArchivePayout()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{busyArchiveKey ? "Crediting..." : "Confirm & Credit Coins"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
