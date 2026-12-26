import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Clock,
  Copy,
  MessageCircle,
  Send,
  Smile,
  Trash2,
  User,
  X,
} from "lucide-react";
import type {
  PartyDirectMessage,
  PartyDmThreadSummary,
  PartyPublicUserCard,
} from "../types/party";
import { formatSmartMessageTime } from "../lib/partyEngine";
import { PartyAvatar, PartyLevelBadge } from "./PartyLevelBadge";
import { PartyVerifiedVBadge } from "./PartyVerifiedVBadge";

interface PartyPmModalProps {
  open: boolean;
  onClose: () => void;
  myPartyId: string;
  threads: PartyDmThreadSummary[];
  loadingThreads: boolean;
  activePartner: PartyPublicUserCard | null;
  messages: PartyDirectMessage[];
  loadingMessages: boolean;
  sending: boolean;
  deletingMessageId?: string | null;
  onSelectPartner: (partnerPartyId: string) => void;
  onBackToInbox: () => void;
  onSendMessage: (toPartyId: string, text: string) => Promise<boolean>;
  onClearConversation: (partnerPartyId: string) => void;
  onDeleteMessage: (messageId: string, partnerPartyId: string) => void;
  onReactMessage?: (messageId: string, emoji: string) => void;
  onInspectUser: (partyId: string) => void;
}

const QUICK_REACTIONS = ["❤️", "😂", "😮", "👍", "🔥", "😢"] as const;
const COMPOSER_EMOJIS = [
  "😊", "❤️", "😂", "🔥", "😍", "🥺",
  "👍", "🙏", "🎉", "🌹", "✨", "😎",
] as const;

function formatPmTime(iso: string, includeTimeForPast = false): string {
  return formatSmartMessageTime(iso, { includeTimeForPast });
}

function getDateDividerLabel(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startMsg = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
  const diffDays = Math.round((startToday - startMsg) / (24 * 60 * 60 * 1000));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return dt.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function groupMessageReactions(
  reactions: Record<string, string> | undefined,
  myPartyId: string
): Array<{ emoji: string; count: number; reactedByMe: boolean }> {
  if (!reactions) return [];
  const counts = new Map<string, { count: number; reactedByMe: boolean }>();
  const myLower = myPartyId.toLowerCase();
  for (const [pid, emoji] of Object.entries(reactions)) {
    if (!emoji) continue;
    const prev = counts.get(emoji) || { count: 0, reactedByMe: false };
    prev.count += 1;
    if (pid.toLowerCase() === myLower) prev.reactedByMe = true;
    counts.set(emoji, prev);
  }
  return Array.from(counts.entries()).map(([emoji, info]) => ({
    emoji,
    count: info.count,
    reactedByMe: info.reactedByMe,
  }));
}

export function PartyPmModal({
  open,
  onClose,
  myPartyId,
  threads,
  loadingThreads,
  activePartner,
  messages,
  loadingMessages,
  sending,
  deletingMessageId = null,
  onSelectPartner,
  onBackToInbox,
  onSendMessage,
  onClearConversation,
  onDeleteMessage,
  onReactMessage,
  onInspectUser,
}: PartyPmModalProps) {
  const [draft, setDraft] = useState("");
  const [confirmClearPartnerId, setConfirmClearPartnerId] = useState<string | null>(null);
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [showEmojiTray, setShowEmojiTray] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open && activePartner && !selectedMsgId) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [open, activePartner, messages.length, selectedMsgId]);

  useEffect(() => {
    if (!confirmClearPartnerId) return;
    const timer = window.setTimeout(() => setConfirmClearPartnerId(null), 3500);
    return () => window.clearTimeout(timer);
  }, [confirmClearPartnerId]);

  useEffect(() => {
    if (!open) {
      setConfirmClearPartnerId(null);
      setSelectedMsgId(null);
      setShowEmojiTray(false);
    }
  }, [open]);

  useEffect(() => {
    setSelectedMsgId(null);
    setShowEmojiTray(false);
  }, [activePartner?.partyId]);

  useEffect(() => {
    if (!selectedMsgId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedMsgId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedMsgId]);

  // Group messages with smart day separators & consecutive-sender spacing
  const decoratedMessages = useMemo(() => {
    let lastDay = "";
    return messages.map((m, idx) => {
      const day = getDateDividerLabel(m.createdAtIso);
      const showDay = Boolean(day && day !== lastDay);
      lastDay = day;
      const prev = idx > 0 ? messages[idx - 1] : null;
      const sameSenderAsPrev =
        !showDay &&
        Boolean(prev) &&
        prev!.fromPartyId.toLowerCase() === m.fromPartyId.toLowerCase();
      return { msg: m, showDay, dayLabel: day, sameSenderAsPrev, idx };
    });
  }, [messages]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activePartner) return;
    const text = draft.trim();
    if (!text || sending) return;
    setShowEmojiTray(false);
    const ok = await onSendMessage(activePartner.partyId, text);
    if (ok) {
      setDraft("");
    }
  };

  const handleCopyMessage = (msg: PartyDirectMessage) => {
    navigator.clipboard?.writeText(msg.text).catch(() => {});
    setCopiedMsgId(msg.id);
    window.setTimeout(() => {
      setCopiedMsgId((cur) => (cur === msg.id ? null : cur));
      setSelectedMsgId((cur) => (cur === msg.id ? null : cur));
    }, 650);
  };

  return (
    <div className="fixed inset-0 z-[212] flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#F7F3F6] text-stone-900">
      <div className="flex h-full w-full flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="relative z-30 flex shrink-0 items-center justify-between gap-2 border-b border-stone-200/80 bg-white/95 px-3 py-2.5 pt-[max(0.65rem,env(safe-area-inset-top))] backdrop-blur-md sm:px-6">
          <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-2">
            {activePartner ? (
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmClearPartnerId(null);
                    setSelectedMsgId(null);
                    onBackToInbox();
                  }}
                  aria-label="Back to messages inbox"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-stone-200/80 bg-stone-50 text-stone-700 transition hover:bg-stone-100"
                >
                  <ArrowLeft className="h-4.5 w-4.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onInspectUser(activePartner.partyId)}
                  className="flex min-w-0 items-center gap-2.5 text-left"
                >
                  <PartyAvatar
                    dp={activePartner.dp}
                    name={activePartner.name}
                    size="sm"
                    level={activePartner.level}
                    frameId={activePartner.equippedFrameId}
                    showFrame
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-black tracking-tight text-stone-900">
                        {activePartner.name}
                      </p>
                      <PartyVerifiedVBadge badge={activePartner.verifiedBadge} size="xs" />
                      <PartyLevelBadge level={activePartner.level} size="xs" />
                    </div>
                    <p className="font-mono-tabular text-[10px] font-medium text-stone-500">
                      {activePartner.partyId}
                      {activePartner.isFriendWithMe ? " · Friend" : ""}
                    </p>
                  </div>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-stone-200/80 bg-stone-50 text-stone-700 transition hover:bg-stone-100"
                >
                  <ArrowLeft className="h-4.5 w-4.5" />
                </button>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-rose-700 text-white shadow-sm">
                  <MessageCircle className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h3 className="font-display text-base font-black tracking-tight text-stone-900">
                    Messages
                  </h3>
                  <p className="text-[11px] font-medium text-stone-500">
                    Tap any message to react or delete
                  </p>
                </div>
              </div>
            )}

            <div className="flex shrink-0 items-center gap-1.5">
              {activePartner && messages.length > 0 && (
                confirmClearPartnerId === activePartner.partyId ? (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmClearPartnerId(null);
                      onClearConversation(activePartner.partyId);
                    }}
                    className="flex h-9 items-center gap-1 whitespace-nowrap rounded-xl bg-rose-600 px-3 text-[11px] font-black text-white shadow-sm hover:bg-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear Chat?</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearPartnerId(activePartner.partyId)}
                    title="Clear conversation"
                    aria-label="Clear chat"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200/80 bg-stone-50 text-stone-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close private messages"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200/80 bg-stone-50 text-stone-700 transition hover:bg-stone-100"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>
        </div>

        {/* View 1: Inbox Threads List */}
        {!activePartner ? (
          <div
            className="flex-1 overflow-y-auto px-3 py-4 sm:px-6"
            style={{
              background:
                "radial-gradient(circle at 12% 0%, rgba(244,63,94,0.08), transparent 42%), radial-gradient(circle at 90% 100%, rgba(99,102,241,0.07), transparent 46%), #F7F3F6",
            }}
          >
            <div className="mx-auto w-full max-w-3xl">
              {loadingThreads ? (
                <div className="py-12 text-center text-xs font-medium text-stone-500">
                  Loading conversations…
                </div>
              ) : threads.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-stone-300/80 bg-white/80 px-5 py-16 text-center shadow-xs">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
                    <MessageCircle className="h-7 w-7" />
                  </span>
                  <p className="mt-3.5 text-sm font-black text-stone-900">
                    No Messages Yet
                  </p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-stone-500">
                    Open any profile or Friends list and tap{" "}
                    <span className="font-bold text-rose-600">Message</span> to start chatting.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {threads.map((thread) => {
                    const isMineLast =
                      thread.lastMessage.fromPartyId.toLowerCase() ===
                      myPartyId.toLowerCase();
                    const isConfirmingClear =
                      confirmClearPartnerId === thread.partner.partyId;
                    return (
                      <div
                        key={thread.conversationId}
                        className={`flex min-h-[70px] w-full items-center gap-2 rounded-2xl border p-3 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition ${
                          thread.unreadCount > 0
                            ? "border-rose-200 bg-gradient-to-r from-rose-50/90 to-white"
                            : "border-white bg-white/95 hover:border-rose-100"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmClearPartnerId(null);
                            onSelectPartner(thread.partner.partyId);
                          }}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <PartyAvatar
                            dp={thread.partner.dp}
                            name={thread.partner.name}
                            size="md"
                            level={thread.partner.level}
                            frameId={thread.partner.equippedFrameId}
                            showFrame
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <span className="truncate text-[14.5px] font-black tracking-tight text-stone-900">
                                  {thread.partner.name}
                                </span>
                                <PartyVerifiedVBadge badge={thread.partner.verifiedBadge} size="xs" />
                                <PartyLevelBadge level={thread.partner.level} size="xs" />
                              </div>
                              <span className="font-mono-tabular shrink-0 text-[10px] font-semibold text-stone-400">
                                {formatPmTime(thread.lastMessage.createdAtIso)}
                              </span>
                            </div>
                            <div className="mt-1 flex items-center justify-between gap-2">
                              <p
                                className={`flex min-w-0 items-center gap-1 truncate text-[12.5px] ${
                                  thread.unreadCount > 0
                                    ? "font-bold text-stone-800"
                                    : "font-medium text-stone-500"
                                }`}
                              >
                                {isMineLast &&
                                  (thread.lastMessage.read ? (
                                    <CheckCheck
                                      className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                                      aria-label="Seen"
                                    />
                                  ) : (
                                    <Check
                                      className="h-3.5 w-3.5 shrink-0 text-stone-400"
                                      aria-label="Sent"
                                    />
                                  ))}
                                <span className="truncate">
                                  {isMineLast ? "You: " : ""}
                                  {thread.lastMessage.text}
                                </span>
                              </p>
                              {thread.unreadCount > 0 && (
                                <span className="font-mono-tabular inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-rose-700 px-1.5 text-[10px] font-black text-white shadow-xs">
                                  {thread.unreadCount}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>

                        {isConfirmingClear ? (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmClearPartnerId(null);
                              onClearConversation(thread.partner.partyId);
                            }}
                            className="flex h-9 shrink-0 items-center gap-1 rounded-xl bg-rose-600 px-2.5 text-[10px] font-black text-white shadow-xs hover:bg-rose-700"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Clear?</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmClearPartnerId(thread.partner.partyId)}
                            title={`Clear chat with ${thread.partner.name}`}
                            aria-label={`Clear chat with ${thread.partner.name}`}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-stone-400 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] font-medium text-stone-400">
                <Clock className="h-3 w-3" />
                <span>Messages automatically clear after 7 days</span>
              </div>
            </div>
          </div>
        ) : (
          /* View 2: Attractive Active 1-on-1 Chat Thread */
          <>
            <div
              onClick={() => {
                if (selectedMsgId) setSelectedMsgId(null);
                if (showEmojiTray) setShowEmojiTray(false);
              }}
              className="relative flex-1 overflow-y-auto px-3 py-4 sm:px-6"
              style={{
                background:
                  "radial-gradient(circle at 85% 8%, rgba(244,63,94,0.11), transparent 44%), radial-gradient(circle at 12% 85%, rgba(99,102,241,0.09), transparent 48%), linear-gradient(180deg, #FAF6F9 0%, #F3EEF5 100%)",
              }}
            >
              <div className="mx-auto flex w-full max-w-3xl flex-col pb-4">
                {/* Quiet 7-day auto-clean notice */}
                <div className="mb-3 flex items-center justify-center">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1 text-[10px] font-semibold text-stone-500 shadow-[0_1px_4px_rgba(0,0,0,0.04)] backdrop-blur-xs">
                    <Clock className="h-3 w-3 text-rose-500" />
                    <span>Messages auto-clear after 7 days</span>
                  </span>
                </div>

                {loadingMessages ? (
                  <div className="py-12 text-center text-xs font-medium text-stone-500">
                    Loading messages…
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-rose-500 shadow-sm">
                      <User className="h-7 w-7" />
                    </span>
                    <p className="mt-3 text-sm font-black text-stone-900">
                      Say hi to {activePartner.name}
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      Tap any message anytime to react with emoji or delete.
                    </p>
                  </div>
                ) : (
                  decoratedMessages.map(({ msg: m, showDay, dayLabel, sameSenderAsPrev, idx }) => {
                    const mine = m.fromPartyId.toLowerCase() === myPartyId.toLowerCase();
                    const isDeleting = deletingMessageId === m.id;
                    const isSelected = selectedMsgId === m.id;
                    const reactionGroups = groupMessageReactions(m.reactions, myPartyId);
                    const hasReactions = reactionGroups.length > 0;
                    const showBelow = idx === 0;

                    return (
                      <div key={m.id}>
                        {showDay && (
                          <div className="my-3.5 flex items-center justify-center">
                            <span className="rounded-lg bg-stone-900/6 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-stone-500">
                              {dayLabel}
                            </span>
                          </div>
                        )}

                        <div
                          className={`relative flex flex-col ${mine ? "items-end" : "items-start"} ${
                            sameSenderAsPrev ? "mt-1.5" : "mt-3"
                          } ${hasReactions ? "mb-3.5" : ""}`}
                        >
                          {/* Floating Tap-to-Reveal Action Bar (Emoji Reactions + Copy + Delete) */}
                          <AnimatePresence>
                            {isSelected && (
                              <motion.div
                                initial={{ opacity: 0, scale: 0.88, y: showBelow ? -6 : 6 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.88, y: showBelow ? -6 : 6 }}
                                transition={{ type: "spring", stiffness: 460, damping: 28 }}
                                onClick={(e) => e.stopPropagation()}
                                className={`absolute z-40 flex max-w-[calc(100vw-24px)] items-center gap-0.5 rounded-2xl border border-stone-200/90 bg-white px-1.5 py-1 shadow-[0_14px_34px_rgba(15,23,42,0.18)] sm:px-2 sm:py-1.5 ${
                                  showBelow ? "top-full mt-2" : "bottom-full mb-2"
                                } ${mine ? "right-0" : "left-0"}`}
                              >
                                {QUICK_REACTIONS.map((emoji) => {
                                  const pickedByMe = m.reactions?.[myPartyId] === emoji;
                                  return (
                                    <button
                                      key={emoji}
                                      type="button"
                                      onClick={() => {
                                        onReactMessage?.(m.id, emoji);
                                        setSelectedMsgId(null);
                                      }}
                                      aria-label={`React ${emoji}`}
                                      className={`flex h-8 w-8 items-center justify-center rounded-xl text-[18px] transition-transform hover:scale-125 active:scale-95 sm:h-9 sm:w-9 sm:text-[19px] ${
                                        pickedByMe
                                          ? "bg-rose-100 ring-1 ring-rose-300"
                                          : "hover:bg-stone-100"
                                      }`}
                                    >
                                      {emoji}
                                    </button>
                                  );
                                })}

                                <span className="mx-0.5 h-5 w-px bg-stone-200 sm:mx-1" />

                                <button
                                  type="button"
                                  onClick={() => handleCopyMessage(m)}
                                  title="Copy message"
                                  aria-label="Copy message"
                                  className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-600 transition hover:bg-stone-100 hover:text-stone-900 sm:h-9 sm:w-9"
                                >
                                  {copiedMsgId === m.id ? (
                                    <Check className="h-4 w-4 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-4 w-4" />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => {
                                    setSelectedMsgId(null);
                                    onDeleteMessage(m.id, activePartner.partyId);
                                  }}
                                  title="Delete message"
                                  aria-label="Delete message"
                                  className="flex h-8 w-8 items-center justify-center rounded-xl text-rose-600 transition hover:bg-rose-50 disabled:opacity-40 sm:h-9 sm:w-9"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {/* Clean Attractive Message Bubble (Tap to open reactions & delete!) */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedMsgId((cur) => (cur === m.id ? null : m.id));
                            }}
                            className={`relative max-w-[82%] cursor-pointer px-4 py-2.5 text-left transition-all duration-150 focus:outline-none sm:max-w-[70%] ${
                              isSelected ? "scale-[1.02] ring-2 ring-rose-400/70 ring-offset-2" : "active:scale-[0.99]"
                            } ${
                              mine
                                ? "rounded-[22px] rounded-br-[6px] text-white shadow-[0_6px_18px_rgba(190,18,60,0.22)]"
                                : "rounded-[22px] rounded-bl-[6px] border border-stone-200/80 bg-white text-[#1C1917] shadow-[0_4px_14px_rgba(15,23,42,0.06)]"
                            }`}
                            style={
                              mine
                                ? {
                                    background:
                                      "linear-gradient(135deg, #F43F5E 0%, #E11D48 52%, #9F1239 100%)",
                                  }
                                : undefined
                            }
                          >
                            <p className="whitespace-pre-wrap break-words text-[14.5px] font-medium leading-[1.48] tracking-[-0.005em]">
                              {m.text}
                            </p>
                            <div
                              className={`mt-1 flex items-center gap-1 ${
                                mine ? "justify-end" : "justify-end"
                              }`}
                            >
                              <span
                                className={`font-mono-tabular text-[10px] font-medium ${
                                  mine ? "text-rose-100/90" : "text-stone-400"
                                }`}
                              >
                                {formatPmTime(m.createdAtIso, true)}
                              </span>
                              {mine &&
                                (m.read ? (
                                  <CheckCheck
                                    className="h-3.5 w-3.5 text-emerald-200"
                                    aria-label="Seen"
                                  />
                                ) : (
                                  <Check
                                    className="h-3.5 w-3.5 text-rose-100/80"
                                    aria-label="Sent"
                                  />
                                ))}
                            </div>

                            {/* Live Emoji Reaction Badges docked on bubble corner */}
                            {hasReactions && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className={`absolute -bottom-3.5 flex items-center gap-1 ${
                                  mine ? "right-2.5" : "left-2.5"
                                }`}
                              >
                                {reactionGroups.map((rg) => (
                                  <span
                                    key={rg.emoji}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => onReactMessage?.(m.id, rg.emoji)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        onReactMessage?.(m.id, rg.emoji);
                                      }
                                    }}
                                    className={`inline-flex cursor-pointer items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[12px] leading-none shadow-sm transition hover:scale-110 ${
                                      rg.reactedByMe
                                        ? "border-rose-300 bg-rose-50 text-rose-700"
                                        : "border-stone-200 bg-white text-stone-700"
                                    }`}
                                  >
                                    <span>{rg.emoji}</span>
                                    {rg.count > 1 && (
                                      <span className="font-mono-tabular text-[10px] font-black">
                                        {rg.count}
                                      </span>
                                    )}
                                  </span>
                                ))}
                              </div>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>
            </div>

            {/* Composer with quick Emoji tray */}
            <div className="relative z-30 shrink-0 border-t border-stone-200/80 bg-white/95 px-3 py-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:px-6">
              <AnimatePresence>
                {showEmojiTray && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    transition={{ duration: 0.16 }}
                    className="mx-auto mb-2 grid w-full max-w-3xl grid-cols-6 gap-1.5 rounded-2xl border border-stone-200 bg-white p-2 shadow-sm sm:grid-cols-12"
                  >
                    {COMPOSER_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          setDraft((d) => `${d}${em}`.slice(0, 500));
                          inputRef.current?.focus();
                        }}
                        className="flex h-9 items-center justify-center rounded-xl text-xl transition hover:scale-110 hover:bg-rose-50"
                      >
                        {em}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              <form
                onSubmit={(e) => void handleSubmit(e)}
                className="mx-auto flex w-full max-w-3xl items-center gap-2"
              >
                <div className="flex flex-1 items-center gap-1.5 rounded-2xl border border-stone-200 bg-[#F7F3F6] px-2 py-1 transition focus-within:border-rose-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-rose-200/60">
                  <button
                    type="button"
                    onClick={() => setShowEmojiTray((v) => !v)}
                    aria-label="Toggle emoji picker"
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                      showEmojiTray
                        ? "bg-rose-100 text-rose-600"
                        : "text-stone-500 hover:bg-stone-200/60 hover:text-stone-700"
                    }`}
                  >
                    <Smile className="h-5 w-5" />
                  </button>
                  <input
                    ref={inputRef}
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    maxLength={500}
                    placeholder={`Write to ${activePartner.name}…`}
                    className="h-9 flex-1 bg-transparent pr-2 text-[14.5px] font-medium text-stone-900 placeholder:text-stone-400 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  aria-label="Send private message"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 via-rose-600 to-rose-800 text-white shadow-[0_6px_16px_rgba(225,29,72,0.3)] transition hover:brightness-105 active:scale-95 disabled:opacity-40"
                >
                  <Send className="h-4.5 w-4.5" />
                </button>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
