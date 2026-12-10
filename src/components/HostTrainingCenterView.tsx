import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Calculator,
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  Gauge,
  Gift,
  GraduationCap,
  History,
  MessageCircle,
  Mic,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  SunMedium,
  Target,
  Trophy,
  Wifi,
  X,
  XCircle,
} from "lucide-react";
import type { LanguageCode, NocPolicyTier } from "../types/portal";

type TrainingTabId =
  | "quickstart"
  | "tasks"
  | "growth"
  | "studio"
  | "safety"
  | "payouts";

type AcademyLang = "en" | "hinglish";

interface HostTrainingCenterViewProps {
  agencyName: string;
  agencyId: string;
  lang: LanguageCode;
  nocPolicy: NocPolicyTier[];
  onCopyAgencyId: () => void;
  onOpenDashboard: () => void;
  onOpenRecords: () => void;
  onClose: () => void;
}

interface TaskTierItem {
  tier: Record<AcademyLang, string>;
  hourlyTask: string;
  duration: Record<AcademyLang, string>;
  giftingRange: string;
  highlight: boolean;
  tip: Record<AcademyLang, string>;
}

const TASK_TIERS: TaskTierItem[] = [
  {
    tier: { en: "Starter", hinglish: "Starter Host" },
    hourlyTask: "1,000 / Hour",
    duration: { en: "1 HOUR / Day", hinglish: "1 GHANTA / Din" },
    giftingRange: "1,00,000+ (6-Day)",
    highlight: false,
    tip: {
      en: "Perfect entry milestone for new hosts building consistent daily room traffic.",
      hinglish: "Naye hosts ke liye best shuruat — roz fix time par live aakar apni audience banayein.",
    },
  },
  {
    tier: { en: "Active Host", hinglish: "Active Host" },
    hourlyTask: "3,000 / Hour",
    duration: { en: "2 HOURS / Day", hinglish: "2 GHANTE / Din" },
    giftingRange: "2,00,000+ (6-Day)",
    highlight: false,
    tip: {
      en: "Maintain steady evening slots & greet every visitor within 5 seconds.",
      hinglish: "Roz shaam ka fix slot rakhein aur har naye viewer ko 5 second ke andar naam se welcome karein.",
    },
  },
  {
    tier: { en: "Rising Star", hinglish: "Rising Star" },
    hourlyTask: "5,000 / Hour",
    duration: { en: "2 HOURS / Day", hinglish: "2 GHANTE / Din" },
    giftingRange: "4,00,000+ (6-Day)",
    highlight: false,
    tip: {
      en: "Start joining 5-minute agency PK battles to double viewer gift momentum.",
      hinglish: "5-minute agency PK battles khelna start karein — isse room me gift momentum double ho jata hai.",
    },
  },
  {
    tier: { en: "Pro Creator", hinglish: "Pro Creator" },
    hourlyTask: "9,000 / Hour",
    duration: { en: "3 HOURS / Day", hinglish: "3 GHANTE / Din" },
    giftingRange: "9,00,000+ (6-Day)",
    highlight: true,
    tip: {
      en: "High-retention tier with top-room discovery boost and weekly agency focus.",
      hinglish: "High-earning level — top room visibility aur regular supporters se tez gifting milti hai.",
    },
  },
  {
    tier: { en: "Royal Elite", hinglish: "Royal Elite" },
    hourlyTask: "12,000 / Hour",
    duration: { en: "3 HOURS / Day", hinglish: "3 GHANTE / Din" },
    giftingRange: "12,00,000+ (6-Day)",
    highlight: true,
    tip: {
      en: "Top agency rank tier — maximize peak-hour PKs, Guardians & VIP repeat gifters.",
      hinglish: "Agency ka sabse bada task tier — peak hours me PK, Guardians aur VIP gifters par focus karein.",
    },
  },
];

const PRE_LIVE_CHECKLIST = [
  {
    id: "light",
    icon: SunMedium,
    title: {
      en: "Soft Front Lighting (No Backlight)",
      hinglish: "Saamne Se Soft Light (Backlight Mat Rakhein)",
    },
    detail: {
      en: "Place your ring light slightly above eye level at 45° to avoid harsh glare on glasses.",
      hinglish: "Ring light ko aankhon se thoda upar 45° angle par rakhein taaki chehra saaf aur bright dikhe.",
    },
  },
  {
    id: "camera",
    icon: Camera,
    title: {
      en: "Clean Vertical Eye-Level Frame",
      hinglish: "Saaf Background aur Eye-Level Camera",
    },
    detail: {
      en: "Keep camera steady on a tripod at eye height with tidy warm background behind you.",
      hinglish: "Phone ko tripod par eye-level rakhein aur peeche ka background bilkul neat aur clean rakhein.",
    },
  },
  {
    id: "audio",
    icon: Mic,
    title: {
      en: "Clear Voice & Low Echo",
      hinglish: "Saaf Aawaz aur Kam Shor",
    },
    detail: {
      en: "Test microphone clarity and lower fan/street noise; keep background music at 15% volume.",
      hinglish: "Mic check karein, fan ya bahar ka shor kam rakhein, aur soft music sirf 15% volume par chalayein.",
    },
  },
  {
    id: "network",
    icon: Wifi,
    title: {
      en: "Stable Wi-Fi / 5G Connection",
      hinglish: "Fast aur Stable Wi-Fi / 5G Net",
    },
    detail: {
      en: "Avoid packet drops during PK countdowns; close heavy downloads before going live.",
      hinglish: "Live ya PK ke time network freeze na ho isliye strong Wi-Fi/5G use karein aur background apps band karein.",
    },
  },
  {
    id: "goal",
    icon: Target,
    title: {
      en: "Today's Room Goal Set",
      hinglish: "Aaj Ka Task Target Check Karein",
    },
    detail: {
      en: "Know your exact Tomorrow Task target and 'For Next Task' points from Creator Dashboard.",
      hinglish: "Live aane se pehle Creator Dashboard me apna Tomorrow Task aur Next Task target dekh lein.",
    },
  },
  {
    id: "energy",
    icon: Flame,
    title: {
      en: "Peak Slot & High-Energy Intro",
      hinglish: "Peak Time Slot aur Full Energy",
    },
    detail: {
      en: "Go live on a fixed daily schedule (best gifting hours: 8:00 PM – 11:30 PM IST).",
      hinglish: "Roz ek hi fix time par live aayein (sabse zyada gifting shaam 8:00 PM – 11:30 PM IST me hoti hai).",
    },
  },
];

const SAFE_DOS: Record<AcademyLang, string[]> = {
  en: [
    "Keep your face clearly visible and stay actively engaged throughout your task live hours.",
    "Greet new viewers by name immediately and keep conversation polite, cheerful, and fun.",
    "Join scheduled PK battles and co-host sessions to unlock room visibility multipliers.",
    "Check Creator Dashboard daily to track your 6-day gifting progress and next task target.",
    "Wear neat, camera-friendly outfits with clean framing and respectful broadcast conduct.",
  ],
  hinglish: [
    "Task hours ke dauran apna chehra camera par saaf rakhein aur viewers se continuously baat karte rahein.",
    "Room me aane wale har naye viewer ka naam lekar welcome karein aur smile ke saath polite baat karein.",
    "Scheduled PK battles aur co-host live join karein taaki aapke room ki visibility aur reach double ho.",
    "Roz Creator Dashboard check karein taaki aapko 6-day gifting aur agle task ka exact target pata rahe.",
    "Neat, decent aur camera-friendly outfit pehnein aur hamesha respectful broadcast mahol banayein.",
  ],
};

const STRICT_DONTS: Record<AcademyLang, string[]> = {
  en: [
    "Never show minors/children on stream or allow anyone underage to operate your live room.",
    "Never leave a blank screen, ceiling view, static photo, or sleep during active Solo Live.",
    "Never share personal phone numbers, WhatsApp, UPI, or third-party app links on live chat.",
    "Never use abusive language, provocative clothing, or copyright-violating unsafe content.",
    "Never run fake/multiple agency accounts — violations lead to instant point freeze or ban.",
  ],
  hinglish: [
    "Live stream par kabhi bhi chhote bacchon (minors) ko na dikhayein aur na unhe live chalane dein.",
    "Solo Live ke time blank screen, pankha/chhat (ceiling), static photo ya sote hue live kabhi na chhodein.",
    "Live chat ya bio me apna personal phone number, WhatsApp, UPI ya kisi third-party app ka link mat share karein.",
    "Gaali-galoch, inappropriate kapde, ya kisi bhi rule-breaking content ka use bilkul mat karein.",
    "Fake ya multiple agency IDs kabhi mat chalayein — rule todne par points freeze ya ID permanent ban ho sakti hai.",
  ],
};

const TRAINING_TABS: {
  id: TrainingTabId;
  label: Record<AcademyLang, string>;
  icon: typeof BookOpen;
}[] = [
  {
    id: "quickstart",
    label: { en: "Quick Start", hinglish: "Shuruat Guide" },
    icon: BookOpen,
  },
  {
    id: "tasks",
    label: { en: "Tasks & Calculator", hinglish: "Task & Calculator" },
    icon: Calculator,
  },
  {
    id: "growth",
    label: { en: "PK & Gift Growth", hinglish: "PK & Gift Tips" },
    icon: Flame,
  },
  {
    id: "studio",
    label: { en: "Studio & Checklist", hinglish: "Studio Checklist" },
    icon: Camera,
  },
  {
    id: "safety",
    label: { en: "Rules & Safety", hinglish: "Rules & Anti-Ban" },
    icon: ShieldAlert,
  },
  {
    id: "payouts",
    label: { en: "Payouts & NOC", hinglish: "Income & NOC" },
    icon: Award,
  },
];

function formatInr(val: number): string {
  return `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(
    Math.max(0, Math.round(val))
  )}`;
}

function formatNum(val: number): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(
    Math.max(0, Math.round(val))
  );
}

export function HostTrainingCenterView({
  agencyName,
  agencyId,
  lang,
  nocPolicy,
  onCopyAgencyId,
  onOpenDashboard,
  onOpenRecords,
  onClose,
}: HostTrainingCenterViewProps) {
  const [viewLang, setViewLang] = useState<AcademyLang>(
    lang === "hinglish" || lang === "hi" ? "hinglish" : "en"
  );
  const [activeTab, setActiveTab] = useState<TrainingTabId>("quickstart");
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [calcPoints, setCalcPoints] = useState<number>(1500000);
  const [calcRateInr, setCalcRateInr] = useState<number>(85);

  useEffect(() => {
    setViewLang(lang === "hinglish" || lang === "hi" ? "hinglish" : "en");
  }, [lang]);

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

  const checklistProgress = useMemo(() => {
    const done = PRE_LIVE_CHECKLIST.filter((i) => checkedItems[i.id]).length;
    return { done, total: PRE_LIVE_CHECKLIST.length };
  }, [checkedItems]);

  const estimatedUsd = calcPoints / 10000;
  const estimatedInr = estimatedUsd * calcRateInr;
  const isHg = viewLang === "hinglish";

  const toggleCheck = (id: string) => {
    setCheckedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 14 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      role="dialog"
      aria-modal="true"
      aria-label="Host Training Center"
      className="studio-light-canvas fixed inset-0 z-50 flex flex-col overflow-hidden text-stone-900 dark:text-stone-100"
    >
      {/* Compact Sticky Top Bar with Direct EN / Hinglish Toggle */}
      <header className="shrink-0 border-b border-[#E5D7C4] bg-[#FFFDF9]/94 backdrop-blur-xl dark:border-white/10 dark:bg-[#16141A]/94">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to portal"
              className="btn-luxury-glass inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold text-stone-800 dark:text-stone-100"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">{isHg ? "Wapas" : "Back"}</span>
            </button>

            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-teal-700 to-[#C8923E] text-white shadow-xs">
                <GraduationCap className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <span className="brand-animated-text font-display block truncate text-sm font-black tracking-tight uppercase sm:text-lg">
                  {agencyName} Academy
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Instant EN / Hinglish Language Switcher */}
            <div
              role="group"
              aria-label="Training language"
              className="inline-flex items-center rounded-xl border border-[#E5D7C4] bg-[#FAF4EC] p-0.5 dark:border-white/12 dark:bg-[#121017]"
            >
              <button
                type="button"
                onClick={() => setViewLang("en")}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition-colors ${
                  viewLang === "en"
                    ? "bg-teal-700 text-white shadow-xs"
                    : "text-stone-600 hover:text-stone-950 dark:text-stone-400 dark:hover:text-white"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setViewLang("hinglish")}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition-colors ${
                  viewLang === "hinglish"
                    ? "bg-teal-700 text-white shadow-xs"
                    : "text-stone-600 hover:text-stone-950 dark:text-stone-400 dark:hover:text-white"
                }`}
              >
                Hinglish
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenDashboard}
              className="btn-luxury-glass hidden h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-stone-800 md:inline-flex dark:text-stone-100"
            >
              <Gauge className="h-3.5 w-3.5 text-[#9F1239] dark:text-rose-400" />
              <span>Dashboard</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Host Training Center"
              className="btn-luxury-glass inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-stone-700 dark:text-stone-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Academy Workspace */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
          {/* Hero Academy Banner */}
          <div className="relative overflow-hidden rounded-3xl border border-[#DFCEB8] bg-gradient-to-br from-[#0F3D3E] via-[#134E4A] to-[#231924] p-6 text-white shadow-[0_24px_54px_-22px_rgba(15,61,62,0.55)] sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-16 h-60 w-60 rounded-full bg-amber-400/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-rose-500/20 blur-3xl"
            />

            <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/35 bg-white/10 px-3 py-1 text-[11px] font-extrabold tracking-wider text-amber-200 uppercase backdrop-blur-md">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {isHg
                      ? "Complete Host Guide · Beginner Se Royal Elite Tak"
                      : "Complete Host Playbook · Beginner to Royal Elite"}
                  </span>
                </div>
                <h1 className="font-display mt-3 text-2xl font-black tracking-tight sm:text-4xl">
                  {isHg
                    ? "Host Training aur Pro Growth Center"
                    : "Host Training & Pro Growth Center"}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-teal-50/85 sm:text-base">
                  {isHg
                    ? "Agency joining se lekar 12,000/Hour task, PK battle strategy, studio lighting setup, anti-ban rules aur NOC policy tak sab kuch aasaan Hinglish me."
                    : "Everything you need to grow from day one to top-agency rank: hourly task tiers, PK multipliers, studio setup, safety rules, and payout clarity."}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onCopyAgencyId}
                  className="btn-shimmer font-mono-tabular inline-flex items-center gap-2 rounded-xl border border-amber-300/50 bg-amber-400 px-4 py-2.5 text-xs font-black text-stone-950 shadow-md transition-transform hover:-translate-y-0.5 active:scale-95"
                >
                  <span>Agency ID: {agencyId}</span>
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Module Tabs */}
          <div
            role="tablist"
            aria-label="Training modules"
            className="mt-6 flex gap-2 overflow-x-auto pb-2"
          >
            {TRAINING_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all whitespace-nowrap ${
                    active
                      ? "bg-gradient-to-r from-teal-700 to-emerald-700 text-white shadow-sm"
                      : "border border-[#E5D7C4] bg-white/90 text-stone-700 hover:border-teal-500/50 hover:text-stone-950 dark:border-white/10 dark:bg-[#1A1721] dark:text-stone-300 dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label[viewLang]}</span>
                </button>
              );
            })}
          </div>

          {/* Module Panels */}
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeTab}-${viewLang}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="mt-5"
            >
              {/* TAB 1: QUICK START */}
              {activeTab === "quickstart" && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {[
                      {
                        step: "01",
                        title: isHg ? "Apni Host Profile Verify Karein" : "Verify Your Host Profile",
                        desc: isHg
                          ? "Poppo Live app me face authentication complete karein, apni bright aur clear photo lagayein aur achha sa welcoming bio likhein."
                          : "Complete live face authentication inside Poppo Live, upload a bright, clear portrait photo, and write a welcoming bio.",
                        badge: isHg ? "Day 1" : "Day 1",
                      },
                      {
                        step: "02",
                        title: isHg ? `Agency ID ${agencyId} Bind Karein` : `Bind Agency ID ${agencyId}`,
                        desc: isHg
                          ? `Poppo Live open karein → Profile → My Agency → ${agencyId} enter karein → Join par tap karein. Approve hote hi daily task aur support shuru ho jayega.`
                          : `Open Poppo Live → Profile → My Agency → Enter ${agencyId} → Tap Join. Approval activates your daily tasks and payout support.`,
                        badge: isHg ? "Zaroori" : "Required",
                      },
                      {
                        step: "03",
                        title: isHg ? "Roz Apna Daily Live Hour Pura Karein" : "Complete Daily Live Hours",
                        desc: isHg
                          ? "Roz ek fix time par live aayein. Aapki pichle 6 din ki gifting ke hisaab se aapka hourly task slab apne aap upgrade hota rehta hai."
                          : "Stream consistently at the same time daily. Your last 6 days of gifting unlock higher hourly task slabs automatically.",
                        badge: isHg ? "Daily" : "Daily",
                      },
                    ].map((card) => (
                      <div
                        key={card.step}
                        className="champagne-glass flex flex-col justify-between rounded-2xl p-5"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="font-mono-tabular flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700/12 text-sm font-black text-teal-800 dark:bg-teal-400/15 dark:text-teal-300">
                              {card.step}
                            </span>
                            <span className="rounded-lg bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900 uppercase dark:bg-amber-400/15 dark:text-amber-300">
                              {card.badge}
                            </span>
                          </div>
                          <h2 className="font-display mt-4 text-lg font-extrabold text-stone-950 dark:text-white">
                            {card.title}
                          </h2>
                          <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                            {card.desc}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Solo vs Party Room Pro Comparison */}
                  <div className="champagne-glass rounded-3xl p-6">
                    <h3 className="font-display text-lg font-extrabold text-stone-950 dark:text-white">
                      {isHg
                        ? "Solo Live vs Party Room — Pehle Kis Par Focus Karein?"
                        : "Solo Live vs Party Room — Where to Focus First?"}
                    </h3>
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="rounded-2xl border border-teal-200/80 bg-teal-50/70 p-4 dark:border-teal-400/20 dark:bg-teal-500/8">
                        <div className="flex items-center gap-2 text-sm font-extrabold text-teal-900 dark:text-teal-300">
                          <Radio className="h-4 w-4" />
                          <span>
                            {isHg ? "Solo Video Live (Sabse Zaroori)" : "Solo Video Live (Task Priority)"}
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-stone-700 dark:text-stone-300">
                          {isHg
                            ? "Apne daily hourly task hours hamesha Solo Video Live me clear face ke saath complete karein. Solo live se loyal personal gifters bante hain aur PK invites jaldi aate hain."
                            : "Always complete your daily hourly task hours in Solo Video Live with clear face visibility. Solo live builds loyal personal gifters and unlocks faster PK invitations."}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 dark:border-amber-400/20 dark:bg-amber-500/8">
                        <div className="flex items-center gap-2 text-sm font-extrabold text-amber-900 dark:text-amber-300">
                          <Trophy className="h-4 w-4" />
                          <span>
                            {isHg
                              ? "Multi-Seat Party Room (Extra Bonus)"
                              : "Multi-Seat Party Room (Community Boost)"}
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-stone-700 dark:text-stone-300">
                          {isHg
                            ? "Solo task pura karne ke baad Party Room me doston ke saath co-host karein, interactive room games khelein aur extra Game Tips + Guardian bonus earn karein."
                            : "Use Party Rooms after finishing solo hours to co-host with friends, play interactive room games, and earn extra Game Tips + Guardian bonuses."}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: TASKS & INTERACTIVE EARNING CALCULATOR */}
              {activeTab === "tasks" && (
                <div className="space-y-6">
                  {/* Hourly Task Ladder */}
                  <div className="champagne-glass rounded-3xl p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-xl font-extrabold text-stone-950 dark:text-white">
                          {isHg
                            ? "Tomorrow Task aur Hourly Reward Ladder"
                            : "Tomorrow Task & Hourly Reward Ladder"}
                        </h2>
                        <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
                          {isHg
                            ? "Aapki pichle 6 din (Last 6-Day Gifting) ke hisaab se aapka hourly task level automatic badhta hai."
                            : "Your hourly task slab upgrades automatically based on your rolling Last 6-Day Gifting."}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenDashboard}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#9F1239] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#881337]"
                      >
                        <Gauge className="h-3.5 w-3.5" />
                        <span>{isHg ? "Apna Task Dekhein" : "Check My Task"}</span>
                      </button>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                      {TASK_TIERS.map((row) => (
                        <div
                          key={row.hourlyTask}
                          className={`flex flex-col justify-between rounded-2xl border p-4 ${
                            row.highlight
                              ? "border-[#D4A85B] bg-gradient-to-b from-[#FFFDF7] to-[#FAF0DC] dark:border-amber-400/40 dark:from-[#231D27] dark:to-[#292023]"
                              : "border-[#EAE0D2] bg-white/90 dark:border-white/10 dark:bg-[#1A1721]"
                          }`}
                        >
                          <div>
                            <span className="text-[11px] font-extrabold tracking-wider text-teal-700 uppercase dark:text-teal-300">
                              {row.tier[viewLang]}
                            </span>
                            <div className="font-mono-tabular mt-1.5 text-lg font-black text-stone-950 dark:text-white">
                              {row.hourlyTask}
                            </div>
                            <div className="font-mono-tabular mt-1 inline-flex items-center gap-1 text-xs font-bold text-[#9F1239] dark:text-rose-400">
                              <Clock className="h-3 w-3" />
                              <span>{row.duration[viewLang]}</span>
                            </div>
                            <p className="font-mono-tabular mt-2 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                              Target: {row.giftingRange}
                            </p>
                          </div>
                          <p className="mt-3 border-t border-[#EFE3D2] pt-2.5 text-[11px] leading-relaxed text-stone-600 dark:border-white/8 dark:text-stone-400">
                            {row.tip[viewLang]}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Interactive Points-to-INR Earning Estimator */}
                  <div className="champagne-glass rounded-3xl p-5 sm:p-6">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white">
                        <Calculator className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-display text-lg font-extrabold text-stone-950 dark:text-white">
                          {isHg
                            ? "Host Kamai Calculator (10,000 Points = $1)"
                            : "Host Earnings Estimator (10,000 Points = $1)"}
                        </h3>
                        <p className="text-xs text-stone-600 dark:text-stone-400">
                          {isHg
                            ? "Slider ghumakar check karein ki aapke mahine ke points ka USD aur INR kitna banega."
                            : "Slide your monthly points target to estimate your USD & INR payout."}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
                      <div className="space-y-4 lg:col-span-7">
                        <div>
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-stone-600 dark:text-stone-300">
                              {isHg ? "Mahine Ke Total Points" : "Monthly Total Points"}
                            </span>
                            <span className="font-mono-tabular text-sm font-black text-[#9F1239] dark:text-amber-300">
                              {formatNum(calcPoints)} Pts
                            </span>
                          </div>
                          <input
                            type="range"
                            min={100000}
                            max={20000000}
                            step={100000}
                            value={calcPoints}
                            onChange={(e) => setCalcPoints(Number(e.target.value))}
                            className="mt-2 h-2 w-full cursor-pointer accent-teal-600"
                          />
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {[500000, 1500000, 4500000, 10000000, 18000000].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setCalcPoints(preset)}
                                className={`font-mono-tabular rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                  calcPoints === preset
                                    ? "bg-teal-700 text-white"
                                    : "border border-[#E5D7C4] bg-white text-stone-700 hover:bg-teal-50 dark:border-white/10 dark:bg-[#141219] dark:text-stone-300"
                                }`}
                              >
                                {preset >= 1000000
                                  ? `${(preset / 1000000).toFixed(1).replace(/\.0$/, "")}M`
                                  : `${preset / 1000}K`}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-stone-600 dark:text-stone-300">
                              {isHg ? "Approx. Dollar (USD → INR) Rate" : "Approx. USD → INR Rate"}
                            </span>
                            <span className="font-mono-tabular text-stone-900 dark:text-white">
                              ₹{calcRateInr} / $1
                            </span>
                          </div>
                          <input
                            type="range"
                            min={80}
                            max={96}
                            step={1}
                            value={calcRateInr}
                            onChange={(e) => setCalcRateInr(Number(e.target.value))}
                            className="mt-1.5 h-2 w-full cursor-pointer accent-amber-600"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 lg:col-span-5">
                        <div className="flex flex-col justify-center rounded-2xl border border-emerald-300/60 bg-emerald-50/90 p-4 dark:border-emerald-400/25 dark:bg-emerald-500/10">
                          <span className="text-[11px] font-bold text-emerald-800 uppercase dark:text-emerald-300">
                            {isHg ? "Andazan INR Kamai" : "Estimated INR"}
                          </span>
                          <div className="font-mono-tabular mt-1.5 text-2xl font-black text-emerald-700 dark:text-emerald-300">
                            {formatInr(estimatedInr)}
                          </div>
                          <span className="mt-1 text-[11px] text-emerald-800/75 dark:text-emerald-200/70">
                            {isHg ? "Monthly estimate" : "Indicative monthly value"}
                          </span>
                        </div>

                        <div className="flex flex-col justify-center rounded-2xl border border-amber-300/60 bg-amber-50/90 p-4 dark:border-amber-400/25 dark:bg-amber-500/10">
                          <span className="text-[11px] font-bold text-amber-800 uppercase dark:text-amber-300">
                            {isHg ? "Andazan USD" : "Estimated USD"}
                          </span>
                          <div className="font-mono-tabular mt-1.5 text-2xl font-black text-amber-800 dark:text-amber-300">
                            ${formatNum(estimatedUsd)}
                          </div>
                          <span className="mt-1 text-[11px] text-amber-900/75 dark:text-amber-200/70">
                            {isHg ? "Direct 10K = $1 rate" : "Direct 10K = $1 formula"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: PK & GIFT GROWTH */}
              {activeTab === "growth" && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {[
                    {
                      icon: Flame,
                      title: isHg ? "5-Second Welcome Rule" : "The 5-Second Hook Rule",
                      points: isHg
                        ? [
                            "Room me aane wale har user ka naam tez aur smile ke saath padhkar welcome karein.",
                            "Chup baithkar chat ka wait mat karein — halka-fulka fun sawaal ya song topic start rakhein.",
                            "Camera lens ki taraf dekhkar baat karein taaki viewer ko lage aap seedhe unse baat kar rahe hain.",
                          ]
                        : [
                            "Welcome every user who enters your room by reading their display name out loud.",
                            "Ask light, fun ice-breaker questions instead of waiting silently for chat messages.",
                            "Smile and maintain eye contact with the camera lens—not the bottom of the screen.",
                          ],
                    },
                    {
                      icon: Trophy,
                      title: isHg ? "5-Minute PK Battle Jeetne Ke Tips" : "Winning 5-Minute PK Battles",
                      points: isHg
                        ? [
                            "Apne level ke barabar wale friendly hosts ke saath PK khelein taaki match mazedaar aur active rahe.",
                            "Apne supporters ko aakhri 45 second me 'last-minute push / snipe' ke liye ready rakhein.",
                            "Bade aur chhote dono gifters ko dil se thank you bolein — har ek rose aapki room rank badhata hai.",
                          ]
                        : [
                            "Schedule friendly PK opponents at similar gift levels so matches stay exciting.",
                            "Save your team's biggest support push for the final 45 seconds ('last-minute snipe').",
                            "Always celebrate both top and small gifters—every rose builds your room rank.",
                          ],
                    },
                    {
                      icon: Gift,
                      title: isHg ? "VIP & Guardian Retention Formula" : "VIP & Guardian Retention Playbook",
                      points: isHg
                        ? [
                            "Apne regular supporters ke favourite gaane, jokes aur aane ka timing yaad rakhein.",
                            "Screen par chhote gift milestones rakhein (jaise '10K Goal → Favourite Song Request').",
                            "Supporters ko Guardian banne ke liye inspire karein — isse har mahine extra bonus points milte hain.",
                          ]
                        : [
                            "Remember your regular supporters' favorite songs, jokes, or daily timings.",
                            "Set small, achievable gift milestones on screen (e.g., '10K Goal → Song Request').",
                            "Encourage Guardianship badges—they add recurring passive points every month.",
                          ],
                    },
                    {
                      icon: Clock,
                      title: isHg ? "Prime-Time Schedule Formula" : "Prime-Time Schedule Formula",
                      points: isHg
                        ? [
                            "Roz bilkul same time par live aayein taaki aapke followers ko roz aane ki aadat pad jaye.",
                            "India aur global gifting ka sabse bada peak shaam 8:00 PM – 11:30 PM IST aur weekend nights hota hai.",
                            "3 ghante ka task ek saath karne ke bajay 90-90 minute ke 2 fresh sessions me divide karein.",
                          ]
                        : [
                            "Go live at the EXACT same time daily so followers build a habit of tuning in.",
                            "Highest Indian & global gifting peak runs 8:00 PM – 11:30 PM IST & weekend nights.",
                            "Split 3-hour tasks into two fresh 90-minute sessions to keep your energy high.",
                          ],
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.title} className="champagne-glass rounded-2xl p-5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#8E1E3B] to-[#C8923E] text-white">
                            <Icon className="h-5 w-5" />
                          </span>
                          <h3 className="font-display text-lg font-extrabold text-stone-950 dark:text-white">
                            {item.title}
                          </h3>
                        </div>
                        <ul className="mt-4 space-y-2.5">
                          {item.points.map((pt) => (
                            <li
                              key={pt}
                              className="flex items-start gap-2.5 text-sm leading-relaxed text-stone-700 dark:text-stone-300"
                            >
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* TAB 4: STUDIO SETUP & INTERACTIVE PRE-LIVE CHECKLIST */}
              {activeTab === "studio" && (
                <div className="champagne-glass rounded-3xl p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE3D2] pb-4 dark:border-white/10">
                    <div>
                      <h2 className="font-display text-xl font-extrabold text-stone-950 dark:text-white">
                        {isHg
                          ? "Live Aane Se Pehle Studio Checklist"
                          : "Interactive Pre-Live Studio Checklist"}
                      </h2>
                      <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
                        {isHg
                          ? "Live start karne se pehle har item par tap karke check karein taaki video, audio aur watch-time best rahe."
                          : "Tap each item before going live to guarantee crisp video, clean audio, and higher viewer watch time."}
                      </p>
                    </div>
                    <span className="font-mono-tabular rounded-xl bg-teal-700/12 px-3.5 py-1.5 text-xs font-black text-teal-800 dark:bg-teal-400/15 dark:text-teal-300">
                      {checklistProgress.done} / {checklistProgress.total}{" "}
                      {isHg ? "Ready" : "Ready"}
                    </span>
                  </div>

                  {/* Progress Track */}
                  <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-teal-600 to-amber-500 transition-all duration-300"
                      style={{
                        width: `${(checklistProgress.done / checklistProgress.total) * 100}%`,
                      }}
                    />
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {PRE_LIVE_CHECKLIST.map((item) => {
                      const Icon = item.icon;
                      const done = Boolean(checkedItems[item.id]);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleCheck(item.id)}
                          className={`flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-all ${
                            done
                              ? "border-emerald-400/70 bg-emerald-50/85 dark:border-emerald-400/35 dark:bg-emerald-500/10"
                              : "border-[#E8DAC6] bg-white/90 hover:border-teal-400/60 dark:border-white/10 dark:bg-[#1A1721]"
                          }`}
                        >
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                              done
                                ? "bg-emerald-600 text-white"
                                : "bg-[#FAF2E6] text-stone-700 dark:bg-white/8 dark:text-stone-300"
                            }`}
                          >
                            {done ? (
                              <CheckCircle2 className="h-5 w-5" />
                            ) : (
                              <Icon className="h-5 w-5" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`font-display text-sm font-extrabold ${
                                done
                                  ? "text-emerald-900 line-through dark:text-emerald-200"
                                  : "text-stone-950 dark:text-white"
                              }`}
                            >
                              {item.title[viewLang]}
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                              {item.detail[viewLang]}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 5: RULES & ANTI-BAN SAFETY */}
              {activeTab === "safety" && (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <div className="rounded-3xl border border-emerald-300/70 bg-emerald-50/75 p-5 sm:p-6 dark:border-emerald-400/25 dark:bg-emerald-500/8">
                    <div className="flex items-center gap-2.5 text-emerald-800 dark:text-emerald-300">
                      <ShieldCheck className="h-5 w-5" />
                      <h2 className="font-display text-lg font-extrabold">
                        {isHg ? "Kya Karna Hai (Safe DO's)" : "Verified Host DO's"}
                      </h2>
                    </div>
                    <ul className="mt-4 space-y-3">
                      {SAFE_DOS[viewLang].map((rule) => (
                        <li
                          key={rule}
                          className="flex items-start gap-2.5 text-sm leading-relaxed text-stone-800 dark:text-stone-200"
                        >
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-3xl border border-rose-300/70 bg-rose-50/80 p-5 sm:p-6 dark:border-rose-500/30 dark:bg-rose-500/10">
                    <div className="flex items-center gap-2.5 text-rose-800 dark:text-rose-300">
                      <AlertTriangle className="h-5 w-5" />
                      <h2 className="font-display text-lg font-extrabold">
                        {isHg ? "Kya Nahi Karna Hai (Anti-Ban DON'Ts)" : "Strict Anti-Ban DON'Ts"}
                      </h2>
                    </div>
                    <ul className="mt-4 space-y-3">
                      {STRICT_DONTS[viewLang].map((rule) => (
                        <li
                          key={rule}
                          className="flex items-start gap-2.5 text-sm leading-relaxed text-stone-800 dark:text-stone-200"
                        >
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* TAB 6: PAYOUTS & GUARANTEED NOC RULES */}
              {activeTab === "payouts" && (
                <div className="space-y-5">
                  <div className="champagne-glass rounded-3xl p-5 sm:p-6">
                    <h2 className="font-display text-xl font-extrabold text-stone-950 dark:text-white">
                      {isHg
                        ? "Aapki Monthly Income Kaise Calculate Hoti Hai?"
                        : "How Your Monthly Income Is Calculated"}
                    </h2>
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
                      {[
                        {
                          label: isHg ? "1. Live Gifts" : "1. Live Gifts",
                          desc: isHg
                            ? "Live stream ke time viewers se mile hue sabhi virtual gifts."
                            : "All virtual gifts received during streams.",
                        },
                        {
                          label: isHg ? "2. Game + Guardian" : "2. Game + Guardian",
                          desc: isHg
                            ? "Party room game tips aur Guardian seat bonuses."
                            : "Party game tips & Guardian seat bonuses.",
                        },
                        {
                          label: isHg ? "3. Platform Reward" : "3. Platform Reward",
                          desc: isHg
                            ? "Daily hourly live task complete karne par milne wale points."
                            : "Completed daily hourly task payouts.",
                        },
                        {
                          label: isHg ? "4. Total INR Kamai" : "4. Total INR Earned",
                          desc: isHg
                            ? "Sabhi verified points ka 100% transparent INR payout."
                            : "Combined verified points converted transparently.",
                        },
                      ].map((step) => (
                        <div
                          key={step.label}
                          className="rounded-2xl border border-[#EAE0D2] bg-white/90 p-4 dark:border-white/10 dark:bg-[#1A1721]"
                        >
                          <p className="font-display text-sm font-extrabold text-[#9F1239] dark:text-amber-300">
                            {step.label}
                          </p>
                          <p className="mt-1.5 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                            {step.desc}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Written Guaranteed NOC Rules + Approx. & Direct Owner Contact */}
                  {nocPolicy.length > 0 && (
                    <div className="champagne-glass rounded-3xl p-5 sm:p-6">
                      <h3 className="font-display text-lg font-extrabold text-stone-950 dark:text-white">
                        {isHg
                          ? "NOC Policy Rules (Approx. Reference — Antim Nirnay Owner Ka Hoga)"
                          : "Guaranteed Leave & NOC Rules (Approx. Reference)"}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                        {isHg
                          ? "Portal par koi online NOC request form nahi liya jata. Niche bataye gaye amounts ($300, $600, $800, $1,200) sirf approx. reference hain — antim nirnay Agency Owner ke saath conversation ke baad hi liya jayega."
                          : "Online NOC forms are closed. All amounts listed below ($300, $600, $800, $1,200) are approximate reference estimates only—the final decision is taken strictly after direct conversation with the Agency Owner."}
                      </p>

                      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {nocPolicy.map((tier) => (
                          <div
                            key={tier.tier_id}
                            className="rounded-2xl border border-[#E6D6C0] bg-white/90 p-4 dark:border-white/10 dark:bg-[#1A1721]"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <p className="text-xs font-bold text-stone-500 dark:text-stone-400">
                                {tier.level_range}
                              </p>
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-900 uppercase dark:bg-amber-400/15 dark:text-amber-300">
                                Approx.
                              </span>
                            </div>
                            <p className="font-mono-tabular mt-1 text-2xl font-black text-[#9F1239] dark:text-amber-300">
                              {tier.fee_usd}
                            </p>
                            <p className="mt-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                              {isHg ? "Bina Objection Release" : "Zero Objection Exit"}
                            </p>
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300/65 bg-emerald-50/85 p-4 dark:border-emerald-400/25 dark:bg-emerald-500/10">
                        <div className="flex items-start gap-2.5">
                          <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300" />
                          <p className="text-xs leading-relaxed font-semibold text-emerald-950 dark:text-emerald-200">
                            {isHg
                              ? `Note: Upar bataye gaye amounts sirf approx. hain. Final decision aur NOC ke liye direct Agency Owner se WhatsApp ya Poppo Live ID ${agencyId} par baat karein.`
                              : `Note: Listed amounts are approximate only. For the final decision and NOC confirmation, contact the Agency Owner directly on WhatsApp or Poppo Live ID ${agencyId}.`}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={onCopyAgencyId}
                          className="font-mono-tabular inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-black text-stone-950 hover:bg-amber-300"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>ID: {agencyId}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          {/* Bottom Quick Portal Jump Strip */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6D6C0] bg-white/90 p-4 dark:border-white/10 dark:bg-[#1A1721]">
            <p className="text-xs font-bold text-stone-700 dark:text-stone-300">
              {isHg
                ? "Apna live task target ya pichle mahino ka record check karna chahte hain?"
                : "Ready to check your live task target or past monthly earnings?"}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenDashboard}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#9F1239] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#881337]"
              >
                <Gauge className="h-3.5 w-3.5" />
                <span>{isHg ? "Dashboard Kholein" : "Open Dashboard"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onOpenRecords}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8923E] px-4 py-2 text-xs font-extrabold text-stone-950 hover:bg-[#b58130]"
              >
                <History className="h-3.5 w-3.5" />
                <span>{isHg ? "Previous Records" : "Previous Records"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
