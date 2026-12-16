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
    <div className="fixed inset-0 z-[210] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#E2B257]/35 bg-[#1B0C12] text-[#FFF9F0] shadow-2xl sm:rounded-3xl">
        {/* Top Bar */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#261119] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#D4AF37] to-[#9F1239] text-white shadow-sm">
              <Trophy className="h-4.5 w-4.5" />
            </span>
            <div>
              <h3 className="font-display text-base font-black text-white">
                Level Rules, XP & Badges
              </h3>
              <p className="text-[11px] text-[#E6D4C2]/75">
                Animated Profile Frames, 3D Crests & Room Entry Badges
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close level rules"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white hover:bg-white/15"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* Current Progress Summary Card */}
          <div className="rounded-2xl border border-[#E2B257]/35 bg-gradient-to-br from-[#351524] via-[#26101B] to-[#1A0B11] p-4">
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
                  <span className="rounded-lg border border-amber-300/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                    Frame: {myFrame.name}
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#F5EAD9]">
                  Total XP:{" "}
                  <span className="font-mono-tabular font-black text-[#FDE68A]">
                    {myMeta.xp.toLocaleString()} XP
                  </span>{" "}
                  · Need{" "}
                  <span className="font-mono-tabular font-black text-emerald-300">
                    {xpToNext.toLocaleString()} XP
                  </span>{" "}
                  for Lv.{myMeta.level + 1}
                </p>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-black/50">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] via-[#FDE68A] to-[#F43F5E]"
                    style={{ width: `${myMeta.progressPercent}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* How to Earn XP */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-amber-400/25 bg-amber-500/[0.08] p-3">
              <p className="text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                Live Hosting / On Seat
              </p>
              <p className="font-mono-tabular mt-1 text-lg font-black text-white">
                +{PARTY_XP_REWARDS.LIVE_PER_MINUTE} XP
                <span className="text-xs font-semibold text-white/65"> / min</span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#E6D4C2]/75">
                Strict live timer while Host or seated on Crown Seat (active tab only).
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              <p className="text-[10px] font-extrabold tracking-wider text-rose-300 uppercase">
                Audience Watch Time
              </p>
              <p className="font-mono-tabular mt-1 text-lg font-black text-white">
                +{PARTY_XP_REWARDS.WATCH_PER_MINUTE} XP
                <span className="text-xs font-semibold text-white/65"> / min</span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#E6D4C2]/75">
                Verified active audience presence inside any live Party Room.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              <p className="text-[10px] font-extrabold tracking-wider text-sky-300 uppercase">
                Share Room Link
              </p>
              <p className="font-mono-tabular mt-1 text-lg font-black text-white">
                +{PARTY_XP_REWARDS.SHARE_ROOM} XP
              </p>
              <p className="mt-0.5 text-[11px] text-[#E6D4C2]/75">
                Max {PARTY_XP_REWARDS.SHARE_MAX_PER_DAY}/day · 5m cooldown · resets 12:00 AM.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              <p className="text-[10px] font-extrabold tracking-wider text-emerald-300 uppercase">
                Friend Referral Join
              </p>
              <p className="font-mono-tabular mt-1 text-lg font-black text-white">
                +{PARTY_XP_REWARDS.SHARE_REFERRAL_JOIN} XP
              </p>
              <p className="mt-0.5 text-[11px] text-[#E6D4C2]/75">
                Bonus when someone joins via your shared link.
              </p>
            </div>
          </div>

          {/* Formula Note + Tab Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl border border-white/12 bg-black/30 p-1">
              <button
                type="button"
                onClick={() => setTab("milestones")}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-extrabold transition ${
                  tab === "milestones"
                    ? "bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-[#1A0D12]"
                    : "text-[#E6D4C2]/80 hover:text-white"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Badges & Animated Frames</span>
              </button>
              <button
                type="button"
                onClick={() => setTab("all")}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-extrabold transition ${
                  tab === "all"
                    ? "bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-[#1A0D12]"
                    : "text-[#E6D4C2]/80 hover:text-white"
                }`}
              >
                <Award className="h-3.5 w-3.5" />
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
                        ? "border-emerald-400/35 bg-emerald-950/20"
                        : "border-white/10 bg-white/[0.03]"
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
                        <span className="font-mono-tabular rounded-lg bg-black/45 px-2 py-0.5 text-[11px] font-black text-[#FDE68A]">
                          {row.xpRequired.toLocaleString()} XP
                        </span>
                        {unlocked ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Unlocked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-white/45">
                            <Lock className="h-3 w-3" />
                            Locked
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs font-bold text-white">
                        Frame:{" "}
                        <span style={{ color: row.profileFrame.secondaryHex }}>
                          {row.profileFrame.name}
                        </span>{" "}
                        <span className="text-[11px] font-normal text-white/65">
                          ({row.profileFrame.rangeLabel})
                        </span>
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#E6D4C2]/85">
                        <PartyEntryVehicleArtwork level={row.level} size="sm" />
                        <span>
                          Vehicle &amp; Dome:{" "}
                          <strong className="text-amber-200">{row.entryBadge.vehicleName}</strong>{" "}
                          <span className="text-white/65">({row.entryBadge.domeLabel})</span>
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-amber-100/75">
                        Chat Bubble:{" "}
                        <span className="font-bold text-white">{row.chatBubble.name}</span>
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 2: Full Lv.1 - Lv.100 XP Table */}
          {tab === "all" && (
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/25">
              <div className="grid grid-cols-12 border-b border-white/10 bg-white/5 px-3 py-2 text-[10px] font-extrabold tracking-wider text-amber-200/80 uppercase">
                <div className="col-span-2">Level</div>
                <div className="col-span-3">Total XP</div>
                <div className="col-span-4">Frame Tier</div>
                <div className="col-span-3 text-right">Entry Badge</div>
              </div>
              <div className="max-h-[45vh] divide-y divide-white/5 overflow-y-auto">
                {allLevels.map((row) => {
                  const isCurrent = row.level === myMeta.level;
                  const unlocked = myMeta.level >= row.level;
                  return (
                    <div
                      key={row.level}
                      className={`grid grid-cols-12 items-center px-3 py-2 text-xs ${
                        isCurrent
                          ? "bg-amber-500/15 font-bold"
                          : unlocked
                            ? "bg-emerald-500/[0.05]"
                            : ""
                      }`}
                    >
                      <div className="col-span-2">
                        <PartyLevelBadge level={row.level} size="xs" />
                      </div>
                      <div className="col-span-3 font-mono-tabular font-bold text-[#FDE68A]">
                        {row.xpRequired.toLocaleString()}
                      </div>
                      <div className="col-span-4 truncate pr-2 text-[11px] text-white/85">
                        {row.profileFrame.name}
                      </div>
                      <div className="col-span-3 truncate text-right text-[11px] text-amber-100/80">
                        {row.entryBadge.icon} {row.entryBadge.title}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer Copyright Watermark */}
        <div className="flex shrink-0 items-center justify-between border-t border-white/10 bg-[#14080D] px-5 py-2.5 text-[10px] font-bold tracking-[0.16em] text-[#E2B257]/60 uppercase">
          <span>© 2026 TEAM PARTY</span>
          <span>Level & Frame System</span>
        </div>
      </div>
    </div>
  );
}
