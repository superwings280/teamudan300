import { useState } from "react";
import type { FormEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  Heart,
  HelpCircle,
  Lightbulb,
  MessageSquarePlus,
  Send,
  Star,
} from "lucide-react";
import { submitCreatorFeedback } from "../lib/api";
import type {
  CreatorFeedbackCategory,
  CreatorFeedbackRecord,
  LanguageCode,
} from "../types/portal";

interface CreatorFeedbackSectionProps {
  lang: LanguageCode;
  title: string;
  subtitle: string;
  onToast: (message: string) => void;
}

const CATEGORIES: {
  id: CreatorFeedbackCategory;
  icon: typeof Lightbulb;
  label: Record<LanguageCode, string>;
  hint: Record<LanguageCode, string>;
}[] = [
  {
    id: "SUGGESTION",
    icon: Lightbulb,
    label: { en: "Suggestion", hi: "सुझाव", hinglish: "Suggestion" },
    hint: { en: "New ideas & events", hi: "नए विचार और इवेंट्स", hinglish: "Naye ideas & events" },
  },
  {
    id: "COMPLAINT",
    icon: AlertTriangle,
    label: { en: "Complaint", hi: "शिकायत", hinglish: "Complaint" },
    hint: { en: "Report an issue", hi: "समस्या दर्ज करें", hinglish: "Issue report karein" },
  },
  {
    id: "SUPPORT",
    icon: HelpCircle,
    label: { en: "Payout / Support", hi: "सपोर्ट / भुगतान", hinglish: "Payout / Support" },
    hint: { en: "Agency help needed", hi: "एजेंसी सहायता", hinglish: "Manager help chahiye" },
  },
  {
    id: "APPRECIATION",
    icon: Heart,
    label: { en: "Appreciation", hi: "प्रशंसा", hinglish: "Appreciation" },
    hint: { en: "Share good vibes", hi: "अच्छा अनुभव", hinglish: "Good experience share karein" },
  },
];

export function CreatorFeedbackSection({
  lang,
  title,
  subtitle,
  onToast,
}: CreatorFeedbackSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const [category, setCategory] = useState<CreatorFeedbackCategory>("SUGGESTION");
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [anonymous, setAnonymous] = useState<boolean>(false);
  const [hostId, setHostId] = useState("");
  const [hostName, setHostName] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<CreatorFeedbackRecord | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setReceipt(null);

    if (message.trim().length < 4) {
      setError("Please share at least a brief message before submitting.");
      return;
    }
    if (!anonymous && !hostName.trim() && !hostId.trim()) {
      setError("Enter your Host Name or Poppo ID, or turn on Anonymous mode.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitCreatorFeedback({
        category,
        rating,
        hostId: hostId.trim(),
        hostName: hostName.trim(),
        anonymous,
        message: message.trim(),
      });
      setReceipt(res.record);
      setMessage("");
      if (!anonymous) {
        setHostId("");
        setHostName("");
      }
      onToast(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit feedback.");
    } finally {
      setSubmitting(false);
    }
  };

  const activeStars = hoverRating || rating;

  return (
    <motion.section
      id="feedbackSection"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="scroll-mt-24 pt-14"
    >
      <div className="mb-6">
        <p className="text-xs font-semibold tracking-wide text-[#9D2B48] dark:text-[#E5B869]">
          Direct to Management &amp; Live Sheet · Creator Voice
        </p>
        <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-stone-950 dark:text-stone-50 sm:text-3xl">
          {title}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-600 dark:text-stone-400">
          {subtitle}
        </p>
      </div>

      <div className="studio-glass-card rounded-2xl p-5 sm:p-7">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Category Picker */}
          <div>
            <span className="mb-2 block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {lang === "hi"
                ? "फ़ीडबैक श्रेणी चुनें *"
                : lang === "hinglish"
                  ? "Feedback Category Chunein *"
                  : "Select Feedback Category *"}
            </span>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {CATEGORIES.map((item) => {
                const Icon = item.icon;
                const selected = category === item.id;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setCategory(item.id)}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all ${
                      selected
                        ? "border-[#B8863B]/70 bg-gradient-to-br from-[#FAF2E4] to-[#F9ECEE]/75 shadow-[0_10px_24px_-16px_rgba(157,43,72,0.35)] dark:border-[#D4A85B]/60 dark:from-[#9D2B48]/20 dark:to-[#B8863B]/15"
                        : "border-[#E8DFD1] bg-[#FFFDF9]/85 hover:border-[#D6C3A5] dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/25"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                        selected
                          ? "bg-gradient-to-br from-[#9D2B48] to-[#7A1E36] text-[#FDFBF7] shadow-xs"
                          : "bg-[#F7EFE3] text-[#8F243F] dark:bg-white/6 dark:text-[#E5B869]"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-stone-950 dark:text-stone-50">
                        {item.label[lang]}
                      </span>
                      <span className="block truncate text-[11px] text-stone-500 dark:text-stone-400">
                        {item.hint[lang]}
                      </span>
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Star Rating + Anonymous Mode Row */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#E8DFD1] bg-[#FAF4EA]/75 p-4 dark:border-white/8 dark:bg-white/[0.03] sm:flex-row sm:items-center">
            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === "hi"
                  ? "एजेंसी अनुभव रेटिंग"
                  : lang === "hinglish"
                    ? "Agency Experience Rating"
                    : "Rate Your Agency Experience"}
              </span>
              <div
                className="mt-1.5 flex items-center gap-1"
                role="radiogroup"
                aria-label="Rating out of 5 stars"
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setRating(star)}
                    aria-label={`${star} star${star > 1 ? "s" : ""}`}
                    aria-checked={rating === star}
                    role="radio"
                    className="rounded-md p-1 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-rose-500"
                  >
                    <Star
                      className={`h-5 w-5 transition-colors ${
                        star <= activeStars
                          ? "fill-amber-400 text-amber-500"
                          : "text-slate-300 dark:text-slate-600"
                      }`}
                    />
                  </button>
                ))}
                <span className="font-mono-tabular ml-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                  {rating}/5
                </span>
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#E5D9C7] bg-[#FFFDF9] px-3.5 py-2.5 text-xs font-semibold text-stone-800 shadow-2xs dark:border-white/12 dark:bg-[#1A1820] dark:text-stone-200">
              <input
                type="checkbox"
                checked={anonymous}
                onChange={(e) => setAnonymous(e.target.checked)}
                className="h-4 w-4 accent-[#9D2B48]"
              />
              <EyeOff className="h-3.5 w-3.5 text-[#9D2B48] dark:text-[#E5B869]" />
              <span>
                {lang === "hi"
                  ? "गुमनाम रूप से भेजें (Anonymous)"
                  : lang === "hinglish"
                    ? "Anonymous Feedback Bhejein"
                    : "Submit Anonymously"}
              </span>
            </label>
          </div>

          {/* Host Identity Fields (Hidden cleanly when Anonymous is toggled on) */}
          {!anonymous && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="fbHostId"
                  className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300"
                >
                  Poppo Live Host ID
                </label>
                <input
                  id="fbHostId"
                  type="text"
                  value={hostId}
                  onChange={(e) => setHostId(e.target.value)}
                  placeholder="e.g. 48291034"
                  className="font-mono-tabular w-full rounded-xl border border-[#E4D9C8] bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-stone-950 placeholder:text-stone-400 focus:border-[#B8863B] focus:outline-none dark:border-white/12 dark:bg-[#191720] dark:text-stone-50 dark:placeholder:text-stone-500"
                />
              </div>

              <div>
                <label
                  htmlFor="fbHostName"
                  className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300"
                >
                  Creator / Host Name
                </label>
                <input
                  id="fbHostName"
                  type="text"
                  value={hostName}
                  onChange={(e) => setHostName(e.target.value)}
                  placeholder="Enter your Poppo profile name"
                  className="w-full rounded-xl border border-[#E4D9C8] bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-stone-950 placeholder:text-stone-400 focus:border-[#B8863B] focus:outline-none dark:border-white/12 dark:bg-[#191720] dark:text-stone-50 dark:placeholder:text-stone-500"
                />
              </div>
            </div>
          )}

          {/* Feedback Message Box */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="fbMessage"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {lang === "hi"
                  ? "आपका संदेश / सुझाव या शिकायत *"
                  : lang === "hinglish"
                    ? "Apna Suggestion ya Complaint Likhein *"
                    : "Your Suggestion, Complaint, or Note *"}
              </label>
              <span className="font-mono-tabular text-[11px] text-slate-500">
                {message.length}/2000
              </span>
            </div>
            <textarea
              id="fbMessage"
              rows={4}
              required
              maxLength={2000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                lang === "hi"
                  ? "अपनी बात विस्तार से लिखें ताकि हमारी टीम तुरंत कार्रवाई कर सके..."
                  : lang === "hinglish"
                    ? "Apna message detail me likhein taaki Team Udan management turant help kar sake..."
                    : "Share details about your suggestion, streaming setup request, payout query, or issue..."
              }
              className="w-full rounded-xl border border-[#E4D9C8] bg-[#FFFDF9] px-4 py-3 text-sm text-stone-950 placeholder:text-stone-400 focus:border-[#B8863B] focus:outline-none dark:border-white/12 dark:bg-[#191720] dark:text-stone-50 dark:placeholder:text-stone-500"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#9D2B48]/30 bg-[#F9ECEE] px-4 py-3 text-xs font-semibold text-[#7A1E36] dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="inline-flex items-center gap-1.5 text-xs text-stone-600 dark:text-stone-400">
              <MessageSquarePlus className="h-3.5 w-3.5 text-[#9D2B48] dark:text-[#E5B869]" />
              <span>Logged directly into Admin Inbox &amp; synced to Google Sheet.</span>
            </p>

            <motion.button
              whileHover={{ y: -2, scale: 1.015 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={submitting}
              className="btn-luxury-primary btn-shimmer inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-[#FDFBF7] disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              <span>{submitting ? "Sending..." : "Submit Creator Feedback"}</span>
            </motion.button>
          </div>

          {/* Instant Receipt Banner */}
          {receipt && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-4 dark:border-emerald-500/35 dark:bg-emerald-500/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Thank you! Your feedback has been recorded.</span>
                </div>
                <span className="font-mono-tabular text-xs font-semibold text-amber-800 dark:text-amber-300">
                  {receipt.feedback_id} · {receipt.sheet_synced ? "Synced to Google Sheet" : "Saved in Admin Inbox"}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-300">
                Category: <strong>{receipt.category}</strong> · Rating:{" "}
                <strong className="font-mono-tabular">{receipt.rating}/5</strong> · Sender:{" "}
                <strong>{receipt.anonymous ? "Anonymous Creator" : receipt.host_name}</strong>
              </p>
            </div>
          )}
        </form>
      </div>
    </motion.section>
  );
}
