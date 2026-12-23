import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Crown,
  Gem,
  Lock,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  bindPartyAgent,
  fetchPartyAgency,
  type PartyAgencyOverviewResponse,
} from "../lib/partyApi";
import {
  DEFAULT_PARTY_CURRENCY_CONFIG,
  PARTY_WALLET_CONFIG,
  formatDiamondsInrValue,
} from "../lib/partyWalletCatalog";
import type { PartyUserProfile } from "../types/party";
import { PartyAvatar, PartyLevelBadge } from "./PartyLevelBadge";

interface PartyAgencyModalProps {
  profile: PartyUserProfile;
  sessionToken?: string;
  onProfileUpdated: (profile: PartyUserProfile) => void;
  onToast: (message: string) => void;
  onClose: () => void;
}

function formatLiveDuration(minutes: number): string {
  const mins = Math.max(0, Math.round(minutes));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
}

export function PartyAgencyModal({
  profile,
  sessionToken,
  onProfileUpdated,
  onToast,
  onClose,
}: PartyAgencyModalProps) {
  const [loading, setLoading] = useState(true);
  const [binding, setBinding] = useState(false);
  const [agentIdInput, setAgentIdInput] = useState("");
  const [agency, setAgency] = useState<PartyAgencyOverviewResponse | null>(null);

  const onProfileUpdatedRef = useRef(onProfileUpdated);
  onProfileUpdatedRef.current = onProfileUpdated;
  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;

  const loadAgency = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchPartyAgency(sessionToken);
      setAgency(res);
      if (res.profile) {
        onProfileUpdatedRef.current(res.profile);
      }
    } catch (err) {
      onToastRef.current(err instanceof Error ? err.message : "Could not load Agency details.");
    } finally {
      setLoading(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    void loadAgency();
  }, [loadAgency]);

  const handleBindAgent = async () => {
    const target = agentIdInput.trim();
    if (!target) {
      onToast("Enter an authorized Agent Party ID.");
      return;
    }
    setBinding(true);
    try {
      const res = await bindPartyAgent(target, sessionToken);
      onProfileUpdated(res.profile);
      setAgentIdInput("");
      onToast(res.message);
      await loadAgency();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not connect Agent.");
    } finally {
      setBinding(false);
    }
  };

  const agentProgramEnabled = Boolean(agency?.agentProgramEnabled);
  const currencyConfig = agency?.currencyConfig ?? DEFAULT_PARTY_CURRENCY_CONFIG;
  const agentTier = agency?.agentTier ?? Math.max(0, Math.round(profile.agentLevel || 0));
  const commissionPct = Math.round(
    (agency?.agentCommissionPct ?? profile.agentCommissionPct ?? 0) * 100
  );
  const agentEarningsDiamonds =
    agency?.agentEarningsDiamonds ?? Math.max(0, Math.round(profile.agentEarningsDiamonds || 0));
  const linkedHosts = agency?.linkedHosts ?? [];
  const connectedAgent = agency?.connectedAgent ?? null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[185] flex items-end justify-center bg-stone-950/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <motion.div
        initial={{ y: 36, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 36, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-stone-200 bg-white text-stone-900 shadow-2xl sm:rounded-3xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-stone-100 bg-white px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Briefcase className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-stone-950">Agency Center</h3>
              <p className="text-xs font-medium text-stone-500">
                Host Binding, Commission Tiers &amp; Roster
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void loadAgency()}
              aria-label="Refresh Agency"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Agency"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto bg-[#F8F9FA] p-4 sm:p-5">
          {/* Program Status Banner */}
          <div
            className={`flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-xs ${
              agentProgramEnabled
                ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                : "border-amber-200 bg-amber-50 text-amber-950"
            }`}
          >
            {agentProgramEnabled ? (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            )}
            <div className="min-w-0 leading-relaxed">
              <p className="font-extrabold">
                {agentProgramEnabled
                  ? "Agent Commission Program Active"
                  : "Agent Program Paused (Pre-Launch Binding Open)"}
              </p>
              <p className="mt-0.5 text-[11px] opacity-85">
                {agentProgramEnabled
                  ? `Connected Agents earn tier commissions (4% / 6% / 8% / 10%) in ${PARTY_WALLET_CONFIG.diamondName} on every gift received by bound hosts.`
                  : "Bind your Host ID to an Agent now. Commissions will credit automatically once Admin turns on the Agent Program."}
              </p>
            </div>
          </div>

          {/* Section 1: My Connected Agent */}
          <div className="rounded-2xl border border-stone-200 bg-white p-4">
            <h4 className="text-xs font-extrabold text-stone-950">My Agency Connection</h4>
            {connectedAgent ? (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                <div className="flex min-w-0 items-center gap-3">
                  <PartyAvatar
                    dp={connectedAgent.dp}
                    name={connectedAgent.name}
                    level={connectedAgent.level}
                    frameId={connectedAgent.equippedFrameId}
                    showFrame
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-extrabold text-stone-950">
                        {connectedAgent.name}
                      </p>
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    </div>
                    <p className="font-mono-tabular text-[11px] font-bold text-stone-500">
                      Agent ID: {connectedAgent.partyId}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-emerald-700">Bound</span>
              </div>
            ) : (
              <div className="mt-2.5 space-y-2.5">
                <p className="text-xs text-stone-500">
                  Enter your Agency leader&apos;s Party ID to link your Host account. Hosts still receive full 75% Royal Diamonds on every gift.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={agentIdInput}
                    onChange={(e) => setAgentIdInput(e.target.value)}
                    placeholder="e.g. TP-501002"
                    className="font-mono-tabular h-11 flex-1 rounded-xl border border-stone-300 bg-white px-3 text-sm font-bold text-stone-950 outline-none focus:border-stone-900"
                  />
                  <button
                    type="button"
                    disabled={binding || !agentIdInput.trim()}
                    onClick={() => void handleBindAgent()}
                    className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-stone-950 px-4 text-xs font-extrabold text-white hover:bg-stone-800 disabled:opacity-50"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>{binding ? "Binding..." : "Bind Agent"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Agent Dashboard (If Authorized Agent) or Tier Rules */}
          {agentTier >= 1 ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-indigo-200 bg-white p-4">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-700">
                    <Crown className="h-4 w-4 text-indigo-600" />
                    <span>Agent Tier</span>
                  </div>
                  <p className="font-mono-tabular mt-1.5 text-2xl font-black text-stone-950">
                    Lv.{agentTier}{" "}
                    <span className="text-sm font-extrabold text-indigo-600">
                      ({commissionPct}%)
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] text-stone-500">
                    {linkedHosts.length} Bound {linkedHosts.length === 1 ? "Host" : "Hosts"}
                  </p>
                </div>

                <div className="rounded-2xl border border-rose-200 bg-white p-4">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700">
                    <Gem className="h-4 w-4 text-[#E11D48]" />
                    <span>Agent Earnings</span>
                  </div>
                  <p className="font-mono-tabular mt-1.5 text-2xl font-black text-stone-950">
                    {agentEarningsDiamonds.toLocaleString("en-IN")}
                  </p>
                  <p className="mt-1 text-[11px] text-stone-500">
                    Est. {formatDiamondsInrValue(agentEarningsDiamonds, currencyConfig.diamondInrPer1000)}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-stone-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-stone-600" />
                    <h4 className="text-xs font-extrabold text-stone-950">
                      Bound Hosts Roster ({linkedHosts.length})
                    </h4>
                  </div>
                  <span className="text-[11px] font-medium text-stone-400">
                    Weekly Live Time &amp; Diamonds
                  </span>
                </div>

                {linkedHosts.length === 0 ? (
                  <p className="mt-3 text-xs text-stone-500">
                    Share your Party ID ({profile.partyId}) with hosts so they can bind to your agency.
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-stone-100">
                    {linkedHosts.map((host) => (
                      <div
                        key={host.partyId}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <PartyAvatar dp={host.dp} name={host.name} level={host.level} size="sm" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-xs font-extrabold text-stone-950">
                                {host.name}
                              </p>
                              <PartyLevelBadge level={host.level} size="xs" />
                              {host.isOnline && (
                                <span className="h-2 w-2 rounded-full bg-emerald-500" title="Online" />
                              )}
                            </div>
                            <p className="font-mono-tabular text-[10px] text-stone-500">
                              {host.partyId} · Live {formatLiveDuration(host.weeklyLiveMinutes)}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-mono-tabular text-xs font-black text-[#E11D48]">
                            {host.withdrawalDiamonds.toLocaleString("en-IN")}
                          </p>
                          <p className="text-[10px] text-stone-400">Diamonds</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-stone-200 bg-white p-4">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-indigo-600" />
                <h4 className="text-xs font-extrabold text-stone-950">
                  Agent Commission Tiers
                </h4>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-500">
                Platform Admin can upgrade authorized creators into Official Agents across 4 commission tiers:
              </p>
              <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                {[
                  { lv: 1, pct: "4%" },
                  { lv: 2, pct: "6%" },
                  { lv: 3, pct: "8%" },
                  { lv: 4, pct: "10%" },
                ].map((tier) => (
                  <div
                    key={tier.lv}
                    className="rounded-xl border border-stone-200 bg-stone-50 py-2.5"
                  >
                    <p className="text-[10px] font-bold text-stone-500">Agent Lv.{tier.lv}</p>
                    <p className="font-mono-tabular mt-0.5 text-sm font-black text-indigo-600">
                      {tier.pct}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
