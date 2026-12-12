import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  History,
  MessageSquare,
  MessageSquarePlus,
  RotateCcw,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/context/auth/AuthContext";
import { useStore } from "@/context/store/StoreContext";
import { isMockApiEnabled } from "@/services/auth/sessionHelpers";
import { generateChatbotReply } from "@/services/chatbot/chatbotService";
import {
  createConversationApi,
  deleteConversationApi,
  fetchConversationMessagesApi,
  listConversationsApi,
  sendConversationMessageApi,
} from "@/services/api/backendServices";
import { CHATBOT_QUICK_PROMPTS } from "@/data/appConfig";

function makeUuid() {
  const webCrypto = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (webCrypto && typeof webCrypto.randomUUID === "function") {
    return webCrypto.randomUUID();
  }
  return `${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
}

export function ChatbotWidget() {
  const isMockMode = isMockApiEnabled();
  const { user, activeBranch, branches } = useAuth();
  const {
    items,
    transactions,
    discountRule,
    posCheckout,
    chatMessages: mockMessages,
    appendChatMessages,
  } = useStore();

  const visiblePrompts = CHATBOT_QUICK_PROMPTS.filter((p) =>
    p.roles.includes(user?.role),
  );

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isScrolledUp, setIsScrolledUp] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);

  // State khusus mode API (/api/v1/conversations)
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [apiMessages, setApiMessages] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const messagesContainerRef = useRef(null);
  const shouldForceScrollRef = useRef(false);
  const isScrolledUpRef = useRef(false);
  const activeConvIdRef = useRef(activeConversationId);
  const tempSeqRef = useRef(0);

  useEffect(() => {
    activeConvIdRef.current = activeConversationId;
  }, [activeConversationId]);

  const messages = useMemo(
    () =>
      isMockMode
        ? mockMessages
        : apiMessages.length > 0
          ? apiMessages
          : [
              {
                id: "api-welcome",
                sender: "assistant",
                text: `Halo! Saya Asisten Kios Sumber Urip (${activeBranch?.name || "Cabang Aktif"}). Tanyakan harga, stok cabang, atau aturan diskon produk.`,
                status: "completed",
              },
            ],
    [isMockMode, mockMessages, apiMessages, activeBranch?.name],
  );

  const scrollToBottom = (behavior = "smooth") => {
    const container = messagesContainerRef.current;
    if (!container) return;
    if (typeof container.scrollTo === "function") {
      container.scrollTo({ top: container.scrollHeight, behavior });
    } else {
      container.scrollTop = container.scrollHeight;
    }
    isScrolledUpRef.current = false;
    setIsScrolledUp(false);
    setHasUnread(false);
  };

  const handleMessagesScroll = () => {
    const container = messagesContainerRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    const nearBottom = distanceFromBottom <= 24;
    isScrolledUpRef.current = !nearBottom;
    setIsScrolledUp(!nearBottom);
    if (nearBottom) {
      setHasUnread(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    if (shouldForceScrollRef.current || !isScrolledUpRef.current) {
      shouldForceScrollRef.current = false;
      scrollToBottom("smooth");
    } else {
      setHasUnread(true);
    }
  }, [messages, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const userId = user?.id;

  // Muat daftar percakapan saat widget dibuka pada mode API
  useEffect(() => {
    if (isMockMode || !isOpen || !userId) return undefined;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setIsLoadingHistory(true);
    });

    listConversationsApi({ page: 1, limit: 10 })
      .then(async ({ conversations: list }) => {
        if (cancelled) return;
        setConversations(list);
        if (list.length > 0 && !activeConvIdRef.current) {
          const latestId = list[0].conversationId;
          setActiveConversationId(latestId);
          const msgs = await fetchConversationMessagesApi(latestId);
          if (!cancelled) {
            setApiMessages(
              msgs.map((m) => ({
                id: m.messageId,
                sender: m.role,
                text: m.content,
                status: m.status,
              })),
            );
          }
        }
      })
      .catch(() => {
        // Abaikan error load awal; user tetap bisa memulai percakapan baru
      })
      .finally(() => {
        if (!cancelled) setIsLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isMockMode, isOpen, userId]);

  const handleSelectConversation = async (convId) => {
    setActiveConversationId(convId);
    setShowHistory(false);
    setIsLoadingHistory(true);
    try {
      const msgs = await fetchConversationMessagesApi(convId);
      shouldForceScrollRef.current = true;
      setApiMessages(
        msgs.map((m) => ({
          id: m.messageId,
          sender: m.role,
          text: m.content,
          status: m.status,
        })),
      );
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const handleNewConversation = () => {
    setActiveConversationId(null);
    setApiMessages([]);
    setShowHistory(false);
  };

  const handleDeleteConversation = async (e, convId) => {
    e.stopPropagation();
    try {
      await deleteConversationApi(convId);
      setConversations((prev) => prev.filter((c) => c.conversationId !== convId));
      if (activeConversationId === convId) {
        setActiveConversationId(null);
        setApiMessages([]);
      }
    } catch {
      // Abaikan jika gagal hapus
    }
  };

  const sendQuery = async (rawText) => {
    const clean = String(rawText || "").trim();
    if (!clean || isSending) return;

    if (isMockMode) {
      const reply = generateChatbotReply(clean, {
        items,
        transactions,
        branches,
        activeBranch,
        discountRule,
        userRole: user?.role,
      });

      shouldForceScrollRef.current = true;
      appendChatMessages(clean, reply);
      setInput("");
      return;
    }

    setIsSending(true);
    setInput("");
    setShowHistory(false);
    shouldForceScrollRef.current = true;

    const seq = ++tempSeqRef.current;
    const tempUserId = `temp-u-${seq}`;
    const tempAssistantId = `temp-a-${seq}`;

    setApiMessages((prev) => [
      ...prev,
      { id: tempUserId, sender: "user", text: clean, status: "completed" },
      {
        id: tempAssistantId,
        sender: "assistant",
        text: "Sedang memproses...",
        status: "processing",
      },
    ]);

    try {
      let convId = activeConversationId;
      if (!convId) {
        const created = await createConversationApi();
        convId = created.conversationId;
        setActiveConversationId(convId);
        setConversations((prev) => [created, ...prev]);
      }

      const idempotencyKey = makeUuid();
      const customerType =
        posCheckout?.customerType === "pemerintahan"
          ? "pemerintah"
          : posCheckout?.customerType || "umum";

      const result = await sendConversationMessageApi(convId, {
        message: clean,
        customerType,
        idempotencyKey,
      });

      shouldForceScrollRef.current = true;
      setApiMessages((prev) =>
        prev.map((m) => {
          if (m.id === tempUserId && result.userMessage) {
            return {
              id: result.userMessage.messageId,
              sender: "user",
              text: result.userMessage.content,
              status: "completed",
            };
          }
          if (m.id === tempAssistantId && result.assistantMessage) {
            return {
              id: result.assistantMessage.messageId,
              sender: "assistant",
              text: result.assistantMessage.content,
              status: result.assistantMessage.status,
            };
          }
          return m;
        }),
      );
    } catch (err) {
      const failedAssistant = err?.details?.assistantMessage;
      const errMessage =
        err?.message || "Gagal mendapatkan balasan dari asisten AI.";
      setApiMessages((prev) =>
        prev.map((m) =>
          m.id === tempAssistantId
            ? {
                id: failedAssistant?.messageId || tempAssistantId,
                sender: "assistant",
                text: errMessage,
                status: "failed",
                retryText: clean,
              }
            : m,
        ),
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendQuery(input);
  };

  return (
    <div className="no-print fixed bottom-5 right-5 z-40">
      {isOpen ? (
        <section
          aria-label="Asisten Kios Sumber Urip"
          className="flex w-80 flex-col overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface shadow-xl sm:w-96"
        >
          <div className="flex items-center justify-between bg-shell px-4 py-3 text-on-shell">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-on-accent">
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-headline text-sm font-bold text-on-shell">
                  Asisten Stok &amp; Kasir
                </h2>
                <p className="text-[11px] text-shell-muted">
                  {isMockMode ? "Simulasi Lokal" : "AI Asisten"} •{" "}
                  {activeBranch?.address || activeBranch?.name || "Cabang Aktif"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {!isMockMode && (
                <>
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={() => setShowHistory((v) => !v)}
                    aria-label="Riwayat percakapan"
                    title="Riwayat percakapan"
                    className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-shell-muted hover:bg-shell-surface hover:text-on-shell disabled:opacity-40"
                  >
                    <History className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={handleNewConversation}
                    aria-label="Percakapan baru"
                    title="Percakapan baru"
                    className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-shell-muted hover:bg-shell-surface hover:text-on-shell disabled:opacity-40"
                  >
                    <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Tutup asisten"
                className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-shell-muted hover:bg-shell-surface hover:text-on-shell"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {!isMockMode && showHistory ? (
            <div className="max-h-72 overflow-y-auto bg-light-surface-container-low p-3 text-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-semibold text-light-on-surface">
                  Daftar Percakapan
                </span>
                <button
                  type="button"
                  onClick={handleNewConversation}
                  className="font-semibold text-light-primary hover:underline"
                >
                  + Baru
                </button>
              </div>
              {isLoadingHistory ? (
                <p className="py-4 text-center text-light-on-surface-variant">
                  Memuat riwayat...
                </p>
              ) : conversations.length === 0 ? (
                <p className="py-4 text-center text-light-on-surface-variant">
                  Belum ada percakapan tersimpan.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {conversations.map((conv) => (
                    <li
                      key={conv.conversationId}
                      onClick={() => handleSelectConversation(conv.conversationId)}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition-colors ${
                        activeConversationId === conv.conversationId
                          ? "border-light-primary bg-light-surface"
                          : "border-light-outline-variant bg-light-surface hover:bg-light-surface-container"
                      }`}
                    >
                      <span className="truncate font-medium text-light-on-surface">
                        {conv.title}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteConversation(e, conv.conversationId)}
                        aria-label={`Hapus percakapan ${conv.title}`}
                        className="shrink-0 rounded p-1 text-light-outline hover:bg-light-error-container hover:text-light-on-error-container"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="relative">
              <div
                ref={messagesContainerRef}
                onScroll={handleMessagesScroll}
                aria-label="Riwayat percakapan asisten"
                className="max-h-72 space-y-2.5 overflow-y-auto bg-light-surface-container-low p-3.5 text-xs"
              >
                {messages.map((msg) => {
                  const isUser = msg.sender === "user";
                  const isFailed = msg.status === "failed";
                  const isProcessing = msg.status === "processing";
                  return (
                    <div
                      key={msg.id}
                      className={
                        isUser ? "flex justify-end" : "flex justify-start"
                      }
                    >
                      <div
                        className={
                          isUser
                            ? "w-fit max-w-[85%] wrap-break-words rounded-2xl rounded-br-xs bg-light-primary px-3 py-2 text-light-on-primary"
                            : isFailed
                              ? "w-fit max-w-[85%] space-y-1.5 rounded-2xl rounded-bl-xs border border-light-error/30 bg-light-error-container px-3 py-2 text-light-on-error-container"
                              : "w-fit max-w-[85%] whitespace-pre-line wrap-break-words rounded-2xl rounded-bl-xs border border-light-outline-variant bg-light-surface px-3 py-2 text-light-on-surface"
                        }
                      >
                        <p className={isProcessing ? "animate-pulse text-light-on-surface-variant" : ""}>
                          {msg.text}
                        </p>
                        {isFailed && msg.retryText && (
                          <button
                            type="button"
                            disabled={isSending}
                            onClick={() => sendQuery(msg.retryText)}
                            className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-semibold text-light-error shadow-xs hover:bg-zinc-50 disabled:opacity-50"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            <span>Coba Lagi</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {isScrolledUp && (
                <button
                  type="button"
                  onClick={() => scrollToBottom("smooth")}
                  aria-label={
                    hasUnread ? "Gulir ke pesan baru" : "Gulir ke bawah"
                  }
                  className="absolute bottom-2.5 left-1/2 inline-flex min-h-8 -translate-x-1/2 items-center gap-1 rounded-full border border-light-outline-variant bg-shell px-3 py-1 text-[11px] font-semibold text-on-shell shadow-md hover:bg-shell-surface"
                >
                  <ArrowDown className="h-3 w-3" aria-hidden="true" />
                  <span>{hasUnread ? "Pesan baru" : "Ke bawah"}</span>
                </button>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 border-t border-light-outline-variant bg-light-surface px-3 py-2">
            {visiblePrompts.map((prompt) => (
              <button
                key={prompt.label}
                type="button"
                disabled={isSending}
                onClick={() => sendQuery(prompt.label)}
                className="rounded-full bg-light-surface-container px-2.5 py-1 text-[11px] font-semibold text-light-on-surface hover:bg-light-surface-container-high disabled:opacity-40"
              >
                {prompt.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-light-outline-variant bg-light-surface p-3"
          >
            <input
              type="text"
              aria-label="Tulis pertanyaan untuk asisten"
              value={input}
              disabled={isSending}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Contoh: harga oli atau stok kritis..."
              className="min-h-10 flex-1 rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-1.5 text-xs text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:bg-light-surface focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              aria-label="Kirim pertanyaan"
              disabled={isSending || !input.trim()}
              className="flex min-h-10 min-w-10 items-center justify-center rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-40"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Buka asisten stok dan kasir"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-shell-surface bg-shell px-4 py-2.5 text-xs font-semibold text-on-shell shadow-lg hover:bg-shell-surface"
        >
          <MessageSquare className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Tanya Asisten</span>
        </button>
      )}
    </div>
  );
}
