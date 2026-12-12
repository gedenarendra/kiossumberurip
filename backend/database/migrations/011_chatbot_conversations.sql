BEGIN;

CREATE TABLE IF NOT EXISTS conversations (
    conversation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    branch_id       VARCHAR(10) REFERENCES branches(branch_id),
    title           VARCHAR(150) NOT NULL DEFAULT 'Percakapan Baru',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_conversations_user_updated
    ON conversations(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS messages (
    message_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id     UUID NOT NULL REFERENCES conversations(conversation_id) ON DELETE CASCADE,
    reply_to_message_id UUID REFERENCES messages(message_id) ON DELETE SET NULL,
    role                VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant')),
    content             TEXT NOT NULL,
    intent              VARCHAR(50) CHECK (intent IS NULL OR intent IN ('harga', 'stok', 'diskon', 'out_konten')),
    generation          VARCHAR(50),
    validated           BOOLEAN,
    status              VARCHAR(20) NOT NULL DEFAULT 'completed' CHECK (status IN ('processing', 'completed', 'failed')),
    idempotency_key     VARCHAR(100),
    error_code          VARCHAR(50),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
    ON messages(conversation_id, created_at ASC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_messages_idempotency
    ON messages(conversation_id, idempotency_key)
    WHERE idempotency_key IS NOT NULL;

COMMIT;
