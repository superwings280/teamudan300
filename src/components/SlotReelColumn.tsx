import { memo, useMemo } from "react";
import { motion, useReducedMotion } from "motion/react";
import { SLOT_SYMBOLS } from "../lib/slotEngine";
import type { SlotSymbolId } from "../types/slot";
import { SlotSymbolGraphic } from "./SlotArtwork";

export type ReelColumnPhase = "idle" | "spinning" | "anticipating" | "settling";

interface SlotReelColumnProps {
  colIdx: number;
  symbols: [SlotSymbolId, SlotSymbolId, SlotSymbolId];
  prevSymbols: [SlotSymbolId, SlotSymbolId, SlotSymbolId];
  phase: ReelColumnPhase;
  spinNonce: number;
  turboMode: boolean;
  winningRows: [boolean, boolean, boolean];
  hasAnyWin?: boolean;
}

const ALL_IDS: SlotSymbolId[] = SLOT_SYMBOLS.map((s) => s.id);

/**
 * Deterministic visually rich loop strip (6 symbols repeated twice = 12) so downward
 * vertical conveyor motion runs seamlessly at 60 FPS on the GPU compositor without jitter.
 */
function buildLoopStrip(colIdx: number, nonce: number): SlotSymbolId[] {
  const base: SlotSymbolId[] = [];
  for (let i = 0; i < 6; i++) {
    const idx = (colIdx * 3 + nonce * 5 + i * 2) % ALL_IDS.length;
    base.push(ALL_IDS[idx]);
  }
  return [...base, ...base];
}

export const SlotReelColumn = memo(function SlotReelColumn({
  colIdx,
  symbols,
  prevSymbols,
  phase,
  spinNonce,
  turboMode,
  winningRows,
  hasAnyWin = false,
}: SlotReelColumnProps) {
  const prefersReducedMotion = useReducedMotion();

  const loopStrip = useMemo(
    () => buildLoopStrip(colIdx, spinNonce),
    [colIdx, spinNonce]
  );

  // Settle strip: top 3 are the final landing outcome; bottom 3 are outgoing symbols so
  // animating translateY(-50% -> 0%) makes the final 3 symbols cascade downward top-to-bottom!
  const settleStrip: SlotSymbolId[] = useMemo(
    () => [
      symbols[0],
      symbols[1],
      symbols[2],
      prevSymbols[0],
      prevSymbols[1],
      prevSymbols[2],
    ],
    [symbols, prevSymbols]
  );

  const isLooping = phase === "spinning" || phase === "anticipating";
  const isAnticipating = phase === "anticipating";

  // Duration of one 6-symbol top-to-bottom conveyor loop (fast, crisp, butter-smooth)
  const loopDuration = prefersReducedMotion
    ? 0.01
    : isAnticipating
      ? turboMode
        ? 0.24
        : 0.34
      : turboMode
        ? 0.2
        : 0.29;

  return (
    <div
      style={{ contain: "layout paint style" }}
      className={`relative aspect-[1/3] w-full overflow-hidden rounded-lg transition-shadow duration-200 ${
        isAnticipating
          ? "ring-2 ring-[#22D3EE] shadow-[inset_0_0_22px_rgba(34,211,238,0.45),0_0_20px_rgba(34,211,238,0.58)]"
          : ""
      }`}
    >
      {/* Top & bottom cylindrical drum shadow inside each vertical reel window */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-5 bg-gradient-to-b from-[#040714]/85 via-[#040714]/30 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-5 bg-gradient-to-t from-[#040714]/85 via-[#040714]/30 to-transparent"
      />

      {/* Electric cyan-gold anticipation edge sheen on Reels 4 & 5 during near-miss */}
      {isAnticipating && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 animate-pulse rounded-lg border-2 border-[#67E8F9]/90 bg-gradient-to-b from-[#22D3EE]/16 via-transparent to-[#FACC15]/16"
        />
      )}

      {/* PHASE 1 & 2: Pure GPU-Composited 60 FPS Vertical Scroll Conveyor (Zero CSS blur filter) */}
      {isLooping && !prefersReducedMotion && (
        <motion.div
          key={`loop-${colIdx}-${spinNonce}-${isAnticipating ? "ant" : "spin"}`}
          initial={{ y: "-50%" }}
          animate={{ y: "0%" }}
          transition={{
            duration: loopDuration,
            repeat: Infinity,
            ease: "linear",
          }}
          className="flex h-[400%] w-full flex-col will-change-transform"
        >
          {loopStrip.map((sym, idx) => (
            <div
              key={`${colIdx}-loop-${idx}`}
              className="flex h-[8.333333%] w-full items-center justify-center p-0.5 sm:p-1"
            >
              <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-amber-300/20 bg-[#08132B]/90 p-[2px]">
                <SlotSymbolGraphic symbol={sym} size="fill" disableMotion />
              </div>
            </div>
          ))}
        </motion.div>
      )}

      {/* PHASE 3: Top-to-Bottom Cascade Settle with Tactile Elastic Bounce-Lock */}
      {phase === "settling" && !prefersReducedMotion && (
        <motion.div
          key={`settle-${colIdx}-${spinNonce}`}
          initial={{ y: "-50%" }}
          animate={{ y: "0%" }}
          transition={{
            duration: turboMode ? 0.21 : 0.32,
            ease: [0.16, 1.07, 0.32, 1],
          }}
          className="flex h-[200%] w-full flex-col will-change-transform"
        >
          {settleStrip.map((sym, idx) => (
            <div
              key={`${colIdx}-settle-${idx}`}
              className="flex h-[16.666667%] w-full items-center justify-center p-0.5 sm:p-1"
            >
              <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-[#F5C451]/30 bg-gradient-to-b from-[#0E1E42]/95 via-[#09142E]/95 to-[#050C1F]/98 p-[2px]">
                <SlotSymbolGraphic symbol={sym} size="fill" disableMotion />
                {sym === "crown" && idx < 3 && (
                  <span className="pointer-events-none absolute right-1 bottom-1 rounded bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#D97706] px-1.5 py-[1px] text-[9px] font-black tracking-wider text-[#2A0A12] uppercase shadow-sm">
                    Wild
                  </span>
                )}
              </div>
            </div>
          ))}
        </motion.div>
      )}

      {/* PHASE 4 (or Reduced Motion): Crisp 3-Row Outcome Squares (All Matched Squares Glow Together!) */}
      {(phase === "idle" || prefersReducedMotion) && (
        <div className="grid h-full w-full grid-rows-3">
          {[0, 1, 2].map((rowIdx) => {
            const sym = symbols[rowIdx];
            const isWinCell = winningRows[rowIdx];
            const isDimmed = hasAnyWin && !isWinCell;
            return (
              <div
                key={`${colIdx}-row-${rowIdx}`}
                className="flex h-full w-full items-center justify-center p-0.5 sm:p-1"
              >
                <div
                  className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border-2 p-[2px] transition-opacity duration-200 ${
                    isWinCell
                      ? "casino-win-square z-10 border-[#FEF08A] bg-gradient-to-b from-[#3A2404] via-[#1B2F5E] to-[#0B1733]"
                      : isDimmed
                        ? "border-cyan-300/10 bg-[#050D22]/90 opacity-45"
                        : "border-[#F5C451]/25 bg-gradient-to-b from-[#10224A]/95 via-[#091532]/95 to-[#050C1F]/98"
                  }`}
                >
                  <SlotSymbolGraphic
                    symbol={sym}
                    isWinning={isWinCell}
                    size="fill"
                  />

                  {/* Synchronized Luminous 24K Gold Corner Brackets on Every Matched Square */}
                  {isWinCell && (
                    <>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0.5 left-0.5 h-3 w-3 rounded-tl-md border-t-2 border-l-2 border-[#FFFBEB]"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0.5 right-0.5 h-3 w-3 rounded-tr-md border-t-2 border-r-2 border-[#FFFBEB]"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-0.5 left-0.5 h-3 w-3 rounded-bl-md border-b-2 border-l-2 border-[#FFFBEB]"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute right-0.5 bottom-0.5 h-3 w-3 rounded-br-md border-r-2 border-b-2 border-[#FFFBEB]"
                      />
                    </>
                  )}

                  {sym === "crown" && (
                    <span className="pointer-events-none absolute right-1 bottom-1 rounded bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#D97706] px-1.5 py-[1px] text-[9px] font-black tracking-wider text-[#2A0A12] uppercase shadow-sm">
                      Wild
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
