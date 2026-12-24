import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  FileDown,
  Gamepad2,
  Gauge,
  Gem,
  Gift,
  History,
  IndianRupee,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  UserCheck,
  X,
} from "lucide-react";
import {
  fetchCreatorDashboard,
  fetchPreviousRecords,
  fetchPreviousRecordTabs,
} from "../lib/api";
import { downloadOfficialStatementPdf } from "../lib/statementPdf";
import type {
  CreatorDashboardResponse,
  CreatorMonthlyRecord,
  LanguageCode,
  PreviousRecordsResponse,
  PreviousRecordTab,
} from "../types/portal";

export type CreatorHubMode = "dashboard" | "records";
export type DashboardSubTab = "tomorrow" | "current_month";

interface CreatorPortalHubProps {
  agencyName: string;
  agencyId: string;
  logoUrl?: string;
  lang: LanguageCode;
  mode: CreatorHubMode;
  onModeChange: (next: CreatorHubMode) => void;
  onClose: () => void;
  onToast: (message: string) => void;
}

const HUB_COPY: Record<
  LanguageCode,
  {
    tabDashboard: string;
    tabRecords: string;
    placeholder: string;
    searchBtn: string;
    searching: string;
    subTomorrow: string;
    subCurrentMonth: string;
    allMonths: string;
    emptyDashboardTitle: string;
    emptyDashboardSub: string;
    emptyRecordsTitle: string;
    emptyRecordsSub: string;
  }
> = {
  en: {
    tabDashboard: "Creator Dashboard",
    tabRecords: "Previous Records",
    placeholder: "Enter Host ID (e.g. 69081045)",
    searchBtn: "Search",
    searching: "Loading...",
    subTomorrow: "Tomorrow's Task",
    subCurrentMonth: "Current Month",
    allMonths: "All Months (Oct 2025 – Present)",
    emptyDashboardTitle: "Search Your Host ID",
    emptyDashboardSub:
      "Check tomorrow's hourly task, last 6-day gifting, agency rank, and current month stats.",
    emptyRecordsTitle: "Monthly Earning Records",
    emptyRecordsSub:
      "Enter your Host ID to view verified monthly earnings from October 2025 onward.",
  },
  hi: {
    tabDashboard: "क्रिएटर डैशबोर्ड",
    tabRecords: "पिछले रिकॉर्ड",
    placeholder: "Host ID डालें (जैसे 69081045)",
    searchBtn: "सर्च करें",
    searching: "लोड हो रहा है...",
    subTomorrow: "कल का टास्क",
    subCurrentMonth: "इस महीने का डेटा",
    allMonths: "सभी महीने (अक्टूबर 2025 – अब तक)",
    emptyDashboardTitle: "अपनी Host ID सर्च करें",
    emptyDashboardSub:
      "कल का टारगेट, पिछले 6 दिन की गिफ्टिंग, एजेंसी रैंक और इस महीने की कमाई देखें।",
    emptyRecordsTitle: "पिछले महीनों के रिकॉर्ड",
    emptyRecordsSub:
      "अक्टूबर 2025 से अब तक के सभी महीनों की कमाई देखने के लिए अपनी Host ID डालें।",
  },
  hinglish: {
    tabDashboard: "Creator Dashboard",
    tabRecords: "Previous Records",
    placeholder: "Host ID dalein (e.g. 69081045)",
    searchBtn: "Search",
    searching: "Loading...",
    subTomorrow: "Tomorrow's Task",
    subCurrentMonth: "Current Month",
    allMonths: "All Months (Oct 2025 – Present)",
    emptyDashboardTitle: "Apni Host ID Search Karein",
    emptyDashboardSub:
      "Tomorrow task, last 6 day gifting, agency rank aur current month data turant dekhein.",
    emptyRecordsTitle: "Previous Earning Records",
    emptyRecordsSub:
      "October 2025 se ab tak ka earning record dekhne ke liye apni Host ID dalein.",
  },
};

function formatIndianNumber(raw: string | number): string {
  const num =
    typeof raw === "number" ? raw : Number(String(raw || "").replace(/[^0-9.-]/g, ""));
  if (!Number.isFinite(num)) return String(raw || "0");
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(num);
}

function formatInrAmount(amount: number): string {
  return `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(
    Math.max(0, Math.round(amount))
  )}`;
}

function parseNumericValue(raw: string | number | undefined): number {
  if (typeof raw === "number" && Number.isFinite(raw)) return Math.max(0, raw);
  const parsed = Number(String(raw || "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

const DIAMOND_TARGET_MILESTONES = [
  {
    key: "50k",
    label: "50K",
    tierLabel: "Tier 1 · 6%",
    target: 50_000,
    radius: 30,
    stroke: "#E11D48",
    trackLight: "rgba(225, 29, 72, 0.14)",
    badgeClass:
      "bg-rose-50 text-[#9F1239] border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/25",
    dotClass: "bg-[#E11D48]",
  },
  {
    key: "150k",
    label: "150K",
    tierLabel: "Tier 2 · 8%",
    target: 150_000,
    radius: 41,
    stroke: "#C8923E",
    trackLight: "rgba(200, 146, 62, 0.18)",
    badgeClass:
      "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/25",
    dotClass: "bg-[#C8923E]",
  },
  {
    key: "400k",
    label: "400K",
    tierLabel: "Tier 3 · 10%",
    target: 400_000,
    radius: 52,
    stroke: "#059669",
    trackLight: "rgba(5, 150, 105, 0.16)",
    badgeClass:
      "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/25",
    dotClass: "bg-emerald-600",
  },
] as const;

function DiamondMilestoneProgressCard({ currentDiamonds }: { currentDiamonds: number }) {
  const safeVal = Math.max(0, Math.round(currentDiamonds));
  const nextMilestone =
    DIAMOND_TARGET_MILESTONES.find((m) => safeVal < m.target) || null;
  const centerPct = nextMilestone
    ? Math.min(100, Math.round((safeVal / nextMilestone.target) * 100))
    : 100;

  return (
    <div className="mt-4 rounded-2xl border border-[#EFE4D4] bg-gradient-to-br from-[#FCF8F2] via-white to-[#FAF3E8] p-4 dark:border-white/10 dark:bg-none dark:bg-white/[0.03]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        {/* Animated Concentric Circular Progress Ring */}
        <div className="relative mx-auto flex h-32 w-32 shrink-0 items-center justify-center sm:mx-0">
          <svg
            viewBox="0 0 124 124"
            className="h-32 w-32 -rotate-90"
            role="img"
            aria-label={`Diamond target progress: ${formatIndianNumber(safeVal)} diamonds`}
          >
            {DIAMOND_TARGET_MILESTONES.map((m, idx) => {
              const circumference = 2 * Math.PI * m.radius;
              const ratio = Math.max(0, Math.min(1, safeVal / m.target));
              const targetOffset = circumference * (1 - ratio);
              return (
                <g key={m.key}>
                  <circle
                    cx="62"
                    cy="62"
                    r={m.radius}
                    fill="none"
                    stroke={m.trackLight}
                    strokeWidth="7"
                  />
                  <motion.circle
                    cx="62"
                    cy="62"
                    r={m.radius}
                    fill="none"
                    stroke={m.stroke}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    initial={{ strokeDashoffset: circumference }}
                    animate={{ strokeDashoffset: targetOffset }}
                    transition={{
                      duration: 0.95,
                      delay: idx * 0.12,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  />
                </g>
              );
            })}
          </svg>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <Gem className="h-3.5 w-3.5 text-[#9F1239] dark:text-amber-300" />
            <span className="font-mono-tabular mt-0.5 text-sm font-black leading-none text-stone-950 dark:text-white">
              {centerPct}%
            </span>
            <span className="mt-0.5 text-[9px] font-bold tracking-wide text-stone-500 uppercase dark:text-stone-400">
              {nextMilestone ? `To ${nextMilestone.label}` : "Maxed"}
            </span>
          </div>
        </div>

        {/* Milestone Legend & Live Readouts */}
        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#C8923E]" />
              <h4 className="text-xs font-extrabold tracking-wide text-stone-900 uppercase dark:text-white">
                Diamond Target Milestones
              </h4>
            </div>
            <span className="font-mono-tabular text-[11px] font-bold text-stone-600 dark:text-stone-300">
              {nextMilestone
                ? `${formatIndianNumber(nextMilestone.target - safeVal)} left to ${nextMilestone.label}`
                : "All milestones unlocked"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {DIAMOND_TARGET_MILESTONES.map((m) => {
              const pct = Math.max(0, Math.min(100, Math.round((safeVal / m.target) * 100)));
              const reached = safeVal >= m.target;
              return (
                <div
                  key={m.key}
                  className="rounded-xl border border-[#EAE0D2] bg-white/95 px-3 py-2 dark:border-white/8 dark:bg-[#16131D]"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black text-stone-950 dark:text-white">
                      <span className={`h-2 w-2 rounded-full ${m.dotClass}`} />
                      {m.label}
                    </span>
                    {reached ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <span className={`font-mono-tabular rounded border px-1.5 py-0.5 text-[10px] font-extrabold ${m.badgeClass}`}>
                        {pct}%
                      </span>
                    )}
                  </div>
                  <p className="font-mono-tabular mt-1 text-[10px] font-semibold text-stone-500 dark:text-stone-400">
                    {reached
                      ? "Milestone Achieved"
                      : `${formatIndianNumber(safeVal)} / ${m.label}`}
                  </p>
                  <p className="mt-0.5 text-[10px] font-bold text-stone-400 dark:text-stone-500">
                    {m.tierLabel}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function MonthlyStatementCard({
  record,
  onDownloadPdf,
  downloadingPdf,
  showDiamondMilestones = false,
}: {
  record: CreatorMonthlyRecord;
  onDownloadPdf?: () => void;
  downloadingPdf?: boolean;
  showDiamondMilestones?: boolean;
}) {
  const diamondTotal = Math.max(
    parseNumericValue(record.pointsNumeric),
    parseNumericValue(record.totalReceivedPoints)
  );
  return (
    <div className="rounded-2xl border border-[#E8DAC6]/85 bg-white/95 p-5 shadow-xs transition-colors hover:border-[#C8923E]/70 dark:border-white/10 dark:bg-[#1A1721]/95 dark:hover:border-amber-400/35">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFE3D2] pb-3.5 dark:border-white/8">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-[#9F1239] uppercase dark:text-rose-400">
            <Calendar className="h-3.5 w-3.5" />
            <span>{record.month || record.tabName || "Monthly Statement"}</span>
          </span>
          <div className="font-mono-tabular mt-1 text-2xl font-black text-emerald-700 dark:text-emerald-400 sm:text-3xl">
            {record.totalINREarned || formatInrAmount(record.inrNumeric)}
          </div>
          <p className="mt-0.5 text-xs font-medium text-stone-500 dark:text-stone-400">
            Total INR Earned
          </p>
        </div>

        <div className="flex flex-col items-end gap-2 text-right">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <div className="font-mono-tabular inline-flex items-center gap-1.5 rounded-xl border border-amber-300/70 bg-amber-50/90 px-3 py-1.5 text-xs font-extrabold text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300">
              <Coins className="h-3.5 w-3.5" />
              <span>{formatIndianNumber(record.totalReceivedPoints)} Pts</span>
            </div>

            {onDownloadPdf && (
              <button
                type="button"
                disabled={downloadingPdf}
                onClick={onDownloadPdf}
                className="btn-shimmer inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8E1E3B] to-[#B42A4E] px-3 py-1.5 text-xs font-extrabold text-white shadow-xs transition-transform hover:-translate-y-0.5 active:scale-95 disabled:opacity-60 whitespace-nowrap"
              >
                {downloadingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileDown className="h-3.5 w-3.5" />
                )}
                <span>{downloadingPdf ? "PDF..." : "Official PDF"}</span>
              </button>
            )}
          </div>
          {record.lastUpdate && (
            <p className="font-mono-tabular text-[11px] text-stone-500 dark:text-stone-400">
              Updated: {record.lastUpdate}
            </p>
          )}
        </div>
      </div>

      {showDiamondMilestones && (
        <DiamondMilestoneProgressCard currentDiamonds={diamondTotal} />
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#EFE4D4] bg-[#FCF8F2] p-3 dark:border-white/8 dark:bg-white/[0.03]">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
            <Clock className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            <span>Live Duration</span>
          </div>
          <div className="font-mono-tabular mt-1 text-sm font-extrabold text-stone-950 dark:text-white">
            {record.totalLiveDuration || "0:00:00"}
          </div>
        </div>

        <div className="rounded-xl border border-[#EFE4D4] bg-[#FCF8F2] p-3 dark:border-white/8 dark:bg-white/[0.03]">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
            <Gift className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
            <span>Gift Received</span>
          </div>
          <div className="font-mono-tabular mt-1 text-sm font-extrabold text-stone-950 dark:text-white">
            {formatIndianNumber(record.totalGiftReceived)}
          </div>
        </div>

        <div className="rounded-xl border border-[#EFE4D4] bg-[#FCF8F2] p-3 dark:border-white/8 dark:bg-white/[0.03]">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
            <Gamepad2 className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
            <span>Game + Guardian</span>
          </div>
          <div className="font-mono-tabular mt-1 text-sm font-extrabold text-stone-950 dark:text-white">
            {formatIndianNumber(record.totalGameTipsGuardian)}
          </div>
        </div>

        <div className="rounded-xl border border-[#EFE4D4] bg-[#FCF8F2] p-3 dark:border-white/8 dark:bg-white/[0.03]">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
            <Award className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            <span>Platform Reward</span>
          </div>
          <div className="font-mono-tabular mt-1 text-sm font-extrabold text-stone-950 dark:text-white">
            {formatIndianNumber(record.totalPlatformReward)}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CreatorPortalHub({
  agencyName,
  agencyId,
  logoUrl,
  lang,
  mode,
  onModeChange,
  onClose,
  onToast,
}: CreatorPortalHubProps) {
  const copy = HUB_COPY[lang] || HUB_COPY.en;

  const [hostIdInput, setHostIdInput] = useState<string>(() => {
    try {
      return localStorage.getItem("UDAN_LAST_HOST_ID") || "";
    } catch {
      return "";
    }
  });
  const [searchedHostId, setSearchedHostId] = useState<string>("");
  const [dashboardSubTab, setDashboardSubTab] = useState<DashboardSubTab>("tomorrow");

  // Creator Dashboard live state
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState("");
  const [dashboardResult, setDashboardResult] = useState<CreatorDashboardResponse | null>(null);

  // Previous Records (Oct 2025 -> Present) state
  const [availableTabs, setAvailableTabs] = useState<PreviousRecordTab[]>([]);
  const [tabsLoading, setTabsLoading] = useState(false);
  const [selectedGid, setSelectedGid] = useState<string>("all");
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [recordsError, setRecordsError] = useState("");
  const [recordsResult, setRecordsResult] = useState<PreviousRecordsResponse | null>(null);
  const [pdfExportKey, setPdfExportKey] = useState<string | null>(null);

  // Lock background scroll and allow Escape key to return to portal
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const loadTabs = useCallback(async (forceRefresh = false) => {
    setTabsLoading(true);
    try {
      const res = await fetchPreviousRecordTabs(forceRefresh);
      if (res.success && Array.isArray(res.tabs)) {
        setAvailableTabs(res.tabs);
      }
    } catch {
      // Silently defer; errors surface on active lookup
    } finally {
      setTabsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTabs(false);
  }, [loadTabs]);

  const runDashboardLookup = useCallback(async (hostId: string, forceRefresh = false) => {
    const cleanId = hostId.trim();
    if (!cleanId) return;
    setDashboardLoading(true);
    setDashboardError("");
    try {
      const res = await fetchCreatorDashboard(cleanId, forceRefresh);
      setDashboardResult(res);
      if (!res.tomorrowTask && res.currentMonth.length > 0) {
        setDashboardSubTab("current_month");
      } else if (res.tomorrowTask) {
        setDashboardSubTab("tomorrow");
      }
    } catch (err) {
      setDashboardError(
        err instanceof Error ? err.message : "Unable to load creator dashboard right now."
      );
      setDashboardResult(null);
    } finally {
      setDashboardLoading(false);
    }
  }, []);

  const runRecordsLookup = useCallback(
    async (hostId: string, gid = "all", forceRefresh = false) => {
      const cleanId = hostId.trim();
      if (!cleanId) return;
      setRecordsLoading(true);
      setRecordsError("");
      try {
        const res = await fetchPreviousRecords(cleanId, gid, forceRefresh);
        setRecordsResult(res);
        if (Array.isArray(res.tabs) && res.tabs.length > 0) {
          setAvailableTabs(res.tabs);
        }
      } catch (err) {
        setRecordsError(
          err instanceof Error ? err.message : "Unable to load previous records right now."
        );
        setRecordsResult(null);
      } finally {
        setRecordsLoading(false);
      }
    },
    []
  );

  const handleSearchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanId = hostIdInput.trim();
    if (!cleanId) {
      onToast("Please enter your Host ID first.");
      return;
    }
    if (!/^[a-zA-Z0-9_-]{1,32}$/.test(cleanId)) {
      onToast("Enter a valid numeric Host ID without spaces.");
      return;
    }
    try {
      localStorage.setItem("UDAN_LAST_HOST_ID", cleanId);
    } catch {
      // Ignore storage error
    }
    setSearchedHostId(cleanId);

    if (mode === "dashboard") {
      await runDashboardLookup(cleanId, false);
    } else {
      await runRecordsLookup(cleanId, selectedGid, false);
    }
  };

  const handleSwitchMode = (nextMode: CreatorHubMode) => {
    onModeChange(nextMode);
    const activeId = (searchedHostId || hostIdInput).trim();
    if (!activeId || !/^[a-zA-Z0-9_-]{1,32}$/.test(activeId)) return;

    if (nextMode === "dashboard") {
      if (!dashboardResult || dashboardResult.hostId.toLowerCase() !== activeId.toLowerCase()) {
        setSearchedHostId(activeId);
        void runDashboardLookup(activeId, false);
      }
    } else {
      if (
        !recordsResult ||
        recordsResult.hostId.toLowerCase() !== activeId.toLowerCase() ||
        recordsResult.selectedGid !== selectedGid
      ) {
        setSearchedHostId(activeId);
        void runRecordsLookup(activeId, selectedGid, false);
      }
    }
  };

  const handleSelectMonthGid = (nextGid: string) => {
    setSelectedGid(nextGid);
    const activeId = (searchedHostId || hostIdInput).trim();
    if (activeId && /^[a-zA-Z0-9_-]{1,32}$/.test(activeId)) {
      setSearchedHostId(activeId);
      void runRecordsLookup(activeId, nextGid, false);
    }
  };

  const handleRefreshActive = async () => {
    const activeId = (searchedHostId || hostIdInput).trim();
    if (mode === "dashboard") {
      if (!activeId) return;
      await runDashboardLookup(activeId, true);
      onToast("Creator Dashboard refreshed");
    } else {
      await loadTabs(true);
      if (activeId) {
        await runRecordsLookup(activeId, selectedGid, true);
        onToast("Previous Records refreshed");
      } else {
        onToast("Monthly list updated");
      }
    }
  };

  const handleDownloadStatementPdf = async (
    recordsToExport: CreatorMonthlyRecord[],
    periodLabel: string,
    exportKey: string
  ) => {
    if (!recordsResult || recordsToExport.length === 0) return;
    setPdfExportKey(exportKey);
    try {
      await downloadOfficialStatementPdf({
        agencyName: agencyName || "TEAM UDAN",
        agencyId: agencyId || "2931185",
        hostId: recordsResult.hostId,
        hostName: recordsResult.hostName || "Verified Creator",
        periodLabel,
        records: recordsToExport,
        logoUrl,
      });
      onToast(
        lang === "hinglish" || lang === "hi"
          ? "Official 3D PDF Statement (Muhar & Watermark ke saath) download ho gaya"
          : "Official 3D PDF Statement downloaded with Team Udan seal & watermark"
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Unable to generate PDF right now.");
    } finally {
      setPdfExportKey(null);
    }
  };

  const isBusy = mode === "dashboard" ? dashboardLoading : recordsLoading;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      role="dialog"
      aria-modal="true"
      aria-label={mode === "dashboard" ? "Creator Dashboard" : "Previous Records"}
      className="studio-light-canvas fixed inset-0 z-50 flex flex-col overflow-hidden text-stone-900 dark:text-stone-100"
    >
      {/* Compact Dedicated Full-Screen Top Bar */}
      <header className="shrink-0 border-b border-[#E5D7C4] bg-[#FFFDF9]/92 backdrop-blur-xl dark:border-white/10 dark:bg-[#16141A]/94">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to portal"
              className="btn-luxury-glass inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold text-stone-800 dark:text-stone-100"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Back</span>
            </button>

            <div className="min-w-0">
              <span className="brand-animated-text font-display block truncate text-base font-black tracking-tight uppercase sm:text-lg">
                {agencyName}
              </span>
            </div>
          </div>

          {/* Mode Switcher right inside top bar */}
          <div
            role="tablist"
            aria-label="Switch dashboard or records"
            className="inline-flex items-center rounded-xl border border-[#E2D3BE] bg-[#FAF4EC] p-1 dark:border-white/12 dark:bg-[#110F16]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "dashboard"}
              onClick={() => handleSwitchMode("dashboard")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all whitespace-nowrap ${
                mode === "dashboard"
                  ? "bg-gradient-to-r from-[#8E1E3B] to-[#B42A4E] text-white shadow-xs"
                  : "text-stone-700 hover:text-stone-950 dark:text-stone-300 dark:hover:text-white"
              }`}
            >
              <Gauge className="h-3.5 w-3.5" />
              <span>{copy.tabDashboard}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mode === "records"}
              onClick={() => handleSwitchMode("records")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all whitespace-nowrap ${
                mode === "records"
                  ? "bg-gradient-to-r from-[#A16E24] to-[#C8923E] text-white shadow-xs"
                  : "text-stone-700 hover:text-stone-950 dark:text-stone-300 dark:hover:text-white"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>{copy.tabRecords}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close view"
            className="btn-luxury-glass inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-stone-700 dark:text-stone-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Scrollable Main Full-Screen Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
          {/* Page Title + Host ID Search Bar */}
          <div className="champagne-glass rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="font-display text-xl font-black tracking-tight text-stone-950 dark:text-white sm:text-2xl">
                {mode === "dashboard" ? copy.tabDashboard : copy.tabRecords}
              </h1>
              {mode === "records" && availableTabs.length > 0 && (
                <span className="font-mono-tabular rounded-lg bg-amber-100/90 px-2.5 py-1 text-[11px] font-extrabold text-amber-900 dark:bg-amber-400/15 dark:text-amber-300">
                  Oct 2025 – Present · {availableTabs.length} Months
                </span>
              )}
            </div>

            <form onSubmit={handleSearchSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  value={hostIdInput}
                  onChange={(e) => setHostIdInput(e.target.value)}
                  placeholder={copy.placeholder}
                  aria-label="Host User ID"
                  maxLength={32}
                  className="font-mono-tabular h-12 w-full rounded-2xl border border-[#DFCEB8] bg-white py-2 pr-10 pl-11 text-sm font-semibold text-stone-950 shadow-xs transition-colors placeholder:font-sans placeholder:font-normal placeholder:text-stone-400 focus:border-[#9F1239] focus:outline-none dark:border-white/12 dark:bg-[#141219] dark:text-white dark:focus:border-amber-400"
                />
                {hostIdInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setHostIdInput("");
                      setSearchedHostId("");
                      setDashboardResult(null);
                      setRecordsResult(null);
                      setDashboardError("");
                      setRecordsError("");
                    }}
                    aria-label="Clear Host ID"
                    className="absolute top-1/2 right-3 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isBusy}
                  className="btn-shimmer btn-luxury-primary inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-6 text-sm font-extrabold text-white shadow-sm disabled:opacity-60 sm:flex-none whitespace-nowrap"
                >
                  {isBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  <span>{isBusy ? copy.searching : copy.searchBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleRefreshActive()}
                  disabled={isBusy || tabsLoading}
                  title="Refresh"
                  aria-label="Refresh data"
                  className="btn-luxury-glass inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-4 w-4 text-stone-700 dark:text-stone-200 ${
                      isBusy || tabsLoading ? "animate-spin" : ""
                    }`}
                  />
                </button>
              </div>
            </form>
          </div>

          {/* ===================== MODE 1: CREATOR DASHBOARD ===================== */}
          {mode === "dashboard" && (
            <div className="mt-6">
              {dashboardError && (
                <div className="rounded-2xl border border-rose-300/70 bg-rose-50/90 px-4 py-3 text-sm font-semibold text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/12 dark:text-rose-200">
                  {dashboardError}
                </div>
              )}

              {!dashboardResult && !dashboardLoading && !dashboardError && (
                <div className="champagne-glass rounded-3xl px-6 py-14 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8E1E3B] to-[#C8923E] text-white shadow-md">
                    <Gauge className="h-7 w-7" />
                  </div>
                  <h2 className="font-display mt-4 text-xl font-extrabold text-stone-950 dark:text-white">
                    {copy.emptyDashboardTitle}
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-stone-600 dark:text-stone-400">
                    {copy.emptyDashboardSub}
                  </p>
                </div>
              )}

              {dashboardLoading && (
                <div className="champagne-glass flex flex-col items-center justify-center gap-3 rounded-3xl py-16">
                  <Loader2 className="h-8 w-8 animate-spin text-[#9F1239] dark:text-amber-300" />
                  <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">
                    Loading live dashboard for ID {hostIdInput.trim()}...
                  </p>
                </div>
              )}

              {dashboardResult && !dashboardLoading && (
                <div className="space-y-5">
                  {!dashboardResult.found ? (
                    <div className="rounded-3xl border border-amber-300/70 bg-amber-50/90 p-7 text-center dark:border-amber-400/25 dark:bg-amber-400/10">
                      <p className="text-sm font-bold text-amber-950 dark:text-amber-200">
                        No active dashboard record found for Host ID {dashboardResult.hostId}.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleSwitchMode("records")}
                        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-amber-700"
                      >
                        <History className="h-3.5 w-3.5" />
                        <span>Check Previous Records</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Verified Host Identity Banner */}
                      <div className="champagne-glass flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5">
                        <div className="flex items-center gap-3.5">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8E1E3B] to-[#C8923E] text-white shadow-sm">
                            <UserCheck className="h-6 w-6" />
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="font-display text-lg font-extrabold text-stone-950 dark:text-white sm:text-xl">
                                {dashboardResult.hostName || "Verified Host"}
                              </h2>
                              {dashboardResult.tomorrowTask?.currentRank && (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-0.5 text-xs font-extrabold text-amber-800 dark:bg-amber-400/20 dark:text-amber-300">
                                  <Trophy className="h-3 w-3" />
                                  <span>Rank #{dashboardResult.tomorrowTask.currentRank}</span>
                                </span>
                              )}
                            </div>
                            <p className="font-mono-tabular mt-0.5 text-xs font-semibold text-stone-600 dark:text-stone-400">
                              Host ID: {dashboardResult.hostId}
                            </p>
                          </div>
                        </div>

                        <div className="text-left sm:text-right">
                          <p className="text-[11px] font-bold tracking-wide text-stone-500 uppercase dark:text-stone-400">
                            Last Updated
                          </p>
                          <p className="font-mono-tabular mt-0.5 text-xs font-bold text-stone-800 dark:text-stone-200">
                            {dashboardResult.tomorrowTask?.lastUpdate ||
                              dashboardResult.generatedAt}
                          </p>
                        </div>
                      </div>

                      {/* 2-Tab Inner Switcher: Tomorrow's Task / Current Month */}
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div
                          role="tablist"
                          aria-label="Creator dashboard tabs"
                          className="inline-flex rounded-xl border border-[#E5D7C4] bg-[#FBF6EE] p-1 dark:border-white/10 dark:bg-[#131118]"
                        >
                          <button
                            type="button"
                            role="tab"
                            aria-selected={dashboardSubTab === "tomorrow"}
                            onClick={() => setDashboardSubTab("tomorrow")}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-extrabold transition-colors whitespace-nowrap ${
                              dashboardSubTab === "tomorrow"
                                ? "bg-[#9F1239] text-white shadow-xs"
                                : "text-stone-700 hover:text-stone-950 dark:text-stone-300 dark:hover:text-white"
                            }`}
                          >
                            <Target className="h-3.5 w-3.5" />
                            <span>{copy.subTomorrow}</span>
                          </button>

                          <button
                            type="button"
                            role="tab"
                            aria-selected={dashboardSubTab === "current_month"}
                            onClick={() => setDashboardSubTab("current_month")}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-extrabold transition-colors whitespace-nowrap ${
                              dashboardSubTab === "current_month"
                                ? "bg-[#9F1239] text-white shadow-xs"
                                : "text-stone-700 hover:text-stone-950 dark:text-stone-300 dark:hover:text-white"
                            }`}
                          >
                            <TrendingUp className="h-3.5 w-3.5" />
                            <span>{copy.subCurrentMonth}</span>
                            {dashboardResult.currentMonth.length > 0 && (
                              <span className="font-mono-tabular rounded bg-white/20 px-1.5 py-0.5 text-[10px]">
                                {dashboardResult.currentMonth.length}
                              </span>
                            )}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSwitchMode("records")}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A16E24] transition-colors hover:text-[#7C4F10] dark:text-amber-300 dark:hover:text-amber-200"
                        >
                          <History className="h-3.5 w-3.5" />
                          <span>View Previous Records</span>
                        </button>
                      </div>

                      {/* TAB 1: TOMORROW'S TASK */}
                      {dashboardSubTab === "tomorrow" && (
                        <div>
                          {dashboardResult.tomorrowTask ? (
                            <div className="space-y-4">
                              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <div className="rounded-2xl border-2 border-[#D4A85B]/75 bg-gradient-to-br from-[#FFFDF7] to-[#FAF0DC] p-5 dark:border-amber-400/35 dark:from-[#231D27] dark:to-[#292023]">
                                  <div className="flex items-center justify-between text-xs font-bold text-[#9F1239] uppercase dark:text-amber-300">
                                    <span>Tomorrow Task</span>
                                    <Sparkles className="h-4 w-4" />
                                  </div>
                                  <div className="font-mono-tabular mt-2 text-2xl font-black text-stone-950 dark:text-white sm:text-3xl">
                                    {dashboardResult.tomorrowTask.tomorrowTask}
                                  </div>
                                  {dashboardResult.tomorrowTask.taskDate && (
                                    <p className="font-mono-tabular mt-1.5 text-xs font-semibold text-stone-600 dark:text-stone-400">
                                      Date: {dashboardResult.tomorrowTask.taskDate}
                                    </p>
                                  )}
                                </div>

                                <div className="rounded-2xl border border-[#E8DAC6] bg-white/95 p-5 dark:border-white/10 dark:bg-[#1B1822]">
                                  <div className="flex items-center justify-between text-xs font-bold text-stone-500 uppercase dark:text-stone-400">
                                    <span>Task Duration</span>
                                    <Clock className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                                  </div>
                                  <div className="font-mono-tabular mt-2 text-2xl font-black text-stone-950 dark:text-white sm:text-3xl">
                                    {dashboardResult.tomorrowTask.taskHour}
                                  </div>
                                  <p className="mt-1.5 text-xs font-medium text-stone-500 dark:text-stone-400">
                                    Required Task / Hour
                                  </p>
                                </div>

                                <div className="rounded-2xl border border-[#E8DAC6] bg-white/95 p-5 dark:border-white/10 dark:bg-[#1B1822]">
                                  <div className="flex items-center justify-between text-xs font-bold text-stone-500 uppercase dark:text-stone-400">
                                    <span>For Next Task</span>
                                    <Target className="h-4 w-4 text-[#9F1239] dark:text-rose-400" />
                                  </div>
                                  <div className="font-mono-tabular mt-2 text-2xl font-black text-[#9F1239] dark:text-rose-400 sm:text-3xl">
                                    {formatIndianNumber(dashboardResult.tomorrowTask.forNextTask)}
                                  </div>
                                  <p className="mt-1.5 text-xs font-medium text-stone-500 dark:text-stone-400">
                                    Points needed for next tier
                                  </p>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <div className="rounded-2xl border border-[#EAE0D2] bg-white/90 p-4 dark:border-white/8 dark:bg-[#1A1721]">
                                  <div className="flex items-center gap-2 text-xs font-bold text-stone-500 dark:text-stone-400">
                                    <Gift className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                                    <span>Last 6 Day Gifting</span>
                                  </div>
                                  <div className="font-mono-tabular mt-1.5 text-xl font-extrabold text-stone-950 dark:text-white">
                                    {formatIndianNumber(
                                      dashboardResult.tomorrowTask.last6DayGifting
                                    )}
                                  </div>
                                </div>

                                <div className="rounded-2xl border border-[#EAE0D2] bg-white/90 p-4 dark:border-white/8 dark:bg-[#1A1721]">
                                  <div className="flex items-center gap-2 text-xs font-bold text-stone-500 dark:text-stone-400">
                                    <Clock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                                    <span>Last 6 Day Live Time</span>
                                  </div>
                                  <div className="font-mono-tabular mt-1.5 text-xl font-extrabold text-stone-950 dark:text-white">
                                    {dashboardResult.tomorrowTask.last6DayLiveTime}
                                  </div>
                                </div>

                                <div className="rounded-2xl border border-[#EAE0D2] bg-white/90 p-4 dark:border-white/8 dark:bg-[#1A1721]">
                                  <div className="flex items-center gap-2 text-xs font-bold text-stone-500 dark:text-stone-400">
                                    <Trophy className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                                    <span>Current Rank</span>
                                  </div>
                                  <div className="font-mono-tabular mt-1.5 text-xl font-extrabold text-amber-700 dark:text-amber-300">
                                    {dashboardResult.tomorrowTask.currentRank
                                      ? `#${dashboardResult.tomorrowTask.currentRank}`
                                      : "Ranked"}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="champagne-glass rounded-2xl p-8 text-center">
                              <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">
                                Tomorrow&apos;s task is not available yet for Host ID{" "}
                                {dashboardResult.hostId}.
                              </p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* TAB 2: CURRENT MONTH */}
                      {dashboardSubTab === "current_month" && (
                        <div className="space-y-4">
                          {dashboardResult.currentMonth.length > 0 ? (
                            dashboardResult.currentMonth.map((rec, idx) => (
                              <MonthlyStatementCard
                                key={`${rec.month}-${rec.userId}-${idx}`}
                                record={rec}
                                showDiamondMilestones
                              />
                            ))
                          ) : (
                            <div className="champagne-glass rounded-2xl p-8 text-center">
                              <p className="text-sm font-bold text-stone-800 dark:text-stone-200">
                                Current month data is not published yet for Host ID{" "}
                                {dashboardResult.hostId}.
                              </p>
                              <button
                                type="button"
                                onClick={() => handleSwitchMode("records")}
                                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#A16E24] to-[#C8923E] px-4 py-2 text-xs font-extrabold text-white shadow-xs"
                              >
                                <History className="h-3.5 w-3.5" />
                                <span>Open Previous Records</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ===================== MODE 2: PREVIOUS RECORDS ===================== */}
          {mode === "records" && (
            <div className="mt-6 space-y-5">
              {/* Month Filter Selector */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-bold text-stone-600 dark:text-stone-300">
                  <Calendar className="h-4 w-4 text-[#A16E24] dark:text-amber-300" />
                  <span>Select Month</span>
                </div>

                <div>
                  <label htmlFor="previousRecordMonthSelect" className="sr-only">
                    Filter by month
                  </label>
                  <select
                    id="previousRecordMonthSelect"
                    value={selectedGid}
                    onChange={(e) => handleSelectMonthGid(e.target.value)}
                    className="h-10 rounded-xl border border-[#DFCEB8] bg-white px-3.5 text-xs font-bold text-stone-900 focus:border-[#9F1239] focus:outline-none dark:border-white/12 dark:bg-[#141219] dark:text-white"
                  >
                    <option value="all">{copy.allMonths}</option>
                    {availableTabs.map((tab) => (
                      <option key={tab.gid} value={tab.gid}>
                        {tab.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {recordsError && (
                <div className="rounded-2xl border border-rose-300/70 bg-rose-50/90 px-4 py-3 text-sm font-semibold text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/12 dark:text-rose-200">
                  {recordsError}
                </div>
              )}

              {!recordsResult && !recordsLoading && !recordsError && (
                <div className="champagne-glass rounded-3xl px-6 py-14 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#A16E24] to-[#C8923E] text-white shadow-md">
                    <History className="h-7 w-7" />
                  </div>
                  <h2 className="font-display mt-4 text-xl font-extrabold text-stone-950 dark:text-white">
                    {copy.emptyRecordsTitle}
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-stone-600 dark:text-stone-400">
                    {copy.emptyRecordsSub}
                  </p>
                </div>
              )}

              {recordsLoading && (
                <div className="champagne-glass flex flex-col items-center justify-center gap-3 rounded-3xl py-16">
                  <Loader2 className="h-8 w-8 animate-spin text-[#A16E24] dark:text-amber-300" />
                  <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">
                    Loading earning records for ID {hostIdInput.trim()}...
                  </p>
                </div>
              )}

              {recordsResult && !recordsLoading && (
                <div className="space-y-5">
                  {!recordsResult.found ? (
                    <div className="rounded-3xl border border-amber-300/70 bg-amber-50/90 p-7 text-center dark:border-amber-400/25 dark:bg-amber-400/10">
                      <p className="text-sm font-bold text-amber-950 dark:text-amber-200">
                        {recordsResult.message ||
                          `No monthly earning records found for Host ID ${recordsResult.hostId}.`}
                      </p>
                      {selectedGid !== "all" && (
                        <button
                          type="button"
                          onClick={() => handleSelectMonthGid("all")}
                          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-amber-700"
                        >
                          <span>Search All Months</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Cumulative Summary Strip + Official 3D PDF Download Bar */}
                      <div className="champagne-glass rounded-3xl p-5">
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                          <div>
                            <p className="text-[11px] font-bold text-stone-500 uppercase dark:text-stone-400">
                              Creator
                            </p>
                            <p className="font-display mt-1 truncate text-base font-extrabold text-stone-950 dark:text-white">
                              {recordsResult.hostName}
                            </p>
                            <p className="font-mono-tabular text-xs font-semibold text-stone-500 dark:text-stone-400">
                              ID {recordsResult.hostId}
                            </p>
                          </div>

                          <div>
                            <p className="text-[11px] font-bold text-stone-500 uppercase dark:text-stone-400">
                              Total Earned
                            </p>
                            <p className="font-mono-tabular mt-1 flex items-center text-lg font-black text-emerald-700 dark:text-emerald-400 sm:text-xl">
                              <IndianRupee className="mr-0.5 h-4 w-4 shrink-0" />
                              <span>{formatIndianNumber(recordsResult.summary.totalInrNumeric)}</span>
                            </p>
                          </div>

                          <div>
                            <p className="text-[11px] font-bold text-stone-500 uppercase dark:text-stone-400">
                              Total Points
                            </p>
                            <p className="font-mono-tabular mt-1 text-lg font-black text-stone-950 dark:text-white sm:text-xl">
                              {formatIndianNumber(recordsResult.summary.totalPointsNumeric)}
                            </p>
                          </div>

                          <div>
                            <p className="text-[11px] font-bold text-stone-500 uppercase dark:text-stone-400">
                              Months Found
                            </p>
                            <p className="font-mono-tabular mt-1 text-lg font-black text-[#9F1239] dark:text-amber-300 sm:text-xl">
                              {recordsResult.summary.monthsCount}{" "}
                              {recordsResult.summary.monthsCount === 1 ? "Month" : "Months"}
                            </p>
                          </div>
                        </div>

                        {/* Official 3D PDF Statement Download Bar */}
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFE3D2] pt-4 dark:border-white/10">
                          <div className="flex items-center gap-2 text-xs font-bold text-stone-700 dark:text-stone-300">
                            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            <span>
                              {lang === "hinglish" || lang === "hi"
                                ? "Official 3D PDF Statement · TEAM UDAN Muhar & Watermark ke saath"
                                : "Official 3D PDF Statement · Includes TEAM UDAN Seal & Watermark"}
                            </span>
                          </div>

                          <button
                            type="button"
                            disabled={pdfExportKey !== null}
                            onClick={() => {
                              const activeTabObj = availableTabs.find(
                                (t) => t.gid === selectedGid
                              );
                              const periodLabel =
                                selectedGid === "all"
                                  ? `All Months (${recordsResult.records.length})`
                                  : activeTabObj?.label ||
                                    recordsResult.records[0]?.month ||
                                    "Monthly Statement";
                              void handleDownloadStatementPdf(
                                recordsResult.records,
                                periodLabel,
                                "all"
                              );
                            }}
                            className="btn-shimmer btn-training-animated inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold shadow-sm transition-transform hover:-translate-y-0.5 active:scale-95 disabled:opacity-60 whitespace-nowrap"
                          >
                            {pdfExportKey === "all" ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <FileDown className="h-4 w-4" />
                            )}
                            <span>
                              {pdfExportKey === "all"
                                ? "Generating 3D PDF..."
                                : "Download Official 3D PDF"}
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* Month-by-Month Statement Cards */}
                      <div className="space-y-4">
                        {recordsResult.records.map((rec, idx) => {
                          const rowKey = `${rec.gid || rec.month}-${rec.userId}-${idx}`;
                          return (
                            <MonthlyStatementCard
                              key={rowKey}
                              record={rec}
                              downloadingPdf={pdfExportKey === rowKey}
                              onDownloadPdf={() =>
                                void handleDownloadStatementPdf(
                                  [rec],
                                  rec.month || rec.tabName || "Monthly Statement",
                                  rowKey
                                )
                              }
                            />
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
