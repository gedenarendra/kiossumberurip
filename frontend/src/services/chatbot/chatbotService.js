export function mapConversationMessageToUi(msg) {
  return {
    id: msg.messageId || msg.id || `msg-${Date.now()}`,
    sender: msg.role === 'user' ? 'user' : 'assistant',
    text: msg.content ?? msg.text ?? '',
    status: msg.status || 'completed',
    createdAt: msg.createdAt,
  };
}
