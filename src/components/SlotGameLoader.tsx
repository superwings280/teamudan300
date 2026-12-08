import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BIOLUMINESCENT_REEF_BG_URL, SlotSymbolGraphic } from "./SlotArtwork";

interface SlotGameLoaderProps {
  visible: boolean;
  progress: number; // 0..100
  statusText: string;
}

/**
 * Dedicated Polished Reef Treasures Game Loading Splash Screen:
 * Synchronized with real 3D marine asset preloading & player overview hydration.
 */
export function SlotGameLoader({
  visible,
  progress,
  statusText,
}: SlotGameLoaderProps) {
  const prefersReducedMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] } }}
          className="fixed inset-0 z-[160] flex flex-col items-center justify-center overflow-hidden bg-[#040B1B] px-6 text-white select-none"
        >
          {/* Bioluminescent Reef Cavern Backdrop */}
          <img
            src={BIOLUMINESCENT_REEF_BG_URL}
            alt=""
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover opacity-55"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at 50% 42%, rgba(14,42,84,0.45) 0%, rgba(4,11,27,0.92) 72%)",
            }}
          />

          <motion.div
            initial={prefersReducedMotion ? false : { scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex w-full max-w-sm flex-col items-center text-center"
          >
            {/* Glowing 3D Golden Imperial Koi Medallion */}
            <div className="relative flex h-32 w-32 items-center justify-center rounded-full border-[3px] border-[#F5C451] bg-[#071530] p-2 shadow-[0_0_55px_rgba(34,211,238,0.45),0_0_30px_rgba(245,196,81,0.35)]">
              <div className="h-full w-full overflow-hidden rounded-full">
                <SlotSymbolGraphic symbol="crown" size="fill" disableMotion />
              </div>
            </div>

            {/* Sculpted Metallic Live Casino Title */}
            <h2 className="font-display mt-5 bg-gradient-to-b from-[#FFF7CC] via-[#F5C451] to-[#D97706] bg-clip-text text-3xl font-black tracking-[0.12em] text-transparent uppercase drop-shadow-[0_4px_14px_rgba(0,0,0,0.75)] sm:text-4xl">
              Samundra Khazana
            </h2>
            <p className="mt-1 text-xs font-semibold tracking-wide text-amber-200/90">
              Reef Treasures Royal 5×3 Live Casino · 20 Paylines
            </p>

            {/* Animated Shimmer Progress Bar */}
            <div className="mt-7 w-full">
              <div className="relative h-3.5 w-full overflow-hidden rounded-full border border-cyan-300/40 bg-[#081533]/90 p-0.5 shadow-[inset_0_2px_8px_rgba(0,0,0,0.7)]">
                <motion.div
                  initial={{ width: "6%" }}
                  animate={{ width: `${Math.max(6, clamped)}%` }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#06B6D4] via-[#38BDF8] to-[#FACC15] shadow-[0_0_16px_rgba(34,211,238,0.75)]"
                >
                  {!prefersReducedMotion && (
                    <motion.div
                      animate={{ x: ["-100%", "200%"] }}
                      transition={{ duration: 1.25, repeat: Infinity, ease: "linear" }}
                      className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/55 to-transparent"
                    />
                  )}
                </motion.div>
              </div>

              <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold text-cyan-100/80">
                <span className="truncate">{statusText}</span>
                <span className="font-mono-tabular shrink-0 font-extrabold text-[#FFE57F]">
                  {clamped}%
                </span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
