import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  Award,
  BarChart3,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  Copy,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  FileSignature,
  FileSpreadsheet,
  HelpCircle,
  KeyRound,
  Layers,
  Link2,
  LogOut,
  Mail,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shield,
  Sliders,
  Star,
  Trash2,
  Trophy,
  UploadCloud,
  Users,
  X,
  XCircle,
} from "lucide-react";
import codeGsTemplate from "../../google-apps-script/Code.gs?raw";
import { AdminPartyManagerTab } from "./AdminPartyManagerTab";
import { AdminSlotManagerTab } from "./AdminSlotManagerTab";
import { CreatorInsightsChart } from "./CreatorInsightsChart";
import {
  deleteAgencyApplicationAdmin,
  deleteFeedbackAdmin,
  deleteNocRequestAdmin,
  fetchAdminDashboard,
  resetPortalDefaultsAdmin,
  saveAdminButtons,
  saveAdminFaqs,
  saveAdminNews,
  saveAdminNocPolicy,
  saveAdminSettings,
  syncFeedbackSheetAdmin,
  updateAdminCredentials,
  updateAgencyApplicationAdmin,
  updateFeedbackAdmin,
  updateNocRequestAdmin,
} from "../lib/api";
import { classifyPortalLink } from "../lib/url";
import type {
  AdminDashboardData,
  AgencyApplicationStatus,
  CreatorFeedbackCategory,
  CreatorFeedbackStatus,
  FaqItem,
  HubButtonItem,
  NewsItem,
  NocPolicyTier,
  NocRequestRecord,
  NocStatus,
  PortalConfig,
  PublicPortalData,
} from "../types/portal";

type AdminTab =
  | "requests"
  | "slot"
  | "party"
  | "insights"
  | "feedback"
  | "applications"
  | "links"
  | "security"
  | "settings"
  | "policy"
  | "news"
  | "faqs";

interface AdminDashboardModalProps {
  open: boolean;
  token: string;
  adminData: AdminDashboardData | null;
  onClose: () => void;
  onSignOut: (openLoginAfter?: boolean) => void;
  onTokenChange: (nextToken: string) => void;
  onAdminDataUpdate: (
    nextAdmin: AdminDashboardData,
    nextPublic: PublicPortalData,
    isUpdateAction?: boolean
  ) => void;
  onViewCertificate: (record: NocRequestRecord) => void;
  onToast: (message: string) => void;
  onSessionExpired: () => void;
}

const INPUT_CLASS =
  "w-full rounded-xl border border-[#E2D4C2] bg-white px-3.5 py-2.5 text-xs text-stone-900 placeholder:text-stone-400 transition-colors focus:border-[#9F1239] focus:outline-none dark:border-white/12 dark:bg-[#16141A] dark:text-white dark:placeholder:text-stone-500 dark:focus:border-rose-400";

const CARD_CLASS =
  "rounded-2xl border border-[#E5D7C6] bg-white/92 p-5 shadow-[0_10px_30px_-18px_rgba(120,78,42,0.16)] backdrop-blur-sm dark:border-white/10 dark:bg-[#1D1A22] dark:shadow-none";

export function AdminDashboardModal({
  open,
  token,
  adminData,
  onClose,
  onSignOut,
  onTokenChange,
  onAdminDataUpdate,
  onViewCertificate,
  onToast,
  onSessionExpired,
}: AdminDashboardModalProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("requests");
  const [busy, setBusy] = useState(false);

  // Requests filter & note drafts
  const [reqFilter, setReqFilter] = useState<"ALL" | NocStatus>("ALL");
  const [reqSearch, setReqSearch] = useState("");
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Creator Feedback filters, notes & Google Sheet Code.gs sync state
  const [fbStatusFilter, setFbStatusFilter] = useState<"ALL" | CreatorFeedbackStatus>("ALL");
  const [fbCategoryFilter, setFbCategoryFilter] = useState<"ALL" | CreatorFeedbackCategory>("ALL");
  const [fbSearch, setFbSearch] = useState("");
  const [fbNoteDrafts, setFbNoteDrafts] = useState<Record<string, string>>({});
  const [confirmDeleteFbId, setConfirmDeleteFbId] = useState<string | null>(null);
  const [appNoteDrafts, setAppNoteDrafts] = useState<Record<string, string>>({});
  const [confirmDeleteAppId, setConfirmDeleteAppId] = useState<string | null>(null);
  const [sheetUrlDraft, setSheetUrlDraft] = useState("");
  const [showCodeGs, setShowCodeGs] = useState(false);

  // Editable drafts synced from adminData
  const [settingsDraft, setSettingsDraft] = useState<PortalConfig | null>(null);
  const [policyDraft, setPolicyDraft] = useState<NocPolicyTier[]>([]);
  const [newsDraft, setNewsDraft] = useState<NewsItem[]>([]);
  const [buttonsDraft, setButtonsDraft] = useState<HubButtonItem[]>([]);
  const [faqsDraft, setFaqsDraft] = useState<FaqItem[]>([]);
  const [expandedHubId, setExpandedHubId] = useState<string | null>(null);

  // Security & Credentials form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [credError, setCredError] = useState("");
  const [credSuccess, setCredSuccess] = useState("");
  const prevServerAdminRef = useRef<AdminDashboardData | null>(null);

  useEffect(() => {
    if (!adminData) return;
    const prev = prevServerAdminRef.current;

    setSettingsDraft((curr) =>
      !prev || !curr || JSON.stringify(curr) === JSON.stringify(prev.config)
        ? { ...adminData.config }
        : curr
    );
    setSheetUrlDraft((curr) =>
      !prev || curr === (prev.config.GOOGLE_SHEET_WEBHOOK_URL || "")
        ? adminData.config.GOOGLE_SHEET_WEBHOOK_URL || ""
        : curr
    );
    setPolicyDraft((curr) =>
      !prev || JSON.stringify(curr) === JSON.stringify(prev.nocPolicy)
        ? adminData.nocPolicy.map((t) => ({ ...t }))
        : curr
    );
    setNewsDraft((curr) =>
      !prev || JSON.stringify(curr) === JSON.stringify(prev.news)
        ? adminData.news.map((n) => ({ ...n }))
        : curr
    );
    setButtonsDraft((curr) =>
      !prev || JSON.stringify(curr) === JSON.stringify(prev.buttons)
        ? adminData.buttons.map((b) => ({ ...b }))
        : curr
    );
    setFaqsDraft((curr) =>
      !prev || JSON.stringify(curr) === JSON.stringify(prev.faqs)
        ? adminData.faqs.map((f) => ({ ...f }))
        : curr
    );
    setNewUsername((curr) =>
      !prev || curr === (prev.security?.username || "admin")
        ? adminData.security?.username || "admin"
        : curr
    );

    const prevNocNotes = new Map(
      (prev?.nocRequests || []).map((r) => [r.request_id, r.admin_note || ""])
    );
    setNoteDrafts((curr) => {
      const notes: Record<string, string> = {};
      for (const r of adminData.nocRequests) {
        const curVal = curr[r.request_id];
        const prevServerVal = prevNocNotes.get(r.request_id);
        notes[r.request_id] =
          prev && curVal !== undefined && curVal !== prevServerVal
            ? curVal
            : r.admin_note || "";
      }
      return notes;
    });

    const prevFbNotes = new Map(
      (prev?.feedback || []).map((f) => [f.feedback_id, f.admin_note || ""])
    );
    setFbNoteDrafts((curr) => {
      const fbNotes: Record<string, string> = {};
      for (const f of adminData.feedback || []) {
        const curVal = curr[f.feedback_id];
        const prevServerVal = prevFbNotes.get(f.feedback_id);
        fbNotes[f.feedback_id] =
          prev && curVal !== undefined && curVal !== prevServerVal
            ? curVal
            : f.admin_note || "";
      }
      return fbNotes;
    });

    prevServerAdminRef.current = adminData;
  }, [adminData]);

  const pendingCount = useMemo(
    () => (adminData?.nocRequests || []).filter((r) => r.status === "PENDING").length,
    [adminData]
  );

  const newFeedbackCount = useMemo(
    () => (adminData?.feedback || []).filter((f) => f.status === "NEW").length,
    [adminData]
  );

  const newAgencyAppCount = useMemo(
    () => (adminData?.agencyApplications || []).filter((a) => a.status === "NEW").length,
    [adminData]
  );

  const pendingRedemptionCount = useMemo(
    () => (adminData?.slotData?.redemptions || []).filter((r) => r.status === "PENDING").length,
    [adminData]
  );

  const feedbackAvgRating = useMemo(() => {
    const list = adminData?.feedback || [];
    if (list.length === 0) return "—";
    const total = list.reduce((sum, item) => sum + (Number(item.rating) || 0), 0);
    return (total / list.length).toFixed(1);
  }, [adminData]);

  const filteredRequests = useMemo(() => {
    const list = adminData?.nocRequests || [];
    const q = reqSearch.trim().toLowerCase();
    return list.filter((item) => {
      if (reqFilter !== "ALL" && item.status !== reqFilter) return false;
      if (!q) return true;
      return (
        item.host_id.toLowerCase().includes(q) ||
        item.host_name.toLowerCase().includes(q) ||
        item.request_id.toLowerCase().includes(q) ||
        item.certificate_no.toLowerCase().includes(q)
      );
    });
  }, [adminData, reqFilter, reqSearch]);

  const filteredFeedback = useMemo(() => {
    const list = adminData?.feedback || [];
    const q = fbSearch.trim().toLowerCase();
    return list.filter((item) => {
      if (fbStatusFilter !== "ALL" && item.status !== fbStatusFilter) return false;
      if (fbCategoryFilter !== "ALL" && item.category !== fbCategoryFilter) return false;
      if (!q) return true;
      return (
        item.feedback_id.toLowerCase().includes(q) ||
        item.host_name.toLowerCase().includes(q) ||
        item.host_id.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q)
      );
    });
  }, [adminData, fbStatusFilter, fbCategoryFilter, fbSearch]);

  if (!open || !adminData || !settingsDraft) return null;

  const handleApiError = (err: unknown) => {
    const msg = err instanceof Error ? err.message : "Action failed";
    onToast(msg);
    if (msg.toLowerCase().includes("unauthorized") || msg.toLowerCase().includes("expired")) {
      onSessionExpired();
    }
  };

  const handleSync = async () => {
    setBusy(true);
    try {
      const res = await fetchAdminDashboard(token, true);
      prevServerAdminRef.current = null;
      onAdminDataUpdate(res.adminData, res.adminData.publicData, false);
      onToast("Portal data & user balances synced from Google Sheet");
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateNoc = async (requestId: string, status: NocStatus) => {
    setBusy(true);
    try {
      const res = await updateNocRequestAdmin(token, {
        request_id: requestId,
        status,
        admin_note: noteDrafts[requestId] || "",
      });
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteNoc = async (requestId: string) => {
    setBusy(true);
    try {
      const res = await deleteNocRequestAdmin(token, requestId);
      setConfirmDeleteId(null);
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateFeedback = async (feedbackId: string, status: CreatorFeedbackStatus) => {
    setBusy(true);
    try {
      const res = await updateFeedbackAdmin(token, {
        feedback_id: feedbackId,
        status,
        admin_note: fbNoteDrafts[feedbackId] || "",
      });
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteFeedback = async (feedbackId: string) => {
    setBusy(true);
    try {
      const res = await deleteFeedbackAdmin(token, feedbackId);
      setConfirmDeleteFbId(null);
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateAgencyApplication = async (
    applicationId: string,
    status: AgencyApplicationStatus
  ) => {
    setBusy(true);
    try {
      const res = await updateAgencyApplicationAdmin(token, {
        application_id: applicationId,
        status,
        admin_note: appNoteDrafts[applicationId] || "",
      });
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAgencyApplication = async (applicationId: string) => {
    setBusy(true);
    try {
      const res = await deleteAgencyApplicationAdmin(token, applicationId);
      setConfirmDeleteAppId(null);
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleSyncGoogleSheet = async () => {
    setBusy(true);
    try {
      const res = await syncFeedbackSheetAdmin(token, sheetUrlDraft.trim());
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCodeGs = async () => {
    try {
      await navigator.clipboard.writeText(codeGsTemplate);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = codeGsTemplate;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    onToast("Code.gs copied! Paste into Google Sheet → Extensions → Apps Script");
  };

  const handleSavePrimaryLinks = async () => {
    setBusy(true);
    try {
      const res = await saveAdminSettings(token, {
        DOWNLOAD_URL: settingsDraft.DOWNLOAD_URL,
        SUPPORT_URL: settingsDraft.SUPPORT_URL,
        GALLERY_URL: settingsDraft.GALLERY_URL,
        LOGO_URL: settingsDraft.LOGO_URL,
        CREATOR_DASHBOARD_SOURCE_URL: settingsDraft.CREATOR_DASHBOARD_SOURCE_URL || "",
        PREVIOUS_RECORDS_SHEET_URL: settingsDraft.PREVIOUS_RECORDS_SHEET_URL || "",
      });
      try {
        localStorage.setItem(
          "UDAN_CUSTOM_LINKS",
          JSON.stringify({
            DOWNLOAD_URL: res.adminData.config.DOWNLOAD_URL || "",
            SUPPORT_URL: res.adminData.config.SUPPORT_URL || "",
            GALLERY_URL: res.adminData.config.GALLERY_URL || "",
          })
        );
      } catch {
        // Ignore storage restrictions
      }
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast("Download, Support & Gallery links saved & live across portal");
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async () => {
    setBusy(true);
    try {
      const res = await saveAdminSettings(token, settingsDraft);
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateCredentials = async (e: FormEvent) => {
    e.preventDefault();
    setCredError("");
    setCredSuccess("");

    if (!currentPassword.trim()) {
      setCredError("Please enter your current password to confirm changes.");
      return;
    }
    if (newUsername.trim().length < 3) {
      setCredError("Admin username must be at least 3 characters.");
      return;
    }
    if (newPassword.trim()) {
      if (newPassword.trim().length < 6) {
        setCredError("New password must be at least 6 characters.");
        return;
      }
      if (newPassword.trim() !== confirmPassword.trim()) {
        setCredError("New password and confirm password do not match.");
        return;
      }
    }

    setBusy(true);
    try {
      const res = await updateAdminCredentials(token, {
        currentPassword: currentPassword.trim(),
        newUsername: newUsername.trim(),
        newPassword: newPassword.trim() || undefined,
      });
      onTokenChange(res.token);
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setCredSuccess(res.message);
      onToast(res.message);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not update credentials.";
      setCredError(msg);
      if (msg.toLowerCase().includes("unauthorized") || msg.toLowerCase().includes("expired")) {
        onSessionExpired();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleFreshReset = async () => {
    setBusy(true);
    try {
      const res = await resetPortalDefaultsAdmin(token);
      setConfirmReset(false);
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleSavePolicy = async () => {
    setBusy(true);
    try {
      const res = await saveAdminNocPolicy(token, policyDraft);
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNews = async () => {
    setBusy(true);
    try {
      const res = await saveAdminNews(token, newsDraft);
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveButtons = async () => {
    setBusy(true);
    try {
      const res = await saveAdminButtons(token, buttonsDraft);
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveFaqs = async () => {
    setBusy(true);
    try {
      const res = await saveAdminFaqs(token, faqsDraft);
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusy(false);
    }
  };

  const NAV_ITEMS: { id: AdminTab; label: string; icon: typeof FileSignature; count?: number }[] = [
    { id: "requests", label: "NOC Requests", icon: FileSignature, count: pendingCount },
    { id: "slot", label: "3D Slot & Rewards", icon: Trophy, count: pendingRedemptionCount },
    {
      id: "party",
      label: "Live Party Rooms",
      icon: Crown,
      count:
        (adminData.activePartyRooms?.length || 0) +
        (adminData.partyData?.reports?.filter((r) => r.status === "pending").length || 0),
    },
    { id: "insights", label: "Creator Insights", icon: BarChart3 },
    { id: "feedback", label: "Creator Feedback", icon: MessageSquare, count: newFeedbackCount },
    { id: "applications", label: "Agency Applications", icon: Building2, count: newAgencyAppCount },
    { id: "links", label: "Links & Hub", icon: Link2 },
    { id: "security", label: "Security & Login", icon: KeyRound },
    { id: "settings", label: "Branding & Theme", icon: Sliders },
    { id: "policy", label: "NOC Policy", icon: Layers },
    { id: "news", label: "News & Circulars", icon: Megaphone },
    { id: "faqs", label: "FAQs", icon: HelpCircle },
  ];

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || "Overview";
  const downloadPreview = classifyPortalLink(settingsDraft.DOWNLOAD_URL);
  const supportPreview = classifyPortalLink(settingsDraft.SUPPORT_URL);
  const galleryPreview = classifyPortalLink(settingsDraft.GALLERY_URL);

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#FDFBF7] text-stone-900 dark:bg-[#16141A] dark:text-stone-100">
      {/* Clean Admin Top Bar */}
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-[#E6D9C8] bg-[#FFFDF9]/95 px-5 py-3.5 backdrop-blur-md dark:border-white/10 dark:bg-[#1D1A22]/95">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#881337] to-[#C8923E] text-white shadow-sm">
            <Shield className="h-4 w-4" />
          </div>
          <div className="truncate text-sm font-semibold text-stone-950 dark:text-white">
            <span className="font-display font-bold">{adminData.config.AGENCY_NAME}</span>
            <span className="mx-2 text-slate-400 dark:text-slate-600">/</span>
            <span className="text-slate-700 dark:text-slate-300">{activeNavLabel}</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSync()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200/80 bg-rose-50/70 px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-rose-100/80 disabled:opacity-50 dark:border-white/12 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Sync</span>
          </button>

          <button
            type="button"
            onClick={() => onSignOut(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-white/12 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-rose-500/15 dark:hover:text-rose-200 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-rose-500 dark:hover:bg-rose-400 whitespace-nowrap"
          >
            <X className="h-3.5 w-3.5" />
            <span>Portal</span>
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Clean Sidebar Navigation */}
        <aside className="shrink-0 border-b border-rose-200/70 bg-white/70 p-3 backdrop-blur-md dark:border-white/8 dark:bg-[#151624] lg:w-64 lg:border-r lg:border-b-0 lg:p-4">
          <nav className="flex gap-1.5 overflow-x-auto lg:flex-col">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex shrink-0 items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-all whitespace-nowrap lg:w-full ${
                    isActive
                      ? "bg-gradient-to-r from-rose-600 to-rose-500 text-white shadow-sm shadow-rose-500/20"
                      : "text-slate-700 hover:bg-rose-50/90 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.count !== undefined && item.count > 0 && (
                    <span
                      className={`font-mono-tabular rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-6 hidden rounded-xl border border-rose-200/70 bg-rose-50/50 p-3.5 text-xs dark:border-white/8 dark:bg-white/[0.03] lg:block">
            <div className="font-semibold text-slate-800 dark:text-slate-200">Signed in as</div>
            <div className="font-mono-tabular mt-0.5 font-bold text-rose-700 dark:text-rose-300">
              {adminData.security?.username || "admin"}
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
              All changes save atomically to the server and update the live portal immediately.
            </p>
          </div>
        </aside>

        {/* Main Workspace Canvas */}
        <main className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
          <div className="mx-auto max-w-5xl">
            {/* TAB: 3D SLOT ARCADE & REWARDS */}
            {activeTab === "slot" && adminData.slotData && (
              <AdminSlotManagerTab
                token={token}
                adminData={adminData}
                onSyncAdminData={(nextAdmin, isUpdateAction = true) =>
                  onAdminDataUpdate(nextAdmin, nextAdmin.publicData, isUpdateAction)
                }
                onToast={onToast}
              />
            )}

            {/* TAB: LIVE PARTY ROOMS & USER MODERATION */}
            {activeTab === "party" && (
              <AdminPartyManagerTab
                token={token}
                partyData={adminData.partyData || { nextIdSeq: 501001, users: [], rooms: [] }}
                activeRooms={adminData.activePartyRooms || []}
                sheetSyncStatus={adminData.sheetSyncStatus}
                onAdminDataUpdate={onAdminDataUpdate}
                onToast={onToast}
              />
            )}

            {/* TAB 1: NOC REQUESTS */}
            {activeTab === "requests" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                      NOC &amp; Guaranteed Leave Requests
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      Approve verified requests to issue official Digital Leave Certificates instantly.
                    </p>
                  </div>
                  <div className="font-mono-tabular text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Total {adminData.nocRequests.length} · Pending {pendingCount}
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="inline-flex rounded-xl border border-rose-200/80 bg-white p-1 dark:border-white/10 dark:bg-[#171826]">
                    {(["ALL", "PENDING", "APPROVED", "REJECTED"] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setReqFilter(status)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          reqFilter === status
                            ? "bg-slate-900 text-white dark:bg-rose-500 dark:text-white"
                            : "text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
                        }`}
                      >
                        {status === "ALL" ? "All" : status.charAt(0) + status.slice(1).toLowerCase()}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={reqSearch}
                      onChange={(e) => setReqSearch(e.target.value)}
                      placeholder="Search Host ID, Name, Req ID..."
                      className="w-full rounded-xl border border-rose-200/80 bg-white py-2 pr-3 pl-9 text-xs text-slate-950 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none dark:border-white/12 dark:bg-[#171826] dark:text-white dark:placeholder:text-slate-500"
                    />
                  </div>
                </div>

                {filteredRequests.length === 0 ? (
                  <div className={`${CARD_CLASS} py-10 text-center text-sm text-slate-600 dark:text-slate-400`}>
                    No NOC leave requests match the current filter.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredRequests.map((req) => (
                      <div key={req.request_id} className={CARD_CLASS}>
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-100 pb-3 dark:border-white/8">
                          <div className="flex flex-wrap items-baseline gap-2.5">
                            <span className="font-display text-base font-bold text-slate-950 dark:text-white">
                              {req.host_name}
                            </span>
                            <span className="font-mono-tabular text-xs font-semibold text-amber-800 dark:text-amber-300">
                              ID {req.host_id}
                            </span>
                            <span className="font-mono-tabular text-xs text-slate-500">
                              · {req.request_id}
                            </span>
                          </div>

                          <span
                            className={`text-xs font-bold ${
                              req.status === "APPROVED"
                                ? "text-emerald-700 dark:text-emerald-400"
                                : req.status === "REJECTED"
                                  ? "text-rose-700 dark:text-rose-400"
                                  : "text-amber-700 dark:text-amber-300"
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
                          <div>
                            <span className="block text-slate-500">Tier &amp; Fee</span>
                            <strong className="font-mono-tabular text-slate-900 dark:text-slate-200">
                              {req.level_range} ({req.fee_usd})
                            </strong>
                          </div>
                          <div>
                            <span className="block text-slate-500">Contact</span>
                            <strong className="text-slate-900 dark:text-slate-200">
                              {req.contact || "—"}
                            </strong>
                          </div>
                          <div>
                            <span className="block text-slate-500">Payment Ref</span>
                            <strong className="font-mono-tabular text-slate-900 dark:text-slate-200">
                              {req.payment_ref || "—"}
                            </strong>
                          </div>
                          <div>
                            <span className="block text-slate-500">Submitted</span>
                            <strong className="text-slate-900 dark:text-slate-200">
                              {req.submitted_at}
                            </strong>
                          </div>
                          <div>
                            <span className="block text-slate-500">Certificate No</span>
                            <strong className="font-mono-tabular text-emerald-700 dark:text-emerald-300">
                              {req.certificate_no || "Not Issued"}
                            </strong>
                          </div>
                        </div>

                        {req.reason && (
                          <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-400">
                            <span className="font-semibold text-slate-800 dark:text-slate-300">
                              Reason:{" "}
                            </span>
                            {req.reason}
                          </p>
                        )}

                        <div className="mt-3">
                          <input
                            type="text"
                            value={noteDrafts[req.request_id] ?? ""}
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({ ...prev, [req.request_id]: e.target.value }))
                            }
                            placeholder="Admin confirmation remark / settlement note"
                            className={INPUT_CLASS}
                          />
                        </div>

                        <div className="mt-3.5 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleUpdateNoc(req.request_id, "APPROVED")}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-50 whitespace-nowrap"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Confirm &amp; Issue Certificate</span>
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleUpdateNoc(req.request_id, "REJECTED")}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25 whitespace-nowrap"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Reject</span>
                          </button>

                          {req.status === "APPROVED" && (
                            <button
                              type="button"
                              onClick={() => onViewCertificate(req)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
                            >
                              <Award className="h-3.5 w-3.5" />
                              <span>View Certificate</span>
                            </button>
                          )}

                          {confirmDeleteId === req.request_id ? (
                            <div className="ml-auto flex items-center gap-2">
                              <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
                                Delete permanently?
                              </span>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleDeleteNoc(req.request_id)}
                                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/5"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(req.request_id)}
                              className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10 whitespace-nowrap"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: CREATOR INSIGHTS (30-DAY RECHARTS ANALYTICS) */}
            {activeTab === "insights" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-stone-950 dark:text-white">
                      Creator Insights &amp; 30-Day Feedback Trends
                    </h2>
                    <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
                      Track daily creator submission frequency, category mix, and resolution velocity over the past 30 days.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("feedback")}
                    className="btn-shimmer btn-luxury-glass inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-[#9F1239] dark:text-rose-400" />
                    <span>Open Feedback Inbox</span>
                  </button>
                </div>

                <CreatorInsightsChart feedback={adminData.feedback || []} />
              </div>
            )}

            {/* TAB 3: CREATOR FEEDBACK INBOX & GOOGLE SHEET (CODE.GS) SYNC */}
            {activeTab === "feedback" && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                      Creator Feedback Inbox &amp; Google Sheet Sync
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      Review creator suggestions, complaints, and anonymous notes—plus connect your Google Sheet via <span className="font-mono-tabular">Code.gs</span>.
                    </p>
                  </div>
                  <div className="font-mono-tabular text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Total {(adminData.feedback || []).length} · New {newFeedbackCount} · Avg {feedbackAvgRating}/5
                  </div>
                </div>

                {/* Google Sheet Code.gs Connection Card */}
                <div className={CARD_CLASS}>
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rose-100 pb-3.5 dark:border-white/8">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <FileSpreadsheet className="h-4.5 w-4.5" />
                      </span>
                      <div>
                        <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                          Google Sheet Live API (<span className="font-mono-tabular">Code.gs</span>)
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                          {adminData.config.GOOGLE_SHEET_WEBHOOK_URL
                            ? "Connected — new feedback entries and status updates forward directly to your CreatorFeedback sheet tab."
                            : "Paste your deployed Apps Script Web App URL below to sync every submission directly into Google Sheets."}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyCodeGs()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200 whitespace-nowrap"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Code.gs</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCodeGs((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/12 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 whitespace-nowrap"
                      >
                        <Code2 className="h-3.5 w-3.5" />
                        <span>{showCodeGs ? "Hide Script" : "View Code.gs"}</span>
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                    <input
                      type="url"
                      value={sheetUrlDraft}
                      onChange={(e) => setSheetUrlDraft(e.target.value)}
                      placeholder="https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec"
                      className={`font-mono-tabular flex-1 ${INPUT_CLASS}`}
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSyncGoogleSheet()}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-500 disabled:opacity-50 whitespace-nowrap"
                    >
                      <UploadCloud className="h-4 w-4" />
                      <span>{sheetUrlDraft.trim() ? "Save & Sync Sheet" : "Disconnect Sheet"}</span>
                    </button>
                  </div>

                  <p className="mt-2.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                    Setup: Open your Google Sheet → <strong>Extensions → Apps Script</strong> → Paste <span className="font-mono-tabular">Code.gs</span> → Run <span className="font-mono-tabular">setupCreatorFeedbackSheet</span> → Click <strong>Deploy → New Deployment → Web App</strong> (Execute as: <em>Me</em>, Access: <em>Anyone</em>) → Paste the <span className="font-mono-tabular">/exec</span> URL above.
                  </p>

                  {showCodeGs && (
                    <div className="mt-4 overflow-hidden rounded-xl border border-slate-800 bg-[#0F111A]">
                      <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2 text-[11px] font-semibold text-slate-300">
                        <span className="font-mono-tabular">google-apps-script/Code.gs</span>
                        <button
                          type="button"
                          onClick={() => void handleCopyCodeGs()}
                          className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200"
                        >
                          <Copy className="h-3 w-3" />
                          <span>Copy All</span>
                        </button>
                      </div>
                      <pre className="max-h-72 overflow-auto p-3.5 font-mono text-[11px] leading-relaxed text-slate-200">
                        {codeGsTemplate}
                      </pre>
                    </div>
                  )}
                </div>

                {/* Filters & Search */}
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-xl border border-rose-200/80 bg-white p-1 dark:border-white/10 dark:bg-[#171826]">
                      {(["ALL", "NEW", "REVIEWED", "RESOLVED"] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => setFbStatusFilter(status)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                            fbStatusFilter === status
                              ? "bg-slate-900 text-white dark:bg-rose-500 dark:text-white"
                              : "text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
                          }`}
                        >
                          {status === "ALL" ? "All" : status.charAt(0) + status.slice(1).toLowerCase()}
                        </button>
                      ))}
                    </div>

                    <select
                      aria-label="Filter by feedback category"
                      value={fbCategoryFilter}
                      onChange={(e) =>
                        setFbCategoryFilter(e.target.value as "ALL" | CreatorFeedbackCategory)
                      }
                      className="rounded-xl border border-rose-200/80 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-rose-500 focus:outline-none dark:border-white/12 dark:bg-[#171826] dark:text-white"
                    >
                      <option value="ALL">All Categories</option>
                      <option value="SUGGESTION">Suggestion</option>
                      <option value="COMPLAINT">Complaint</option>
                      <option value="SUPPORT">Payout / Support</option>
                      <option value="APPRECIATION">Appreciation</option>
                    </select>
                  </div>

                  <div className="relative w-full lg:w-72">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={fbSearch}
                      onChange={(e) => setFbSearch(e.target.value)}
                      placeholder="Search Host, FB ID, message..."
                      className="w-full rounded-xl border border-rose-200/80 bg-white py-2 pr-3 pl-9 text-xs text-slate-950 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none dark:border-white/12 dark:bg-[#171826] dark:text-white dark:placeholder:text-slate-500"
                    />
                  </div>
                </div>

                {/* Feedback Entries List */}
                {filteredFeedback.length === 0 ? (
                  <div className={`${CARD_CLASS} py-10 text-center text-sm text-slate-600 dark:text-slate-400`}>
                    No creator feedback entries match the current filter.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredFeedback.map((entry) => (
                      <div key={entry.feedback_id} className={CARD_CLASS}>
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-100 pb-3 dark:border-white/8">
                          <div className="flex flex-wrap items-baseline gap-2.5">
                            <span className="font-display text-base font-bold text-slate-950 dark:text-white">
                              {entry.anonymous ? "Anonymous Creator" : entry.host_name}
                            </span>
                            {!entry.anonymous && entry.host_id && (
                              <span className="font-mono-tabular text-xs font-semibold text-amber-800 dark:text-amber-300">
                                ID {entry.host_id}
                              </span>
                            )}
                            <span className="font-mono-tabular text-xs text-slate-500">
                              · {entry.feedback_id} · {entry.category}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-xs">
                            <span className="inline-flex items-center gap-0.5" aria-label={`Rated ${entry.rating} out of 5`}>
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  className={`h-3.5 w-3.5 ${
                                    s <= entry.rating
                                      ? "fill-amber-400 text-amber-500"
                                      : "text-slate-300 dark:text-slate-600"
                                  }`}
                                />
                              ))}
                            </span>
                            <span
                              className={`font-bold ${
                                entry.status === "RESOLVED"
                                  ? "text-emerald-700 dark:text-emerald-400"
                                  : entry.status === "REVIEWED"
                                    ? "text-violet-700 dark:text-violet-300"
                                    : "text-amber-700 dark:text-amber-300"
                              }`}
                            >
                              {entry.status}
                            </span>
                          </div>
                        </div>

                        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                          {entry.message}
                        </p>

                        <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>Submitted {entry.submitted_at}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              entry.sheet_synced
                                ? "font-semibold text-emerald-700 dark:text-emerald-400"
                                : "text-slate-500 dark:text-slate-400"
                            }
                          >
                            {entry.sheet_synced
                              ? "Synced to Google Sheet"
                              : entry.sheet_sync_error
                                ? `Sheet sync pending (${entry.sheet_sync_error})`
                                : "Saved in Admin Inbox (Sheet not connected yet)"}
                          </span>
                        </div>

                        <div className="mt-3">
                          <input
                            type="text"
                            value={fbNoteDrafts[entry.feedback_id] ?? ""}
                            onChange={(e) =>
                              setFbNoteDrafts((prev) => ({
                                ...prev,
                                [entry.feedback_id]: e.target.value,
                              }))
                            }
                            placeholder="Internal Admin action note (synced to Sheet if connected)"
                            className={INPUT_CLASS}
                          />
                        </div>

                        <div className="mt-3.5 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleUpdateFeedback(entry.feedback_id, "REVIEWED")}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-800 transition-colors hover:bg-violet-100 disabled:opacity-50 dark:border-violet-500/35 dark:bg-violet-500/15 dark:text-violet-200 dark:hover:bg-violet-500/25 whitespace-nowrap"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Mark Reviewed</span>
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleUpdateFeedback(entry.feedback_id, "RESOLVED")}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-50 whitespace-nowrap"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Mark Resolved</span>
                          </button>

                          {confirmDeleteFbId === entry.feedback_id ? (
                            <div className="ml-auto flex items-center gap-2">
                              <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
                                Delete permanently?
                              </span>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleDeleteFeedback(entry.feedback_id)}
                                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteFbId(null)}
                                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/5"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteFbId(entry.feedback_id)}
                              className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10 whitespace-nowrap"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3B: ADVANCE AGENCY PARTNER APPLICATIONS */}
            {activeTab === "applications" && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                      Advance Agency Applications
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      Applications submitted from the main page banner (target email:{" "}
                      <span className="font-mono-tabular font-semibold">
                        superwings280@gmail.com
                      </span>
                      ).
                    </p>
                  </div>
                  <div className="font-mono-tabular text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Total {(adminData.agencyApplications || []).length} · New {newAgencyAppCount}
                  </div>
                </div>

                {(adminData.agencyApplications || []).length === 0 ? (
                  <div className={`${CARD_CLASS} py-12 text-center text-sm text-slate-600 dark:text-slate-400`}>
                    No advance agency applications submitted yet.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {(adminData.agencyApplications || []).map((app) => (
                      <div key={app.application_id} className={CARD_CLASS}>
                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rose-100 pb-3.5 dark:border-white/8">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display text-base font-bold text-slate-950 dark:text-white">
                                {app.agency_name}
                              </span>
                              <span className="font-mono-tabular text-xs font-semibold text-slate-500 dark:text-slate-400">
                                · {app.application_id}
                              </span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                              <span>
                                WhatsApp:{" "}
                                <strong className="font-mono-tabular text-slate-900 dark:text-slate-100">
                                  {app.whatsapp_number}
                                </strong>
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Users className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
                                Hosts:{" "}
                                <strong className="font-mono-tabular text-slate-900 dark:text-slate-100">
                                  {app.host_count}
                                </strong>
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Mail className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                                Mail:{" "}
                                <strong className="font-mono-tabular">
                                  {app.email_status}
                                  {app.email_provider ? ` (${app.email_provider})` : ""}
                                </strong>
                              </span>
                            </div>
                          </div>

                          <div className="text-right">
                            <span
                              className={`text-xs font-bold ${
                                app.status === "APPROVED"
                                  ? "text-emerald-700 dark:text-emerald-300"
                                  : app.status === "CONTACTED"
                                    ? "text-amber-700 dark:text-amber-300"
                                    : "text-rose-700 dark:text-rose-300"
                              }`}
                            >
                              {app.status}
                            </span>
                            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {app.submitted_at}
                            </div>
                          </div>
                        </div>

                        <div className="mt-3">
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                            Admin Note / Special ID Assigned
                          </label>
                          <input
                            type="text"
                            value={appNoteDrafts[app.application_id] ?? app.admin_note ?? ""}
                            onChange={(e) =>
                              setAppNoteDrafts((prev) => ({
                                ...prev,
                                [app.application_id]: e.target.value,
                              }))
                            }
                            placeholder="Add Special Agency ID or review remarks..."
                            className={INPUT_CLASS}
                          />
                        </div>

                        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-rose-100 pt-3.5 dark:border-white/8">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleUpdateAgencyApplication(app.application_id, "CONTACTED")
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-50 whitespace-nowrap"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Mark Contacted</span>
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleUpdateAgencyApplication(app.application_id, "APPROVED")
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-500 disabled:opacity-50 whitespace-nowrap"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Approve Special ID</span>
                          </button>

                          {confirmDeleteAppId === app.application_id ? (
                            <div className="ml-auto flex items-center gap-2">
                              <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                                Delete?
                              </span>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handleDeleteAgencyApplication(app.application_id)
                                }
                                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteAppId(null)}
                                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/5"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAppId(app.application_id)}
                              className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10 whitespace-nowrap"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: DEDICATED LINKS & COMMAND HUB MANAGER */}
            {activeTab === "links" && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                    Portal Links &amp; Command Hub Cards
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    Paste any full URL or domain (like <span className="font-mono-tabular">t.me/yourchannel</span> or <span className="font-mono-tabular">wa.me/91...</span>) — <span className="font-mono-tabular">https://</span> is added automatically.
                  </p>
                </div>

                {/* Primary Action Button URLs Card (Download, Support, Gallery & Logo) */}
                <div className={CARD_CLASS}>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE5D8] pb-3.5 dark:border-white/8">
                    <div>
                      <h3 className="font-display text-base font-bold text-stone-950 dark:text-white">
                        Primary Action Button URLs
                      </h3>
                      <p className="text-xs text-stone-600 dark:text-stone-400">
                        Dynamically updates the <strong>Download</strong>, <strong>Support</strong>, and <strong>Gallery</strong> action buttons across the entire portal (persisted to server &amp; local storage).
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-stone-800 dark:text-stone-200">
                          Download Action Button URL
                        </label>
                        {downloadPreview.kind === "external" && (
                          <a
                            href={downloadPreview.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9F1239] hover:underline dark:text-rose-400"
                          >
                            <span>Test Link</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                      <input
                        type="text"
                        value={settingsDraft.DOWNLOAD_URL || ""}
                        onChange={(e) =>
                          setSettingsDraft((prev) =>
                            prev ? { ...prev, DOWNLOAD_URL: e.target.value } : prev
                          )
                        }
                        placeholder="https://static.pp-static.com/uploads/..."
                        className={`font-mono-tabular ${INPUT_CLASS}`}
                      />
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-stone-800 dark:text-stone-200">
                          Support / Host Training Action URL
                        </label>
                        {supportPreview.kind === "external" && (
                          <a
                            href={supportPreview.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9F1239] hover:underline dark:text-rose-400"
                          >
                            <span>Test Link</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                      <input
                        type="text"
                        value={settingsDraft.SUPPORT_URL || ""}
                        onChange={(e) =>
                          setSettingsDraft((prev) =>
                            prev ? { ...prev, SUPPORT_URL: e.target.value } : prev
                          )
                        }
                        placeholder="https://sites.google.com/view/guidance280/home"
                        className={`font-mono-tabular ${INPUT_CLASS}`}
                      />
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-stone-800 dark:text-stone-200">
                          Gallery Action Button URL
                        </label>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tabular text-[10px] font-bold text-[#A16E24] dark:text-amber-300">
                            {galleryPreview.label}
                          </span>
                          {galleryPreview.kind === "external" && (
                            <a
                              href={galleryPreview.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9F1239] hover:underline dark:text-rose-400"
                            >
                              <span>Test Link</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                      <input
                        type="text"
                        value={settingsDraft.GALLERY_URL || ""}
                        onChange={(e) =>
                          setSettingsDraft((prev) =>
                            prev ? { ...prev, GALLERY_URL: e.target.value } : prev
                          )
                        }
                        placeholder="#gallerySection or https://instagram.com/..."
                        className={`font-mono-tabular ${INPUT_CLASS}`}
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-stone-800 dark:text-stone-200">
                        Header Brand Logo Image URL
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.LOGO_URL || ""}
                        onChange={(e) =>
                          setSettingsDraft((prev) =>
                            prev ? { ...prev, LOGO_URL: e.target.value } : prev
                          )
                        }
                        placeholder="/images/udan_brand_emblem.webp or https://..."
                        className={`font-mono-tabular ${INPUT_CLASS}`}
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-stone-800 dark:text-stone-200">
                        Creator Dashboard Source (2-Tab Sheet / Apps Script URL)
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.CREATOR_DASHBOARD_SOURCE_URL || ""}
                        onChange={(e) =>
                          setSettingsDraft((prev) =>
                            prev
                              ? { ...prev, CREATOR_DASHBOARD_SOURCE_URL: e.target.value }
                              : prev
                          )
                        }
                        placeholder="https://script.google.com/macros/s/.../exec or https://docs.google.com/spreadsheets/d/..."
                        className={`font-mono-tabular ${INPUT_CLASS}`}
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-stone-800 dark:text-stone-200">
                        Previous Records Google Sheet URL (Oct 2025+ Auto-Tabs)
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.PREVIOUS_RECORDS_SHEET_URL || ""}
                        onChange={(e) =>
                          setSettingsDraft((prev) =>
                            prev
                              ? { ...prev, PREVIOUS_RECORDS_SHEET_URL: e.target.value }
                              : prev
                          )
                        }
                        placeholder="https://docs.google.com/spreadsheets/d/1tE2WmPXH4askXayn2oIADMns8glObUt58Nqkd7iKm54/edit"
                        className={`font-mono-tabular ${INPUT_CLASS}`}
                      />
                    </div>
                  </div>

                  <div className="mt-5 flex justify-end">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSavePrimaryLinks()}
                      className="btn-shimmer btn-luxury-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold disabled:opacity-50"
                    >
                      <Save className="h-4 w-4" />
                      <span>Save Action Button Links</span>
                    </button>
                  </div>
                </div>

                {/* Command Hub Action Cards */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                        Command Hub Action Cards
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Use external URLs (WhatsApp, Telegram, Forms, Sites), section anchors (<span className="font-mono-tabular">#nocSection</span>), or built-in views (<span className="font-mono-tabular">#hub-dashboard</span>, <span className="font-mono-tabular">#hub-earnings</span>, <span className="font-mono-tabular">#hub-missions</span>).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setButtonsDraft((prev) => [
                          ...prev,
                          {
                            id: `btn_${Date.now()}`,
                            icon: "zap",
                            title_en: "New Creator Link",
                            title_hi: "New Creator Link",
                            title_hinglish: "New Creator Link",
                            sub_en: "Tap to open resource",
                            sub_hi: "Tap to open resource",
                            sub_hinglish: "Tap to open resource",
                            url: "https://",
                            badge: "NEW",
                            active: "YES",
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-rose-50 dark:border-white/12 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Hub Card</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {buttonsDraft.map((btn, idx) => {
                      const linkMeta = classifyPortalLink(btn.url);
                      const isExpanded = expandedHubId === btn.id;
                      return (
                        <div key={btn.id || idx} className={CARD_CLASS}>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
                            <div className="lg:col-span-2">
                              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                                Icon
                              </label>
                              <select
                                value={btn.icon}
                                onChange={(e) =>
                                  setButtonsDraft((prev) =>
                                    prev.map((it, i) =>
                                      i === idx ? { ...it, icon: e.target.value } : it
                                    )
                                  )
                                }
                                className={INPUT_CLASS}
                              >
                                <option value="gauge">Dashboard</option>
                                <option value="wallet">Wallet</option>
                                <option value="graduation-cap">Academy</option>
                                <option value="target">Missions</option>
                                <option value="zap">Quick Link</option>
                              </select>
                            </div>

                            <div className="lg:col-span-3">
                              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                                Card Title
                              </label>
                              <input
                                type="text"
                                value={btn.title_en}
                                onChange={(e) =>
                                  setButtonsDraft((prev) =>
                                    prev.map((it, i) =>
                                      i === idx ? { ...it, title_en: e.target.value } : it
                                    )
                                  )
                                }
                                className={INPUT_CLASS}
                              />
                            </div>

                            <div className="lg:col-span-4">
                              <div className="mb-1 flex items-center justify-between gap-2">
                                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                                  Destination URL / Target
                                </label>
                                <span
                                  className={`font-mono-tabular text-[10px] font-bold ${
                                    linkMeta.kind === "external"
                                      ? "text-emerald-700 dark:text-emerald-300"
                                      : linkMeta.kind === "modal" || linkMeta.kind === "anchor"
                                        ? "text-violet-700 dark:text-violet-300"
                                        : "text-amber-700 dark:text-amber-300"
                                  }`}
                                >
                                  {linkMeta.label}
                                </span>
                              </div>
                              <input
                                type="text"
                                value={btn.url}
                                onChange={(e) =>
                                  setButtonsDraft((prev) =>
                                    prev.map((it, i) =>
                                      i === idx ? { ...it, url: e.target.value } : it
                                    )
                                  )
                                }
                                placeholder="https://... or #hub-dashboard"
                                className={`font-mono-tabular ${INPUT_CLASS}`}
                              />
                            </div>

                            <div className="lg:col-span-2">
                              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                                Status
                              </label>
                              <select
                                value={btn.active === "NO" ? "NO" : "YES"}
                                onChange={(e) =>
                                  setButtonsDraft((prev) =>
                                    prev.map((it, i) =>
                                      i === idx
                                        ? { ...it, active: e.target.value as "YES" | "NO" }
                                        : it
                                    )
                                  )
                                }
                                className={INPUT_CLASS}
                              >
                                <option value="YES">Visible</option>
                                <option value="NO">Hidden</option>
                              </select>
                            </div>

                            <div className="flex items-end justify-end gap-1.5 lg:col-span-1">
                              {linkMeta.kind === "external" && (
                                <a
                                  href={linkMeta.href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Test link in new tab"
                                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setButtonsDraft((prev) => prev.filter((_, i) => i !== idx))
                                }
                                aria-label="Remove card"
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-300/80 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
                            <div className="sm:col-span-8">
                              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                                Short Description
                              </label>
                              <input
                                type="text"
                                value={btn.sub_en}
                                onChange={(e) =>
                                  setButtonsDraft((prev) =>
                                    prev.map((it, i) =>
                                      i === idx ? { ...it, sub_en: e.target.value } : it
                                    )
                                  )
                                }
                                className={INPUT_CLASS}
                              />
                            </div>
                            <div className="sm:col-span-4">
                              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                                Corner Tag
                              </label>
                              <input
                                type="text"
                                value={btn.badge}
                                onChange={(e) =>
                                  setButtonsDraft((prev) =>
                                    prev.map((it, i) =>
                                      i === idx ? { ...it, badge: e.target.value } : it
                                    )
                                  )
                                }
                                placeholder="LIVE / VIP / GUIDE"
                                className={INPUT_CLASS}
                              />
                            </div>
                          </div>

                          {/* Optional Hindi / Hinglish Localization Drawer */}
                          <div className="mt-3 border-t border-rose-100/80 pt-2.5 dark:border-white/8">
                            <button
                              type="button"
                              onClick={() => setExpandedHubId(isExpanded ? null : btn.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-rose-700 dark:text-slate-400 dark:hover:text-rose-300"
                            >
                              <ChevronDown
                                className={`h-3.5 w-3.5 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                              />
                              <span>Hindi &amp; Hinglish Labels (Auto-synced if unchanged)</span>
                            </button>

                            {isExpanded && (
                              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                  <label className="mb-1 block text-[11px] text-slate-500">
                                    Title (Hindi)
                                  </label>
                                  <input
                                    type="text"
                                    value={btn.title_hi}
                                    onChange={(e) =>
                                      setButtonsDraft((prev) =>
                                        prev.map((it, i) =>
                                          i === idx ? { ...it, title_hi: e.target.value } : it
                                        )
                                      )
                                    }
                                    className={INPUT_CLASS}
                                  />
                                </div>
                                <div>
                                  <label className="mb-1 block text-[11px] text-slate-500">
                                    Title (Hinglish)
                                  </label>
                                  <input
                                    type="text"
                                    value={btn.title_hinglish}
                                    onChange={(e) =>
                                      setButtonsDraft((prev) =>
                                        prev.map((it, i) =>
                                          i === idx
                                            ? { ...it, title_hinglish: e.target.value }
                                            : it
                                        )
                                      )
                                    }
                                    className={INPUT_CLASS}
                                  />
                                </div>
                                <div>
                                  <label className="mb-1 block text-[11px] text-slate-500">
                                    Subtitle (Hindi)
                                  </label>
                                  <input
                                    type="text"
                                    value={btn.sub_hi}
                                    onChange={(e) =>
                                      setButtonsDraft((prev) =>
                                        prev.map((it, i) =>
                                          i === idx ? { ...it, sub_hi: e.target.value } : it
                                        )
                                      )
                                    }
                                    className={INPUT_CLASS}
                                  />
                                </div>
                                <div>
                                  <label className="mb-1 block text-[11px] text-slate-500">
                                    Subtitle (Hinglish)
                                  </label>
                                  <input
                                    type="text"
                                    value={btn.sub_hinglish}
                                    onChange={(e) =>
                                      setButtonsDraft((prev) =>
                                        prev.map((it, i) =>
                                          i === idx
                                            ? { ...it, sub_hinglish: e.target.value }
                                            : it
                                        )
                                      )
                                    }
                                    className={INPUT_CLASS}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSaveButtons()}
                      className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm shadow-rose-500/20 hover:bg-rose-500 disabled:opacity-50"
                    >
                      <Save className="h-4 w-4" />
                      <span>Save Hub Cards</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: DEDICATED SECURITY & ADMIN CREDENTIALS */}
            {activeTab === "security" && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                    Admin Security &amp; Password Control
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    Update your Admin username or password securely. Passwords are salted and hashed on the server.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className={`${CARD_CLASS} lg:col-span-7`}>
                    {adminData.security?.envManaged ? (
                      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
                        <strong>Environment Secret Active:</strong> Your Admin password is currently managed by the server <span className="font-mono-tabular">ADMIN_PASS</span> secret. To change it, update <span className="font-mono-tabular">ADMIN_PASS</span> in project Secrets.
                      </div>
                    ) : (
                      <form onSubmit={handleUpdateCredentials} className="space-y-4">
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Current Password *
                          </label>
                          <div className="relative">
                            <input
                              type={showCurrentPass ? "text" : "password"}
                              required
                              autoComplete="current-password"
                              value={currentPassword}
                              onChange={(e) => setCurrentPassword(e.target.value)}
                              placeholder="Enter current admin password"
                              className={`${INPUT_CLASS} pr-10`}
                            />
                            <button
                              type="button"
                              onClick={() => setShowCurrentPass((v) => !v)}
                              aria-label={showCurrentPass ? "Hide password" : "Show password"}
                              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              {showCurrentPass ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Admin Username *
                          </label>
                          <input
                            type="text"
                            required
                            minLength={3}
                            autoComplete="username"
                            value={newUsername}
                            onChange={(e) => setNewUsername(e.target.value)}
                            placeholder="admin"
                            className={INPUT_CLASS}
                          />
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                              New Password (min 6 chars)
                            </label>
                            <div className="relative">
                              <input
                                type={showNewPass ? "text" : "password"}
                                autoComplete="new-password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                placeholder="Leave blank to keep current"
                                className={`${INPUT_CLASS} pr-10`}
                              />
                              <button
                                type="button"
                                onClick={() => setShowNewPass((v) => !v)}
                                aria-label={showNewPass ? "Hide new password" : "Show new password"}
                                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                              >
                                {showNewPass ? (
                                  <EyeOff className="h-4 w-4" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </button>
                            </div>
                          </div>

                          <div>
                            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                              Confirm New Password
                            </label>
                            <input
                              type={showNewPass ? "text" : "password"}
                              autoComplete="new-password"
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              placeholder="Re-enter new password"
                              className={INPUT_CLASS}
                            />
                          </div>
                        </div>

                        {credError && (
                          <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200">
                            {credError}
                          </div>
                        )}

                        {credSuccess && (
                          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200">
                            {credSuccess}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-3 pt-2">
                          <button
                            type="submit"
                            disabled={busy}
                            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm shadow-rose-500/20 hover:bg-rose-500 disabled:opacity-50"
                          >
                            <KeyRound className="h-4 w-4" />
                            <span>Save New Credentials</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onSignOut(true)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                          >
                            <LogOut className="h-3.5 w-3.5" />
                            <span>Sign Out &amp; Test Login</span>
                          </button>
                        </div>
                      </form>
                    )}
                  </div>

                  <div className={`${CARD_CLASS} space-y-4 lg:col-span-5`}>
                    <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                      Session Status
                    </h3>
                    <div className="space-y-3 text-xs">
                      <div className="flex items-center justify-between border-b border-rose-100 pb-2.5 dark:border-white/8">
                        <span className="text-slate-500">Active Username</span>
                        <strong className="font-mono-tabular text-slate-950 dark:text-white">
                          {adminData.security?.username || "admin"}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between border-b border-rose-100 pb-2.5 dark:border-white/8">
                        <span className="text-slate-500">Password Protection</span>
                        <strong className="text-emerald-700 dark:text-emerald-300">
                          Salted Server Hash
                        </strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Last Updated</span>
                        <strong className="font-mono-tabular text-slate-800 dark:text-slate-200">
                          {adminData.security?.passwordUpdatedAt || "Configured"}
                        </strong>
                      </div>
                    </div>
                    <p className="rounded-xl bg-rose-50/70 p-3 text-[11px] leading-relaxed text-slate-600 dark:bg-white/[0.03] dark:text-slate-400">
                      Saving new credentials immediately revokes older sessions and keeps your current dashboard active. Use <strong>Sign Out &amp; Test Login</strong> anytime to confirm your new password on the login screen.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: BRANDING & THEME */}
            {activeTab === "settings" && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                    Branding, Visibility &amp; Theme Palette
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    Manage agency identity, toggle portal sections, and adjust accent colors cleanly.
                  </p>
                </div>

                {/* Group 1: Brand Identity */}
                <div className={CARD_CLASS}>
                  <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                    Agency Identity &amp; Certificate Signatory
                  </h3>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Website Page Title
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.APP_NAME || ""}
                        onChange={(e) =>
                          setSettingsDraft((prev) =>
                            prev ? { ...prev, APP_NAME: e.target.value } : prev
                          )
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Agency Brand Name
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.AGENCY_NAME || ""}
                        onChange={(e) =>
                          setSettingsDraft((prev) =>
                            prev ? { ...prev, AGENCY_NAME: e.target.value } : prev
                          )
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Official Poppo Agency ID
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.AGENCY_ID || ""}
                        onChange={(e) =>
                          setSettingsDraft((prev) =>
                            prev ? { ...prev, AGENCY_ID: e.target.value } : prev
                          )
                        }
                        className={`font-mono-tabular ${INPUT_CLASS}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Digital Certificate Signatory
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.CERT_SIGNATORY || ""}
                        onChange={(e) =>
                          setSettingsDraft((prev) =>
                            prev ? { ...prev, CERT_SIGNATORY: e.target.value } : prev
                          )
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                </div>

                {/* Group 2: Section Visibility */}
                <div className={CARD_CLASS}>
                  <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                    Portal Sections Visibility
                  </h3>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {(
                      [
                        { key: "SHOW_NEWS", label: "Live News Bulletin" },
                        { key: "SHOW_DOWNLOAD", label: "Hero Download CTA" },
                        { key: "SHOW_AGENCY", label: "Official Agency Binding" },
                        { key: "SHOW_NOC", label: "NOC & Leave Policy" },
                        { key: "SHOW_FEEDBACK", label: "Creator Feedback Box" },
                        { key: "SHOW_FAQ", label: "Help Center FAQs" },
                        { key: "SHOW_SUPPORT", label: "Creator Academy Banner" },
                      ] as const
                    ).map((item) => {
                      const val = settingsDraft[item.key] === "NO" ? "NO" : "YES";
                      return (
                        <div
                          key={item.key}
                          className="flex items-center justify-between gap-3 rounded-xl border border-rose-100 bg-rose-50/40 px-3.5 py-2.5 dark:border-white/8 dark:bg-white/[0.02]"
                        >
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {item.label}
                          </span>
                          <select
                            value={val}
                            onChange={(e) =>
                              setSettingsDraft((prev) =>
                                prev ? { ...prev, [item.key]: e.target.value } : prev
                              )
                            }
                            className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 focus:border-rose-500 focus:outline-none dark:border-white/12 dark:bg-[#12131E] dark:text-white"
                          >
                            <option value="YES">Visible</option>
                            <option value="NO">Hidden</option>
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Group 3: Accent Colors & Save / Reset */}
                <div className={CARD_CLASS}>
                  <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                    Studio Accent Palette
                  </h3>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {(
                      [
                        { key: "THEME_BG", label: "Dark Mode Canvas" },
                        { key: "THEME_ACCENT", label: "Primary Accent" },
                        { key: "THEME_SECONDARY", label: "Secondary Accent" },
                        { key: "THEME_GOLD", label: "Champagne Gold" },
                      ] as const
                    ).map((field) => {
                      const val = String(settingsDraft[field.key] ?? "");
                      return (
                        <div key={field.key}>
                          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {field.label}
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={/^#[0-9A-Fa-f]{6}$/.test(val) ? val : "#E11D48"}
                              onChange={(e) =>
                                setSettingsDraft((prev) =>
                                  prev ? { ...prev, [field.key]: e.target.value } : prev
                                )
                              }
                              className="h-9 w-10 cursor-pointer rounded-lg border border-rose-200 bg-transparent dark:border-white/15"
                            />
                            <input
                              type="text"
                              value={val}
                              onChange={(e) =>
                                setSettingsDraft((prev) =>
                                  prev ? { ...prev, [field.key]: e.target.value } : prev
                                )
                              }
                              className={`font-mono-tabular flex-1 ${INPUT_CLASS}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-rose-100 pt-5 dark:border-white/8">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSaveSettings()}
                      className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm shadow-rose-500/20 hover:bg-rose-500 disabled:opacity-50"
                    >
                      <Save className="h-4 w-4" />
                      <span>Save Branding &amp; Theme</span>
                    </button>

                    {confirmReset ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
                          Reset content defaults? (Login stays intact)
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleFreshReset()}
                          className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-500"
                        >
                          Confirm Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/5"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-200 dark:hover:bg-rose-500/20"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reset Content Defaults</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: NOC POLICY TIERS */}
            {activeTab === "policy" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                      NOC Guaranteed Leave Tiers
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      Configure level brackets and settlement fees displayed in the public NOC portal.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPolicyDraft((prev) => [
                        ...prev,
                        {
                          tier_id: `TIER_${prev.length + 1}`,
                          level_range: "Level 25+",
                          fee_usd: "$1,500",
                          guarantee_en: "Guaranteed Leave · Zero Objection",
                          guarantee_hi: "गारंटीड लीव · बिना किसी आपत्ति के",
                          guarantee_hinglish: "Guaranteed Leave · Bina Objection",
                          active: "YES",
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-rose-50 dark:border-white/12 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Tier</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {policyDraft.map((tier, idx) => (
                    <div key={`${tier.tier_id}_${idx}`} className={CARD_CLASS}>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                        <div>
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                            Level Range
                          </label>
                          <input
                            type="text"
                            value={tier.level_range}
                            onChange={(e) =>
                              setPolicyDraft((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, level_range: e.target.value } : it
                                )
                              )
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                            Fee (USD)
                          </label>
                          <input
                            type="text"
                            value={tier.fee_usd}
                            onChange={(e) =>
                              setPolicyDraft((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, fee_usd: e.target.value } : it
                                )
                              )
                            }
                            className={`font-mono-tabular font-semibold text-amber-800 dark:text-amber-300 ${INPUT_CLASS}`}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                            Guarantee (EN)
                          </label>
                          <input
                            type="text"
                            value={tier.guarantee_en}
                            onChange={(e) =>
                              setPolicyDraft((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, guarantee_en: e.target.value } : it
                                )
                              )
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                            Guarantee (HI)
                          </label>
                          <input
                            type="text"
                            value={tier.guarantee_hi}
                            onChange={(e) =>
                              setPolicyDraft((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, guarantee_hi: e.target.value } : it
                                )
                              )
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div className="flex items-end gap-2">
                          <div className="flex-1">
                            <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                              Status
                            </label>
                            <select
                              value={tier.active}
                              onChange={(e) =>
                                setPolicyDraft((prev) =>
                                  prev.map((it, i) =>
                                    i === idx
                                      ? { ...it, active: e.target.value as "YES" | "NO" }
                                      : it
                                  )
                                )
                              }
                              className={INPUT_CLASS}
                            >
                              <option value="YES">Active</option>
                              <option value="NO">Hidden</option>
                            </select>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setPolicyDraft((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="Remove tier"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-300/80 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSavePolicy()}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm shadow-rose-500/20 hover:bg-rose-500 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  <span>Save NOC Policy Tiers</span>
                </button>
              </div>
            )}

            {/* TAB 6: NEWS & CIRCULARS (NOW WITH LINK FIELD) */}
            {activeTab === "news" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                      Live News &amp; Circulars
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      Manage rotating agency bulletins and optional action links shown in circular popups.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setNewsDraft((prev) => [
                        ...prev,
                        {
                          id: `news_${Date.now()}`,
                          tag: "UPDATE",
                          title_en: "",
                          title_hi: "",
                          title_hinglish: "",
                          date: "Live Now",
                          link: "#",
                          content: "",
                          pinned: true,
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-rose-50 dark:border-white/12 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Bulletin</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {newsDraft.map((item, idx) => (
                    <div key={item.id || idx} className={`${CARD_CLASS} space-y-3`}>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                        <div>
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                            Tag
                          </label>
                          <input
                            type="text"
                            value={item.tag}
                            onChange={(e) =>
                              setNewsDraft((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, tag: e.target.value } : it))
                              )
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                            Title (EN)
                          </label>
                          <input
                            type="text"
                            value={item.title_en}
                            onChange={(e) =>
                              setNewsDraft((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, title_en: e.target.value } : it
                                )
                              )
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                            Date Label
                          </label>
                          <input
                            type="text"
                            value={item.date}
                            onChange={(e) =>
                              setNewsDraft((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, date: e.target.value } : it))
                              )
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                            Title (Hindi)
                          </label>
                          <input
                            type="text"
                            value={item.title_hi}
                            onChange={(e) =>
                              setNewsDraft((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, title_hi: e.target.value } : it
                                )
                              )
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                            Title (Hinglish)
                          </label>
                          <input
                            type="text"
                            value={item.title_hinglish}
                            onChange={(e) =>
                              setNewsDraft((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, title_hinglish: e.target.value } : it
                                )
                              )
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                            Action Link URL (Optional)
                          </label>
                          <input
                            type="text"
                            value={item.link}
                            onChange={(e) =>
                              setNewsDraft((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, link: e.target.value } : it))
                              )
                            }
                            placeholder="https://... or #nocSection"
                            className={`font-mono-tabular ${INPUT_CLASS}`}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                          Full Circular Content
                        </label>
                        <textarea
                          rows={2}
                          value={item.content}
                          onChange={(e) =>
                            setNewsDraft((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, content: e.target.value } : it
                              )
                            )
                          }
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setNewsDraft((prev) => prev.filter((_, i) => i !== idx))}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300/80 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveNews()}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm shadow-rose-500/20 hover:bg-rose-500 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  <span>Save News &amp; Circulars</span>
                </button>
              </div>
            )}

            {/* TAB 7: FAQS */}
            {activeTab === "faqs" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                      Frequently Asked Questions
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      Edit bilingual questions and answers shown in the Help Center accordion.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setFaqsDraft((prev) => [
                        ...prev,
                        {
                          id: `faq_${Date.now()}`,
                          q_en: "",
                          q_hi: "",
                          q_hinglish: "",
                          a_en: "",
                          a_hi: "",
                          a_hinglish: "",
                          active: "YES",
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-rose-50 dark:border-white/12 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add FAQ</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {faqsDraft.map((faq, idx) => (
                    <div key={faq.id || idx} className={`${CARD_CLASS} space-y-3`}>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                            Question (EN)
                          </label>
                          <input
                            type="text"
                            value={faq.q_en}
                            onChange={(e) =>
                              setFaqsDraft((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, q_en: e.target.value } : it))
                              )
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                            Question (Hindi)
                          </label>
                          <input
                            type="text"
                            value={faq.q_hi}
                            onChange={(e) =>
                              setFaqsDraft((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, q_hi: e.target.value } : it))
                              )
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                            Answer (EN)
                          </label>
                          <textarea
                            rows={2}
                            value={faq.a_en}
                            onChange={(e) =>
                              setFaqsDraft((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, a_en: e.target.value } : it))
                              )
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">
                            Answer (Hindi)
                          </label>
                          <textarea
                            rows={2}
                            value={faq.a_hi}
                            onChange={(e) =>
                              setFaqsDraft((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, a_hi: e.target.value } : it))
                              )
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setFaqsDraft((prev) => prev.filter((_, i) => i !== idx))}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300/80 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveFaqs()}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm shadow-rose-500/20 hover:bg-rose-500 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  <span>Save FAQs</span>
                </button>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
