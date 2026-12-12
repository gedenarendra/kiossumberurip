'use strict';

const pool = require('../db/pool');
const authService = require('./authService');
const aiClientService = require('./aiClientService');
const { resolveEffectiveBranchForUser } = require('../utils/branchCompat');

function createAppError(status, code, message, details) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  if (details !== undefined) err.details = details;
  return err;
}

function formatMessageRow(row) {
  return {
    messageId: row.message_id,
    role: row.role,
    content: row.content,
    ...(row.role === 'assistant' ? { intent: row.intent || null } : {}),
    status: row.status,
    ...(row.error_code ? { errorCode: row.error_code } : {}),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  };
}

async function resolveUserBranchScope(user) {
  const profile = await authService.getProfile(user.sub);
  const effectiveBranchId = resolveEffectiveBranchForUser({
    role: profile.role,
    branchId: profile.branchId,
    activeBranchId: profile.activeBranchId,
  });

  if (profile.role !== 'admin') {
    if (!effectiveBranchId) {
      throw createAppError(
        403,
        'EMPLOYEE_LOCATION_REQUIRED',
        'Akun karyawan belum memiliki lokasi cabang penugasan.'
      );
    }
    return {
      userId: profile.id || profile.user_id || user.sub,
      role: profile.role,
      branchId: effectiveBranchId,
      allowedBranchIds: [effectiveBranchId],
    };
  }

  const { rows } = await pool.query(
    `SELECT branch_id FROM branches WHERE is_active = TRUE ORDER BY branch_id`
  );
  return {
    userId: profile.id || profile.user_id || user.sub,
    role: profile.role,
    branchId: effectiveBranchId || null,
    allowedBranchIds: rows.map((r) => r.branch_id),
  };
}

async function assertConversationOwner(conversationId, userId) {
  const { rows } = await pool.query(
    `SELECT conversation_id, user_id, branch_id, title, created_at, updated_at
     FROM conversations
     WHERE conversation_id = $1 AND user_id = $2
     LIMIT 1`,
    [conversationId, userId]
  );

  if (rows.length === 0) {
    throw createAppError(404, 'CONVERSATION_NOT_FOUND', 'Percakapan tidak ditemukan');
  }
  return rows[0];
}

async function createConversation(user, { title = '' } = {}) {
  const scope = await resolveUserBranchScope(user);
  const resolvedTitle = title && title.trim() ? title.trim().slice(0, 150) : 'Percakapan Baru';

  const { rows } = await pool.query(
    `INSERT INTO conversations (user_id, branch_id, title)
     VALUES ($1, $2, $3)
     RETURNING conversation_id, branch_id, title, created_at`,
    [scope.userId, scope.branchId, resolvedTitle]
  );

  const row = rows[0];
  return {
    conversationId: row.conversation_id,
    branchId: row.branch_id,
    title: row.title,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  };
}

async function listConversations(user, { page = 1, limit = 10 } = {}) {
  const offset = (page - 1) * limit;

  const [listRes, countRes] = await Promise.all([
    pool.query(
      `SELECT
         c.conversation_id,
         c.branch_id,
         c.title,
         c.created_at,
         c.updated_at,
         (
           SELECT LEFT(m.content, 100)
           FROM messages m
           WHERE m.conversation_id = c.conversation_id AND m.status = 'completed'
           ORDER BY m.created_at DESC
           LIMIT 1
         ) AS last_message_preview
       FROM conversations c
       WHERE c.user_id = $1
       ORDER BY c.updated_at DESC
       LIMIT $2 OFFSET $3`,
      [user.sub, limit, offset]
    ),
    pool.query(
      `SELECT COUNT(*)::int AS total FROM conversations WHERE user_id = $1`,
      [user.sub]
    ),
  ]);

  const total = countRes.rows[0]?.total || 0;
  return {
    conversations: listRes.rows.map((r) => ({
      conversationId: r.conversation_id,
      branchId: r.branch_id,
      title: r.title,
      lastMessagePreview: r.last_message_preview || null,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at,
      updatedAt: r.updated_at instanceof Date ? r.updated_at.toISOString() : r.updated_at,
    })),
    pagination: { page, limit, total },
  };
}

async function getMessages(user, conversationId, { limit = 50 } = {}) {
  await assertConversationOwner(conversationId, user.sub);

  const { rows } = await pool.query(
    `SELECT message_id, role, content, intent, status, error_code, created_at
     FROM (
       SELECT message_id, role, content, intent, status, error_code, created_at
       FROM messages
       WHERE conversation_id = $1
       ORDER BY created_at DESC
       LIMIT $2
     ) sub
     ORDER BY created_at ASC`,
    [conversationId, limit]
  );

  return {
    conversationId,
    messages: rows.map(formatMessageRow),
  };
}

async function deleteConversation(user, conversationId) {
  const { rowCount } = await pool.query(
    `DELETE FROM conversations WHERE conversation_id = $1 AND user_id = $2`,
    [conversationId, user.sub]
  );

  if (rowCount === 0) {
    throw createAppError(404, 'CONVERSATION_NOT_FOUND', 'Percakapan tidak ditemukan');
  }

  return {
    conversationId,
    deleted: true,
  };
}

async function findIdempotentReplay(conversationId, idempotencyKey) {
  if (!idempotencyKey) return null;

  const { rows } = await pool.query(
    `SELECT message_id, role, content, intent, status, error_code, created_at
     FROM messages
     WHERE conversation_id = $1 AND idempotency_key = $2
     LIMIT 1`,
    [conversationId, idempotencyKey]
  );

  if (rows.length === 0) return null;
  const userMsg = rows[0];

  if (userMsg.status === 'processing') {
    throw createAppError(
      409,
      'DUPLICATE_REQUEST',
      'Pesan dengan Idempotency-Key ini sedang diproses.'
    );
  }

  const replyRes = await pool.query(
    `SELECT message_id, role, content, intent, status, error_code, created_at
     FROM messages
     WHERE reply_to_message_id = $1
     ORDER BY created_at DESC
     LIMIT 1`,
    [userMsg.message_id]
  );

  if (replyRes.rows.length > 0 && replyRes.rows[0].status === 'completed') {
    return {
      userMessage: formatMessageRow(userMsg),
      assistantMessage: formatMessageRow(replyRes.rows[0]),
    };
  }

  return null;
}

/**
 * Kirim pesan user & terima balasan AI AE dengan pola 3 langkah:
 * 1) Claim idempotency ('processing') -> 2) Panggil AE di luar transaksi -> 3) Finalisasi.
 */
async function sendMessage(
  user,
  conversationId,
  {
    message,
    customerType = 'umum',
    branchId: requestedBranchId,
    allowedBranchIds: requestedAllowedBranchIds,
    idempotencyKey = null,
  }
) {
  const scope = await resolveUserBranchScope(user);
  const conv = await assertConversationOwner(conversationId, scope.userId);
  const allowedSet = new Set(scope.allowedBranchIds);
  const effectiveAllowedBranchIds =
    Array.isArray(requestedAllowedBranchIds) && requestedAllowedBranchIds.length > 0
      ? requestedAllowedBranchIds.filter((id) => allowedSet.has(id))
      : scope.allowedBranchIds;
  const resolvedAllowedBranchIds =
    effectiveAllowedBranchIds.length > 0 ? effectiveAllowedBranchIds : scope.allowedBranchIds;
  const resolvedBranchId =
    requestedBranchId !== undefined
      ? (requestedBranchId && allowedSet.has(requestedBranchId) ? requestedBranchId : scope.branchId)
      : scope.branchId;

  const existingReplay = await findIdempotentReplay(conversationId, idempotencyKey);
  if (existingReplay) {
    return {
      conversationId,
      branchId: scope.branchId,
      ...existingReplay,
    };
  }

  // Langkah 1: Claim idempotency di tabel messages (di-commit langsung agar koneksi DB tidak tertahan).
  let userRow;
  try {
    const insertRes = await pool.query(
      `INSERT INTO messages (conversation_id, role, content, status, idempotency_key)
       VALUES ($1, 'user', $2, 'processing', $3)
       RETURNING message_id, role, content, intent, status, error_code, created_at`,
      [conversationId, message, idempotencyKey]
    );
    userRow = insertRes.rows[0];
  } catch (err) {
    if (err.code === '23505' && idempotencyKey) {
      const replay = await findIdempotentReplay(conversationId, idempotencyKey);
      if (replay) {
        return { conversationId, branchId: scope.branchId, ...replay };
      }
      throw createAppError(
        409,
        'DUPLICATE_REQUEST',
        'Pesan dengan Idempotency-Key ini sedang diproses.'
      );
    }
    throw err;
  }

  // Ambil maksimal 8 pesan terakhir berstatus completed sebagai context follow-up.
  const historyRes = await pool.query(
    `SELECT role, content
     FROM (
       SELECT role, content, created_at
       FROM messages
       WHERE conversation_id = $1 AND status = 'completed' AND message_id <> $2
       ORDER BY created_at DESC
       LIMIT 8
     ) sub
     ORDER BY created_at ASC`,
    [conversationId, userRow.message_id]
  );

  // Langkah 2: Panggil AI Service AE di luar transaksi database.
  let aiReply = null;
  let aiError = null;
  try {
    aiReply = await aiClientService.requestAiReply({
      conversationId,
      message,
      userRole: scope.role,
      branchId: resolvedBranchId,
      allowedBranchIds: resolvedAllowedBranchIds,
      customerType,
      history: historyRes.rows,
    });
  } catch (err) {
    aiError = err;
  }

  // Langkah 3: Finalisasi pesan user + assistant dalam 1 transaksi singkat.
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const updatedUserRes = await client.query(
      `UPDATE messages
       SET status = 'completed'
       WHERE message_id = $1
       RETURNING message_id, role, content, intent, status, error_code, created_at`,
      [userRow.message_id]
    );
    const finalizedUser = formatMessageRow(updatedUserRes.rows[0]);

    const nextTitle =
      conv.title === 'Percakapan Baru' ? message.slice(0, 80) : conv.title;
    await client.query(
      `UPDATE conversations
       SET title = $2, branch_id = COALESCE(branch_id, $3), updated_at = NOW()
       WHERE conversation_id = $1`,
      [conversationId, nextTitle, scope.branchId]
    );

    if (aiReply) {
      const assistantRes = await client.query(
        `INSERT INTO messages (
           conversation_id, reply_to_message_id, role, content, intent, generation, validated, status
         ) VALUES ($1, $2, 'assistant', $3, $4, $5, $6, 'completed')
         RETURNING message_id, role, content, intent, status, error_code, created_at`,
        [
          conversationId,
          userRow.message_id,
          aiReply.answer,
          aiReply.intent,
          aiReply.generation,
          aiReply.validated,
        ]
      );
      await client.query('COMMIT');
      return {
        conversationId,
        branchId: scope.branchId,
        userMessage: finalizedUser,
        assistantMessage: formatMessageRow(assistantRes.rows[0]),
      };
    }

    const errCode = aiError?.code || 'AI_TIMEOUT';
    const failedAssistantRes = await client.query(
      `INSERT INTO messages (
         conversation_id, reply_to_message_id, role, content, intent, status, error_code
       ) VALUES ($1, $2, 'assistant', '', NULL, 'failed', $3)
       RETURNING message_id, role, content, intent, status, error_code, created_at`,
      [conversationId, userRow.message_id, errCode]
    );
    await client.query('COMMIT');

    throw createAppError(
      aiError?.status || 504,
      errCode,
      aiError?.message || 'Layanan AI sedang sibuk atau melewati batas waktu. Silakan coba lagi.',
      {
        conversationId,
        userMessage: finalizedUser,
        assistantMessage: formatMessageRow(failedAssistantRes.rows[0]),
      }
    );
  } catch (txErr) {
    if (!txErr.details) {
      await client.query('ROLLBACK').catch(() => {});
    }
    throw txErr;
  } finally {
    client.release();
  }
}

module.exports = {
  createConversation,
  listConversations,
  getMessages,
  deleteConversation,
  sendMessage,
};
