import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Award, CheckCircle2, FileSignature, Search, Send, ShieldCheck } from "lucide-react";
import { lookupNocByQuery, submitNocLeaveRequest } from "../lib/api";
import type { LanguageCode, NocPolicyTier, NocRequestRecord } from "../types/portal";

interface NocPortalSectionProps {
  lang: LanguageCode;
  title: string;
  subtitle: string;
  tiers: NocPolicyTier[];
  onOpenCertificate: (record: NocRequestRecord) => void;
  onToast: (message: string) => void;
}

const STATUS_LABELS: Record<string, { text: string; className: string }> = {
  APPROVED: {
    text: "Approved · Certificate Ready",
    className: "text-emerald-700 dark:text-emerald-300",
  },
  PENDING: {
    text: "Pending Admin Verification",
    className: "text-amber-700 dark:text-amber-300",
  },
  REJECTED: {
    text: "Rejected · Contact Support",
    className: "text-rose-700 dark:text-rose-300",
  },
};

export function NocPortalSection({
  lang,
  title,
  subtitle,
  tiers,
  onOpenCertificate,
  onToast,
}: NocPortalSectionProps) {
  const [activeTab, setActiveTab] = useState<"apply" | "track">("apply");
  const [selectedTierRange, setSelectedTierRange] = useState<string>(tiers[0]?.level_range || "");

  // Form states
  const [hostId, setHostId] = useState("");
  const [hostName, setHostName] = useState("");
  const [contact, setContact] = useState("");
  const [paymentRef, setPaymentRef] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState<NocRequestRecord | null>(null);
  const [submitError, setSubmitError] = useState("");

  // Track states
  const [trackQuery, setTrackQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [trackResults, setTrackResults] = useState<NocRequestRecord[] | null>(null);
  const [trackError, setTrackError] = useState("");

  useEffect(() => {
    if (tiers.length > 0 && !tiers.some((t) => t.level_range === selectedTierRange)) {
      setSelectedTierRange(tiers[0].level_range);
    }
  }, [tiers, selectedTierRange]);

  const activeTier = tiers.find((t) => t.level_range === selectedTierRange) || tiers[0];

  const getGuaranteeText = (tier?: NocPolicyTier) => {
    if (!tier) return "Guaranteed Leave · Zero Objection";
    if (lang === "hi") return tier.guarantee_hi || tier.guarantee_en;
    if (lang === "hinglish") return tier.guarantee_hinglish || tier.guarantee_en;
    return tier.guarantee_en;
  };

  const handleSelectTierCard = (tierRange: string) => {
    setSelectedTierRange(tierRange);
    setActiveTab("apply");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    setSubmittedRecord(null);
    setSubmitting(true);

    try {
      const res = await submitNocLeaveRequest({
        hostId: hostId.trim(),
        hostName: hostName.trim(),
        levelRange: activeTier?.level_range || selectedTierRange,
        feeUsd: activeTier?.fee_usd || "",
        contact: contact.trim(),
        paymentRef: paymentRef.trim(),
        reason: reason.trim(),
      });
      setSubmittedRecord(res.request);
      setHostId("");
      setHostName("");
      setContact("");
      setPaymentRef("");
      setReason("");
      onToast(`NOC Request Submitted: ${res.request.request_id}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to submit NOC request.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSearch = async (queryOverride?: string) => {
    const q = (queryOverride ?? trackQuery).trim();
    if (!q) {
      onToast("Enter a Host ID or Request ID");
      return;
    }
    if (queryOverride !== undefined) {
      setTrackQuery(queryOverride);
    }
    setTrackError("");
    setSearching(true);
    try {
      const res = await lookupNocByQuery(q);
      setTrackResults(res.records);
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : "Lookup failed.");
    } finally {
      setSearching(false);
    }
  };

  return (
    <section id="nocSection" className="scroll-mt-24 pt-14">
      <div className="mb-6 flex flex-col justify-between gap-3 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
            Guaranteed Exit Rights · Zero Objection Policy
          </p>
          <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
            {title}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {subtitle}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-rose-200/70 bg-white/85 p-5 shadow-[0_12px_36px_-18px_rgba(190,24,93,0.16)] backdrop-blur-md dark:border-amber-400/20 dark:bg-[#171826]/90 dark:shadow-none sm:p-7">
        {/* 4 Guaranteed Leave Tiers */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tiers.map((tier) => {
            const isSelected = tier.level_range === activeTier?.level_range;
            return (
              <button
                key={tier.tier_id}
                type="button"
                onClick={() => handleSelectTierCard(tier.level_range)}
                className={`group rounded-xl border p-4 text-left transition-all duration-150 ${
                  isSelected
                    ? "border-amber-500 bg-gradient-to-br from-amber-50 to-rose-50/60 shadow-xs dark:border-amber-400 dark:from-amber-400/12 dark:to-rose-500/8"
                    : "border-rose-200/65 bg-white/75 hover:border-rose-300 hover:bg-rose-50/40 dark:border-white/10 dark:bg-white/[0.025] dark:hover:border-white/25 dark:hover:bg-white/[0.04]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span>{tier.level_range}</span>
                  {isSelected && (
                    <span className="text-amber-800 dark:text-amber-300">Selected</span>
                  )}
                </div>
                <div className="font-mono-tabular mt-2 text-3xl font-bold tracking-tight text-amber-700 dark:text-amber-300">
                  {tier.fee_usd}
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>{getGuaranteeText(tier)}</span>
                </p>
              </button>
            );
          })}
        </div>

        {/* Interactive Mode Switcher */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-y border-slate-200 py-4 dark:border-white/8">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-[#09090F]">
            <button
              type="button"
              onClick={() => setActiveTab("apply")}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap sm:text-sm ${
                activeTab === "apply"
                  ? "bg-rose-600 text-white dark:bg-rose-500"
                  : "text-slate-700 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              <FileSignature className="h-4 w-4" />
              <span>Apply for Leave / NOC</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("track")}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap sm:text-sm ${
                activeTab === "track"
                  ? "bg-rose-600 text-white dark:bg-rose-500"
                  : "text-slate-700 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              <Award className="h-4 w-4" />
              <span>Track &amp; Digital Certificate</span>
            </button>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-400">
            Official certificate unlocks automatically after Admin approval.
          </p>
        </div>

        {/* TAB 1: DIRECT LEAVE REQUEST FORM */}
        {activeTab === "apply" && (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="nocHostId"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Poppo Live Host ID *
                </label>
                <input
                  id="nocHostId"
                  type="text"
                  required
                  value={hostId}
                  onChange={(e) => setHostId(e.target.value)}
                  placeholder="e.g. 48291034"
                  className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-rose-600 focus:outline-none dark:border-white/12 dark:bg-[#09090F] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-rose-500"
                />
              </div>

              <div>
                <label
                  htmlFor="nocHostName"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Host Full Name *
                </label>
                <input
                  id="nocHostName"
                  type="text"
                  required
                  value={hostName}
                  onChange={(e) => setHostName(e.target.value)}
                  placeholder="Enter your Poppo Live profile name"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-rose-600 focus:outline-none dark:border-white/12 dark:bg-[#09090F] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-rose-500"
                />
              </div>

              <div>
                <label
                  htmlFor="nocTierSelect"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Live Streaming Level Tier *
                </label>
                <select
                  id="nocTierSelect"
                  required
                  value={selectedTierRange}
                  onChange={(e) => setSelectedTierRange(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-950 focus:border-rose-600 focus:outline-none dark:border-white/12 dark:bg-[#09090F] dark:text-white dark:focus:border-rose-500"
                >
                  {tiers.map((t) => (
                    <option
                      key={t.tier_id}
                      value={t.level_range}
                      className="bg-white text-slate-950 dark:bg-[#11111B] dark:text-white"
                    >
                      {t.level_range} — {t.fee_usd} (Guaranteed Leave)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="nocContact"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  WhatsApp / Contact Number
                </label>
                <input
                  id="nocContact"
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="+91 XXXXX XXXXX"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-rose-600 focus:outline-none dark:border-white/12 dark:bg-[#09090F] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-rose-500"
                />
              </div>

              <div>
                <label
                  htmlFor="nocPayRef"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Settlement / Payment Reference (Optional)
                </label>
                <input
                  id="nocPayRef"
                  type="text"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="Transaction ID / UTR / Note"
                  className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-rose-600 focus:outline-none dark:border-white/12 dark:bg-[#09090F] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-rose-500"
                />
              </div>

              <div>
                <label
                  htmlFor="nocReason"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Reason for Leave (Optional)
                </label>
                <input
                  id="nocReason"
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Personal / Schedule / Agency Switch"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-rose-600 focus:outline-none dark:border-white/12 dark:bg-[#09090F] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-rose-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-600/30 bg-emerald-50 px-4 py-3.5 dark:border-emerald-500/25 dark:bg-emerald-500/8">
              <div>
                <div className="text-sm font-semibold text-emerald-950 dark:text-white">
                  Selected Tier: {activeTier?.level_range || "Standard"}
                </div>
                <p className="text-xs text-emerald-800 dark:text-emerald-200/85">
                  Guaranteed release without objection plus verifiable Digital Leave Certificate upon Admin
                  approval.
                </p>
              </div>
              <div className="font-mono-tabular text-2xl font-bold text-emerald-800 dark:text-emerald-300">
                {activeTier?.fee_usd || "$300"}
              </div>
            </div>

            {submitError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-200">
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-shimmer inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 via-fuchsia-600 to-violet-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-rose-500/20 transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.99] disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              <span>{submitting ? "Submitting Request..." : "Submit Official Leave / NOC Request"}</span>
            </button>

            {submittedRecord && (
              <div className="rounded-xl border border-emerald-600/35 bg-emerald-50 p-4 dark:border-emerald-500/35 dark:bg-emerald-500/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-300">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Request Submitted Successfully</span>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-amber-800 dark:text-amber-300">
                    {submittedRecord.request_id} · PENDING VERIFICATION
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                  Host <strong>{submittedRecord.host_name}</strong> (ID:{" "}
                  <span className="font-mono-tabular">{submittedRecord.host_id}</span>) registered under{" "}
                  <strong>
                    {submittedRecord.level_range} ({submittedRecord.fee_usd})
                  </strong>
                  . Track approval and download your official certificate once confirmed by Admin.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("track");
                    void handleSearch(submittedRecord.request_id);
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 underline underline-offset-4 hover:text-amber-950 dark:text-amber-300 dark:hover:text-amber-200"
                >
                  <span>Track {submittedRecord.request_id} now</span>
                </button>
              </div>
            )}
          </form>
        )}

        {/* TAB 2: TRACK & DIGITAL CERTIFICATE */}
        {activeTab === "track" && (
          <div className="mt-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSearch();
              }}
              className="flex flex-col gap-3 sm:flex-row"
            >
              <input
                type="text"
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value)}
                placeholder="Enter Host ID (e.g. 48291034) or Request ID (e.g. REQ-260418)"
                className="font-mono-tabular flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-950 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none dark:border-white/14 dark:bg-[#09090F] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-amber-400"
              />
              <button
                type="submit"
                disabled={searching}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300 disabled:opacity-60 whitespace-nowrap"
              >
                <Search className="h-4 w-4" />
                <span>{searching ? "Checking..." : "Check Status"}</span>
              </button>
            </form>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
              <span>Quick sample lookup:</span>
              <button
                type="button"
                onClick={() => void handleSearch("48291034")}
                className="font-mono-tabular font-semibold text-amber-800 underline decoration-amber-700/40 underline-offset-4 hover:text-amber-950 dark:text-amber-300 dark:decoration-amber-300/40 dark:hover:text-amber-200"
              >
                48291034 (Approved NOC)
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => void handleSearch("51904412")}
                className="font-mono-tabular font-semibold text-slate-700 underline decoration-slate-400 underline-offset-4 hover:text-slate-950 dark:text-slate-300 dark:decoration-white/30 dark:hover:text-white"
              >
                51904412 (Pending Review)
              </button>
            </div>

            {trackError && (
              <div className="mt-4 rounded-xl border border-rose-500/35 bg-rose-50 p-4 text-sm text-rose-800 dark:bg-rose-500/10 dark:text-rose-200">
                {trackError}
              </div>
            )}

            {trackResults !== null && trackResults.length === 0 && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600 dark:border-white/10 dark:bg-[#09090F] dark:text-slate-400">
                No leave request found matching{" "}
                <strong className="font-mono-tabular text-slate-950 dark:text-white">
                  {trackQuery}
                </strong>
                . Verify your Host ID or submit a new leave request.
              </div>
            )}

            {trackResults && trackResults.length > 0 && (
              <div className="mt-5 space-y-4">
                {trackResults.map((rec) => {
                  const statusMeta = STATUS_LABELS[rec.status] || STATUS_LABELS.PENDING;
                  const isApproved = rec.status === "APPROVED";

                  return (
                    <div
                      key={rec.request_id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 dark:border-white/12 dark:bg-[#09090F]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-white/8">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <h4 className="font-display text-base font-bold text-slate-950 dark:text-white">
                            {rec.host_name}
                          </h4>
                          <span className="font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
                            Host ID {rec.host_id}
                          </span>
                        </div>
                        <span className={`text-xs font-bold ${statusMeta.className}`}>
                          {statusMeta.text}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                        <div>
                          <span className="block text-slate-500">Request ID</span>
                          <strong className="font-mono-tabular mt-0.5 block text-slate-900 dark:text-slate-100">
                            {rec.request_id}
                          </strong>
                        </div>
                        <div>
                          <span className="block text-slate-500">Level &amp; Fee</span>
                          <strong className="font-mono-tabular mt-0.5 block text-amber-800 dark:text-amber-300">
                            {rec.level_range} ({rec.fee_usd})
                          </strong>
                        </div>
                        <div>
                          <span className="block text-slate-500">Submitted</span>
                          <strong className="mt-0.5 block text-slate-800 dark:text-slate-200">
                            {rec.submitted_at}
                          </strong>
                        </div>
                        <div>
                          <span className="block text-slate-500">Certificate No</span>
                          <strong className="font-mono-tabular mt-0.5 block text-emerald-700 dark:text-emerald-300">
                            {isApproved ? rec.certificate_no : "Pending Issuance"}
                          </strong>
                        </div>
                      </div>

                      {rec.admin_note && (
                        <p className="mt-3 text-xs text-slate-700 dark:text-slate-300">
                          <span className="font-semibold text-slate-600 dark:text-slate-400">
                            Admin Note:{" "}
                          </span>
                          {rec.admin_note}
                        </p>
                      )}

                      {isApproved && (
                        <div className="mt-4">
                          <button
                            type="button"
                            onClick={() => onOpenCertificate(rec)}
                            className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
                          >
                            <Award className="h-4 w-4" />
                            <span>View &amp; Download Digital Leave Certificate</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
