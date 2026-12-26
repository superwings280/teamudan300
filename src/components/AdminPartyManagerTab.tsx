import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  FileSpreadsheet,
  Flag,
  Globe,
  Lock,
  Megaphone,
  MessageSquareOff,
  MicOff,
  Power,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import appsScriptRaw from "../../google-apps-script/Code.gs?raw";
import { triggerAdminSheetSyncNow } from "../lib/api";
import {
  adminActOnPartyReport,
  adminBanPartyUser,
  adminClosePartyRoom,
  adminCreatePartySystemMessage,
  adminDeletePartyReport,
  adminDeletePartySystemMessage,
  adminDeletePartyUser,
  adminMicBanPartyUser,
  adminMutePartyUser,
  adminSetPartyUserLevel,
  adminSetPartyVerifiedBadge,
  adminUpdatePartyUserCountry,
  adminUpdatePlatformAdmins,
} from "../lib/partyApi";
import {
  OFFICIAL_PLATFORM_ADMIN_ID,
  PARTY_COUNTRIES,
  calculateAgeFromDob,
  formatRemainingRestriction,
  getCountryMeta,
  isOfficialPlatformId,
  isTimeRestrictionActive,
  normalizePartyIdInput,
  resolvePlatformAdminIds,
} from "../lib/partyEngine";
import type {
  PartyDatabaseSlice,
  PartyReportPenaltyType,
  PartyRoomSummary,
  PartyVerifiedBadgeColor,
} from "../types/party";
import type { AdminDashboardData, PublicPortalData, SheetSyncStatus } from "../types/portal";
import { PartyAvatar, PartyLevelBadge } from "./PartyLevelBadge";
import {
  PARTY_V_BADGE_COLORS,
  PARTY_V_BADGE_PRESETS,
  PartyVLogoGlyph,
  PartyVerifiedVBadge,
} from "./PartyVerifiedVBadge";

interface AdminPartyManagerTabProps {
  token: string;
  partyData: PartyDatabaseSlice;
  activeRooms: PartyRoomSummary[];
  sheetSyncStatus?: SheetSyncStatus;
  onAdminDataUpdate: (
    nextAdmin: AdminDashboardData,
    nextPublic: PublicPortalData,
    isUpdateAction?: boolean
  ) => void;
  onToast: (message: string) => void;
}

type CustomDurationDraft = {
  open: boolean;
  value: string;
  unit: "hours" | "days";
};

type ReportActionDraft = {
  actionType: PartyReportPenaltyType | "dismiss";
  duration: "24h" | "7d" | "10d" | "custom" | "permanent";
  customValue: string;
  customUnit: "hours" | "days";
  reason: string;
};

const QUICK_DURATIONS = [
  { key: "24h", label: "24H" },
  { key: "7d", label: "7D" },
  { key: "10d", label: "10D" },
  { key: "permanent", label: "Permanent" },
] as const;

export function AdminPartyManagerTab({
  token,
  partyData,
  activeRooms,
  sheetSyncStatus,
  onAdminDataUpdate,
  onToast,
}: AdminPartyManagerTabProps) {
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState("");
  const [syncingSheet, setSyncingSheet] = useState(false);
  const [countryDrafts, setCountryDrafts] = useState<Record<string, string>>({});
  const [levelDrafts, setLevelDrafts] = useState<Record<string, string>>({});
  const [vBadgeColorDrafts, setVBadgeColorDrafts] = useState<
    Record<string, PartyVerifiedBadgeColor>
  >({});
  const [vBadgeTagDrafts, setVBadgeTagDrafts] = useState<Record<string, string>>({});
  const [deleteConfirmId, setDeleteConfirmId] = useState<string>("");

  // Account Suspension Drafts
  const [banReasonDrafts, setBanReasonDrafts] = useState<Record<string, string>>({});
  const [banReasonErrors, setBanReasonErrors] = useState<Record<string, string>>({});
  const [banCustomDrafts, setBanCustomDrafts] = useState<Record<string, CustomDurationDraft>>({});

  // Global Mic Ban Drafts
  const [micBanReasonDrafts, setMicBanReasonDrafts] = useState<Record<string, string>>({});
  const [micCustomDrafts, setMicCustomDrafts] = useState<Record<string, CustomDurationDraft>>({});

  // Global Comment Ban Drafts
  const [muteReasonDrafts, setMuteReasonDrafts] = useState<Record<string, string>>({});
  const [muteCustomDrafts, setMuteCustomDrafts] = useState<Record<string, CustomDurationDraft>>({});

  // Platform System Messages Composer
  const [sysTitle, setSysTitle] = useState("TEAM PARTY Announcement");
  const [sysPriority, setSysPriority] = useState<"normal" | "important" | "urgent">("important");
  const [sysMessage, setSysMessage] = useState("");

  // Reports Filter & Per-Report Action Drafts
  const [reportFilter, setReportFilter] = useState<"all" | "pending" | "action_taken" | "dismissed">(
    "pending"
  );
  const [reportActionDrafts, setReportActionDrafts] = useState<Record<string, ReportActionDraft>>({});

  // Platform Admins management
  const [newPlatformAdminId, setNewPlatformAdminId] = useState("");

  const systemMessages = partyData.systemMessages || [];
  const reports = partyData.reports || [];
  const platformAdminIds = useMemo(
    () => resolvePlatformAdminIds(partyData.platformAdminPartyIds),
    [partyData.platformAdminPartyIds]
  );

  const filteredReports = useMemo(() => {
    if (reportFilter === "all") return reports;
    return reports.filter((r) => r.status === reportFilter);
  }, [reportFilter, reports]);

  const pendingReportsCount = useMemo(
    () => reports.filter((r) => r.status === "pending").length,
    [reports]
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = partyData.users || [];
    if (!q) return list;
    return list.filter(
      (u) =>
        u.partyId.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.country || "").toLowerCase().includes(q)
    );
  }, [partyData.users, search]);

  const getCustomDraft = (
    map: Record<string, CustomDurationDraft>,
    partyId: string
  ): CustomDurationDraft => map[partyId] || { open: false, value: "3", unit: "days" };

  const getReportDraft = (reportId: string, defaultReason: string): ReportActionDraft =>
    reportActionDrafts[reportId] || {
      actionType: "mic_ban",
      duration: "24h",
      customValue: "3",
      customUnit: "days",
      reason: defaultReason,
    };

  const handleBan = async (
    partyId: string,
    duration: string,
    customOpts?: { customHours?: number; customDays?: number }
  ) => {
    const cleanReason = (banReasonDrafts[partyId] || "").trim();
    if (duration !== "unban" && cleanReason.length < 3) {
      setBanReasonErrors((prev) => ({
        ...prev,
        [partyId]: "Ban reason is mandatory (at least 3 characters).",
      }));
      onToast("Please enter a valid ban reason (minimum 3 characters) before banning.");
      return;
    }
    setBanReasonErrors((prev) => {
      if (!prev[partyId]) return prev;
      const next = { ...prev };
      delete next[partyId];
      return next;
    });

    setBusyId(`ban:${partyId}`);
    try {
      const res = await adminBanPartyUser(token, {
        partyId,
        duration,
        customHours: customOpts?.customHours,
        customDays: customOpts?.customDays,
        reason: duration === "unban" ? undefined : cleanReason,
      });
      if (duration !== "unban") {
        setBanReasonDrafts((prev) => ({ ...prev, [partyId]: "" }));
        setBanCustomDrafts((prev) => ({
          ...prev,
          [partyId]: { ...getCustomDraft(prev, partyId), open: false },
        }));
      }
      onAdminDataUpdate(res.adminData, res.adminData.publicData, false);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to update suspension");
    } finally {
      setBusyId("");
    }
  };

  const handleMicBan = async (
    partyId: string,
    duration: string,
    customOpts?: { customHours?: number; customDays?: number }
  ) => {
    const cleanReason = (micBanReasonDrafts[partyId] || "").trim();
    setBusyId(`mic:${partyId}`);
    try {
      const res = await adminMicBanPartyUser(token, {
        partyId,
        duration,
        customHours: customOpts?.customHours,
        customDays: customOpts?.customDays,
        reason: duration === "unban" ? undefined : cleanReason || undefined,
      });
      if (duration !== "unban") {
        if (cleanReason) setMicBanReasonDrafts((prev) => ({ ...prev, [partyId]: "" }));
        setMicCustomDrafts((prev) => ({
          ...prev,
          [partyId]: { ...getCustomDraft(prev, partyId), open: false },
        }));
      }
      onAdminDataUpdate(res.adminData, res.adminData.publicData, false);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to update mic ban");
    } finally {
      setBusyId("");
    }
  };

  const handleMute = async (
    partyId: string,
    duration: string,
    customOpts?: { customHours?: number; customDays?: number }
  ) => {
    const cleanReason = (muteReasonDrafts[partyId] || "").trim();
    setBusyId(`mute:${partyId}`);
    try {
      const res = await adminMutePartyUser(token, {
        partyId,
        duration,
        customHours: customOpts?.customHours,
        customDays: customOpts?.customDays,
        reason: duration === "unmute" ? undefined : cleanReason || undefined,
      });
      if (duration !== "unmute") {
        if (cleanReason) setMuteReasonDrafts((prev) => ({ ...prev, [partyId]: "" }));
        setMuteCustomDrafts((prev) => ({
          ...prev,
          [partyId]: { ...getCustomDraft(prev, partyId), open: false },
        }));
      }
      onAdminDataUpdate(res.adminData, res.adminData.publicData, false);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to update comment mute");
    } finally {
      setBusyId("");
    }
  };

  const handleSendSystemMessage = async () => {
    const msg = sysMessage.trim();
    if (msg.length < 3) {
      onToast("Please enter a system message (minimum 3 characters).");
      return;
    }
    setBusyId("sysmsg:create");
    try {
      const res = await adminCreatePartySystemMessage(token, {
        title: sysTitle.trim() || "TEAM PARTY Announcement",
        message: msg,
        priority: sysPriority,
      });
      setSysMessage("");
      onAdminDataUpdate(res.adminData, res.adminData.publicData, false);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to send system message");
    } finally {
      setBusyId("");
    }
  };

  const handleDeleteSystemMessage = async (id: string) => {
    setBusyId(`sysmsg:del:${id}`);
    try {
      const res = await adminDeletePartySystemMessage(token, id);
      onAdminDataUpdate(res.adminData, res.adminData.publicData, false);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to delete system message");
    } finally {
      setBusyId("");
    }
  };

  const handleApplyReportAction = async (reportId: string, defaultReason: string) => {
    const draft = getReportDraft(reportId, defaultReason);
    let customHours: number | undefined;
    let customDays: number | undefined;
    if (draft.actionType !== "dismiss" && draft.duration === "custom") {
      const num = Number(draft.customValue);
      if (!Number.isFinite(num) || num <= 0) {
        onToast("Enter a valid custom duration number greater than 0.");
        return;
      }
      if (draft.customUnit === "hours") customHours = num;
      else customDays = num;
    }

    setBusyId(`report:${reportId}`);
    try {
      const res = await adminActOnPartyReport(token, {
        reportId,
        actionType: draft.actionType,
        duration: draft.actionType === "dismiss" ? undefined : draft.duration,
        customHours,
        customDays,
        reason: draft.reason.trim() || defaultReason,
      });
      onAdminDataUpdate(res.adminData, res.adminData.publicData, false);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to apply moderation action");
    } finally {
      setBusyId("");
    }
  };

  const handleDeleteReport = async (reportId: string) => {
    setBusyId(`report:del:${reportId}`);
    try {
      const res = await adminDeletePartyReport(token, reportId);
      onAdminDataUpdate(res.adminData, res.adminData.publicData, false);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to delete report");
    } finally {
      setBusyId("");
    }
  };

  const handleSaveCountry = async (partyId: string, currentCountry: string) => {
    const nextCountry = countryDrafts[partyId] || currentCountry || "India";
    setBusyId(`country:${partyId}`);
    try {
      const res = await adminUpdatePartyUserCountry(token, {
        partyId,
        country: nextCountry,
      });
      onAdminDataUpdate(res.adminData, res.adminData.publicData, false);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to update country");
    } finally {
      setBusyId("");
    }
  };

  const handleSetUserLevel = async (partyId: string, levelValue: number) => {
    const cleanLevel = Math.round(levelValue);
    if (!Number.isFinite(cleanLevel) || cleanLevel < 1 || cleanLevel > 120) {
      onToast("Enter a valid level between 1 and 120.");
      return;
    }
    setBusyId(`level:${partyId}`);
    try {
      const res = await adminSetPartyUserLevel(token, {
        partyId,
        level: cleanLevel,
      });
      onAdminDataUpdate(res.adminData, res.adminData.publicData, false);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to update level");
    } finally {
      setBusyId("");
    }
  };

  const handleDeleteUserAccount = async (partyId: string) => {
    setBusyId(`deluser:${partyId}`);
    try {
      const res = await adminDeletePartyUser(token, partyId);
      setDeleteConfirmId("");
      onAdminDataUpdate(res.adminData, res.adminData.publicData, false);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to delete Party account");
    } finally {
      setBusyId("");
    }
  };

  const handleSetVerifiedBadge = async (
    partyId: string,
    color: PartyVerifiedBadgeColor | null,
    tag?: string
  ) => {
    setBusyId(`vbadge:${partyId}`);
    try {
      const res = await adminSetPartyVerifiedBadge(token, {
        partyId,
        color,
        tag,
      });
      onAdminDataUpdate(res.adminData, res.adminData.publicData, false);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to update V Badge");
    } finally {
      setBusyId("");
    }
  };

  const handleCloseRoom = async (roomId: string) => {
    setBusyId(`room:${roomId}`);
    try {
      const res = await adminClosePartyRoom(token, { roomId });
      onAdminDataUpdate(res.adminData, res.adminData.publicData, false);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to close room");
    } finally {
      setBusyId("");
    }
  };

  const handlePlatformAdminToggle = async (rawPartyId: string, action: "add" | "remove") => {
    const clean = normalizePartyIdInput(rawPartyId);
    if (!clean) {
      onToast("Enter a valid Team Party ID (e.g. 501002 or TP-501002).");
      return;
    }
    setBusyId(`platadmin:${clean}`);
    try {
      const res = await adminUpdatePlatformAdmins(token, { partyId: clean, action });
      if (action === "add") setNewPlatformAdminId("");
      onAdminDataUpdate(res.adminData, res.adminData.publicData, false);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to update Platform Admins");
    } finally {
      setBusyId("");
    }
  };

  const handleCopy10TabScript = async () => {
    try {
      await navigator.clipboard.writeText(appsScriptRaw);
      onToast(
        "Unified 10-Tab Code.gs copied! Paste into Google Sheet → Extensions → Apps Script and Deploy Web App."
      );
    } catch {
      onToast("Could not copy script automatically.");
    }
  };

  const handleSyncSheetNow = async () => {
    setSyncingSheet(true);
    try {
      const res = await triggerAdminSheetSyncNow(token);
      onAdminDataUpdate(res.adminData, res.adminData.publicData, false);
      onToast(res.message || "2-Way Google Sheet sync complete!");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Sheet sync failed.");
    } finally {
      setSyncingSheet(false);
    }
  };

  const bannedCount = (partyData.users || []).filter((u) =>
    isTimeRestrictionActive(u.bannedUntilIso)
  ).length;
  const micBannedCount = (partyData.users || []).filter((u) =>
    isTimeRestrictionActive(u.globalMicBannedUntilIso)
  ).length;
  const mutedCount = (partyData.users || []).filter((u) =>
    isTimeRestrictionActive(u.globalCommentMutedUntilIso)
  ).length;

  return (
    <div className="space-y-6">
      {/* KPI Overview */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-[#E5D7C6] bg-white p-3.5 dark:border-white/10 dark:bg-[#1D1A22]">
          <p className="text-[11px] font-bold text-stone-500">Party Users</p>
          <p className="font-mono-tabular mt-1 text-xl font-extrabold text-stone-950 dark:text-white">
            {(partyData.users || []).length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5D7C6] bg-white p-3.5 dark:border-white/10 dark:bg-[#1D1A22]">
          <p className="text-[11px] font-bold text-stone-500">Live Rooms</p>
          <p className="font-mono-tabular mt-1 text-xl font-extrabold text-emerald-700 dark:text-emerald-400">
            {activeRooms.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5D7C6] bg-white p-3.5 dark:border-white/10 dark:bg-[#1D1A22]">
          <p className="text-[11px] font-bold text-stone-500">Pending Reports</p>
          <p className="font-mono-tabular mt-1 text-xl font-extrabold text-orange-600 dark:text-orange-400">
            {pendingReportsCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5D7C6] bg-white p-3.5 dark:border-white/10 dark:bg-[#1D1A22]">
          <p className="text-[11px] font-bold text-stone-500">Mic Banned</p>
          <p className="font-mono-tabular mt-1 text-xl font-extrabold text-purple-700 dark:text-purple-400">
            {micBannedCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5D7C6] bg-white p-3.5 dark:border-white/10 dark:bg-[#1D1A22]">
          <p className="text-[11px] font-bold text-stone-500">Comment Banned</p>
          <p className="font-mono-tabular mt-1 text-xl font-extrabold text-amber-700 dark:text-amber-400">
            {mutedCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5D7C6] bg-white p-3.5 dark:border-white/10 dark:bg-[#1D1A22]">
          <p className="text-[11px] font-bold text-stone-500">Suspended</p>
          <p className="font-mono-tabular mt-1 text-xl font-extrabold text-rose-700 dark:text-rose-400">
            {bannedCount}
          </p>
        </div>
      </div>

      {/* PLATFORM SYSTEM MESSAGES (BROADCAST TO ALL PARTY USERS) */}
      <div className="rounded-2xl border border-[#D4A85B]/55 bg-white/95 p-5 dark:border-amber-400/20 dark:bg-[#1D1A22]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-stone-950 dark:text-white">
              <Megaphone className="h-4 w-4 text-[#9F1239]" />
              <span>Platform System Messages (All Party Users)</span>
            </h3>
            <p className="mt-0.5 text-xs text-stone-500">
              Send official announcements directly into every Party user&apos;s System Messages inbox. Deleting a message removes it from all accounts immediately.
            </p>
          </div>
          <span className="font-mono-tabular rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-extrabold text-[#9F1239] dark:bg-rose-500/15 dark:text-rose-300">
            {systemMessages.length} Active
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="sm:col-span-3">
            <label className="mb-1 block text-[11px] font-bold text-stone-600 dark:text-stone-300">
              Title
            </label>
            <input
              type="text"
              value={sysTitle}
              onChange={(e) => setSysTitle(e.target.value)}
              maxLength={80}
              placeholder="TEAM PARTY System Notice"
              className="w-full rounded-xl border border-[#E2D4C2] bg-white px-3 py-2 text-xs text-stone-900 focus:border-[#9F1239] focus:outline-none dark:border-white/12 dark:bg-[#141219] dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-stone-600 dark:text-stone-300">
              Priority
            </label>
            <select
              value={sysPriority}
              onChange={(e) =>
                setSysPriority(e.target.value as "normal" | "important" | "urgent")
              }
              className="w-full rounded-xl border border-[#E2D4C2] bg-white px-3 py-2 text-xs font-semibold text-stone-900 focus:border-[#9F1239] focus:outline-none dark:border-white/12 dark:bg-[#141219] dark:text-white"
            >
              <option value="normal">Normal</option>
              <option value="important">Important</option>
              <option value="urgent">Urgent Alert</option>
            </select>
          </div>
        </div>

        <div className="mt-3">
          <textarea
            rows={2}
            value={sysMessage}
            onChange={(e) => setSysMessage(e.target.value)}
            maxLength={600}
            placeholder="Write a system message for all TEAM PARTY users..."
            className="w-full rounded-xl border border-[#E2D4C2] bg-white px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-[#9F1239] focus:outline-none dark:border-white/12 dark:bg-[#141219] dark:text-white"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-[11px] text-stone-400">
              Delivered live via WebSocket &amp; synced to Google Sheet
            </span>
            <button
              type="button"
              disabled={busyId === "sysmsg:create"}
              onClick={() => void handleSendSystemMessage()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8E1E3B] to-[#C8923E] px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{busyId === "sysmsg:create" ? "Sending..." : "Send System Message"}</span>
            </button>
          </div>
        </div>

        {systemMessages.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-[#EAE0D2] pt-3 dark:border-white/8">
            {systemMessages.map((sm) => (
              <div
                key={sm.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#E5D7C6] bg-[#FCF9F4] p-3 dark:border-white/10 dark:bg-[#141219]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                        sm.priority === "urgent"
                          ? "bg-rose-600 text-white"
                          : sm.priority === "important"
                            ? "bg-amber-500 text-stone-950"
                            : "bg-stone-200 text-stone-700 dark:bg-white/10 dark:text-stone-300"
                      }`}
                    >
                      {sm.priority || "normal"}
                    </span>
                    <span className="text-xs font-extrabold text-stone-950 dark:text-white">
                      {sm.title}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-stone-500">
                      {new Date(sm.createdAtIso).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-xs text-stone-700 dark:text-stone-300">
                    {sm.message}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === `sysmsg:del:${sm.id}`}
                  onClick={() => void handleDeleteSystemMessage(sm.id)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* USER & COMMENT REPORTS QUEUE (WITH EVIDENCE & DIRECT MODERATION) */}
      <div className="rounded-2xl border border-[#E5D7C6] bg-white/95 p-5 dark:border-white/10 dark:bg-[#1D1A22]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-stone-950 dark:text-white">
              <Flag className="h-4 w-4 text-orange-600" />
              <span>User &amp; Comment Reports (Evidence &amp; Actions)</span>
              {pendingReportsCount > 0 && (
                <span className="font-mono-tabular rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-extrabold text-white">
                  {pendingReportsCount} Pending
                </span>
              )}
            </h3>
            <p className="mt-0.5 text-xs text-stone-500">
              Review reported accounts and room comments with attached evidence, then apply Mic Ban, Comment Ban, or Account Suspend (24h / 7d / 10d / Custom / Permanent).
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-[#E2D4C2] bg-[#FCF9F4] p-1 dark:border-white/10 dark:bg-[#141219]">
            {(
              [
                { key: "pending", label: "Pending" },
                { key: "action_taken", label: "Actioned" },
                { key: "dismissed", label: "Dismissed" },
                { key: "all", label: "All" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setReportFilter(tab.key)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  reportFilter === tab.key
                    ? "bg-stone-900 text-white dark:bg-rose-600"
                    : "text-stone-600 hover:text-stone-950 dark:text-stone-400 dark:hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredReports.length === 0 ? (
          <p className="mt-5 py-4 text-center text-xs text-stone-500">
            No {reportFilter === "all" ? "" : reportFilter.replace("_", " ")} reports right now.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {filteredReports.map((rpt) => {
              const draft = getReportDraft(rpt.id, rpt.reason);
              return (
                <div
                  key={rpt.id}
                  className="rounded-xl border border-[#E5D7C6] bg-[#FCF9F4] p-4 dark:border-white/10 dark:bg-[#141219]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EAE0D2] pb-2.5 dark:border-white/8">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                          rpt.reportType === "comment"
                            ? "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200"
                            : "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200"
                        }`}
                      >
                        <ShieldAlert className="h-3 w-3" />
                        <span>{rpt.reportType === "comment" ? "Comment Report" : "Account Report"}</span>
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                          rpt.status === "pending"
                            ? "bg-orange-600 text-white"
                            : rpt.status === "action_taken"
                              ? "bg-emerald-600 text-white"
                              : "bg-stone-300 text-stone-800 dark:bg-white/15 dark:text-stone-300"
                        }`}
                      >
                        {rpt.status.replace("_", " ")}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-stone-500">
                        {rpt.id} · {new Date(rpt.createdAtIso).toLocaleString()}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={busyId === `report:del:${rpt.id}`}
                      onClick={() => void handleDeleteReport(rpt.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2 py-1 text-[10px] font-bold text-stone-600 hover:bg-rose-50 hover:text-rose-700 dark:border-white/15 dark:text-stone-300"
                      title="Delete report record"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Delete</span>
                    </button>
                  </div>

                  {/* Target vs Reporter */}
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="flex items-center gap-2.5 rounded-xl border border-rose-200/70 bg-white p-2.5 dark:border-rose-500/20 dark:bg-[#1D1A22]">
                      <PartyAvatar dp={rpt.targetDp} name={rpt.targetName} size="sm" />
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold text-rose-700 uppercase dark:text-rose-300">
                          Reported User (Accused)
                        </p>
                        <p className="truncate text-xs font-extrabold text-stone-950 dark:text-white">
                          {rpt.targetName}{" "}
                          <span className="font-mono-tabular text-[#9F1239] dark:text-rose-300">
                            ({rpt.targetPartyId})
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 rounded-xl border border-[#E2D4C2] bg-white p-2.5 dark:border-white/10 dark:bg-[#1D1A22]">
                      <PartyAvatar dp={rpt.reporterDp} name={rpt.reporterName} size="sm" />
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold text-stone-500 uppercase">
                          Reported By
                        </p>
                        <p className="truncate text-xs font-extrabold text-stone-950 dark:text-white">
                          {rpt.reporterName}{" "}
                          <span className="font-mono-tabular text-stone-600 dark:text-stone-300">
                            ({rpt.reporterPartyId})
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Reason & Details */}
                  <div className="mt-2.5 text-xs text-stone-800 dark:text-stone-200">
                    <span className="font-bold">Reason:</span> {rpt.reason}
                    {rpt.details && (
                      <p className="mt-1 text-[11px] text-stone-600 dark:text-stone-400">
                        <span className="font-semibold">Details:</span> {rpt.details}
                      </p>
                    )}
                  </div>

                  {/* Comment Evidence Box */}
                  {rpt.reportType === "comment" && rpt.evidenceCommentText && (
                    <div className="mt-2.5 rounded-xl border border-amber-400/55 bg-amber-50/85 p-3 dark:border-amber-500/30 dark:bg-amber-950/35">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-extrabold text-amber-900 uppercase dark:text-amber-300">
                        <span>Comment Evidence · Room: {rpt.evidenceRoomTitle || rpt.evidenceRoomId || "Live Room"}</span>
                        {rpt.evidenceCommentAtIso && (
                          <span className="font-mono-tabular">
                            {new Date(rpt.evidenceCommentAtIso).toLocaleTimeString()}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-bold text-stone-950 dark:text-white">
                        {rpt.targetName} ({rpt.targetPartyId}):{" "}
                        <span className="font-medium italic text-stone-800 dark:text-amber-100">
                          &ldquo;{rpt.evidenceCommentText}&rdquo;
                        </span>
                      </p>
                    </div>
                  )}

                  {/* Admin Action Controls OR Resolution Summary */}
                  {rpt.status === "pending" ? (
                    <div className="mt-3 space-y-2.5 rounded-xl border border-[#E2D4C2] bg-white p-3 dark:border-white/10 dark:bg-[#1D1A22]">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-[10px] font-bold text-stone-500 uppercase">
                            Decision / Penalty
                          </label>
                          <select
                            value={draft.actionType}
                            onChange={(e) =>
                              setReportActionDrafts((prev) => ({
                                ...prev,
                                [rpt.id]: {
                                  ...draft,
                                  actionType: e.target.value as PartyReportPenaltyType | "dismiss",
                                },
                              }))
                            }
                            className="w-full rounded-lg border border-[#E2D4C2] bg-white px-2.5 py-1.5 text-xs font-bold text-stone-900 dark:border-white/12 dark:bg-[#141219] dark:text-white"
                          >
                            <option value="mic_ban">Mic Ban (Global)</option>
                            <option value="comment_ban">Comment Ban (Global)</option>
                            <option value="account_suspend">Account Suspend</option>
                            <option value="dismiss">Dismiss Report (No Penalty)</option>
                          </select>
                        </div>

                        {draft.actionType !== "dismiss" && (
                          <div>
                            <label className="mb-1 block text-[10px] font-bold text-stone-500 uppercase">
                              Duration
                            </label>
                            <select
                              value={draft.duration}
                              onChange={(e) =>
                                setReportActionDrafts((prev) => ({
                                  ...prev,
                                  [rpt.id]: {
                                    ...draft,
                                    duration: e.target.value as ReportActionDraft["duration"],
                                  },
                                }))
                              }
                              className="w-full rounded-lg border border-[#E2D4C2] bg-white px-2.5 py-1.5 text-xs font-bold text-stone-900 dark:border-white/12 dark:bg-[#141219] dark:text-white"
                            >
                              <option value="24h">24 Hours</option>
                              <option value="7d">7 Days</option>
                              <option value="10d">10 Days</option>
                              <option value="custom">Custom Duration</option>
                              <option value="permanent">Permanent</option>
                            </select>
                          </div>
                        )}

                        {draft.actionType !== "dismiss" && draft.duration === "custom" && (
                          <div>
                            <label className="mb-1 block text-[10px] font-bold text-stone-500 uppercase">
                              Custom Time
                            </label>
                            <div className="flex gap-1.5">
                              <input
                                type="number"
                                min={1}
                                value={draft.customValue}
                                onChange={(e) =>
                                  setReportActionDrafts((prev) => ({
                                    ...prev,
                                    [rpt.id]: { ...draft, customValue: e.target.value },
                                  }))
                                }
                                className="w-20 rounded-lg border border-[#E2D4C2] bg-white px-2 py-1.5 text-xs font-bold text-stone-900 dark:border-white/12 dark:bg-[#141219] dark:text-white"
                              />
                              <select
                                value={draft.customUnit}
                                onChange={(e) =>
                                  setReportActionDrafts((prev) => ({
                                    ...prev,
                                    [rpt.id]: {
                                      ...draft,
                                      customUnit: e.target.value as "hours" | "days",
                                    },
                                  }))
                                }
                                className="flex-1 rounded-lg border border-[#E2D4C2] bg-white px-2 py-1.5 text-xs font-bold text-stone-900 dark:border-white/12 dark:bg-[#141219] dark:text-white"
                              >
                                <option value="hours">Hours</option>
                                <option value="days">Days</option>
                              </select>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={draft.reason}
                          onChange={(e) =>
                            setReportActionDrafts((prev) => ({
                              ...prev,
                              [rpt.id]: { ...draft, reason: e.target.value },
                            }))
                          }
                          placeholder="Reason / remark shown to user..."
                          className="min-w-[200px] flex-1 rounded-lg border border-[#E2D4C2] bg-white px-2.5 py-1.5 text-xs text-stone-900 dark:border-white/12 dark:bg-[#141219] dark:text-white"
                        />
                        <button
                          type="button"
                          disabled={busyId === `report:${rpt.id}`}
                          onClick={() => void handleApplyReportAction(rpt.id, rpt.reason)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-rose-700 disabled:opacity-50"
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>
                            {busyId === `report:${rpt.id}` ? "Applying..." : "Apply Action"}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200/70 bg-emerald-50/70 px-3 py-2 text-[11px] font-bold text-emerald-900 dark:border-emerald-500/20 dark:bg-emerald-950/30 dark:text-emerald-200">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Action:{" "}
                        {rpt.adminPenaltyType === "mic_ban"
                          ? "Mic Ban"
                          : rpt.adminPenaltyType === "comment_ban"
                            ? "Comment Ban"
                            : rpt.adminPenaltyType === "account_suspend"
                              ? "Account Suspend"
                              : "Dismissed"}
                        {rpt.adminPenaltyDurationLabel ? ` (${rpt.adminPenaltyDurationLabel})` : ""}
                        {rpt.adminActionNote ? ` — ${rpt.adminActionNote}` : ""}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2-Way Google Sheet Live Sync Card (PartyUsers & PartyRooms Tabs) */}
      <div className="rounded-2xl border border-[#D4A85B]/50 bg-gradient-to-br from-[#FFFDF9] to-[#FAF2E4] p-4 dark:border-amber-400/20 dark:from-[#1D1A22] dark:to-[#18151E]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
              <FileSpreadsheet className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
                2-Way Google Sheet Sync ·{" "}
                <span className="font-mono-tabular text-[#8E1E3B] dark:text-amber-300">
                  PartyUsers
                </span>{" "}
                &amp;{" "}
                <span className="font-mono-tabular text-[#8E1E3B] dark:text-amber-300">
                  PartyRooms
                </span>
              </h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-stone-600 dark:text-stone-400">
                Changes made here OR edited directly in your Google Sheet sync automatically every 20 seconds (including System Messages, Reports &amp; Mic Bans).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy10TabScript()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4A85B]/80 bg-[#FAF0DC] px-3 py-2 text-xs font-extrabold text-[#6E4511] transition-colors hover:bg-[#F3DFB7] dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-200"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy Unified 10-Tab Code.gs</span>
            </button>
            <button
              type="button"
              disabled={syncingSheet}
              onClick={() => void handleSyncSheetNow()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-emerald-600 disabled:opacity-55"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingSheet ? "animate-spin" : ""}`} />
              <span>{syncingSheet ? "Syncing..." : "Sync Sheet Now"}</span>
            </button>
          </div>
        </div>

        {sheetSyncStatus?.webhookConfigured && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200/80 bg-white/80 px-3 py-2 text-[11px] text-stone-700 dark:border-white/10 dark:bg-black/20 dark:text-stone-300">
            <span>
              Status:{" "}
              <strong className="text-emerald-700 dark:text-emerald-300">
                {sheetSyncStatus.active ? "20s Auto-Sync Active" : "Connected"}
              </strong>
              {sheetSyncStatus.lastSyncAtIso
                ? ` · Last Sync: ${new Date(sheetSyncStatus.lastSyncAtIso).toLocaleTimeString()}`
                : ""}
              {sheetSyncStatus.lastPulledChanges > 0
                ? ` · Pulled ${sheetSyncStatus.lastPulledChanges} Sheet edits`
                : ""}
            </span>
            {sheetSyncStatus.lastError && (
              <span className="font-semibold text-rose-600 dark:text-rose-300">
                {sheetSyncStatus.lastError}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Official Platform ID (TP-501001) & Dynamic Platform Admins List */}
      <div className="rounded-2xl border border-[#D4A85B]/70 bg-gradient-to-br from-[#FFFDF7] to-[#FAF0DA] p-5 dark:border-amber-400/25 dark:from-[#1F1B24] dark:to-[#16131D]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-stone-950 dark:text-white">
              <Crown className="h-4 w-4 text-amber-600 dark:text-amber-300" />
              <span>Official ID ({OFFICIAL_PLATFORM_ADMIN_ID}) &amp; Platform Admins</span>
            </h3>
            <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
              {OFFICIAL_PLATFORM_ADMIN_ID} is the permanent built-in Official Platform Admin with full in-app moderation, room control, broadcast &amp; protected profile card powers. Add extra Party IDs below to grant them Platform Admin powers.
            </p>
          </div>
          <span className="font-mono-tabular rounded-lg border border-amber-400/45 bg-amber-100/80 px-2.5 py-1 text-[11px] font-extrabold text-amber-900 dark:bg-amber-500/15 dark:text-amber-200">
            {platformAdminIds.length} Platform Admin{platformAdminIds.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newPlatformAdminId}
            onChange={(e) => setNewPlatformAdminId(e.target.value)}
            placeholder="Enter Party ID to make Platform Admin (e.g. 501002 or TP-501002)..."
            className="min-w-[230px] flex-1 rounded-xl border border-[#D9C7AD] bg-white px-3 py-2 text-xs font-semibold text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#141219] dark:text-white"
          />
          <button
            type="button"
            disabled={busyId.startsWith("platadmin:") || !newPlatformAdminId.trim()}
            onClick={() => void handlePlatformAdminToggle(newPlatformAdminId, "add")}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8E1E3B] to-[#C8923E] px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Add Platform Admin</span>
          </button>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {platformAdminIds.map((pid) => {
            const matchedUser = (partyData.users || []).find(
              (u) => normalizePartyIdInput(u.partyId) === pid
            );
            const isOfficial = isOfficialPlatformId(pid);
            return (
              <div
                key={pid}
                className={`flex items-center justify-between gap-2.5 rounded-xl border p-3 ${
                  isOfficial
                    ? "border-amber-400/70 bg-amber-50/90 dark:border-amber-400/35 dark:bg-amber-500/10"
                    : "border-[#E5D7C6] bg-white dark:border-white/10 dark:bg-[#141219]"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <PartyAvatar
                    dp={matchedUser?.dp || "avatar:champagne-crown"}
                    name={matchedUser?.name || pid}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-xs font-extrabold text-stone-950 dark:text-white">
                      <span className="truncate">
                        {matchedUser?.name || (isOfficial ? "TEAM PARTY Official" : pid)}
                      </span>
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono-tabular text-[11px] font-bold text-[#9F1239] dark:text-amber-300">
                        {pid}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${
                          isOfficial
                            ? "bg-amber-500 text-stone-950"
                            : "bg-indigo-600 text-white"
                        }`}
                      >
                        {isOfficial ? "Official Built-In" : "Platform Admin"}
                      </span>
                    </div>
                  </div>
                </div>

                {!isOfficial ? (
                  <button
                    type="button"
                    disabled={busyId === `platadmin:${pid}`}
                    onClick={() => void handlePlatformAdminToggle(pid, "remove")}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Remove</span>
                  </button>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-400/50 bg-white/80 px-2 py-1 text-[10px] font-extrabold text-amber-800 dark:bg-black/30 dark:text-amber-200">
                    <ShieldCheck className="h-3 w-3" />
                    <span>Locked</span>
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Active Live Party Rooms Monitor */}
      <div className="rounded-2xl border border-[#E5D7C6] bg-white/95 p-5 dark:border-white/10 dark:bg-[#1D1A22]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-stone-950 dark:text-white">
            <Crown className="h-4 w-4 text-[#C8923E]" />
            <span>Active Live Party Rooms ({activeRooms.length})</span>
          </h3>
        </div>
        {activeRooms.length === 0 ? (
          <p className="mt-3 text-xs text-stone-500">
            No live Party Rooms are currently open.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {activeRooms.map((room) => (
              <div
                key={room.roomId}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#E5D7C6] bg-[#FAF6EF] p-3.5 dark:border-white/10 dark:bg-[#15131A]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <PartyAvatar dp={room.hostDp} name={room.hostName} size="sm" />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-xs font-extrabold text-stone-950 dark:text-white">
                      {room.isLocked && <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" />}
                      <span className="truncate">{room.title}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-stone-500">
                      Host: {room.hostName} ({room.hostPartyId}) · {room.viewerCount} viewers ·{" "}
                      {room.seatedCount} seated
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === `room:${room.roomId}`}
                  onClick={() => handleCloseRoom(room.roomId)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>Close</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Party Users Moderation & Admin-Only Country Control */}
      <div className="rounded-2xl border border-[#E5D7C6] bg-white/95 p-5 dark:border-white/10 dark:bg-[#1D1A22]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-stone-950 dark:text-white">
              <Users className="h-4 w-4 text-[#9F1239]" />
              <span>Party Accounts, Mic Bans, Comment Bans, Suspensions &amp; Country</span>
            </h3>
            <p className="mt-0.5 text-xs text-stone-500">
              Apply Account Suspension, Global Mic Ban, or Global Comment Ban (24h / 7d / 10d / Custom / Permanent) and edit Country.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Team Party ID, name, country..."
              className="w-full rounded-xl border border-[#E2D4C2] bg-white py-2 pr-3 pl-8 text-xs text-stone-900 placeholder:text-stone-400 focus:border-[#9F1239] focus:outline-none dark:border-white/12 dark:bg-[#141219] dark:text-white"
            />
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <p className="mt-6 text-center text-xs text-stone-500">
            No Live Party Room users registered yet. Users appear here as soon as they sign in with Google.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {filteredUsers.map((user) => {
              const isBanned = isTimeRestrictionActive(user.bannedUntilIso);
              const isMicBanned = isTimeRestrictionActive(user.globalMicBannedUntilIso);
              const isMuted = isTimeRestrictionActive(user.globalCommentMutedUntilIso);
              const age = calculateAgeFromDob(user.dob);
              const countryMeta = getCountryMeta(user.country);
              const selectedCountry = countryDrafts[user.partyId] ?? user.country ?? "India";

              const banCustom = getCustomDraft(banCustomDrafts, user.partyId);
              const micCustom = getCustomDraft(micCustomDrafts, user.partyId);
              const muteCustom = getCustomDraft(muteCustomDrafts, user.partyId);

              const isOfficial = isOfficialPlatformId(user.partyId);
              const isPlatAdmin = isOfficial || platformAdminIds.includes(normalizePartyIdInput(user.partyId));

              return (
                <div
                  key={user.partyId}
                  className={`rounded-xl border p-4 ${
                    isOfficial
                      ? "border-amber-400/75 bg-gradient-to-br from-[#FFFDF7] to-[#FAF1DC] dark:border-amber-400/35 dark:bg-[#1A161F]"
                      : "border-[#E5D7C6] bg-[#FCF9F4] dark:border-white/10 dark:bg-[#141219]"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <PartyAvatar dp={user.dp} name={user.name} size="md" />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-extrabold text-stone-950 dark:text-white">
                            {user.name}
                          </p>
                          <PartyVerifiedVBadge badge={user.verifiedBadge} size="xs" />
                          <PartyLevelBadge xp={user.xp} size="xs" />
                          <span className="font-mono-tabular text-xs font-bold text-[#9F1239] dark:text-rose-300">
                            {user.partyId}
                          </span>
                          {isOfficial ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-amber-500 to-yellow-400 px-2 py-0.5 text-[10px] font-extrabold text-stone-950">
                              <Crown className="h-3 w-3" />
                              <span>Official Admin · 501001</span>
                            </span>
                          ) : isPlatAdmin ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                              <ShieldCheck className="h-3 w-3" />
                              <span>Platform Admin</span>
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-[11px] text-stone-500">
                          {user.email || "Google Verified"} · {user.gender}
                          {age !== null ? ` · ${age} yrs` : ""} · {countryMeta.flag}{" "}
                          {countryMeta.name} · {user.xp.toLocaleString("en-IN")} XP
                        </p>
                        {(isBanned || isMicBanned || isMuted) && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] font-bold">
                            {isBanned && (
                              <span className="text-rose-600 dark:text-rose-400">
                                Account Suspended ({formatRemainingRestriction(user.bannedUntilIso)})
                                {user.banReason ? ` — ${user.banReason}` : ""}
                              </span>
                            )}
                            {isMicBanned && (
                              <span className="text-purple-700 dark:text-purple-300">
                                Mic Banned ({formatRemainingRestriction(user.globalMicBannedUntilIso)})
                                {user.globalMicBanReason ? ` — ${user.globalMicBanReason}` : ""}
                              </span>
                            )}
                            {isMuted && (
                              <span className="text-amber-700 dark:text-amber-300">
                                Comment Banned (
                                {formatRemainingRestriction(user.globalCommentMutedUntilIso)})
                                {user.globalMuteReason ? ` — ${user.globalMuteReason}` : ""}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Admin-Only Country Changer + Platform Admin Role Toggle */}
                    <div className="flex flex-wrap items-center gap-2">
                      {!isOfficial && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === `platadmin:${normalizePartyIdInput(user.partyId)}`}
                            onClick={() =>
                              void handlePlatformAdminToggle(
                                user.partyId,
                                isPlatAdmin ? "remove" : "add"
                              )
                            }
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors disabled:opacity-50 ${
                              isPlatAdmin
                                ? "border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200"
                                : "border border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/35 dark:bg-indigo-500/15 dark:text-indigo-200"
                            }`}
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>{isPlatAdmin ? "Remove Admin" : "Make Admin"}</span>
                          </button>

                          {deleteConfirmId === user.partyId ? (
                            <div className="inline-flex items-center gap-1 rounded-lg border border-rose-500 bg-rose-600/15 px-2 py-1">
                              <span className="text-[10px] font-extrabold text-rose-700 dark:text-rose-200">
                                Delete permanently?
                              </span>
                              <button
                                type="button"
                                disabled={busyId === `deluser:${user.partyId}`}
                                onClick={() => void handleDeleteUserAccount(user.partyId)}
                                className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white hover:bg-rose-700 disabled:opacity-50"
                              >
                                {busyId === `deluser:${user.partyId}` ? "Deleting..." : "Confirm"}
                              </button>
                              <button
                                type="button"
                                disabled={busyId === `deluser:${user.partyId}`}
                                onClick={() => setDeleteConfirmId("")}
                                className="rounded bg-stone-200 px-2 py-0.5 text-[10px] font-bold text-stone-700 hover:bg-stone-300 dark:bg-white/10 dark:text-stone-200"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(user.partyId)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200"
                              title="Permanently delete this account from app & Google Sheet"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete Account</span>
                            </button>
                          )}
                        </>
                      )}
                      <Globe className="h-3.5 w-3.5 text-stone-400" />
                      <select
                        value={selectedCountry}
                        onChange={(e) =>
                          setCountryDrafts((prev) => ({
                            ...prev,
                            [user.partyId]: e.target.value,
                          }))
                        }
                        className="rounded-lg border border-[#E2D4C2] bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-900 dark:border-white/12 dark:bg-[#1D1A22] dark:text-white"
                      >
                        {PARTY_COUNTRIES.map((c) => (
                          <option key={c.code} value={c.name}>
                            {c.flag} {c.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={busyId === `country:${user.partyId}`}
                        onClick={() => handleSaveCountry(user.partyId, user.country)}
                        className="rounded-lg bg-stone-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-stone-800 disabled:opacity-50 dark:bg-white dark:text-stone-950"
                      >
                        Set Country
                      </button>
                    </div>
                  </div>

                  {/* Admin V-Badge Logo (Black / Blue / Pink / Green) + Custom Tag Control */}
                  <div className="mt-3 rounded-xl border border-[#E5D7C6] bg-white/80 px-3.5 py-2.5 dark:border-white/10 dark:bg-[#1B1722]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-stone-800 dark:text-stone-100">
                          V Badge &amp; Tag
                        </span>
                        {user.verifiedBadge ? (
                          <PartyVerifiedVBadge badge={user.verifiedBadge} size="xs" />
                        ) : (
                          <span className="text-[11px] font-medium text-stone-400">
                            Not active
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {PARTY_V_BADGE_COLORS.map((colorKey) => {
                          const preset = PARTY_V_BADGE_PRESETS[colorKey];
                          const selectedColor =
                            vBadgeColorDrafts[user.partyId] ??
                            user.verifiedBadge?.color ??
                            "black";
                          const isSelected = selectedColor === colorKey;
                          return (
                            <button
                              key={colorKey}
                              type="button"
                              onClick={() => {
                                setVBadgeColorDrafts((prev) => ({
                                  ...prev,
                                  [user.partyId]: colorKey,
                                }));
                                setVBadgeTagDrafts((prev) => {
                                  const existing = prev[user.partyId];
                                  if (existing && existing.trim()) return prev;
                                  return { ...prev, [user.partyId]: preset.defaultTag };
                                });
                              }}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                                isSelected
                                  ? `${preset.previewRingClass} ring-2`
                                  : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-white/10 dark:bg-white/5 dark:text-stone-200"
                              }`}
                              title={`${preset.label} · ${preset.styleName}`}
                            >
                              <PartyVLogoGlyph color={colorKey} sizePx={16} />
                              <span>{preset.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {(() => {
                        const activeDraftColor =
                          vBadgeColorDrafts[user.partyId] ??
                          user.verifiedBadge?.color ??
                          "black";
                        const draftTag =
                          vBadgeTagDrafts[user.partyId] ??
                          user.verifiedBadge?.tag ??
                          PARTY_V_BADGE_PRESETS[activeDraftColor].defaultTag;
                        return (
                          <>
                            <input
                              type="text"
                              maxLength={18}
                              value={draftTag}
                              onChange={(e) =>
                                setVBadgeTagDrafts((prev) => ({
                                  ...prev,
                                  [user.partyId]: e.target.value,
                                }))
                              }
                              placeholder="Tag label (e.g. Verified, VIP)"
                              className="h-8 min-w-[140px] flex-1 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-semibold text-stone-900 placeholder:text-stone-400 focus:border-rose-500 focus:outline-none dark:border-white/15 dark:bg-[#141219] dark:text-white"
                            />
                            <button
                              type="button"
                              disabled={busyId === `vbadge:${user.partyId}`}
                              onClick={() =>
                                void handleSetVerifiedBadge(
                                  user.partyId,
                                  activeDraftColor,
                                  draftTag
                                )
                              }
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-stone-900 px-3 text-[11px] font-bold text-white transition hover:bg-stone-800 disabled:opacity-50 dark:bg-amber-400 dark:text-stone-950"
                            >
                              <PartyVLogoGlyph color={activeDraftColor} sizePx={14} />
                              <span>
                                {user.verifiedBadge ? "Update V" : "Activate V"}
                              </span>
                            </button>
                            {user.verifiedBadge && (
                              <button
                                type="button"
                                disabled={busyId === `vbadge:${user.partyId}`}
                                onClick={() =>
                                  void handleSetVerifiedBadge(user.partyId, null)
                                }
                                className="inline-flex h-8 items-center rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200"
                              >
                                Remove
                              </button>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Admin Level Promotion (1–120) for Any User (including Official ID 501001) */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/60 bg-amber-50/60 px-3.5 py-2 dark:border-amber-400/20 dark:bg-amber-500/[0.08]">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                      <ShieldCheck className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
                      <span>Promote / Set Party Level (Lv.1–120):</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[10, 25, 50, 75, 100].map((presetLv) => (
                        <button
                          key={presetLv}
                          type="button"
                          disabled={busyId === `level:${user.partyId}`}
                          onClick={() => {
                            setLevelDrafts((prev) => ({
                              ...prev,
                              [user.partyId]: String(presetLv),
                            }));
                            void handleSetUserLevel(user.partyId, presetLv);
                          }}
                          className={`rounded-lg border px-2 py-1 font-mono-tabular text-[11px] font-bold transition ${
                            user.level === presetLv
                              ? "border-amber-600 bg-amber-500 text-stone-950"
                              : "border-amber-300/70 bg-white text-stone-800 hover:bg-amber-100 dark:border-white/15 dark:bg-[#1D1A22] dark:text-amber-100 dark:hover:bg-white/10"
                          }`}
                        >
                          Lv.{presetLv}
                        </button>
                      ))}
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={levelDrafts[user.partyId] ?? String(user.level || 1)}
                        onChange={(e) =>
                          setLevelDrafts((prev) => ({
                            ...prev,
                            [user.partyId]: e.target.value,
                          }))
                        }
                        className="h-8 w-16 rounded-lg border border-[#E2D4C2] bg-white px-2 text-center font-mono-tabular text-xs font-bold text-stone-900 dark:border-white/15 dark:bg-[#1D1A22] dark:text-white"
                      />
                      <button
                        type="button"
                        disabled={busyId === `level:${user.partyId}`}
                        onClick={() =>
                          void handleSetUserLevel(
                            user.partyId,
                            Number(levelDrafts[user.partyId] ?? (user.level || 1))
                          )
                        }
                        className="rounded-lg bg-gradient-to-r from-[#B45309] to-[#D97706] px-3 py-1.5 text-[11px] font-bold text-white shadow-xs hover:brightness-105 disabled:opacity-50"
                      >
                        Promote Level
                      </button>
                    </div>
                  </div>

                  {/* 3-Column Moderation Controls (Protected for Official ID 501001) */}
                  {isOfficial ? (
                    <div className="mt-3.5 flex items-center gap-2 rounded-xl border border-amber-300/70 bg-amber-50/70 px-3.5 py-2.5 text-xs font-bold text-amber-900 dark:border-amber-400/25 dark:bg-amber-500/10 dark:text-amber-200">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                      <span>
                        Official Built-In Platform Admin ({OFFICIAL_PLATFORM_ADMIN_ID}) is permanently protected from Account Suspension, Mic Ban, and Comment Ban.
                      </span>
                    </div>
                  ) : (
                  <div className="mt-3.5 grid grid-cols-1 gap-3 border-t border-[#EAE0D2] pt-3 dark:border-white/8 lg:grid-cols-3">
                    {/* 1. Account Suspension */}
                    <div className="space-y-2 rounded-xl border border-rose-200/70 bg-white/80 p-3 dark:border-rose-500/20 dark:bg-[#1D1A22]">
                      <div className="flex items-center justify-between gap-1.5 text-[11px] font-bold text-stone-700 dark:text-stone-300">
                        <span className="flex items-center gap-1.5">
                          <Ban className="h-3.5 w-3.5 text-rose-600" />
                          <span>Account Suspend</span>
                        </span>
                        <span className="text-[10px] font-extrabold text-rose-600 dark:text-rose-400">
                          Reason *
                        </span>
                      </div>
                      <input
                        type="text"
                        value={banReasonDrafts[user.partyId] || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBanReasonDrafts((prev) => ({
                            ...prev,
                            [user.partyId]: val,
                          }));
                          if (val.trim().length >= 3 && banReasonErrors[user.partyId]) {
                            setBanReasonErrors((prev) => {
                              const next = { ...prev };
                              delete next[user.partyId];
                              return next;
                            });
                          }
                        }}
                        placeholder="Mandatory suspend reason..."
                        className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 dark:bg-[#141219] dark:text-white ${
                          banReasonErrors[user.partyId]
                            ? "border-rose-500 ring-1 ring-rose-500/40"
                            : "border-[#E2D4C2] dark:border-white/12"
                        }`}
                      />
                      {banReasonErrors[user.partyId] && (
                        <p className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                          {banReasonErrors[user.partyId]}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_DURATIONS.map((dur) => (
                          <button
                            key={dur.key}
                            type="button"
                            disabled={busyId === `ban:${user.partyId}`}
                            onClick={() => void handleBan(user.partyId, dur.key)}
                            className={`rounded-lg px-2 py-1 text-[11px] font-bold transition-colors disabled:opacity-50 ${
                              dur.key === "permanent"
                                ? "bg-rose-700 text-white hover:bg-rose-800"
                                : "border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200"
                            }`}
                          >
                            {dur.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setBanCustomDrafts((prev) => ({
                              ...prev,
                              [user.partyId]: { ...banCustom, open: !banCustom.open },
                            }))
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-50 dark:border-white/15 dark:bg-white/5 dark:text-stone-200"
                        >
                          <Clock className="h-3 w-3" />
                          <span>Custom</span>
                        </button>
                        {isBanned && (
                          <button
                            type="button"
                            disabled={busyId === `ban:${user.partyId}`}
                            onClick={() => void handleBan(user.partyId, "unban")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <ShieldCheck className="h-3 w-3" />
                            <span>Unban</span>
                          </button>
                        )}
                      </div>
                      {banCustom.open && (
                        <div className="flex items-center gap-1.5 pt-1">
                          <input
                            type="number"
                            min={1}
                            value={banCustom.value}
                            onChange={(e) =>
                              setBanCustomDrafts((prev) => ({
                                ...prev,
                                [user.partyId]: { ...banCustom, value: e.target.value },
                              }))
                            }
                            className="w-16 rounded-lg border border-[#E2D4C2] bg-white px-2 py-1 text-xs font-bold text-stone-900 dark:border-white/12 dark:bg-[#141219] dark:text-white"
                          />
                          <select
                            value={banCustom.unit}
                            onChange={(e) =>
                              setBanCustomDrafts((prev) => ({
                                ...prev,
                                [user.partyId]: {
                                  ...banCustom,
                                  unit: e.target.value as "hours" | "days",
                                },
                              }))
                            }
                            className="rounded-lg border border-[#E2D4C2] bg-white px-2 py-1 text-xs font-bold text-stone-900 dark:border-white/12 dark:bg-[#141219] dark:text-white"
                          >
                            <option value="hours">Hours</option>
                            <option value="days">Days</option>
                          </select>
                          <button
                            type="button"
                            disabled={busyId === `ban:${user.partyId}`}
                            onClick={() => {
                              const num = Number(banCustom.value);
                              if (!Number.isFinite(num) || num <= 0) {
                                onToast("Enter a valid custom number.");
                                return;
                              }
                              void handleBan(
                                user.partyId,
                                "custom",
                                banCustom.unit === "hours"
                                  ? { customHours: num }
                                  : { customDays: num }
                              );
                            }}
                            className="rounded-lg bg-rose-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-800"
                          >
                            Apply
                          </button>
                        </div>
                      )}
                    </div>

                    {/* 2. Global Mic Ban */}
                    <div className="space-y-2 rounded-xl border border-purple-200/75 bg-white/80 p-3 dark:border-purple-500/20 dark:bg-[#1D1A22]">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-stone-700 dark:text-stone-300">
                        <MicOff className="h-3.5 w-3.5 text-purple-600" />
                        <span>Mic Ban (Global)</span>
                      </div>
                      <input
                        type="text"
                        value={micBanReasonDrafts[user.partyId] || ""}
                        onChange={(e) =>
                          setMicBanReasonDrafts((prev) => ({
                            ...prev,
                            [user.partyId]: e.target.value,
                          }))
                        }
                        placeholder="Optional mic ban reason..."
                        className="w-full rounded-lg border border-[#E2D4C2] bg-white px-2.5 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 dark:border-white/12 dark:bg-[#141219] dark:text-white"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_DURATIONS.map((dur) => (
                          <button
                            key={dur.key}
                            type="button"
                            disabled={busyId === `mic:${user.partyId}`}
                            onClick={() => void handleMicBan(user.partyId, dur.key)}
                            className={`rounded-lg px-2 py-1 text-[11px] font-bold transition-colors disabled:opacity-50 ${
                              dur.key === "permanent"
                                ? "bg-purple-700 text-white hover:bg-purple-800"
                                : "border border-purple-200 bg-purple-50 text-purple-900 hover:bg-purple-100 dark:border-purple-500/30 dark:bg-purple-500/15 dark:text-purple-200"
                            }`}
                          >
                            {dur.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setMicCustomDrafts((prev) => ({
                              ...prev,
                              [user.partyId]: { ...micCustom, open: !micCustom.open },
                            }))
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-50 dark:border-white/15 dark:bg-white/5 dark:text-stone-200"
                        >
                          <Clock className="h-3 w-3" />
                          <span>Custom</span>
                        </button>
                        {isMicBanned && (
                          <button
                            type="button"
                            disabled={busyId === `mic:${user.partyId}`}
                            onClick={() => void handleMicBan(user.partyId, "unban")}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            Unban Mic
                          </button>
                        )}
                      </div>
                      {micCustom.open && (
                        <div className="flex items-center gap-1.5 pt-1">
                          <input
                            type="number"
                            min={1}
                            value={micCustom.value}
                            onChange={(e) =>
                              setMicCustomDrafts((prev) => ({
                                ...prev,
                                [user.partyId]: { ...micCustom, value: e.target.value },
                              }))
                            }
                            className="w-16 rounded-lg border border-[#E2D4C2] bg-white px-2 py-1 text-xs font-bold text-stone-900 dark:border-white/12 dark:bg-[#141219] dark:text-white"
                          />
                          <select
                            value={micCustom.unit}
                            onChange={(e) =>
                              setMicCustomDrafts((prev) => ({
                                ...prev,
                                [user.partyId]: {
                                  ...micCustom,
                                  unit: e.target.value as "hours" | "days",
                                },
                              }))
                            }
                            className="rounded-lg border border-[#E2D4C2] bg-white px-2 py-1 text-xs font-bold text-stone-900 dark:border-white/12 dark:bg-[#141219] dark:text-white"
                          >
                            <option value="hours">Hours</option>
                            <option value="days">Days</option>
                          </select>
                          <button
                            type="button"
                            disabled={busyId === `mic:${user.partyId}`}
                            onClick={() => {
                              const num = Number(micCustom.value);
                              if (!Number.isFinite(num) || num <= 0) {
                                onToast("Enter a valid custom number.");
                                return;
                              }
                              void handleMicBan(
                                user.partyId,
                                "custom",
                                micCustom.unit === "hours"
                                  ? { customHours: num }
                                  : { customDays: num }
                              );
                            }}
                            className="rounded-lg bg-purple-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-purple-800"
                          >
                            Apply
                          </button>
                        </div>
                      )}
                    </div>

                    {/* 3. Global Room Comment Ban */}
                    <div className="space-y-2 rounded-xl border border-amber-200/75 bg-white/80 p-3 dark:border-amber-500/20 dark:bg-[#1D1A22]">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-stone-700 dark:text-stone-300">
                        <MessageSquareOff className="h-3.5 w-3.5 text-amber-600" />
                        <span>Comment Ban (Global)</span>
                      </div>
                      <input
                        type="text"
                        value={muteReasonDrafts[user.partyId] || ""}
                        onChange={(e) =>
                          setMuteReasonDrafts((prev) => ({
                            ...prev,
                            [user.partyId]: e.target.value,
                          }))
                        }
                        placeholder="Optional comment ban reason..."
                        className="w-full rounded-lg border border-[#E2D4C2] bg-white px-2.5 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 dark:border-white/12 dark:bg-[#141219] dark:text-white"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_DURATIONS.map((dur) => (
                          <button
                            key={dur.key}
                            type="button"
                            disabled={busyId === `mute:${user.partyId}`}
                            onClick={() => void handleMute(user.partyId, dur.key)}
                            className={`rounded-lg px-2 py-1 text-[11px] font-bold transition-colors disabled:opacity-50 ${
                              dur.key === "permanent"
                                ? "bg-amber-700 text-white hover:bg-amber-800"
                                : "border border-amber-300/70 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200"
                            }`}
                          >
                            {dur.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setMuteCustomDrafts((prev) => ({
                              ...prev,
                              [user.partyId]: { ...muteCustom, open: !muteCustom.open },
                            }))
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-50 dark:border-white/15 dark:bg-white/5 dark:text-stone-200"
                        >
                          <Clock className="h-3 w-3" />
                          <span>Custom</span>
                        </button>
                        {isMuted && (
                          <button
                            type="button"
                            disabled={busyId === `mute:${user.partyId}`}
                            onClick={() => void handleMute(user.partyId, "unmute")}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            Unmute
                          </button>
                        )}
                      </div>
                      {muteCustom.open && (
                        <div className="flex items-center gap-1.5 pt-1">
                          <input
                            type="number"
                            min={1}
                            value={muteCustom.value}
                            onChange={(e) =>
                              setMuteCustomDrafts((prev) => ({
                                ...prev,
                                [user.partyId]: { ...muteCustom, value: e.target.value },
                              }))
                            }
                            className="w-16 rounded-lg border border-[#E2D4C2] bg-white px-2 py-1 text-xs font-bold text-stone-900 dark:border-white/12 dark:bg-[#141219] dark:text-white"
                          />
                          <select
                            value={muteCustom.unit}
                            onChange={(e) =>
                              setMuteCustomDrafts((prev) => ({
                                ...prev,
                                [user.partyId]: {
                                  ...muteCustom,
                                  unit: e.target.value as "hours" | "days",
                                },
                              }))
                            }
                            className="rounded-lg border border-[#E2D4C2] bg-white px-2 py-1 text-xs font-bold text-stone-900 dark:border-white/12 dark:bg-[#141219] dark:text-white"
                          >
                            <option value="hours">Hours</option>
                            <option value="days">Days</option>
                          </select>
                          <button
                            type="button"
                            disabled={busyId === `mute:${user.partyId}`}
                            onClick={() => {
                              const num = Number(muteCustom.value);
                              if (!Number.isFinite(num) || num <= 0) {
                                onToast("Enter a valid custom number.");
                                return;
                              }
                              void handleMute(
                                user.partyId,
                                "custom",
                                muteCustom.unit === "hours"
                                  ? { customHours: num }
                                  : { customDays: num }
                              );
                            }}
                            className="rounded-lg bg-amber-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-800"
                          >
                            Apply
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
