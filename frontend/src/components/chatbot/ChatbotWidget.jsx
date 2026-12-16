import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  History,
  MessageSquare,
  MessageSquarePlus,
  RotateCcw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useChatbot } from '@/hooks/chatbot/useChatbot';

export function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolledUp, setIsScrolledUp] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);

  const messagesContainerRef = useRef(null);
  const inputRef = useRef(null);
  const shouldForceScrollRef = useRef(false);
  const isScrolledUpRef = useRef(false);

  const onForceScroll = useCallback(() => {
    shouldForceScrollRef.current = true;
  }, []);

  const {
    activeBranch,
    suggestions,
    messages,
    input,
    setInput,
    conversations,
    activeConversationId,
    showHistory,
    setShowHistory,
    isLoadingHistory,
    isSending,
    sendQuery,
    handleSelectSuggestion,
    handleSelectConversation,
    handleNewConversation,
    handleDeleteConversation,
  } = useChatbot({ isOpen, onForceScroll });

  const scrollToBottom = (behavior = 'smooth') => {
    const container = messagesContainerRef.current;
    if (!container) return;
    if (typeof container.scrollTo === 'function') {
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
      scrollToBottom('smooth');
    } else {
      setHasUnread(true);
    }
  }, [messages, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const handleSubmit = (e) => {
    e.preventDefault();
    sendQuery(input);
  };

  return (
    <div className="no-print fixed bottom-4 right-4 z-40 sm:bottom-5 sm:right-5">
      {isOpen ? (
        <section
          aria-label="Asisten Kios Sumber Urip"
          className="flex max-h-[calc(100dvh-5.5rem)] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface shadow-xl sm:max-h-none sm:w-96"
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
                  AI Asisten • {activeBranch?.address || activeBranch?.name || 'Cabang Aktif'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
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

          {showHistory ? (
            <div className="max-h-72 overflow-y-auto bg-light-surface-container-low p-3 text-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-semibold text-light-on-surface">Daftar Percakapan</span>
                <button
                  type="button"
                  onClick={handleNewConversation}
                  className="font-semibold text-light-primary hover:underline"
                >
                  + Baru
                </button>
              </div>
              {isLoadingHistory ? (
                <p className="py-4 text-center text-light-on-surface-variant">Memuat riwayat...</p>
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
                          ? 'border-light-primary bg-light-surface'
                          : 'border-light-outline-variant bg-light-surface hover:bg-light-surface-container'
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
                  const isUser = msg.sender === 'user';
                  const isFailed = msg.status === 'failed';
                  const isProcessing = msg.status === 'processing';
                  return (
                    <div
                      key={msg.id}
                      className={isUser ? 'flex justify-end' : 'flex justify-start'}
                    >
                      <div
                        className={
                          isUser
                            ? 'w-fit max-w-[85%] wrap-break-words rounded-2xl rounded-br-xs bg-light-primary px-3 py-2 text-light-on-primary'
                            : isFailed
                              ? 'w-fit max-w-[85%] space-y-1.5 rounded-2xl rounded-bl-xs border border-light-error/30 bg-light-error-container px-3 py-2 text-light-on-error-container'
                              : 'w-fit max-w-[85%] whitespace-pre-line wrap-break-words rounded-2xl rounded-bl-xs border border-light-outline-variant bg-light-surface px-3 py-2 text-light-on-surface'
                        }
                      >
                        <p
                          className={
                            isProcessing ? 'animate-pulse text-light-on-surface-variant' : ''
                          }
                        >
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
                  onClick={() => scrollToBottom('smooth')}
                  aria-label={hasUnread ? 'Gulir ke pesan baru' : 'Gulir ke bawah'}
                  className="absolute bottom-2.5 left-1/2 inline-flex min-h-8 -translate-x-1/2 items-center gap-1 rounded-full border border-light-outline-variant bg-shell px-3 py-1 text-[11px] font-semibold text-on-shell shadow-md hover:bg-shell-surface"
                >
                  <ArrowDown className="h-3 w-3" aria-hidden="true" />
                  <span>{hasUnread ? 'Pesan baru' : 'Ke bawah'}</span>
                </button>
              )}
            </div>
          )}

          {suggestions.length > 0 && (
            <div
              aria-label="Saran pertanyaan"
              className="flex flex-wrap gap-1.5 border-t border-light-outline-variant bg-light-surface px-3 py-2"
            >
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion.id}
                  type="button"
                  disabled={isSending}
                  onClick={() => {
                    handleSelectSuggestion(suggestion);
                    inputRef.current?.focus();
                  }}
                  className="rounded-full bg-light-surface-container px-2.5 py-1 text-[11px] font-semibold text-light-on-surface hover:bg-light-surface-container-high disabled:opacity-40"
                >
                  {suggestion.label}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-light-outline-variant bg-light-surface p-3"
          >
            <input
              ref={inputRef}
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
