import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Copyright,
  FileText,
  Lock,
  MessageCircle,
  Scale,
  ShieldCheck,
  X,
} from "lucide-react";
import type { LanguageCode } from "../types/portal";

export type LegalTabId = "privacy" | "terms" | "copyright";
type PolicyLang = "en" | "hinglish";

interface LegalPolicyViewProps {
  agencyName: string;
  agencyId: string;
  lang: LanguageCode;
  initialTab: LegalTabId;
  onCopyAgencyId: () => void;
  onClose: () => void;
}

const LEGAL_TABS: {
  id: LegalTabId;
  label: Record<PolicyLang, string>;
  icon: typeof ShieldCheck;
}[] = [
  {
    id: "privacy",
    label: { en: "Privacy Policy", hinglish: "Privacy Policy" },
    icon: Lock,
  },
  {
    id: "terms",
    label: { en: "Terms & NOC Disclaimer", hinglish: "Terms & NOC Rules" },
    icon: Scale,
  },
  {
    id: "copyright",
    label: { en: "Copyright & Ownership", hinglish: "Copyright & Rights" },
    icon: Copyright,
  },
];

export function LegalPolicyView({
  agencyName,
  agencyId,
  lang,
  initialTab,
  onCopyAgencyId,
  onClose,
}: LegalPolicyViewProps) {
  const [activeTab, setActiveTab] = useState<LegalTabId>(initialTab);
  const [viewLang, setViewLang] = useState<PolicyLang>(
    lang === "hinglish" || lang === "hi" ? "hinglish" : "en"
  );

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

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

  const isHg = viewLang === "hinglish";
  const currentYear = 2026;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 14 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      role="dialog"
      aria-modal="true"
      aria-label="Privacy Policy, Terms and Copyright"
      className="studio-light-canvas fixed inset-0 z-50 flex flex-col overflow-hidden text-stone-900 dark:text-stone-100"
    >
      {/* Compact Sticky Top Bar */}
      <header className="shrink-0 border-b border-[#E5D7C4] bg-[#FFFDF9]/94 backdrop-blur-xl dark:border-white/10 dark:bg-[#16141A]/94">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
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
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#881337] to-[#C8923E] text-white shadow-xs">
                <FileText className="h-4 w-4" />
              </span>
              <span className="brand-animated-text font-display truncate text-sm font-black tracking-tight uppercase sm:text-lg">
                {agencyName} · Legal
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Instant EN / Hinglish Toggle */}
            <div
              role="group"
              aria-label="Policy language"
              className="inline-flex items-center rounded-xl border border-[#E5D7C4] bg-[#FAF4EC] p-0.5 dark:border-white/12 dark:bg-[#121017]"
            >
              <button
                type="button"
                onClick={() => setViewLang("en")}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition-colors ${
                  viewLang === "en"
                    ? "bg-[#9F1239] text-white shadow-xs"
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
                    ? "bg-[#9F1239] text-white shadow-xs"
                    : "text-stone-600 hover:text-stone-950 dark:text-stone-400 dark:hover:text-white"
                }`}
              >
                Hinglish
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close legal center"
              className="btn-luxury-glass inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-stone-700 dark:text-stone-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Legal Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
          {/* Header Banner */}
          <div className="relative overflow-hidden rounded-3xl border border-[#DFCEB8] bg-gradient-to-br from-[#231520] via-[#3A1626] to-[#1A1722] p-6 text-white shadow-lg sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/35 bg-white/10 px-2.5 py-1 text-[11px] font-extrabold tracking-wider text-amber-200 uppercase">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>
                    {isHg
                      ? `Official Agency Legal Center · Effective ${currentYear}`
                      : `Official Agency Legal Center · Effective ${currentYear}`}
                  </span>
                </span>
                <h1 className="font-display mt-3 text-2xl font-black tracking-tight sm:text-3xl">
                  {isHg
                    ? `${agencyName} — Privacy Policy, Rules aur Copyright`
                    : `${agencyName} — Privacy Policy, Terms & Copyright`}
                </h1>
                <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-rose-100/80 sm:text-sm">
                  {isHg
                    ? "Hamare portal ke data safety rules, NOC policy disclaimer aur copyright ownership ki poori jankari niche saaf shabdon me di gayi hai."
                    : "Complete details regarding creator data privacy, approximate NOC policy guidelines, fair-play rules, and intellectual property rights."}
                </p>
              </div>
              <button
                type="button"
                onClick={onCopyAgencyId}
                className="font-mono-tabular inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-black text-stone-950 hover:bg-amber-300"
              >
                <span>Poppo ID: {agencyId}</span>
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Section Switcher Tabs */}
          <div
            role="tablist"
            aria-label="Legal sections"
            className="mt-5 flex gap-2 overflow-x-auto pb-1"
          >
            {LEGAL_TABS.map((tab) => {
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
                      ? "bg-[#9F1239] text-white shadow-xs"
                      : "border border-[#E5D7C4] bg-white/90 text-stone-700 hover:border-[#9F1239]/50 hover:text-stone-950 dark:border-white/10 dark:bg-[#1A1721] dark:text-stone-300 dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label[viewLang]}</span>
                </button>
              );
            })}
          </div>

          {/* Tab Panels */}
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeTab}-${viewLang}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="mt-5 space-y-4"
            >
              {/* TAB 1: PRIVACY POLICY */}
              {activeTab === "privacy" && (
                <div className="champagne-glass space-y-5 rounded-3xl p-5 sm:p-7">
                  <div>
                    <h2 className="font-display text-xl font-extrabold text-stone-950 dark:text-white">
                      {isHg ? "Privacy Policy (Data Suraksha Niti)" : "Privacy Policy"}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                      {isHg
                        ? `${agencyName} apne sabhi hosts aur creators ki privacy ka poora samman karta hai. Ye policy batati hai ki is app/portal par kaunsi jankari use hoti hai aur use kaise safe rakha jata hai.`
                        : `${agencyName} respects the privacy of every host, creator, and visitor using this portal. This policy explains what limited information is processed and how it is protected.`}
                    </p>
                  </div>

                  {[
                    {
                      title: isHg
                        ? "1. Kaunsi Jankari Use Hoti Hai?"
                        : "1. Information We Collect & Process",
                      points: isHg
                        ? [
                            "Host ID Lookup: Creator Dashboard aur Previous Records dekhne ke liye aapki Poppo Live Host ID ka use sirf aapke task aur monthly record show karne ke liye hota hai.",
                            "Feedback & Suggestions: Agar aap Creator Voice Box me apna feedback ya sujhav bhejte hain (nam ke saath ya Anonymous), to wo sirf agency management tak support aur improvement ke liye jata hai.",
                            "3D Royal Slot Profile: Free-to-play arcade me diya gaya naam, Poppo ID aur optional contact number sirf leaderboard aur reward verification ke liye store hota hai.",
                            "Browser Preferences: Aapka Light/Dark theme aur selected language aapke apne phone/browser ke local storage me save rehta hai.",
                          ]
                        : [
                            "Host ID Lookup: Your Poppo Live Host ID is used strictly to fetch your own live tasks, current month metrics, and previous monthly records.",
                            "Creator Feedback: Optional messages submitted through the Creator Voice Box (named or anonymous) are reviewed only by agency management to resolve issues and improve support.",
                            "Free-to-Play Arcade Profile: Display name, Poppo ID, and optional contact details provided in the 3D Slot arcade are used strictly for free-play leaderboard rankings and coin reward verification.",
                            "Local Preferences: Theme mode (Light/Dark) and preferred language are saved locally on your own device for a smoother experience.",
                          ],
                    },
                    {
                      title: isHg
                        ? "2. Data Protection aur Non-Sharing Guarantee"
                        : "2. Data Protection & Zero Third-Party Selling",
                      points: isHg
                        ? [
                            "Hum aapki koi bhi personal jankari kisi third-party marketer ya unknown company ko kabhi sell ya share nahi karte.",
                            "Ye portal kabhi bhi aapka Poppo Live password, OTP, ATM PIN, ya bank password nahi mangta — aisi jankari kisi ko bhi share na karein.",
                            "Admin Panel restricted aur password-protected hai jise sirf authorized agency management access kar sakta hai.",
                          ]
                        : [
                            "We never sell, rent, or trade host or visitor data to third-party advertisers or external brokers.",
                            "This portal will NEVER ask for your Poppo Live login password, OTP, UPI PIN, or banking passwords—never share sensitive credentials with anyone.",
                            "Administrative controls remain restricted and authenticated exclusively for authorized agency personnel.",
                          ],
                    },
                    {
                      title: isHg
                        ? "3. Data Deletion aur Privacy Contact"
                        : "3. Data Correction, Removal & Contact",
                      points: isHg
                        ? [
                            `Agar aap apni koi submitted feedback entry ya arcade profile details update/remove karwana chahte hain, to seedhe Agency Owner se WhatsApp ya Poppo Live ID ${agencyId} par contact karein.`,
                          ]
                        : [
                            `To request correction or deletion of your feedback submission or arcade profile details, please message the Agency Owner directly on WhatsApp or Poppo Live ID ${agencyId}.`,
                          ],
                    },
                  ].map((section) => (
                    <div
                      key={section.title}
                      className="rounded-2xl border border-[#EAE0D2] bg-white/90 p-4 sm:p-5 dark:border-white/10 dark:bg-[#1A1721]"
                    >
                      <h3 className="font-display text-base font-extrabold text-[#9F1239] dark:text-amber-300">
                        {section.title}
                      </h3>
                      <ul className="mt-3 space-y-2.5">
                        {section.points.map((pt) => (
                          <li
                            key={pt}
                            className="flex items-start gap-2.5 text-xs leading-relaxed text-stone-700 sm:text-sm dark:text-stone-300"
                          >
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              {/* TAB 2: TERMS & NOC APPROXIMATE DISCLAIMER */}
              {activeTab === "terms" && (
                <div className="champagne-glass space-y-5 rounded-3xl p-5 sm:p-7">
                  <div>
                    <h2 className="font-display text-xl font-extrabold text-stone-950 dark:text-white">
                      {isHg
                        ? "Terms of Use & NOC Rules Disclaimer"
                        : "Terms of Use & NOC Policy Disclaimer"}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                      {isHg
                        ? "Is portal aur agency services ka use karne se pehle niche diye gaye NOC aur fair-play rules dhyaan se padhein."
                        : "Please review these important terms regarding approximate NOC policy estimates, agency guidance, and portal usage."}
                    </p>
                  </div>

                  {/* Highlighted NOC Approx & Final Decision Clause */}
                  <div className="rounded-2xl border border-amber-400/75 bg-amber-50/90 p-5 dark:border-amber-400/35 dark:bg-amber-400/10">
                    <div className="flex items-center gap-2 text-amber-950 dark:text-amber-200">
                      <AlertCircle className="h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300" />
                      <h3 className="font-display text-base font-extrabold">
                        {isHg
                          ? "NOC Settlement — Approx. Estimate & Owner Ka Antim Nirnay"
                          : "NOC Settlement — Approximate Reference & Final Owner Decision"}
                      </h3>
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed font-semibold text-stone-800 sm:text-sm dark:text-stone-200">
                      {isHg
                        ? `Portal par NOC policy ke andar dikhaye gaye sabhi amounts ($300, $600, $800, $1,200 ya koi bhi tier amount) sirf ek approximate (andazan) reference ke liye bataye gaye hain. NOC aur final settlement par antim nirnay (final decision) sirf Agency Owner ke saath WhatsApp ya Poppo Live ID ${agencyId} par direct conversation ke baad hi liya jayega.`
                        : `All NOC tier figures displayed on this portal ($300, $600, $800, $1,200, or any other listed amount) are indicative approximate estimates only. The final decision, eligibility review, and exact settlement terms for any NOC or agency exit are determined strictly after direct conversation with the Agency Owner via WhatsApp or Poppo Live ID ${agencyId}.`}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[#EAE0D2] bg-white/90 p-4 sm:p-5 dark:border-white/10 dark:bg-[#1A1721]">
                      <h3 className="font-display text-sm font-extrabold text-stone-950 dark:text-white">
                        {isHg ? "Platform Compliance & Guidelines" : "Platform Compliance & Guidelines"}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                        {isHg
                          ? "Sabhi live hosts ko Poppo Live ke official community rules, age guidelines aur anti-ban rules follow karna zaroori hai. Platform ban ya policy violation ke liye host khud zimmedar hoga."
                          : "All hosts must strictly comply with Poppo Live official community guidelines, age requirements, and broadcast conduct rules. Accounts remain subject to platform moderation policies."}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[#EAE0D2] bg-white/90 p-4 sm:p-5 dark:border-white/10 dark:bg-[#1A1721]">
                      <h3 className="font-display text-sm font-extrabold text-stone-950 dark:text-white">
                        {isHg ? "Free-to-Play 3D Slot Notice" : "Free-to-Play 3D Slot Notice"}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                        {isHg
                          ? "Is portal ka 3D Royal Slot game 100% free-to-play entertainment ke liye hai. Isme kisi bhi tarah ka real-money deposit ya cash betting nahi hota hai."
                          : "The built-in 3D Royal Slot arcade is a 100% free-to-play entertainment feature for agency creators. No real-money deposits, cash wagers, or gambling are permitted."}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: COPYRIGHT & OWNERSHIP */}
              {activeTab === "copyright" && (
                <div className="champagne-glass space-y-5 rounded-3xl p-5 sm:p-7">
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#881337] to-[#C8923E] text-white">
                      <Copyright className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="font-display text-xl font-extrabold text-stone-950 dark:text-white">
                        © {currentYear} {agencyName}. All Rights Reserved.
                      </h2>
                      <p className="mt-1 text-xs font-semibold text-[#9F1239] dark:text-amber-300">
                        Official Creator Agency Portal · Poppo Live Agency ID: {agencyId}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 rounded-2xl border border-[#EAE0D2] bg-white/90 p-5 text-xs leading-relaxed text-stone-700 sm:text-sm dark:border-white/10 dark:bg-[#1A1721] dark:text-stone-300">
                    <p>
                      {isHg
                        ? `Is website/app ka poora design, branding, logo, custom graphics, Host Training Center curriculum, calculators, aur agency content ${agencyName} ki exclusive property hai aur copyright laws ke tahat protected hai.`
                        : `All original portal design, branding, logos, custom illustrations, Host Training Center curriculum, interactive tools, and agency documentation displayed on this application are the exclusive intellectual property of ${agencyName} and protected under applicable copyright laws.`}
                    </p>
                    <p>
                      {isHg
                        ? `${agencyName} ki written permission ke bina is app ke kisi bhi hisse ko copy, clone, re-upload, ya kisi dusri agency ke promotion ke liye use karna sakht mana hai.`
                        : `Unauthorized copying, cloning, scraping, redistribution, or commercial reuse of any part of this application, its training content, or visual assets without prior written consent from ${agencyName} is strictly prohibited.`}
                    </p>
                    <p className="border-t border-[#EFE3D2] pt-3 text-xs text-stone-500 dark:border-white/10 dark:text-stone-400">
                      {isHg
                        ? `Trademark Notice: "Poppo Live" aur usse jude sabhi platform trademarks unke respective owners ki property hain. ${agencyName} ek independent live creator agency partner ke roop me kaam karti hai.`
                        : `Trademark Disclaimer: "Poppo Live" and related platform names or marks belong solely to their respective owners. ${agencyName} operates as an independent verified creator agency partner.`}
                    </p>
                  </div>
                </div>
              )}

              {/* Direct Owner Contact Footer Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300/65 bg-emerald-50/85 p-4 dark:border-emerald-400/25 dark:bg-emerald-500/10">
                <div className="flex items-start gap-2.5">
                  <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300" />
                  <p className="text-xs leading-relaxed font-semibold text-emerald-950 dark:text-emerald-200">
                    {isHg
                      ? `Kisi bhi privacy question, NOC discussion ya official confirmation ke liye direct Agency Owner se WhatsApp ya Poppo Live ID ${agencyId} par baat karein.`
                      : `For any privacy query, NOC discussion, or official confirmation, please contact the Agency Owner directly on WhatsApp or Poppo Live ID ${agencyId}.`}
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
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}
