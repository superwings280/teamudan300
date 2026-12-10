import { CheckCircle2, Copy, MessageCircle, Radio, ShieldCheck, Info } from "lucide-react";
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
    eyebrow: "Official Exit Rules · Strict Policy Only",
    ruleBadge: "Policy Rules Only · No Online Form",
    ruleHeading: "NOC Is Granted Strictly Under These Level Rules Only",
    ruleBody:
      "We do not accept online NOC request forms on this portal. Agency exit / NOC is approved strictly according to your Poppo Live level tier shown above. To discuss or initiate your NOC, please contact the Agency Owner directly.",
    contactHeading: "Talk Directly to the Agency Owner",
    contactSub:
      "Connect directly on WhatsApp or message our official Poppo Live ID for verified NOC guidance and settlement.",
    whatsappTitle: "Agency Owner (WhatsApp)",
    whatsappDesc: "Message the Agency Owner directly on your official WhatsApp contact with your Host ID and current level.",
    poppoTitle: "Official Poppo Live ID",
    poppoDesc: "Message directly on Poppo Live ID to verify your tier and complete NOC discussion.",
    copyId: "Copy Poppo ID",
    bullet1: "NOC is issued strictly as per the 4 fixed Live Level tiers above — no exceptions outside policy.",
    bullet2: "Zero objection release is guaranteed once your level tier settlement is confirmed with the Owner.",
    bullet3: "Do not submit requests to third parties; always communicate directly with the Agency Owner.",
  },
  hi: {
    eyebrow: "आधिकारिक एग्ज़िट नियम · केवल पॉलिसी अनुसार NOC",
    ruleBadge: "केवल नियम जानकारी · ऑनलाइन फॉर्म बंद",
    ruleHeading: "NOC केवल ऊपर दिए गए लेवल नियमों पर ही मिलेगी",
    ruleBody:
      "इस पोर्टल पर ऑनलाइन NOC रिक्वेस्ट फॉर्म नहीं लिया जाता है। एजेंसी छोड़ने या NOC के लिए ऊपर दिए गए लाइव लेवल नियम ही लागू होंगे। NOC लेने के लिए आपको सीधे एजेंसी ओनर से संपर्क करना होगा।",
    contactHeading: "सीधे एजेंसी ओनर से बात करें",
    contactSub:
      "NOC के लिए अपने Host ID और करंट लेवल के साथ सीधे ओनर से WhatsApp या आधिकारिक Poppo Live ID पर बात करें।",
    whatsappTitle: "एजेंसी ओनर (WhatsApp)",
    whatsappDesc: "अपने आधिकारिक WhatsApp कॉन्टैक्ट पर सीधे एजेंसी ओनर को मैसेज करें।",
    poppoTitle: "आधिकारिक Poppo Live ID",
    poppoDesc: "NOC की जानकारी और कन्फर्मेशन के लिए सीधे इस Poppo ID पर मैसेज करें।",
    copyId: "Poppo ID कॉपी करें",
    bullet1: "NOC केवल ऊपर दिए गए 4 फिक्स्ड लाइव लेवल नियमों के आधार पर ही दी जाएगी।",
    bullet2: "ओनर के साथ लेवल सेटलमेंट कन्फर्म होने पर बिना किसी आपत्ति (Zero Objection) के रिलीज़ मिलेगा।",
    bullet3: "किसी थर्ड पार्टी को मैसेज न करें — हमेशा सीधे एजेंसी ओनर से ही बात करें।",
  },
  hinglish: {
    eyebrow: "Official Exit Rules · Sirf Policy Rule Par NOC",
    ruleBadge: "No Online Request · Sirf Rule Guide",
    ruleHeading: "NOC Sirf Upar Diye Gaye Rules Par Hi Milegi",
    ruleBody:
      "Portal par online NOC request form lena band kar diya gaya hai. Agency leave ya NOC sirf upar diye gaye Live Level rules aur fixed tiers ke hisaab se hi milegi. NOC ke liye aapko direct Agency Owner se baat karni hogi.",
    contactHeading: "NOC Ke Liye Direct Owner Se Baat Karein",
    contactSub:
      "Apni Host ID aur current live level ke saath seedhe Agency Owner ko WhatsApp ya official Poppo Live ID par message karein.",
    whatsappTitle: "Agency Owner (WhatsApp)",
    whatsappDesc: "Direct Agency Owner ke WhatsApp par message karke apni Host ID aur level details share karein.",
    poppoTitle: "Official Poppo Live ID",
    poppoDesc: "Poppo Live app par seedhe is official ID par message karke Owner se baat karein.",
    copyId: "Copy Poppo ID",
    bullet1: "NOC strictly upar diye gaye 4 Live Level rules ke hisaab se hi approve hogi.",
    bullet2: "Owner se level tier settlement confirm hone ke baad bina kisi objection ke guaranteed release milega.",
    bullet3: "Kisi aur agent ya third-party ko request na bhejein — hamesha direct Owner se hi baat karein.",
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
        {/* 4 Fixed Guaranteed Leave Tiers (Read-Only Policy Rules) */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tiers.map((tier) => (
            <div
              key={tier.tier_id}
              className="rounded-xl border border-rose-200/70 bg-gradient-to-br from-[#FFFDF9] to-[#FAF3E8]/80 p-4 dark:border-white/10 dark:from-white/[0.04] dark:to-white/[0.02]"
            >
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {tier.level_range}
              </div>
              <div className="font-mono-tabular mt-2 text-3xl font-black tracking-tight text-amber-700 dark:text-amber-300">
                {tier.fee_usd}
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{getGuaranteeText(tier)}</span>
              </p>
            </div>
          ))}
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
