import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Clock,
  Coins,
  Gem,
  History,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import {
  fetchPartyWallet,
  requestPartyDiamondWithdrawal,
  trialRechargePartyWallet,
  type PartyWalletOverviewResponse,
} from "../lib/partyApi";
import {
  DEFAULT_PARTY_CURRENCY_CONFIG,
  DEFAULT_PARTY_SERVICE_SETTINGS,
  PARTY_RECHARGE_PACKS,
  PARTY_WALLET_CONFIG,
  formatDiamondsInrValue,
  getWithdrawalScheduleStatus,
} from "../lib/partyWalletCatalog";
import type {
  PartyUserProfile,
  PartyWalletTransaction,
  PartyWithdrawalRequest,
} from "../types/party";

interface PartyWalletModalProps {
  profile: PartyUserProfile;
  sessionToken?: string;
  initialTab?: "coins" | "withdraw" | "history";
  onWalletUpdated: (next: {
    walletCoins: number;
    withdrawalDiamonds: number;
    walletTransactions: PartyWalletTransaction[];
  }) => void;
  onToast: (message: string) => void;
  onClose: () => void;
}

export function PartyWalletModal({
  profile,
  sessionToken,
  initialTab = "coins",
  onWalletUpdated,
  onToast,
  onClose,
}: PartyWalletModalProps) {
  const [tab, setTab] = useState<"coins" | "withdraw" | "history">(initialTab);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [overview, setOverview] = useState<PartyWalletOverviewResponse | null>(null);

  const [customTrialCoins, setCustomTrialCoins] = useState("10000");
  const [withdrawDiamonds, setWithdrawDiamonds] = useState("1000");
  const [payoutMethod, setPayoutMethod] = useState("UPI / Bank (Trial)");
  const [payoutAccount, setPayoutAccount] = useState("");
  const onWalletUpdatedRef = useRef(onWalletUpdated);
  onWalletUpdatedRef.current = onWalletUpdated;
  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;

  const loadWallet = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchPartyWallet(sessionToken);
      setOverview(res);
      onWalletUpdatedRef.current({
        walletCoins: res.walletCoins,
        withdrawalDiamonds: res.withdrawalDiamonds,
        walletTransactions: res.walletTransactions || [],
      });
    } catch (err) {
      onToastRef.current(err instanceof Error ? err.message : "Could not load Wallet details.");
    } finally {
      setLoading(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  const walletCoins = overview?.walletCoins ?? Math.max(0, Math.round(profile.walletCoins || 0));
  const withdrawalDiamonds =
    overview?.withdrawalDiamonds ?? Math.max(0, Math.round(profile.withdrawalDiamonds || 0));
  const transactions = overview?.walletTransactions ?? profile.walletTransactions ?? [];
  const withdrawals: PartyWithdrawalRequest[] = overview?.withdrawalRequests ?? [];
  const services = overview?.serviceSettings ?? DEFAULT_PARTY_SERVICE_SETTINGS;
  const isTrialAdmin = Boolean(
    overview?.isTrialAdmin ?? (profile.isOfficialAdmin || profile.isPlatformAdmin)
  );
  const canUseWallet = Boolean(overview?.canUseWallet ?? (services.walletServiceEnabled || isTrialAdmin));
  const packs = overview?.packs?.length ? overview.packs : PARTY_RECHARGE_PACKS;
  const currencyConfig = overview?.currencyConfig ?? DEFAULT_PARTY_CURRENCY_CONFIG;
  const minWithdrawal = overview?.minWithdrawalDiamonds ?? PARTY_WALLET_CONFIG.minWithdrawalDiamonds;
  const withdrawalSchedule = overview?.withdrawalSchedule ?? getWithdrawalScheduleStatus();

  const handlePackRecharge = async (packId: string) => {
    if (!canUseWallet) {
      onToast("Wallet recharge service is not started yet.");
      return;
    }
    setBusyKey(packId);
    try {
      const res = await trialRechargePartyWallet({ packId }, sessionToken);
      onWalletUpdated({
        walletCoins: res.walletCoins,
        withdrawalDiamonds: res.withdrawalDiamonds,
        walletTransactions: res.walletTransactions,
      });
      onToast(res.message);
      await loadWallet();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Top-up failed.");
    } finally {
      setBusyKey("");
    }
  };

  const handleCustomRecharge = async () => {
    const amount = Math.round(Number(customTrialCoins || 0));
    if (!amount || amount <= 0) {
      onToast("Enter a valid Coin amount.");
      return;
    }
    setBusyKey("custom-recharge");
    try {
      const res = await trialRechargePartyWallet({ customCoins: amount }, sessionToken);
      onWalletUpdated({
        walletCoins: res.walletCoins,
        withdrawalDiamonds: res.withdrawalDiamonds,
        walletTransactions: res.walletTransactions,
      });
      onToast(res.message);
      await loadWallet();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Custom top-up failed.");
    } finally {
      setBusyKey("");
    }
  };

  const handleSubmitWithdraw = async () => {
    if (!canUseWallet) {
      onToast("Withdrawal service has not started yet.");
      return;
    }
    if (!withdrawalSchedule.isOpenToday) {
      onToast(
        `Withdrawals open ${withdrawalSchedule.allowedDaysLabel}. ${withdrawalSchedule.nextWindowLabel}.`
      );
      return;
    }
    const diamonds = Math.round(Number(withdrawDiamonds || 0));
    if (!Number.isFinite(diamonds) || diamonds < minWithdrawal) {
      onToast(`Minimum withdrawal is ${minWithdrawal.toLocaleString("en-IN")} ${PARTY_WALLET_CONFIG.diamondName}.`);
      return;
    }
    if (diamonds > withdrawalDiamonds) {
      onToast(`Insufficient ${PARTY_WALLET_CONFIG.diamondName}.`);
      return;
    }
    if (payoutAccount.trim().length < 3) {
      onToast("Enter your UPI ID or payout reference.");
      return;
    }
    setBusyKey("withdraw");
    try {
      const res = await requestPartyDiamondWithdrawal(
        {
          diamonds,
          payoutMethod: payoutMethod.trim(),
          payoutAccount: payoutAccount.trim(),
        },
        sessionToken
      );
      onWalletUpdated({
        walletCoins: res.walletCoins,
        withdrawalDiamonds: res.withdrawalDiamonds,
        walletTransactions: res.walletTransactions,
      });
      setPayoutAccount("");
      onToast(res.message);
      await loadWallet();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Withdrawal request failed.");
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
      className="fixed inset-0 z-[185] flex items-end justify-center bg-stone-950/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <motion.div
        initial={{ y: 36, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 36, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-stone-200 bg-white text-stone-900 shadow-2xl sm:rounded-3xl"
      >
        {/* Clean White Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-stone-100 bg-white px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-stone-950">
                My Wallet
              </h3>
              <p className="text-xs font-medium text-stone-500">
                {PARTY_WALLET_CONFIG.coinName} & {PARTY_WALLET_CONFIG.diamondName}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void loadWallet()}
              aria-label="Refresh Wallet"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Wallet"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto bg-[#F8F9FA] p-4 sm:p-5">
          {/* Dual Currency Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-700">
                <Coins className="h-4 w-4 text-amber-500" />
                <span>{PARTY_WALLET_CONFIG.coinName}</span>
              </div>
              <p className="font-mono-tabular mt-2 text-2xl font-black tracking-tight text-stone-950">
                {walletCoins.toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-[11px] font-medium text-stone-500">
                For Live Gifts & Games
              </p>
            </div>

            <div className="rounded-2xl border border-rose-200/80 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-700">
                <Gem className="h-4 w-4 text-[#E11D48]" />
                <span>{PARTY_WALLET_CONFIG.diamondName}</span>
              </div>
              <p className="font-mono-tabular mt-2 text-2xl font-black tracking-tight text-stone-950">
                {withdrawalDiamonds.toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-[11px] font-medium text-stone-500">
                75% Host Gift Share · Withdraw
              </p>
            </div>
          </div>

          {/* Service Launch / Trial Status Notice */}
          <div
            className={`mt-3 flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-xs ${
              isTrialAdmin && !services.walletServiceEnabled
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : !canUseWallet
                  ? "border-amber-200 bg-amber-50 text-amber-900"
                  : "border-stone-200 bg-white text-stone-700"
            }`}
          >
            {isTrialAdmin && !services.walletServiceEnabled ? (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : !canUseWallet ? (
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            ) : (
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-stone-500" />
            )}
            <div className="min-w-0 leading-relaxed">
              {isTrialAdmin && !services.walletServiceEnabled ? (
                <>
                  <p className="font-extrabold">Admin Trial Mode Active</p>
                  <p className="mt-0.5 text-[11px] text-emerald-800">
                    Public Wallet & Withdrawal service is paused. You can test top-ups, gifting, coin games, and withdrawals while prices stay TBD.
                  </p>
                </>
              ) : !canUseWallet ? (
                <>
                  <p className="font-extrabold">Wallet Service Coming Soon</p>
                  <p className="mt-0.5 text-[11px] text-amber-800">
                    Recharge & Diamond withdrawals are not live for public users yet. Currency rates will be announced soon.
                  </p>
                </>
              ) : (
                <p className="font-medium">
                  1,000 {PARTY_WALLET_CONFIG.coinName} = ₹{currencyConfig.coinInrPer1000.toLocaleString("en-IN")} · 1,000 {PARTY_WALLET_CONFIG.diamondName} = ₹{currencyConfig.diamondInrPer1000.toLocaleString("en-IN")} · Host earns 75% Diamonds on gifts.
                </p>
              )}
            </div>
          </div>

          {/* Segmented Sub-Tabs */}
          <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-2xl border border-stone-200 bg-white p-1">
            {(
              [
                { id: "coins", label: "Recharge" },
                { id: "withdraw", label: "Withdraw" },
                { id: "history", label: "History" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`h-11 rounded-xl text-xs font-extrabold transition-colors ${
                  tab === item.id
                    ? "bg-stone-950 text-white"
                    : "text-stone-600 hover:bg-stone-100"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Tab 1: Udan Coins Recharge Packs (Prices TBD) */}
          {tab === "coins" && (
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {packs.map((pack) => (
                  <div
                    key={pack.id}
                    className={`flex flex-col justify-between rounded-2xl border bg-white p-3.5 shadow-xs ${
                      pack.popular ? "border-amber-300" : "border-stone-200"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-stone-500">
                          {pack.title}
                        </span>
                        {pack.popular && (
                          <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-800">
                            HOT
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex items-center gap-1.5">
                        <Coins className="h-4 w-4 shrink-0 text-amber-500" />
                        <span className="font-mono-tabular text-base font-black text-stone-950">
                          {pack.coins.toLocaleString("en-IN")}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] font-semibold text-stone-400">
                        {pack.bonusLabel}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!canUseWallet || busyKey === pack.id}
                      onClick={() => void handlePackRecharge(pack.id)}
                      className={`mt-3 flex h-11 w-full items-center justify-center rounded-xl text-xs font-extrabold transition-colors ${
                        canUseWallet
                          ? "bg-stone-950 text-white hover:bg-stone-800 disabled:opacity-50"
                          : "cursor-not-allowed border border-stone-200 bg-stone-100 text-stone-500"
                      }`}
                    >
                      {busyKey === pack.id
                        ? "Adding..."
                        : canUseWallet
                          ? isTrialAdmin
                            ? `Trial +${pack.coins.toLocaleString("en-IN")}`
                            : pack.priceLabel
                          : `${pack.priceLabel} · Locked`}
                    </button>
                  </div>
                ))}
              </div>

              {canUseWallet && isTrialAdmin && (
                <div className="rounded-2xl border border-stone-200 bg-white p-4">
                  <p className="text-xs font-extrabold text-stone-900">
                    Admin Quick Trial Top-Up
                  </p>
                  <p className="mt-0.5 text-[11px] text-stone-500">
                    Add custom {PARTY_WALLET_CONFIG.coinName} for testing Live Gifts, Slot, or Ludo.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <input
                      type="number"
                      min={1}
                      max={1000000}
                      value={customTrialCoins}
                      onChange={(e) => setCustomTrialCoins(e.target.value)}
                      className="font-mono-tabular h-11 flex-1 rounded-xl border border-stone-300 bg-white px-3 text-sm font-bold text-stone-950 outline-none focus:border-stone-900"
                      placeholder="10000"
                    />
                    <button
                      type="button"
                      disabled={busyKey === "custom-recharge"}
                      onClick={() => void handleCustomRecharge()}
                      className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#E11D48] px-4 text-xs font-extrabold text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{busyKey === "custom-recharge" ? "Adding..." : "Add Coins"}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Royal Diamonds Withdrawal */}
          {tab === "withdraw" && (
            <div className="mt-4 space-y-3">
              {/* Monday & Wednesday Host Withdrawal Schedule Banner */}
              <div
                className={`flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-xs ${
                  withdrawalSchedule.isOpenToday
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-amber-200 bg-amber-50 text-amber-950"
                }`}
              >
                <Calendar
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    withdrawalSchedule.isOpenToday ? "text-emerald-600" : "text-amber-600"
                  }`}
                />
                <div className="min-w-0 leading-relaxed">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-extrabold">
                      Host Withdrawals: {PARTY_WALLET_CONFIG.withdrawalScheduleDays}
                    </span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-black uppercase ${
                        withdrawalSchedule.isOpenToday
                          ? "bg-emerald-600 text-white"
                          : "bg-amber-200 text-amber-950"
                      }`}
                    >
                      {withdrawalSchedule.isOpenToday
                        ? `Open (${withdrawalSchedule.currentIstDayName})`
                        : `Closed (${withdrawalSchedule.currentIstDayName})`}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] opacity-85">
                    {withdrawalSchedule.isOpenToday
                      ? `Today is an active payout window. Hosts earn 75% Royal Diamonds (₹${currencyConfig.diamondInrPer1000.toLocaleString("en-IN")} / 1K Diamonds).`
                      : `${withdrawalSchedule.nextWindowLabel} · Hosts earn 75% Royal Diamonds (₹${currencyConfig.diamondInrPer1000.toLocaleString("en-IN")} / 1K Diamonds).`}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-stone-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-extrabold text-stone-950">
                      Withdraw {PARTY_WALLET_CONFIG.diamondName}
                    </p>
                    <p className="text-xs text-stone-500">
                      Payout rate:{" "}
                      <span className="font-bold text-stone-700">
                        ₹{currencyConfig.diamondInrPer1000.toLocaleString("en-IN")} / 1,000
                      </span>{" "}
                      · Min {minWithdrawal.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="rounded-xl bg-rose-50 px-2.5 py-1.5 text-right">
                    <p className="text-[10px] font-bold text-rose-700">Available</p>
                    <p className="font-mono-tabular text-sm font-black text-stone-950">
                      {withdrawalDiamonds.toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>

                <div className="mt-3 space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-stone-700">
                        {PARTY_WALLET_CONFIG.diamondName} Amount
                      </label>
                      <span className="font-mono-tabular text-xs font-extrabold text-emerald-700">
                        Est.{" "}
                        {formatDiamondsInrValue(
                          Math.max(0, Number(withdrawDiamonds || 0)),
                          currencyConfig.diamondInrPer1000
                        )}
                      </span>
                    </div>
                    <input
                      type="number"
                      min={minWithdrawal}
                      value={withdrawDiamonds}
                      onChange={(e) => setWithdrawDiamonds(e.target.value)}
                      className="font-mono-tabular mt-1 h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-bold text-stone-950 outline-none focus:border-stone-900"
                      placeholder="1000"
                    />
                    <div className="mt-2 flex gap-2">
                      {[0.25, 0.5, 1].map((pct) => {
                        const targetAmt = Math.max(
                          minWithdrawal,
                          Math.floor(withdrawalDiamonds * pct)
                        );
                        return (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => setWithdrawDiamonds(String(targetAmt))}
                            className="h-9 flex-1 rounded-xl border border-stone-200 bg-stone-50 text-xs font-bold text-stone-700 hover:bg-stone-100"
                          >
                            {pct === 1 ? "Max" : `${Math.round(pct * 100)}%`}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-stone-700">Payout Method</label>
                    <select
                      value={payoutMethod}
                      onChange={(e) => setPayoutMethod(e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-900 outline-none focus:border-stone-900"
                    >
                      <option value="UPI / Bank (Trial)">UPI / Bank (Trial)</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Agency Settlement">Agency Settlement</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-stone-700">
                      UPI ID / Payout Account
                    </label>
                    <input
                      type="text"
                      value={payoutAccount}
                      onChange={(e) => setPayoutAccount(e.target.value)}
                      placeholder="name@upi or account ref"
                      className="mt-1 h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-950 outline-none focus:border-stone-900"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={!canUseWallet || !withdrawalSchedule.isOpenToday || busyKey === "withdraw"}
                    onClick={() => void handleSubmitWithdraw()}
                    className={`flex h-12 w-full items-center justify-center rounded-2xl text-sm font-extrabold transition-colors ${
                      canUseWallet && withdrawalSchedule.isOpenToday
                        ? "bg-[#E11D48] text-white hover:bg-rose-700 disabled:opacity-50"
                        : "cursor-not-allowed bg-stone-200 text-stone-500"
                    }`}
                  >
                    {busyKey === "withdraw"
                      ? "Submitting Request..."
                      : !canUseWallet
                        ? "Withdrawal Coming Soon (Admin Trial Only)"
                        : !withdrawalSchedule.isOpenToday
                          ? "Withdrawals Open Mon & Wed (IST)"
                          : "Submit Withdrawal Request"}
                  </button>
                </div>
              </div>

              {/* Withdrawal Requests History */}
              <div className="rounded-2xl border border-stone-200 bg-white p-4">
                <h4 className="text-xs font-extrabold text-stone-900">
                  Recent Withdrawal Requests
                </h4>
                {withdrawals.length === 0 ? (
                  <p className="mt-2 text-xs text-stone-500">
                    No withdrawal requests yet.
                  </p>
                ) : (
                  <div className="mt-2.5 space-y-2">
                    {withdrawals.map((req) => (
                      <div
                        key={req.requestId}
                        className="flex items-center justify-between gap-3 rounded-xl border border-stone-100 bg-stone-50/70 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-tabular text-xs font-black text-stone-900">
                              {req.diamonds.toLocaleString("en-IN")} Diamonds
                            </span>
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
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
                          <p className="truncate text-[11px] text-stone-500">
                            {req.payoutMethod} · {req.payoutAccount} · {req.rateLabel}
                          </p>
                          {req.adminNote && (
                            <p className="truncate text-[10px] text-stone-400">{req.adminNote}</p>
                          )}
                        </div>
                        <span className="font-mono-tabular shrink-0 text-[10px] font-bold text-stone-400">
                          {req.requestId}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Transaction Ledger */}
          {tab === "history" && (
            <div className="mt-4 rounded-2xl border border-stone-200 bg-white p-4">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-stone-600" />
                <h4 className="text-xs font-extrabold text-stone-900">
                  Wallet Transactions
                </h4>
              </div>

              {transactions.length === 0 ? (
                <p className="mt-3 text-xs text-stone-500">
                  No Wallet transactions recorded yet.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-stone-100">
                  {transactions.map((tx) => {
                    const isPositive = tx.amount >= 0;
                    const isDiamonds = tx.currency === "diamonds";
                    return (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                              isPositive
                                ? "bg-emerald-50 text-emerald-600"
                                : "bg-rose-50 text-rose-600"
                            }`}
                          >
                            {isPositive ? (
                              <ArrowDownLeft className="h-4 w-4" />
                            ) : (
                              <ArrowUpRight className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-stone-900">
                              {tx.note}
                            </p>
                            <p className="text-[10px] text-stone-400">
                              {new Date(tx.createdAtIso).toLocaleString()}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <p
                            className={`font-mono-tabular text-xs font-black ${
                              isPositive ? "text-emerald-600" : "text-rose-600"
                            }`}
                          >
                            {isPositive ? "+" : ""}
                            {tx.amount.toLocaleString("en-IN")}{" "}
                            {isDiamonds
                              ? PARTY_WALLET_CONFIG.diamondShortName
                              : PARTY_WALLET_CONFIG.coinShortName}
                          </p>
                          <p className="font-mono-tabular text-[10px] text-stone-400">
                            Bal {tx.balanceAfter.toLocaleString("en-IN")}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
