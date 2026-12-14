import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  Check,
  Copy,
  Delete,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Rocket,
  ShieldCheck,
  Unlock,
  X,
} from "lucide-react";

interface AdminBackendJoinerModalProps {
  open: boolean;
  onClose: () => void;
  onToast: (message: string) => void;
}

const PERMANENT_ADMIN_PIN = "1999";
const RECENT_IDS_STORAGE_KEY = "UDAN_SMART_JOIN_RECENT_IDS";

interface MoneyParticle {
  id: number;
  icon: string;
  leftClass: string;
  durationSec: number;
  delaySec: number;
  sizeClass: string;
  opacity: number;
}

const MONEY_ICONS = ["💵", "💰", "💸"] as const;
const MONEY_LEFT_CLASSES = [
  "left-[5%]",
  "left-[12%]",
  "left-[19%]",
  "left-[26%]",
  "left-[33%]",
  "left-[40%]",
  "left-[47%]",
  "left-[54%]",
  "left-[61%]",
  "left-[68%]",
  "left-[75%]",
  "left-[82%]",
  "left-[89%]",
  "left-[94%]",
] as const;

const MONEY_PARTICLES: MoneyParticle[] = MONEY_LEFT_CLASSES.map((leftClass, idx) => ({
  id: idx,
  icon: MONEY_ICONS[idx % MONEY_ICONS.length],
  leftClass,
  durationSec: 3.4 + (idx % 4) * 0.65,
  delaySec: (idx % 5) * 0.55,
  sizeClass: idx % 3 === 0 ? "text-2xl" : idx % 3 === 1 ? "text-xl" : "text-lg",
  opacity: 0.48 + (idx % 3) * 0.16,
}));

function buildPoppoJoinUrl(rawId: string): string {
  const id = encodeURIComponent(rawId.trim());
  return `https://www.poppo.com/@${id}/live?title=I%20found%20a%20fancy%20live%2C%20come%20to%20join%20with%20me%21&timeout=20000&transparent=0&show_progress=0&show_title_bar=0&error_close_page=1&enable_pull_to_refresh=0&zoom=0&__version=20260212&description=interactive%20social%20platform&image=https%3A%2F%2Fstatic.pp-static.com%2Fimage%2F2026%2F02%2F11%2FJPeUyPn9DLcON4ol3aADP2sd0l8mJL4W.jpg&url=https%3A%2F%2Fpoppolive.onelink.me%2Fs4O6%2F5fvr4vww%3Fcustom_params%3Dparty%253A${id}&deep_link=poppo%253A%252F%252Flive%252Froom%253Fid%253D${id}%2526uid%253D${id}%2526room_password%253D2345`;
}

export function AdminBackendJoinerModal({
  open,
  onClose,
  onToast,
}: AdminBackendJoinerModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const [pinDigits, setPinDigits] = useState<string>("");
  const [showPin, setShowPin] = useState<boolean>(false);
  const [pinError, setPinError] = useState<string>("");
  const [shakeCount, setShakeCount] = useState<number>(0);
  const [unlocked, setUnlocked] = useState<boolean>(false);

  const [hostId, setHostId] = useState<string>("");
  const [hostIdError, setHostIdError] = useState<string>("");
  const [generatedUrl, setGeneratedUrl] = useState<string>("");
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);
  const [recentIds, setRecentIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_IDS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === "string" && /^\d+$/.test(item)).slice(0, 4)
        : [];
    } catch {
      return [];
    }
  });

  const hiddenAnchorRef = useRef<HTMLAnchorElement | null>(null);
  const hostInputRef = useRef<HTMLInputElement | null>(null);

  // Reset security state every time the modal opens or closes so permanent PIN protects each entry
  useEffect(() => {
    if (!open) {
      setPinDigits("");
      setPinError("");
      setShowPin(false);
      setUnlocked(false);
      setHostIdError("");
      setCopiedUrl(false);
      return;
    }
  }, [open]);

  // Focus host input automatically after unlocking
  useEffect(() => {
    if (open && unlocked) {
      const timer = window.setTimeout(() => {
        hostInputRef.current?.focus();
      }, 140);
      return () => window.clearTimeout(timer);
    }
  }, [open, unlocked]);

  const verifyPin = useCallback((candidate: string) => {
    if (candidate.length < 4) {
      setPinError("Please enter all 4 digits to unlock.");
      setShakeCount((c) => c + 1);
      return;
    }
    if (candidate === PERMANENT_ADMIN_PIN) {
      setPinError("");
      setUnlocked(true);
      setPinDigits("");
      return;
    }
    setPinError("Incorrect 4-digit PIN. Access denied.");
    setShakeCount((c) => c + 1);
    window.setTimeout(() => {
      setPinDigits("");
    }, 260);
  }, []);

  const appendPinDigit = useCallback(
    (digit: string) => {
      if (unlocked) return;
      setPinError("");
      setPinDigits((prev) => {
        if (prev.length >= 4) return prev;
        const next = `${prev}${digit}`;
        if (next.length === 4) {
          window.setTimeout(() => verifyPin(next), 90);
        }
        return next;
      });
    },
    [unlocked, verifyPin]
  );

  const backspacePin = useCallback(() => {
    if (unlocked) return;
    setPinError("");
    setPinDigits((prev) => prev.slice(0, -1));
  }, [unlocked]);

  // Keyboard support for PIN entry and Escape to close
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (unlocked) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        appendPinDigit(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        backspacePin();
      } else if (e.key === "Enter") {
        e.preventDefault();
        verifyPin(pinDigits);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, unlocked, appendPinDigit, backspacePin, verifyPin, pinDigits, onClose]);

  const saveRecentHostId = useCallback((cleanId: string) => {
    setRecentIds((prev) => {
      const next = [cleanId, ...prev.filter((item) => item !== cleanId)].slice(0, 4);
      try {
        localStorage.setItem(RECENT_IDS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleGenerateAndOpen = useCallback(
    (e?: FormEvent) => {
      e?.preventDefault();
      const cleanId = hostId.replace(/\D/g, "").trim();
      if (!cleanId) {
        setHostIdError("Please enter a valid numeric Poppo Host ID.");
        onToast("Please enter a valid Poppo ID");
        hostInputRef.current?.focus();
        return;
      }

      setHostIdError("");
      const baseUrl = buildPoppoJoinUrl(cleanId);
      setGeneratedUrl(baseUrl);
      setCopiedUrl(false);
      saveRecentHostId(cleanId);

      // Launch outer live page via safe anchor navigation (no window.open / window.alert)
      if (hiddenAnchorRef.current) {
        hiddenAnchorRef.current.href = baseUrl;
        hiddenAnchorRef.current.click();
      }
      onToast(`Generated smart live link for Host ID ${cleanId}`);
    },
    [hostId, onToast, saveRecentHostId]
  );

  const handleCopyGeneratedUrl = useCallback(async () => {
    if (!generatedUrl) return;
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopiedUrl(true);
      onToast("Smart live link copied to clipboard");
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      onToast("Copy failed — tap Open Outer Page directly");
    }
  }, [generatedUrl, onToast]);

  const pinSlots = useMemo(() => [0, 1, 2, 3], []);

  if (!open) return null;

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-stone-950/70 p-3 backdrop-blur-md sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-label={unlocked ? "Admin Backend Area - Smart Link Joiner" : "Admin Backend Area Security Gate"}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {/* Falling Money Rain Effect (active when unlocked, GPU-only transforms, non-blocking) */}
        {unlocked && !prefersReducedMotion && (
          <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
            {MONEY_PARTICLES.map((p) => (
              <motion.span
                key={p.id}
                initial={{ y: "-10vh", rotate: 0, opacity: 0 }}
                animate={{
                  y: ["-10vh", "112vh"],
                  rotate: [0, 360],
                  opacity: [0, p.opacity, p.opacity, 0],
                }}
                transition={{
                  duration: p.durationSec,
                  delay: p.delaySec,
                  repeat: Infinity,
                  ease: "linear",
                }}
                className={`absolute top-0 select-none ${p.leftClass} ${p.sizeClass}`}
              >
                {p.icon}
              </motion.span>
            ))}
          </div>
        )}

        {/* Hidden safe anchor for launching generated URLs without window.open */}
        <a
          ref={hiddenAnchorRef}
          href={generatedUrl || "#"}
          target="_blank"
          rel="noopener noreferrer"
          className="sr-only"
          aria-hidden="true"
          tabIndex={-1}
        >
          Open Outer Page
        </a>

        {/* Screen-Fitted Container */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, y: 8, scale: 0.97 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[440px] flex-col overflow-hidden rounded-[26px] border border-[#E2D3BE] bg-[#FFFDF9] text-stone-900 shadow-[0_28px_70px_-18px_rgba(32,18,8,0.45)] dark:border-white/12 dark:bg-[#18151F] dark:text-stone-100 sm:max-h-[calc(100dvh-3rem)]"
        >
          {/* Top Modal Header */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#EFE3D2] px-5 py-3.5 dark:border-white/10">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDF5E7] text-[#B88435] border border-[#EAD6B3] dark:bg-amber-400/12 dark:text-amber-300 dark:border-amber-400/25">
                {unlocked ? <ShieldCheck className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-[#926220] dark:text-amber-300">
                  TEAM UDAN · Admin Backend Area
                </p>
                <h2 className="font-display truncate text-sm font-bold text-stone-950 dark:text-white">
                  {unlocked ? "Smart Link Joiner" : "4-Digit PIN Required"}
                </h2>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {unlocked && (
                <button
                  type="button"
                  onClick={() => {
                    setUnlocked(false);
                    setPinDigits("");
                    setPinError("");
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6D9C6] bg-[#FAF4EC] px-3 text-xs font-bold text-stone-700 transition-colors hover:bg-[#F3E7D7] dark:border-white/12 dark:bg-white/6 dark:text-stone-200 dark:hover:bg-white/12"
                  title="Lock Admin Backend Area"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Lock</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Admin Backend Area"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#E6D9C6] bg-[#FAF4EC] text-stone-700 transition-colors hover:bg-[#F3E7D7] dark:border-white/12 dark:bg-white/6 dark:text-stone-200 dark:hover:bg-white/12"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Body (fits desktop & mobile viewports cleanly without clipping) */}
          <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6">
            {!unlocked ? (
              /* STEP 1: 4-DIGIT PERMANENT PASSWORD SECURITY GATE */
              <div className="flex flex-col items-center text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#EAD6B3] bg-[#FDF5E7] text-[#B88435] dark:border-amber-400/25 dark:bg-amber-400/12 dark:text-amber-300">
                  <KeyRound className="h-6 w-6" />
                </div>

                <h3 className="font-display mt-3.5 text-xl font-bold text-stone-950 dark:text-white">
                  Admin Backend Area
                </h3>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                  Enter your 4-digit permanent access PIN to unlock the Quick Room Joiner tool.
                </p>

                {/* 4-Digit PIN Boxes */}
                <motion.div
                  key={shakeCount}
                  animate={
                    shakeCount > 0 && !prefersReducedMotion
                      ? { x: [0, -8, 8, -6, 6, 0] }
                      : { x: 0 }
                  }
                  transition={{ duration: 0.3 }}
                  className="mt-5 flex items-center justify-center gap-3"
                >
                  {pinSlots.map((idx) => {
                    const char = pinDigits[idx] || "";
                    const isActive = idx === pinDigits.length;
                    return (
                      <div
                        key={idx}
                        aria-label={`PIN digit ${idx + 1}`}
                        className={`font-mono-tabular flex h-13 w-12 items-center justify-center rounded-2xl border-2 text-xl font-bold transition-colors ${
                          pinError
                            ? "border-rose-500 bg-rose-50 text-rose-700 dark:border-rose-400 dark:bg-rose-500/12 dark:text-rose-300"
                            : char
                              ? "border-[#C5A059] bg-[#FDF8EF] text-stone-950 dark:border-amber-400 dark:bg-amber-400/12 dark:text-white"
                              : isActive
                                ? "border-stone-900 bg-white text-stone-900 dark:border-white/60 dark:bg-white/6 dark:text-white"
                                : "border-[#E6DAC8] bg-[#FAF4EC]/70 text-stone-400 dark:border-white/12 dark:bg-white/[0.03] dark:text-stone-500"
                        }`}
                      >
                        {char ? (showPin ? char : "•") : ""}
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    aria-label={showPin ? "Hide PIN digits" : "Show PIN digits"}
                    className="ml-1 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#E6D9C6] bg-[#FAF4EC] text-stone-600 hover:text-stone-900 dark:border-white/12 dark:bg-white/6 dark:text-stone-300 dark:hover:text-white"
                  >
                    {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </motion.div>

                {/* Inline Error Feedback (text + icon, never hue-only) */}
                <div className="mt-3 min-h-[24px]">
                  {pinError && (
                    <p
                      role="alert"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{pinError}</span>
                    </p>
                  )}
                </div>

                {/* Responsive Tactile 4-Digit Keypad */}
                <div className="mt-2 grid w-full max-w-[290px] grid-cols-3 gap-2.5">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
                    <button
                      key={digit}
                      type="button"
                      onClick={() => appendPinDigit(digit)}
                      className="font-mono-tabular flex min-h-[48px] items-center justify-center rounded-2xl border border-[#E8DBC7] bg-white text-lg font-bold text-stone-900 transition-transform hover:bg-[#FAF4EC] active:scale-95 dark:border-white/12 dark:bg-white/[0.06] dark:text-white dark:hover:bg-white/12"
                    >
                      {digit}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => {
                      setPinDigits("");
                      setPinError("");
                    }}
                    className="flex min-h-[48px] items-center justify-center rounded-2xl border border-[#E8DBC7] bg-[#FAF4EC] text-xs font-bold text-stone-700 transition-transform hover:bg-[#F2E5D3] active:scale-95 dark:border-white/12 dark:bg-white/[0.04] dark:text-stone-300 dark:hover:bg-white/10"
                  >
                    Clear
                  </button>

                  <button
                    type="button"
                    onClick={() => appendPinDigit("0")}
                    className="font-mono-tabular flex min-h-[48px] items-center justify-center rounded-2xl border border-[#E8DBC7] bg-white text-lg font-bold text-stone-900 transition-transform hover:bg-[#FAF4EC] active:scale-95 dark:border-white/12 dark:bg-white/[0.06] dark:text-white dark:hover:bg-white/12"
                  >
                    0
                  </button>

                  <button
                    type="button"
                    onClick={backspacePin}
                    aria-label="Delete last digit"
                    className="flex min-h-[48px] items-center justify-center rounded-2xl border border-[#E8DBC7] bg-[#FAF4EC] text-stone-700 transition-transform hover:bg-[#F2E5D3] active:scale-95 dark:border-white/12 dark:bg-white/[0.04] dark:text-stone-300 dark:hover:bg-white/10"
                  >
                    <Delete className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => verifyPin(pinDigits)}
                  className="mt-4 inline-flex min-h-[46px] w-full max-w-[290px] items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-stone-800 active:scale-[0.98] dark:bg-[#C5A059] dark:text-stone-950 dark:hover:bg-[#d4b06b]"
                >
                  <Unlock className="h-4 w-4" />
                  <span>Unlock Backend Area</span>
                </button>
              </div>
            ) : (
              /* STEP 2: UNLOCKED SMART LINK JOINER (QUICK ROOM JOINER) */
              <form onSubmit={handleGenerateAndOpen} className="flex flex-col items-center text-center">
                <div className="flex h-15 w-15 items-center justify-center rounded-full border border-[#EAD6B3] bg-[#FDFAF1] text-[#C5A059] shadow-xs dark:border-amber-400/25 dark:bg-amber-400/12 dark:text-amber-300">
                  <Rocket className="h-6 w-6" />
                </div>

                <h3 className="font-display mt-4 text-xl font-extrabold tracking-tight text-stone-950 dark:text-white">
                  Quick Room Joiner
                </h3>
                <p className="mt-1 text-xs font-medium text-stone-600 dark:text-stone-400">
                  Enter Host ID and Join Outer Page
                </p>

                {/* Host ID Input */}
                <div className="mt-5 w-full">
                  <label htmlFor="smartJoinHostId" className="sr-only">
                    Poppo Host ID
                  </label>
                  <div className="relative">
                    <input
                      ref={hostInputRef}
                      id="smartJoinHostId"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={hostId}
                      onChange={(e) => {
                        const onlyDigits = e.target.value.replace(/\D/g, "");
                        setHostId(onlyDigits);
                        if (hostIdError) setHostIdError("");
                      }}
                      placeholder="Host ID: 3149627"
                      className={`font-mono-tabular w-full rounded-xl border-2 px-4 py-3.5 text-center text-base font-bold transition-colors focus:outline-none ${
                        hostIdError
                          ? "border-rose-500 bg-rose-50/70 text-rose-900 dark:border-rose-400 dark:bg-rose-500/10 dark:text-rose-200"
                          : "border-[#E6DAC8] bg-white text-stone-950 focus:border-[#C5A059] dark:border-white/14 dark:bg-[#121017] dark:text-white dark:focus:border-amber-400"
                      }`}
                    />
                    {hostId && (
                      <button
                        type="button"
                        onClick={() => {
                          setHostId("");
                          setHostIdError("");
                          hostInputRef.current?.focus();
                        }}
                        aria-label="Clear Host ID"
                        className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-white/10 dark:hover:text-stone-200"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {hostIdError && (
                    <p
                      role="alert"
                      className="mt-2 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{hostIdError}</span>
                    </p>
                  )}
                </div>

                {/* Primary CTA */}
                <button
                  type="submit"
                  className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#1A1A1A] px-5 py-3.5 text-sm font-bold text-white shadow-md transition-transform hover:bg-stone-800 active:scale-[0.98] dark:bg-[#C5A059] dark:text-stone-950 dark:hover:bg-[#d4b06b]"
                >
                  <ExternalLink className="h-4 w-4 shrink-0" />
                  <span>GENERATE &amp; JOIN LIVE</span>
                </button>

                {/* Quick Recent Host IDs */}
                {recentIds.length > 0 && (
                  <div className="mt-4 w-full border-t border-[#EFE3D2] pt-3.5 dark:border-white/10">
                    <p className="mb-2 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                      Recent Host IDs
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {recentIds.map((id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setHostId(id);
                            setHostIdError("");
                          }}
                          className="font-mono-tabular min-h-[36px] rounded-lg border border-[#E6DAC8] bg-[#FAF4EC] px-3 text-xs font-bold text-stone-800 transition-colors hover:border-[#C5A059] hover:bg-[#F5EBDC] dark:border-white/12 dark:bg-white/6 dark:text-stone-200 dark:hover:border-amber-400/50"
                        >
                          {id}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Generated Link Action Box (guarantees direct 1-tap open & copy even in embedded iframes) */}
                {generatedUrl && (
                  <div className="mt-4 w-full rounded-2xl border border-[#EAD6B3] bg-[#FDF8EF] p-3.5 text-left dark:border-amber-400/20 dark:bg-amber-400/8">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-stone-900 dark:text-amber-200">
                        Generated Smart Link Ready
                      </span>
                      <span className="font-mono-tabular text-[11px] font-semibold text-stone-600 dark:text-stone-300">
                        ID {hostId || "Live"}
                      </span>
                    </div>
                    <p className="mt-1.5 truncate font-mono-tabular text-[11px] text-stone-600 dark:text-stone-400">
                      {generatedUrl}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <a
                        href={generatedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-stone-800 dark:bg-white dark:text-stone-950 dark:hover:bg-stone-200"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Open Outer Page</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopyGeneratedUrl()}
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#DFCCA8] bg-white px-3 py-2 text-xs font-bold text-stone-800 transition-colors hover:bg-[#FAF4EC] dark:border-white/14 dark:bg-white/8 dark:text-stone-100 dark:hover:bg-white/14"
                      >
                        {copiedUrl ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </form>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
