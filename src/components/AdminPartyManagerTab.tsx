import { useMemo, useState } from "react";
import {
  Ban,
  Copy,
  Crown,
  FileSpreadsheet,
  Globe,
  Lock,
  MessageSquareOff,
  Power,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import appsScriptRaw from "../../google-apps-script/Code.gs?raw";
import { triggerAdminSheetSyncNow } from "../lib/api";
import {
  adminBanPartyUser,
  adminClosePartyRoom,
  adminMutePartyUser,
  adminUpdatePartyUserCountry,
} from "../lib/partyApi";
import {
  PARTY_COUNTRIES,
  calculateAgeFromDob,
  formatRemainingRestriction,
  getCountryMeta,
  isTimeRestrictionActive,
} from "../lib/partyEngine";
import type { PartyDatabaseSlice, PartyRoomSummary } from "../types/party";
import type { AdminDashboardData, PublicPortalData, SheetSyncStatus } from "../types/portal";
import { PartyAvatar, PartyLevelBadge } from "./PartyLevelBadge";

interface AdminPartyManagerTabProps {
  token: string;
  partyData: PartyDatabaseSlice;
  activeRooms: PartyRoomSummary[];
  sheetSyncStatus?: SheetSyncStatus;
  onAdminDataUpdate: (
    nextAdmin: AdminDashboardData,
    nextPublic: PublicPortalData,
    isUpdateAction?: boolean
  ) => void;
  onToast: (message: string) => void;
}

export function AdminPartyManagerTab({
  token,
  partyData,
  activeRooms,
  sheetSyncStatus,
  onAdminDataUpdate,
  onToast,
}: AdminPartyManagerTabProps) {
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState("");
  const [syncingSheet, setSyncingSheet] = useState(false);
  const [countryDrafts, setCountryDrafts] = useState<Record<string, string>>({});
  const [banReasonDrafts, setBanReasonDrafts] = useState<Record<string, string>>({});
  const [banReasonErrors, setBanReasonErrors] = useState<Record<string, string>>({});
  const [muteReasonDrafts, setMuteReasonDrafts] = useState<Record<string, string>>({});

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = partyData.users || [];
    if (!q) return list;
    return list.filter(
      (u) =>
        u.partyId.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.country || "").toLowerCase().includes(q)
    );
  }, [partyData.users, search]);

  const handleBan = async (
    partyId: string,
    duration: "unban" | "6h" | "12h" | "24h" | "7d" | "permanent"
  ) => {
    const cleanReason = (banReasonDrafts[partyId] || "").trim();
    if (duration !== "unban" && cleanReason.length < 3) {
      setBanReasonErrors((prev) => ({
        ...prev,
        [partyId]: "Ban reason is mandatory (at least 3 characters).",
      }));
      onToast("Please enter a valid ban reason (minimum 3 characters) before banning.");
      return;
    }
    setBanReasonErrors((prev) => {
      if (!prev[partyId]) return prev;
      const next = { ...prev };
      delete next[partyId];
      return next;
    });

    setBusyId(`ban:${partyId}`);
    try {
      const res = await adminBanPartyUser(token, {
        partyId,
        duration,
        reason: duration === "unban" ? undefined : cleanReason,
      });
      if (duration !== "unban") {
        setBanReasonDrafts((prev) => ({ ...prev, [partyId]: "" }));
      }
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to update suspension");
    } finally {
      setBusyId("");
    }
  };

  const handleMute = async (
    partyId: string,
    duration: "unmute" | "1h" | "6h" | "12h" | "24h" | "permanent"
  ) => {
    const cleanReason = (muteReasonDrafts[partyId] || "").trim();
    setBusyId(`mute:${partyId}`);
    try {
      const res = await adminMutePartyUser(token, {
        partyId,
        duration,
        reason: duration === "unmute" ? undefined : cleanReason || undefined,
      });
      if (duration !== "unmute" && cleanReason) {
        setMuteReasonDrafts((prev) => ({ ...prev, [partyId]: "" }));
      }
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to update comment mute");
    } finally {
      setBusyId("");
    }
  };

  const handleSaveCountry = async (partyId: string, currentCountry: string) => {
    const nextCountry = countryDrafts[partyId] || currentCountry || "India";
    setBusyId(`country:${partyId}`);
    try {
      const res = await adminUpdatePartyUserCountry(token, {
        partyId,
        country: nextCountry,
      });
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to update country");
    } finally {
      setBusyId("");
    }
  };

  const handleCloseRoom = async (roomId: string) => {
    setBusyId(`room:${roomId}`);
    try {
      const res = await adminClosePartyRoom(token, { roomId });
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to close room");
    } finally {
      setBusyId("");
    }
  };

  const handleCopy10TabScript = async () => {
    try {
      await navigator.clipboard.writeText(appsScriptRaw);
      onToast(
        "Unified 10-Tab Code.gs copied! Paste into Google Sheet → Extensions → Apps Script and Deploy Web App."
      );
    } catch {
      onToast("Could not copy script automatically.");
    }
  };

  const handleSyncSheetNow = async () => {
    setSyncingSheet(true);
    try {
      const res = await triggerAdminSheetSyncNow(token);
      onAdminDataUpdate(res.adminData, res.adminData.publicData, true);
      onToast(res.message || "2-Way Google Sheet sync complete!");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Sheet sync failed.");
    } finally {
      setSyncingSheet(false);
    }
  };

  const bannedCount = (partyData.users || []).filter((u) =>
    isTimeRestrictionActive(u.bannedUntilIso)
  ).length;
  const mutedCount = (partyData.users || []).filter((u) =>
    isTimeRestrictionActive(u.globalCommentMutedUntilIso)
  ).length;

  return (
    <div className="space-y-6">
      {/* KPI Overview */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#E5D7C6] bg-white p-4 dark:border-white/10 dark:bg-[#1D1A22]">
          <p className="text-[11px] font-bold text-stone-500">Party Users</p>
          <p className="font-mono-tabular mt-1 text-2xl font-extrabold text-stone-950 dark:text-white">
            {(partyData.users || []).length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5D7C6] bg-white p-4 dark:border-white/10 dark:bg-[#1D1A22]">
          <p className="text-[11px] font-bold text-stone-500">Live Rooms</p>
          <p className="font-mono-tabular mt-1 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
            {activeRooms.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5D7C6] bg-white p-4 dark:border-white/10 dark:bg-[#1D1A22]">
          <p className="text-[11px] font-bold text-stone-500">Suspended Accounts</p>
          <p className="font-mono-tabular mt-1 text-2xl font-extrabold text-rose-700 dark:text-rose-400">
            {bannedCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5D7C6] bg-white p-4 dark:border-white/10 dark:bg-[#1D1A22]">
          <p className="text-[11px] font-bold text-stone-500">Comment Muted</p>
          <p className="font-mono-tabular mt-1 text-2xl font-extrabold text-amber-700 dark:text-amber-400">
            {mutedCount}
          </p>
        </div>
      </div>

      {/* 2-Way Google Sheet Live Sync Card (PartyUsers & PartyRooms Tabs) */}
      <div className="rounded-2xl border border-[#D4A85B]/50 bg-gradient-to-br from-[#FFFDF9] to-[#FAF2E4] p-4 dark:border-amber-400/20 dark:from-[#1D1A22] dark:to-[#18151E]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
              <FileSpreadsheet className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
                2-Way Google Sheet Sync · <span className="font-mono-tabular text-[#8E1E3B] dark:text-amber-300">PartyUsers</span> &amp; <span className="font-mono-tabular text-[#8E1E3B] dark:text-amber-300">PartyRooms</span>
              </h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-stone-600 dark:text-stone-400">
                Changes made here OR edited directly in your Google Sheet sync automatically every 20 seconds.
                In Sheet you can edit <strong>Country</strong>, <strong>XP</strong>, type{" "}
                <code className="rounded bg-black/5 px-1 font-bold dark:bg-white/10">6h / 12h / 24h / 7d / PERMANENT / UNBAN</code>{" "}
                for Bans/Mutes, or switch Room Status to{" "}
                <code className="rounded bg-black/5 px-1 font-bold dark:bg-white/10">CLOSED</code>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy10TabScript()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4A85B]/80 bg-[#FAF0DC] px-3 py-2 text-xs font-extrabold text-[#6E4511] transition-colors hover:bg-[#F3DFB7] dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-200"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy Unified 10-Tab Code.gs</span>
            </button>
            <button
              type="button"
              disabled={syncingSheet}
              onClick={() => void handleSyncSheetNow()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-emerald-600 disabled:opacity-55"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingSheet ? "animate-spin" : ""}`} />
              <span>{syncingSheet ? "Syncing..." : "Sync Sheet Now"}</span>
            </button>
          </div>
        </div>

        {sheetSyncStatus?.webhookConfigured && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200/80 bg-white/80 px-3 py-2 text-[11px] text-stone-700 dark:border-white/10 dark:bg-black/20 dark:text-stone-300">
            <span>
              Status: <strong className="text-emerald-700 dark:text-emerald-300">{sheetSyncStatus.active ? "20s Auto-Sync Active" : "Connected"}</strong>
              {sheetSyncStatus.lastSyncAtIso
                ? ` · Last Sync: ${new Date(sheetSyncStatus.lastSyncAtIso).toLocaleTimeString()}`
                : ""}
              {sheetSyncStatus.lastPulledChanges > 0
                ? ` · Pulled ${sheetSyncStatus.lastPulledChanges} Sheet edits`
                : ""}
            </span>
            {sheetSyncStatus.lastError && (
              <span className="font-semibold text-rose-600 dark:text-rose-300">
                {sheetSyncStatus.lastError}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Active Live Party Rooms Monitor */}
      <div className="rounded-2xl border border-[#E5D7C6] bg-white/95 p-5 dark:border-white/10 dark:bg-[#1D1A22]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-stone-950 dark:text-white">
            <Crown className="h-4 w-4 text-[#C8923E]" />
            <span>Active Live Party Rooms ({activeRooms.length})</span>
          </h3>
        </div>
        {activeRooms.length === 0 ? (
          <p className="mt-3 text-xs text-stone-500">
            No live Party Rooms are currently open.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {activeRooms.map((room) => (
              <div
                key={room.roomId}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#E5D7C6] bg-[#FAF6EF] p-3.5 dark:border-white/10 dark:bg-[#15131A]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <PartyAvatar dp={room.hostDp} name={room.hostName} size="sm" />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-xs font-extrabold text-stone-950 dark:text-white">
                      {room.isLocked && <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" />}
                      <span className="truncate">{room.title}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-stone-500">
                      Host: {room.hostName} ({room.hostPartyId}) · {room.viewerCount} viewers · {room.seatedCount} seated
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === `room:${room.roomId}`}
                  onClick={() => handleCloseRoom(room.roomId)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>Close</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Party Users Moderation & Admin-Only Country Control */}
      <div className="rounded-2xl border border-[#E5D7C6] bg-white/95 p-5 dark:border-white/10 dark:bg-[#1D1A22]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-stone-950 dark:text-white">
              <Users className="h-4 w-4 text-[#9F1239]" />
              <span>Party Accounts, Suspensions, Comment Mutes &amp; Country</span>
            </h3>
            <p className="mt-0.5 text-xs text-stone-500">
              Only Admin can edit user Country, suspend accounts (6h / 12h / 24h / 7d / Permanent), or apply global comment mutes.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Team Party ID, name, country..."
              className="w-full rounded-xl border border-[#E2D4C2] bg-white py-2 pr-3 pl-8 text-xs text-stone-900 placeholder:text-stone-400 focus:border-[#9F1239] focus:outline-none dark:border-white/12 dark:bg-[#141219] dark:text-white"
            />
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <p className="mt-6 text-center text-xs text-stone-500">
            No Live Party Room users registered yet. Users appear here as soon as they sign in with Google.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {filteredUsers.map((user) => {
              const isBanned = isTimeRestrictionActive(user.bannedUntilIso);
              const isMuted = isTimeRestrictionActive(user.globalCommentMutedUntilIso);
              const age = calculateAgeFromDob(user.dob);
              const countryMeta = getCountryMeta(user.country);
              const selectedCountry = countryDrafts[user.partyId] ?? user.country ?? "India";

              return (
                <div
                  key={user.partyId}
                  className="rounded-xl border border-[#E5D7C6] bg-[#FCF9F4] p-4 dark:border-white/10 dark:bg-[#141219]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <PartyAvatar dp={user.dp} name={user.name} size="md" />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-extrabold text-stone-950 dark:text-white">
                            {user.name}
                          </p>
                          <PartyLevelBadge xp={user.xp} size="xs" />
                          <span className="font-mono-tabular text-xs font-bold text-[#9F1239] dark:text-rose-300">
                            {user.partyId}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-stone-500">
                          {user.email || "Google Verified"} · {user.gender}
                          {age !== null ? ` · ${age} yrs` : ""} · {countryMeta.flag} {countryMeta.name} · {user.xp.toLocaleString("en-IN")} XP
                        </p>
                        {(isBanned || isMuted) && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] font-bold">
                            {isBanned && (
                              <span className="text-rose-600 dark:text-rose-400">
                                Suspended ({formatRemainingRestriction(user.bannedUntilIso)})
                                {user.banReason ? ` — ${user.banReason}` : ""}
                              </span>
                            )}
                            {isMuted && (
                              <span className="text-amber-700 dark:text-amber-300">
                                Comment Muted ({formatRemainingRestriction(user.globalCommentMutedUntilIso)})
                                {user.globalMuteReason ? ` — ${user.globalMuteReason}` : ""}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Admin-Only Country Changer */}
                    <div className="flex items-center gap-2">
                      <Globe className="h-3.5 w-3.5 text-stone-400" />
                      <select
                        value={selectedCountry}
                        onChange={(e) =>
                          setCountryDrafts((prev) => ({
                            ...prev,
                            [user.partyId]: e.target.value,
                          }))
                        }
                        className="rounded-lg border border-[#E2D4C2] bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-900 dark:border-white/12 dark:bg-[#1D1A22] dark:text-white"
                      >
                        {PARTY_COUNTRIES.map((c) => (
                          <option key={c.code} value={c.name}>
                            {c.flag} {c.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={busyId === `country:${user.partyId}`}
                        onClick={() => handleSaveCountry(user.partyId, user.country)}
                        className="rounded-lg bg-stone-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-stone-800 disabled:opacity-50 dark:bg-white dark:text-stone-950"
                      >
                        Set Country
                      </button>
                    </div>
                  </div>

                  {/* Account Suspension & Global Comment Mute Controls */}
                  <div className="mt-3.5 grid grid-cols-1 gap-3 border-t border-[#EAE0D2] pt-3 dark:border-white/8 lg:grid-cols-2">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-1.5 text-[11px] font-bold text-stone-700 dark:text-stone-300">
                        <span className="flex items-center gap-1.5">
                          <Ban className="h-3.5 w-3.5 text-rose-600" />
                          <span>Account Suspension</span>
                        </span>
                        <span className="text-[10px] font-extrabold text-rose-600 dark:text-rose-400">
                          Reason Required *
                        </span>
                      </div>
                      <input
                        type="text"
                        value={banReasonDrafts[user.partyId] || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBanReasonDrafts((prev) => ({
                            ...prev,
                            [user.partyId]: val,
                          }));
                          if (val.trim().length >= 3 && banReasonErrors[user.partyId]) {
                            setBanReasonErrors((prev) => {
                              const next = { ...prev };
                              delete next[user.partyId];
                              return next;
                            });
                          }
                        }}
                        placeholder="Required: Enter ban reason (min 3 chars)..."
                        className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 dark:bg-[#1D1A22] dark:text-white ${
                          banReasonErrors[user.partyId]
                            ? "border-rose-500 ring-1 ring-rose-500/40"
                            : "border-[#E2D4C2] dark:border-white/12"
                        }`}
                      />
                      {banReasonErrors[user.partyId] && (
                        <p className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                          {banReasonErrors[user.partyId]}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {(["6h", "12h", "24h", "7d", "permanent"] as const).map((dur) => (
                          <button
                            key={dur}
                            type="button"
                            disabled={busyId === `ban:${user.partyId}`}
                            onClick={() => handleBan(user.partyId, dur)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors disabled:opacity-50 ${
                              dur === "permanent"
                                ? "bg-rose-700 text-white hover:bg-rose-800"
                                : "border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200"
                            }`}
                          >
                            {dur === "permanent" ? "Permanent Ban" : dur.toUpperCase()}
                          </button>
                        ))}
                        {isBanned && (
                          <button
                            type="button"
                            disabled={busyId === `ban:${user.partyId}`}
                            onClick={() => handleBan(user.partyId, "unban")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <ShieldCheck className="h-3 w-3" />
                            <span>Unban</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-stone-700 dark:text-stone-300">
                        <MessageSquareOff className="h-3.5 w-3.5 text-amber-600" />
                        <span>Room Comment Mute (Global)</span>
                      </div>
                      <input
                        type="text"
                        value={muteReasonDrafts[user.partyId] || ""}
                        onChange={(e) =>
                          setMuteReasonDrafts((prev) => ({
                            ...prev,
                            [user.partyId]: e.target.value,
                          }))
                        }
                        placeholder="Optional comment mute reason..."
                        className="w-full rounded-lg border border-[#E2D4C2] bg-white px-2.5 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 dark:border-white/12 dark:bg-[#1D1A22] dark:text-white"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {(["1h", "6h", "12h", "24h", "permanent"] as const).map((dur) => (
                          <button
                            key={dur}
                            type="button"
                            disabled={busyId === `mute:${user.partyId}`}
                            onClick={() => handleMute(user.partyId, dur)}
                            className="rounded-lg border border-amber-300/70 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200"
                          >
                            {dur === "permanent" ? "Perm Mute" : `Mute ${dur.toUpperCase()}`}
                          </button>
                        ))}
                        {isMuted && (
                          <button
                            type="button"
                            disabled={busyId === `mute:${user.partyId}`}
                            onClick={() => handleMute(user.partyId, "unmute")}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            Unmute
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
