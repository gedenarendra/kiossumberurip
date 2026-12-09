import { useEffect, useRef, useState } from "react";
import { ArrowDown, MessageSquare, Send, X } from "lucide-react";
import { useAuth } from "@/context/auth/AuthContext";
import { useStore } from "@/context/store/StoreContext";
import { generateChatbotReply } from "@/services/chatbot/chatbotService";
import { CHATBOT_QUICK_PROMPTS } from "@/data/appConfig";

export function ChatbotWidget() {
  const { user, activeBranch, branches } = useAuth();
  const {
    items,
    transactions,
    discountRule,
    chatMessages: messages,
    appendChatMessages,
  } = useStore();

  const visiblePrompts = CHATBOT_QUICK_PROMPTS.filter((p) =>
    p.roles.includes(user?.role),
  );

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isScrolledUp, setIsScrolledUp] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);

  const messagesContainerRef = useRef(null);
  const shouldForceScrollRef = useRef(false);
  const isScrolledUpRef = useRef(false);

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
    // Auto-scroll saat user baru mengirim pesan atau sedang berada di bagian bawah chat.
    // Jika user sedang membaca riwayat di atas, tampilkan indikator tanpa memaksa scroll.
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

  const sendQuery = (rawText) => {
    const clean = String(rawText || "").trim();
    if (!clean) return;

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
                  Simulasi Lokal • {activeBranch?.address || "Cabang Aktif"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Tutup asisten"
              className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-shell-muted hover:bg-shell-surface hover:text-on-shell"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="relative">
            <div
              ref={messagesContainerRef}
              onScroll={handleMessagesScroll}
              aria-label="Riwayat percakapan asisten"
              className="max-h-72 space-y-2.5 overflow-y-auto bg-light-surface-container-low p-3.5 text-xs"
            >
              {messages.map((msg) => {
                const isUser = msg.sender === "user";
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
                          : "w-fit max-w-[85%] whitespace-pre-line wrap-break-words rounded-2xl rounded-bl-xs border border-light-outline-variant bg-light-surface px-3 py-2 text-light-on-surface"
                      }
                    >
                      {msg.text}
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

          <div className="flex flex-wrap gap-1.5 border-t border-light-outline-variant bg-light-surface px-3 py-2">
            {visiblePrompts.map((prompt) => (
              <button
                key={prompt.label}
                type="button"
                onClick={() => sendQuery(prompt.label)}
                className="rounded-full bg-light-surface-container px-2.5 py-1 text-[11px] font-semibold text-light-on-surface hover:bg-light-surface-container-high"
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
              onChange={(e) => setInput(e.target.value)}
              placeholder="Contoh: harga oli atau stok kritis..."
              className="min-h-10 flex-1 rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-1.5 text-xs text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:bg-light-surface focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Kirim pertanyaan"
              disabled={!input.trim()}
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
