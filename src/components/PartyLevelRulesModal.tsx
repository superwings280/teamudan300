import { useMemo, useState } from "react";
import {
  Award,
  Car,
  Check,
  CheckCircle2,
  Frame,
  Lock,
  MessageSquare,
  Palette,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import {
  PARTY_CHAT_BUBBLES,
  PARTY_ENTRY_BADGES,
  PARTY_LEVEL_RULE_MILESTONES,
  PARTY_PROFILE_FRAMES,
  PARTY_ROOM_THEMES,
  PARTY_XP_REWARDS,
  calculatePartyLevel,
  getNextPrivilegeMilestone,
  getPartyChatBubble,
  getPartyEntryBadge,
  getPartyLevelRuleRow,
  getPartyProfileFrame,
  getPartyRoomTheme,
  isPartyRoomThemeUnlocked,
  type PartyProfileFrameId,
  type PartyRoomTheme,
} from "../lib/partyEngine";
import { PartyAvatar, PartyEntryVehicleArtwork, PartyLevelBadge } from "./PartyLevelBadge";

type PrivilegeTab = "roadmap" | "frames" | "vehicles" | "bubbles" | "backgrounds" | "all";

interface PartyLevelRulesModalProps {
  open: boolean;
  onClose: () => void;
  currentXp: number;
  userName: string;
  userDp: string;
  equippedFrameId?: PartyProfileFrameId;
  equippedEntryBadgeId?: string;
  equippedChatBubbleId?: string;
  equippedBgId?: PartyRoomTheme;
  isAdmin?: boolean;
  themeImages?: Partial<Record<PartyRoomTheme, string>>;
  equipping?: boolean;
  onEquip?: (payload: {
    frameId?: PartyProfileFrameId;
    entryBadgeId?: string;
    chatBubbleId?: string;
    bgId?: PartyRoomTheme;
  }) => void;
}

export function PartyLevelRulesModal({
  open,
  onClose,
  currentXp,
  userName,
  userDp,
  equippedFrameId,
  equippedEntryBadgeId,
  equippedChatBubbleId,
  equippedBgId,
  isAdmin = false,
  themeImages,
  equipping = false,
  onEquip,
}: PartyLevelRulesModalProps) {
  const [tab, setTab] = useState<PrivilegeTab>("roadmap");
  const myMeta = useMemo(() => calculatePartyLevel(currentXp), [currentXp]);
  const myFrame = useMemo(
    () => getPartyProfileFrame(myMeta.level, equippedFrameId),
    [myMeta.level, equippedFrameId]
  );
  const myVehicle = useMemo(
    () => getPartyEntryBadge(myMeta.level, equippedEntryBadgeId),
    [myMeta.level, equippedEntryBadgeId]
  );
  const myBubble = useMemo(
    () => getPartyChatBubble(myMeta.level, equippedChatBubbleId),
    [myMeta.level, equippedChatBubbleId]
  );
  const myBg = useMemo(
    () => getPartyRoomTheme(myMeta.level, equippedBgId, isAdmin),
    [myMeta.level, equippedBgId, isAdmin]
  );
  const nextMilestone = useMemo(
    () => getNextPrivilegeMilestone(myMeta.level),
    [myMeta.level]
  );
  const allLevels = useMemo(
    () => Array.from({ length: 100 }, (_, i) => getPartyLevelRuleRow(i + 1)),
    []
  );

  if (!open) return null;

  const xpToNext = Math.max(0, myMeta.nextLevelXp - myMeta.xp);
  const xpToNextMilestone = nextMilestone
    ? Math.max(0, nextMilestone.xpRequired - myMeta.xp)
    : 0;
  const firstName = userName.split(" ")[0] || userName;

  const renderThemePreview = (themeId: PartyRoomTheme, name: string, swatch: string, locked: boolean) => {
    const imgUrl = themeImages?.[themeId];
    if (imgUrl) {
      return (
        <img
          src={imgUrl}
          alt={name}
          className={`h-full w-full object-cover ${locked ? "grayscale-[45%] brightness-75" : ""}`}
        />
      );
    }
    return <div className={`h-full w-full bg-gradient-to-br ${swatch} ${locked ? "opacity-60" : ""}`} />;
  };

  return (
    <div className="fixed inset-0 z-[210] flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl sm:rounded-3xl">
        {/* Top Bar */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Trophy className="h-4.5 w-4.5" />
            </span>
            <div>
              <h3 className="font-display text-base font-black text-slate-900">
                Level Privileges &amp; Unlocks
              </h3>
              <p className="text-[11px] text-slate-500">
                Frames · Entry Vehicles · Chat Bubbles · Room Backgrounds
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close level privileges"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto bg-white p-4 sm:p-5">
          {/* Current Progress & Active Privileges Summary */}
          <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-[#2C101D] via-[#3A1426] to-[#1D0B14] p-4 text-white shadow-sm">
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
                  {isAdmin && (
                    <span className="rounded-md bg-amber-400/20 px-2 py-0.5 text-[10px] font-black text-amber-200">
                      ALL UNLOCKED
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs text-amber-100/90">
                  Total XP:{" "}
                  <span className="font-mono-tabular font-black text-white">
                    {myMeta.xp.toLocaleString()} XP
                  </span>{" "}
                  · Need{" "}
                  <span className="font-mono-tabular font-black text-[#FDE047]">
                    {xpToNext.toLocaleString()} XP
                  </span>{" "}
                  for Lv.{myMeta.level + 1}
                </p>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-500 transition-all"
                    style={{ width: `${myMeta.progressPercent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Active Equipped 4-Privilege Strip */}
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/12 pt-3 text-[11px] sm:grid-cols-4">
              <div className="rounded-xl bg-white/8 px-2.5 py-1.5">
                <p className="text-[9px] font-bold tracking-wider text-amber-200/75 uppercase">Frame</p>
                <p className="truncate font-extrabold text-white">{myFrame.name}</p>
              </div>
              <div className="rounded-xl bg-white/8 px-2.5 py-1.5">
                <p className="text-[9px] font-bold tracking-wider text-amber-200/75 uppercase">Vehicle</p>
                <p className="truncate font-extrabold text-white">{myVehicle.vehicleName}</p>
              </div>
              <div className="rounded-xl bg-white/8 px-2.5 py-1.5">
                <p className="text-[9px] font-bold tracking-wider text-amber-200/75 uppercase">Bubble</p>
                <p className="truncate font-extrabold text-white">{myBubble.name}</p>
              </div>
              <div className="rounded-xl bg-white/8 px-2.5 py-1.5">
                <p className="text-[9px] font-bold tracking-wider text-amber-200/75 uppercase">Background</p>
                <p className="truncate font-extrabold text-white">{myBg.name}</p>
              </div>
            </div>
          </div>

          {/* Next Privilege Milestone Countdown */}
          {nextMilestone && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/75 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-600" />
                  <p className="text-xs font-black text-slate-900">
                    Next Privilege Unlocks at Lv.{nextMilestone.level}
                  </p>
                </div>
                <span className="font-mono-tabular rounded-lg bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800">
                  {xpToNextMilestone.toLocaleString()} XP left
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {nextMilestone.perks.map((perk) => (
                  <span
                    key={perk}
                    className="rounded-lg border border-amber-200 bg-white px-2 py-0.5 text-[10.5px] font-bold text-slate-800"
                  >
                    {perk}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Quick XP Earning Note */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 px-3 py-2 text-[11px] text-slate-700">
              <strong className="text-amber-800">Send Gifts:</strong>{" "}
              <span className="font-mono-tabular font-black text-slate-900">
                +{PARTY_XP_REWARDS.GIFT_SENT_XP_PER_COIN} XP
              </span>{" "}
              per Udan Coin spent.
            </div>
            <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 px-3 py-2 text-[11px] text-slate-700">
              <strong className="text-rose-700">Receive Gifts:</strong>{" "}
              <span className="font-mono-tabular font-black text-slate-900">
                +{PARTY_XP_REWARDS.GIFT_RECEIVED_XP_PER_COIN} XP
              </span>{" "}
              per Coin received in rooms.
            </div>
          </div>

          {/* 6-Tab Privilege Navigation */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: "roadmap", label: "Roadmap", icon: Sparkles },
                { id: "frames", label: `Frames (${PARTY_PROFILE_FRAMES.length})`, icon: Frame },
                { id: "vehicles", label: `Vehicles (${PARTY_ENTRY_BADGES.length})`, icon: Car },
                { id: "bubbles", label: `Bubbles (${PARTY_CHAT_BUBBLES.length})`, icon: MessageSquare },
                { id: "backgrounds", label: `Backgrounds (${PARTY_ROOM_THEMES.length})`, icon: Palette },
                { id: "all", label: "XP Chart", icon: Award },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
                  tab === id
                    ? "border-[#2C101D] bg-[#2C101D] text-[#FDE047] shadow-xs"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Tab 1: Level-by-Level Roadmap */}
          {tab === "roadmap" && (
            <div className="space-y-2.5">
              {PARTY_LEVEL_RULE_MILESTONES.map((row) => {
                const unlocked = isAdmin || myMeta.level >= row.level;
                const frameUnlockedHere = row.level === 1 || row.profileFrame.minLevel === row.level;
                const vehicleUnlockedHere = row.level === 1 || row.entryBadge.minLevel === row.level;
                const bubbleUnlockedHere = row.level === 1 || row.chatBubble.minLevel === row.level;
                const bgUnlockedHere = Boolean(row.unlockedThemeHere);
                return (
                  <div
                    key={row.level}
                    className={`rounded-2xl border p-3.5 transition ${
                      unlocked
                        ? "border-emerald-200 bg-emerald-50/35"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <PartyAvatar
                        dp={userDp}
                        name={userName}
                        size="md"
                        level={row.level}
                        frameId={row.profileFrame.id}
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

                        {/* Exact Privilege Unlocks at this Level */}
                        <div className="mt-2 grid grid-cols-1 gap-1.5 text-[11px] sm:grid-cols-2">
                          {frameUnlockedHere && (
                            <div className="flex items-center gap-1.5 rounded-lg border border-rose-100 bg-white px-2 py-1">
                              <Frame className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                              <span className="truncate">
                                <strong className="text-slate-900">Frame:</strong>{" "}
                                {row.profileFrame.name}
                              </span>
                            </div>
                          )}
                          {vehicleUnlockedHere && (
                            <div className="flex items-center gap-1.5 rounded-lg border border-amber-100 bg-white px-2 py-1">
                              <PartyEntryVehicleArtwork level={row.level} entryBadgeId={row.entryBadge.id} size="sm" />
                              <span className="truncate">
                                <strong className="text-slate-900">Vehicle:</strong>{" "}
                                {row.entryBadge.vehicleName}
                              </span>
                            </div>
                          )}
                          {bubbleUnlockedHere && (
                            <div className="flex items-center gap-1.5 rounded-lg border border-sky-100 bg-white px-2 py-1">
                              <MessageSquare className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                              <span className="truncate">
                                <strong className="text-slate-900">Bubble:</strong>{" "}
                                {row.chatBubble.name}
                              </span>
                            </div>
                          )}
                          {bgUnlockedHere && row.unlockedThemeHere && (
                            <div className="flex items-center gap-1.5 rounded-lg border border-purple-100 bg-white px-2 py-1">
                              <div className="h-6 w-9 shrink-0 overflow-hidden rounded border border-slate-200">
                                {renderThemePreview(
                                  row.unlockedThemeHere.id,
                                  row.unlockedThemeHere.name,
                                  row.unlockedThemeHere.swatch,
                                  !unlocked
                                )}
                              </div>
                              <span className="truncate">
                                <strong className="text-slate-900">BG:</strong>{" "}
                                {row.unlockedThemeHere.name}
                              </span>
                            </div>
                          )}
                        </div>

                        <p className="mt-1.5 text-[10.5px] font-semibold text-emerald-700">
                          {row.maintenanceNote}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 2: All Profile Frames */}
          {tab === "frames" && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {PARTY_PROFILE_FRAMES.map((frame) => {
                const unlocked = isAdmin || myMeta.level >= frame.minLevel;
                const isEquipped = unlocked && myFrame.id === frame.id;
                return (
                  <div
                    key={frame.id}
                    className={`flex flex-col justify-between rounded-2xl border p-3 ${
                      isEquipped
                        ? "border-[#C8923E] bg-[#2C101D] text-white shadow-md"
                        : unlocked
                          ? "border-slate-200 bg-slate-50/70"
                          : "border-slate-200 bg-slate-50 opacity-75"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <PartyAvatar
                        dp={userDp}
                        name={userName}
                        size="md"
                        level={Math.max(myMeta.level, frame.minLevel)}
                        frameId={frame.id}
                        showFrame
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-black">{frame.name}</p>
                        <p className={`text-[10.5px] ${isEquipped ? "text-amber-100/80" : "text-slate-500"}`}>
                          {frame.subtitle}
                        </p>
                        <p
                          className="font-mono-tabular mt-1 text-[10px] font-extrabold"
                          style={{ color: isEquipped ? frame.secondaryHex : "#8E1E3B" }}
                        >
                          {unlocked ? `Unlocked · ${frame.rangeLabel}` : `🔒 Unlocks at Lv.${frame.minLevel}`}
                        </p>
                      </div>
                    </div>
                    {onEquip && (
                      <button
                        type="button"
                        disabled={!unlocked || isEquipped || equipping}
                        onClick={() => onEquip({ frameId: frame.id })}
                        className={`mt-2.5 flex h-9 w-full items-center justify-center gap-1 rounded-xl text-[11px] font-extrabold ${
                          isEquipped
                            ? "bg-emerald-600 text-white"
                            : unlocked
                              ? "bg-gradient-to-r from-[#8E1E3B] to-[#C8923E] text-white hover:brightness-105"
                              : "border border-slate-200 bg-white text-slate-400"
                        }`}
                      >
                        {isEquipped ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Equipped</span>
                          </>
                        ) : unlocked ? (
                          <span>Use Frame</span>
                        ) : (
                          <>
                            <Lock className="h-3 w-3" />
                            <span>Lv.{frame.minLevel}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 3: All Entry Vehicles & Domes */}
          {tab === "vehicles" && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {PARTY_ENTRY_BADGES.map((badge) => {
                const unlocked = isAdmin || myMeta.level >= badge.minLevel;
                const isEquipped = unlocked && myVehicle.id === badge.id;
                return (
                  <div
                    key={badge.id}
                    className={`flex flex-col justify-between gap-2.5 rounded-2xl border p-3 ${
                      isEquipped
                        ? "border-[#C8923E] bg-[#2C101D] text-white shadow-md"
                        : unlocked
                          ? "border-slate-200 bg-slate-50/70"
                          : "border-slate-200 bg-slate-50 opacity-75"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br p-1 ${badge.bannerGradient} ${badge.borderClass}`}
                      >
                        <PartyEntryVehicleArtwork
                          level={badge.minLevel}
                          entryBadgeId={badge.id}
                          size="sm"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-black">{badge.vehicleName}</p>
                        <p className={`truncate text-[10.5px] ${isEquipped ? "text-amber-100/80" : "text-slate-500"}`}>
                          {badge.domeLabel}
                          {badge.grandEntrance ? " · Grand Entrance" : ""}
                        </p>
                        <p
                          className={`font-mono-tabular mt-0.5 text-[10px] font-extrabold ${
                            isEquipped ? badge.textClass : "text-[#8E1E3B]"
                          }`}
                        >
                          {unlocked ? `Unlocked · ${badge.rangeLabel}` : `🔒 Unlocks at Lv.${badge.minLevel}`}
                        </p>
                      </div>
                    </div>
                    {onEquip && (
                      <button
                        type="button"
                        disabled={!unlocked || isEquipped || equipping}
                        onClick={() => onEquip({ entryBadgeId: badge.id })}
                        className={`flex h-9 w-full items-center justify-center gap-1 rounded-xl text-[11px] font-extrabold ${
                          isEquipped
                            ? "bg-emerald-600 text-white"
                            : unlocked
                              ? "bg-[#2C101D] text-[#FDE047] hover:bg-[#3F1629]"
                              : "border border-slate-200 bg-white text-slate-400"
                        }`}
                      >
                        {isEquipped ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Equipped</span>
                          </>
                        ) : unlocked ? (
                          <span>Equip Vehicle</span>
                        ) : (
                          <>
                            <Lock className="h-3 w-3" />
                            <span>Lv.{badge.minLevel}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 4: All Chat Bubbles */}
          {tab === "bubbles" && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {PARTY_CHAT_BUBBLES.map((bubble) => {
                const unlocked = isAdmin || myMeta.level >= bubble.minLevel;
                const isEquipped = unlocked && myBubble.id === bubble.id;
                return (
                  <div
                    key={bubble.id}
                    className={`flex flex-col justify-between gap-2.5 rounded-2xl border p-3 ${
                      isEquipped
                        ? "border-[#C8923E] bg-[#2C101D] text-white shadow-md"
                        : unlocked
                          ? "border-slate-200 bg-slate-50/70"
                          : "border-slate-200 bg-slate-50 opacity-75"
                    }`}
                  >
                    <div>
                      <div
                        className={`relative overflow-hidden rounded-xl px-2.5 py-2 text-[11px] ${bubble.containerClass} ${bubble.bodyTextClass}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-x-2 top-0 h-[1.5px] bg-gradient-to-r from-transparent ${bubble.topTrimClass} to-transparent`}
                        />
                        <span className="mr-1">{bubble.gemEmoji}</span>
                        <span className={`font-extrabold ${bubble.nameTextClass}`}>{firstName}</span>
                        <span>: Hello Royal Party!</span>
                      </div>
                      <p className="mt-2 truncate text-xs font-black">{bubble.name}</p>
                      <p
                        className="font-mono-tabular text-[10px] font-extrabold"
                        style={{ color: isEquipped ? bubble.accentHex : "#8E1E3B" }}
                      >
                        {unlocked ? `Unlocked · ${bubble.rangeLabel}` : `🔒 Unlocks at Lv.${bubble.minLevel}`}
                      </p>
                    </div>
                    {onEquip && (
                      <button
                        type="button"
                        disabled={!unlocked || isEquipped || equipping}
                        onClick={() => onEquip({ chatBubbleId: bubble.id })}
                        className={`flex h-9 w-full items-center justify-center gap-1 rounded-xl text-[11px] font-extrabold ${
                          isEquipped
                            ? "bg-emerald-600 text-white"
                            : unlocked
                              ? "bg-[#2C101D] text-[#FDE047] hover:bg-[#3F1629]"
                              : "border border-slate-200 bg-white text-slate-400"
                        }`}
                      >
                        {isEquipped ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Equipped</span>
                          </>
                        ) : unlocked ? (
                          <span>Equip Bubble</span>
                        ) : (
                          <>
                            <Lock className="h-3 w-3" />
                            <span>Lv.{bubble.minLevel}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 5: All Room Backgrounds */}
          {tab === "backgrounds" && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {PARTY_ROOM_THEMES.map((theme) => {
                const unlocked = isPartyRoomThemeUnlocked(myMeta.level, theme.id, isAdmin);
                const isEquipped = unlocked && myBg.id === theme.id;
                return (
                  <div
                    key={theme.id}
                    className={`flex flex-col justify-between gap-2.5 rounded-2xl border p-2.5 ${
                      isEquipped
                        ? "border-[#C8923E] bg-[#2C101D] text-white shadow-md"
                        : unlocked
                          ? "border-slate-200 bg-slate-50/70"
                          : "border-slate-200 bg-slate-50 opacity-80"
                    }`}
                  >
                    <div>
                      <div className="relative h-24 w-full overflow-hidden rounded-xl border border-black/15">
                        {renderThemePreview(theme.id, theme.name, theme.swatch, !unlocked)}
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                        <span className="absolute top-1.5 left-1.5 rounded-md bg-black/65 px-1.5 py-0.5 text-[9px] font-black text-amber-200">
                          {theme.mood}
                        </span>
                        {!unlocked && (
                          <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-xs font-black text-white">
                            <Lock className="mr-1 h-3.5 w-3.5" />
                            Unlocks Lv.{theme.minLevel}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 truncate text-xs font-black">{theme.name}</p>
                      <p className={`text-[10.5px] ${isEquipped ? "text-amber-100/80" : "text-slate-500"}`}>
                        {theme.perkLabel}
                      </p>
                      <p
                        className="font-mono-tabular mt-0.5 text-[10px] font-extrabold"
                        style={{ color: isEquipped ? theme.accentHex : "#8E1E3B" }}
                      >
                        {unlocked ? `Unlocked · ${theme.rangeLabel}` : `🔒 Unlocks at Lv.${theme.minLevel}`}
                      </p>
                    </div>
                    {onEquip && (
                      <button
                        type="button"
                        disabled={!unlocked || isEquipped || equipping}
                        onClick={() => onEquip({ bgId: theme.id })}
                        className={`flex h-9 w-full items-center justify-center gap-1 rounded-xl text-[11px] font-extrabold ${
                          isEquipped
                            ? "bg-emerald-600 text-white"
                            : unlocked
                              ? "bg-[#2C101D] text-[#FDE047] hover:bg-[#3F1629]"
                              : "border border-slate-200 bg-white text-slate-400"
                        }`}
                      >
                        {isEquipped ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Equipped</span>
                          </>
                        ) : unlocked ? (
                          <span>Use Background</span>
                        ) : (
                          <>
                            <Lock className="h-3 w-3" />
                            <span>Lv.{theme.minLevel}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 6: Full Lv.1 - Lv.100 XP Chart */}
          {tab === "all" && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="grid grid-cols-12 border-b border-slate-200 bg-slate-50 px-3 py-2 text-[10px] font-extrabold tracking-wider text-slate-500 uppercase">
                <div className="col-span-2">Level</div>
                <div className="col-span-2">XP</div>
                <div className="col-span-3">Frame</div>
                <div className="col-span-3">Vehicle</div>
                <div className="col-span-2 text-right">BG</div>
              </div>
              <div className="max-h-[45vh] divide-y divide-slate-100 overflow-y-auto">
                {allLevels.map((row) => {
                  const isCurrent = row.level === myMeta.level;
                  const unlocked = isAdmin || myMeta.level >= row.level;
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
                      <div className="col-span-2 font-mono-tabular text-[11px] font-bold text-slate-800">
                        {row.xpRequired.toLocaleString()}
                      </div>
                      <div className="col-span-3 truncate pr-1 text-[10.5px] text-slate-700">
                        {row.profileFrame.name}
                      </div>
                      <div className="col-span-3 truncate pr-1 text-[10.5px] text-slate-600">
                        {row.entryBadge.icon} {row.entryBadge.vehicleName}
                      </div>
                      <div className="col-span-2 truncate text-right text-[10px] text-slate-500">
                        {row.roomTheme.mood}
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
          <span>Level Privileges System</span>
        </div>
      </div>
    </div>
  );
}
