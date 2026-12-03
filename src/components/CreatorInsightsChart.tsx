import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Star, TrendingUp } from "lucide-react";
import type { CreatorFeedbackCategory, CreatorFeedbackRecord } from "../types/portal";

interface CreatorInsightsChartProps {
  feedback: CreatorFeedbackRecord[];
}

interface DayBucket {
  dateKey: string;
  label: string;
  fullDate: string;
  total: number;
  SUGGESTION: number;
  COMPLAINT: number;
  SUPPORT: number;
  APPRECIATION: number;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseFeedbackDate(record: CreatorFeedbackRecord): Date | null {
  if (record.created_at_iso) {
    const parsed = new Date(record.created_at_iso);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  if (record.submitted_at) {
    // Handle strings like "24 Nov 2026, 06:40 PM" or ISO strings
    const cleaned = record.submitted_at.replace(",", "");
    const direct = new Date(cleaned);
    if (!Number.isNaN(direct.getTime())) return direct;
    const datePart = record.submitted_at.split(",")[0]?.trim();
    if (datePart) {
      const parsedDateOnly = new Date(datePart);
      if (!Number.isNaN(parsedDateOnly.getTime())) return parsedDateOnly;
    }
  }
  return null;
}

const CATEGORY_META: {
  id: CreatorFeedbackCategory;
  label: string;
  color: string;
  swatchClass: string;
}[] = [
  { id: "SUGGESTION", label: "Suggestions", color: "#9F1239", swatchClass: "bg-[#9F1239]" },
  { id: "APPRECIATION", label: "Appreciation", color: "#C8923E", swatchClass: "bg-[#C8923E]" },
  { id: "SUPPORT", label: "Payout & Support", color: "#7C2D12", swatchClass: "bg-[#7C2D12]" },
  { id: "COMPLAINT", label: "Complaints", color: "#57534E", swatchClass: "bg-[#57534E]" },
];

export function CreatorInsightsChart({ feedback }: CreatorInsightsChartProps) {
  const [chartMode, setChartMode] = useState<"trend" | "category">("trend");

  const { dailySeries, stats, categoryCounts } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const bucketMap = new Map<string, DayBucket>();
    const orderedKeys: string[] = [];

    for (let offset = 29; offset >= 0; offset -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const key = toLocalDateKey(d);
      orderedKeys.push(key);
      bucketMap.set(key, {
        dateKey: key,
        label: d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
        fullDate: d.toLocaleDateString("en-GB", {
          weekday: "short",
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        total: 0,
        SUGGESTION: 0,
        COMPLAINT: 0,
        SUPPORT: 0,
        APPRECIATION: 0,
      });
    }

    const catTotals: Record<CreatorFeedbackCategory, number> = {
      SUGGESTION: 0,
      COMPLAINT: 0,
      SUPPORT: 0,
      APPRECIATION: 0,
    };

    let last30Total = 0;
    let ratingSum = 0;
    let ratingCount = 0;
    let resolvedCount = 0;

    for (const item of feedback) {
      const parsedDate = parseFeedbackDate(item);
      if (!parsedDate) continue;
      const key = toLocalDateKey(parsedDate);
      const bucket = bucketMap.get(key);
      if (!bucket) continue;

      bucket.total += 1;
      if (item.category in bucket) {
        bucket[item.category] += 1;
        catTotals[item.category] += 1;
      }
      last30Total += 1;
      ratingSum += Number(item.rating) || 0;
      ratingCount += 1;
      if (item.status === "RESOLVED") resolvedCount += 1;
    }

    const series = orderedKeys.map((k) => bucketMap.get(k)!);
    let peakDay = series[0];
    for (const row of series) {
      if (row.total > peakDay.total) peakDay = row;
    }

    return {
      dailySeries: series,
      categoryCounts: catTotals,
      stats: {
        last30Total,
        peakCount: peakDay?.total || 0,
        peakLabel: peakDay && peakDay.total > 0 ? peakDay.label : "—",
        avgRating: ratingCount > 0 ? (ratingSum / ratingCount).toFixed(1) : "—",
        resolvedPct: last30Total > 0 ? Math.round((resolvedCount / last30Total) * 100) : 0,
      },
    };
  }, [feedback]);

  return (
    <div className="space-y-5">
      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 divide-y divide-[#EDE2D4] rounded-2xl border border-[#E5D7C6] bg-white/90 shadow-[0_10px_30px_-18px_rgba(120,78,42,0.16)] sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:divide-white/8 dark:border-white/10 dark:bg-[#1D1A22] dark:shadow-none">
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
            30-Day Submissions
          </div>
          <div className="font-mono-tabular mt-1 text-2xl font-bold text-[#9F1239] dark:text-rose-400">
            {stats.last30Total}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
            Peak Activity Day
          </div>
          <div className="font-mono-tabular mt-1 text-2xl font-bold text-stone-900 dark:text-white">
            {stats.peakCount}{" "}
            <span className="text-xs font-semibold text-[#A16E24] dark:text-amber-300">
              {stats.peakLabel !== "—" ? `on ${stats.peakLabel}` : ""}
            </span>
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
            30-Day Avg Rating
          </div>
          <div className="font-mono-tabular mt-1 flex items-center gap-1.5 text-2xl font-bold text-[#A16E24] dark:text-amber-300">
            <span>{stats.avgRating}</span>
            <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
            Resolution Rate
          </div>
          <div className="font-mono-tabular mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {stats.resolvedPct}%
          </div>
        </div>
      </div>

      {/* Main 30-Day Recharts Card */}
      <div className="rounded-2xl border border-[#E5D7C6] bg-white/92 p-5 shadow-[0_12px_34px_-18px_rgba(120,78,42,0.16)] dark:border-white/10 dark:bg-[#1D1A22] dark:shadow-none sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#9F1239] dark:text-rose-400">
              Creator Insights · Rolling 30-Day Window
            </p>
            <h3 className="font-display mt-0.5 text-lg font-bold text-stone-900 dark:text-white">
              Feedback Submission Frequency
            </h3>
          </div>

          <div
            role="group"
            aria-label="Chart visualization mode"
            className="inline-flex items-center gap-1 rounded-xl border border-[#E5D7C6] bg-[#FAF4EC] p-1 dark:border-white/10 dark:bg-[#16141A]"
          >
            <button
              type="button"
              onClick={() => setChartMode("trend")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                chartMode === "trend"
                  ? "bg-[#9F1239] text-white shadow-xs"
                  : "text-stone-600 hover:text-stone-950 dark:text-stone-400 dark:hover:text-white"
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              <span>Daily Trend</span>
            </button>
            <button
              type="button"
              onClick={() => setChartMode("category")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                chartMode === "category"
                  ? "bg-[#9F1239] text-white shadow-xs"
                  : "text-stone-600 hover:text-stone-950 dark:text-stone-400 dark:hover:text-white"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>By Category</span>
            </button>
          </div>
        </div>

        {stats.last30Total === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-[#DFCBB3] bg-[#FCF8F2] p-6 text-center dark:border-white/10 dark:bg-white/[0.02]">
            <TrendingUp className="h-8 w-8 text-[#B88435]" />
            <p className="font-display mt-3 text-base font-bold text-stone-900 dark:text-white">
              No Feedback Logged in the Past 30 Days
            </p>
            <p className="mt-1 max-w-md text-xs text-stone-600 dark:text-stone-400">
              As soon as creators submit suggestions, complaints, or ratings from the portal, their daily frequency trend will plot here automatically.
            </p>
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === "trend" ? (
                <AreaChart
                  data={dailySeries}
                  margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="udanBurgundyArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#9F1239" stopOpacity={0.34} />
                      <stop offset="55%" stopColor="#C8923E" stopOpacity={0.14} />
                      <stop offset="95%" stopColor="#C8923E" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="rgba(180, 148, 108, 0.25)"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#78716C" }}
                    axisLine={{ stroke: "rgba(180, 148, 108, 0.35)" }}
                    tickLine={false}
                    minTickGap={22}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#78716C" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const row = payload[0].payload as DayBucket;
                      return (
                        <div className="rounded-xl border border-[#E5D7C6] bg-[#FFFDF9]/95 px-3.5 py-2.5 text-xs shadow-lg backdrop-blur-md dark:border-white/15 dark:bg-[#16141A]/95">
                          <div className="font-semibold text-stone-900 dark:text-white">
                            {row.fullDate}
                          </div>
                          <div className="font-mono-tabular mt-1 font-bold text-[#9F1239] dark:text-rose-400">
                            {row.total} Submission{row.total === 1 ? "" : "s"}
                          </div>
                          {row.total > 0 && (
                            <div className="mt-1.5 space-y-0.5 text-[11px] text-stone-600 dark:text-stone-300">
                              {row.SUGGESTION > 0 && <div>Suggestions: {row.SUGGESTION}</div>}
                              {row.APPRECIATION > 0 && <div>Appreciation: {row.APPRECIATION}</div>}
                              {row.SUPPORT > 0 && <div>Payout / Support: {row.SUPPORT}</div>}
                              {row.COMPLAINT > 0 && <div>Complaints: {row.COMPLAINT}</div>}
                            </div>
                          )}
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="#9F1239"
                    strokeWidth={2.5}
                    fill="url(#udanBurgundyArea)"
                    activeDot={{ r: 5, fill: "#C8923E", stroke: "#9F1239", strokeWidth: 2 }}
                  />
                </AreaChart>
              ) : (
                <BarChart
                  data={dailySeries}
                  margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="rgba(180, 148, 108, 0.25)"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#78716C" }}
                    axisLine={{ stroke: "rgba(180, 148, 108, 0.35)" }}
                    tickLine={false}
                    minTickGap={22}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#78716C" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const row = payload[0].payload as DayBucket;
                      return (
                        <div className="rounded-xl border border-[#E5D7C6] bg-[#FFFDF9]/95 px-3.5 py-2.5 text-xs shadow-lg backdrop-blur-md dark:border-white/15 dark:bg-[#16141A]/95">
                          <div className="font-semibold text-stone-900 dark:text-white">
                            {row.fullDate}
                          </div>
                          <div className="font-mono-tabular mt-1 font-bold text-[#9F1239] dark:text-rose-400">
                            Total: {row.total}
                          </div>
                          <div className="mt-1 space-y-0.5 text-[11px] text-stone-600 dark:text-stone-300">
                            <div>Suggestions: {row.SUGGESTION}</div>
                            <div>Appreciation: {row.APPRECIATION}</div>
                            <div>Payout / Support: {row.SUPPORT}</div>
                            <div>Complaints: {row.COMPLAINT}</div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  {CATEGORY_META.map((cat) => (
                    <Bar
                      key={cat.id}
                      dataKey={cat.id}
                      stackId="feedback"
                      fill={cat.color}
                      radius={[3, 3, 0, 0]}
                    />
                  ))}
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        )}

        {/* Category Mix Breakdown Footer */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#EFE5D8] pt-4 dark:border-white/8 sm:grid-cols-4">
          {CATEGORY_META.map((cat) => {
            const count = categoryCounts[cat.id];
            const pct =
              stats.last30Total > 0 ? Math.round((count / stats.last30Total) * 100) : 0;
            return (
              <div key={cat.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-stone-700 dark:text-stone-300">
                    {cat.label}
                  </span>
                  <span className="font-mono-tabular font-bold text-stone-900 dark:text-white">
                    {count}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1E8DC] dark:bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${cat.swatchClass}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
