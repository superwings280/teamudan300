import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from "motion/react";
import { Radio } from "lucide-react";

interface StudioLoaderProps {
  visible: boolean;
  agencyName: string;
}

export function StudioLoader({ visible, agencyName }: StudioLoaderProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="studio-loader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] } }}
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#FFF9F5] px-6 dark:bg-[#12131E]"
          aria-live="polite"
          aria-label={`Loading ${agencyName}`}
        >
          {/* Soft Pearl-Rose-Champagne Studio Halo */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute top-1/2 left-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-tr from-rose-300/35 via-amber-200/30 to-violet-300/30 blur-3xl dark:from-rose-500/20 dark:via-amber-400/15 dark:to-violet-500/20" />
          </div>

          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex flex-col items-center text-center"
          >
            {/* Branded Studio Emblem Ring */}
            <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl border border-rose-200/90 bg-white/90 shadow-lg shadow-rose-500/10 backdrop-blur-md dark:border-white/15 dark:bg-[#191B2B]">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 via-fuchsia-500 to-amber-500 text-white shadow-md shadow-rose-500/25">
                <Radio className="h-6 w-6" />
              </div>
            </div>

            <h2 className="font-display mt-5 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white">
              {agencyName}
            </h2>
            <p className="mt-1 text-xs font-semibold tracking-wider text-rose-700 uppercase dark:text-rose-300">
              Live Creator Studio
            </p>

            {/* Studio Equalizer Bars */}
            <div className="mt-5 flex h-5 items-end gap-1" aria-hidden="true">
              {[0, 0.14, 0.28, 0.1, 0.24, 0.36, 0.18].map((delay, i) => (
                <span
                  key={i}
                  className="eq-bar w-1 rounded-full bg-gradient-to-t from-rose-500 to-amber-400"
                  style={{ height: "100%", animationDelay: `${delay}s` }}
                />
              ))}
            </div>

            {/* Slim Progress Track */}
            <div className="mt-5 h-1 w-48 overflow-hidden rounded-full bg-rose-100 dark:bg-white/10">
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: "100%" }}
                transition={{
                  repeat: Infinity,
                  duration: 1.15,
                  ease: "easeInOut",
                }}
                className="h-full w-2/3 rounded-full bg-gradient-to-r from-rose-500 via-fuchsia-500 to-amber-500"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ScrollProgressBar() {
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  if (prefersReducedMotion) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed top-0 right-0 left-0 z-50 h-[3px] origin-left bg-gradient-to-r from-rose-500 via-fuchsia-500 to-amber-500"
    />
  );
}
