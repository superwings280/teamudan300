import { useEffect, useRef, useState } from "react";
import type { FormEvent, PointerEvent, TouchEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Crown,
  EyeOff,
  Gamepad2,
  Lightbulb,
  MessageCircle,
  MessageSquarePlus,
  Send,
  Sparkles,
  Users,
  Wrench,
  X,
} from "lucide-react";
import royalAgencyBanner from "../assets/images/royal_agency_banner.jpg";
import royalSuggestionBanner from "../assets/images/royal_suggestion_banner.jpg";
import { submitAgencyApplication, submitCreatorFeedback } from "../lib/api";
import type {
  AgencyApplicationRecord,
  CreatorFeedbackRecord,
  LanguageCode,
} from "../types/portal";

interface PartyLobbySlideBannerProps {
  lang?: LanguageCode;
  agencyName?: string;
  userPartyId?: string;
  userName?: string;
  onToast: (message: string) => void;
}

type SlideId = "agency" | "suggestion";
type SuggestionTopicId = "tools" | "party" | "games" | "experience";

interface SuggestionTopic {
  id: SuggestionTopicId;
  icon: typeof Wrench;
  label: Record<LanguageCode, string>;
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
      en: "Party Effects & Baggage",
      hi: "पार्टी इफ़ेक्ट्स और बैगेज",
      hinglish: "Party Effects & Baggage",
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
      en: "Portal UI & Speed",
      hi: "पोर्टल डिज़ाइन और सुधार",
      hinglish: "Portal UI & Speed",
    },
    prefix: {
      en: "[Feature/Tool Request: Portal Improvement] ",
      hi: "[सुझाव: पोर्टल सुधार] ",
      hinglish: "[Feature/Tool Request: Portal Improvement] ",
    },
  },
];

const SLIDE_COPY: Record<
  LanguageCode,
  {
    agency: {
      tabLabel: string;
      eyebrow: string;
      title: string;
      perks: [string, string, string];
      cta: string;
    };
    suggestion: {
      tabLabel: string;
      eyebrow: string;
      title: string;
      perks: [string, string, string];
      cta: string;
    };
    agencyModal: {
      eyebrow: string;
      title: string;
      sub: string;
      agencyNameLabel: string;
      agencyNamePlaceholder: string;
      whatsappLabel: string;
      whatsappPlaceholder: string;
      hostCountLabel: string;
      hostCountPlaceholder: string;
      submitBtn: string;
      submittingBtn: string;
      closeBtn: string;
      errorAgencyName: string;
      errorWhatsapp: string;
      errorHostCount: string;
      receiptTitle: string;
      receiptDesc: string;
      applyAnotherBtn: string;
    };
    suggestionModal: {
      eyebrow: string;
      title: string;
      sub: string;
      topicLabel: string;
      anonymousLabel: string;
      nameLabel: string;
      idLabel: string;
      messageLabel: string;
      messagePlaceholder: string;
      submitBtn: string;
      submittingBtn: string;
      closeBtn: string;
      errorShort: string;
      errorIdentity: string;
      receiptTitle: string;
      receiptDesc: string;
      sendAnotherBtn: string;
    };
  }
> = {
  en: {
    agency: {
      tabLabel: "Advance Agency",
      eyebrow: "Advance Agency Partner · Priority Desk",
      title: "Run Your Own Agency? Click to Apply for Special ID & Special Profile",
      perks: ["Special Agency ID", "Special Profile Badge", "Fast Host Onboarding"],
      cta: "Apply Now",
    },
    suggestion: {
      tabLabel: "Suggest Feature",
      eyebrow: "User Suggestion Drive · Help Us Build",
      title: "Which New Features, Party Effects, or Tools Do You Want Next?",
      perks: ["Creator Tools", "Party Room Effects", "Mini Games"],
      cta: "Suggest Idea",
    },
    agencyModal: {
      eyebrow: "Advance Agency Registration",
      title: "Advance Agency Apply Form",
      sub: "Fill your agency details below — saved directly to the Admin Portal for Special ID & Special Profile review.",
      agencyNameLabel: "Agency Name *",
      agencyNamePlaceholder: "e.g. Royal Star Agency",
      whatsappLabel: "WhatsApp Number *",
      whatsappPlaceholder: "e.g. +91 98765 43210",
      hostCountLabel: "Number Of Host *",
      hostCountPlaceholder: "e.g. 25",
      submitBtn: "Submit Application",
      submittingBtn: "Submitting...",
      closeBtn: "Close",
      errorAgencyName: "Please enter your Agency Name (at least 2 characters).",
      errorWhatsapp: "Please enter a valid WhatsApp Number (at least 7 digits).",
      errorHostCount: "Please enter how many hosts you have (at least 1).",
      receiptTitle: "Advance Application Received!",
      receiptDesc:
        "Your application is saved directly to the Management Portal for Special ID & Special Profile allocation.",
      applyAnotherBtn: "Submit Another",
    },
    suggestionModal: {
      eyebrow: "Platform Roadmap Suggestion",
      title: "Suggest a Feature or Tool",
      sub: "Tell us what new tools, live party effects, or mini-games you want added next.",
      topicLabel: "Choose Category",
      anonymousLabel: "Submit Anonymously (hide my Name & Party ID)",
      nameLabel: "Your Name",
      idLabel: "Team Party / Host ID",
      messageLabel: "What feature or tool do you want? *",
      messagePlaceholder:
        "Example: Add new party seat animations, a daily bean calculator, or new mini-games...",
      submitBtn: "Send Suggestion",
      submittingBtn: "Sending...",
      closeBtn: "Close",
      errorShort: "Please describe your idea in at least 4 characters.",
      errorIdentity: "Enter your Name or Party ID, or switch on Anonymous mode.",
      receiptTitle: "Thank you for helping us improve!",
      receiptDesc: "Your suggestion is saved directly to the Admin Feedback Inbox.",
      sendAnotherBtn: "Send Another Idea",
    },
  },
  hi: {
    agency: {
      tabLabel: "एडवांस एजेंसी",
      eyebrow: "एडवांस एजेंसी पार्टनर · स्पेशल ऑफर",
      title: "एजेंसी चलाना चाहते हैं? स्पेशल ID और स्पेशल प्रोफ़ाइल के लिए अप्लाई करें",
      perks: ["स्पेशल एजेंसी ID", "स्पेशल प्रोफ़ाइल बैज", "तेज़ होस्ट सपोर्ट"],
      cta: "अप्लाई करें",
    },
    suggestion: {
      tabLabel: "सुझाव भेजें",
      eyebrow: "यूज़र सुझाव अभियान · हमारी मदद करें",
      title: "आप प्लेटफ़ॉर्म में कौन-से नए फ़ीचर, टूल्स या पार्टी इफ़ेक्ट्स चाहते हैं?",
      perks: ["क्रिएटर टूल्स", "पार्टी रूम इफ़ेक्ट्स", "मिनी गेम्स"],
      cta: "सुझाव दें",
    },
    agencyModal: {
      eyebrow: "एडवांस एजेंसी पंजीकरण",
      title: "एडवांस एजेंसी आवेदन फ़ॉर्म",
      sub: "नीचे अपनी एजेंसी की जानकारी भरें — आवेदन सीधे एडमिन पोर्टल में सेव होगा।",
      agencyNameLabel: "एजेंसी का नाम (Agency Name) *",
      agencyNamePlaceholder: "उदा. Royal Star Agency",
      whatsappLabel: "व्हाट्सएप नंबर (WhatsApp) *",
      whatsappPlaceholder: "उदा. +91 98765 43210",
      hostCountLabel: "होस्ट की संख्या (Number Of Host) *",
      hostCountPlaceholder: "उदा. 25",
      submitBtn: "आवेदन सबमिट करें",
      submittingBtn: "सबमिट हो रहा है...",
      closeBtn: "बंद करें",
      errorAgencyName: "कृपया एजेंसी का नाम लिखें (कम से कम 2 अक्षर)।",
      errorWhatsapp: "कृपया सही व्हाट्सएप नंबर लिखें (कम से कम 7 अंक)।",
      errorHostCount: "कृपया होस्ट की संख्या लिखें (कम से कम 1)।",
      receiptTitle: "आपका एडवांस आवेदन प्राप्त हो गया!",
      receiptDesc:
        "आपका आवेदन सीधे मैनेजमेंट पोर्टल में सेव कर लिया गया है। हमारी टीम जल्द संपर्क करेगी।",
      applyAnotherBtn: "नया आवेदन भरें",
    },
    suggestionModal: {
      eyebrow: "नया फ़ीचर सुझाव डेस्क",
      title: "नया फ़ीचर या टूल सुझाएं",
      sub: "बताएं कि आप पार्टी रूम या पोर्टल में कौन-से नए टूल्स और सुविधाएं चाहते हैं।",
      topicLabel: "विषय चुनें",
      anonymousLabel: "बिना नाम के भेजें (Anonymous)",
      nameLabel: "आपका नाम",
      idLabel: "टीम पार्टी / होस्ट ID",
      messageLabel: "आप किस तरह का फ़ीचर या टूल चाहते हैं? *",
      messagePlaceholder:
        "उदाहरण: पार्टी रूम में नया गेम, कस्टम इमोजी, बीन्स कैलकुलेटर या कोई नया टूल...",
      submitBtn: "सुझाव सबमिट करें",
      submittingBtn: "भेजा जा रहा है...",
      closeBtn: "बंद करें",
      errorShort: "कृपया कम से कम 4 अक्षरों में अपना सुझाव लिखें।",
      errorIdentity: "अपना नाम या पार्टी ID लिखें, या Anonymous चुनें।",
      receiptTitle: "आपकी मदद के लिए धन्यवाद!",
      receiptDesc: "आपका सुझाव सुरक्षित रूप से एडमिन इनबॉक्स में सेव हो गया है।",
      sendAnotherBtn: "एक और सुझाव भेजें",
    },
  },
  hinglish: {
    agency: {
      tabLabel: "Advance Agency",
      eyebrow: "Advance Agency Partner · Priority Desk",
      title: "Agency Ke Liye Ichhuk Hain? Click Karke Special ID & Special Profile Ke Liye Apply Karein",
      perks: ["Special Agency ID", "Special Profile Badge", "Priority Onboarding"],
      cta: "Apply Now",
    },
    suggestion: {
      tabLabel: "Feature Suggest",
      eyebrow: "User Suggestion Drive · Platform Upgrade",
      title: "Aap Party Section & Portal Mein Kaunse Naye Features Ya Tools Chahte Hain?",
      perks: ["Creator Tools", "Party Room Effects", "Mini Games"],
      cta: "Suggest Idea",
    },
    agencyModal: {
      eyebrow: "Advance Agency Apply Desk",
      title: "Advance Agency Apply Form",
      sub: "Neeche apni details bharein — aapki application seedha Admin Portal mein save hogi.",
      agencyNameLabel: "Agency Name *",
      agencyNamePlaceholder: "e.g. Royal Star Agency",
      whatsappLabel: "WhatsApp Number *",
      whatsappPlaceholder: "e.g. +91 98765 43210",
      hostCountLabel: "Number Of Host *",
      hostCountPlaceholder: "e.g. 25",
      submitBtn: "Application Submit Karein",
      submittingBtn: "Submit Ho Raha Hai...",
      closeBtn: "Band Karein",
      errorAgencyName: "Kripya apni Agency Name likhein (kam se kam 2 characters).",
      errorWhatsapp: "Kripya sahi WhatsApp Number likhein (kam se kam 7 digits).",
      errorHostCount: "Kripya Number Of Host likhein (kam se kam 1).",
      receiptTitle: "Advance Agency Application Submit Ho Gayi!",
      receiptDesc:
        "Aapki application direct Admin Portal mein save ho gayi hai. Special ID & Profile ke liye team contact karegi.",
      applyAnotherBtn: "Ek Aur Apply Karein",
    },
    suggestionModal: {
      eyebrow: "User Feature Suggestion Desk",
      title: "Naya Feature ya Tool Suggest Karein",
      sub: "Batayein ki aapko kaunse naye party effects, tools ya mini-games chahiye.",
      topicLabel: "Category Chunein",
      anonymousLabel: "Anonymous Bhejein (bina naam/ID)",
      nameLabel: "Aapka Name",
      idLabel: "Team Party / Host ID",
      messageLabel: "Aap kaisa feature ya tool chahte hain? *",
      messagePlaceholder:
        "Example: Live party ke liye naye mini games, calculator tool, ya custom effects...",
      submitBtn: "Suggestion Bhejein",
      submittingBtn: "Bhej rahe hain...",
      closeBtn: "Band Karein",
      errorShort: "Kripya kam se kam 4 characters mein apna suggestion likhein.",
      errorIdentity: "Apna Name ya Party ID likhein, ya Anonymous mode on karein.",
      receiptTitle: "Madad karne ke liye shukriya!",
      receiptDesc: "Aapka suggestion seedha Admin Feedback Inbox mein save ho gaya hai.",
      sendAnotherBtn: "Ek Aur Suggestion Bhejein",
    },
  },
};

const SLIDES: SlideId[] = ["agency", "suggestion"];
const AUTO_SLIDE_MS = 5200;

export function PartyLobbySlideBanner({
  lang = "hinglish",
  agencyName = "TEAM UDAN",
  userPartyId = "",
  userName = "",
  onToast,
}: PartyLobbySlideBannerProps) {
  const prefersReducedMotion = useReducedMotion();
  const copy = SLIDE_COPY[lang] || SLIDE_COPY.hinglish;

  const [slideIndex, setSlideIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);
  const [paused, setPaused] = useState(false);

  const [activeModal, setActiveModal] = useState<SlideId | null>(null);

  // Agency form state
  const [formAgencyName, setFormAgencyName] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [hostCount, setHostCount] = useState("");
  const [agencySubmitting, setAgencySubmitting] = useState(false);
  const [agencyError, setAgencyError] = useState("");
  const [agencyReceipt, setAgencyReceipt] = useState<AgencyApplicationRecord | null>(null);

  // Suggestion form state
  const [selectedTopicId, setSelectedTopicId] = useState<SuggestionTopicId>("party");
  const [anonymous, setAnonymous] = useState(() => !(userPartyId || userName));
  const [sugHostId, setSugHostId] = useState(userPartyId);
  const [sugHostName, setSugHostName] = useState(userName);
  const [sugMessage, setSugMessage] = useState("");
  const [sugSubmitting, setSugSubmitting] = useState(false);
  const [sugError, setSugError] = useState("");
  const [sugReceipt, setSugReceipt] = useState<CreatorFeedbackRecord | null>(null);

  const touchStartXRef = useRef<number | null>(null);
  const pointerStartXRef = useRef<number | null>(null);
  const didSwipeRef = useRef(false);

  useEffect(() => {
    if (userPartyId && !sugHostId) setSugHostId(userPartyId);
    if (userName && !sugHostName) setSugHostName(userName);
  }, [sugHostId, sugHostName, userName, userPartyId]);

  useEffect(() => {
    if (prefersReducedMotion || paused || activeModal !== null) return;
    const timer = window.setInterval(() => {
      setSlideDirection(1);
      setSlideIndex((prev) => (prev + 1) % SLIDES.length);
    }, AUTO_SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [activeModal, paused, prefersReducedMotion]);

  useEffect(() => {
    if (!activeModal) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveModal(null);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [activeModal]);

  const activeSlide = SLIDES[slideIndex];

  const goToSlide = (nextIndex: number, dir: 1 | -1) => {
    setSlideDirection(dir);
    setSlideIndex((nextIndex + SLIDES.length) % SLIDES.length);
  };

  const openModalForSlide = (id: SlideId) => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    if (id === "agency") {
      setAgencyError("");
      setActiveModal("agency");
      return;
    }
    setSugError("");
    setActiveModal("suggestion");
  };

  const handleSwipeDelta = (delta: number) => {
    if (Math.abs(delta) < 42) return;
    didSwipeRef.current = true;
    window.setTimeout(() => {
      didSwipeRef.current = false;
    }, 280);
    if (delta < 0) {
      goToSlide(slideIndex + 1, 1);
    } else {
      goToSlide(slideIndex - 1, -1);
    }
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    didSwipeRef.current = false;
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    handleSwipeDelta(delta);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    didSwipeRef.current = false;
    pointerStartXRef.current = e.clientX;
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch" || pointerStartXRef.current === null) return;
    const delta = e.clientX - pointerStartXRef.current;
    pointerStartXRef.current = null;
    handleSwipeDelta(delta);
  };

  const handlePointerCancel = () => {
    pointerStartXRef.current = null;
  };

  const handleSubmitAgency = async (e: FormEvent) => {
    e.preventDefault();
    setAgencyError("");

    const cleanName = formAgencyName.trim();
    const cleanPhone = whatsappNumber.trim();
    const parsedHosts = Math.round(Number(hostCount));

    if (cleanName.length < 2) {
      setAgencyError(copy.agencyModal.errorAgencyName);
      return;
    }
    if (cleanPhone.replace(/\D/g, "").length < 7) {
      setAgencyError(copy.agencyModal.errorWhatsapp);
      return;
    }
    if (!Number.isFinite(parsedHosts) || parsedHosts < 1) {
      setAgencyError(copy.agencyModal.errorHostCount);
      return;
    }

    setAgencySubmitting(true);
    try {
      const res = await submitAgencyApplication({
        agencyName: cleanName,
        whatsappNumber: cleanPhone,
        hostCount: parsedHosts,
      });
      setAgencyReceipt(res.record);
      setFormAgencyName("");
      setWhatsappNumber("");
      setHostCount("");
      onToast(res.message);
    } catch (err) {
      setAgencyError(
        err instanceof Error ? err.message : "Could not submit agency application."
      );
    } finally {
      setAgencySubmitting(false);
    }
  };

  const handleSubmitSuggestion = async (e: FormEvent) => {
    e.preventDefault();
    setSugError("");

    const trimmedMsg = sugMessage.trim();
    if (trimmedMsg.length < 4) {
      setSugError(copy.suggestionModal.errorShort);
      return;
    }
    if (!anonymous && !sugHostName.trim() && !sugHostId.trim()) {
      setSugError(copy.suggestionModal.errorIdentity);
      return;
    }

    const topic =
      SUGGESTION_TOPICS.find((t) => t.id === selectedTopicId) || SUGGESTION_TOPICS[0];
    const prefixedMessage = `${topic.prefix[lang]}${trimmedMsg}`.slice(0, 2000);

    setSugSubmitting(true);
    try {
      const res = await submitCreatorFeedback({
        category: "SUGGESTION",
        rating: 5,
        hostId: sugHostId.trim(),
        hostName: sugHostName.trim(),
        anonymous,
        message: prefixedMessage,
      });
      setSugReceipt(res.record);
      setSugMessage("");
      onToast(
        lang === "hinglish"
          ? "Aapka feature suggestion save ho gaya hai! Shukriya."
          : lang === "hi"
            ? "आपका सुझाव सफलतापूर्वक भेज दिया गया है! धन्यवाद।"
            : "Thank you! Your feature suggestion has been submitted."
      );
    } catch (err) {
      setSugError(err instanceof Error ? err.message : "Could not submit suggestion.");
    } finally {
      setSugSubmitting(false);
    }
  };

  return (
    <>
      <section
        aria-label="TEAM PARTY Featured Banners"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => {
          setPaused(false);
          handlePointerCancel();
        }}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={() => setPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        className="relative mx-auto w-full max-w-[985px] touch-pan-y select-none overflow-hidden rounded-2xl border border-[#D4A24C]/70 bg-[#1A0610] shadow-[0_14px_34px_-16px_rgba(32,10,20,0.65)]"
      >
        <div className="relative aspect-[985/270] w-full overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            {activeSlide === "agency" ? (
              <motion.div
                key="slide-agency"
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, x: slideDirection > 0 ? 44 : -44 }
                }
                animate={{ opacity: 1, x: 0 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, x: slideDirection > 0 ? -44 : 44 }
                }
                transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                role="button"
                tabIndex={0}
                onClick={() => openModalForSlide("agency")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openModalForSlide("agency");
                  }
                }}
                className="group relative flex h-full w-full cursor-pointer items-center justify-between gap-2 overflow-hidden px-3 py-1.5 text-[#FFFDF8] focus-visible:ring-2 focus-visible:ring-[#FDE047] focus-visible:outline-none min-[390px]:px-3.5 sm:gap-4 sm:px-6 sm:py-3 lg:px-8 lg:py-4"
              >
                {/* Royal Ruby & 24k Gold Crown Artwork */}
                <img
                  src={royalAgencyBanner}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  decoding="async"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right transition-transform duration-700 group-hover:scale-[1.03]"
                />
                {/* Scrim guaranteeing WCAG contrast over artwork for full left-side copy */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#19040C]/95 via-[#280814]/82 to-[#280814]/22"
                />
                {/* Subtle gilded top filigree line */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#FDE047]/20 via-[#FDE047] to-[#C8841E]/30 opacity-85"
                />

                <div className="relative z-10 flex min-w-0 flex-1 items-center gap-2 sm:gap-3.5">
                  <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FDE047] via-[#E5A933] to-[#B7791F] text-[#1F080D] shadow-md sm:flex md:h-12 md:w-12">
                    <Crown className="h-5 w-5 md:h-6 md:w-6" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col items-start justify-center">
                    <p className="text-[7.5px] font-extrabold leading-none tracking-[0.06em] text-[#FDE047] uppercase min-[390px]:text-[8.5px] sm:text-[10px] md:text-[11px]">
                      {copy.agency.eyebrow}
                    </p>
                    <h3 className="font-display mt-0.5 text-[10px] font-extrabold leading-[1.18] text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)] min-[390px]:text-[11.5px] sm:mt-1 sm:text-[16px] sm:leading-snug md:text-[19px] lg:text-[22px]">
                      {copy.agency.title}
                    </h3>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1 gap-y-0 text-[7px] font-semibold leading-tight text-amber-100/95 min-[390px]:text-[8px] sm:mt-1.5 sm:gap-x-2 sm:text-[11px] md:text-xs">
                      <span className="inline-flex items-center gap-0.5 text-[#FEF08A] sm:gap-1">
                        <BadgeCheck className="hidden h-3 w-3 shrink-0 sm:inline-block" />
                        <span>{copy.agency.perks[0]}</span>
                      </span>
                      <span aria-hidden="true" className="text-amber-300/60">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[#FEF08A] sm:gap-1">
                        <Sparkles className="hidden h-3 w-3 shrink-0 sm:inline-block" />
                        <span>{copy.agency.perks[1]}</span>
                      </span>
                      <span aria-hidden="true" className="text-amber-300/60">
                        ·
                      </span>
                      <span>{copy.agency.perks[2]}</span>
                    </p>
                  </div>
                </div>

                <span className="relative z-10 inline-flex shrink-0 items-center justify-center gap-1 rounded-lg border border-[#FEF08A]/85 bg-gradient-to-r from-[#FDE047] via-[#E5A933] to-[#C8841E] px-2.5 py-1 text-[8.5px] font-black whitespace-nowrap text-[#1F080D] shadow-[0_6px_18px_-6px_rgba(253,224,71,0.75)] transition-transform group-hover:scale-[1.02] min-[390px]:text-[9.5px] sm:gap-1.5 sm:rounded-xl sm:px-4 sm:py-2 sm:text-xs md:px-5 md:py-2.5">
                  <span>{copy.agency.cta}</span>
                  <ArrowRight className="h-2.5 w-2.5 shrink-0 transition-transform group-hover:translate-x-0.5 sm:h-3.5 sm:w-3.5" />
                </span>
              </motion.div>
            ) : (
              <motion.div
                key="slide-suggestion"
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, x: slideDirection > 0 ? 44 : -44 }
                }
                animate={{ opacity: 1, x: 0 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, x: slideDirection > 0 ? -44 : 44 }
                }
                transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                role="button"
                tabIndex={0}
                onClick={() => openModalForSlide("suggestion")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openModalForSlide("suggestion");
                  }
                }}
                className="group relative flex h-full w-full cursor-pointer items-center justify-between gap-2 overflow-hidden px-3 py-1.5 text-[#FFFDF8] focus-visible:ring-2 focus-visible:ring-[#FDE047] focus-visible:outline-none min-[390px]:px-3.5 sm:gap-4 sm:px-6 sm:py-3 lg:px-8 lg:py-4"
              >
                {/* Royal Midnight Sapphire & Crystal Lantern Artwork */}
                <img
                  src={royalSuggestionBanner}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  decoding="async"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right transition-transform duration-700 group-hover:scale-[1.03]"
                />
                {/* Scrim guaranteeing WCAG contrast over artwork for full left-side copy */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B1024]/95 via-[#151836]/82 to-[#151836]/22"
                />
                {/* Subtle gilded top filigree line */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#FDE047]/20 via-[#F6D365] to-[#C8841E]/30 opacity-85"
                />

                <div className="relative z-10 flex min-w-0 flex-1 items-center gap-2 sm:gap-3.5">
                  <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FDE047] via-[#D99B29] to-[#8E1E3B] text-[#1F080D] shadow-md sm:flex md:h-12 md:w-12">
                    <Lightbulb className="h-5 w-5 md:h-6 md:w-6" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col items-start justify-center">
                    <p className="text-[7.5px] font-extrabold leading-none tracking-[0.06em] text-[#FDE68A] uppercase min-[390px]:text-[8.5px] sm:text-[10px] md:text-[11px]">
                      {copy.suggestion.eyebrow}
                    </p>
                    <h3 className="font-display mt-0.5 text-[10px] font-extrabold leading-[1.18] text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)] min-[390px]:text-[11.5px] sm:mt-1 sm:text-[16px] sm:leading-snug md:text-[19px] lg:text-[22px]">
                      {copy.suggestion.title}
                    </h3>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1 gap-y-0 text-[7px] font-semibold leading-tight text-amber-100/95 min-[390px]:text-[8px] sm:mt-1.5 sm:gap-x-2 sm:text-[11px] md:text-xs">
                      <span className="inline-flex items-center gap-0.5 text-[#FEF08A] sm:gap-1">
                        <Wrench className="hidden h-3 w-3 shrink-0 sm:inline-block" />
                        <span>{copy.suggestion.perks[0]}</span>
                      </span>
                      <span aria-hidden="true" className="text-amber-300/60">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[#FEF08A] sm:gap-1">
                        <Sparkles className="hidden h-3 w-3 shrink-0 sm:inline-block" />
                        <span>{copy.suggestion.perks[1]}</span>
                      </span>
                      <span aria-hidden="true" className="text-amber-300/60">
                        ·
                      </span>
                      <span>{copy.suggestion.perks[2]}</span>
                    </p>
                  </div>
                </div>

                <span className="relative z-10 inline-flex shrink-0 items-center justify-center gap-1 rounded-lg border border-[#FEF08A]/75 bg-gradient-to-r from-[#8E1E3B] via-[#B42A4E] to-[#C8923E] px-2.5 py-1 text-[8.5px] font-extrabold whitespace-nowrap text-white shadow-[0_6px_18px_-6px_rgba(200,146,62,0.7)] transition-transform group-hover:scale-[1.02] min-[390px]:text-[9.5px] sm:gap-1.5 sm:rounded-xl sm:px-4 sm:py-2 sm:text-xs md:px-5 md:py-2.5">
                  <MessageSquarePlus className="hidden h-3.5 w-3.5 shrink-0 text-[#FDE047] sm:inline-block" />
                  <span>{copy.suggestion.cta}</span>
                  <ArrowRight className="h-2.5 w-2.5 shrink-0 transition-transform group-hover:translate-x-0.5 sm:h-3.5 sm:w-3.5" />
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Non-Interactive Bottom Auto-Scroll Indicator (No Manual Buttons) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 sm:bottom-2.5"
          >
            {SLIDES.map((id, idx) => {
              const active = idx === slideIndex;
              return (
                <span
                  key={id}
                  className={`h-1 rounded-full transition-all duration-300 ${
                    active ? "w-5 bg-[#FDE047] shadow-[0_0_8px_rgba(253,224,71,0.7)] sm:w-6" : "w-1.5 bg-white/35 sm:w-2"
                  }`}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* FULL-PAGE 1: ADVANCE AGENCY APPLY FORM — OPENS FULL PAGE WHEN BANNER IS CLICKED */}
      <AnimatePresence>
        {activeModal === "agency" && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="fixed inset-0 z-[175] flex h-[100dvh] w-screen flex-col bg-[#FFFDF9] text-[#240F19]"
            role="dialog"
            aria-modal="true"
            aria-label={copy.agencyModal.title}
          >
            <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#EFE3D2] bg-white px-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  aria-label={copy.agencyModal.closeBtn}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FAF4EC] text-[#5C3A47] hover:bg-[#F3E8D8]"
                >
                  <ArrowLeft className="h-4.5 w-4.5" />
                </button>
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-extrabold text-[#8E1E3B] uppercase">
                    {copy.agencyModal.eyebrow}
                  </p>
                  <h3 className="font-display truncate text-base font-extrabold text-[#240F19]">
                    {copy.agencyModal.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label={copy.agencyModal.closeBtn}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FAF4EC] text-[#5C3A47] hover:bg-[#F3E8D8]"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-4 py-5 pb-10 sm:px-6">
              <div className="mx-auto w-full max-w-xl rounded-2xl border border-[#C8923E]/45 bg-white p-5 shadow-sm sm:p-6">
                <p className="text-xs leading-relaxed text-[#6E4D59]">
                  {copy.agencyModal.sub}
                </p>

              {agencyReceipt ? (
                <div className="mt-4 space-y-4">
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-800">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>{copy.agencyModal.receiptTitle}</span>
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-amber-800">
                        {agencyReceipt.application_id}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#240F19]">
                      {copy.agencyModal.receiptDesc}
                    </p>
                    <div className="mt-3 grid grid-cols-1 gap-1.5 border-t border-emerald-200/80 pt-2.5 text-xs text-[#240F19] sm:grid-cols-3">
                      <div>
                        <span className="text-[11px] text-[#6E4D59]">Agency:</span>{" "}
                        <strong>{agencyReceipt.agency_name}</strong>
                      </div>
                      <div>
                        <span className="text-[11px] text-[#6E4D59]">WhatsApp:</span>{" "}
                        <strong className="font-mono-tabular">
                          {agencyReceipt.whatsapp_number}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[11px] text-[#6E4D59]">Hosts:</span>{" "}
                        <strong className="font-mono-tabular">{agencyReceipt.host_count}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="min-h-[44px] rounded-xl border border-[#DEC49E] px-4 py-2 text-xs font-bold text-[#5C3A47] hover:bg-[#FAF4EC]"
                    >
                      {copy.agencyModal.closeBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAgencyReceipt(null)}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#2C101D] px-4 py-2 text-xs font-extrabold text-[#FDE047] hover:bg-[#3F1629] whitespace-nowrap"
                    >
                      {copy.agencyModal.applyAnotherBtn}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitAgency} className="mt-4 space-y-4">
                  <div>
                    <label
                      htmlFor="partyAgencyApplyName"
                      className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#240F19]"
                    >
                      <Building2 className="h-3.5 w-3.5 text-[#8E1E3B]" />
                      <span>{copy.agencyModal.agencyNameLabel}</span>
                    </label>
                    <input
                      id="partyAgencyApplyName"
                      type="text"
                      required
                      autoFocus
                      maxLength={120}
                      value={formAgencyName}
                      onChange={(e) => setFormAgencyName(e.target.value)}
                      placeholder={copy.agencyModal.agencyNamePlaceholder}
                      className="w-full rounded-xl border border-[#DEC49E] bg-[#FCF7EF] px-3.5 py-2.5 text-sm text-[#240F19] placeholder:text-[#8E6A75] focus:border-[#8E1E3B] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="partyAgencyApplyWhatsapp"
                        className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#240F19]"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
                        <span>{copy.agencyModal.whatsappLabel}</span>
                      </label>
                      <input
                        id="partyAgencyApplyWhatsapp"
                        type="tel"
                        required
                        maxLength={40}
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value)}
                        placeholder={copy.agencyModal.whatsappPlaceholder}
                        className="font-mono-tabular w-full rounded-xl border border-[#DEC49E] bg-[#FCF7EF] px-3.5 py-2.5 text-sm text-[#240F19] placeholder:text-[#8E6A75] focus:border-[#8E1E3B] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="partyAgencyApplyHosts"
                        className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#240F19]"
                      >
                        <Users className="h-3.5 w-3.5 text-[#8E1E3B]" />
                        <span>{copy.agencyModal.hostCountLabel}</span>
                      </label>
                      <input
                        id="partyAgencyApplyHosts"
                        type="number"
                        required
                        min={1}
                        max={100000}
                        value={hostCount}
                        onChange={(e) => setHostCount(e.target.value)}
                        placeholder={copy.agencyModal.hostCountPlaceholder}
                        className="font-mono-tabular w-full rounded-xl border border-[#DEC49E] bg-[#FCF7EF] px-3.5 py-2.5 text-sm text-[#240F19] placeholder:text-[#8E6A75] focus:border-[#8E1E3B] focus:outline-none"
                      />
                    </div>
                  </div>

                  {agencyError && (
                    <p className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800">
                      {agencyError}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="min-h-[44px] rounded-xl border border-[#DEC49E] px-4 py-2 text-xs font-bold text-[#5C3A47] hover:bg-[#FAF4EC]"
                    >
                      {copy.agencyModal.closeBtn}
                    </button>
                    <button
                      type="submit"
                      disabled={agencySubmitting}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#FEF08A]/85 bg-gradient-to-r from-[#FDE047] via-[#E5A933] to-[#C8841E] px-5 py-2.5 text-xs font-black text-[#1F080D] shadow-md transition-transform hover:brightness-105 active:scale-[0.98] disabled:opacity-60 whitespace-nowrap"
                    >
                      <Send className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {agencySubmitting
                          ? copy.agencyModal.submittingBtn
                          : copy.agencyModal.submitBtn}
                      </span>
                    </button>
                  </div>
                </form>
              )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FULL-PAGE 2: FEATURE & TOOL SUGGESTION COMPOSER — OPENS FULL PAGE WHEN BANNER IS CLICKED */}
      <AnimatePresence>
        {activeModal === "suggestion" && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="fixed inset-0 z-[175] flex h-[100dvh] w-screen flex-col bg-[#FFFDF9] text-[#240F19]"
            role="dialog"
            aria-modal="true"
            aria-label={copy.suggestionModal.title}
          >
            <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#EFE3D2] bg-white px-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  aria-label={copy.suggestionModal.closeBtn}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FAF4EC] text-[#5C3A47] hover:bg-[#F3E8D8]"
                >
                  <ArrowLeft className="h-4.5 w-4.5" />
                </button>
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-extrabold text-[#8E1E3B] uppercase">
                    {agencyName} · {copy.suggestionModal.eyebrow}
                  </p>
                  <h3 className="font-display truncate text-base font-extrabold text-[#240F19]">
                    {copy.suggestionModal.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label={copy.suggestionModal.closeBtn}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FAF4EC] text-[#5C3A47] hover:bg-[#F3E8D8]"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-4 py-5 pb-10 sm:px-6">
              <div className="mx-auto w-full max-w-xl rounded-2xl border border-[#C8923E]/45 bg-white p-5 shadow-sm sm:p-6">
                <p className="text-xs leading-relaxed text-[#6E4D59]">
                  {copy.suggestionModal.sub}
                </p>

              {sugReceipt ? (
                <div className="mt-4 space-y-4">
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-800">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>{copy.suggestionModal.receiptTitle}</span>
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-amber-800">
                        {sugReceipt.feedback_id}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#240F19]">
                      {copy.suggestionModal.receiptDesc}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="min-h-[44px] rounded-xl border border-[#DEC49E] px-4 py-2 text-xs font-bold text-[#5C3A47] hover:bg-[#FAF4EC]"
                    >
                      {copy.suggestionModal.closeBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSugReceipt(null)}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-gradient-to-r from-[#8E1E3B] to-[#C8923E] px-4 py-2 text-xs font-extrabold text-white whitespace-nowrap"
                    >
                      {copy.suggestionModal.sendAnotherBtn}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitSuggestion} className="mt-4 space-y-4">
                  <div>
                    <span className="mb-1.5 block text-xs font-bold text-[#240F19]">
                      {copy.suggestionModal.topicLabel}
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
                                ? "border-[#8E1E3B] bg-[#F9ECEE] text-[#8E1E3B]"
                                : "border-[#DEC49E] bg-[#FCF7EF] text-[#240F19] hover:border-[#8E1E3B]/60"
                            }`}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{topic.label[lang]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#DEC49E] bg-[#FAF4EA] px-3.5 py-2.5 text-xs font-semibold text-[#240F19]">
                    <input
                      type="checkbox"
                      checked={anonymous}
                      onChange={(e) => setAnonymous(e.target.checked)}
                      className="h-4 w-4 accent-[#8E1E3B]"
                    />
                    <EyeOff className="h-3.5 w-3.5 text-[#8E1E3B]" />
                    <span>{copy.suggestionModal.anonymousLabel}</span>
                  </label>

                  {!anonymous && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="partySugName"
                          className="mb-1 block text-xs font-bold text-[#240F19]"
                        >
                          {copy.suggestionModal.nameLabel}
                        </label>
                        <input
                          id="partySugName"
                          type="text"
                          value={sugHostName}
                          onChange={(e) => setSugHostName(e.target.value)}
                          placeholder="e.g. Riya / Rahul"
                          className="w-full rounded-xl border border-[#DEC49E] bg-[#FCF7EF] px-3.5 py-2.5 text-sm text-[#240F19] placeholder:text-[#8E6A75] focus:border-[#8E1E3B] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="partySugId"
                          className="mb-1 block text-xs font-bold text-[#240F19]"
                        >
                          {copy.suggestionModal.idLabel}
                        </label>
                        <input
                          id="partySugId"
                          type="text"
                          value={sugHostId}
                          onChange={(e) => setSugHostId(e.target.value)}
                          placeholder="e.g. TP-501001"
                          className="font-mono-tabular w-full rounded-xl border border-[#DEC49E] bg-[#FCF7EF] px-3.5 py-2.5 text-sm text-[#240F19] placeholder:text-[#8E6A75] focus:border-[#8E1E3B] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label
                        htmlFor="partySugMsg"
                        className="text-xs font-bold text-[#240F19]"
                      >
                        {copy.suggestionModal.messageLabel}
                      </label>
                      <span className="font-mono-tabular text-[11px] text-[#7D5B66]">
                        {sugMessage.length}/2000
                      </span>
                    </div>
                    <textarea
                      id="partySugMsg"
                      rows={4}
                      required
                      maxLength={2000}
                      autoFocus
                      value={sugMessage}
                      onChange={(e) => setSugMessage(e.target.value)}
                      placeholder={copy.suggestionModal.messagePlaceholder}
                      className="w-full rounded-xl border border-[#DEC49E] bg-[#FCF7EF] px-3.5 py-3 text-sm text-[#240F19] placeholder:text-[#8E6A75] focus:border-[#8E1E3B] focus:outline-none"
                    />
                  </div>

                  {sugError && (
                    <p className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800">
                      {sugError}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="min-h-[44px] rounded-xl border border-[#DEC49E] px-4 py-2 text-xs font-bold text-[#5C3A47] hover:bg-[#FAF4EC]"
                    >
                      {copy.suggestionModal.closeBtn}
                    </button>
                    <button
                      type="submit"
                      disabled={sugSubmitting}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8E1E3B] via-[#A92347] to-[#C8923E] px-5 py-2.5 text-xs font-extrabold text-white shadow-md transition-transform hover:brightness-105 active:scale-[0.98] disabled:opacity-60 whitespace-nowrap"
                    >
                      <Send className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {sugSubmitting
                          ? copy.suggestionModal.submittingBtn
                          : copy.suggestionModal.submitBtn}
                      </span>
                    </button>
                  </div>
                </form>
              )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
