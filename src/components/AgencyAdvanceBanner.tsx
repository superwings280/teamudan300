import { useState } from "react";
import type { FormEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  BadgeCheck,
  Building2,
  CheckCircle2,
  Crown,
  Mail,
  MessageCircle,
  Send,
  Sparkles,
  Users,
} from "lucide-react";
import { submitAgencyApplication } from "../lib/api";
import type { AgencyApplicationRecord, LanguageCode } from "../types/portal";

interface AgencyAdvanceBannerProps {
  lang: LanguageCode;
  onToast: (message: string) => void;
}

const TARGET_EMAIL = "superwings280@gmail.com";

const COPY: Record<
  LanguageCode,
  {
    eyebrow: string;
    heading: string;
    subheading: string;
    perk1Title: string;
    perk1Desc: string;
    perk2Title: string;
    perk2Desc: string;
    mailNote: string;
    formTitle: string;
    formSub: string;
    agencyNameLabel: string;
    agencyNamePlaceholder: string;
    whatsappLabel: string;
    whatsappPlaceholder: string;
    hostCountLabel: string;
    hostCountPlaceholder: string;
    submitBtn: string;
    submittingBtn: string;
    errorAgencyName: string;
    errorWhatsapp: string;
    errorHostCount: string;
    receiptTitle: string;
    receiptSentDesc: string;
    receiptQueuedDesc: string;
    mailtoBtn: string;
    applyAnotherBtn: string;
  }
> = {
  en: {
    eyebrow: "Advance Agency Partner Desk · Priority Allocation",
    heading: "Want to Run an Agency? Apply in Advance for a Special ID & Special Profile",
    subheading:
      "Agency leaders interested in partnering early can apply right here in advance. Approved applicants receive a reserved Special Agency ID and an upgraded Special Profile.",
    perk1Title: "Special Agency ID",
    perk1Desc: "Priority reserved special ID allocated to early-bird agency partners.",
    perk2Title: "Special Profile Badge",
    perk2Desc: "Verified agency profile status, priority manager desk & host onboarding support.",
    mailNote: `Form submits directly to ${TARGET_EMAIL}`,
    formTitle: "Advance Agency Apply Form",
    formSub: "Fill your details below to apply now",
    agencyNameLabel: "Agency Name *",
    agencyNamePlaceholder: "e.g. Royal Star Agency",
    whatsappLabel: "WhatsApp Number *",
    whatsappPlaceholder: "e.g. +91 98765 43210",
    hostCountLabel: "Number Of Host *",
    hostCountPlaceholder: "e.g. 25",
    submitBtn: "Apply & Send Mail",
    submittingBtn: "Sending Application...",
    errorAgencyName: "Please enter your Agency Name (at least 2 characters).",
    errorWhatsapp: "Please enter a valid WhatsApp Number (at least 7 digits).",
    errorHostCount: "Please enter how many hosts you have (at least 1).",
    receiptTitle: "Advance Application Received!",
    receiptSentDesc: `Sent directly to ${TARGET_EMAIL} and saved for priority review.`,
    receiptQueuedDesc: `Saved in Admin Portal and queued for ${TARGET_EMAIL}.`,
    mailtoBtn: `Send Copy via Email App`,
    applyAnotherBtn: "Submit Another Application",
  },
  hi: {
    eyebrow: "एडवांस एजेंसी पार्टनर डेस्क · स्पेशल ID और प्रोफ़ाइल",
    heading: "एजेंसी खोलना चाहते हैं? एडवांस में अप्लाई करें — पाएं स्पेशल ID और स्पेशल प्रोफ़ाइल",
    subheading:
      "जो लोग एजेंसी लेने या शुरू करने के लिए इच्छुक हैं, वे यहीं से एडवांस में आवेदन कर सकते हैं। स्वीकृत एजेंसियों को स्पेशल ID और स्पेशल प्रोफ़ाइल दी जाएगी।",
    perk1Title: "स्पेशल एजेंसी ID",
    perk1Desc: "एडवांस आवेदन करने वाले पार्टनर्स को खास स्पेशल ID प्राथमिकता से मिलेगी।",
    perk2Title: "स्पेशल एजेंसी प्रोफ़ाइल",
    perk2Desc: "वेरिफाइड स्पेशल प्रोफ़ाइल बैज और सीधी मैनेजमेंट ऑनबोर्डिंग सुविधा।",
    mailNote: `सबमिट करने पर डेटा सीधे ${TARGET_EMAIL} पर जाएगा`,
    formTitle: "एडवांस एजेंसी आवेदन फ़ॉर्म",
    formSub: "नीचे अपनी जानकारी भरें और सीधे भेजें",
    agencyNameLabel: "एजेंसी का नाम (Agency Name) *",
    agencyNamePlaceholder: "उदा. Royal Star Agency",
    whatsappLabel: "व्हाट्सएप नंबर (WhatsApp) *",
    whatsappPlaceholder: "उदा. +91 98765 43210",
    hostCountLabel: "होस्ट की संख्या (Number Of Host) *",
    hostCountPlaceholder: "उदा. 25",
    submitBtn: "अप्लाई करें और मेल भेजें",
    submittingBtn: "आवेदन भेजा जा रहा है...",
    errorAgencyName: "कृपया एजेंसी का नाम लिखें (कम से कम 2 अक्षर)।",
    errorWhatsapp: "कृपया सही व्हाट्सएप नंबर लिखें (कम से कम 7 अंक)।",
    errorHostCount: "कृपया होस्ट की संख्या लिखें (कम से कम 1)।",
    receiptTitle: "आपका एडवांस आवेदन प्राप्त हो गया!",
    receiptSentDesc: `सीधे ${TARGET_EMAIL} पर मेल भेज दिया गया है और एडमिन पैनल में सेव हो गया है।`,
    receiptQueuedDesc: `एडमिन पैनल में सेव हो गया है और ${TARGET_EMAIL} के लिए भेजा गया है।`,
    mailtoBtn: "ईमेल ऐप से भी कॉपी भेजें",
    applyAnotherBtn: "नया आवेदन भरें",
  },
  hinglish: {
    eyebrow: "Advance Agency Partner Program · Special ID & Profile",
    heading: "Agency Ke Liye Ichhuk Hain? Advance Apply Karein — Special ID Aur Special Profile Payein",
    subheading:
      "Jo log agency lena ya start karna chahte hain, wo yahan advance mein apply kar sakte hain. Select hone par aapko Special Agency ID aur Special Profile milegi.",
    perk1Title: "Special Agency ID",
    perk1Desc: "Advance apply karne walon ko priority basis par Special ID reserve milegi.",
    perk2Title: "Special Profile Status",
    perk2Desc: "Upgraded verified agency profile aur direct host onboarding support.",
    mailNote: `Submit karne par seedha mail ${TARGET_EMAIL} par aayega`,
    formTitle: "Advance Agency Apply Form",
    formSub: "Neeche details bharein aur direct submit karein",
    agencyNameLabel: "Agency Name *",
    agencyNamePlaceholder: "e.g. Royal Star Agency",
    whatsappLabel: "WhatsApp Number *",
    whatsappPlaceholder: "e.g. +91 98765 43210",
    hostCountLabel: "Number Of Host *",
    hostCountPlaceholder: "e.g. 25",
    submitBtn: "Apply Karein & Mail Bhejein",
    submittingBtn: "Application Bhej Rahe Hain...",
    errorAgencyName: "Kripya apni Agency Name likhein (kam se kam 2 characters).",
    errorWhatsapp: "Kripya sahi WhatsApp Number likhein (kam se kam 7 digits).",
    errorHostCount: "Kripya Number Of Host likhein (kam se kam 1).",
    receiptTitle: "Advance Agency Application Submit Ho Gayi!",
    receiptSentDesc: `Direct ${TARGET_EMAIL} par email bhej diya gaya hai aur Admin inbox mein save ho gaya hai.`,
    receiptQueuedDesc: `Admin inbox mein save ho gaya hai aur ${TARGET_EMAIL} par delivery ke liye bhej diya gaya hai.`,
    mailtoBtn: "Email App se Direct Mail Bhejein",
    applyAnotherBtn: "Ek Aur Application Bhejein",
  },
};

export function AgencyAdvanceBanner({ lang, onToast }: AgencyAdvanceBannerProps) {
  const prefersReducedMotion = useReducedMotion();
  const copy = COPY[lang] || COPY.en;

  const [agencyName, setAgencyName] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [hostCount, setHostCount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<AgencyApplicationRecord | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    const cleanName = agencyName.trim();
    const cleanPhone = whatsappNumber.trim();
    const parsedHosts = Math.round(Number(hostCount));

    if (cleanName.length < 2) {
      setError(copy.errorAgencyName);
      return;
    }
    if (cleanPhone.replace(/\D/g, "").length < 7) {
      setError(copy.errorWhatsapp);
      return;
    }
    if (!Number.isFinite(parsedHosts) || parsedHosts < 1) {
      setError(copy.errorHostCount);
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitAgencyApplication({
        agencyName: cleanName,
        whatsappNumber: cleanPhone,
        hostCount: parsedHosts,
      });
      setReceipt(res.record);
      setAgencyName("");
      setWhatsappNumber("");
      setHostCount("");
      onToast(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit agency application.");
    } finally {
      setSubmitting(false);
    }
  };

  const buildMailtoHref = (rec: AgencyApplicationRecord) => {
    const subject = `[TEAM UDAN] Advance Agency Application: ${rec.agency_name} (${rec.application_id})`;
    const body = [
      `Application ID: ${rec.application_id}`,
      `Agency Name: ${rec.agency_name}`,
      `WhatsApp Number: ${rec.whatsapp_number}`,
      `Number Of Host: ${rec.host_count}`,
      `Request: Advance Agency Registration (Special ID & Special Profile)`,
      `Submitted At: ${rec.submitted_at}`,
    ].join("\n");
    return `mailto:${TARGET_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <motion.section
      id="agencyApplyBanner"
      aria-label="Advance Agency Partner Application Banner"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="mt-6"
    >
      <div className="relative overflow-hidden rounded-3xl border border-[#C8923E]/75 bg-gradient-to-br from-[#2B0A17] via-[#4A1025] to-[#1D0B14] p-5 text-[#FFFDF8] shadow-[0_24px_56px_-22px_rgba(88,16,42,0.52)] sm:p-7 lg:p-8 dark:border-[#DFB968]/45">
        {/* Top Burnished Gold Hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#F3CE7B] to-transparent opacity-85"
        />

        <div className="relative z-10 grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Left Editorial Pitch & Special Perks */}
          <div className="lg:col-span-6">
            <p className="text-xs font-extrabold tracking-wide text-[#F3CE7B] uppercase">
              {copy.eyebrow}
            </p>

            <h2 className="font-display mt-2 text-2xl font-extrabold leading-[1.14] tracking-tight text-[#FFFDF8] sm:text-[1.85rem]">
              {copy.heading}
            </h2>

            <p className="mt-2.5 text-sm leading-relaxed text-[#F5E7D3]/90">
              {copy.subheading}
            </p>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-2xl border border-[#F3CE7B]/25 bg-white/[0.06] p-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F5C451] to-[#C8841E] text-[#1F080D] shadow-xs">
                  <Crown className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#FEF08A]">{copy.perk1Title}</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#F5E7D3]/85">
                    {copy.perk1Desc}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-[#F3CE7B]/25 bg-white/[0.06] p-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F5C451] to-[#C8841E] text-[#1F080D] shadow-xs">
                  <BadgeCheck className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#FEF08A]">{copy.perk2Title}</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#F5E7D3]/85">
                    {copy.perk2Desc}
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#FDE68A]/90">
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span>{copy.mailNote}</span>
            </p>
          </div>

          {/* Right Inbuilt Agency Application Form Card */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[#E5D3B3]/80 bg-[#FFFDF9] p-4 text-stone-950 shadow-xl sm:p-5 dark:border-white/15 dark:bg-[#17151F] dark:text-stone-50">
              <div className="flex items-center justify-between gap-3 border-b border-[#EFE3D2] pb-3 dark:border-white/10">
                <div>
                  <h3 className="font-display text-base font-extrabold text-stone-950 dark:text-white">
                    {copy.formTitle}
                  </h3>
                  <p className="text-xs text-stone-600 dark:text-stone-400">{copy.formSub}</p>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FAF0DE] text-[#9D2B48] dark:bg-[#D4A85B]/15 dark:text-[#F3CE7B]">
                  <Sparkles className="h-4 w-4" />
                </span>
              </div>

              {receipt ? (
                <div className="mt-4 space-y-3.5">
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-4 dark:border-emerald-500/35 dark:bg-emerald-500/10">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>{copy.receiptTitle}</span>
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-amber-800 dark:text-amber-300">
                        {receipt.application_id}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-stone-700 dark:text-stone-300">
                      {receipt.email_status === "SENT"
                        ? copy.receiptSentDesc
                        : copy.receiptQueuedDesc}
                    </p>
                    <div className="mt-2.5 grid grid-cols-1 gap-1.5 border-t border-emerald-200/80 pt-2.5 text-xs text-stone-800 sm:grid-cols-3 dark:border-emerald-500/20 dark:text-stone-200">
                      <div>
                        <span className="text-[11px] text-stone-500 dark:text-stone-400">
                          Agency:
                        </span>{" "}
                        <strong>{receipt.agency_name}</strong>
                      </div>
                      <div>
                        <span className="text-[11px] text-stone-500 dark:text-stone-400">
                          WhatsApp:
                        </span>{" "}
                        <strong className="font-mono-tabular">{receipt.whatsapp_number}</strong>
                      </div>
                      <div>
                        <span className="text-[11px] text-stone-500 dark:text-stone-400">
                          Hosts:
                        </span>{" "}
                        <strong className="font-mono-tabular">{receipt.host_count}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    {receipt.email_status !== "SENT" && (
                      <a
                        href={buildMailtoHref(receipt)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#D4A85B] bg-[#FAF0DE] px-4 py-2 text-xs font-extrabold text-[#78350F] transition-colors hover:bg-[#F5E4C3] dark:border-[#D4A85B]/40 dark:bg-[#D4A85B]/15 dark:text-[#F3CE7B] whitespace-nowrap"
                      >
                        <Mail className="h-3.5 w-3.5 shrink-0" />
                        <span>{copy.mailtoBtn}</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setReceipt(null)}
                      className="ml-auto inline-flex min-h-[44px] items-center justify-center rounded-xl bg-stone-900 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-stone-800 dark:bg-white dark:text-stone-950 dark:hover:bg-stone-200 whitespace-nowrap"
                    >
                      {copy.applyAnotherBtn}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
                  <div>
                    <label
                      htmlFor="agencyApplyName"
                      className="mb-1 flex items-center gap-1.5 text-xs font-bold text-stone-700 dark:text-stone-300"
                    >
                      <Building2 className="h-3.5 w-3.5 text-[#9D2B48] dark:text-[#F3CE7B]" />
                      <span>{copy.agencyNameLabel}</span>
                    </label>
                    <input
                      id="agencyApplyName"
                      type="text"
                      required
                      maxLength={120}
                      value={agencyName}
                      onChange={(e) => setAgencyName(e.target.value)}
                      placeholder={copy.agencyNamePlaceholder}
                      className="w-full rounded-xl border border-[#E4D9C8] bg-white px-3.5 py-2.5 text-sm text-stone-950 placeholder:text-stone-400 focus:border-[#9D2B48] focus:outline-none dark:border-white/12 dark:bg-[#121018] dark:text-white dark:placeholder:text-stone-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="agencyApplyWhatsapp"
                        className="mb-1 flex items-center gap-1.5 text-xs font-bold text-stone-700 dark:text-stone-300"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>{copy.whatsappLabel}</span>
                      </label>
                      <input
                        id="agencyApplyWhatsapp"
                        type="tel"
                        required
                        maxLength={40}
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value)}
                        placeholder={copy.whatsappPlaceholder}
                        className="font-mono-tabular w-full rounded-xl border border-[#E4D9C8] bg-white px-3.5 py-2.5 text-sm text-stone-950 placeholder:text-stone-400 focus:border-[#9D2B48] focus:outline-none dark:border-white/12 dark:bg-[#121018] dark:text-white dark:placeholder:text-stone-500"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="agencyApplyHosts"
                        className="mb-1 flex items-center gap-1.5 text-xs font-bold text-stone-700 dark:text-stone-300"
                      >
                        <Users className="h-3.5 w-3.5 text-[#9D2B48] dark:text-[#F3CE7B]" />
                        <span>{copy.hostCountLabel}</span>
                      </label>
                      <input
                        id="agencyApplyHosts"
                        type="number"
                        required
                        min={1}
                        max={100000}
                        value={hostCount}
                        onChange={(e) => setHostCount(e.target.value)}
                        placeholder={copy.hostCountPlaceholder}
                        className="font-mono-tabular w-full rounded-xl border border-[#E4D9C8] bg-white px-3.5 py-2.5 text-sm text-stone-950 placeholder:text-stone-400 focus:border-[#9D2B48] focus:outline-none dark:border-white/12 dark:bg-[#121018] dark:text-white dark:placeholder:text-stone-500"
                      />
                    </div>
                  </div>

                  {error && (
                    <p className="rounded-xl border border-[#9D2B48]/30 bg-[#F9ECEE] px-3.5 py-2 text-xs font-semibold text-[#7A1E36] dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200">
                      {error}
                    </p>
                  )}

                  <motion.button
                    whileHover={{ y: -1.5, scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={submitting}
                    className="btn-shimmer inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#FEF08A]/85 bg-gradient-to-r from-[#F5C451] via-[#E5A933] to-[#C8841E] px-5 py-3 text-sm font-black text-[#1F080D] shadow-[0_12px_26px_-10px_rgba(234,179,8,0.5)] disabled:opacity-60 whitespace-nowrap"
                  >
                    <Send className="h-4 w-4 shrink-0" />
                    <span>{submitting ? copy.submittingBtn : copy.submitBtn}</span>
                  </motion.button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
