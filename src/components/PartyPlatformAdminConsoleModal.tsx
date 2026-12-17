import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Ban,
  CheckCircle2,
  Crown,
  Flag,
  Megaphone,
  MessageSquareOff,
  MicOff,
  Power,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  platformAdminActOnReport,
  platformAdminBanUser,
  platformAdminCloseRoom,
  platformAdminDeleteUser,
  platformAdminFetchOverview,
  platformAdminMicBanUser,
  platformAdminMuteUser,
  platformAdminSendSystemMessage,
  platformAdminSetUserLevel,
  platformAdminUpdatePlatformAdmins,
} from "../lib/partyApi";
import {
  OFFICIAL_PLATFORM_ADMIN_ID,
  formatRemainingRestriction,
  getCountryMeta,
  isOfficialPlatformId,
  isTimeRestrictionActive,
  normalizePartyIdInput,
} from "../lib/partyEngine";
import type {
  PartyReportPenaltyType,
  PartyReportRecord,
  PartyRoomSummary,
  PartySystemMessage,
  PartyUserProfile,
} from "../types/party";
import { PartyAvatar, PartyLevelBadge } from "./PartyLevelBadge";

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
  const [tab, setTab] = useState<"users" | "rooms" | "reports" | "broadcast" | "admins">("users");
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [users, setUsers] = useState<PartyUserProfile[]>([]);
  const [activeRooms, setActiveRooms] = useState<PartyRoomSummary[]>([]);
  const [reports, setReports] = useState<PartyReportRecord[]>([]);
  const [systemMessages, setSystemMessages] = useState<PartySystemMessage[]>([]);
  const [platformAdminIds, setPlatformAdminIds] = useState<string[]>([OFFICIAL_PLATFORM_ADMIN_ID]);

  const [userSearch, setUserSearch] = useState("");
  const [banReasonById, setBanReasonById] = useState<Record<string, string>>({});
  const [levelDraftById, setLevelDraftById] = useState<Record<string, string>>({});
  const [deleteConfirmId, setDeleteConfirmId] = useState<string>("");
  const [sysTitle, setSysTitle] = useState("Official TEAM PARTY Notice");
  const [sysPriority, setSysPriority] = useState<"normal" | "important" | "urgent">("important");
  const [sysBody, setSysBody] = useState("");
  const [newAdminId, setNewAdminId] = useState("");

  const isOfficial = isOfficialPlatformId(profile.partyId);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await platformAdminFetchOverview(sessionToken);
      setUsers(res.users || []);
      setActiveRooms(res.activeRooms || []);
      setReports(res.reports || []);
      setSystemMessages(res.systemMessages || []);
      setPlatformAdminIds(res.platformAdminPartyIds || [OFFICIAL_PLATFORM_ADMIN_ID]);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not load Platform Admin data");
    } finally {
      setLoading(false);
    }
  }, [onToast, sessionToken]);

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
      className="fixed inset-0 z-[186] flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-4"
    >
      <motion.div
        initial={{ scale: 0.94, y: 14 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.94, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border-2 border-[#E2B257]/70 bg-gradient-to-b from-[#260D17] via-[#17070F] to-[#11050A] text-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E2B257]/30 bg-black/50 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#FDE047] to-[#C8923E] text-[#1E0B0E] shadow-md">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base font-extrabold text-white">
                  Platform Admin Powers Console
                </h3>
                <span className="rounded-md bg-[#FDE047] px-2 py-0.5 font-mono-tabular text-[10px] font-black text-[#1E0B0E]">
                  {profile.partyId}
                </span>
              </div>
              <p className="text-[11px] text-amber-100/80">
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
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-amber-200 hover:bg-white/15"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-amber-200 hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-white/10 bg-black/30 px-4 py-2">
          {(
            [
              { key: "users", label: `Users (${users.length})`, icon: Users },
              { key: "rooms", label: `Live Rooms (${activeRooms.length})`, icon: Power },
              {
                key: "reports",
                label: `Reports (${pendingReportsCount})`,
                icon: Flag,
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
                    ? "bg-gradient-to-r from-[#C8923E] to-[#E5B85C] text-[#1E0B0E]"
                    : "border border-white/12 bg-white/5 text-amber-100/85 hover:bg-white/10"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {loading && users.length === 0 ? (
            <div className="py-12 text-center text-xs text-amber-200/75">
              Loading platform moderation console...
            </div>
          ) : tab === "users" ? (
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-amber-200/60" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search Party ID, name, country..."
                  className="h-10 w-full rounded-xl border border-white/15 bg-black/45 pr-3 pl-10 text-xs text-white placeholder:text-white/45 focus:border-[#FDE047] focus:outline-none"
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
                        ? "border-[#FDE047]/65 bg-amber-950/35"
                        : "border-white/12 bg-white/[0.04]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <PartyAvatar dp={u.dp} name={u.name} level={u.level} size="sm" />
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-xs font-extrabold text-white">{u.name}</p>
                            <PartyLevelBadge xp={u.xp} size="xs" />
                            <span className="font-mono-tabular text-[11px] font-bold text-[#FDE047]">
                              {u.partyId}
                            </span>
                            {targetIsOfficial && (
                              <span className="rounded bg-[#FDE047] px-1.5 py-0.5 text-[9px] font-black text-[#1E0B0E]">
                                OFFICIAL 501001
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-amber-100/75">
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

                    {/* Admin Level Promotion Control (Works for any user including 501001) */}
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2B257]/25 bg-black/35 px-3 py-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-200">
                        <Trophy className="h-3.5 w-3.5 text-[#FDE047]" />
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
                                ? "border-[#FDE047] bg-[#FDE047] text-[#1E0B0E]"
                                : "border-white/15 bg-white/5 text-amber-100 hover:bg-white/15"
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
                          className="h-7 w-16 rounded-lg border border-white/20 bg-black/50 px-2 text-center font-mono-tabular text-xs font-extrabold text-white focus:border-[#FDE047] focus:outline-none"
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
                          className="rounded-lg bg-gradient-to-r from-[#C8923E] to-[#FDE047] px-2.5 py-1 text-[10px] font-black text-[#1E0B0E] hover:brightness-105 disabled:opacity-50"
                        >
                          Set Level
                        </button>
                      </div>
                    </div>

                    {!targetIsOfficial && (
                      <div className="mt-3 space-y-2 border-t border-white/10 pt-2.5">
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
                          className="w-full rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/40"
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
                                : "bg-purple-700 text-white hover:bg-purple-600"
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
                                : "bg-amber-600 text-white hover:bg-amber-500"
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
                                : "bg-rose-700 text-white hover:bg-rose-600"
                            }`}
                          >
                            <Ban className="h-3 w-3" />
                            <span>{isBanned ? "Unban Account" : "Suspend 24h"}</span>
                          </button>

                          {normalizePartyIdInput(u.partyId) !== normalizePartyIdInput(profile.partyId) && (
                            deleteConfirmId === u.partyId ? (
                              <div className="inline-flex items-center gap-1 rounded-lg border border-rose-400 bg-rose-950/60 px-2 py-0.5">
                                <span className="text-[10px] font-extrabold text-rose-200">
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
                                  className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white hover:bg-rose-500 disabled:opacity-50"
                                >
                                  {busyKey === `del:${u.partyId}` ? "Deleting..." : "Confirm"}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey === `del:${u.partyId}`}
                                  onClick={() => setDeleteConfirmId("")}
                                  className="rounded bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-white/25"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(u.partyId)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-400/50 bg-rose-900/60 px-2.5 py-1 text-[11px] font-bold text-rose-100 hover:bg-rose-700"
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
                <p className="py-10 text-center text-xs text-amber-200/70">
                  No active Party Rooms right now.
                </p>
              ) : (
                activeRooms.map((rm) => (
                  <div
                    key={rm.roomId}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-white/12 bg-white/[0.04] p-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <PartyAvatar dp={rm.hostDp} name={rm.hostName} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-white">{rm.title}</p>
                        <p className="font-mono-tabular text-[11px] text-amber-100/75">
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
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-rose-500"
                    >
                      <Power className="h-3.5 w-3.5" />
                      <span>Close Room</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : tab === "reports" ? (
            <div className="space-y-3">
              {reports.length === 0 ? (
                <p className="py-10 text-center text-xs text-amber-200/70">
                  No user/comment reports submitted yet.
                </p>
              ) : (
                reports.slice(0, 40).map((rpt) => (
                  <div
                    key={rpt.id}
                    className="rounded-2xl border border-white/12 bg-white/[0.04] p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-extrabold text-[#FDE047] uppercase">
                          {rpt.reportType}
                        </span>
                        <span className="text-xs font-extrabold text-white">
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
                    <p className="mt-1.5 text-xs text-amber-100/85">
                      Reason: <strong>{rpt.reason}</strong>
                      {rpt.evidenceCommentText ? ` · Comment: "${rpt.evidenceCommentText}"` : ""}
                    </p>
                    {rpt.status === "pending" ? (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {(
                          [
                            { action: "mic_ban", label: "Mic Ban 24h", cls: "bg-purple-700" },
                            { action: "comment_ban", label: "Chat Ban 24h", cls: "bg-amber-600" },
                            { action: "account_suspend", label: "Suspend 24h", cls: "bg-rose-700" },
                            { action: "dismiss", label: "Dismiss", cls: "bg-white/15" },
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
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold text-white ${opt.cls}`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1.5 flex items-center gap-1 text-[11px] font-bold text-emerald-300">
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
                className="h-10 w-full rounded-xl border border-white/15 bg-black/45 px-3 text-xs font-bold text-white"
              />
              <select
                value={sysPriority}
                onChange={(e) =>
                  setSysPriority(e.target.value as "normal" | "important" | "urgent")
                }
                className="h-10 w-full rounded-xl border border-white/15 bg-black/45 px-3 text-xs font-bold text-white"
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
                className="w-full rounded-xl border border-white/15 bg-black/45 p-3 text-xs text-white placeholder:text-white/40"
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
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C8923E] to-[#E5B85C] text-xs font-black text-[#1E0B0E] disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span>Send Global System Message</span>
              </button>

              {systemMessages.length > 0 && (
                <div className="space-y-2 pt-2">
                  {systemMessages.slice(0, 6).map((sm) => (
                    <div
                      key={sm.id}
                      className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5 text-xs"
                    >
                      <p className="font-extrabold text-[#FDE047]">{sm.title}</p>
                      <p className="mt-0.5 text-amber-100/85">{sm.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-amber-100/80">
                Add or remove Platform Admins here (or from Admin Portal). Official ID{" "}
                <strong className="text-[#FDE047]">{OFFICIAL_PLATFORM_ADMIN_ID}</strong> is
                permanently built-in.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newAdminId}
                  onChange={(e) => setNewAdminId(e.target.value)}
                  placeholder="Enter Party ID (e.g. 501002 or TP-501002)..."
                  className="h-10 flex-1 rounded-xl border border-white/15 bg-black/45 px-3 text-xs text-white placeholder:text-white/40"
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
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#C8923E] to-[#E5B85C] px-4 text-xs font-black text-[#1E0B0E] disabled:opacity-50"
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
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/12 bg-white/[0.04] p-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <PartyAvatar
                          dp={matched?.dp || "avatar:champagne-crown"}
                          name={matched?.name || pid}
                          size="sm"
                        />
                        <div>
                          <p className="text-xs font-extrabold text-white">
                            {matched?.name || pid}
                          </p>
                          <p className="font-mono-tabular text-[11px] font-bold text-[#FDE047]">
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
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-600/80 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-600"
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
        </div>
      </motion.div>
    </motion.div>
  );
}
