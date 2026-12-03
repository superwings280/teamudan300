import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Expand,
  ExternalLink,
  Sparkles,
  Video,
  X,
} from "lucide-react";
import { CREATOR_ACADEMY_IMAGE, HERO_STUDIO_IMAGE } from "../data/defaults";
import { classifyPortalLink } from "../lib/url";
import type { LanguageCode } from "../types/portal";

type GalleryCategory = "all" | "music" | "pk" | "studio";

interface GalleryItem {
  id: string;
  category: Exclude<GalleryCategory, "all">;
  categoryLabel: Record<LanguageCode, string>;
  title: Record<LanguageCode, string>;
  caption: Record<LanguageCode, string>;
  setupDetail: string;
  earningHighlight: string;
  image: string;
  featured?: boolean;
}

const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: "music-live",
    category: "music",
    categoryLabel: { en: "Music & Talent", hi: "संगीत और टैलेंट", hinglish: "Music & Talent" },
    title: {
      en: "Acoustic & Vocal Live Rooms",
      hi: "अकॉस्टिक और वोकल लाइव रूम",
      hinglish: "Acoustic & Vocal Live Rooms",
    },
    caption: {
      en: "High-retention musical sessions with studio condenser mics and warm acoustic lighting that drive consistent evening gift bursts.",
      hi: "स्टूडियो कंडेंसर माइक और वार्म लाइटिंग के साथ लाइव म्यूजिक सेशन जो शाम के पीक आवर्स में उच्च गिफ्ट इनकम दिलाते हैं।",
      hinglish: "Studio mic aur warm lighting ke saath musical live rooms jo evening peak hours me high gift bursts laate hain.",
    },
    setupDetail: "Condenser Mic · Audio Interface · Warm Rim Key Light",
    earningHighlight: "Top Gift Category",
    image: "/src/assets/images/gallery_music_livestream_1795418276308.jpg",
    featured: true,
  },
  {
    id: "pk-arena",
    category: "pk",
    categoryLabel: { en: "PK Battles", hi: "PK बैटल", hinglish: "PK Battles" },
    title: {
      en: "Dual-Screen PK Battle Arena",
      hi: "डुअल-स्क्रीन PK बैटल अरीना",
      hinglish: "Dual-Screen PK Battle Arena",
    },
    caption: {
      en: "Scheduled agency vs. agency PK brackets with real-time gift counters, custom soundboards, and priority leaderboard multipliers.",
      hi: "एजेंसी PK ब्रैकेट, रियल-टाइम गिफ्ट काउंटर और साप्ताहिक लीडरबोर्ड बोनस के साथ प्रोफेशनल बैटल सेटअप।",
      hinglish: "Scheduled agency PK brackets, real-time gift counters aur weekly leaderboard bonus multipliers.",
    },
    setupDetail: "Dual Monitors · Stream Deck · Broadcast Mixer",
    earningHighlight: "+15% PK Multipliers",
    image: "/src/assets/images/gallery_pk_battle_stage_1795418273312.jpg",
  },
  {
    id: "mobile-creator",
    category: "studio",
    categoryLabel: { en: "Studio Setups", hi: "स्टूडियो सेटअप", hinglish: "Studio Setups" },
    title: {
      en: "Smartphone Creator Desk",
      hi: "स्मार्टफ़ोन क्रिएटर डेस्क",
      hinglish: "Smartphone Creator Desk",
    },
    caption: {
      en: "Start from home with a smartphone tripod, softbox key light, and compact audio mixer—guided step-by-step by Team Udan managers.",
      hi: "घर से स्मार्टफोन ट्राइपॉड, सॉफ्टबॉक्स लाइट और कॉम्पैक्ट मिक्सर के साथ प्रोफेशनल लाइव स्ट्रीमिंग शुरू करें।",
      hinglish: "Ghar se smartphone tripod, softbox light aur compact audio mixer ke saath pro streaming start karein.",
    },
    setupDetail: "Smartphone Gimbal · Softbox · Compact Console",
    earningHighlight: "Zero-Barrier Onboarding",
    image: "/src/assets/images/gallery_mobile_creator_1795418275021.jpg",
  },
  {
    id: "podcast-lounge",
    category: "music",
    categoryLabel: { en: "Talk & Interviews", hi: "टॉक शो और इंटरव्यू", hinglish: "Talk & Interviews" },
    title: {
      en: "Multi-Host Talk & Co-Stream Lounge",
      hi: "मल्टी-होस्ट टॉक और को-स्ट्रीम लाउंज",
      hinglish: "Multi-Host Talk & Co-Stream Lounge",
    },
    caption: {
      en: "Co-hosted interactive shows, creator interviews, and late-night chat rooms engineered for long watch-time and loyal VIP fanbases.",
      hi: "को-होस्टेड इंटरएक्टिव शो और लाइव चैट रूम जो लंबे वॉच-टाइम और लॉयल VIP फैनबेस के लिए बनाए गए हैं।",
      hinglish: "Co-hosted interactive shows aur late-night chat rooms jo loyal VIP fanbases build karte hain.",
    },
    setupDetail: "Dual Boom Mics · Cinema Rig · Acoustic Lounge",
    earningHighlight: "High VIP Retention",
    image: "/src/assets/images/gallery_podcast_lounge_1795418275876.jpg",
  },
  {
    id: "pro-broadcast",
    category: "studio",
    categoryLabel: { en: "Studio Setups", hi: "स्टूडियो सेटअप", hinglish: "Studio Setups" },
    title: {
      en: "Flagship Agency Control Suite",
      hi: "फ्लैगशिप एजेंसी कंट्रोल सूट",
      hinglish: "Flagship Agency Control Suite",
    },
    caption: {
      en: "Our visual quality benchmark for full-time Poppo Live stars—balanced obsidian acoustics, crisp framing, and crystal-clear vocals.",
      hi: "फुल-टाइम Poppo Live स्टार्स के लिए हमारा विज़ुअल क्वालिटी बेंचमार्क—बेहतरीन ऑडियो और सिनेमैटिक फ्रेमिंग।",
      hinglish: "Full-time Poppo Live stars ke liye flagship visual benchmark—balanced acoustics aur studio-grade vocals.",
    },
    setupDetail: "Mirrorless 4K Cam · Articulated Mic · Key & Rim Light",
    earningHighlight: "Star Host Tier",
    image: HERO_STUDIO_IMAGE,
  },
  {
    id: "academy-lab",
    category: "pk",
    categoryLabel: { en: "Creator Academy", hi: "क्रिएटर अकादमी", hinglish: "Creator Academy" },
    title: {
      en: "Creator Training & Lighting Blueprint",
      hi: "क्रिएटर ट्रेनिंग और लाइटिंग ब्लूप्रिंट",
      hinglish: "Creator Training & Lighting Blueprint",
    },
    caption: {
      en: "Every bound creator gets hands-on coaching for camera angles, room lighting, fan engagement scripts, and weekly target planning.",
      hi: "हर जुड़े क्रिएटर को कैमरा एंगल, रूम लाइटिंग, फैन एंगेजमेंट और वीकली टारगेट प्लानिंग की पूरी ट्रेनिंग मिलती है।",
      hinglish: "Har bound creator ko camera angle, lighting, fan engagement aur weekly target planning ki guide milti hai.",
    },
    setupDetail: "Softbox Diffuser · Dual Display · Live Coaching",
    earningHighlight: "Included Free for Hosts",
    image: CREATOR_ACADEMY_IMAGE,
  },
];

const FILTER_TABS: { id: GalleryCategory; label: Record<LanguageCode, string> }[] = [
  { id: "all", label: { en: "All Showcases", hi: "सभी गैलरी", hinglish: "All Showcases" } },
  { id: "music", label: { en: "Music & Talk", hi: "संगीत और टॉक", hinglish: "Music & Talk" } },
  { id: "pk", label: { en: "PK & Coaching", hi: "PK और ट्रेनिंग", hinglish: "PK & Coaching" } },
  { id: "studio", label: { en: "Studio Setups", hi: "स्टूडियो सेटअप", hinglish: "Studio Setups" } },
];

interface StudioGallerySectionProps {
  lang: LanguageCode;
  agencyId: string;
  galleryUrl?: string;
  onCopyAgencyId: () => void;
}

export function StudioGallerySection({
  lang,
  agencyId,
  galleryUrl,
  onCopyAgencyId,
}: StudioGallerySectionProps) {
  const [filter, setFilter] = useState<GalleryCategory>("all");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const externalGalleryLink = classifyPortalLink(galleryUrl);

  const visibleItems =
    filter === "all" ? GALLERY_ITEMS : GALLERY_ITEMS.filter((item) => item.category === filter);

  const activeLightbox = lightboxIndex !== null ? visibleItems[lightboxIndex] ?? null : null;

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowRight") {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % visibleItems.length));
      }
      if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + visibleItems.length) % visibleItems.length
        );
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [lightboxIndex, visibleItems.length]);

  const headingCopy = {
    kicker:
      lang === "hi"
        ? "लाइव ब्रॉडकास्ट गैलरी · क्रिएटर शोकेस"
        : lang === "hinglish"
          ? "Live Broadcast Gallery · Creator Showcase"
          : "Live Broadcast Gallery · Creator Showcase",
    title:
      lang === "hi"
        ? "स्टूडियो सेटअप और लाइव क्रिएटर गैलरी"
        : lang === "hinglish"
          ? "Studio Setups & Live Creator Gallery"
          : "Studio Setups & Live Creator Gallery",
    sub:
      lang === "hi"
        ? "देखें हमारे लाइव स्ट्रीमिंग क्रिएटर्स कैसे मोबाइल और प्रो स्टूडियो सेटअप से म्यूजिक रूम, PK बैटल और टॉक शो चलाते हैं।"
        : lang === "hinglish"
          ? "Dekhein hamare creators mobile aur pro studio setups se music rooms, PK battles aur talk shows kaise run karte hain."
          : "Explore how Team Udan hosts run music sessions, agency PK battles, and talk shows from home smartphone rigs to flagship studios.",
  };

  return (
    <section id="gallerySection" className="scroll-mt-24 pt-14">
      <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold text-rose-700 dark:text-rose-400">
            {headingCopy.kicker}
          </p>
          <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
            {headingCopy.title}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {headingCopy.sub}
          </p>
        </div>

        {/* Interactive Category Filter Segmented Control + Optional Custom Gallery Link */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Gallery category filter"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E5D7C6] bg-white/85 p-1 shadow-xs backdrop-blur-md dark:border-white/10 dark:bg-[#1D1A22]"
          >
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFilter(tab.id);
                    setLightboxIndex(null);
                  }}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                    active
                      ? "bg-[#9F1239] text-white shadow-xs"
                      : "text-stone-600 hover:text-stone-950 dark:text-stone-400 dark:hover:text-white"
                  }`}
                >
                  {tab.label[lang]}
                </button>
              );
            })}
          </div>

          {externalGalleryLink.kind === "external" && (
            <motion.a
              whileHover={{ y: -2, scale: 1.015 }}
              whileTap={{ scale: 0.97 }}
              href={externalGalleryLink.href}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-shimmer btn-luxury-gold inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold whitespace-nowrap"
            >
              <span>Full Gallery</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </motion.a>
          )}
        </div>
      </div>

      {/* Editorial Bento Gallery Grid */}
      <motion.div layout className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {visibleItems.map((item, idx) => {
            const isFeatured = filter === "all" && item.featured;
            return (
              <motion.button
                key={item.id}
                layout
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className={`group relative overflow-hidden rounded-2xl border border-rose-200/70 bg-[#181928] text-left shadow-[0_12px_32px_-16px_rgba(190,24,93,0.2)] transition-colors hover:border-rose-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 dark:border-white/10 dark:shadow-none ${
                  isFeatured ? "sm:col-span-2 lg:col-span-2" : ""
                }`}
              >
                <div
                  className={`relative w-full overflow-hidden ${
                    isFeatured ? "aspect-[16/10] sm:aspect-[16/9]" : "aspect-[4/3]"
                  }`}
                >
                  {!failedImages[item.id] ? (
                    <img
                      src={item.image}
                      alt={item.title[lang]}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImages((prev) => ({ ...prev, [item.id]: true }))}
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-rose-950/60 via-[#11111B] to-violet-950/60 p-6 text-center">
                      <Video className="h-8 w-8 text-amber-300" />
                      <span className="font-display mt-2 text-sm font-bold text-white">
                        {item.title[lang]}
                      </span>
                    </div>
                  )}

                  {/* Measured Contrast Scrim */}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090F]/92 via-[#09090F]/30 to-transparent" />

                  {/* Expand Affordance */}
                  <div className="absolute top-3.5 right-3.5 flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-black/55 text-white opacity-85 backdrop-blur-sm transition-transform duration-200 group-hover:scale-105 group-hover:opacity-100">
                    <Expand className="h-4 w-4" />
                  </div>

                  {/* Clean Unboxed Metadata + Title Overlay */}
                  <div className="absolute right-4 bottom-4 left-4 sm:right-5 sm:bottom-5 sm:left-5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-300">
                      <span>{item.categoryLabel[lang]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-rose-300">{item.earningHighlight}</span>
                    </div>
                    <h3 className="font-display mt-1 text-lg font-bold text-white sm:text-xl">
                      {item.title[lang]}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-300">
                      {item.caption[lang]}
                    </p>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </AnimatePresence>
      </motion.div>

      {/* FULL-SCREEN INTERACTIVE LIGHTBOX MODAL */}
      <AnimatePresence>
        {activeLightbox && lightboxIndex !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label={activeLightbox.title[lang]}
            onClick={(e) => {
              if (e.target === e.currentTarget) setLightboxIndex(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/15 dark:bg-[#11111B]"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#09090F] sm:aspect-[16/9]">
                <img
                  src={activeLightbox.image}
                  alt={activeLightbox.title[lang]}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30" />

                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  aria-label="Close gallery preview"
                  className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-black/60 text-white backdrop-blur-sm transition-colors hover:bg-black/80"
                >
                  <X className="h-5 w-5" />
                </button>

                {visibleItems.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxIndex(
                          (lightboxIndex - 1 + visibleItems.length) % visibleItems.length
                        )
                      }
                      aria-label="Previous image"
                      className="absolute top-1/2 left-4 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl border border-white/20 bg-black/60 text-white backdrop-blur-sm transition-colors hover:bg-black/80"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setLightboxIndex((lightboxIndex + 1) % visibleItems.length)}
                      aria-label="Next image"
                      className="absolute top-1/2 right-4 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl border border-white/20 bg-black/60 text-white backdrop-blur-sm transition-colors hover:bg-black/80"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}

                <div className="absolute bottom-4 left-5 flex items-center gap-3">
                  {/* Live Studio Equalizer Graphic */}
                  <div className="flex h-4 items-end gap-0.5" aria-hidden="true">
                    {[0, 0.2, 0.4, 0.15, 0.35].map((delay, i) => (
                      <span
                        key={i}
                        className="eq-bar w-1 rounded-full bg-rose-400"
                        style={{ height: "100%", animationDelay: `${delay}s` }}
                      />
                    ))}
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-white">
                    {lightboxIndex + 1} / {visibleItems.length} · {activeLightbox.setupDetail}
                  </span>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
                <div className="max-w-xl">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    <span>{activeLightbox.categoryLabel[lang]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-rose-700 dark:text-rose-400">
                      {activeLightbox.earningHighlight}
                    </span>
                  </div>
                  <h3 className="font-display mt-1 text-xl font-bold text-slate-950 dark:text-white">
                    {activeLightbox.title[lang]}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {activeLightbox.caption[lang]}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onCopyAgencyId}
                    className="btn-shimmer btn-luxury-gold inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-transform hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Join Agency {agencyId}</span>
                  </button>
                  <a
                    href="#agencySection"
                    onClick={() => setLightboxIndex(null)}
                    className="btn-shimmer btn-luxury-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition-transform hover:-translate-y-0.5 active:scale-95 whitespace-nowrap"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Onboarding Steps</span>
                  </a>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
