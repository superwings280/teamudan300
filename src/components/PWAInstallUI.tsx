import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bell, BellRing, Download, Share, Smartphone, WifiOff, X } from "lucide-react";
import { useOnlineStatus, usePWAInstall, useStudioNotifications } from "../hooks/usePWAInstall";

interface PWAInstallUIProps {
  agencyName: string;
  onToast: (message: string) => void;
}

export function PWAInstallHeaderButton({ agencyName, onToast }: PWAInstallUIProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        onToast(`${agencyName} installed on your home screen`);
      }
      return;
    }
    setGuideOpen(true);
  };

  return (
    <>
      <motion.button
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.96 }}
        type="button"
        onClick={() => void handleClick()}
        title="Install App to Home Screen"
        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-rose-200/80 bg-rose-50/90 px-3 text-xs font-semibold text-rose-700 transition-colors hover:border-rose-300 hover:bg-rose-100/90 dark:border-rose-400/25 dark:bg-rose-500/12 dark:text-rose-200 dark:hover:bg-rose-500/20 whitespace-nowrap"
      >
        <Download className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{isIOS ? "Add App" : "Install App"}</span>
      </motion.button>

      <PWAInstallGuideModal
        open={guideOpen}
        isIOS={isIOS}
        agencyName={agencyName}
        onClose={() => setGuideOpen(false)}
      />
    </>
  );
}

export function PWAInstallBanner({ agencyName, onToast }: PWAInstallUIProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { supported: notifSupported, permission: notifPermission, requestPermission } =
    useStudioNotifications();

  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem("UDAN_PWA_BANNER_DISMISSED") === "1";
    } catch {
      return false;
    }
  });
  const [ready, setReady] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 2200);
    return () => window.clearTimeout(timer);
  }, []);

  if (isInstalled || dismissed || !ready) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem("UDAN_PWA_BANNER_DISMISSED", "1");
    } catch {
      // Ignore storage error
    }
  };

  const handleInstallAction = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        onToast(`${agencyName} added to your home screen`);
        handleDismiss();
      }
      return;
    }
    setGuideOpen(true);
  };

  const handleEnableAlerts = async () => {
    const result = await requestPermission();
    if (result === "granted") {
      onToast("Studio notifications enabled");
    } else if (result === "denied") {
      onToast("Notifications blocked in browser settings");
    }
  };

  return (
    <>
      <AnimatePresence>
        <motion.aside
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.97 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          aria-label="Install application notification"
          className="fixed right-4 bottom-4 left-4 z-40 mx-auto max-w-md rounded-2xl border border-rose-200/80 bg-white/95 p-4 shadow-[0_18px_48px_-14px_rgba(225,29,72,0.22)] backdrop-blur-xl dark:border-white/15 dark:bg-[#161726]/95 dark:shadow-2xl sm:left-auto"
        >
          <div className="flex items-start gap-3.5">
            <img
              src="/pwa-192x192.png"
              alt={agencyName}
              className="h-12 w-12 shrink-0 rounded-xl border border-rose-200/70 object-cover shadow-xs dark:border-white/10"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-sm font-bold text-slate-950 dark:text-white">
                    Install {agencyName} App
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Add to your home screen for instant 1-tap studio access, offline support &amp; NOC alerts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDismiss}
                  aria-label="Dismiss install notification"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-rose-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleInstallAction()}
                  className="btn-shimmer inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-rose-600 via-fuchsia-600 to-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-rose-500/20 transition-transform hover:-translate-y-0.5 active:scale-95"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>{isInstallable ? "Install Now" : "Add to Home Screen"}</span>
                </button>

                {notifSupported && notifPermission !== "granted" && (
                  <button
                    type="button"
                    onClick={() => void handleEnableAlerts()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/80 bg-amber-50/90 px-3 py-2 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200 dark:hover:bg-amber-400/20"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    <span>Enable Alerts</span>
                  </button>
                )}

                {notifSupported && notifPermission === "granted" && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <BellRing className="h-3.5 w-3.5" />
                    <span>Alerts Active</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </motion.aside>
      </AnimatePresence>

      <PWAInstallGuideModal
        open={guideOpen}
        isIOS={isIOS}
        agencyName={agencyName}
        onClose={() => setGuideOpen(false)}
      />
    </>
  );
}

interface PWAInstallGuideModalProps {
  open: boolean;
  isIOS: boolean;
  agencyName: string;
  onClose: () => void;
}

function PWAInstallGuideModal({ open, isIOS, agencyName, onClose }: PWAInstallGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={`Install ${agencyName}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-2xl border border-rose-200/80 bg-white p-6 shadow-2xl dark:border-white/12 dark:bg-[#151624]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt={agencyName}
              className="h-11 w-11 rounded-xl border border-rose-200/70 object-cover"
            />
            <div>
              <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                Add {agencyName} to Home Screen
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {isIOS ? "iPhone / iPad Safari Steps" : "Browser Install Steps"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install instructions"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isIOS ? (
          <ol className="mt-4 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
            <li className="flex items-start gap-2.5">
              <span className="font-mono-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-rose-50 text-xs font-bold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                1
              </span>
              <span>
                Tap the <strong className="inline-flex items-center gap-1 text-slate-950 dark:text-white"><Share className="h-3.5 w-3.5" /> Share</strong> button in Safari&apos;s toolbar.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-mono-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-rose-50 text-xs font-bold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                2
              </span>
              <span>
                Scroll down and select <strong className="text-slate-950 dark:text-white">Add to Home Screen</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-mono-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-rose-50 text-xs font-bold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                3
              </span>
              <span>
                Tap <strong className="text-slate-950 dark:text-white">Add</strong> to launch {agencyName} like a native app.
              </span>
            </li>
          </ol>
        ) : (
          <ol className="mt-4 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
            <li className="flex items-start gap-2.5">
              <span className="font-mono-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-rose-50 text-xs font-bold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                1
              </span>
              <span>
                Open this portal directly in Chrome, Edge, or your mobile browser tab.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-mono-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-rose-50 text-xs font-bold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                2
              </span>
              <span>
                Tap the browser menu (<strong className="text-slate-950 dark:text-white">⋮</strong>) or address bar install icon and select <strong className="text-slate-950 dark:text-white">Install App / Add to Home Screen</strong>.
              </span>
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white transition-colors hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
        >
          Got It
        </button>
      </div>
    </div>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5" />
      <span>Offline Mode — Cached studio view active</span>
    </div>
  );
}
