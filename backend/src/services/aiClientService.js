"use strict";

const env = require("../config/env");

const AE_BRANCH_IDS = new Set(["BR01", "BR02", "BR03"]);
const INTENT_MAP = {
  harga: "harga",
  tanya_harga: "harga",
  stok: "stok",
  cek_stok: "stok",
  diskon: "diskon",
  tanya_diskon: "diskon",
  out_konten: "out_konten",
  lainnya: "out_konten",
};

function createAiError(status, code, message) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

/**
 * Memanggil AI Engine (FastAPI POST /chat) dengan timeout dan API key server.
 */
async function requestAiReply({
  conversationId,
  message,
  userRole,
  branchId,
  allowedBranchIds,
  customerType,
  history,
}) {
  if (!env.AI_SERVICE_URL) {
    throw createAiError(
      502,
      "AI_SERVICE_UNAVAILABLE",
      "AI_SERVICE_URL belum dikonfigurasi pada server.",
    );
  }

  const endpoint = `${env.AI_SERVICE_URL}/chat`;
  const headers = {
    "Content-Type": "application/json",
    ...(env.AI_SERVICE_API_KEY ? { "X-API-Key": env.AI_SERVICE_API_KEY } : {}),
  };

  const filteredAllowed = (
    Array.isArray(allowedBranchIds) ? allowedBranchIds : []
  )
    .filter((id) => AE_BRANCH_IDS.has(id))
    .slice(0, 3);

  const normalizedHistory = (Array.isArray(history) ? history : [])
    .slice(-8)
    .map((item) => ({
      role: item?.role === "assistant" ? "assistant" : "user",
      content: typeof item?.content === "string" ? item.content.trim() : "",
    }))
    .filter((item) => item.content.length > 0);

  const payload = {
    message,
    branch_id: AE_BRANCH_IDS.has(branchId) ? branchId : null,
    allowed_branch_ids: filteredAllowed.length > 0 ? filteredAllowed : ["BR01"],
    customer_type: customerType || "umum",
    history: normalizedHistory,
  };

  let res;
  try {
    res = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      redirect: "error",
      signal: AbortSignal.timeout(env.AI_SERVICE_TIMEOUT_MS),
    });
  } catch (err) {
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      throw createAiError(
        504,
        "AI_TIMEOUT",
        "Layanan AI sedang sibuk atau melewati batas waktu. Silakan coba lagi.",
      );
    }
    throw createAiError(
      502,
      "AI_SERVICE_UNAVAILABLE",
      "Tidak dapat terhubung ke layanan AI.",
    );
  }

  if (!res.ok) {
    if (res.status === 504 || res.status === 408) {
      throw createAiError(
        504,
        "AI_TIMEOUT",
        "Layanan AI sedang sibuk atau melewati batas waktu. Silakan coba lagi.",
      );
    }
    throw createAiError(
      502,
      "AI_SERVICE_UNAVAILABLE",
      `Layanan AI mengembalikan status ${res.status}.`,
    );
  }

  const data = await res.json().catch(() => null);
  if (
    !data ||
    typeof data.status !== "string" ||
    typeof data.success !== "boolean"
  ) {
    throw createAiError(
      502,
      "AI_INVALID_RESPONSE",
      "Respons layanan AI tidak valid.",
    );
  }

  if (data.data_mode !== "backend") {
    throw createAiError(
      502,
      "AI_NON_FACTUAL_MODE",
      "Layanan AI belum berjalan pada mode backend faktual.",
    );
  }

  if (data.status === "unavailable") {
    throw createAiError(
      503,
      "AI_DATA_UNAVAILABLE",
      "Data layanan AI sementara tidak tersedia. Silakan coba lagi.",
    );
  }

  const answer = typeof data.answer === "string" ? data.answer.trim() : "";
  if (!answer) {
    throw createAiError(
      502,
      "AI_INVALID_RESPONSE",
      "Respons layanan AI tidak valid.",
    );
  }

  const intent = Object.hasOwn(INTENT_MAP, data.intent)
    ? INTENT_MAP[data.intent]
    : "out_konten";
  return {
    answer,
    intent,
    generation:
      typeof data?.generation === "string"
        ? data.generation.slice(0, 50)
        : null,
    validated: typeof data?.validated === "boolean" ? data.validated : true,
  };
}

module.exports = { requestAiReply };
