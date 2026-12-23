import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSignature,
  FileText,
  Gauge,
  Globe,
  GraduationCap,
  History,
  Images,
  KeyRound,
  Lock,
  Moon,
  MoreVertical,
  Radio,
  Shield,
  Smartphone,
  Sparkles,
  Sun,
  Target,
  Trophy,
  Video,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { AdminBackendJoinerModal } from "./components/AdminBackendJoinerModal";
import { AdminDashboardModal } from "./components/AdminDashboardModal";
import { CertificateModal } from "./components/CertificateModal";
import { CreatorFeedbackSection } from "./components/CreatorFeedbackSection";
import { CreatorPortalHub, type CreatorHubMode } from "./components/CreatorPortalHub";
import { HeroBroadcastCarousel } from "./components/HeroBroadcastCarousel";
import { HostTrainingCenterView } from "./components/HostTrainingCenterView";
import { HubPreviewModal, type HubModalKind } from "./components/HubPreviewModal";
import { LegalPolicyView, type LegalTabId } from "./components/LegalPolicyView";
import { LivePartyRoomView } from "./components/LivePartyRoomView";
import { NocPortalSection } from "./components/NocPortalSection";
import {
  OfflineIndicator,
  PWAInstallBanner,
} from "./components/PWAInstallUI";
import { StudioGallerySection } from "./components/StudioGallerySection";
import { ScrollProgressBar, StudioLoader } from "./components/StudioLoader";
import ROYAL_PARTY_PORTAL_BANNER from "./assets/images/royal_party_portal_banner_1797148055907.jpg";
import {
  BRAND_EMBLEM_IMAGE,
  CREATOR_ACADEMY_IMAGE,
  createDefaultPortalDatabase,
} from "./data/defaults";
import { usePWAInstall } from "./hooks/usePWAInstall";
import {
  adminLoginRequest,
  adminLogoutRequest,
  fetchAdminAuthStatus,
  fetchAdminDashboard,
  fetchPublicPortalData,
  fetchSlotOverview,
  setupAdminCredentials,
} from "./lib/api";
import {
  checkLiveAppVersion,
  handleIncomingServerVersion,
  type ServerVersionPayload,
} from "./lib/appVersion";
import { classifyPortalLink } from "./lib/url";
import type {
  AdminDashboardData,
  HubButtonItem,
  LanguageCode,
  NewsItem,
  NocRequestRecord,
  PublicPortalData,
} from "./types/portal";

type ThemeMode = "dark" | "light";

const EARNING_PILLARS: Record<
  LanguageCode,
  { num: string; title: string; desc: string; metric: string; icon: typeof Video }[]
> = {
  en: [
    {
      num: "01",
      title: "Live Stream Gift Income",
      desc: "Turn singing, conversation, comedy, or gaming broadcasts into daily virtual gifts converted directly into verified host payouts.",
      metric: "10,000 Beans = $1 Direct Rate",
      icon: Video,
    },
    {
      num: "02",
      title: "Daily Targets & PK Battles",
      desc: "Join scheduled agency PK brackets, hit consistent streaming hours, and collect weekly leaderboard rewards with live tracking.",
      metric: "Weekly Leaderboard & PK Bonuses",
      icon: Trophy,
    },
    {
      num: "03",
      title: "Creator-First Protection & NOC",
      desc: "Work with 24/7 manager coaching, transparent settlements, and a written Guaranteed Leave & Digital NOC Certificate policy.",
      metric: "Zero-Objection Exit Guarantee",
      icon: Shield,
    },
  ],
  hi: [
    {
      num: "01",
      title: "लाइव स्ट्रीम गिफ्ट इनकम",
      desc: "अपनी प्रतिभा, बातचीत, सिंगिंग या गेमिंग से लाइव आएं और वर्चुअल गिफ्ट्स को सीधे असली कमाई में बदलें।",
      metric: "10,000 Beans = $1 सीधा रेट",
      icon: Video,
    },
    {
      num: "02",
      title: "दैनिक लक्ष्य और PK बैटल",
      desc: "डेली लाइव टारगेट पूरे करें, एजेंसी PK बैटल में भाग लें और साप्ताहिक बोनस रिवॉर्ड्स प्राप्त करें।",
      metric: "साप्ताहिक लीडरबोर्ड और PK बोनस",
      icon: Trophy,
    },
    {
      num: "03",
      title: "क्रिएटर सुरक्षा और गारंटीड NOC",
      desc: "24/7 मैनेजर सहायता, पारदर्शी भुगतान और बिना किसी आपत्ति के गारंटीड लीव व डिजिटल NOC सर्टिफिकेट।",
      metric: "बिना आपत्ति गारंटीड एग्जिट",
      icon: Shield,
    },
  ],
  hinglish: [
    {
      num: "01",
      title: "Live Stream Gift Income",
      desc: "Apne talent, chatting, singing ya entertainment se live aakar virtual gifts se daily real income earn karein.",
      metric: "10,000 Beans = $1 Direct Rate",
      icon: Video,
    },
    {
      num: "02",
      title: "Daily Targets & PK Battles",
      desc: "Daily streaming targets complete karein, agency PK battles join karein aur extra weekly bonus rewards payein.",
      metric: "Weekly Leaderboard & PK Bonus",
      icon: Trophy,
    },
    {
      num: "03",
      title: "Creator-First Security & NOC",
      desc: "24/7 manager support, 100% transparent payouts aur hamari written Guaranteed Leave + Digital NOC Certificate policy.",
      metric: "Zero-Objection Exit Guarantee",
      icon: Shield,
    },
  ],
};

function renderHubIcon(iconName: string) {
  switch (iconName) {
    case "gauge":
    case "fa-gauge-high":
      return <Gauge className="h-5 w-5" />;
    case "wallet":
    case "fa-wallet":
      return <Wallet className="h-5 w-5" />;
    case "graduation-cap":
    case "fa-graduation-cap":
      return <GraduationCap className="h-5 w-5" />;
    case "target":
    case "fa-bullseye":
      return <Target className="h-5 w-5" />;
    default:
      return <Zap className="h-5 w-5" />;
  }
}

function buildFallbackPublicData(): PublicPortalData {
  const seed = createDefaultPortalDatabase();
  const safeConfig = { ...seed.config };
  delete safeConfig.ADMIN_USER;
  delete safeConfig.ADMIN_PASS;
  delete safeConfig.ADMIN_PASS_HASH;
  return {
    config: safeConfig,
    nocPolicy: seed.nocPolicy,
    news: seed.news,
    buttons: seed.buttons,
    faqs: seed.faqs,
    translations: seed.translations,
    generatedAt: Date.now(),
  };
}

export default function App() {
  const prefersReducedMotion = useReducedMotion();
  const { isInstallable: pwaInstallable, isInstalled: pwaInstalled, install: triggerPwaInstall } =
    usePWAInstall();

  const [portalData, setPortalData] = useState<PublicPortalData>(() => {
    const base = buildFallbackPublicData();
    try {
      const savedLinksRaw = localStorage.getItem("UDAN_CUSTOM_LINKS");
      if (savedLinksRaw) {
        const savedLinks = JSON.parse(savedLinksRaw) as Partial<{
          DOWNLOAD_URL: string;
          SUPPORT_URL: string;
          GALLERY_URL: string;
        }>;
        if (savedLinks.DOWNLOAD_URL) base.config.DOWNLOAD_URL = savedLinks.DOWNLOAD_URL;
        if (savedLinks.SUPPORT_URL) base.config.SUPPORT_URL = savedLinks.SUPPORT_URL;
        if (savedLinks.GALLERY_URL) base.config.GALLERY_URL = savedLinks.GALLERY_URL;
      }
    } catch {
      // Ignore storage access errors
    }
    return base;
  });
  const [initialLoading, setInitialLoading] = useState(true);
  const [headerElevated, setHeaderElevated] = useState(false);
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (latest) => {
    setHeaderElevated(latest > 16);
  });

  // Always start on the airy Pearl White & Champagne light theme by default
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem("UDAN_THEME_V2");
      if (saved === "dark" || saved === "light") return saved;
    } catch {
      // Ignore storage access errors
    }
    return "light";
  });

  const [lang, setLang] = useState<LanguageCode>(() => {
    try {
      const saved = localStorage.getItem("UDAN_LANG") as LanguageCode | null;
      if (saved === "en" || saved === "hi" || saved === "hinglish") return saved;
    } catch {
      // Ignore storage access errors
    }
    return "en";
  });

  // UI interactive states
  const [activeNewsIdx, setActiveNewsIdx] = useState(0);
  const [openNewsModal, setOpenNewsModal] = useState<NewsItem | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string>("faq_1");
  const [hubModalKind, setHubModalKind] = useState<HubModalKind>(null);
  const [creatorHubOpen, setCreatorHubOpen] = useState(false);
  const [creatorHubMode, setCreatorHubMode] = useState<CreatorHubMode>("dashboard");
  const [trainingOpen, setTrainingOpen] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTabId>("privacy");
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const headerMenuRef = useRef<HTMLDivElement | null>(null);
  const [initialPartyRoomId, setInitialPartyRoomId] = useState<string>(() => {
    try {
      return new URLSearchParams(window.location.search).get("party")?.trim() || "";
    } catch {
      return "";
    }
  });
  const [initialPartyRefId, setInitialPartyRefId] = useState<string>(() => {
    try {
      return new URLSearchParams(window.location.search).get("ref")?.trim() || "";
    } catch {
      return "";
    }
  });
  const [partyOpen, setPartyOpen] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return Boolean(params.get("party")?.trim() || params.get("ref")?.trim());
    } catch {
      return false;
    }
  });
  const [activeCertificate, setActiveCertificate] = useState<NocRequestRecord | null>(null);
  const [logoImgFailed, setLogoImgFailed] = useState(false);
  const [academyImgFailed, setAcademyImgFailed] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // Admin login / first-run setup & workspace state
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [adminSetupRequired, setAdminSetupRequired] = useState(false);
  const [admUser, setAdmUser] = useState("admin");
  const [admPass, setAdmPass] = useState("");
  const [admPassConfirm, setAdmPassConfirm] = useState("");
  const [showAdmPass, setShowAdmPass] = useState(false);
  const [admLoginLoading, setAdmLoginLoading] = useState(false);
  const [admLoginError, setAdmLoginError] = useState("");
  const [adminToken, setAdminToken] = useState("");
  const [adminData, setAdminData] = useState<AdminDashboardData | null>(null);
  const [adminPanelOpen, setAdminPanelOpen] = useState(false);
  const [adminBackendOpen, setAdminBackendOpen] = useState(false);
  const [adminUpdateVersion, setAdminUpdateVersion] = useState(0);
  const [balanceRefreshVersion, setBalanceRefreshVersion] = useState(0);
  const initialHydratedRef = useRef(false);
  const adminTokenRef = useRef("");
  const adminPanelOpenRef = useRef(false);

  useEffect(() => {
    adminTokenRef.current = adminToken;
  }, [adminToken]);

  useEffect(() => {
    adminPanelOpenRef.current = adminPanelOpen;
  }, [adminPanelOpen]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const handleBalanceChanged = useCallback(() => {
    setBalanceRefreshVersion((v) => v + 1);
  }, []);

  // Sync light/dark theme class on <html>, PWA theme-color meta, and localStorage
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute("content", theme === "dark" ? "#16141A" : "#FDFBF7");
    }
    try {
      localStorage.setItem("UDAN_THEME_V2", theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(""), 3000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Clean up ?party / ?ref share parameters from the URL bar once captured
  useEffect(() => {
    if (!initialPartyRoomId && !initialPartyRefId) return;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("party") || url.searchParams.has("ref")) {
        url.searchParams.delete("party");
        url.searchParams.delete("ref");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      // Ignore history API issues
    }
  }, [initialPartyRoomId, initialPartyRefId]);

  // Close 3-dot header menu on outside click or Escape key
  useEffect(() => {
    if (!headerMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (headerMenuRef.current && !headerMenuRef.current.contains(event.target as Node)) {
        setHeaderMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setHeaderMenuOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [headerMenuOpen]);

  // Reset logo fallback flag whenever Admin updates LOGO_URL
  useEffect(() => {
    setLogoImgFailed(false);
  }, [portalData.config.LOGO_URL]);

  // Warm-preload all 8 compact 3D fish WebP icons & casino hall backdrop in browser idle
  useEffect(() => {
    const urls = [
      "/images/sym_koi_wild.webp",
      "/images/sym_whale.webp",
      "/images/sym_pearl_clam.webp",
      "/images/sym_seahorse.webp",
      "/images/sym_marlin.webp",
      "/images/sym_starfish.webp",
      "/images/sym_turtle.webp",
      "/images/sym_angelfish.webp",
      "/images/bg_casino_aquarium_palace.webp",
    ];
    const timer = window.setTimeout(() => {
      for (const url of urls) {
        const img = new Image();
        img.decoding = "async";
        img.src = url;
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  // Load persisted portal data on mount AND immediately force-refresh all portalData & user balances from Google Sheet on every Admin update action
  useEffect(() => {
    let active = true;
    const isAdminTriggeredRefresh = adminUpdateVersion > 0 && initialHydratedRef.current;

    const persistCustomLinks = (data: PublicPortalData) => {
      try {
        localStorage.setItem(
          "UDAN_CUSTOM_LINKS",
          JSON.stringify({
            DOWNLOAD_URL: data.config.DOWNLOAD_URL || "",
            SUPPORT_URL: data.config.SUPPORT_URL || "",
            GALLERY_URL: data.config.GALLERY_URL || "",
          })
        );
      } catch {
        // Ignore storage error
      }
    };

    if (isAdminTriggeredRefresh) {
      const activeToken = adminTokenRef.current;
      Promise.allSettled([
        fetchPublicPortalData(false),
        fetchSlotOverview(undefined, false),
        activeToken ? fetchAdminDashboard(activeToken, false, true) : Promise.resolve(null),
      ]).then(([portalResult, _slotResult, adminResult]) => {
        if (!active) return;
        if (portalResult.status === "fulfilled" && portalResult.value) {
          setPortalData(portalResult.value);
          persistCustomLinks(portalResult.value);
        }
        if (
          adminResult.status === "fulfilled" &&
          adminResult.value &&
          adminResult.value.adminData
        ) {
          setAdminData(adminResult.value.adminData);
          if (adminResult.value.adminData.publicData) {
            setPortalData(adminResult.value.adminData.publicData);
            persistCustomLinks(adminResult.value.adminData.publicData);
          }
        }
        setBalanceRefreshVersion((prev) => prev + 1);
      });

      return () => {
        active = false;
      };
    }

    const startedAt = Date.now();
    const minSplashMs = prefersReducedMotion ? 0 : 520;
    const failsafeTimer = window.setTimeout(() => {
      if (active) setInitialLoading(false);
    }, 1800);

    fetchPublicPortalData(false)
      .then((data) => {
        if (!active) return;
        setPortalData(data);
        persistCustomLinks(data);
        if (data.faqs.length > 0) {
          setOpenFaqId(data.faqs[0].id);
        }
      })
      .catch(() => {
        // Keep seeded fallback data cleanly if backend is restarting
      })
      .finally(() => {
        initialHydratedRef.current = true;
        if (!active) return;
        const elapsed = Date.now() - startedAt;
        const remaining = Math.max(0, minSplashMs - elapsed);
        window.setTimeout(() => {
          if (active) setInitialLoading(false);
        }, remaining);
      });

    return () => {
      active = false;
      window.clearTimeout(failsafeTimer);
    };
  }, [prefersReducedMotion, adminUpdateVersion]);

  // Subscribe to real-time SSE portal & balance updates + instant PWA resume/version sync
  useEffect(() => {
    void checkLiveAppVersion();

    let lastResumeRefreshAt = 0;
    const syncOnForeground = () => {
      const now = Date.now();
      if (now - lastResumeRefreshAt < 4000) return;
      lastResumeRefreshAt = now;
      void checkLiveAppVersion();
      fetchPublicPortalData(false)
        .then((data) => {
          if (data && data.config) {
            setPortalData(data);
          }
        })
        .catch(() => {});
      setBalanceRefreshVersion((prev) => prev + 1);

      const activeToken = adminTokenRef.current;
      if (activeToken && adminPanelOpenRef.current) {
        fetchAdminDashboard(activeToken, false, false)
          .then((res) => {
            if (res?.adminData) {
              setAdminData(res.adminData);
              if (res.adminData.publicData) {
                setPortalData(res.adminData.publicData);
              }
            }
          })
          .catch(() => {});
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        syncOnForeground();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", syncOnForeground);

    if (typeof EventSource === "undefined") {
      return () => {
        document.removeEventListener("visibilitychange", onVisibility);
        window.removeEventListener("focus", syncOnForeground);
      };
    }

    const source = new EventSource("/api/portal/stream");
    const onAppVersion = (event: MessageEvent) => {
      try {
        const next = JSON.parse(event.data) as ServerVersionPayload;
        handleIncomingServerVersion(next);
      } catch {
        // Ignore malformed event frame
      }
    };
    const onPortalUpdate = (event: MessageEvent) => {
      try {
        const next = JSON.parse(event.data) as PublicPortalData;
        if (next && next.config) {
          setPortalData(next);
        }
      } catch {
        // Ignore malformed event frame
      }
    };
    const onBalanceRefresh = () => {
      setBalanceRefreshVersion((prev) => prev + 1);
    };
    let adminRefreshTimer: number | null = null;
    const onAdminRefresh = () => {
      const activeToken = adminTokenRef.current;
      if (!activeToken || !adminPanelOpenRef.current) return;
      if (adminRefreshTimer !== null) {
        window.clearTimeout(adminRefreshTimer);
      }
      adminRefreshTimer = window.setTimeout(() => {
        adminRefreshTimer = null;
        const latestToken = adminTokenRef.current;
        if (!latestToken || !adminPanelOpenRef.current) return;
        fetchAdminDashboard(latestToken, false, false)
          .then((res) => {
            if (res?.adminData) {
              setAdminData(res.adminData);
              if (res.adminData.publicData) {
                setPortalData(res.adminData.publicData);
              }
            }
          })
          .catch(() => {
            // Ignore transient poll errors
          });
      }, 280);
    };
    source.addEventListener("app-version", onAppVersion as EventListener);
    source.addEventListener("portal-update", onPortalUpdate as EventListener);
    source.addEventListener("balance-refresh", onBalanceRefresh as EventListener);
    source.addEventListener("admin-refresh", onAdminRefresh as EventListener);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", syncOnForeground);
      if (adminRefreshTimer !== null) {
        window.clearTimeout(adminRefreshTimer);
      }
      source.removeEventListener("app-version", onAppVersion as EventListener);
      source.removeEventListener("portal-update", onPortalUpdate as EventListener);
      source.removeEventListener("balance-refresh", onBalanceRefresh as EventListener);
      source.removeEventListener("admin-refresh", onAdminRefresh as EventListener);
      source.close();
    };
  }, []);

  // Apply dynamic theme custom properties & page title from settings
  useEffect(() => {
    const cfg = portalData.config;
    const root = document.documentElement;
    if (cfg.THEME_BG) root.style.setProperty("--studio-dark-bg", cfg.THEME_BG);
    if (cfg.THEME_ACCENT) root.style.setProperty("--studio-accent", cfg.THEME_ACCENT);
    if (cfg.THEME_SECONDARY) root.style.setProperty("--studio-secondary", cfg.THEME_SECONDARY);
    if (cfg.THEME_GOLD) root.style.setProperty("--studio-gold", cfg.THEME_GOLD);
    if (cfg.APP_NAME) document.title = cfg.APP_NAME;
  }, [portalData.config]);

  // Rotate live news ticker
  useEffect(() => {
    if (portalData.news.length <= 1) return;
    const interval = window.setInterval(() => {
      setActiveNewsIdx((prev) => (prev + 1) % portalData.news.length);
    }, 4800);
    return () => window.clearInterval(interval);
  }, [portalData.news.length]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const handleLanguageChange = (next: LanguageCode) => {
    setLang(next);
    try {
      localStorage.setItem("UDAN_LANG", next);
    } catch {
      // Ignore storage error
    }
  };

  const tr = useCallback(
    (key: string): string => {
      const entry = portalData.translations[key];
      if (entry && entry[lang]) return entry[lang];
      if (entry && entry.en) return entry.en;
      return key;
    },
    [portalData.translations, lang]
  );

  const cfg = portalData.config;

  const smoothJumpToSection = useCallback((selector: string) => {
    const target = document.querySelector(selector);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const handleCopyAgencyId = async () => {
    const id = cfg.AGENCY_ID || "2931185";
    try {
      await navigator.clipboard.writeText(id);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = id;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
    showToast(tr("copied_toast"));
  };

  const openFreshLoginModal = useCallback(async () => {
    setAdmLoginError("");
    setAdmPass("");
    setAdmPassConfirm("");
    setShowAdmPass(false);
    setLoginModalOpen(true);
    try {
      const status = await fetchAdminAuthStatus();
      setAdminSetupRequired(status.setupRequired);
      if (status.usernameHint) {
        setAdmUser(status.usernameHint);
      }
    } catch {
      setAdminSetupRequired(false);
    }
  }, []);

  const handleOpenAdminEntry = () => {
    if (adminToken && adminData) {
      setAdminPanelOpen(true);
      void fetchAdminDashboard(adminToken, false, false)
        .then((res) => {
          if (res?.adminData) {
            setAdminData(res.adminData);
            if (res.adminData.publicData) {
              setPortalData(res.adminData.publicData);
            }
          }
        })
        .catch(() => {});
      return;
    }
    void openFreshLoginModal();
  };

  const handleAdminSignOut = async (reopenLogin = false) => {
    const currentToken = adminToken;
    setAdminToken("");
    setAdminData(null);
    setAdminPanelOpen(false);
    if (currentToken) {
      try {
        await adminLogoutRequest(currentToken);
      } catch {
        // Ignore network errors during logout
      }
    }
    showToast("Signed out of Admin Control Center");
    if (reopenLogin) {
      void openFreshLoginModal();
    }
  };

  const handleAdminLoginOrSetup = async (e: FormEvent) => {
    e.preventDefault();
    setAdmLoginError("");

    if (adminSetupRequired) {
      if (admUser.trim().length < 3) {
        setAdmLoginError("Username must be at least 3 characters.");
        return;
      }
      if (admPass.trim().length < 6) {
        setAdmLoginError("Password must be at least 6 characters.");
        return;
      }
      if (admPass.trim() !== admPassConfirm.trim()) {
        setAdmLoginError("Passwords do not match.");
        return;
      }
    }

    setAdmLoginLoading(true);
    try {
      const res = adminSetupRequired
        ? await setupAdminCredentials(admUser.trim(), admPass.trim())
        : await adminLoginRequest(admUser.trim(), admPass.trim());

      setAdminToken(res.token);
      setAdminData(res.adminData);
      setPortalData(res.adminData.publicData);
      setAdminSetupRequired(false);
      setLoginModalOpen(false);
      setAdminPanelOpen(true);
      setAdmPass("");
      setAdmPassConfirm("");
      showToast(
        adminSetupRequired
          ? "Admin account created & Control Center unlocked"
          : "Admin Control Center unlocked"
      );
    } catch (err) {
      setAdmLoginError(err instanceof Error ? err.message : "Invalid Admin credentials.");
    } finally {
      setAdmLoginLoading(false);
    }
  };

  const handleHubCardClick = (btn: HubButtonItem) => {
    const link = classifyPortalLink(btn.url);
    if (link.kind === "modal") {
      if (link.href === "#hub-dashboard") setHubModalKind("dashboard");
      else if (link.href === "#hub-earnings") setHubModalKind("earnings");
      else if (link.href === "#hub-missions") setHubModalKind("missions");
      return;
    }
    if (link.kind === "anchor") {
      smoothJumpToSection(link.href);
      return;
    }
    showToast("Set a destination URL for this card in Admin → Links & Hub");
  };

  const currentNews = portalData.news[activeNewsIdx] || portalData.news[0];
  const heroDownloadLink = classifyPortalLink(cfg.DOWNLOAD_URL);
  const galleryActionLink = classifyPortalLink(cfg.GALLERY_URL || "#gallerySection");
  const openNewsLink = openNewsModal ? classifyPortalLink(openNewsModal.link) : null;

  // Filter out legacy external Creator Dashboard, Previous Record & old Host Training Center cards now built directly into the portal
  const filteredHubButtons = useMemo(() => {
    return portalData.buttons.filter((btn) => {
      const urlLower = String(btn.url || "").toLowerCase();
      const titleLower = String(btn.title_en || "").toLowerCase().trim();
      if (
        urlLower.includes("livedatahost.netlify.app") ||
        urlLower.includes("hostincomehistory.netlify.app") ||
        urlLower.includes("sites.google.com/view/guidance280")
      ) {
        return false;
      }
      if (
        titleLower === "creator dashboard" ||
        titleLower === "current month record" ||
        titleLower === "previous month records" ||
        titleLower === "previous records" ||
        titleLower === "host training center" ||
        titleLower === "creator training center"
      ) {
        return false;
      }
      return true;
    });
  }, [portalData.buttons]);

  const openCreatorHub = useCallback((targetMode: CreatorHubMode) => {
    setCreatorHubMode(targetMode);
    setHeaderMenuOpen(false);
    setTrainingOpen(false);
    setCreatorHubOpen(true);
  }, []);

  const openTrainingCenter = useCallback(() => {
    setHeaderMenuOpen(false);
    setCreatorHubOpen(false);
    setLegalOpen(false);
    setTrainingOpen(true);
  }, []);

  const openLegalCenter = useCallback((tab: LegalTabId = "privacy") => {
    setHeaderMenuOpen(false);
    setCreatorHubOpen(false);
    setTrainingOpen(false);
    setLegalTab(tab);
    setLegalOpen(true);
  }, []);

  const heroMetrics = useMemo(
    () => [
      { value: cfg.STAT_1_VAL || "100%", label: cfg.STAT_1_LBL || "Transparent Payouts", highlight: true },
      { value: cfg.STAT_2_VAL || "24/7", label: cfg.STAT_2_LBL || "Live Host Support", highlight: false },
      { value: cfg.STAT_3_VAL || "4 Tiers", label: cfg.STAT_3_LBL || "Guaranteed NOC Exit", highlight: true },
      { value: cfg.STAT_4_VAL || "Instant", label: cfg.STAT_4_LBL || "Digital NOC Certificate", highlight: false },
    ],
    [cfg]
  );

  const earnCards = EARNING_PILLARS[lang] || EARNING_PILLARS.en;
  const surfaceCard = "champagne-glass rounded-2xl";

  return (
    <div className="studio-light-canvas relative min-h-screen overflow-x-clip text-stone-900 transition-colors duration-300 dark:text-stone-100">
      {/* Branded Studio Splash Loader & Top Smooth Scroll Progress */}
      <StudioLoader visible={initialLoading} agencyName={cfg.AGENCY_NAME || "TEAM UDAN"} />
      <ScrollProgressBar />

      {/* Airy Pearl, Ivory & Champagne Ambient Atmosphere Orbs */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="studio-orb-1 absolute -top-36 -left-28 h-[480px] w-[480px] rounded-full bg-gradient-to-br from-[#F7DFC2]/65 via-[#F9E7D5]/45 to-transparent blur-[115px] dark:from-rose-600/12 dark:via-amber-500/8 dark:to-transparent" />
        <div className="studio-orb-2 absolute top-24 -right-32 h-[500px] w-[500px] rounded-full bg-gradient-to-bl from-[#F8D6DE]/55 via-[#FBF0E4]/45 to-transparent blur-[120px] dark:from-amber-500/12 dark:via-rose-500/8 dark:to-transparent" />
        <div className="studio-orb-3 absolute bottom-[-120px] left-1/3 h-[430px] w-[430px] rounded-full bg-gradient-to-tr from-[#F2E2CC]/55 via-[#FAF2E8]/40 to-transparent blur-[115px] dark:from-amber-400/8 dark:to-transparent" />
      </div>

      {/* COMPACT, BOLD ANIMATED HEADER WITH 3-DOT UTILITY MENU */}
      <motion.header
        initial={prefersReducedMotion ? false : { y: -12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className={`sticky top-0 z-30 border-b transition-all duration-300 ${
          headerElevated
            ? "border-[#DFCBB3]/90 bg-[#FFFDF9]/94 shadow-[0_10px_28px_-20px_rgba(120,78,42,0.28)] backdrop-blur-xl dark:border-white/12 dark:bg-[#16141A]/94"
            : "border-[#EAE0D2]/75 bg-[#FFFDF9]/82 backdrop-blur-lg dark:border-white/8 dark:bg-[#16141A]/84"
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
          {/* Bold Animated TEAM UDAN Brand Wordmark */}
          <motion.a
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            href="#"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="flex shrink-0 items-center gap-2.5 whitespace-nowrap focus-visible:outline-none"
          >
            {cfg.LOGO_TYPE === "IMAGE" && cfg.LOGO_URL && !logoImgFailed ? (
              <motion.img
                animate={prefersReducedMotion ? undefined : { rotate: [0, 3, -3, 0] }}
                transition={
                  prefersReducedMotion
                    ? undefined
                    : { duration: 6, repeat: Infinity, ease: "easeInOut" }
                }
                src={cfg.LOGO_URL || BRAND_EMBLEM_IMAGE}
                alt={cfg.AGENCY_NAME}
                referrerPolicy="no-referrer"
                fetchPriority="high"
                decoding="async"
                width={32}
                height={32}
                onError={() => setLogoImgFailed(true)}
                className="h-8 w-8 rounded-lg border border-[#D7A34D]/75 object-cover shadow-xs"
              />
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#881337] to-[#C8923E] text-white shadow-xs">
                <Radio className="h-4 w-4" />
              </span>
            )}
            <span className="brand-animated-text font-display text-xl font-black tracking-tight uppercase sm:text-2xl">
              {cfg.AGENCY_NAME || "TEAM UDAN"}
            </span>
          </motion.a>

          {/* Compact Single-Line Primary Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 text-[13px] font-bold text-stone-700 dark:text-stone-200 lg:flex"
          >
            <button
              type="button"
              onClick={() => openCreatorHub("dashboard")}
              className="group relative py-1 shrink-0 whitespace-nowrap transition-colors hover:text-[#9F1239] dark:hover:text-amber-300"
            >
              <span>Dashboard</span>
              <span className="pointer-events-none absolute right-0 bottom-0 left-0 h-[2px] origin-left scale-x-0 rounded-full bg-gradient-to-r from-[#9F1239] to-[#C8923E] transition-transform duration-200 ease-out group-hover:scale-x-100" />
            </button>

            <button
              type="button"
              onClick={() => openCreatorHub("records")}
              className="group relative py-1 shrink-0 whitespace-nowrap transition-colors hover:text-[#9F1239] dark:hover:text-amber-300"
            >
              <span>Previous Records</span>
              <span className="pointer-events-none absolute right-0 bottom-0 left-0 h-[2px] origin-left scale-x-0 rounded-full bg-gradient-to-r from-[#9F1239] to-[#C8923E] transition-transform duration-200 ease-out group-hover:scale-x-100" />
            </button>

            <button
              type="button"
              onClick={openTrainingCenter}
              className="group relative py-1 shrink-0 whitespace-nowrap transition-colors hover:text-[#9F1239] dark:hover:text-amber-300"
            >
              <span>Training</span>
              <span className="pointer-events-none absolute right-0 bottom-0 left-0 h-[2px] origin-left scale-x-0 rounded-full bg-gradient-to-r from-[#0F766E] to-[#C8923E] transition-transform duration-200 ease-out group-hover:scale-x-100" />
            </button>

            <button
              type="button"
              onClick={() => setPartyOpen(true)}
              className="group relative py-1 shrink-0 whitespace-nowrap transition-colors hover:text-[#9F1239] dark:hover:text-amber-300"
            >
              <span>Party Room</span>
              <span className="pointer-events-none absolute right-0 bottom-0 left-0 h-[2px] origin-left scale-x-0 rounded-full bg-gradient-to-r from-[#9F1239] to-[#C8923E] transition-transform duration-200 ease-out group-hover:scale-x-100" />
            </button>

            {[
              { href: "#nocSection", label: "NOC Policy" },
              { href: "#gallerySection", label: "Gallery" },
              { href: "#faqSection", label: "FAQ" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  smoothJumpToSection(item.href);
                }}
                className="group relative py-1 shrink-0 whitespace-nowrap transition-colors hover:text-[#9F1239] dark:hover:text-amber-300"
              >
                <span>{item.label}</span>
                <span className="pointer-events-none absolute right-0 bottom-0 left-0 h-[2px] origin-left scale-x-0 rounded-full bg-gradient-to-r from-[#9F1239] to-[#C8923E] transition-transform duration-200 ease-out group-hover:scale-x-100" />
              </a>
            ))}
          </nav>

          {/* Compact 3-Dot Utility Menu */}
          <div ref={headerMenuRef} className="relative flex shrink-0 items-center">
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={() => setHeaderMenuOpen((v) => !v)}
              aria-label="Open portal options menu"
              aria-haspopup="menu"
              aria-expanded={headerMenuOpen}
              className="btn-luxury-glass inline-flex h-9 w-9 items-center justify-center rounded-xl text-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9F1239] dark:text-stone-100"
            >
              <MoreVertical className="h-4 w-4" />
            </motion.button>

            <AnimatePresence>
              {headerMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  role="menu"
                  aria-label="Portal settings and navigation"
                  className="absolute top-11 right-0 z-50 w-64 origin-top-right overflow-hidden rounded-2xl border border-[#E2D3BE] bg-[#FFFDF9]/98 p-2.5 shadow-[0_24px_56px_-18px_rgba(68,40,18,0.34)] backdrop-blur-xl dark:border-white/14 dark:bg-[#191620]/98 dark:shadow-2xl"
                >
                  {/* Mobile Quick Navigation */}
                  <div className="mb-2 border-b border-[#EFE3D2] pb-2 dark:border-white/10 lg:hidden">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openCreatorHub("dashboard")}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-stone-800 hover:bg-[#FAF1E4] dark:text-stone-100 dark:hover:bg-white/8"
                    >
                      <Gauge className="h-4 w-4 text-[#9F1239] dark:text-rose-400" />
                      <span>Creator Dashboard</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openCreatorHub("records")}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-stone-800 hover:bg-[#FAF1E4] dark:text-stone-100 dark:hover:bg-white/8"
                    >
                      <History className="h-4 w-4 text-[#A16E24] dark:text-amber-300" />
                      <span>Previous Records</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={openTrainingCenter}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-stone-800 hover:bg-[#FAF1E4] dark:text-stone-100 dark:hover:bg-white/8"
                    >
                      <GraduationCap className="h-4 w-4 text-teal-600 dark:text-teal-300" />
                      <span>Host Training Center</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setHeaderMenuOpen(false);
                        setPartyOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-stone-800 hover:bg-[#FAF1E4] dark:text-stone-100 dark:hover:bg-white/8"
                    >
                      <Crown className="h-4 w-4 text-[#C8923E] dark:text-amber-300" />
                      <span>Live Party Room</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setHeaderMenuOpen(false);
                        smoothJumpToSection("#nocSection");
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-stone-800 hover:bg-[#FAF1E4] dark:text-stone-100 dark:hover:bg-white/8"
                    >
                      <FileSignature className="h-4 w-4 text-stone-500 dark:text-stone-400" />
                      <span>NOC Policy</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setHeaderMenuOpen(false);
                        smoothJumpToSection("#gallerySection");
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-stone-800 hover:bg-[#FAF1E4] dark:text-stone-100 dark:hover:bg-white/8"
                    >
                      <Images className="h-4 w-4 text-stone-500 dark:text-stone-400" />
                      <span>Gallery</span>
                    </button>
                  </div>

                  {/* Theme Switcher */}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      handleToggleTheme();
                      setHeaderMenuOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-2.5 text-xs font-bold text-stone-800 transition-colors hover:bg-[#FAF1E4] dark:text-stone-100 dark:hover:bg-white/8"
                  >
                    <span className="flex items-center gap-2.5">
                      {theme === "dark" ? (
                        <Sun className="h-4 w-4 text-amber-400" />
                      ) : (
                        <Moon className="h-4 w-4 text-[#9F1239]" />
                      )}
                      <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
                    </span>
                    <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[10px] font-extrabold text-stone-600 dark:bg-white/10 dark:text-stone-300">
                      {theme === "dark" ? "DARK" : "LIGHT"}
                    </span>
                  </button>

                  {/* Language Switcher */}
                  <div className="mt-1 rounded-xl px-2.5 py-2">
                    <div className="mb-1.5 flex items-center gap-2 text-[11px] font-bold text-stone-500 dark:text-stone-400">
                      <Globe className="h-3.5 w-3.5" />
                      <span>Language</span>
                    </div>
                    <div
                      role="group"
                      aria-label="Language selection"
                      className="grid grid-cols-3 gap-1 rounded-xl border border-[#E6D9C6] bg-[#FAF4EC] p-1 dark:border-white/10 dark:bg-[#121017]"
                    >
                      {(
                        [
                          { code: "en", label: "EN" },
                          { code: "hi", label: "हिंदी" },
                          { code: "hinglish", label: "Hinglish" },
                        ] as const
                      ).map((item) => (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => {
                            handleLanguageChange(item.code);
                            setHeaderMenuOpen(false);
                          }}
                          className={`rounded-lg py-1.5 text-[11px] font-extrabold transition-colors ${
                            lang === item.code
                              ? "bg-[#9F1239] text-white shadow-xs"
                              : "text-stone-600 hover:text-stone-950 dark:text-stone-400 dark:hover:text-white"
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* PWA Install Option */}
                  {!pwaInstalled && pwaInstallable && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={async () => {
                        setHeaderMenuOpen(false);
                        const ok = await triggerPwaInstall();
                        if (ok) {
                          showToast(`${cfg.AGENCY_NAME || "TEAM UDAN"} installed on your device`);
                        }
                      }}
                      className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-xs font-bold text-stone-800 transition-colors hover:bg-[#FAF1E4] dark:text-stone-100 dark:hover:bg-white/8"
                    >
                      <Smartphone className="h-4 w-4 text-[#A16E24] dark:text-amber-300" />
                      <span>Install App</span>
                    </button>
                  )}

                  {/* Privacy Policy & Legal Entry */}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openLegalCenter("privacy")}
                    className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-xs font-bold text-stone-800 transition-colors hover:bg-[#FAF1E4] dark:text-stone-100 dark:hover:bg-white/8"
                  >
                    <FileText className="h-4 w-4 text-stone-600 dark:text-stone-300" />
                    <span>Privacy Policy &amp; Terms</span>
                  </button>

                  {/* Admin Control Entry */}
                  <div className="mt-2 space-y-1.5 border-t border-[#EFE3D2] pt-2 dark:border-white/10">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setHeaderMenuOpen(false);
                        setAdminBackendOpen(true);
                      }}
                      className="flex w-full items-center justify-between rounded-xl border border-[#E5D0AC] bg-[#FDF6E9] px-3 py-2.5 text-xs font-extrabold text-[#7C4F16] transition-colors hover:bg-[#F9EBD1] dark:border-amber-400/25 dark:bg-amber-400/12 dark:text-amber-200 dark:hover:bg-amber-400/20"
                    >
                      <span className="flex items-center gap-2 whitespace-nowrap">
                        <KeyRound className="h-4 w-4 shrink-0 text-[#B88435] dark:text-amber-300" />
                        <span>Admin Backend Area</span>
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-75" />
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setHeaderMenuOpen(false);
                        handleOpenAdminEntry();
                      }}
                      className="flex w-full items-center justify-between rounded-xl bg-stone-900 px-3 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-stone-800 dark:bg-white dark:text-stone-950 dark:hover:bg-stone-200"
                    >
                      <span className="flex items-center gap-2">
                        <Shield className="h-4 w-4" />
                        <span>{adminToken ? "Open Admin Panel" : "Admin Login"}</span>
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 opacity-75" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        {/* Subtle Animated Champagne Shimmer Hairline */}
        <div className="pointer-events-none relative h-[1.5px] w-full overflow-hidden bg-transparent">
          <div className="header-champagne-line mx-auto h-full w-2/3 bg-gradient-to-r from-transparent via-[#C8923E]/65 to-transparent" />
        </div>
      </motion.header>

      {/* MAIN PORTAL CONTENT */}
      <main className="relative z-10 mx-auto max-w-6xl px-5 pb-24 sm:px-6">
        {/* HERO BROADCAST STAGE */}
        <section className="pt-7 sm:pt-9">
          <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
            {/* Hero Text Column with Subtle Floating Motion */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
              animate={
                prefersReducedMotion
                  ? { opacity: 1, y: 0 }
                  : { opacity: 1, y: [0, -4, 0] }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0.25 }
                  : {
                      opacity: { duration: 0.55, ease: [0.16, 1, 0.3, 1] },
                      y: {
                        duration: 6.4,
                        repeat: Infinity,
                        repeatType: "mirror",
                        ease: "easeInOut",
                        delay: 0.4,
                      },
                    }
              }
              className="flex flex-col justify-center lg:col-span-6"
            >
              <h1 className="font-display text-balance-headline text-4xl font-extrabold leading-[1.08] tracking-tight text-slate-950 dark:text-white sm:text-5xl lg:text-[3.25rem]">
                {tr("hero_headline")}
              </h1>

              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-700 dark:text-slate-300">
                {tr("hero_sub")}
              </p>

              {/* Cleanly Mapped Primary Portal App Launchers (Full-Screen Pages) */}
              <div className="mt-7 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <motion.button
                  whileHover={{ y: -2, scale: 1.015 }}
                  whileTap={{ scale: 0.975 }}
                  transition={{ duration: 0.16 }}
                  type="button"
                  onClick={() => openCreatorHub("dashboard")}
                  className="btn-shimmer btn-luxury-primary flex items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-extrabold text-white shadow-sm whitespace-nowrap"
                >
                  <Gauge className="h-4 w-4 shrink-0" />
                  <span>Creator Dashboard</span>
                </motion.button>

                <motion.button
                  whileHover={{ y: -2, scale: 1.015 }}
                  whileTap={{ scale: 0.975 }}
                  transition={{ duration: 0.16 }}
                  type="button"
                  onClick={() => openCreatorHub("records")}
                  className="btn-shimmer btn-luxury-gold flex items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-extrabold whitespace-nowrap"
                >
                  <History className="h-4 w-4 shrink-0" />
                  <span>Previous Records</span>
                </motion.button>

                <motion.button
                  whileHover={{ y: -2.5, scale: 1.015 }}
                  whileTap={{ scale: 0.975 }}
                  transition={{ duration: 0.16 }}
                  type="button"
                  onClick={openTrainingCenter}
                  className="btn-shimmer btn-training-animated group flex items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-extrabold whitespace-nowrap sm:col-span-2"
                >
                  <motion.span
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : { y: [0, -2, 0], rotate: [0, -7, 6, 0] }
                    }
                    transition={
                      prefersReducedMotion
                        ? undefined
                        : { duration: 3.2, repeat: Infinity, ease: "easeInOut" }
                    }
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/18 ring-1 ring-amber-200/50 backdrop-blur-xs"
                  >
                    <GraduationCap className="h-3.5 w-3.5 text-[#FEF3C7]" />
                  </motion.span>
                  <span>Host Training Center</span>
                  <motion.span
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : { scale: [1, 1.25, 1], opacity: [0.75, 1, 0.75] }
                    }
                    transition={
                      prefersReducedMotion
                        ? undefined
                        : { duration: 2.2, repeat: Infinity, ease: "easeInOut" }
                    }
                    className="shrink-0 text-[#FDE68A]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                  </motion.span>
                </motion.button>

                {/* Royal Live Party Room Flagship Visual Launcher */}
                <motion.button
                  whileHover={{ y: -2.5, scale: 1.012 }}
                  whileTap={{ scale: 0.985 }}
                  transition={{ duration: 0.18 }}
                  type="button"
                  onClick={() => setPartyOpen(true)}
                  className="btn-shimmer group relative flex items-center justify-between gap-3 overflow-hidden rounded-xl border border-[#E7BF68]/90 bg-[#230813] px-4 py-3.5 text-left text-white shadow-[0_18px_36px_-14px_rgba(92,16,44,0.68)] sm:col-span-2"
                >
                  <img
                    src={ROYAL_PARTY_PORTAL_BANNER}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    decoding="async"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-55 transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#1A050D]/95 via-[#4A0E24]/78 to-[#7C4B12]/65"
                  />
                  <span className="relative z-10 flex min-w-0 items-center gap-3">
                    <motion.span
                      animate={
                        prefersReducedMotion
                          ? undefined
                          : { y: [0, -2, 0], rotate: [0, -5, 5, 0] }
                      }
                      transition={
                        prefersReducedMotion
                          ? undefined
                          : { duration: 3.4, repeat: Infinity, ease: "easeInOut" }
                      }
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#FEF08A] via-[#E5B03B] to-[#9A5B0F] text-[#240712] shadow-md ring-1 ring-[#FEF3C7]/85"
                    >
                      <Crown className="h-4.5 w-4.5" />
                    </motion.span>
                    <span className="min-w-0">
                      <span className="block text-sm font-extrabold tracking-tight text-[#FFFDF8]">
                        Royal Live Party Room
                      </span>
                      <span className="block truncate text-[11px] font-medium text-[#FDE68A]/90">
                        Public &amp; Private Lounges · 9 Crown Seats · Live Voice Stage
                      </span>
                    </span>
                  </span>
                  <span className="relative z-10 inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-extrabold text-[#FEF08A]">
                    <span className="hidden sm:inline">Enter</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </span>
                </motion.button>
              </div>

              {/* Clean Compact Utility Links Row */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {cfg.SHOW_DOWNLOAD !== "NO" && heroDownloadLink.kind !== "empty" && (
                  <motion.a
                    whileHover={{ y: -1.5, scale: 1.01 }}
                    whileTap={{ scale: 0.97 }}
                    href={heroDownloadLink.href}
                    target={heroDownloadLink.kind === "external" ? "_blank" : undefined}
                    rel={heroDownloadLink.kind === "external" ? "noopener noreferrer" : undefined}
                    className="btn-luxury-glass inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5 text-[#9F1239] dark:text-rose-400" />
                    <span>{tr("btn_download")}</span>
                  </motion.a>
                )}

                <motion.a
                  whileHover={{ y: -1.5, scale: 1.01 }}
                  whileTap={{ scale: 0.97 }}
                  href="#nocSection"
                  onClick={(e) => {
                    e.preventDefault();
                    smoothJumpToSection("#nocSection");
                  }}
                  className="btn-luxury-glass inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap"
                >
                  <FileSignature className="h-3.5 w-3.5 text-[#9F1239] dark:text-rose-400" />
                  <span>{tr("btn_noc_jump")}</span>
                </motion.a>

                {galleryActionLink.kind === "external" ? (
                  <motion.a
                    whileHover={{ y: -1.5, scale: 1.01 }}
                    whileTap={{ scale: 0.97 }}
                    href={galleryActionLink.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-luxury-glass inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap"
                  >
                    <Images className="h-3.5 w-3.5 text-[#9F1239] dark:text-rose-400" />
                    <span>Gallery</span>
                    <ArrowUpRight className="h-3 w-3 text-stone-400" />
                  </motion.a>
                ) : (
                  <motion.button
                    whileHover={{ y: -1.5, scale: 1.01 }}
                    whileTap={{ scale: 0.97 }}
                    type="button"
                    onClick={() => smoothJumpToSection(galleryActionLink.href || "#gallerySection")}
                    className="btn-luxury-glass inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap"
                  >
                    <Images className="h-3.5 w-3.5 text-[#9F1239] dark:text-rose-400" />
                    <span>Gallery</span>
                  </motion.button>
                )}
              </div>
            </motion.div>

            {/* Animated Hero Broadcast Gallery Carousel with Subtle Out-of-Phase Floating Motion */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 20, scale: 0.985 }}
              animate={
                prefersReducedMotion
                  ? { opacity: 1, y: 0, scale: 1 }
                  : { opacity: 1, y: [0, -8, 0], scale: 1 }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0.25 }
                  : {
                      opacity: { duration: 0.65, ease: [0.16, 1, 0.3, 1] },
                      scale: { duration: 0.65, ease: [0.16, 1, 0.3, 1] },
                      y: {
                        duration: 5.5,
                        repeat: Infinity,
                        repeatType: "mirror",
                        ease: "easeInOut",
                      },
                    }
              }
              className="lg:col-span-6"
            >
              <HeroBroadcastCarousel
                lang={lang}
                agencyName={cfg.AGENCY_NAME || "TEAM UDAN"}
                agencyId={cfg.AGENCY_ID || "2931185"}
                onCopyAgencyId={() => void handleCopyAgencyId()}
              />
            </motion.div>
          </div>

          {/* Full-Width 4-Column Proof Strip */}
          <div
            className={`mt-9 grid grid-cols-2 divide-y divide-rose-100 sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:divide-white/8 ${surfaceCard}`}
          >
            {heroMetrics.map((metric) => (
              <div key={metric.label} className="px-5 py-4">
                <div
                  className={`font-mono-tabular text-xl font-bold sm:text-2xl ${
                    metric.highlight
                      ? "text-amber-700 dark:text-amber-300"
                      : "text-slate-950 dark:text-white"
                  }`}
                >
                  {metric.value}
                </div>
                <div className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                  {metric.label}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ROYAL LIVE PARTY ROOM VISUAL SHOWCASE */}
        <motion.section
          aria-label="Royal Live Party Room Showcase"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.18 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="mt-7"
        >
          <div className="group relative overflow-hidden rounded-3xl border border-[#DFB968]/80 bg-gradient-to-br from-[#1C060F] via-[#3A0C1E] to-[#16050B] shadow-[0_26px_60px_-22px_rgba(78,16,38,0.52)] dark:border-[#DFB968]/45">
            {/* Bespoke Architectural Royal Palace Lounge Artwork */}
            <img
              src={ROYAL_PARTY_PORTAL_BANNER}
              alt="Royal Live Party Room imperial palace voice lounge"
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            />

            {/* Measured Editorial Contrast Scrim (WCAG AA readability across viewports) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#120308]/94 via-[#1F0711]/78 to-[#120308]/32 sm:via-[#1F0711]/68 sm:to-[#120308]/20"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#120308]/85 via-transparent to-[#120308]/25 sm:hidden"
            />

            {/* Fine Architectural Burnished-Gold Inner Border */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-3 rounded-2xl border border-[#F3CE7B]/25"
            />

            <div className="relative z-10 flex min-h-[270px] flex-col justify-between gap-6 p-6 sm:min-h-[320px] sm:flex-row sm:items-end sm:p-9 lg:p-11">
              <div className="max-w-xl">
                <p className="text-[11px] font-extrabold tracking-[0.22em] text-[#F3CE7B] uppercase">
                  Royal Audio Darbar · {cfg.AGENCY_NAME || "TEAM UDAN"}
                </p>
                <h2 className="font-display mt-2.5 text-2xl font-extrabold leading-[1.12] tracking-tight text-[#FFFDF8] sm:text-3xl lg:text-4xl">
                  Enter the Royal Live Party Room
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#F5E7D3]/90 sm:text-[15px]">
                  Host Public or Private voice halls with 9 Royal Crown seats, themed imperial rooms, animated level frames, local music playback, and private messaging.
                </p>
                <p className="mt-4 text-xs font-semibold tracking-wide text-[#F3CE7B]/90">
                  9 Crown Seats · Public &amp; Private Rooms · Imperial Themes · Live Music Deck
                </p>
              </div>

              <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                <motion.button
                  whileHover={{ y: -2, scale: 1.02 }}
                  whileTap={{ scale: 0.975 }}
                  transition={{ duration: 0.16 }}
                  type="button"
                  onClick={() => setPartyOpen(true)}
                  className="btn-shimmer inline-flex items-center justify-center gap-2.5 rounded-xl border border-[#FEF08A]/85 bg-gradient-to-r from-[#F5C451] via-[#E5A933] to-[#C8841E] px-6 py-3.5 text-sm font-black tracking-tight text-[#1F080D] shadow-[0_14px_30px_-8px_rgba(234,179,8,0.55)] whitespace-nowrap transition-shadow hover:shadow-[0_18px_36px_-8px_rgba(250,204,21,0.7)]"
                >
                  <Crown className="h-4.5 w-4.5 shrink-0" />
                  <span>Enter Party Room</span>
                  <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
                </motion.button>
              </div>
            </div>
          </div>
        </motion.section>

        {/* LIVE NEWS BULLETIN STRIP */}
        {cfg.SHOW_NEWS !== "NO" && currentNews && (
          <section className="mt-6">
            <button
              type="button"
              onClick={() => setOpenNewsModal(currentNews)}
              className={`flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:border-rose-400/70 dark:hover:border-rose-400/40 ${surfaceCard}`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="shrink-0 whitespace-nowrap text-xs font-bold text-rose-700 dark:text-rose-400">
                  {tr("news_label")} · {currentNews.tag}
                </span>
                <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                  {currentNews[`title_${lang}` as "title_en" | "title_hi" | "title_hinglish"] ||
                    currentNews.title_en ||
                    cfg.TICKER_TEXT}
                </span>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-amber-800 dark:text-amber-300">
                <span>Read Circular</span>
                <ChevronRight className="h-4 w-4" />
              </span>
            </button>
          </section>
        )}

        {/* EXTRA CUSTOM ADMIN HUB LINKS (ONLY IF CONFIGURED; NO EXTRA GAME BANNER) */}
        {filteredHubButtons.length > 0 && (
          <motion.section
            id="hubSection"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.12 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="scroll-mt-24 pt-10"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredHubButtons.map((btn) => {
                const title =
                  btn[`title_${lang}` as "title_en" | "title_hi" | "title_hinglish"] || btn.title_en;
                const sub =
                  btn[`sub_${lang}` as "sub_en" | "sub_hi" | "sub_hinglish"] || btn.sub_en;
                const link = classifyPortalLink(btn.url);
                const isExternal = link.kind === "external";

                const innerContent = (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-200/80 bg-gradient-to-br from-rose-50 to-amber-50 text-rose-700 transition-colors group-hover:border-rose-400 group-hover:text-rose-800 dark:border-white/10 dark:from-white/6 dark:to-white/4 dark:text-rose-400 dark:group-hover:border-rose-500/40 dark:group-hover:text-amber-300">
                        {renderHubIcon(btn.icon)}
                      </div>
                      {btn.badge && (
                        <span className="font-mono-tabular text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {btn.badge}
                        </span>
                      )}
                    </div>
                    <div className="mt-5">
                      <div className="font-display flex items-center justify-between gap-2 text-base font-bold text-slate-950 dark:text-white">
                        <span>{title}</span>
                        {isExternal ? (
                          <ArrowUpRight className="h-4 w-4 text-slate-400 transition-colors group-hover:text-amber-700 dark:text-slate-500 dark:group-hover:text-amber-300" />
                        ) : (
                          <ArrowRight className="h-4 w-4 text-slate-400 transition-colors group-hover:text-rose-600 dark:text-slate-500 dark:group-hover:text-rose-400" />
                        )}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {sub}
                      </p>
                    </div>
                  </>
                );

                if (isExternal) {
                  return (
                    <motion.a
                      key={btn.id}
                      whileHover={{ y: -3 }}
                      whileTap={{ scale: 0.98 }}
                      transition={{ duration: 0.16 }}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`group flex flex-col justify-between p-5 transition-colors hover:border-rose-400/80 dark:hover:border-rose-500/40 ${surfaceCard}`}
                    >
                      {innerContent}
                    </motion.a>
                  );
                }

                return (
                  <motion.button
                    key={btn.id}
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.98 }}
                    transition={{ duration: 0.16 }}
                    type="button"
                    onClick={() => handleHubCardClick(btn)}
                    className={`group flex flex-col justify-between p-5 text-left transition-colors hover:border-rose-400/80 dark:hover:border-rose-500/40 ${surfaceCard}`}
                  >
                    {innerContent}
                  </motion.button>
                );
              })}
            </div>
          </motion.section>
        )}

        {/* INDUSTRY STUDIO & LIVE CREATOR SHOWCASE GALLERY */}
        <StudioGallerySection
          lang={lang}
          agencyId={cfg.AGENCY_ID || "2931185"}
          galleryUrl={cfg.GALLERY_URL}
          onCopyAgencyId={() => void handleCopyAgencyId()}
        />

        {/* SOCIAL MEDIA LIVE EARNING ECOSYSTEM */}
        <motion.section
          id="earnSection"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.12 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="scroll-mt-24 pt-14"
        >
          <div className="mb-6">
            <p className="text-xs font-semibold text-violet-700 dark:text-violet-400">
              Monetize Your Broadcast · Creator Growth
            </p>
            <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              {tr("sec_earn")}
            </h2>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
            {/* Editorial Numbered Capabilities List */}
            <div
              className={`divide-y divide-rose-100 px-6 py-2 dark:divide-white/8 lg:col-span-7 ${surfaceCard}`}
            >
              {earnCards.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.num} className="flex items-start gap-4 py-5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50/90 text-amber-800 dark:border-white/10 dark:bg-white/[0.04] dark:text-amber-300">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                          <span className="font-mono-tabular mr-2 text-rose-700 dark:text-rose-400">
                            {item.num}.
                          </span>
                          {item.title}
                        </h3>
                        <span className="font-mono-tabular text-xs font-semibold text-amber-800 dark:text-amber-300/90">
                          {item.metric}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Editorial Studio Setup Image */}
            <div className="lg:col-span-5">
              <div className="relative h-64 w-full overflow-hidden rounded-2xl border border-rose-200/70 bg-[#181928] shadow-[0_14px_40px_-20px_rgba(190,24,93,0.22)] dark:border-white/10 dark:shadow-none lg:h-full">
                {!academyImgFailed ? (
                  <img
                    src={CREATOR_ACADEMY_IMAGE}
                    alt="Live Creator Studio Desk & Broadcast Setup"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    onError={() => setAcademyImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-violet-950/60 to-[#181928]">
                    <GraduationCap className="h-10 w-10 text-amber-300" />
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12131E]/90 via-[#12131E]/28 to-transparent" />
                <div className="absolute right-5 bottom-5 left-5">
                  <p className="text-xs font-semibold text-amber-300">Studio Production Guidance</p>
                  <p className="font-display mt-1 text-lg font-bold text-white">
                    Lighting, audio, and PK strategy playbooks included for every host.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </motion.section>

        {/* OFFICIAL AGENCY BINDING */}
        {cfg.SHOW_AGENCY !== "NO" && (
          <motion.section
            id="agencySection"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.12 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="scroll-mt-24 pt-14"
          >
            <div className="mb-6">
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                Verified Poppo Live Onboarding
              </p>
              <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
                {tr("sec_agency")}
              </h2>
            </div>

            <div className={`grid grid-cols-1 items-center gap-6 p-6 lg:grid-cols-12 lg:p-8 ${surfaceCard}`}>
              <div className="lg:col-span-5">
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {tr("agency_desc")}
                </p>

                <div className="mt-5 rounded-xl border border-dashed border-amber-500/60 bg-gradient-to-br from-amber-50/90 to-rose-50/60 p-5 dark:border-amber-400/45 dark:from-amber-400/[0.08] dark:to-transparent">
                  <div className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                    Official Verified Agency ID
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                    <span className="font-mono-tabular text-3xl font-bold tracking-widest text-slate-950 dark:text-white">
                      {cfg.AGENCY_ID || "2931185"}
                    </span>
                    <motion.button
                      whileHover={{ y: -1, scale: 1.02 }}
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      onClick={() => void handleCopyAgencyId()}
                      className="btn-shimmer inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy ID</span>
                    </motion.button>
                  </div>
                </div>
              </div>

              <div className="divide-y divide-rose-100 dark:divide-white/8 lg:col-span-7 lg:pl-4">
                {[
                  { step: "01", text: tr("step_1") },
                  {
                    step: "02",
                    text: `${tr("step_2")} — ${cfg.AGENCY_ID || "2931185"}`,
                  },
                  { step: "03", text: tr("step_3") },
                ].map((item) => (
                  <div key={item.step} className="flex items-center gap-4 py-4">
                    <span className="font-mono-tabular flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-xs font-bold text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300">
                      {item.step}
                    </span>
                    <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      {item.text}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </motion.section>
        )}

        {/* OFFICIAL NOC & GUARANTEED LEAVE POLICY CENTER */}
        {cfg.SHOW_NOC !== "NO" && (
          <NocPortalSection
            lang={lang}
            title={tr("sec_noc")}
            subtitle={tr("noc_sub")}
            agencyId={cfg.AGENCY_ID || "2931185"}
            tiers={portalData.nocPolicy}
            onCopyAgencyId={() => void handleCopyAgencyId()}
          />
        )}

        {/* CREATOR FEEDBACK & VOICE BOX (SAVED + GOOGLE SHEET CODE.GS SYNC) */}
        {cfg.SHOW_FEEDBACK !== "NO" && (
          <CreatorFeedbackSection
            lang={lang}
            title={tr("sec_feedback")}
            subtitle={tr("feedback_sub")}
            onToast={showToast}
          />
        )}

        {/* FREQUENTLY ASKED QUESTIONS */}
        {cfg.SHOW_FAQ !== "NO" && portalData.faqs.length > 0 && (
          <motion.section
            id="faqSection"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.12 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="scroll-mt-24 pt-14"
          >
            <div className="mb-6">
              <p className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                Help Center · Creator Answers
              </p>
              <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
                {tr("sec_faq")}
              </h2>
            </div>

            <div className={`divide-y divide-rose-100 dark:divide-white/8 ${surfaceCard}`}>
              {portalData.faqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                const q =
                  faq[`q_${lang}` as "q_en" | "q_hi" | "q_hinglish"] || faq.q_en;
                const a =
                  faq[`a_${lang}` as "a_en" | "a_hi" | "a_hinglish"] || faq.a_en;

                return (
                  <div key={faq.id}>
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? "" : faq.id)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-slate-950 transition-colors hover:text-rose-700 dark:text-white dark:hover:text-amber-200 sm:px-6"
                    >
                      <span>{q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-150 dark:text-slate-400 ${
                          isOpen ? "rotate-180 text-amber-700 dark:text-amber-300" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:px-6">
                        {a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.section>
        )}

        {/* SUPPORT / CREATOR ACADEMY BANNER */}
        {cfg.SHOW_SUPPORT !== "NO" && (
          <section className="pt-14">
            <div
              className={`flex flex-col items-start justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-8 ${surfaceCard}`}
            >
              <div className="max-w-xl">
                <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
                  {tr("sec_support")}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {tr("support_text")}
                </p>
              </div>
              <motion.button
                whileHover={{ y: -2, scale: 1.02 }}
                whileTap={{ scale: 0.975 }}
                type="button"
                onClick={openTrainingCenter}
                className="btn-shimmer btn-training-animated inline-flex shrink-0 items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-extrabold whitespace-nowrap"
              >
                <GraduationCap className="h-4 w-4 text-[#FEF3C7]" />
                <span>{tr("sup_btn")}</span>
                <Sparkles className="h-3.5 w-3.5 text-[#FDE68A]" />
              </motion.button>
            </div>
          </section>
        )}

        {/* EDITORIAL LEGAL & COPYRIGHT FOOTER */}
        <footer className="mt-16 border-t border-rose-200/70 pt-8 dark:border-white/10">
          <div className="flex flex-col items-center justify-between gap-5 text-center md:flex-row md:text-left">
            <div>
              <div className="font-display text-base font-extrabold tracking-tight text-slate-950 dark:text-white">
                {cfg.AGENCY_NAME || "TEAM UDAN"}
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {tr("footer_text")} · Agency ID:{" "}
                <span className="font-mono-tabular font-semibold">{cfg.AGENCY_ID || "2931185"}</span>
              </p>
            </div>

            {/* Legal & Policy Navigation Links */}
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold">
              <button
                type="button"
                onClick={() => openLegalCenter("privacy")}
                className="text-slate-700 transition-colors hover:text-[#9F1239] dark:text-slate-300 dark:hover:text-amber-300"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => openLegalCenter("terms")}
                className="text-slate-700 transition-colors hover:text-[#9F1239] dark:text-slate-300 dark:hover:text-amber-300"
              >
                Terms &amp; NOC Disclaimer
              </button>
              <button
                type="button"
                onClick={() => openLegalCenter("copyright")}
                className="text-slate-700 transition-colors hover:text-[#9F1239] dark:text-slate-300 dark:hover:text-amber-300"
              >
                Copyright Notice
              </button>
              <button
                type="button"
                onClick={handleOpenAdminEntry}
                className="inline-flex items-center gap-1.5 text-amber-800 transition-colors hover:text-amber-950 dark:text-amber-300 dark:hover:text-amber-200 whitespace-nowrap"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Admin Login</span>
              </button>
            </div>
          </div>

          <div className="mt-6 flex flex-col items-center justify-between gap-2 border-t border-rose-100/80 pt-4 text-center text-[11px] text-slate-500 sm:flex-row sm:text-left dark:border-white/8 dark:text-slate-400">
            <p>
              © 2026 {cfg.AGENCY_NAME || "TEAM UDAN"}. All Rights Reserved. Unauthorized copying or
              redistribution is prohibited.
            </p>
            <p>
              All NOC amounts are approximate reference only; final decision by Agency Owner.
            </p>
          </div>
        </footer>
      </main>

      {/* NEWS CIRCULAR MODAL (WITH WORKING ACTION LINK) */}
      {openNewsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpenNewsModal(null);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border border-rose-200/80 bg-white p-6 shadow-2xl dark:border-white/12 dark:bg-[#171826]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                  {openNewsModal.tag} · {openNewsModal.date}
                </p>
                <h3 className="font-display mt-1 text-xl font-bold text-slate-950 dark:text-white">
                  {openNewsModal[`title_${lang}` as "title_en" | "title_hi" | "title_hinglish"] ||
                    openNewsModal.title_en}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpenNewsModal(null)}
                aria-label="Close news circular"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-200/80 bg-rose-50/70 text-slate-700 hover:bg-rose-100 dark:border-white/12 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {openNewsModal.content}
            </p>
            {openNewsLink && openNewsLink.kind !== "empty" && (
              <div className="mt-5 flex justify-end border-t border-rose-100 pt-4 dark:border-white/8">
                {openNewsLink.kind === "external" ? (
                  <a
                    href={openNewsLink.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500"
                  >
                    <span>Open Circular Link</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenNewsModal(null);
                      smoothJumpToSection(openNewsLink.href);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500"
                  >
                    <span>Go to Section</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ADMIN LOGIN / FIRST-RUN SETUP MODAL */}
      {loginModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={adminSetupRequired ? "Set Up Admin Account" : "Admin Control Login"}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLoginModalOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-rose-200/80 bg-white p-6 shadow-2xl dark:border-white/12 dark:bg-[#171826]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                  {adminSetupRequired ? "One-Time Security Setup" : "Restricted Agency Access"}
                </p>
                <h3 className="font-display mt-0.5 text-xl font-bold text-slate-950 dark:text-white">
                  {adminSetupRequired ? "Create Admin Password" : "Admin Control Login"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLoginModalOpen(false)}
                aria-label="Close login modal"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-200/80 bg-rose-50/70 text-slate-700 hover:bg-rose-100 dark:border-white/12 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {adminSetupRequired && (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-950 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-200">
                Choose your private Admin username and password to secure the portal. You can update them anytime inside Admin → Security &amp; Login.
              </p>
            )}

            <form onSubmit={handleAdminLoginOrSetup} className="mt-5 space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="admUser"
                    className="text-xs font-semibold text-stone-700 dark:text-stone-300"
                  >
                    Admin Username
                  </label>
                  {!adminSetupRequired && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A16E24] dark:text-amber-300">
                      <Lock className="h-3 w-3" />
                      <span>Locked Default</span>
                    </span>
                  )}
                </div>
                <input
                  id="admUser"
                  type="text"
                  required
                  readOnly={!adminSetupRequired}
                  tabIndex={adminSetupRequired ? 0 : -1}
                  minLength={3}
                  autoComplete="username"
                  value={admUser || "admin"}
                  onChange={(e) => {
                    if (adminSetupRequired) setAdmUser(e.target.value);
                  }}
                  placeholder="admin"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${
                    adminSetupRequired
                      ? "border-[#E2D4C2] bg-white text-stone-950 focus:border-[#9F1239] dark:border-white/12 dark:bg-[#16141A] dark:text-white"
                      : "cursor-not-allowed border-[#E6DAC8] bg-[#FAF4EC] font-semibold text-stone-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-stone-300"
                  }`}
                />
              </div>

              <div>
                <label
                  htmlFor="admPass"
                  className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300"
                >
                  {adminSetupRequired ? "New Admin Password (min 6 chars)" : "Enter Admin Password"}
                </label>
                <div className="relative">
                  <input
                    id="admPass"
                    type={showAdmPass ? "text" : "password"}
                    required
                    autoFocus
                    minLength={adminSetupRequired ? 6 : 1}
                    autoComplete={adminSetupRequired ? "new-password" : "current-password"}
                    value={admPass}
                    onChange={(e) => setAdmPass(e.target.value)}
                    placeholder="Enter password to unlock"
                    className="w-full rounded-xl border border-[#E2D4C2] bg-white py-2.5 pr-10 pl-3.5 text-sm text-stone-950 focus:border-[#9F1239] focus:outline-none dark:border-white/12 dark:bg-[#16141A] dark:text-white dark:focus:border-rose-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdmPass((v) => !v)}
                    aria-label={showAdmPass ? "Hide password" : "Show password"}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                  >
                    {showAdmPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {adminSetupRequired && (
                <div>
                  <label
                    htmlFor="admPassConfirm"
                    className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="admPassConfirm"
                    type={showAdmPass ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={admPassConfirm}
                    onChange={(e) => setAdmPassConfirm(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full rounded-xl border border-[#E2D4C2] bg-white px-3.5 py-2.5 text-sm text-stone-950 focus:border-[#9F1239] focus:outline-none dark:border-white/12 dark:bg-[#16141A] dark:text-white dark:focus:border-rose-400"
                  />
                </div>
              )}

              {admLoginError && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 dark:bg-rose-500/15 dark:text-rose-300">
                  {admLoginError}
                </p>
              )}

              <button
                type="submit"
                disabled={admLoginLoading}
                className="btn-shimmer btn-luxury-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                <span>
                  {admLoginLoading
                    ? "Verifying..."
                    : adminSetupRequired
                      ? "Save Password & Unlock"
                      : "Unlock Admin Dashboard"}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* HUB PREVIEW MODAL */}
      <HubPreviewModal
        kind={hubModalKind}
        config={cfg}
        onClose={() => setHubModalKind(null)}
        onCopyAgencyId={() => void handleCopyAgencyId()}
      />

      {/* OFFICIAL DIGITAL LEAVE CERTIFICATE MODAL */}
      <CertificateModal
        record={activeCertificate}
        config={cfg}
        onClose={() => setActiveCertificate(null)}
        onToast={showToast}
      />

      {/* BUILT-IN ADMIN CONTROL CENTER */}
      <AdminDashboardModal
        open={adminPanelOpen}
        token={adminToken}
        adminData={adminData}
        onClose={() => setAdminPanelOpen(false)}
        onSignOut={(openLoginAfter) => void handleAdminSignOut(openLoginAfter)}
        onTokenChange={(nextToken) => setAdminToken(nextToken)}
        onAdminDataUpdate={(nextAdmin, nextPublic, isUpdateAction = true) => {
          setAdminData(nextAdmin);
          setPortalData(nextPublic);
          setBalanceRefreshVersion((prev) => prev + 1);
          if (isUpdateAction) {
            setAdminUpdateVersion((prev) => prev + 1);
          }
        }}
        onViewCertificate={(rec) => setActiveCertificate(rec)}
        onToast={showToast}
        onSessionExpired={() => {
          setAdminToken("");
          setAdminData(null);
          setAdminPanelOpen(false);
          void openFreshLoginModal();
        }}
      />

      {/* 4-DIGIT PIN SECURED ADMIN BACKEND AREA (SMART LINK JOINER) */}
      <AdminBackendJoinerModal
        open={adminBackendOpen}
        onClose={() => setAdminBackendOpen(false)}
        onToast={showToast}
      />

      {/* FULL-SCREEN CREATOR DASHBOARD & PREVIOUS RECORDS PAGE */}
      <AnimatePresence>
        {creatorHubOpen && (
          <CreatorPortalHub
            agencyName={cfg.AGENCY_NAME || "TEAM UDAN"}
            agencyId={cfg.AGENCY_ID || "2931185"}
            logoUrl={cfg.LOGO_URL || BRAND_EMBLEM_IMAGE}
            lang={lang}
            mode={creatorHubMode}
            onModeChange={setCreatorHubMode}
            onClose={() => setCreatorHubOpen(false)}
            onToast={showToast}
          />
        )}
      </AnimatePresence>

      {/* FULL-SCREEN HOST TRAINING CENTER & CREATOR ACADEMY PAGE */}
      <AnimatePresence>
        {trainingOpen && (
          <HostTrainingCenterView
            agencyName={cfg.AGENCY_NAME || "TEAM UDAN"}
            agencyId={cfg.AGENCY_ID || "2931185"}
            lang={lang}
            nocPolicy={portalData.nocPolicy}
            onCopyAgencyId={() => void handleCopyAgencyId()}
            onOpenDashboard={() => openCreatorHub("dashboard")}
            onOpenRecords={() => openCreatorHub("records")}
            onClose={() => setTrainingOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* FULL-SCREEN PRIVACY POLICY, TERMS & COPYRIGHT CENTER */}
      <AnimatePresence>
        {legalOpen && (
          <LegalPolicyView
            agencyName={cfg.AGENCY_NAME || "TEAM UDAN"}
            agencyId={cfg.AGENCY_ID || "2931185"}
            lang={lang}
            initialTab={legalTab}
            onCopyAgencyId={() => void handleCopyAgencyId()}
            onClose={() => setLegalOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* FULL-SCREEN LIVE PARTY ROOM STAGE (GOOGLE LOGIN + ROYAL CROWN SEATS + VOICE + 3D SLOT) */}
      <AnimatePresence>
        {partyOpen && (
          <LivePartyRoomView
            agencyName={cfg.AGENCY_NAME || "TEAM UDAN"}
            balanceRefreshVersion={balanceRefreshVersion}
            initialRoomId={initialPartyRoomId}
            initialRefPartyId={initialPartyRefId}
            lang={lang}
            onBalanceChanged={handleBalanceChanged}
            onClose={() => {
              setPartyOpen(false);
              setInitialPartyRoomId("");
              setInitialPartyRefId("");
            }}
            onToast={showToast}
          />
        )}
      </AnimatePresence>

      {/* PWA HOME-SCREEN INSTALL NOTIFICATION & OFFLINE INDICATOR */}
      <PWAInstallBanner agencyName={cfg.AGENCY_NAME || "TEAM UDAN"} onToast={showToast} />
      <OfflineIndicator />

      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-[300] max-w-[92vw] -translate-x-1/2 rounded-xl border border-slate-800 bg-slate-950 px-5 py-2.5 text-center text-xs font-bold text-white shadow-2xl dark:border-white/15 dark:bg-slate-50 dark:text-slate-950"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
