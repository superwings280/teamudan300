import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, Copy, Radio } from "lucide-react";
import { CREATOR_ACADEMY_IMAGE, HERO_STUDIO_IMAGE } from "../data/defaults";
import type { LanguageCode } from "../types/portal";

interface HeroSlide {
  id: string;
  image: string;
  tag: string;
  kicker: Record<LanguageCode, string>;
  title: Record<LanguageCode, string>;
  thumbLabel: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: "broadcast-flagship",
    image: HERO_STUDIO_IMAGE,
    tag: "4K Studio",
    kicker: {
      en: "Creator Broadcast Network · India & Global",
      hi: "क्रिएटर ब्रॉडकास्ट नेटवर्क · भारत और ग्लोबल",
      hinglish: "Creator Broadcast Network · India & Global",
    },
    title: {
      en: "Direct Poppo Live Host Onboarding",
      hi: "सीधा Poppo Live होस्ट ऑनबोर्डिंग",
      hinglish: "Direct Poppo Live Host Onboarding",
    },
    thumbLabel: "Studio",
  },
  {
    id: "music-rooms",
    image: "/images/gallery_music_livestream.webp",
    tag: "Music Live",
    kicker: {
      en: "Top Virtual Gift Category · Evening Peak",
      hi: "टॉप वर्चुअल गिफ्ट कैटेगरी · शाम का पीक टाइम",
      hinglish: "Top Virtual Gift Category · Evening Peak",
    },
    title: {
      en: "Acoustic & Vocal Live Rooms",
      hi: "अकॉस्टिक और वोकल लाइव रूम्स",
      hinglish: "Acoustic & Vocal Live Rooms",
    },
    thumbLabel: "Music",
  },
  {
    id: "pk-arena",
    image: "/images/gallery_pk_battle_stage.webp",
    tag: "PK Arena",
    kicker: {
      en: "Scheduled Agency Brackets · +15% Multipliers",
      hi: "एजेंसी PK ब्रैकेट्स · साप्ताहिक लीडरबोर्ड बोनस",
      hinglish: "Scheduled Agency PK Brackets · Weekly Bonus",
    },
    title: {
      en: "Dual-Screen PK Battle Stage",
      hi: "डुअल-स्क्रीन PK बैटल स्टेज",
      hinglish: "Dual-Screen PK Battle Stage",
    },
    thumbLabel: "PK Battle",
  },
  {
    id: "mobile-creator",
    image: "/images/gallery_mobile_creator.webp",
    tag: "Home Setup",
    kicker: {
      en: "Start From Anywhere · Smartphone Friendly",
      hi: "घर से शुरू करें · स्मार्टफोन क्रिएटर सेटअप",
      hinglish: "Ghar Se Start Karein · Smartphone Ready",
    },
    title: {
      en: "Zero-Barrier Mobile Creator Desk",
      hi: "आसान मोबाइल क्रिएटर डेस्क",
      hinglish: "Zero-Barrier Mobile Creator Desk",
    },
    thumbLabel: "Mobile",
  },
  {
    id: "talk-lounge",
    image: "/images/gallery_podcast_lounge.webp",
    tag: "Co-Stream",
    kicker: {
      en: "High VIP Retention · Interactive Talk Shows",
      hi: "हाई VIP रिटेंशन · इंटरएक्टिव लाइव चैट",
      hinglish: "High VIP Retention · Co-Host Shows",
    },
    title: {
      en: "Multi-Host Talk & Podcast Lounge",
      hi: "मल्टी-होस्ट टॉक और पॉडकास्ट लाउंज",
      hinglish: "Multi-Host Talk & Podcast Lounge",
    },
    thumbLabel: "Lounge",
  },
  {
    id: "academy-setup",
    image: CREATOR_ACADEMY_IMAGE,
    tag: "Academy",
    kicker: {
      en: "Free Manager Coaching · Lighting & Audio",
      hi: "फ्री मैनेजर ट्रेनिंग · लाइटिंग और ऑडियो गाइड",
      hinglish: "Free Manager Coaching · Studio Playbook",
    },
    title: {
      en: "Creator Growth & Production Lab",
      hi: "क्रिएटर ग्रोथ और प्रोडक्शन लैब",
      hinglish: "Creator Growth & Production Lab",
    },
    thumbLabel: "Academy",
  },
];

const SLIDE_DURATION_MS = 4600;

interface HeroBroadcastCarouselProps {
  lang: LanguageCode;
  agencyName: string;
  agencyId: string;
  onCopyAgencyId: () => void;
}

export function HeroBroadcastCarousel({
  lang,
  agencyName,
  agencyId,
  onCopyAgencyId,
}: HeroBroadcastCarouselProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [failedMap, setFailedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, SLIDE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [paused]);

  const current = HERO_SLIDES[activeIndex];

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  return (
    <div
      className="flex h-full flex-col gap-3"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {/* Main Animated Broadcast Stage */}
      <div className="group relative h-64 w-full flex-1 overflow-hidden rounded-2xl border border-rose-200/75 bg-[#181928] shadow-[0_24px_60px_-22px_rgba(225,29,72,0.28)] dark:border-white/12 dark:shadow-none sm:h-80 lg:min-h-[340px]">
        {/* Animated Slide Progress Track */}
        <div className="absolute top-0 right-0 left-0 z-20 h-1 bg-white/15">
          {!paused && !prefersReducedMotion ? (
            <motion.div
              key={`${current.id}-${activeIndex}`}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: SLIDE_DURATION_MS / 1000, ease: "linear" }}
              className="h-full origin-left bg-gradient-to-r from-rose-400 via-fuchsia-400 to-amber-300"
            />
          ) : (
            <div
              className="h-full bg-gradient-to-r from-rose-400 to-amber-300 transition-all duration-300"
              style={{ width: `${((activeIndex + 1) / HERO_SLIDES.length) * 100}%` }}
            />
          )}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 1.06 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.99 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0"
          >
            {!failedMap[current.id] ? (
              <img
                src={current.image}
                alt={current.title[lang]}
                referrerPolicy="no-referrer"
                fetchPriority="high"
                decoding="async"
                onError={() => setFailedMap((prev) => ({ ...prev, [current.id]: true }))}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-rose-900/60 via-[#181928] to-violet-900/60 p-6 text-center">
                <Radio className="h-10 w-10 text-amber-300" />
                <p className="font-display mt-3 text-lg font-bold text-white">
                  {agencyName} Broadcast Studio
                </p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Measured Contrast Scrim */}
        <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-[#12131E]/92 via-[#12131E]/24 to-[#12131E]/20" />

        {/* Top Bar Overlay: Equalizer + Slide Counter & Arrows */}
        <div className="absolute top-3.5 right-3.5 left-3.5 z-20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 rounded-xl border border-white/20 bg-black/50 px-3 py-1.5 backdrop-blur-md">
            <div className="flex h-3.5 items-end gap-0.5" aria-hidden="true">
              {[0, 0.18, 0.36, 0.12, 0.28].map((delay, i) => (
                <span
                  key={i}
                  className="eq-bar w-0.5 rounded-full bg-rose-400"
                  style={{ height: "100%", animationDelay: `${delay}s` }}
                />
              ))}
            </div>
            <span className="font-mono-tabular text-[11px] font-semibold text-white">
              {current.tag} · {activeIndex + 1}/{HERO_SLIDES.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous hero gallery slide"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-black/45 text-white backdrop-blur-md transition-colors hover:bg-black/75"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next hero gallery slide"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-black/45 text-white backdrop-blur-md transition-colors hover:bg-black/75"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Bottom Caption + Quick Agency ID Copy */}
        <div className="absolute right-4 bottom-4 left-4 z-20 flex flex-wrap items-end justify-between gap-3 sm:right-5 sm:bottom-5 sm:left-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.28 }}
              className="min-w-0 flex-1"
            >
              <p className="text-xs font-medium text-amber-300">{current.kicker[lang]}</p>
              <p className="font-display mt-0.5 truncate text-lg font-bold text-white">
                {current.title[lang]}
              </p>
            </motion.div>
          </AnimatePresence>

          <motion.button
            whileHover={{ y: -1, scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={onCopyAgencyId}
            className="btn-shimmer font-mono-tabular inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-400/45 bg-black/70 px-3.5 py-2 text-xs font-semibold text-amber-200 backdrop-blur-sm transition-colors hover:border-amber-300"
          >
            <span>ID {agencyId}</span>
            <Copy className="h-3.5 w-3.5" />
          </motion.button>
        </div>
      </div>

      {/* Interactive Floating Thumbnail Strip */}
      <div
        role="tablist"
        aria-label="Hero broadcast gallery slides"
        className="grid grid-cols-6 gap-2"
      >
        {HERO_SLIDES.map((slide, idx) => {
          const isSelected = idx === activeIndex;
          return (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-label={`View ${slide.title.en}`}
              onClick={() => setActiveIndex(idx)}
              className={`group relative overflow-hidden rounded-xl border transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 ${
                isSelected
                  ? "border-rose-500 ring-2 ring-rose-500/25 shadow-sm"
                  : "border-rose-200/70 opacity-75 hover:opacity-100 dark:border-white/12"
              }`}
            >
              <div className="aspect-[16/10] w-full bg-[#181928]">
                {!failedMap[slide.id] && (
                  <img
                    src={slide.image}
                    alt=""
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                )}
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-1 py-0.5 text-center">
                <span className="block truncate text-[10px] font-semibold text-white">
                  {slide.thumbLabel}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
