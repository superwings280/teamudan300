import { ArrowUpRight, Check, Copy, Gauge, Target, Wallet, X } from "lucide-react";
import type { PortalConfig } from "../types/portal";

export type HubModalKind = "dashboard" | "earnings" | "missions" | null;

interface HubPreviewModalProps {
  kind: HubModalKind;
  config: PortalConfig;
  onClose: () => void;
  onCopyAgencyId: () => void;
}

const HUB_DETAILS: Record<
  Exclude<HubModalKind, null>,
  {
    title: string;
    subtitle: string;
    rows: { label: string; value: string; note: string }[];
  }
> = {
  dashboard: {
    title: "Creator Live Dashboard Standards",
    subtitle: "Active Poppo Live streaming targets and agency performance tiers for bound hosts.",
    rows: [
      { label: "Daily Minimum Broadcast", value: "2.0 Hours", note: "Eligible for daily consistency bonus" },
      { label: "Monthly Active Target", value: "20+ Days", note: "Unlocks agency leaderboard rewards" },
      { label: "Starter Gift Tier", value: "100,000 Beans", note: "Direct weekly payout settlement" },
      { label: "Agency Support SLA", value: "< 15 Mins", note: "24/7 creator manager desk" },
    ],
  },
  earnings: {
    title: "Earning History & Payout Structure",
    subtitle: "100% transparent Poppo Live host payout schedule with zero hidden agency cuts.",
    rows: [
      { label: "Bean Conversion Rate", value: "10,000 = $1", note: "Standard Poppo Live global rate" },
      { label: "Host Withdrawal Cycle", value: "Weekly", note: "Direct in-app wallet settlement" },
      { label: "PK Battle Multipliers", value: "+15% Bonus", note: "Scheduled agency PK brackets" },
      { label: "Referral Host Bonus", value: "Active", note: "Invite verified creators to Team Udan" },
    ],
  },
  missions: {
    title: "Today's Live Missions & PK Checklist",
    subtitle: "Complete daily broadcast objectives inside Poppo Live to maximize room visibility.",
    rows: [
      { label: "01. Open Live Room", value: "45+ Mins", note: "Warm up feed traffic during peak IST hours" },
      { label: "02. Complete 2 Friendly PKs", value: "2 Battles", note: "Boosts gift velocity and room rank" },
      { label: "03. New Follower Milestone", value: "+15 Fans", note: "Greet every joining viewer by name" },
      { label: "04. Submit Daily Screenshot", value: "Optional", note: "Eligible for agency weekly spotlight" },
    ],
  },
};

export function HubPreviewModal({ kind, config, onClose, onCopyAgencyId }: HubPreviewModalProps) {
  if (!kind) return null;

  const detail = HUB_DETAILS[kind];
  const Icon = kind === "dashboard" ? Gauge : kind === "earnings" ? Wallet : Target;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={detail.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/12 dark:bg-[#12121D]">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 dark:border-white/10 dark:bg-rose-500/15 dark:text-rose-400">
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                {detail.title}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{detail.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200 hover:text-slate-950 dark:border-white/12 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 divide-y divide-slate-200 border-y border-slate-200 dark:divide-white/8 dark:border-white/8">
          {detail.rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-4 py-3.5">
              <div>
                <div className="text-sm font-semibold text-slate-950 dark:text-white">{row.label}</div>
                <div className="text-xs text-slate-600 dark:text-slate-400">{row.note}</div>
              </div>
              <div className="font-mono-tabular shrink-0 text-sm font-bold text-amber-800 dark:text-amber-300">
                {row.value}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onCopyAgencyId}
            className="inline-flex items-center gap-2 rounded-lg border border-amber-600/40 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-400/35 dark:bg-amber-400/10 dark:text-amber-200 dark:hover:bg-amber-400/20 whitespace-nowrap"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy Agency ID ({config.AGENCY_ID})</span>
          </button>

          <a
            href={config.SUPPORT_URL || "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-500 dark:bg-rose-500 dark:hover:bg-rose-400 whitespace-nowrap"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Open Creator Academy</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
