import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeftRight,
  Award,
  Briefcase,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  FileText,
  Gem,
  Radio,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  bindPartyAgent,
  claimWeeklyHostTask,
  convertDiamondsToCoins,
  fetchPartyAgency,
  lookupAgencyBuyer,
  sellCoinsAsAgent,
  type PartyAgencyOverviewResponse,
} from "../lib/partyApi";
import {
  AGENT_AUTO_UPGRADE_TIERS,
  DEFAULT_PARTY_CURRENCY_CONFIG,
  HOST_WEEKLY_TASK_REWARD_DIAMONDS,
  HOST_WEEKLY_TASK_TARGET_MINUTES,
  PARTY_WALLET_CONFIG,
  computeAgentTierFor15dDiamonds,
  computeDiamondToCoinConversion,
  formatDiamondsInrValue,
  generateAgentCodeFromPartyId,
} from "../lib/partyWalletCatalog";
import type {
  PartyCoinTradeRecord,
  PartyPublicUserCard,
  PartyUserProfile,
} from "../types/party";
import { PartyAvatar, PartyLevelBadge } from "./PartyLevelBadge";

interface PartyAgencyModalProps {
  profile: PartyUserProfile;
  sessionToken?: string;
  onProfileUpdated: (profile: PartyUserProfile) => void;
  onToast: (message: string) => void;
  onClose: () => void;
}

function formatLiveDuration(minutes: number): string {
  const mins = Math.max(0, Math.round(minutes || 0));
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
  const [claimingTask, setClaimingTask] = useState(false);
  const [agentCodeInput, setAgentCodeInput] = useState("");
  const [agency, setAgency] = useState<PartyAgencyOverviewResponse | null>(null);
  const [activeTab, setActiveTab] = useState<"roster" | "trade" | "rules">("roster");
  const [weekView, setWeekView] = useState<"15d" | "present" | "last">("15d");

  // Coin Trading & Conversion state (Authorized Agents only)
  const [convertDiamondsInput, setConvertDiamondsInput] = useState("1000");
  const [converting, setConverting] = useState(false);
  const [buyerIdInput, setBuyerIdInput] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const [verifiedBuyer, setVerifiedBuyer] = useState<PartyPublicUserCard | null>(null);
  const [sellCoinsInput, setSellCoinsInput] = useState("1000");
  const [sellNoteInput, setSellNoteInput] = useState("");
  const [selling, setSelling] = useState(false);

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
    const target = agentCodeInput.trim();
    if (!target) {
      onToast("Enter an authorized Agent Code (e.g. AG-501002).");
      return;
    }
    setBinding(true);
    try {
      const res = await bindPartyAgent(target, sessionToken);
      onProfileUpdated(res.profile);
      setAgentCodeInput("");
      onToast(res.message);
      await loadAgency();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not join Agency.");
    } finally {
      setBinding(false);
    }
  };

  const handleClaimWeeklyTask = async () => {
    setClaimingTask(true);
    try {
      const res = await claimWeeklyHostTask(sessionToken);
      onProfileUpdated(res.profile);
      onToast(res.message);
      await loadAgency();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not claim weekly reward.");
    } finally {
      setClaimingTask(false);
    }
  };

  const handleCopyAgentCode = (code: string) => {
    if (!code) return;
    void navigator.clipboard?.writeText(code).then(
      () => onToast(`Copied Agent Code: ${code}`),
      () => onToast(`Agent Code: ${code}`)
    );
  };

  const handleLookupBuyer = async () => {
    const target = buyerIdInput.trim();
    if (!target) {
      onToast("Enter a Buyer Party ID (e.g. TP-501003).");
      return;
    }
    setLookupBusy(true);
    setVerifiedBuyer(null);
    try {
      const res = await lookupAgencyBuyer(target, sessionToken);
      setVerifiedBuyer(res.buyer);
      onToast(`Verified buyer: ${res.buyer.name} (${res.buyer.partyId})`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Buyer Party ID not found.");
    } finally {
      setLookupBusy(false);
    }
  };

  const handleConvertDiamonds = async () => {
    const diamonds = Math.floor(Number(convertDiamondsInput || 0));
    if (!Number.isFinite(diamonds) || diamonds < PARTY_WALLET_CONFIG.minDiamondConvert) {
      onToast(`Minimum conversion is ${PARTY_WALLET_CONFIG.minDiamondConvert.toLocaleString("en-IN")} Royal Diamonds.`);
      return;
    }
    setConverting(true);
    try {
      const res = await convertDiamondsToCoins(diamonds, sessionToken);
      onProfileUpdated(res.profile);
      onToast(res.message);
      await loadAgency();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Conversion failed.");
    } finally {
      setConverting(false);
    }
  };

  const handleSellCoins = async () => {
    const targetId = verifiedBuyer?.partyId || buyerIdInput.trim();
    const coins = Math.floor(Number(sellCoinsInput || 0));
    if (!targetId) {
      onToast("Enter and verify Buyer Party ID first.");
      return;
    }
    if (!Number.isFinite(coins) || coins < PARTY_WALLET_CONFIG.minAgentCoinSell) {
      onToast(`Minimum Coin transfer is ${PARTY_WALLET_CONFIG.minAgentCoinSell.toLocaleString("en-IN")} Udan Coins.`);
      return;
    }
    setSelling(true);
    try {
      const res = await sellCoinsAsAgent(
        {
          buyerPartyId: targetId,
          coins,
          note: sellNoteInput.trim() || undefined,
        },
        sessionToken
      );
      onProfileUpdated(res.profile);
      setSellNoteInput("");
      setBuyerIdInput("");
      setVerifiedBuyer(null);
      onToast(res.message);
      await loadAgency();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Instant Coin transfer failed.");
    } finally {
      setSelling(false);
    }
  };

  const currencyConfig = agency?.currencyConfig ?? DEFAULT_PARTY_CURRENCY_CONFIG;
  const liveProfile = agency?.profile ?? profile;
  const agentTier = agency?.agentTier ?? Math.max(0, Math.round(liveProfile.agentLevel || 0));
  const isAgent = agentTier >= 1;
  const agentCode = isAgent
    ? agency?.agentCode || liveProfile.agentCode || generateAgentCodeFromPartyId(liveProfile.partyId)
    : "";
  const linkedHosts = agency?.linkedHosts ?? [];
  const coinTrades: PartyCoinTradeRecord[] = agency?.agentCoinTrades ?? [];
  const connectedAgent = agency?.connectedAgent ?? null;
  const availableCoins = Math.max(0, Math.round(liveProfile.walletCoins || 0));
  const availableDiamonds = Math.max(0, Math.round(liveProfile.withdrawalDiamonds || 0));
  const convertPreview = computeDiamondToCoinConversion(Number(convertDiamondsInput || 0), true);

  const rolling15dDiamonds =
    typeof agency?.rolling15dTotalDiamonds === "number"
      ? agency.rolling15dTotalDiamonds
      : linkedHosts.reduce((sum, h) => sum + (h.rolling15dDiamondsEarned || 0), 0);
  const rolling15dMinutes =
    typeof agency?.rolling15dTotalMinutes === "number"
      ? agency.rolling15dTotalMinutes
      : linkedHosts.reduce((sum, h) => sum + (h.rolling15dLiveMinutes || 0), 0);
  const presentWeekDiamonds = linkedHosts.reduce((sum, h) => sum + (h.weeklyDiamondsEarned || 0), 0);
  const presentWeekMinutes = linkedHosts.reduce((sum, h) => sum + (h.weeklyLiveMinutes || 0), 0);
  const lastWeekDiamonds = linkedHosts.reduce((sum, h) => sum + (h.lastWeekDiamondsEarned || 0), 0);
  const lastWeekMinutes = linkedHosts.reduce((sum, h) => sum + (h.lastWeekLiveMinutes || 0), 0);

  const displayTotalDiamonds =
    weekView === "15d"
      ? rolling15dDiamonds
      : weekView === "present"
        ? presentWeekDiamonds
        : lastWeekDiamonds;
  const displayTotalMinutes =
    weekView === "15d"
      ? rolling15dMinutes
      : weekView === "present"
        ? presentWeekMinutes
        : lastWeekMinutes;
  const rolling15dLabel = agency?.rolling15dLabel || "Last 15 Days";
  const presentWeekLabel = agency?.presentWeekLabel || "Present Week";
  const lastWeekLabel = agency?.lastWeekLabel || "Last Week";

  const autoUpgrade =
    agency?.autoUpgradeInfo || computeAgentTierFor15dDiamonds(rolling15dDiamonds);
  const commissionPct = Math.round((autoUpgrade.ratePct || agency?.agentCommissionPct || 0.04) * 100);
  const agentEarningsDiamonds =
    agency?.agentEarningsDiamonds ?? Math.max(0, Math.round(liveProfile.agentEarningsDiamonds || 0));

  // Host Weekly Task Center state (agency-joined hosts only)
  const taskInfo = agency?.weeklyTaskInfo;
  const taskEligible = Boolean(taskInfo?.eligible ?? liveProfile.connectedAgentPartyId);
  const taskTargetMins = taskInfo?.targetMinutes ?? HOST_WEEKLY_TASK_TARGET_MINUTES;
  const taskReward = taskInfo?.rewardDiamonds ?? HOST_WEEKLY_TASK_REWARD_DIAMONDS;
  const taskProgressMins = Math.max(
    0,
    Math.round(taskInfo?.progressMinutes ?? liveProfile.weeklyLiveMinutes ?? 0)
  );
  const taskPct = Math.max(0, Math.min(100, Math.round((taskProgressMins / taskTargetMins) * 100)));
  const taskClaimed = Boolean(taskInfo?.claimed);
  const taskCanClaim = Boolean(taskInfo?.canClaim ?? (taskEligible && taskProgressMins >= taskTargetMins && !taskClaimed));

  const renderHostWeeklyTaskCard = () => {
    if (!taskEligible) return null;
    return (
      <div className="rounded-2xl border border-amber-300 bg-gradient-to-br from-amber-50 via-white to-rose-50/70 p-4 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-stone-950">Host Weekly Task Center</h4>
              <p className="text-[11px] font-semibold text-stone-600">
                Complete 8 hours live ({presentWeekLabel}) →{" "}
                <strong className="text-[#E11D48]">
                  {taskReward.toLocaleString("en-IN")} Royal Diamonds
                </strong>
              </p>
            </div>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-black ${
              taskClaimed
                ? "bg-emerald-100 text-emerald-700"
                : taskCanClaim
                  ? "animate-pulse bg-[#E11D48] text-white"
                  : "bg-amber-100 text-amber-800"
            }`}
          >
            {taskClaimed ? "Claimed" : taskCanClaim ? "Ready!" : `${taskPct}%`}
          </span>
        </div>

        <div className="mt-3">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="font-mono-tabular text-stone-800">
              {formatLiveDuration(taskProgressMins)} / 8h ({taskProgressMins} / {taskTargetMins} min)
            </span>
            <span className="text-[10px] text-stone-500">Resets Monday 12 AM IST</span>
          </div>
          <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-amber-200/70">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-[#E11D48] transition-all duration-300"
              style={{ width: `${taskPct}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          disabled={!taskCanClaim || claimingTask}
          onClick={() => void handleClaimWeeklyTask()}
          className={`mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-extrabold transition-colors ${
            taskClaimed
              ? "cursor-default bg-emerald-50 text-emerald-700 border border-emerald-200"
              : taskCanClaim
                ? "bg-gradient-to-r from-[#E11D48] to-amber-500 text-white shadow-sm hover:brightness-105 disabled:opacity-60"
                : "cursor-not-allowed bg-stone-200 text-stone-500"
          }`}
        >
          <Gem className="h-4 w-4" />
          <span>
            {taskClaimed
              ? "3,000 Royal Diamonds Claimed This Week"
              : claimingTask
                ? "Claiming..."
                : taskCanClaim
                  ? `Claim ${taskReward.toLocaleString("en-IN")} Royal Diamonds`
                  : `${Math.max(0, taskTargetMins - taskProgressMins)} min remaining to unlock reward`}
          </span>
        </button>
      </div>
    );
  };

  const renderRulesCard = () => (
    <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4">
      <div className="flex items-center gap-2">
        <FileText className="h-4 w-4 text-indigo-600" />
        <h4 className="text-sm font-extrabold text-stone-950">Agency Rules &amp; Regulations</h4>
      </div>

      <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3">
        <p className="text-[11px] font-extrabold text-indigo-900">
          Commission Auto-Upgrade · Rolling Last 15 Days
        </p>
        <div className="mt-2 divide-y divide-indigo-100/80 text-[11px]">
          {AGENT_AUTO_UPGRADE_TIERS.map((tier) => {
            const isCurrent = isAgent && autoUpgrade.level === tier.level;
            return (
              <div
                key={tier.level}
                className={`flex items-center justify-between py-1.5 ${
                  isCurrent ? "font-black text-indigo-900" : "font-semibold text-stone-700"
                }`}
              >
                <span>
                  Lv.{tier.level} · {tier.tierName} {isCurrent ? "(Current)" : ""}
                </span>
                <span className="font-mono-tabular">
                  {tier.minWeeklyDiamonds === 0
                    ? "Start (Fixed)"
                    : `${tier.minWeeklyDiamonds.toLocaleString("en-IN")}+ Dia / 15d`}{" "}
                  → <strong className="text-[#E11D48]">{Math.round(tier.ratePct * 100)}%</strong>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <ul className="space-y-2 text-xs leading-relaxed text-stone-700">
        <li className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>
            <strong>Fixed 4% Creation Rate:</strong> Every new agency begins at Lv.1 (4%) and auto-upgrades live from total <strong>Last 15 Days (IST)</strong> host Diamonds.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>
            <strong>Rolling 15-Day Tier &amp; Auto-Clear:</strong> Tier updates dynamically based on the past 15 days. Daily records older than 15 days auto-clear (no monthly history stored; Present &amp; Last Week shown for reference).
          </span>
        </li>
        <li className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>
            <strong>Host Weekly Task Center (Weekly):</strong> Agency-joined hosts completing <strong>8 hours live/week (480 min Mon–Sun IST)</strong> can claim <strong>3,000 Royal Diamonds</strong>.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>
            <strong>Fair Conversion:</strong> Hosts convert Diamonds to Coins at <strong>80%</strong>; authorized Agents convert at <strong>90%</strong>. Hosts always keep their full <strong>75%</strong> gift share.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
          <span>
            <strong>Anti-Fraud Policy:</strong> Fake AFK live rooms, self-gifting rings, or unauthorized off-platform coin scams result in instant commission removal and agency suspension.
          </span>
        </li>
      </ul>
    </div>
  );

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
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                isAgent ? "bg-indigo-50 text-indigo-600" : "bg-stone-100 text-stone-700"
              }`}
            >
              <Briefcase className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-stone-950">
                {isAgent ? "Agency Management" : "My Agency"}
              </h3>
              <p className="text-xs font-medium text-stone-500">
                {isAgent
                  ? `Agent Lv.${autoUpgrade.level} (${commissionPct}%) · Last 15 Days Cycle`
                  : connectedAgent
                    ? "Host Weekly Task Center & Agency Info"
                    : "Enter an Agent Code to link your account"}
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
          {!isAgent ? (
            /* ==================== HOST / REGULAR USER VIEW ==================== */
            <div className="space-y-3">
              {/* Host Weekly Task Center (shown ONLY for agency-joined hosts) */}
              {renderHostWeeklyTaskCard()}

              <div className="rounded-2xl border border-stone-200 bg-white p-4">
                <h4 className="text-sm font-extrabold text-stone-950">
                  {connectedAgent ? "Connected Agency" : "Join an Agency"}
                </h4>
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
                          ID: {connectedAgent.partyId}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-extrabold text-emerald-700">Joined</span>
                  </div>
                ) : (
                  <div className="mt-2 space-y-3">
                    <p className="text-xs leading-relaxed text-stone-500">
                      Enter an official Agent Code to join their agency and unlock the{" "}
                      <strong>Host Weekly Task Center (8h live = 3,000 Royal Diamonds)</strong>. Your full 75% gift share stays untouched.
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={agentCodeInput}
                        onChange={(e) => setAgentCodeInput(e.target.value.toUpperCase())}
                        placeholder="e.g. AG-501002"
                        className="font-mono-tabular h-11 flex-1 rounded-xl border border-stone-300 bg-white px-3 text-sm font-bold text-stone-950 uppercase outline-none focus:border-stone-950"
                      />
                      <button
                        type="button"
                        disabled={binding || !agentCodeInput.trim()}
                        onClick={() => void handleBindAgent()}
                        className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-stone-950 px-4 text-xs font-extrabold text-white hover:bg-stone-800 disabled:opacity-50"
                      >
                        <UserPlus className="h-4 w-4" />
                        <span>{binding ? "Joining..." : "Join"}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-stone-200 bg-white p-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <h4 className="text-sm font-extrabold text-stone-950">Host Benefits</h4>
                </div>
                <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-stone-600">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>
                      Your full <strong>75%</strong> gift share always goes directly to your wallet.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>
                      Once linked to an agency, complete <strong>8 hours live/week</strong> to unlock{" "}
                      <strong>3,000 Royal Diamonds</strong>.
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          ) : (
            /* ==================== AUTHORIZED AGENT MANAGEMENT CONSOLE ==================== */
            <div className="space-y-4">
              {/* If the Agent also joined another agency as Host, show their Host Task Card */}
              {renderHostWeeklyTaskCard()}

              {/* Agent Code + Quick KPIs + Auto-Upgrade Bar */}
              <div className="rounded-2xl border border-indigo-200 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold text-indigo-700">Official Agent Code</p>
                    <div className="mt-0.5 flex items-center gap-2">
                      <span className="font-mono-tabular text-xl font-black text-stone-950">
                        {agentCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyAgentCode(agentCode)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 text-[11px] font-extrabold text-indigo-700 hover:bg-indigo-100"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </button>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-2.5 py-1 text-xs font-extrabold text-white">
                      <Crown className="h-3.5 w-3.5" />
                      <span>Lv.{autoUpgrade.level} · {commissionPct}%</span>
                    </span>
                    <p className="mt-1 text-[10px] font-semibold text-stone-500">
                      {autoUpgrade.tierName}
                    </p>
                  </div>
                </div>

                {/* Auto-Upgrade Progress — Rolling Last 15 Days Host Income */}
                <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/50 px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-extrabold text-indigo-900">
                    <span className="inline-flex items-center gap-1">
                      <TrendingUp className="h-3 w-3 text-indigo-600" />
                      Last 15 Days Host Income
                    </span>
                    <span className="font-mono-tabular text-indigo-700">{rolling15dLabel}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[10px] font-bold text-stone-700">
                    <span>
                      {autoUpgrade.nextLevel
                        ? `Next Tier: Lv.${autoUpgrade.nextLevel} (${Math.round((autoUpgrade.nextLevelPct || 0) * 100)}%)`
                        : "Max Royal Diamond Tier (10%)"}
                    </span>
                    <span className="font-mono-tabular font-black text-indigo-950">
                      {autoUpgrade.nextLevel
                        ? `${rolling15dDiamonds.toLocaleString("en-IN")} / ${(autoUpgrade.nextLevelMinDiamonds || 0).toLocaleString("en-IN")} Dia`
                        : `${rolling15dDiamonds.toLocaleString("en-IN")} Dia`}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-indigo-200/70">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-[#E11D48] transition-all"
                      style={{ width: `${autoUpgrade.progressPct}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[10px] font-medium text-indigo-700">
                    {autoUpgrade.nextLevel
                      ? `${autoUpgrade.remainingDiamonds.toLocaleString("en-IN")} more Diamonds in last 15 days needed`
                      : "Tier updates live from rolling last 15 days host income"}
                  </p>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-stone-100 pt-3">
                  <div className="rounded-xl bg-stone-50 p-2.5">
                    <p className="text-[10px] font-bold text-stone-500">Bound Hosts</p>
                    <p className="font-mono-tabular mt-0.5 text-lg font-black text-stone-950">
                      {linkedHosts.length}
                    </p>
                  </div>
                  <div className="rounded-xl bg-indigo-50/70 p-2.5">
                    <p className="text-[10px] font-bold text-indigo-700">Commission</p>
                    <p className="font-mono-tabular mt-0.5 text-lg font-black text-indigo-950">
                      {agentEarningsDiamonds.toLocaleString("en-IN")}
                    </p>
                    <p className="text-[9px] font-semibold text-indigo-700/80">
                      {formatDiamondsInrValue(agentEarningsDiamonds, currencyConfig.diamondInrPer1000)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-amber-50/80 p-2.5">
                    <p className="text-[10px] font-bold text-amber-800">
                      {weekView === "15d"
                        ? "Last 15 Days"
                        : weekView === "present"
                          ? "This Week"
                          : "Last Week"}
                    </p>
                    <p className="font-mono-tabular mt-0.5 text-lg font-black text-stone-950">
                      {formatLiveDuration(displayTotalMinutes)}
                    </p>
                    <p className="text-[9px] font-semibold text-amber-800/80">
                      {displayTotalDiamonds.toLocaleString("en-IN")} Dia
                    </p>
                  </div>
                </div>
              </div>

              {/* Console Tabs */}
              <div className="grid grid-cols-3 gap-1 rounded-2xl border border-stone-200 bg-white p-1">
                <button
                  type="button"
                  onClick={() => setActiveTab("roster")}
                  className={`flex h-10 items-center justify-center gap-1 rounded-xl text-[11px] font-extrabold transition-colors ${
                    activeTab === "roster"
                      ? "bg-stone-950 text-white"
                      : "text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>Hosts ({linkedHosts.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("trade")}
                  className={`flex h-10 items-center justify-center gap-1 rounded-xl text-[11px] font-extrabold transition-colors ${
                    activeTab === "trade"
                      ? "bg-stone-950 text-white"
                      : "text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>Coin Trade</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("rules")}
                  className={`flex h-10 items-center justify-center gap-1 rounded-xl text-[11px] font-extrabold transition-colors ${
                    activeTab === "rules"
                      ? "bg-stone-950 text-white"
                      : "text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Rules</span>
                </button>
              </div>

              {activeTab === "rules" ? (
                renderRulesCard()
              ) : activeTab === "roster" ? (
                /* Host Roster — Last 15 Days (tier cycle) + Present Week + Last Week (no monthly history) */
                <div className="rounded-2xl border border-stone-200 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-extrabold text-stone-950">
                        Host Income Records (No Monthly)
                      </h4>
                      <p className="text-[10px] font-medium text-stone-400">
                        Last 15 days drives tier upgrade · Older days auto-clear
                      </p>
                    </div>
                    <div className="inline-flex rounded-xl border border-stone-200 bg-stone-50 p-0.5 text-[10px] font-extrabold">
                      <button
                        type="button"
                        onClick={() => setWeekView("15d")}
                        className={`rounded-lg px-2 py-1 transition-colors ${
                          weekView === "15d" ? "bg-stone-950 text-white" : "text-stone-600"
                        }`}
                      >
                        15 Days
                      </button>
                      <button
                        type="button"
                        onClick={() => setWeekView("present")}
                        className={`rounded-lg px-2 py-1 transition-colors ${
                          weekView === "present" ? "bg-stone-950 text-white" : "text-stone-600"
                        }`}
                      >
                        Present
                      </button>
                      <button
                        type="button"
                        onClick={() => setWeekView("last")}
                        className={`rounded-lg px-2 py-1 transition-colors ${
                          weekView === "last" ? "bg-stone-950 text-white" : "text-stone-600"
                        }`}
                      >
                        Last Week
                      </button>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[10px] font-bold text-indigo-700">
                    Showing:{" "}
                    {weekView === "15d"
                      ? `${rolling15dLabel} (Rolling 15d)`
                      : weekView === "present"
                        ? presentWeekLabel
                        : lastWeekLabel}
                  </p>

                  {linkedHosts.length === 0 ? (
                    <p className="mt-3 text-xs leading-relaxed text-stone-500">
                      No hosts have joined yet. Share your Agent Code{" "}
                      <span className="font-mono-tabular font-extrabold text-stone-900">{agentCode}</span>{" "}
                      so hosts can link to your agency.
                    </p>
                  ) : (
                    <div className="mt-3 divide-y divide-stone-100">
                      {linkedHosts.map((host) => {
                        const mins =
                          weekView === "15d"
                            ? host.rolling15dLiveMinutes || 0
                            : weekView === "present"
                              ? host.weeklyLiveMinutes
                              : host.lastWeekLiveMinutes || 0;
                        const dia =
                          weekView === "15d"
                            ? host.rolling15dDiamondsEarned || 0
                            : weekView === "present"
                              ? host.weeklyDiamondsEarned
                              : host.lastWeekDiamondsEarned || 0;
                        const comm =
                          weekView === "15d"
                            ? host.rolling15dAgentCommissionDiamonds || 0
                            : weekView === "present"
                              ? host.agentCommissionEarnedDiamonds
                              : host.lastWeekAgentCommissionDiamonds || 0;
                        return (
                          <div
                            key={host.partyId}
                            className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <PartyAvatar dp={host.dp} name={host.name} level={host.level} size="sm" />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="truncate text-xs font-extrabold text-stone-950">
                                    {host.name}
                                  </p>
                                  <PartyLevelBadge level={host.level} size="xs" />
                                  {host.isLiveNow ? (
                                    <span className="inline-flex items-center gap-0.5 rounded bg-rose-50 px-1.5 py-0.5 text-[9px] font-extrabold text-[#E11D48]">
                                      <Radio className="h-2.5 w-2.5" />
                                      LIVE
                                    </span>
                                  ) : host.isOnline ? (
                                    <span className="h-2 w-2 rounded-full bg-emerald-500" title="Online" />
                                  ) : null}
                                </div>
                                <p className="font-mono-tabular mt-0.5 text-[10px] text-stone-500">
                                  {host.partyId} · {formatLiveDuration(mins)} live
                                  {weekView !== "last" && host.weeklyTaskClaimed
                                    ? " · 8h Task Claimed"
                                    : weekView !== "last" && host.weeklyTaskCompleted
                                      ? " · 8h Task Ready"
                                      : ""}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 pl-11 sm:pl-0 sm:text-right">
                              <div>
                                <p className="font-mono-tabular text-xs font-black text-[#E11D48]">
                                  {dia.toLocaleString("en-IN")} 💎
                                </p>
                                <p className="text-[10px] text-stone-400">
                                  {weekView === "15d"
                                    ? "Last 15 Days"
                                    : weekView === "present"
                                      ? "This Week"
                                      : "Last Week"}
                                </p>
                              </div>
                              <div className="border-l border-stone-200 pl-3">
                                <p className="font-mono-tabular text-xs font-black text-indigo-700">
                                  +{comm.toLocaleString("en-IN")}
                                </p>
                                <p className="text-[10px] text-stone-400">Your Comm.</p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                /* Coin Trading Tab */
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-2xl border border-amber-200 bg-white p-3">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-700">
                        <Coins className="h-3.5 w-3.5 text-amber-500" />
                        <span>Available Coins</span>
                      </div>
                      <p className="font-mono-tabular mt-1 text-xl font-black text-stone-950">
                        {availableCoins.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-rose-200 bg-white p-3">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-700">
                        <Gem className="h-3.5 w-3.5 text-[#E11D48]" />
                        <span>Royal Diamonds</span>
                      </div>
                      <p className="font-mono-tabular mt-1 text-xl font-black text-stone-950">
                        {availableDiamonds.toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3">
                    <div>
                      <h4 className="text-xs font-extrabold text-stone-950">
                        Convert Diamonds → Udan Coins
                      </h4>
                      <p className="mt-0.5 text-[11px] text-stone-500">
                        Agent Rate: <strong className="text-indigo-700">90%</strong> (1,000 → 900) · Host Rate: 80% (1,000 → 800)
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={PARTY_WALLET_CONFIG.minDiamondConvert}
                        value={convertDiamondsInput}
                        onChange={(e) => setConvertDiamondsInput(e.target.value)}
                        placeholder="Diamonds to convert"
                        className="font-mono-tabular h-11 flex-1 rounded-xl border border-stone-300 bg-white px-3 text-sm font-bold text-stone-950 outline-none focus:border-stone-950"
                      />
                      <button
                        type="button"
                        disabled={
                          converting ||
                          convertPreview.diamonds < PARTY_WALLET_CONFIG.minDiamondConvert ||
                          availableDiamonds < convertPreview.diamonds
                        }
                        onClick={() => void handleConvertDiamonds()}
                        className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-extrabold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        <ArrowLeftRight className="h-4 w-4" />
                        <span>{converting ? "Converting..." : "Convert"}</span>
                      </button>
                    </div>
                    <p className="font-mono-tabular text-[11px] font-bold text-indigo-800">
                      You receive: +{convertPreview.coinsOut.toLocaleString("en-IN")} Udan Coins
                    </p>
                  </div>

                  <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3">
                    <div>
                      <h4 className="text-xs font-extrabold text-stone-950">
                        Instant Coin Sell to User ID
                      </h4>
                      <p className="mt-0.5 text-[11px] text-stone-500">
                        Verify the buyer&apos;s Party ID and send Udan Coins instantaneously.
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={buyerIdInput}
                        onChange={(e) => {
                          setBuyerIdInput(e.target.value);
                          setVerifiedBuyer(null);
                        }}
                        placeholder="Buyer Party ID (e.g. TP-501003)"
                        className="font-mono-tabular h-11 flex-1 rounded-xl border border-stone-300 bg-white px-3 text-sm font-bold text-stone-950 outline-none focus:border-stone-950"
                      />
                      <button
                        type="button"
                        disabled={lookupBusy || !buyerIdInput.trim()}
                        onClick={() => void handleLookupBuyer()}
                        className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-stone-300 bg-stone-50 px-3.5 text-xs font-extrabold text-stone-800 hover:bg-stone-100 disabled:opacity-50"
                      >
                        <Search className="h-4 w-4" />
                        <span>{lookupBusy ? "..." : "Verify"}</span>
                      </button>
                    </div>

                    {verifiedBuyer && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <PartyAvatar dp={verifiedBuyer.dp} name={verifiedBuyer.name} level={verifiedBuyer.level} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-stone-950">
                              {verifiedBuyer.name}
                            </p>
                            <p className="font-mono-tabular text-[10px] font-semibold text-stone-600">
                              {verifiedBuyer.partyId} · Lv.{verifiedBuyer.level}
                            </p>
                          </div>
                        </div>
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {[1000, 5000, 10000, 25000, 50000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setSellCoinsInput(String(amt))}
                          className={`font-mono-tabular h-8 rounded-lg border px-2.5 text-[11px] font-extrabold transition-colors ${
                            Number(sellCoinsInput) === amt
                              ? "border-amber-500 bg-amber-100 text-amber-950"
                              : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                          }`}
                        >
                          {amt >= 1000 ? `${amt / 1000}K` : amt}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="number"
                        min={PARTY_WALLET_CONFIG.minAgentCoinSell}
                        value={sellCoinsInput}
                        onChange={(e) => setSellCoinsInput(e.target.value)}
                        placeholder="Coin amount"
                        className="font-mono-tabular h-11 rounded-xl border border-stone-300 bg-white px-3 text-sm font-bold text-stone-950 outline-none focus:border-stone-950"
                      />
                      <input
                        type="text"
                        value={sellNoteInput}
                        onChange={(e) => setSellNoteInput(e.target.value)}
                        placeholder="Note (optional)"
                        maxLength={80}
                        className="h-11 rounded-xl border border-stone-300 bg-white px-3 text-xs font-medium text-stone-900 outline-none focus:border-stone-950"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={
                        selling ||
                        !buyerIdInput.trim() ||
                        Number(sellCoinsInput || 0) < PARTY_WALLET_CONFIG.minAgentCoinSell ||
                        Number(sellCoinsInput || 0) > availableCoins
                      }
                      onClick={() => void handleSellCoins()}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-stone-950 text-xs font-extrabold text-white hover:bg-stone-800 disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" />
                      <span>
                        {selling
                          ? "Sending Instantly..."
                          : `Send ${Math.max(0, Math.floor(Number(sellCoinsInput || 0))).toLocaleString("en-IN")} Coins Instantly`}
                      </span>
                    </button>
                  </div>

                  {coinTrades.length > 0 && (
                    <div className="rounded-2xl border border-stone-200 bg-white p-4">
                      <h4 className="text-xs font-extrabold text-stone-950">Recent Coin Sales (14d)</h4>
                      <div className="mt-2.5 divide-y divide-stone-100">
                        {coinTrades.slice(0, 12).map((tr) => (
                          <div key={tr.tradeId} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-stone-900">
                                {tr.buyerName} ({tr.buyerPartyId})
                              </p>
                              <p className="text-[10px] text-stone-400">
                                {new Date(tr.createdAtIso).toLocaleString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                                {tr.note ? ` · ${tr.note}` : ""}
                              </p>
                            </div>
                            <span className="font-mono-tabular shrink-0 text-xs font-black text-amber-700">
                              -{tr.coins.toLocaleString("en-IN")}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
