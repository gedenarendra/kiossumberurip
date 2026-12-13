import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/context/auth/AuthContext';
import { useStore } from '@/context/store/StoreContext';
import { isMockApiEnabled } from '@/services/auth/sessionHelpers';
import {
  generateChatbotReply,
  mapConversationMessageToUi,
} from '@/services/chatbot/chatbotService';
import { toBackendCustomerType } from '@/services/api/backendMappers';
import {
  createConversationApi,
  deleteConversationApi,
  fetchConversationMessagesApi,
  listConversationsApi,
  sendConversationMessageApi,
} from '@/services/api/backendServices';
import { CHATBOT_QUICK_PROMPTS } from '@/data/appConfig';
import { makeUuid } from '@/lib/utils';

export function useChatbot({ isOpen, onForceScroll }) {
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

  const visiblePrompts = useMemo(
    () => CHATBOT_QUICK_PROMPTS.filter((p) => p.roles.includes(user?.role)),
    [user?.role]
  );

  const [input, setInput] = useState('');
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [apiMessages, setApiMessages] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const activeConvIdRef = useRef(activeConversationId);
  const tempSeqRef = useRef(0);
  const onForceScrollRef = useRef(onForceScroll);

  useEffect(() => {
    activeConvIdRef.current = activeConversationId;
  }, [activeConversationId]);

  useEffect(() => {
    onForceScrollRef.current = onForceScroll;
  }, [onForceScroll]);

  const messages = useMemo(
    () =>
      isMockMode
        ? mockMessages
        : apiMessages.length > 0
          ? apiMessages
          : [
              {
                id: 'api-welcome',
                sender: 'assistant',
                text: `Halo! Saya Asisten Kios Sumber Urip (${activeBranch?.name || 'Cabang Aktif'}). Tanyakan harga, stok cabang, atau aturan diskon produk.`,
                status: 'completed',
              },
            ],
    [isMockMode, mockMessages, apiMessages, activeBranch?.name]
  );

  const userId = user?.id;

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
            setApiMessages(msgs.map(mapConversationMessageToUi));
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

  const handleSelectConversation = useCallback(async (convId) => {
    setActiveConversationId(convId);
    setShowHistory(false);
    setIsLoadingHistory(true);
    try {
      const msgs = await fetchConversationMessagesApi(convId);
      onForceScrollRef.current?.();
      setApiMessages(msgs.map(mapConversationMessageToUi));
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  const handleNewConversation = useCallback(() => {
    setActiveConversationId(null);
    setApiMessages([]);
    setShowHistory(false);
  }, []);

  const handleDeleteConversation = useCallback(
    async (e, convId) => {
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
    },
    [activeConversationId]
  );

  const sendQuery = useCallback(
    async (rawText) => {
      const clean = String(rawText || '').trim();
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

        onForceScrollRef.current?.();
        appendChatMessages(clean, reply);
        setInput('');
        return;
      }

      setIsSending(true);
      setInput('');
      setShowHistory(false);
      onForceScrollRef.current?.();

      const seq = ++tempSeqRef.current;
      const tempUserId = `temp-u-${seq}`;
      const tempAssistantId = `temp-a-${seq}`;

      setApiMessages((prev) => [
        ...prev,
        { id: tempUserId, sender: 'user', text: clean, status: 'completed' },
        {
          id: tempAssistantId,
          sender: 'assistant',
          text: 'Sedang memproses...',
          status: 'processing',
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
        const customerType = toBackendCustomerType(posCheckout?.customerType || 'umum');

        const result = await sendConversationMessageApi(convId, {
          message: clean,
          customerType,
          idempotencyKey,
        });

        onForceScrollRef.current?.();
        setApiMessages((prev) =>
          prev.map((m) => {
            if (m.id === tempUserId && result.userMessage) {
              return { ...mapConversationMessageToUi(result.userMessage), status: 'completed' };
            }
            if (m.id === tempAssistantId && result.assistantMessage) {
              return mapConversationMessageToUi(result.assistantMessage);
            }
            return m;
          })
        );
      } catch (err) {
        const failedAssistant = err?.details?.assistantMessage;
        const errMessage = err?.message || 'Gagal mendapatkan balasan dari asisten AI.';
        setApiMessages((prev) =>
          prev.map((m) =>
            m.id === tempAssistantId
              ? {
                  id: failedAssistant?.messageId || tempAssistantId,
                  sender: 'assistant',
                  text: errMessage,
                  status: 'failed',
                  retryText: clean,
                }
              : m
          )
        );
      } finally {
        setIsSending(false);
      }
    },
    [
      isSending,
      isMockMode,
      items,
      transactions,
      branches,
      activeBranch,
      discountRule,
      user?.role,
      appendChatMessages,
      activeConversationId,
      posCheckout,
    ]
  );

  return {
    isMockMode,
    activeBranch,
    visiblePrompts,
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
    handleSelectConversation,
    handleNewConversation,
    handleDeleteConversation,
  };
}
