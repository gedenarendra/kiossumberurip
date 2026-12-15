const PRODUCT_TRIGGER_RE = /^((?:(?:cek|tanya|lihat)\s+)?(?:stok|harga))(?:\s+(.*))?$/i;
const DISCOUNT_TRIGGER_RE = /^((?:(?:cek|tanya|lihat|aturan)\s+)?diskon)(?:\s+(.*))?$/i;
const DISCOUNT_TYPES = ['rekanan', 'keluarga', 'pemerintah'];
const DISCOUNT_TYPE_MATCH_RE = /^(rekanan|keluarga|pemerintahan?|umum)(?:\s+(.*))?$/i;

export function extractCustomerTypeFromMessage(text) {
  const match = String(text || '').match(/\b(rekanan|keluarga|pemerintahan?)\b/i);
  if (!match) return null;
  const raw = match[1].toLowerCase();
  return raw === 'pemerintahan' ? 'pemerintah' : raw;
}

function getMatchingProducts(items, query, keywordPrefix, limit) {
  const activeItems = (items || []).filter((item) => item && item.isActive !== false && item.name);
  const cleanQuery = (query || '').trim().toLowerCase();

  if (!cleanQuery) {
    return activeItems.slice(0, limit).map((item) => ({
      id: `product-${item.id || item.name}`,
      label: item.name,
      type: 'product',
      keywordPrefix,
    }));
  }

  const prefixMatches = [];
  const wordMatches = [];

  for (const item of activeItems) {
    const lowerName = item.name.toLowerCase();
    if (lowerName.startsWith(cleanQuery)) {
      prefixMatches.push(item);
    } else if (lowerName.split(/\s+/).some((word) => word.startsWith(cleanQuery))) {
      wordMatches.push(item);
    }
  }

  const combined = [...prefixMatches, ...wordMatches];
  if (combined.length === 1 && combined[0].name.toLowerCase() === cleanQuery) {
    return [];
  }

  return combined.slice(0, limit).map((item) => ({
    id: `product-${item.id || item.name}`,
    label: item.name,
    type: 'product',
    keywordPrefix,
  }));
}

export function mapConversationMessageToUi(msg) {
  return {
    id: msg.messageId || msg.id || `msg-${Date.now()}`,
    sender: msg.role === 'user' ? 'user' : 'assistant',
    text: msg.content ?? msg.text ?? '',
    status: msg.status || 'completed',
    createdAt: msg.createdAt,
  };
}

/**
 * Compute keyboard-style suggestion chips based on current chatbot input.
 * - Empty input: returns initial role-filtered quick prompts.
 * - Scope keyword ("stok", "harga", "diskon"): recommends matching active products.
 * - Other text: filters initial quick prompts matching the typed text.
 */
export function getChatbotSuggestions({
  input = '',
  role,
  items = [],
  quickPrompts = [],
  limit = 5,
}) {
  const rolePrompts = quickPrompts.filter((p) => p.roles.includes(role));
  const trimmed = String(input).trim();

  if (!trimmed) {
    return rolePrompts.map((p) => ({
      id: `prompt-${p.label}`,
      label: p.label,
      type: 'prompt',
    }));
  }

  const discountMatch = trimmed.match(DISCOUNT_TRIGGER_RE);
  if (discountMatch) {
    const keywordPrefix = discountMatch[1];
    const rest = (discountMatch[2] || '').trim();
    const typeMatch = rest.match(DISCOUNT_TYPE_MATCH_RE);

    if (typeMatch) {
      const matchedType = typeMatch[1].toLowerCase();
      const productQuery = typeMatch[2] || '';
      return getMatchingProducts(items, productQuery, `${keywordPrefix} ${matchedType}`, limit);
    }

    const lowerRest = rest.toLowerCase();
    return DISCOUNT_TYPES.filter((type) => !lowerRest || type.startsWith(lowerRest)).map((type) => ({
      id: `customer-type-${type}`,
      label: type,
      type: 'customerType',
      keywordPrefix,
    }));
  }

  const triggerMatch = trimmed.match(PRODUCT_TRIGGER_RE);
  if (triggerMatch) {
    return getMatchingProducts(items, triggerMatch[2] || '', triggerMatch[1], limit);
  }

  const lowerTrimmed = trimmed.toLowerCase();
  return rolePrompts
    .filter((p) => p.label.toLowerCase().includes(lowerTrimmed))
    .map((p) => ({
      id: `prompt-${p.label}`,
      label: p.label,
      type: 'prompt',
    }));
}

export function applyChatbotSuggestion(suggestion) {
  if (!suggestion) return '';
  if ((suggestion.type === 'product' || suggestion.type === 'customerType') && suggestion.keywordPrefix) {
    return `${suggestion.keywordPrefix} ${suggestion.label}`;
  }
  return suggestion.label;
}
