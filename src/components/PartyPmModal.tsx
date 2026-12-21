import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  MessageCircle,
  Send,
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
  onInspectUser: (partyId: string) => void;
}

function formatPmTime(iso: string, includeTimeForPast = false): string {
  return formatSmartMessageTime(iso, { includeTimeForPast });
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
  onInspectUser,
}: PartyPmModalProps) {
  const [draft, setDraft] = useState("");
  const [confirmClearPartnerId, setConfirmClearPartnerId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && activePartner) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [open, activePartner, messages.length]);

  useEffect(() => {
    if (!confirmClearPartnerId) return;
    const timer = window.setTimeout(() => setConfirmClearPartnerId(null), 3500);
    return () => window.clearTimeout(timer);
  }, [confirmClearPartnerId]);

  useEffect(() => {
    if (!open) {
      setConfirmClearPartnerId(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activePartner) return;
    const text = draft.trim();
    if (!text || sending) return;
    const ok = await onSendMessage(activePartner.partyId, text);
    if (ok) {
      setDraft("");
    }
  };

  return (
    <div className="fixed inset-0 z-[212] flex h-[100dvh] w-screen flex-col overflow-hidden bg-slate-50 text-slate-900">
      <div className="flex h-full w-full flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6">
          <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-2">
            {activePartner ? (
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmClearPartnerId(null);
                    onBackToInbox();
                  }}
                  aria-label="Back to messages inbox"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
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
                      <p className="truncate text-sm font-black text-slate-900">
                        {activePartner.name}
                      </p>
                      <PartyLevelBadge level={activePartner.level} size="xs" />
                    </div>
                    <p className="font-mono-tabular text-[10px] text-slate-500">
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
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                >
                  <ArrowLeft className="h-4.5 w-4.5" />
                </button>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <MessageCircle className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h3 className="font-display text-base font-black text-slate-900">
                    Private Messages (PM)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Full-page 1-on-1 chat · Clear chat or delete any message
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
                    className="flex h-10 items-center gap-1 rounded-xl bg-rose-600 px-3 text-[11px] font-black text-white shadow-xs hover:bg-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear All?</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearPartnerId(activePartner.partyId)}
                    title="Clear this conversation"
                    aria-label="Clear chat"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close private messages"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>
        </div>

        {/* View 1: Full-Page PM Inbox Threads List */}
        {!activePartner ? (
          <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-6">
            <div className="mx-auto w-full max-w-3xl">
              {loadingThreads ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  Loading conversations…
                </div>
              ) : threads.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-5 py-16 text-center">
                  <MessageCircle className="h-10 w-10 text-slate-400" />
                  <p className="mt-3 text-sm font-extrabold text-slate-900">
                    No Private Messages Yet
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-slate-500">
                    Open any user&apos;s Profile Card or your Friends list and tap{" "}
                    <span className="font-bold text-rose-600">Message (PM)</span> to start a private chat!
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {threads.map((thread) => {
                    const isMineLast =
                      thread.lastMessage.fromPartyId.toLowerCase() ===
                      myPartyId.toLowerCase();
                    const isConfirmingClear =
                      confirmClearPartnerId === thread.partner.partyId;
                    return (
                      <div
                        key={thread.conversationId}
                        className={`flex min-h-[68px] w-full items-center gap-2 rounded-2xl border p-3 transition ${
                          thread.unreadCount > 0
                            ? "border-rose-200 bg-rose-50/60"
                            : "border-slate-200 bg-white hover:border-slate-300"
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
                                <span className="truncate text-sm font-black text-slate-900">
                                  {thread.partner.name}
                                </span>
                                <PartyLevelBadge level={thread.partner.level} size="xs" />
                              </div>
                              <span className="font-mono-tabular shrink-0 text-[10px] text-slate-500">
                                {formatPmTime(thread.lastMessage.createdAtIso)}
                              </span>
                            </div>
                            <div className="mt-1 flex items-center justify-between gap-2">
                              <p className="flex min-w-0 items-center gap-1 truncate text-xs text-slate-600">
                                {isMineLast &&
                                  (thread.lastMessage.read ? (
                                    <CheckCheck
                                      className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                                      aria-label="Seen"
                                    />
                                  ) : (
                                    <Check
                                      className="h-3.5 w-3.5 shrink-0 text-slate-400"
                                      aria-label="Sent"
                                    />
                                  ))}
                                <span className="truncate">
                                  {isMineLast ? "You: " : ""}
                                  {thread.lastMessage.text}
                                </span>
                              </p>
                              {thread.unreadCount > 0 && (
                                <span className="font-mono-tabular inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-black text-white">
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
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 transition hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* View 2: Full-Page Active 1-on-1 Chat Thread */
          <>
            <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-6">
              <div className="mx-auto flex w-full max-w-3xl flex-col space-y-2.5">
                {loadingMessages ? (
                  <div className="py-12 text-center text-xs text-slate-500">
                    Loading messages…
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <User className="h-10 w-10 text-slate-400" />
                    <p className="mt-2.5 text-sm font-bold text-slate-900">
                      Start a private conversation with {activePartner.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Say hello below — delivered instantly!
                    </p>
                  </div>
                ) : (
                  messages.map((m) => {
                    const mine =
                      m.fromPartyId.toLowerCase() === myPartyId.toLowerCase();
                    const isDeleting = deletingMessageId === m.id;
                    return (
                      <div
                        key={m.id}
                        className={`group flex flex-col ${
                          mine ? "items-end" : "items-start"
                        }`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words shadow-xs sm:max-w-[70%] ${
                            mine
                              ? "rounded-br-sm bg-rose-600 text-white"
                              : "rounded-bl-sm border border-slate-200 bg-white text-slate-900"
                          }`}
                        >
                          <p>{m.text}</p>
                          <div
                            className={`mt-1 flex items-center gap-1.5 ${
                              mine ? "justify-end" : "justify-between"
                            }`}
                          >
                            <span
                              className={`font-mono-tabular text-[10px] ${
                                mine ? "text-rose-100" : "text-slate-400"
                              }`}
                            >
                              {formatPmTime(m.createdAtIso, true)}
                            </span>
                            {mine &&
                              (m.read ? (
                                <span
                                  title="Seen"
                                  className="inline-flex items-center text-emerald-200"
                                >
                                  <CheckCheck className="h-3.5 w-3.5" aria-label="Seen" />
                                </span>
                              ) : (
                                <span
                                  title="Sent"
                                  className="inline-flex items-center text-rose-100/80"
                                >
                                  <Check className="h-3.5 w-3.5" aria-label="Sent" />
                                </span>
                              ))}
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => onDeleteMessage(m.id, activePartner.partyId)}
                              title="Delete this message"
                              aria-label="Delete message"
                              className={`inline-flex h-5 w-5 items-center justify-center rounded-md transition disabled:opacity-40 ${
                                mine
                                  ? "text-rose-100 hover:bg-white/15 hover:text-white"
                                  : "text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                              }`}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="shrink-0 border-t border-slate-200 bg-white px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6"
            >
              <div className="mx-auto flex w-full max-w-3xl items-center gap-2">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={500}
                  placeholder={`Message ${activePartner.name}…`}
                  className="h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  aria-label="Send private message"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-xs hover:bg-rose-700 disabled:opacity-40"
                >
                  <Send className="h-4.5 w-4.5" />
                </button>
              </div>
            </form>
          </>
        )}

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between border-t border-slate-200 bg-white px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-[9px] font-bold tracking-[0.16em] text-slate-400 uppercase sm:px-6">
          <span>© 2026 TEAM PARTY</span>
          <span>Full-Page Private Messaging</span>
        </div>
      </div>
    </div>
  );
}
