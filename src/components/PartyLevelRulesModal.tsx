import { useMemo, useState } from "react";
import { Award, CheckCircle2, Lock, Sparkles, Trophy, X } from "lucide-react";
import {
  PARTY_LEVEL_RULE_MILESTONES,
  PARTY_XP_REWARDS,
  calculatePartyLevel,
  getPartyLevelRuleRow,
  getPartyProfileFrame,
  type PartyProfileFrameId,
} from "../lib/partyEngine";
import { PartyAvatar, PartyEntryVehicleArtwork, PartyLevelBadge } from "./PartyLevelBadge";

interface PartyLevelRulesModalProps {
  open: boolean;
  onClose: () => void;
  currentXp: number;
  userName: string;
  userDp: string;
  equippedFrameId?: PartyProfileFrameId;
}

export function PartyLevelRulesModal({
  open,
  onClose,
  currentXp,
  userName,
  userDp,
  equippedFrameId,
}: PartyLevelRulesModalProps) {
  const [tab, setTab] = useState<"milestones" | "all">("milestones");
  const myMeta = useMemo(() => calculatePartyLevel(currentXp), [currentXp]);
  const myFrame = useMemo(
    () => getPartyProfileFrame(myMeta.level, equippedFrameId),
    [myMeta.level, equippedFrameId]
  );
  const allLevels = useMemo(
    () => Array.from({ length: 100 }, (_, i) => getPartyLevelRuleRow(i + 1)),
    []
  );

  if (!open) return null;

  const xpToNext = Math.max(0, myMeta.nextLevelXp - myMeta.xp);

  return (
    <div className="fixed inset-0 z-[210] flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl sm:rounded-3xl">
        {/* Top Bar */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Trophy className="h-4.5 w-4.5" />
            </span>
            <div>
              <h3 className="font-display text-base font-black text-slate-900">
                Wealth Level Rules, XP &amp; Badges
              </h3>
              <p className="text-[11px] text-slate-500">
                Gift-Based Wealth Prestige · Animated Profile Frames &amp; Entry Vehicles
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close level rules"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto bg-white p-4 sm:p-5">
          {/* Current Progress Summary Card */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center gap-4">
              <PartyAvatar
                dp={userDp}
                name={userName}
                size="lg"
                level={myMeta.level}
                frameId={myFrame.id}
                showFrame
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <PartyLevelBadge level={myMeta.level} size="md" showTitle />
                  <span className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    Frame: {myFrame.name}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  Total Wealth XP:{" "}
                  <span className="font-mono-tabular font-black text-slate-900">
                    {myMeta.xp.toLocaleString()} XP
                  </span>{" "}
                  · Need{" "}
                  <span className="font-mono-tabular font-black text-emerald-700">
                    {xpToNext.toLocaleString()} XP
                  </span>{" "}
                  for Wealth Lv.{myMeta.level + 1}
                </p>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-600"
                    style={{ width: `${myMeta.progressPercent}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* How to Earn Wealth XP (Gifts Only) */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3">
              <p className="text-[10px] font-extrabold tracking-wider text-amber-800 uppercase">
                Send Live Gifts
              </p>
              <p className="font-mono-tabular mt-1 text-lg font-black text-slate-900">
                +{PARTY_XP_REWARDS.GIFT_SENT_XP_PER_COIN} XP
                <span className="text-xs font-semibold text-slate-500"> / Coin</span>
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                Every Udan Coin spent sending gifts boosts your high-prestige Wealth Level.
              </p>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-3">
              <p className="text-[10px] font-extrabold tracking-wider text-rose-700 uppercase">
                Receive Live Gifts
              </p>
              <p className="font-mono-tabular mt-1 text-lg font-black text-slate-900">
                +{PARTY_XP_REWARDS.GIFT_RECEIVED_XP_PER_COIN} XP
                <span className="text-xs font-semibold text-slate-500"> / Coin</span>
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                Hosts &amp; speakers gain Wealth XP on gifts received (self-gifts count once).
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[10px] font-extrabold tracking-wider text-sky-700 uppercase">
                Weekly Top 3 Board
              </p>
              <p className="font-mono-tabular mt-1 text-lg font-black text-slate-900">
                Mon–Sun IST
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                Top 3 gift supporters shine on your profile all week &amp; auto-clear every Monday 12:00 AM IST.
              </p>
            </div>
          </div>

          {/* Tab Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setTab("milestones")}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-extrabold transition ${
                  tab === "milestones"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-rose-600" />
                <span>Badges &amp; Animated Frames</span>
              </button>
              <button
                type="button"
                onClick={() => setTab("all")}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-extrabold transition ${
                  tab === "all"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Award className="h-3.5 w-3.5 text-amber-600" />
                <span>Full Lv.1–100 XP Chart</span>
              </button>
            </div>
          </div>

          {/* Tab 1: Milestones, Badges & Live Animated Profile Frame Showcase */}
          {tab === "milestones" && (
            <div className="space-y-2.5">
              {PARTY_LEVEL_RULE_MILESTONES.map((row) => {
                const unlocked = myMeta.level >= row.level;
                return (
                  <div
                    key={row.level}
                    className={`flex flex-wrap items-center gap-3.5 rounded-2xl border p-3.5 transition ${
                      unlocked
                        ? "border-emerald-200 bg-emerald-50/40"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <PartyAvatar
                      dp={userDp}
                      name={userName}
                      size="md"
                      level={row.level}
                      showFrame
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <PartyLevelBadge level={row.level} size="sm" showTitle />
                        <span className="font-mono-tabular rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-black text-slate-700">
                          {row.xpRequired.toLocaleString()} XP
                        </span>
                        {unlocked ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Unlocked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400">
                            <Lock className="h-3 w-3" />
                            Locked
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs font-bold text-slate-900">
                        Frame:{" "}
                        <span className="text-rose-700">{row.profileFrame.name}</span>{" "}
                        <span className="text-[11px] font-normal text-slate-500">
                          ({row.profileFrame.rangeLabel})
                        </span>
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                        <PartyEntryVehicleArtwork level={row.level} size="sm" />
                        <span>
                          Vehicle &amp; Dome:{" "}
                          <strong className="text-slate-900">{row.entryBadge.vehicleName}</strong>{" "}
                          <span className="text-slate-500">({row.entryBadge.domeLabel})</span>
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-600">
                        Chat Bubble:{" "}
                        <span className="font-bold text-slate-900">{row.chatBubble.name}</span>
                      </p>
                      <p className="mt-0.5 text-[10px] font-semibold text-emerald-700">
                        {row.maintenanceNote}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 2: Full Lv.1 - Lv.100 XP Table */}
          {tab === "all" && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="grid grid-cols-12 border-b border-slate-200 bg-slate-50 px-3 py-2 text-[10px] font-extrabold tracking-wider text-slate-500 uppercase">
                <div className="col-span-2">Level</div>
                <div className="col-span-3">Total XP</div>
                <div className="col-span-4">Frame Tier</div>
                <div className="col-span-3 text-right">Entry Badge</div>
              </div>
              <div className="max-h-[45vh] divide-y divide-slate-100 overflow-y-auto">
                {allLevels.map((row) => {
                  const isCurrent = row.level === myMeta.level;
                  const unlocked = myMeta.level >= row.level;
                  return (
                    <div
                      key={row.level}
                      className={`grid grid-cols-12 items-center px-3 py-2 text-xs ${
                        isCurrent
                          ? "bg-rose-50 font-bold"
                          : unlocked
                            ? "bg-emerald-50/35"
                            : ""
                      }`}
                    >
                      <div className="col-span-2">
                        <PartyLevelBadge level={row.level} size="xs" />
                      </div>
                      <div className="col-span-3 font-mono-tabular font-bold text-slate-800">
                        {row.xpRequired.toLocaleString()}
                      </div>
                      <div className="col-span-4 truncate pr-2 text-[11px] text-slate-700">
                        {row.profileFrame.name}
                      </div>
                      <div className="col-span-3 truncate text-right text-[11px] text-slate-600">
                        {row.entryBadge.icon} {row.entryBadge.title}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-2.5 text-[10px] font-bold tracking-[0.16em] text-slate-500 uppercase">
          <span>© 2026 TEAM PARTY</span>
          <span>Wealth Level &amp; Frame System</span>
        </div>
      </div>
    </div>
  );
}
