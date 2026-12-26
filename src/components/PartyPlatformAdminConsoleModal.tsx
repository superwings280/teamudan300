import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Ban,
  CheckCircle2,
  Coins,
  Crown,
  Flag,
  Gem,
  Lock,
  Megaphone,
  MessageSquareOff,
  MicOff,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Trophy,
  Unlock,
  UserPlus,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  platformAdminActOnRechargeOrder,
  platformAdminActOnReport,
  platformAdminActOnWithdrawal,
  platformAdminAdjustWallet,
  platformAdminBanUser,
  platformAdminCloseRoom,
  platformAdminDeleteUser,
  platformAdminFetchOverview,
  platformAdminMicBanUser,
  platformAdminMuteUser,
  platformAdminSendSystemMessage,
  platformAdminSetAgent,
  platformAdminSetUserLevel,
  platformAdminSetVerifiedBadge,
  platformAdminUpdateCurrency,
  platformAdminUpdatePlatformAdmins,
  platformAdminUpdateServices,
} from "../lib/partyApi";
import {
  updateRechargeOrderInFirestore,
  updateWithdrawalInFirestore,
} from "../lib/partyFirestore";
import {
  OFFICIAL_PLATFORM_ADMIN_ID,
  formatRemainingRestriction,
  getCountryMeta,
  isOfficialPlatformId,
  isTimeRestrictionActive,
  normalizePartyIdInput,
} from "../lib/partyEngine";
import {
  DEFAULT_PARTY_CURRENCY_CONFIG,
  DEFAULT_PARTY_SERVICE_SETTINGS,
  PARTY_WALLET_CONFIG,
} from "../lib/partyWalletCatalog";
import type {
  PartyCurrencyConfig,
  PartyPlatformProfitSummary,
  PartyRechargeOrder,
  PartyReportPenaltyType,
  PartyReportRecord,
  PartyRoomSummary,
  PartyServiceSettings,
  PartySystemMessage,
  PartyUserProfile,
  PartyVerifiedBadgeColor,
  PartyWithdrawalRequest,
} from "../types/party";
import { PartyAvatar, PartyLevelBadge } from "./PartyLevelBadge";
import {
  PARTY_V_BADGE_COLORS,
  PARTY_V_BADGE_PRESETS,
  PartyVLogoGlyph,
  PartyVerifiedVBadge,
} from "./PartyVerifiedVBadge";

interface PartyPlatformAdminConsoleModalProps {
  profile: PartyUserProfile;
  sessionToken?: string;
  onToast: (message: string) => void;
  onRefreshLobby: () => void;
  onClose: () => void;
}

export function PartyPlatformAdminConsoleModal({
  profile,
  sessionToken,
  onToast,
  onRefreshLobby,
  onClose,
}: PartyPlatformAdminConsoleModalProps) {
  const [tab, setTab] = useState<"users" | "rooms" | "reports" | "wallet" | "broadcast" | "admins">(
    "users"
  );
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [users, setUsers] = useState<PartyUserProfile[]>([]);
  const [activeRooms, setActiveRooms] = useState<PartyRoomSummary[]>([]);
  const [reports, setReports] = useState<PartyReportRecord[]>([]);
  const [systemMessages, setSystemMessages] = useState<PartySystemMessage[]>([]);
  const [platformAdminIds, setPlatformAdminIds] = useState<string[]>([OFFICIAL_PLATFORM_ADMIN_ID]);
  const [serviceSettings, setServiceSettings] = useState<PartyServiceSettings>(
    DEFAULT_PARTY_SERVICE_SETTINGS
  );
  const [currencyConfig, setCurrencyConfig] = useState<PartyCurrencyConfig>(
    DEFAULT_PARTY_CURRENCY_CONFIG
  );
  const [coinInrDraft, setCoinInrDraft] = useState("100");
  const [diamondInrDraft, setDiamondInrDraft] = useState("75");
  const [profitSummary, setProfitSummary] = useState<PartyPlatformProfitSummary>({
    totalCoinsGifted: 0,
    totalHostDiamondsCredited: 0,
    totalAgentCommissionDiamonds: 0,
    totalPlatformProfitCoins: 0,
    entries: [],
  });
  const [rechargeOrders, setRechargeOrders] = useState<PartyRechargeOrder[]>([]);
  const [withdrawalRequests, setWithdrawalRequests] = useState<PartyWithdrawalRequest[]>([]);
  const [rechargeNoteById, setRechargeNoteById] = useState<Record<string, string>>({});
  const [wdFilter, setWdFilter] = useState<"pending" | "all">("pending");
  const [wdPayoutRefById, setWdPayoutRefById] = useState<Record<string, string>>({});

  const [userSearch, setUserSearch] = useState("");
  const [banReasonById, setBanReasonById] = useState<Record<string, string>>({});
  const [levelDraftById, setLevelDraftById] = useState<Record<string, string>>({});
  const [vBadgeColorById, setVBadgeColorById] = useState<
    Record<string, PartyVerifiedBadgeColor>
  >({});
  const [vBadgeTagById, setVBadgeTagById] = useState<Record<string, string>>({});
  const [deleteConfirmId, setDeleteConfirmId] = useState<string>("");
  const [walletTargetId, setWalletTargetId] = useState<string>(OFFICIAL_PLATFORM_ADMIN_ID);
  const [walletCoinsDelta, setWalletCoinsDelta] = useState<string>("50000");
  const [walletDiamondsDelta, setWalletDiamondsDelta] = useState<string>("0");
  const [walletAdjustNote, setWalletAdjustNote] = useState<string>("");
  const [agentTargetId, setAgentTargetId] = useState<string>("");
  const [agentLevelDraft, setAgentLevelDraft] = useState<string>("1");
  const [bindHostId, setBindHostId] = useState<string>("");
  const [bindAgentId, setBindAgentId] = useState<string>("");
  const [sysTitle, setSysTitle] = useState("Official TEAM PARTY Notice");
  const [sysPriority, setSysPriority] = useState<"normal" | "important" | "urgent">("important");
  const [sysBody, setSysBody] = useState("");
  const [newAdminId, setNewAdminId] = useState("");

  const isOfficial = isOfficialPlatformId(profile.partyId);
  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await platformAdminFetchOverview(sessionToken);
      setUsers(res.users || []);
      setActiveRooms(res.activeRooms || []);
      setReports(res.reports || []);
      setSystemMessages(res.systemMessages || []);
      setPlatformAdminIds(res.platformAdminPartyIds || [OFFICIAL_PLATFORM_ADMIN_ID]);
      if (res.serviceSettings) {
        setServiceSettings(res.serviceSettings);
      }
      if (res.currencyConfig) {
        setCurrencyConfig(res.currencyConfig);
        setCoinInrDraft(String(res.currencyConfig.coinInrPer1000));
        setDiamondInrDraft(String(res.currencyConfig.diamondInrPer1000));
      }
      if (res.platformProfitSummary) {
        setProfitSummary(res.platformProfitSummary);
      }
      setRechargeOrders(res.rechargeOrders || []);
      setWithdrawalRequests(res.withdrawalRequests || []);
    } catch (err) {
      onToastRef.current(err instanceof Error ? err.message : "Could not load Platform Admin data");
    } finally {
      setLoading(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.partyId.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        (u.country || "").toLowerCase().includes(q)
    );
  }, [userSearch, users]);

  const pendingReportsCount = useMemo(
    () => reports.filter((r) => r.status === "pending").length,
    [reports]
  );

  const runAction = async (key: string, fn: () => Promise<string>) => {
    setBusyKey(key);
    try {
      const msg = await fn();
      onToast(msg);
      await loadOverview();
      onRefreshLobby();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyKey("");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[186] flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-xs sm:p-4"
    >
      <motion.div
        initial={{ scale: 0.94, y: 14 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.94, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base font-extrabold text-slate-900">
                  Platform Admin Powers Console
                </h3>
                <span className="rounded-md bg-amber-100 px-2 py-0.5 font-mono-tabular text-[10px] font-black text-amber-900">
                  {profile.partyId}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                {isOfficial
                  ? "Official Platform Founder ID (501001) — Full Platform Powers Active"
                  : "Authorized Platform Admin — Live Moderation & Room Control"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void loadOverview()}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              aria-label="Close Platform Admin Console"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-50 px-4 py-2">
          {(
            [
              { key: "users", label: `Users (${users.length})`, icon: Users },
              { key: "rooms", label: `Live Rooms (${activeRooms.length})`, icon: X },
              {
                key: "reports",
                label: `Reports (${pendingReportsCount})`,
                icon: Flag,
              },
              {
                key: "wallet",
                label: `Wallet (${rechargeOrders.filter((o) => o.status === "PENDING").length + withdrawalRequests.filter((w) => w.status === "PENDING").length})`,
                icon: Wallet,
              },
              { key: "broadcast", label: "Broadcast", icon: Megaphone },
              ...(isOfficial
                ? [{ key: "admins" as const, label: `Admins (${platformAdminIds.length})`, icon: ShieldCheck }]
                : []),
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors ${
                  tab === item.key
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50/50 p-4 sm:p-5">
          {loading && users.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Loading platform moderation console...
            </div>
          ) : tab === "users" ? (
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search Party ID, name, country..."
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-10 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none"
                />
              </div>

              {filteredUsers.map((u) => {
                const targetIsOfficial = isOfficialPlatformId(u.partyId);
                const isBanned = isTimeRestrictionActive(u.bannedUntilIso);
                const isMicBanned = isTimeRestrictionActive(u.globalMicBannedUntilIso);
                const isMuted = isTimeRestrictionActive(u.globalCommentMutedUntilIso);
                const reasonText = (banReasonById[u.partyId] || "").trim();

                return (
                  <div
                    key={u.partyId}
                    className={`rounded-2xl border p-3.5 ${
                      targetIsOfficial
                        ? "border-amber-300 bg-amber-50/50"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <PartyAvatar dp={u.dp} name={u.name} level={u.level} size="sm" />
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-xs font-extrabold text-slate-900">{u.name}</p>
                            <PartyVerifiedVBadge badge={u.verifiedBadge} size="xs" />
                            <PartyLevelBadge xp={u.xp} size="xs" />
                            <span className="font-mono-tabular text-[11px] font-bold text-slate-600">
                              {u.partyId}
                            </span>
                            {targetIsOfficial && (
                              <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[9px] font-black text-amber-950">
                                OFFICIAL 501001
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-500">
                            {getCountryMeta(u.country).flag} {u.country} ·{" "}
                            {u.xp.toLocaleString("en-IN")} XP
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                        {isBanned && (
                          <span className="rounded bg-rose-600 px-2 py-0.5 text-white">
                            Suspended ({formatRemainingRestriction(u.bannedUntilIso)})
                          </span>
                        )}
                        {isMicBanned && (
                          <span className="rounded bg-purple-600 px-2 py-0.5 text-white">
                            Mic Ban ({formatRemainingRestriction(u.globalMicBannedUntilIso)})
                          </span>
                        )}
                        {isMuted && (
                          <span className="rounded bg-amber-600 px-2 py-0.5 text-white">
                            Comment Ban ({formatRemainingRestriction(u.globalCommentMutedUntilIso)})
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Admin V-Badge Logo (Black / Blue / Pink / Green) + Custom Tag Control */}
                    <div className="mt-2.5 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold text-slate-700">
                            V Badge &amp; Tag
                          </span>
                          {u.verifiedBadge ? (
                            <PartyVerifiedVBadge badge={u.verifiedBadge} size="xs" />
                          ) : (
                            <span className="text-[10px] font-medium text-slate-400">
                              Off
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          {PARTY_V_BADGE_COLORS.map((colorKey) => {
                            const preset = PARTY_V_BADGE_PRESETS[colorKey];
                            const selectedColor =
                              vBadgeColorById[u.partyId] ??
                              u.verifiedBadge?.color ??
                              "black";
                            const isSelected = selectedColor === colorKey;
                            return (
                              <button
                                key={colorKey}
                                type="button"
                                onClick={() => {
                                  setVBadgeColorById((prev) => ({
                                    ...prev,
                                    [u.partyId]: colorKey,
                                  }));
                                  setVBadgeTagById((prev) => {
                                    const existing = prev[u.partyId];
                                    if (existing && existing.trim()) return prev;
                                    return { ...prev, [u.partyId]: preset.defaultTag };
                                  });
                                }}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                                  isSelected
                                    ? `${preset.previewRingClass} ring-2`
                                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                                }`}
                              >
                                <PartyVLogoGlyph color={colorKey} sizePx={15} />
                                <span>{preset.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {(() => {
                          const activeDraftColor =
                            vBadgeColorById[u.partyId] ??
                            u.verifiedBadge?.color ??
                            "black";
                          const draftTag =
                            vBadgeTagById[u.partyId] ??
                            u.verifiedBadge?.tag ??
                            PARTY_V_BADGE_PRESETS[activeDraftColor].defaultTag;
                          return (
                            <>
                              <input
                                type="text"
                                maxLength={18}
                                value={draftTag}
                                onChange={(e) =>
                                  setVBadgeTagById((prev) => ({
                                    ...prev,
                                    [u.partyId]: e.target.value,
                                  }))
                                }
                                placeholder="Tag label (e.g. Verified, VIP)"
                                className="h-7 min-w-[130px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={busyKey === `vbadge:${u.partyId}`}
                                onClick={() => {
                                  void runAction(`vbadge:${u.partyId}`, async () => {
                                    const res = await platformAdminSetVerifiedBadge(
                                      {
                                        partyId: u.partyId,
                                        color: activeDraftColor,
                                        tag: draftTag,
                                      },
                                      sessionToken
                                    );
                                    return res.message;
                                  });
                                }}
                                className="inline-flex h-7 items-center gap-1 rounded-lg bg-slate-900 px-2.5 text-[10px] font-extrabold text-white hover:bg-slate-800 disabled:opacity-50"
                              >
                                <PartyVLogoGlyph color={activeDraftColor} sizePx={13} />
                                <span>{u.verifiedBadge ? "Update V" : "Activate V"}</span>
                              </button>
                              {u.verifiedBadge && (
                                <button
                                  type="button"
                                  disabled={busyKey === `vbadge:${u.partyId}`}
                                  onClick={() => {
                                    void runAction(`vbadge:${u.partyId}`, async () => {
                                      const res = await platformAdminSetVerifiedBadge(
                                        { partyId: u.partyId, color: null },
                                        sessionToken
                                      );
                                      return res.message;
                                    });
                                  }}
                                  className="inline-flex h-7 items-center rounded-lg border border-rose-200 bg-rose-50 px-2 text-[10px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                >
                                  Remove
                                </button>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Admin Level Promotion Control */}
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                        <Trophy className="h-3.5 w-3.5 text-amber-600" />
                        <span>Promote Level (1–120):</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[10, 25, 50, 75, 100].map((presetLv) => (
                          <button
                            key={presetLv}
                            type="button"
                            disabled={busyKey === `lvl:${u.partyId}`}
                            onClick={() => {
                              setLevelDraftById((prev) => ({
                                ...prev,
                                [u.partyId]: String(presetLv),
                              }));
                              void runAction(`lvl:${u.partyId}`, async () => {
                                const res = await platformAdminSetUserLevel(
                                  { partyId: u.partyId, level: presetLv },
                                  sessionToken
                                );
                                return res.message;
                              });
                            }}
                            className={`rounded-lg border px-2 py-1 font-mono-tabular text-[10px] font-extrabold transition ${
                              u.level === presetLv
                                ? "border-slate-900 bg-slate-900 text-white"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                            }`}
                          >
                            Lv.{presetLv}
                          </button>
                        ))}
                        <input
                          type="number"
                          min={1}
                          max={120}
                          value={levelDraftById[u.partyId] ?? String(u.level)}
                          onChange={(e) =>
                            setLevelDraftById((prev) => ({
                              ...prev,
                              [u.partyId]: e.target.value,
                            }))
                          }
                          className="h-7 w-16 rounded-lg border border-slate-200 bg-white px-2 text-center font-mono-tabular text-xs font-extrabold text-slate-900 focus:border-rose-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={busyKey === `lvl:${u.partyId}`}
                          onClick={() => {
                            const targetLv = Number(levelDraftById[u.partyId] ?? u.level);
                            if (!Number.isFinite(targetLv) || targetLv < 1 || targetLv > 120) {
                              onToast("Enter a level between 1 and 120.");
                              return;
                            }
                            void runAction(`lvl:${u.partyId}`, async () => {
                              const res = await platformAdminSetUserLevel(
                                { partyId: u.partyId, level: targetLv },
                                sessionToken
                              );
                              return res.message;
                            });
                          }}
                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-[10px] font-black text-white hover:bg-rose-700 disabled:opacity-50"
                        >
                          Set Level
                        </button>
                      </div>
                    </div>

                    {!targetIsOfficial && (
                      <div className="mt-3 space-y-2 border-t border-slate-100 pt-2.5">
                        <input
                          type="text"
                          value={banReasonById[u.partyId] || ""}
                          onChange={(e) =>
                            setBanReasonById((prev) => ({
                              ...prev,
                              [u.partyId]: e.target.value,
                            }))
                          }
                          placeholder="Reason for suspension / ban (required for Suspend)..."
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-900 placeholder:text-slate-400"
                        />
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={busyKey === `mic:${u.partyId}`}
                            onClick={() =>
                              void runAction(`mic:${u.partyId}`, async () => {
                                const res = await platformAdminMicBanUser(
                                  {
                                    partyId: u.partyId,
                                    duration: isMicBanned ? "unban" : "24h",
                                    reason: reasonText || "Mic ban by Platform Admin",
                                  },
                                  sessionToken
                                );
                                return res.message;
                              })
                            }
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                              isMicBanned
                                ? "bg-emerald-600 text-white"
                                : "bg-purple-600 text-white hover:bg-purple-700"
                            }`}
                          >
                            <MicOff className="h-3 w-3" />
                            <span>{isMicBanned ? "Unban Mic" : "Mic Ban 24h"}</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyKey === `mute:${u.partyId}`}
                            onClick={() =>
                              void runAction(`mute:${u.partyId}`, async () => {
                                const res = await platformAdminMuteUser(
                                  {
                                    partyId: u.partyId,
                                    duration: isMuted ? "unmute" : "24h",
                                    reason: reasonText || "Comment ban by Platform Admin",
                                  },
                                  sessionToken
                                );
                                return res.message;
                              })
                            }
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                              isMuted
                                ? "bg-emerald-600 text-white"
                                : "bg-amber-600 text-white hover:bg-amber-700"
                            }`}
                          >
                            <MessageSquareOff className="h-3 w-3" />
                            <span>{isMuted ? "Unmute Chat" : "Chat Ban 24h"}</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyKey === `ban:${u.partyId}`}
                            onClick={() => {
                              if (!isBanned && reasonText.length < 3) {
                                onToast("Enter a reason (min 3 characters) above first.");
                                return;
                              }
                              void runAction(`ban:${u.partyId}`, async () => {
                                const res = await platformAdminBanUser(
                                  {
                                    partyId: u.partyId,
                                    duration: isBanned ? "unban" : "24h",
                                    reason: isBanned ? undefined : reasonText,
                                  },
                                  sessionToken
                                );
                                return res.message;
                              });
                            }}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                              isBanned
                                ? "bg-emerald-600 text-white"
                                : "bg-rose-600 text-white hover:bg-rose-700"
                            }`}
                          >
                            <Ban className="h-3 w-3" />
                            <span>{isBanned ? "Unban Account" : "Suspend 24h"}</span>
                          </button>

                          {normalizePartyIdInput(u.partyId) !== normalizePartyIdInput(profile.partyId) && (
                            deleteConfirmId === u.partyId ? (
                              <div className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-0.5">
                                <span className="text-[10px] font-extrabold text-rose-700">
                                  Delete forever?
                                </span>
                                <button
                                  type="button"
                                  disabled={busyKey === `del:${u.partyId}`}
                                  onClick={() =>
                                    void runAction(`del:${u.partyId}`, async () => {
                                      const res = await platformAdminDeleteUser(
                                        u.partyId,
                                        sessionToken
                                      );
                                      setDeleteConfirmId("");
                                      return res.message;
                                    })
                                  }
                                  className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white hover:bg-rose-700 disabled:opacity-50"
                                >
                                  {busyKey === `del:${u.partyId}` ? "Deleting..." : "Confirm"}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey === `del:${u.partyId}`}
                                  onClick={() => setDeleteConfirmId("")}
                                  className="rounded bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700 hover:bg-slate-300"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(u.partyId)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Delete Account</span>
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : tab === "rooms" ? (
            <div className="space-y-2.5">
              {activeRooms.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">
                  No active Party Rooms right now.
                </p>
              ) : (
                activeRooms.map((rm) => (
                  <div
                    key={rm.roomId}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <PartyAvatar dp={rm.hostDp} name={rm.hostName} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-slate-900">{rm.title}</p>
                        <p className="font-mono-tabular text-[11px] text-slate-500">
                          {rm.roomId} · Host {rm.hostName} ({rm.hostPartyId}) · {rm.viewerCount}{" "}
                          viewers
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyKey === `close:${rm.roomId}`}
                      onClick={() =>
                        void runAction(`close:${rm.roomId}`, async () => {
                          const res = await platformAdminCloseRoom(
                            { roomId: rm.roomId },
                            sessionToken
                          );
                          return res.message;
                        })
                      }
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-rose-700"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Close Room</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : tab === "reports" ? (
            <div className="space-y-3">
              {reports.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">
                  No user/comment reports submitted yet.
                </p>
              ) : (
                reports.slice(0, 40).map((rpt) => (
                  <div
                    key={rpt.id}
                    className="rounded-2xl border border-slate-200 bg-white p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800 uppercase">
                          {rpt.reportType}
                        </span>
                        <span className="text-xs font-extrabold text-slate-900">
                          Target: {rpt.targetName} ({rpt.targetPartyId})
                        </span>
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                          rpt.status === "pending"
                            ? "bg-orange-600 text-white"
                            : "bg-emerald-600 text-white"
                        }`}
                      >
                        {rpt.status}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600">
                      Reason: <strong className="text-slate-900">{rpt.reason}</strong>
                      {rpt.evidenceCommentText ? ` · Comment: "${rpt.evidenceCommentText}"` : ""}
                    </p>
                    {rpt.status === "pending" ? (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {(
                          [
                            { action: "mic_ban", label: "Mic Ban 24h", cls: "bg-purple-600 text-white" },
                            { action: "comment_ban", label: "Chat Ban 24h", cls: "bg-amber-600 text-white" },
                            { action: "account_suspend", label: "Suspend 24h", cls: "bg-rose-600 text-white" },
                            { action: "dismiss", label: "Dismiss", cls: "bg-slate-200 text-slate-700" },
                          ] as Array<{
                            action: PartyReportPenaltyType | "dismiss";
                            label: string;
                            cls: string;
                          }>
                        ).map((opt) => (
                          <button
                            key={opt.action}
                            type="button"
                            disabled={busyKey === `rpt:${rpt.id}`}
                            onClick={() =>
                              void runAction(`rpt:${rpt.id}`, async () => {
                                const res = await platformAdminActOnReport(
                                  {
                                    reportId: rpt.id,
                                    actionType: opt.action,
                                    duration: "24h",
                                    reason: rpt.reason,
                                  },
                                  sessionToken
                                );
                                return res.message;
                              })
                            }
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${opt.cls}`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1.5 flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Resolved ({rpt.adminPenaltyType || "dismissed"})</span>
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : tab === "broadcast" ? (
            <div className="space-y-3">
              <input
                type="text"
                value={sysTitle}
                onChange={(e) => setSysTitle(e.target.value)}
                maxLength={80}
                placeholder="System broadcast title..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900"
              />
              <select
                value={sysPriority}
                onChange={(e) =>
                  setSysPriority(e.target.value as "normal" | "important" | "urgent")
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900"
              >
                <option value="normal">Normal Notice</option>
                <option value="important">Important Announcement</option>
                <option value="urgent">Urgent Alert</option>
              </select>
              <textarea
                rows={3}
                value={sysBody}
                onChange={(e) => setSysBody(e.target.value)}
                maxLength={600}
                placeholder="Write a global TEAM PARTY announcement..."
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-900 placeholder:text-slate-400"
              />
              <button
                type="button"
                disabled={busyKey === "sysmsg" || sysBody.trim().length < 3}
                onClick={() =>
                  void runAction("sysmsg", async () => {
                    const res = await platformAdminSendSystemMessage(
                      {
                        title: sysTitle.trim() || "TEAM PARTY Announcement",
                        message: sysBody.trim(),
                        priority: sysPriority,
                      },
                      sessionToken
                    );
                    setSysBody("");
                    return res.message;
                  })
                }
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-rose-600 text-xs font-black text-white hover:bg-rose-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span>Send Global System Message</span>
              </button>

              {systemMessages.length > 0 && (
                <div className="space-y-2 pt-2">
                  {systemMessages.slice(0, 6).map((sm) => (
                    <div
                      key={sm.id}
                      className="rounded-xl border border-slate-200 bg-white p-2.5 text-xs"
                    >
                      <p className="font-extrabold text-slate-900">{sm.title}</p>
                      <p className="mt-0.5 text-slate-600">{sm.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-600">
                Add or remove Platform Admins here (or from Admin Portal). Official ID{" "}
                <strong className="text-slate-900">{OFFICIAL_PLATFORM_ADMIN_ID}</strong> is
                permanently built-in.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newAdminId}
                  onChange={(e) => setNewAdminId(e.target.value)}
                  placeholder="Enter Party ID (e.g. 501002 or TP-501002)..."
                  className="h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400"
                />
                <button
                  type="button"
                  disabled={busyKey === "platadmin" || !newAdminId.trim()}
                  onClick={() =>
                    void runAction("platadmin", async () => {
                      const clean = normalizePartyIdInput(newAdminId);
                      const res = await platformAdminUpdatePlatformAdmins(
                        { partyId: clean, action: "add" },
                        sessionToken
                      );
                      setNewAdminId("");
                      return res.message;
                    })
                  }
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-black text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Add Admin</span>
                </button>
              </div>
              <div className="space-y-2">
                {platformAdminIds.map((pid) => {
                  const matched = users.find((u) => normalizePartyIdInput(u.partyId) === pid);
                  const official = isOfficialPlatformId(pid);
                  return (
                    <div
                      key={pid}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <PartyAvatar
                          dp={matched?.dp || "avatar:champagne-crown"}
                          name={matched?.name || pid}
                          size="sm"
                        />
                        <div>
                          <p className="text-xs font-extrabold text-slate-900">
                            {matched?.name || pid}
                          </p>
                          <p className="font-mono-tabular text-[11px] font-bold text-slate-500">
                            {pid} {official ? "· Official Built-In (Locked)" : "· Platform Admin"}
                          </p>
                        </div>
                      </div>
                      {!official && (
                        <button
                          type="button"
                          onClick={() =>
                            void runAction(`rem:${pid}`, async () => {
                              const res = await platformAdminUpdatePlatformAdmins(
                                { partyId: pid, action: "remove" },
                                sessionToken
                              );
                              return res.message;
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 6: WALLET, VIRTUAL CURRENCY SERVICES & WITHDRAWALS */}
          {tab === "wallet" && (
            <div className="space-y-4">
              {/* Pending UTR Recharge Approvals Desk */}
              <div className="rounded-2xl border border-emerald-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-900">
                      UTR Coin Recharge Approvals (
                      {rechargeOrders.filter((o) => o.status === "PENDING").length} Pending)
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Verify WhatsApp / UPI UTR payments below to credit Udan Coins immediately and notify the user.
                    </p>
                  </div>
                </div>

                {rechargeOrders.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-500">
                    No UTR recharge orders submitted yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {rechargeOrders.slice(0, 20).map((ord) => (
                      <div
                        key={ord.orderId}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-extrabold text-slate-900">
                                {ord.userName} ({ord.partyId})
                              </span>
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase ${
                                  ord.status === "APPROVED"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : ord.status === "REJECTED"
                                      ? "bg-rose-100 text-rose-800"
                                      : "bg-amber-100 text-amber-800"
                                }`}
                              >
                                {ord.status}
                              </span>
                            </div>
                            <p className="font-mono-tabular mt-0.5 text-xs font-extrabold text-amber-700">
                              +{ord.coins.toLocaleString("en-IN")} Coins ({ord.packTitle} · ₹
                              {ord.amountInr.toLocaleString("en-IN")})
                            </p>
                            <p className="text-[11px] text-slate-600">
                              UTR / Ref: <strong className="font-mono-tabular text-slate-900">{ord.utrRef}</strong>
                              {ord.paymentNote ? ` · ${ord.paymentNote}` : ""}
                            </p>
                          </div>
                          <span className="font-mono-tabular text-[10px] font-bold text-slate-400">
                            {ord.orderId}
                          </span>
                        </div>

                        {ord.status === "PENDING" ? (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <input
                              type="text"
                              value={rechargeNoteById[ord.orderId] || ""}
                              onChange={(e) =>
                                setRechargeNoteById((prev) => ({
                                  ...prev,
                                  [ord.orderId]: e.target.value,
                                }))
                              }
                              placeholder="Optional Admin note / receipt comment"
                              className="h-9 min-w-[180px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                            />
                            <button
                              type="button"
                              disabled={busyKey === `rch:${ord.orderId}`}
                              onClick={() =>
                                void runAction(`rch:${ord.orderId}`, async () => {
                                  const res = await platformAdminActOnRechargeOrder(
                                    {
                                      orderId: ord.orderId,
                                      status: "APPROVED",
                                      adminNote: rechargeNoteById[ord.orderId]?.trim() || undefined,
                                    },
                                    sessionToken
                                  );
                                  void updateRechargeOrderInFirestore(res.order).catch(() => {});
                                  return res.message;
                                })
                              }
                              className="h-9 rounded-lg bg-emerald-600 px-3 text-[11px] font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              Approve &amp; Credit
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === `rch:${ord.orderId}`}
                              onClick={() =>
                                void runAction(`rch:${ord.orderId}`, async () => {
                                  const res = await platformAdminActOnRechargeOrder(
                                    {
                                      orderId: ord.orderId,
                                      status: "REJECTED",
                                      adminNote:
                                        rechargeNoteById[ord.orderId]?.trim() ||
                                        "UTR not matched on WhatsApp Desk",
                                    },
                                    sessionToken
                                  );
                                  void updateRechargeOrderInFirestore(res.order).catch(() => {});
                                  return res.message;
                                })
                              }
                              className="h-9 rounded-lg bg-rose-600 px-3 text-[11px] font-extrabold text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          ord.adminNote && (
                            <p className="text-[10px] text-slate-500">{ord.adminNote}</p>
                          )
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Public Service Toggles */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-900">
                      Live Monetization &amp; Game Service Controls
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      All services are active for public users. Pause any switch below anytime for maintenance.
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {(
                    [
                      {
                        key: "walletServiceEnabled",
                        title: `Wallet & ${PARTY_WALLET_CONFIG.diamondName} Withdrawal`,
                        desc: "Allow public users to recharge Udan Coins via WhatsApp & submit Monday/Wednesday withdrawals.",
                      },
                      {
                        key: "giftingServiceEnabled",
                        title: "Full-Screen Live Room Gifting",
                        desc: "Allow public users to send full-screen animated gifts in live party rooms.",
                      },
                      {
                        key: "gameWalletServiceEnabled",
                        title: `Wallet Coin Games (3D Slot & Paid Ludo)`,
                        desc: "Allow public users to play Slot & paid Ludo stakes using Wallet Udan Coins.",
                      },
                    ] as const
                  ).map((item) => {
                    const enabled = Boolean(serviceSettings[item.key]);
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-xs font-extrabold text-slate-900">{item.title}</p>
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase ${
                                enabled
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {enabled ? <Unlock className="h-2.5 w-2.5" /> : <Lock className="h-2.5 w-2.5" />}
                              <span>{enabled ? "Live (Public)" : "Paused · Admin Trial"}</span>
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500">{item.desc}</p>
                        </div>
                        <button
                          type="button"
                          disabled={busyKey === `svc:${item.key}`}
                          onClick={() =>
                            void runAction(`svc:${item.key}`, async () => {
                              const res = await platformAdminUpdateServices(
                                { [item.key]: !enabled },
                                sessionToken
                              );
                              setServiceSettings(res.serviceSettings);
                              return res.message;
                            })
                          }
                          className={`h-9 shrink-0 rounded-xl px-3.5 text-xs font-extrabold text-white transition-colors disabled:opacity-50 ${
                            enabled
                              ? "bg-rose-600 hover:bg-rose-700"
                              : "bg-emerald-600 hover:bg-emerald-700"
                          }`}
                        >
                          {enabled ? "Turn OFF" : "Turn ON"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Coin & Diamond INR Pricing + Agent Program Toggle */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-900">
                      Coin Pack Rate, Diamond Payout Rate &amp; Agent Program
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Preset: 1,000 {PARTY_WALLET_CONFIG.coinName} = ₹{currencyConfig.coinInrPer1000} · 1,000 {PARTY_WALLET_CONFIG.diamondName} = ₹{currencyConfig.diamondInrPer1000}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyKey === "currency:agent"}
                    onClick={() =>
                      void runAction("currency:agent", async () => {
                        const res = await platformAdminUpdateCurrency(
                          { agentProgramEnabled: !currencyConfig.agentProgramEnabled },
                          sessionToken
                        );
                        setCurrencyConfig(res.currencyConfig);
                        return res.message;
                      })
                    }
                    className={`h-9 rounded-xl px-3.5 text-xs font-extrabold text-white transition-colors disabled:opacity-50 ${
                      currencyConfig.agentProgramEnabled
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-indigo-600 hover:bg-indigo-700"
                    }`}
                  >
                    {currencyConfig.agentProgramEnabled
                      ? "Agent Program: ON (Turn OFF)"
                      : "Agent Program: Paused (Turn ON)"}
                  </button>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3">
                  <label className="block">
                    <span className="text-[10px] font-bold text-amber-700 uppercase">
                      ₹ per 1,000 Coins
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={100000}
                      value={coinInrDraft}
                      onChange={(e) => setCoinInrDraft(e.target.value)}
                      className="font-mono-tabular mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-bold text-rose-700 uppercase">
                      ₹ per 1,000 Diamonds
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={100000}
                      value={diamondInrDraft}
                      onChange={(e) => setDiamondInrDraft(e.target.value)}
                      className="font-mono-tabular mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900"
                    />
                  </label>
                  <div className="flex items-end">
                    <button
                      type="button"
                      disabled={busyKey === "currency:rates"}
                      onClick={() =>
                        void runAction("currency:rates", async () => {
                          const res = await platformAdminUpdateCurrency(
                            {
                              coinInrPer1000: Math.max(1, Number(coinInrDraft || 100)),
                              diamondInrPer1000: Math.max(1, Number(diamondInrDraft || 75)),
                            },
                            sessionToken
                          );
                          setCurrencyConfig(res.currencyConfig);
                          return res.message;
                        })
                      }
                      className="h-10 w-full rounded-xl bg-slate-900 px-3 text-xs font-extrabold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      Save Rates
                    </button>
                  </div>
                </div>
              </div>

              {/* Platform Profit & Revenue Split Ledger */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-900">
                      Platform Profit &amp; Revenue Split Ledger
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      75% Host Diamonds · 4%/6%/8%/10% Connected Agent · Remaining Platform Profit
                    </p>
                  </div>
                  <span className="text-[11px] font-bold text-slate-500">
                    Mon &amp; Wed (IST) Withdrawals
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5">
                    <p className="text-[10px] font-extrabold text-amber-800 uppercase">Total Gifted</p>
                    <p className="font-mono-tabular mt-0.5 text-sm font-black text-slate-950">
                      {profitSummary.totalCoinsGifted.toLocaleString("en-IN")} Coins
                    </p>
                  </div>
                  <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-2.5">
                    <p className="text-[10px] font-extrabold text-rose-700 uppercase">Host 75% Share</p>
                    <p className="font-mono-tabular mt-0.5 text-sm font-black text-slate-950">
                      {profitSummary.totalHostDiamondsCredited.toLocaleString("en-IN")} Dia
                    </p>
                  </div>
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-2.5">
                    <p className="text-[10px] font-extrabold text-indigo-700 uppercase">Agent Payouts</p>
                    <p className="font-mono-tabular mt-0.5 text-sm font-black text-slate-950">
                      {profitSummary.totalAgentCommissionDiamonds.toLocaleString("en-IN")} Dia
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5">
                    <p className="text-[10px] font-extrabold text-emerald-700 uppercase">Platform Profit</p>
                    <p className="font-mono-tabular mt-0.5 text-sm font-black text-emerald-950">
                      {profitSummary.totalPlatformProfitCoins.toLocaleString("en-IN")} Coins
                    </p>
                  </div>
                </div>

                {profitSummary.entries.length > 0 && (
                  <div className="max-h-40 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-1.5">
                    {profitSummary.entries.slice(0, 12).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-2 py-1.5 text-[11px]"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-slate-900">
                            {entry.giftName} · {entry.senderName} → {entry.recipientName}
                          </p>
                          <p className="font-mono-tabular text-[10px] text-slate-500">
                            Host +{entry.hostDiamonds.toLocaleString("en-IN")} Dia · Agent +
                            {entry.agentCommissionDiamonds.toLocaleString("en-IN")} Dia
                          </p>
                        </div>
                        <span className="font-mono-tabular shrink-0 font-black text-emerald-700">
                          +{entry.platformProfitCoins.toLocaleString("en-IN")} Profit
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Agent Manager (Fixed 4% creation start + Rolling Last 15 Days Auto-Upgrade) */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">
                    Agent Tiers &amp; Host-Agent Binding
                  </h4>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    New agencies start fixed at <strong>4% (Lv.1)</strong> and auto-upgrade live on rolling last 15 days host income: 50K Dia → 6% · 150K → 8% · 400K → 10% (Platform keeps 15%–21% net profit).
                  </p>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={agentTargetId}
                    onChange={(e) => setAgentTargetId(e.target.value)}
                    placeholder="User Party ID (e.g. TP-501002)"
                    className="font-mono-tabular h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900"
                  />
                  <select
                    value={agentLevelDraft}
                    onChange={(e) => setAgentLevelDraft(e.target.value)}
                    className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900"
                  >
                    <option value="0">Remove Agent (0%)</option>
                    <option value="1">Create Agency · Fixed 4% (Lv.1)</option>
                    <option value="2">Lv.2 (6% · 50K+ / 15d)</option>
                    <option value="3">Lv.3 (8% · 150K+ / 15d)</option>
                    <option value="4">Lv.4 (10% · 400K+ / 15d)</option>
                  </select>
                  <button
                    type="button"
                    disabled={busyKey === "agent:tier" || !agentTargetId.trim()}
                    onClick={() =>
                      void runAction("agent:tier", async () => {
                        const res = await platformAdminSetAgent(
                          {
                            partyId: normalizePartyIdInput(agentTargetId),
                            agentLevel: Math.max(0, Math.min(4, Number(agentLevelDraft || 0))),
                          },
                          sessionToken
                        );
                        setAgentTargetId("");
                        return res.message;
                      })
                    }
                    className="h-10 rounded-xl bg-indigo-600 px-3 text-xs font-extrabold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    Update Agent Tier
                  </button>
                </div>

                <div className="grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={bindHostId}
                    onChange={(e) => setBindHostId(e.target.value)}
                    placeholder="Host Party ID"
                    className="font-mono-tabular h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900"
                  />
                  <input
                    type="text"
                    value={bindAgentId}
                    onChange={(e) => setBindAgentId(e.target.value)}
                    placeholder="Agent ID (blank to unbind)"
                    className="font-mono-tabular h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900"
                  />
                  <button
                    type="button"
                    disabled={busyKey === "agent:bind" || !bindHostId.trim()}
                    onClick={() =>
                      void runAction("agent:bind", async () => {
                        const res = await platformAdminSetAgent(
                          {
                            hostPartyId: normalizePartyIdInput(bindHostId),
                            agentPartyId: bindAgentId.trim()
                              ? normalizePartyIdInput(bindAgentId)
                              : "",
                          },
                          sessionToken
                        );
                        setBindHostId("");
                        setBindAgentId("");
                        return res.message;
                      })
                    }
                    className="h-10 rounded-xl bg-slate-900 px-3 text-xs font-extrabold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    Bind / Unbind Host
                  </button>
                </div>

                {users.some((u) => (u.agentLevel || 0) >= 1) && (
                  <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                    {users
                      .filter((u) => (u.agentLevel || 0) >= 1)
                      .map((ag) => {
                        const code =
                          ag.agentCode ||
                          `AG-${String(ag.partyId || "").replace(/[^0-9]/g, "")}`;
                        return (
                          <button
                            key={ag.partyId}
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(code);
                              onToast(`Copied Agent Code: ${code}`);
                            }}
                            title="Tap to copy Agent Code"
                            className="font-mono-tabular rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 font-bold text-indigo-900 hover:bg-indigo-100"
                          >
                            {ag.name} ({ag.partyId}) · {code} · Lv.{ag.agentLevel} (
                            {Math.round((ag.agentCommissionPct || 0) * 100)}%)
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>

              {/* Fast Admin Quick-Credit & Balance Adjustment */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-900">
                      Fast Admin Quick-Credit by Party ID
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Tap a preset pack or enter custom Coins / Diamonds to credit any user ID instantly.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[1000, 5000, 15000, 50000, 150000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setWalletCoinsDelta(String(preset));
                          setWalletDiamondsDelta("0");
                          if (!walletAdjustNote) setWalletAdjustNote("WhatsApp Recharge Credit");
                        }}
                        className={`rounded-lg border px-2 py-1 font-mono-tabular text-[10px] font-extrabold transition-colors ${
                          Number(walletCoinsDelta) === preset
                            ? "border-amber-500 bg-amber-100 text-amber-950"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        +{preset >= 1000 ? `${preset / 1000}K` : preset}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-4">
                  <label className="block">
                    <span className="text-[10px] font-bold text-slate-500 uppercase">Target Party ID</span>
                    <input
                      type="text"
                      value={walletTargetId}
                      onChange={(e) => setWalletTargetId(e.target.value)}
                      placeholder="TP-501001"
                      className="font-mono-tabular mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-bold text-amber-700 uppercase">Coins (+/-)</span>
                    <input
                      type="number"
                      value={walletCoinsDelta}
                      onChange={(e) => setWalletCoinsDelta(e.target.value)}
                      className="font-mono-tabular mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-bold text-rose-700 uppercase">Diamonds (+/-)</span>
                    <input
                      type="number"
                      value={walletDiamondsDelta}
                      onChange={(e) => setWalletDiamondsDelta(e.target.value)}
                      className="font-mono-tabular mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-bold text-slate-500 uppercase">Note</span>
                    <input
                      type="text"
                      value={walletAdjustNote}
                      onChange={(e) => setWalletAdjustNote(e.target.value)}
                      placeholder="WhatsApp Recharge / Bonus"
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-500">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-amber-800">
                      <Coins className="h-3.5 w-3.5 text-amber-500" />
                      Your Coins: {Math.round(profile.walletCoins || 0).toLocaleString("en-IN")}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-rose-800">
                      <Gem className="h-3.5 w-3.5 text-rose-500" />
                      Your Diamonds: {Math.round(profile.withdrawalDiamonds || 0).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={busyKey === "wallet:adjust" || !walletTargetId.trim()}
                    onClick={() =>
                      void runAction("wallet:adjust", async () => {
                        const res = await platformAdminAdjustWallet(
                          {
                            partyId: normalizePartyIdInput(walletTargetId),
                            coinsDelta: Math.round(Number(walletCoinsDelta || 0)) || 0,
                            diamondsDelta: Math.round(Number(walletDiamondsDelta || 0)) || 0,
                            note: walletAdjustNote.trim() || undefined,
                          },
                          sessionToken
                        );
                        return res.message;
                      })
                    }
                    className="h-10 rounded-xl bg-slate-900 px-4 text-xs font-extrabold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    Apply Quick-Credit
                  </button>
                </div>
              </div>

              {/* Host Diamond Withdrawal Payout Desk */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-900">
                      {PARTY_WALLET_CONFIG.diamondName} Payout Desk ({withdrawalRequests.length})
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Mon &amp; Wed IST payout queue. Enter Bank/UPI Payout Reference before marking Paid.
                    </p>
                  </div>
                  <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-extrabold">
                    <button
                      type="button"
                      onClick={() => setWdFilter("pending")}
                      className={`rounded-lg px-2.5 py-1 transition-colors ${
                        wdFilter === "pending"
                          ? "bg-slate-900 text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Pending ({withdrawalRequests.filter((w) => w.status === "PENDING" || w.status === "APPROVED").length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setWdFilter("all")}
                      className={`rounded-lg px-2.5 py-1 transition-colors ${
                        wdFilter === "all"
                          ? "bg-slate-900 text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      All ({withdrawalRequests.length})
                    </button>
                  </div>
                </div>

                {(() => {
                  const visibleRequests =
                    wdFilter === "pending"
                      ? withdrawalRequests.filter(
                          (w) => w.status === "PENDING" || w.status === "APPROVED"
                        )
                      : withdrawalRequests;
                  if (visibleRequests.length === 0) {
                    return (
                      <p className="py-6 text-center text-xs text-slate-500">
                        {wdFilter === "pending"
                          ? "No pending Host withdrawals in queue."
                          : "No withdrawal requests submitted yet."}
                      </p>
                    );
                  }
                  return (
                    <div className="space-y-2">
                      {visibleRequests.map((req) => (
                        <div
                          key={req.requestId}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-extrabold text-slate-900">
                                  {req.userName} ({req.partyId})
                                </span>
                                <span
                                  className={`rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase ${
                                    req.status === "PAID"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : req.status === "APPROVED"
                                        ? "bg-sky-100 text-sky-800"
                                        : req.status === "REJECTED"
                                          ? "bg-rose-100 text-rose-800"
                                          : "bg-amber-100 text-amber-800"
                                  }`}
                                >
                                  {req.status}
                                </span>
                              </div>
                              <p className="font-mono-tabular mt-0.5 text-xs font-extrabold text-[#E11D48]">
                                {req.diamonds.toLocaleString("en-IN")}{" "}
                                {PARTY_WALLET_CONFIG.diamondShortName} · {req.rateLabel}
                              </p>
                              <p className="text-[11px] font-semibold text-slate-700">
                                {req.payoutMethod}:{" "}
                                <span className="font-mono-tabular">{req.payoutAccount}</span>
                              </p>
                              {req.payoutRef && (
                                <p className="font-mono-tabular text-[10px] font-bold text-emerald-700">
                                  Payout UTR / Ref: {req.payoutRef}
                                </p>
                              )}
                            </div>
                            <span className="font-mono-tabular text-[10px] font-bold text-slate-400">
                              {req.requestId}
                            </span>
                          </div>

                          {req.status === "PENDING" || req.status === "APPROVED" ? (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              <input
                                type="text"
                                value={wdPayoutRefById[req.requestId] || ""}
                                onChange={(e) =>
                                  setWdPayoutRefById((prev) => ({
                                    ...prev,
                                    [req.requestId]: e.target.value,
                                  }))
                                }
                                placeholder="Payout UTR / Bank Ref (for Mark Paid)"
                                className="font-mono-tabular h-9 min-w-[180px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                              />
                              {req.status === "PENDING" && (
                                <button
                                  type="button"
                                  disabled={busyKey === `wd:${req.requestId}`}
                                  onClick={() =>
                                    void runAction(`wd:${req.requestId}`, async () => {
                                      const res = await platformAdminActOnWithdrawal(
                                        {
                                          requestId: req.requestId,
                                          status: "APPROVED",
                                          payoutRef:
                                            wdPayoutRefById[req.requestId]?.trim() || undefined,
                                        },
                                        sessionToken
                                      );
                                      void updateWithdrawalInFirestore(res.request).catch(() => {});
                                      return res.message;
                                    })
                                  }
                                  className="h-9 rounded-lg bg-sky-600 px-2.5 text-[11px] font-bold text-white hover:bg-sky-700"
                                >
                                  Approve
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busyKey === `wd:${req.requestId}`}
                                onClick={() =>
                                  void runAction(`wd:${req.requestId}`, async () => {
                                    const res = await platformAdminActOnWithdrawal(
                                      {
                                        requestId: req.requestId,
                                        status: "PAID",
                                        payoutRef:
                                          wdPayoutRefById[req.requestId]?.trim() || undefined,
                                      },
                                      sessionToken
                                    );
                                    void updateWithdrawalInFirestore(res.request).catch(() => {});
                                    return res.message;
                                  })
                                }
                                className="h-9 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                              >
                                Mark Paid
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `wd:${req.requestId}`}
                                onClick={() =>
                                  void runAction(`wd:${req.requestId}`, async () => {
                                    const res = await platformAdminActOnWithdrawal(
                                      {
                                        requestId: req.requestId,
                                        status: "REJECTED",
                                        adminNote:
                                          wdPayoutRefById[req.requestId]?.trim() ||
                                          "Returned to Host wallet",
                                      },
                                      sessionToken
                                    );
                                    void updateWithdrawalInFirestore(res.request).catch(() => {});
                                    return res.message;
                                  })
                                }
                                className="h-9 rounded-lg bg-rose-600 px-2.5 text-[11px] font-bold text-white hover:bg-rose-700"
                              >
                                Reject &amp; Refund
                              </button>
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
