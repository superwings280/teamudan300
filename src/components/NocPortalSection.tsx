import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Info,
  MessageCircle,
  Radio,
  ShieldCheck,
} from "lucide-react";
import type { LanguageCode, NocPolicyTier } from "../types/portal";

interface NocPortalSectionProps {
  lang: LanguageCode;
  title: string;
  subtitle: string;
  agencyId: string;
  tiers: NocPolicyTier[];
  onCopyAgencyId: () => void;
}

const NOC_COPY: Record<
  LanguageCode,
  {
    eyebrow: string;
    ruleBadge: string;
    approxTag: string;
    approxNoticeTitle: string;
    approxNoticeBody: string;
    ruleHeading: string;
    ruleBody: string;
    contactHeading: string;
    contactSub: string;
    whatsappTitle: string;
    whatsappDesc: string;
    poppoTitle: string;
    poppoDesc: string;
    copyId: string;
    bullet1: string;
    bullet2: string;
    bullet3: string;
  }
> = {
  en: {
    eyebrow: "Official Exit Rules · Approx. Policy Reference",
    ruleBadge: "Policy Rules Only · No Online Form",
    approxTag: "Approx.",
    approxNoticeTitle: "Important Notice: Approximate Reference Only — Final Decision by Agency Owner",
    approxNoticeBody:
      "All amounts shown above ($300, $600, $800, $1,200, etc.) are approximate reference estimates only. The final decision and exact NOC terms are confirmed strictly after direct conversation with the Agency Owner.",
    ruleHeading: "NOC Is Granted Strictly Under These Policy Rules Only",
    ruleBody:
      "We do not accept online NOC request forms on this portal. Agency exit / NOC is reviewed strictly under our level policy rules. To discuss or finalize your NOC, please talk directly with the Agency Owner.",
    contactHeading: "Talk Directly to the Agency Owner",
    contactSub:
      "Connect directly on WhatsApp or message our official Poppo Live ID for final NOC confirmation and guidance.",
    whatsappTitle: "Agency Owner (WhatsApp)",
    whatsappDesc:
      "Message the Agency Owner directly on your official WhatsApp contact with your Host ID and current level.",
    poppoTitle: "Official Poppo Live ID",
    poppoDesc:
      "Message directly on Poppo Live ID to talk with the Owner and confirm your final NOC terms.",
    copyId: "Copy Poppo ID",
    bullet1:
      "All tier amounts ($300–$1,200) are indicative approx. figures; final decision is taken only after Owner conversation.",
    bullet2:
      "Zero objection release is guaranteed once final settlement is mutually confirmed with the Agency Owner.",
    bullet3:
      "Do not submit requests to third parties; always communicate directly with the Agency Owner.",
  },
  hi: {
    eyebrow: "आधिकारिक एग्ज़िट नियम · अनुमानित (Approx.) पॉलिसी",
    ruleBadge: "केवल नियम जानकारी · ऑनलाइन फॉर्म बंद",
    approxTag: "Approx.",
    approxNoticeTitle: "महत्वपूर्ण सूचना: सभी राशि अनुमानित (Approx.) हैं — अंतिम निर्णय एजेंसी ओनर का होगा",
    approxNoticeBody:
      "ऊपर बताई गई राशि ($300, $600, $800, $1,200 आदि) केवल एक अनुमानित (Approx.) जानकारी के रूप में बताई गई है। NOC और फाइनल सेटलमेंट पर अंतिम निर्णय सीधे एजेंसी ओनर से बातचीत (Conversation) के बाद ही लिया जाएगा।",
    ruleHeading: "NOC केवल ऊपर दिए गए नियमों के आधार पर ही मिलेगी",
    ruleBody:
      "इस पोर्टल पर ऑनलाइन NOC रिक्वेस्ट फॉर्म नहीं लिया जाता है। एजेंसी छोड़ने या NOC के लिए ऊपर दिए गए नियम लागू होंगे। अंतिम निर्णय और NOC के लिए सीधे एजेंसी ओनर से बात करें।",
    contactHeading: "सीधे एजेंसी ओनर से बात करें",
    contactSub:
      "NOC के फाइनल निर्णय के लिए अपने Host ID और करंट लेवल के साथ सीधे ओनर से WhatsApp या आधिकारिक Poppo Live ID पर बात करें।",
    whatsappTitle: "एजेंसी ओनर (WhatsApp)",
    whatsappDesc: "अपने आधिकारिक WhatsApp कॉन्टैक्ट पर सीधे एजेंसी ओनर को मैसेज करें।",
    poppoTitle: "आधिकारिक Poppo Live ID",
    poppoDesc: "NOC पर सीधे ओनर से बात करने के लिए इस Poppo ID पर मैसेज करें।",
    copyId: "Poppo ID कॉपी करें",
    bullet1:
      "ऊपर दी गई सभी राशि ($300–$1,200) केवल अनुमानित (Approx.) हैं — अंतिम निर्णय ओनर से बातचीत के बाद ही तय होगा।",
    bullet2:
      "ओनर के साथ फाइनल कन्फर्मेशन होने पर बिना किसी आपत्ति (Zero Objection) के रिलीज़ मिलेगा।",
    bullet3: "किसी थर्ड पार्टी को मैसेज न करें — हमेशा सीधे एजेंसी ओनर से ही बात करें।",
  },
  hinglish: {
    eyebrow: "Official Exit Rules · Approx. Policy Reference",
    ruleBadge: "No Online Request · Sirf Rule Guide",
    approxTag: "Approx.",
    approxNoticeTitle: "Zaroori Notice: Ye Amount Sirf Approx. Hai — Antim Nirnay Agency Owner Ka Hoga",
    approxNoticeBody:
      "Upar bataya gaya amount ($300, $600, $800, $1,200 ya jitna bhi hai) sirf ek approximate (andazan) reference bataya gaya hai. NOC par antim nirnay (final decision) sirf Agency Owner ke saath direct conversation ke baad hi liya jayega.",
    ruleHeading: "NOC Sirf Upar Diye Gaye Rules Par Hi Milegi",
    ruleBody:
      "Portal par online NOC request form lena band kar diya gaya hai. Agency leave ya NOC sirf inhi rules ke hisaab se review hogi. Final confirmation ke liye aapko direct Agency Owner se baat karni hogi.",
    contactHeading: "NOC Ke Liye Direct Owner Se Baat Karein",
    contactSub:
      "Apni Host ID aur current live level ke saath seedhe Agency Owner ko WhatsApp ya official Poppo Live ID par message karein.",
    whatsappTitle: "Agency Owner (WhatsApp)",
    whatsappDesc:
      "Direct Agency Owner ke WhatsApp par message karke apni Host ID aur level details share karein.",
    poppoTitle: "Official Poppo Live ID",
    poppoDesc:
      "Poppo Live app par seedhe is official ID par message karke Owner se baat karein.",
    copyId: "Copy Poppo ID",
    bullet1:
      "Upar diye gaye amounts ($300–$1,200) sirf approx. reference hain — antim nirnay Owner ke saath baat ke baad hi liya jayega.",
    bullet2:
      "Owner se final settlement confirm hone ke baad bina kisi objection ke guaranteed release milega.",
    bullet3:
      "Kisi aur agent ya third-party ko request na bhejein — hamesha direct Owner se hi baat karein.",
  },
};

export function NocPortalSection({
  lang,
  title,
  subtitle,
  agencyId,
  tiers,
  onCopyAgencyId,
}: NocPortalSectionProps) {
  const copy = NOC_COPY[lang] || NOC_COPY.en;

  const getGuaranteeText = (tier?: NocPolicyTier) => {
    if (!tier) return "Guaranteed Leave · Zero Objection";
    if (lang === "hi") return tier.guarantee_hi || tier.guarantee_en;
    if (lang === "hinglish") return tier.guarantee_hinglish || tier.guarantee_en;
    return tier.guarantee_en;
  };

  return (
    <section id="nocSection" className="scroll-mt-24 pt-14">
      <div className="mb-6 flex flex-col justify-between gap-3 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
            {copy.eyebrow}
          </p>
          <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
            {title}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {subtitle}
          </p>
        </div>

        <span className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-amber-300/70 bg-amber-50/90 px-3.5 py-1.5 text-xs font-bold text-amber-900 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300">
          <Info className="h-3.5 w-3.5 shrink-0" />
          <span>{copy.ruleBadge}</span>
        </span>
      </div>

      <div className="rounded-2xl border border-rose-200/70 bg-white/85 p-5 shadow-[0_12px_36px_-18px_rgba(190,24,93,0.16)] backdrop-blur-md dark:border-amber-400/20 dark:bg-[#171826]/90 dark:shadow-none sm:p-7">
        {/* 4 Approximate Guaranteed Leave Tiers */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tiers.map((tier) => (
            <div
              key={tier.tier_id}
              className="rounded-xl border border-rose-200/70 bg-gradient-to-br from-[#FFFDF9] to-[#FAF3E8]/80 p-4 dark:border-white/10 dark:from-white/[0.04] dark:to-white/[0.02]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {tier.level_range}
                </span>
                <span className="rounded-md border border-amber-300/70 bg-amber-100/80 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-900 uppercase dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-300">
                  {copy.approxTag}
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="font-mono-tabular text-3xl font-black tracking-tight text-amber-700 dark:text-amber-300">
                  {tier.fee_usd}
                </span>
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  ({copy.approxTag})
                </span>
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{getGuaranteeText(tier)}</span>
              </p>
            </div>
          ))}
        </div>

        {/* Prominent Approx. & Final Owner Decision Banner */}
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-rose-300/75 bg-gradient-to-r from-rose-50/90 via-amber-50/85 to-rose-50/75 p-4 dark:border-amber-400/35 dark:from-rose-500/12 dark:via-amber-500/10 dark:to-rose-500/10">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#9F1239] dark:text-amber-300" />
          <div>
            <p className="font-display text-sm font-extrabold text-slate-950 dark:text-white">
              {copy.approxNoticeTitle}
            </p>
            <p className="mt-1 text-xs leading-relaxed font-medium text-slate-700 dark:text-slate-200">
              {copy.approxNoticeBody}
            </p>
          </div>
        </div>

        {/* Strict Policy Rule Explanation + Direct Owner Contact Guidance */}
        <div className="mt-6 grid grid-cols-1 gap-5 border-t border-rose-100 pt-6 dark:border-white/10 lg:grid-cols-12">
          {/* Left: Clear Policy Rule Notice */}
          <div className="rounded-2xl border border-amber-300/60 bg-amber-50/75 p-5 dark:border-amber-400/25 dark:bg-amber-400/[0.07] lg:col-span-6">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-300">
              <ShieldCheck className="h-5 w-5 shrink-0" />
              <h3 className="font-display text-base font-extrabold sm:text-lg">
                {copy.ruleHeading}
              </h3>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {copy.ruleBody}
            </p>
            <ul className="mt-4 space-y-2.5 border-t border-amber-200/70 pt-3.5 dark:border-amber-400/15">
              {[copy.bullet1, copy.bullet2, copy.bullet3].map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-2 text-xs leading-relaxed font-medium text-slate-700 dark:text-slate-300"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Right: Direct Owner Contact Channels (WhatsApp + Poppo ID 2931185) */}
          <div className="flex flex-col justify-between rounded-2xl border border-rose-200/80 bg-gradient-to-br from-[#FFFDF9] via-[#FFF6F0] to-[#FDF2E5] p-5 dark:border-rose-400/20 dark:from-[#1E1824] dark:via-[#1B1722] dark:to-[#221A20] lg:col-span-6">
            <div>
              <h3 className="font-display text-base font-extrabold text-slate-950 dark:text-white sm:text-lg">
                {copy.contactHeading}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {copy.contactSub}
              </p>

              <div className="mt-4 space-y-3">
                {/* WhatsApp Owner Contact Card */}
                <div className="flex items-start gap-3.5 rounded-xl border border-emerald-300/70 bg-emerald-50/85 p-3.5 dark:border-emerald-400/25 dark:bg-emerald-500/10">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
                    <MessageCircle className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-extrabold text-emerald-950 dark:text-emerald-200">
                      {copy.whatsappTitle}
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-emerald-900/85 dark:text-emerald-200/80">
                      {copy.whatsappDesc}
                    </p>
                  </div>
                </div>

                {/* Official Poppo ID 2931185 Card with Copy Button */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300/75 bg-white/95 p-3.5 shadow-xs dark:border-amber-400/30 dark:bg-[#14121B]">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#9F1239] to-[#C8923E] text-white shadow-xs">
                      <Radio className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-600 dark:text-slate-400">
                        {copy.poppoTitle}
                      </div>
                      <div className="font-mono-tabular text-xl font-black tracking-widest text-[#9F1239] dark:text-amber-300">
                        {agencyId}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                        {copy.poppoDesc}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onCopyAgencyId}
                    className="btn-shimmer inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{copy.copyId}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
