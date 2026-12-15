import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  CheckCircle2,
  EyeOff,
  Gamepad2,
  Lightbulb,
  MessageSquarePlus,
  Send,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { submitCreatorFeedback } from "../lib/api";
import type { CreatorFeedbackRecord, LanguageCode } from "../types/portal";

interface FeatureSuggestionBannerProps {
  lang: LanguageCode;
  agencyName: string;
  onToast: (message: string) => void;
  onJumpToFullFeedback?: () => void;
}

type SuggestionTopicId = "tools" | "party" | "games" | "experience";

interface SuggestionTopic {
  id: SuggestionTopicId;
  icon: typeof Wrench;
  label: Record<LanguageCode, string>;
  promptExample: Record<LanguageCode, string>;
  prefix: Record<LanguageCode, string>;
}

const SUGGESTION_TOPICS: SuggestionTopic[] = [
  {
    id: "tools",
    icon: Wrench,
    label: {
      en: "Creator Tools & Calculators",
      hi: "क्रिएटर टूल्स और कैलकुलेटर",
      hinglish: "Creator Tools & Calculators",
    },
    promptExample: {
      en: "Bean-to-INR calculators, target trackers, or schedule planners",
      hi: "बीन्स कैलकुलेटर, टारगेट ट्रैकर या लाइव शेड्यूल प्लानर",
      hinglish: "Beans calculator, target tracker ya schedule planner tools",
    },
    prefix: {
      en: "[Feature/Tool Request: Creator Tools] ",
      hi: "[सुझाव: क्रिएटर टूल्स] ",
      hinglish: "[Feature/Tool Request: Creator Tools] ",
    },
  },
  {
    id: "party",
    icon: Sparkles,
    label: {
      en: "Live Party Room Effects",
      hi: "लाइव पार्टी रूम फीचर्स",
      hinglish: "Live Party Room Features",
    },
    promptExample: {
      en: "New seat animations, custom emojis, baggage props, or room themes",
      hi: "नए सीट एनिमेशन, कस्टम इमोजी, प्रॉप्स या रूम थीम",
      hinglish: "Naye seat effects, custom emojis, baggage props ya room themes",
    },
    prefix: {
      en: "[Feature/Tool Request: Live Party Room] ",
      hi: "[सुझाव: लाइव पार्टी रूम] ",
      hinglish: "[Feature/Tool Request: Live Party Room] ",
    },
  },
  {
    id: "games",
    icon: Gamepad2,
    label: {
      en: "Mini Games & Rewards",
      hi: "मिनी गेम्स और रिवॉर्ड्स",
      hinglish: "Mini Games & Rewards",
    },
    promptExample: {
      en: "New spin modes, XP challenges, daily tasks, or party mini-games",
      hi: "नए स्पिन मोड, XP चैलेंज, डेली टास्क या पार्टी मिनी-गेम्स",
      hinglish: "Naye spin modes, XP challenges, daily tasks ya party mini-games",
    },
    prefix: {
      en: "[Feature/Tool Request: Games & Rewards] ",
      hi: "[सुझाव: गेम्स और रिवॉर्ड्स] ",
      hinglish: "[Feature/Tool Request: Games & Rewards] ",
    },
  },
  {
    id: "experience",
    icon: Lightbulb,
    label: {
      en: "Portal Design & Speed",
      hi: "पोर्टल डिज़ाइन और सुधार",
      hinglish: "Portal UI & New Ideas",
    },
    promptExample: {
      en: "Navigation shortcuts, notifications, or mobile usability ideas",
      hi: "नेविगेशन शॉर्टकट, नोटिफिकेशन या मोबाइल उपयोग में सुधार",
      hinglish: "Shortcuts, notifications, mobile layout ya koi naya idea",
    },
    prefix: {
      en: "[Feature/Tool Request: Portal Improvement] ",
      hi: "[सुझाव: पोर्टल सुधार] ",
      hinglish: "[Feature/Tool Request: Portal Improvement] ",
    },
  },
];

const BANNER_COPY: Record<
  LanguageCode,
  {
    eyebrow: string;
    heading: string;
    subheading: string;
    ctaPrimary: string;
    ctaSecondary: string;
    topicPromptLabel: string;
    modalTitle: string;
    modalSubtitle: string;
    topicSelectLabel: string;
    anonymousLabel: string;
    hostIdLabel: string;
    hostNameLabel: string;
    messageLabel: string;
    messagePlaceholder: string;
    submitLabel: string;
    submittingLabel: string;
    receiptTitle: string;
    receiptSub: string;
    footerNote: string;
    errorShort: string;
    errorIdentity: string;
  }
> = {
  en: {
    eyebrow: "Community Co-Creation · Help Us Build What You Need",
    heading: "What New Features or Tools Do You Want Next?",
    subheading:
      "Tell us which tools, party room effects, mini-games, or creator utilities would help you most. Every user suggestion goes directly to our roadmap team.",
    ctaPrimary: "Suggest a Feature / Tool",
    ctaSecondary: "Open Full Feedback Box",
    topicPromptLabel: "Active community idea focus",
    modalTitle: "Suggest a Feature or Tool",
    modalSubtitle: "Share what you want added or improved — your idea shapes upcoming updates.",
    topicSelectLabel: "Select Area (Optional)",
    anonymousLabel: "Submit Anonymously (no ID needed)",
    hostIdLabel: "User / Host ID (Optional if Name entered)",
    hostNameLabel: "Your Name",
    messageLabel: "Describe the feature or tool you want *",
    messagePlaceholder:
      "Example: Add a daily target bean calculator, new party seat reactions, or a quick room scheduler...",
    submitLabel: "Send Suggestion",
    submittingLabel: "Sending...",
    receiptTitle: "Thank you for helping us improve!",
    receiptSub: "Your feature suggestion is saved and forwarded to Admin review.",
    footerNote: "Saved directly to Management Inbox · Live updates based on user requests",
    errorShort: "Please describe your idea in at least 4 characters.",
    errorIdentity: "Enter your Name or ID, or switch on Anonymous mode.",
  },
  hi: {
    eyebrow: "कम्युनिटी सुझाव अभियान · प्लेटफ़ॉर्म को बेहतर बनाने में हमारी मदद करें",
    heading: "आप इस प्लेटफ़ॉर्म में कौन-से नए फ़ीचर या टूल्स चाहते हैं?",
    subheading:
      "हमें बताएं कि आपको किस तरह के टूल्स, लाइव पार्टी रूम इफ़ेक्ट्स, मिनी गेम्स या डैशबोर्ड सुविधाएं चाहिए। हर यूज़र का सुझाव सीधे एडमिन टीम तक पहुँचता है।",
    ctaPrimary: "अपना सुझाव भेजें",
    ctaSecondary: "पूरा फ़ीडबैक बॉक्स खोलें",
    topicPromptLabel: "सुझाव विषय",
    modalTitle: "नया फ़ीचर या टूल सुझाएं",
    modalSubtitle: "लिखकर बताएं कि आप क्या नया जुड़वाना या बेहतर करवाना चाहते हैं।",
    topicSelectLabel: "विषय चुनें",
    anonymousLabel: "बिना नाम के भेजें (Anonymous)",
    hostIdLabel: "यूज़र / होस्ट आईडी",
    hostNameLabel: "आपका नाम",
    messageLabel: "आप किस तरह का फ़ीचर या टूल चाहते हैं? *",
    messagePlaceholder:
      "उदाहरण: पार्टी रूम में नया गेम, कस्टम इमोजी, बीन्स कैलकुलेटर या कोई नया टूल...",
    submitLabel: "सुझाव सबमिट करें",
    submittingLabel: "भेजा जा रहा है...",
    receiptTitle: "आपकी मदद के लिए धन्यवाद!",
    receiptSub: "आपका सुझाव सुरक्षित रूप से एडमिन टीम को भेज दिया गया है।",
    footerNote: "सीधे एडमिन इनबॉक्स में सेव · हर यूज़र की राय से नए अपडेट",
    errorShort: "कृपया कम से कम 4 अक्षरों में अपना सुझाव लिखें।",
    errorIdentity: "कृपया अपना नाम या आईडी लिखें, या Anonymous विकल्प चुनें।",
  },
  hinglish: {
    eyebrow: "User Suggestion Drive · Platform Behtar Banane Mein Humari Madad Karein",
    heading: "Aap Aur Kis Tarah Ke Features ya Tools Chahte Hain?",
    subheading:
      "Batayein ki aapko kaunse naye tools, live party room effects, mini-games ya dashboard features chahiye. Har user ka suggestion seedha admin roadmap mein jaata hai.",
    ctaPrimary: "Feature / Tool Suggest Karein",
    ctaSecondary: "Full Feedback Box",
    topicPromptLabel: "Trending Suggestion Topic",
    modalTitle: "Naya Feature ya Tool Suggest Karein",
    modalSubtitle: "Apna idea share karein — aapke suggestion se next update decide hoga.",
    topicSelectLabel: "Category Chunein",
    anonymousLabel: "Anonymous Bhejein (bina naam/ID)",
    hostIdLabel: "User / Host ID",
    hostNameLabel: "Aapka Name",
    messageLabel: "Aap kaisa feature ya tool chahte hain? *",
    messagePlaceholder:
      "Example: Live party ke liye naye mini games, earning calculator tool, custom effects ya quick shortcuts...",
    submitLabel: "Suggestion Bhejein",
    submittingLabel: "Bhej rahe hain...",
    receiptTitle: "Madad karne ke liye shukriya!",
    receiptSub: "Aapka suggestion save ho gaya hai aur Admin review inbox mein pahunch gaya hai.",
    footerNote: "Direct Admin Inbox Sync · Users ke feedback se naye tools aur updates",
    errorShort: "Kripya kam se kam 4 characters mein apna suggestion likhein.",
    errorIdentity: "Apna Name ya ID likhein, ya Anonymous mode on karein.",
  },
};

export function FeatureSuggestionBanner({
  lang,
  agencyName,
  onToast,
  onJumpToFullFeedback,
}: FeatureSuggestionBannerProps) {
  const prefersReducedMotion = useReducedMotion();
  const copy = BANNER_COPY[lang] || BANNER_COPY.en;

  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedTopicId, setSelectedTopicId] = useState<SuggestionTopicId>("tools");
  const [anonymous, setAnonymous] = useState(true);
  const [hostId, setHostId] = useState("");
  const [hostName, setHostName] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<CreatorFeedbackRecord | null>(null);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setSpotlightIndex((prev) => (prev + 1) % SUGGESTION_TOPICS.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (!composerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setComposerOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [composerOpen]);

  const activeSpotlight = SUGGESTION_TOPICS[spotlightIndex];
  const selectedTopic =
    SUGGESTION_TOPICS.find((t) => t.id === selectedTopicId) || SUGGESTION_TOPICS[0];

  const openComposerWithTopic = (topicId: SuggestionTopicId) => {
    setSelectedTopicId(topicId);
    setError("");
    setReceipt(null);
    setComposerOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setReceipt(null);

    const trimmedMsg = message.trim();
    if (trimmedMsg.length < 4) {
      setError(copy.errorShort);
      return;
    }
    if (!anonymous && !hostName.trim() && !hostId.trim()) {
      setError(copy.errorIdentity);
      return;
    }

    const prefixedMessage = `${selectedTopic.prefix[lang]}${trimmedMsg}`.slice(0, 2000);

    setSubmitting(true);
    try {
      const res = await submitCreatorFeedback({
        category: "SUGGESTION",
        rating: 5,
        hostId: hostId.trim(),
        hostName: hostName.trim(),
        anonymous,
        message: prefixedMessage,
      });
      setReceipt(res.record);
      setMessage("");
      if (!anonymous) {
        setHostId("");
        setHostName("");
      }
      onToast(
        lang === "hinglish"
          ? "Aapka feature suggestion save ho gaya hai! Shukriya."
          : lang === "hi"
            ? "आपका सुझाव सफलतापूर्वक भेज दिया गया है! धन्यवाद।"
            : "Thank you! Your feature suggestion has been submitted."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit suggestion.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <motion.section
        aria-label="User Feature and Tool Suggestion Banner"
        initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="mt-6"
      >
        <div className="relative overflow-hidden rounded-3xl border border-[#DFB968]/80 bg-gradient-to-br from-[#FFF9ED] via-[#FFFDF9] to-[#FBF0F2] p-5 shadow-[0_22px_50px_-24px_rgba(157,43,72,0.28)] sm:p-7 dark:border-[#D4A85B]/35 dark:from-[#211923] dark:via-[#191620] dark:to-[#24131D] dark:shadow-[0_24px_54px_-24px_rgba(0,0,0,0.65)]">
          {/* Top Hairline Champagne Shimmer */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#D4A85B] to-transparent opacity-80"
          />

          <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            {/* Left Editorial Message + Rotating Spotlight */}
            <div className="max-w-2xl">
              <p className="text-xs font-extrabold tracking-wide text-[#9D2B48] dark:text-[#F3CE7B]">
                {copy.eyebrow}
              </p>

              <h2 className="font-display mt-1.5 text-xl font-extrabold tracking-tight text-stone-950 sm:text-2xl lg:text-[1.75rem] dark:text-stone-50">
                {copy.heading}
              </h2>

              <p className="mt-2 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
                {copy.subheading}
              </p>

              {/* Rotating Prompt Strip */}
              <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#E6D7C2] bg-[#FFFDF9]/90 px-3.5 py-2.5 text-xs dark:border-white/10 dark:bg-white/[0.04]">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-[#9D2B48] dark:text-[#F3CE7B]">
                  <Lightbulb className="h-3.5 w-3.5 shrink-0" />
                  <span>{copy.topicPromptLabel}:</span>
                </span>
                <span className="font-semibold text-stone-800 dark:text-stone-200">
                  {activeSpotlight.label[lang]} —{" "}
                  <span className="font-normal text-stone-600 dark:text-stone-400">
                    {activeSpotlight.promptExample[lang]}
                  </span>
                </span>
              </div>
            </div>

            {/* Right Interactive Topic Quick-Launchers + Primary CTA */}
            <div className="flex shrink-0 flex-col gap-3 lg:w-[390px]">
              <div className="grid grid-cols-2 gap-2">
                {SUGGESTION_TOPICS.map((topic, idx) => {
                  const Icon = topic.icon;
                  const isHighlighted = idx === spotlightIndex;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => openComposerWithTopic(topic.id)}
                      className={`group flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-all ${
                        isHighlighted
                          ? "border-[#B8863B]/75 bg-[#FAF0DE] text-stone-950 shadow-xs dark:border-[#D4A85B]/60 dark:bg-[#D4A85B]/16 dark:text-stone-50"
                          : "border-[#E6D7C2] bg-[#FFFDF9]/90 text-stone-800 hover:border-[#B8863B]/65 hover:bg-[#FAF0DE]/70 dark:border-white/10 dark:bg-white/[0.04] dark:text-stone-200 dark:hover:border-white/25 dark:hover:bg-white/[0.08]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 text-[#9D2B48] dark:text-[#F3CE7B]" />
                      <span className="line-clamp-1">{topic.label[lang]}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
                <motion.button
                  whileHover={{ y: -1.5, scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={() => openComposerWithTopic(activeSpotlight.id)}
                  className="btn-shimmer btn-luxury-primary inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-extrabold text-[#FDFBF7] shadow-sm whitespace-nowrap"
                >
                  <MessageSquarePlus className="h-4 w-4 shrink-0" />
                  <span>{copy.ctaPrimary}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </motion.button>

                {onJumpToFullFeedback && (
                  <button
                    type="button"
                    onClick={onJumpToFullFeedback}
                    className="inline-flex min-h-[40px] items-center justify-center rounded-xl px-3 py-1.5 text-xs font-bold text-[#8B213D] underline-offset-4 transition-colors hover:underline dark:text-[#F3CE7B]"
                  >
                    {copy.ctaSecondary}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 border-t border-[#EADCC8]/80 pt-3 text-[11px] font-medium text-stone-600 dark:border-white/10 dark:text-stone-400">
            {agencyName || "TEAM UDAN"} · {copy.footerNote}
          </div>
        </div>
      </motion.section>

      {/* INTERACTIVE QUICK SUGGESTION COMPOSER MODAL */}
      <AnimatePresence>
        {composerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label={copy.modalTitle}
            onClick={(e) => {
              if (e.target === e.currentTarget) setComposerOpen(false);
            }}
          >
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E4D9C8] bg-[#FFFDF9] p-5 shadow-2xl sm:p-6 dark:border-white/12 dark:bg-[#171826]"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-extrabold text-[#9D2B48] dark:text-[#F3CE7B]">
                    {agencyName || "TEAM UDAN"} · Roadmap Suggestion
                  </p>
                  <h3 className="font-display mt-0.5 text-xl font-extrabold text-stone-950 dark:text-white">
                    {copy.modalTitle}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                    {copy.modalSubtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  aria-label="Close suggestion modal"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E4D9C8] bg-[#FAF4EC] text-stone-700 hover:bg-[#F3E8D8] dark:border-white/12 dark:bg-white/5 dark:text-stone-300 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {/* Focus Area Selector */}
                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                    {copy.topicSelectLabel}
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {SUGGESTION_TOPICS.map((topic) => {
                      const Icon = topic.icon;
                      const active = selectedTopicId === topic.id;
                      return (
                        <button
                          key={topic.id}
                          type="button"
                          onClick={() => setSelectedTopicId(topic.id)}
                          className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors ${
                            active
                              ? "border-[#9D2B48] bg-[#F9ECEE] text-[#7A1E36] dark:border-[#D4A85B] dark:bg-[#D4A85B]/15 dark:text-[#F3CE7B]"
                              : "border-[#E4D9C8] bg-white text-stone-800 hover:border-[#D4A85B] dark:border-white/12 dark:bg-[#1A1824] dark:text-stone-200 dark:hover:border-white/25"
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{topic.label[lang]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Anonymous Mode Toggle */}
                <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#E4D9C8] bg-[#FAF4EA]/75 px-3.5 py-2.5 text-xs font-semibold text-stone-800 dark:border-white/10 dark:bg-white/[0.04] dark:text-stone-200">
                  <input
                    type="checkbox"
                    checked={anonymous}
                    onChange={(e) => setAnonymous(e.target.checked)}
                    className="h-4 w-4 accent-[#9D2B48]"
                  />
                  <EyeOff className="h-3.5 w-3.5 text-[#9D2B48] dark:text-[#F3CE7B]" />
                  <span>{copy.anonymousLabel}</span>
                </label>

                {!anonymous && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="quickSugName"
                        className="mb-1 block text-xs font-semibold text-stone-700 dark:text-stone-300"
                      >
                        {copy.hostNameLabel}
                      </label>
                      <input
                        id="quickSugName"
                        type="text"
                        value={hostName}
                        onChange={(e) => setHostName(e.target.value)}
                        placeholder="e.g. Riya / Rahul"
                        className="w-full rounded-xl border border-[#E4D9C8] bg-white px-3.5 py-2.5 text-sm text-stone-950 placeholder:text-stone-400 focus:border-[#9D2B48] focus:outline-none dark:border-white/12 dark:bg-[#13121A] dark:text-white dark:placeholder:text-stone-500"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="quickSugHostId"
                        className="mb-1 block text-xs font-semibold text-stone-700 dark:text-stone-300"
                      >
                        {copy.hostIdLabel}
                      </label>
                      <input
                        id="quickSugHostId"
                        type="text"
                        value={hostId}
                        onChange={(e) => setHostId(e.target.value)}
                        placeholder="e.g. 48291034"
                        className="font-mono-tabular w-full rounded-xl border border-[#E4D9C8] bg-white px-3.5 py-2.5 text-sm text-stone-950 placeholder:text-stone-400 focus:border-[#9D2B48] focus:outline-none dark:border-white/12 dark:bg-[#13121A] dark:text-white dark:placeholder:text-stone-500"
                      />
                    </div>
                  </div>
                )}

                {/* Suggestion Textarea */}
                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label
                      htmlFor="quickSugMessage"
                      className="text-xs font-semibold text-stone-700 dark:text-stone-300"
                    >
                      {copy.messageLabel}
                    </label>
                    <span className="font-mono-tabular text-[11px] text-stone-500 dark:text-stone-400">
                      {message.length}/2000
                    </span>
                  </div>
                  <textarea
                    id="quickSugMessage"
                    rows={4}
                    required
                    maxLength={2000}
                    autoFocus
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={copy.messagePlaceholder}
                    className="w-full rounded-xl border border-[#E4D9C8] bg-white px-3.5 py-3 text-sm text-stone-950 placeholder:text-stone-400 focus:border-[#9D2B48] focus:outline-none dark:border-white/12 dark:bg-[#13121A] dark:text-white dark:placeholder:text-stone-500"
                  />
                </div>

                {error && (
                  <p className="rounded-xl border border-[#9D2B48]/30 bg-[#F9ECEE] px-3.5 py-2.5 text-xs font-semibold text-[#7A1E36] dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200">
                    {error}
                  </p>
                )}

                {receipt && (
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-3.5 dark:border-emerald-500/35 dark:bg-emerald-500/10">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>{copy.receiptTitle}</span>
                      </div>
                      <span className="font-mono-tabular text-[11px] font-bold text-amber-800 dark:text-amber-300">
                        {receipt.feedback_id}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-stone-700 dark:text-stone-300">
                      {copy.receiptSub}
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setComposerOpen(false)}
                    className="min-h-[44px] rounded-xl border border-[#E4D9C8] px-4 py-2 text-xs font-bold text-stone-700 hover:bg-[#FAF4EC] dark:border-white/12 dark:text-stone-300 dark:hover:bg-white/5"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-luxury-primary btn-shimmer inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold text-[#FDFBF7] disabled:opacity-60 whitespace-nowrap"
                  >
                    <Send className="h-3.5 w-3.5 shrink-0" />
                    <span>{submitting ? copy.submittingLabel : copy.submitLabel}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
