BEGIN;

-- ---------- 1. branches ----------
CREATE TABLE branches (
    branch_id    VARCHAR(10)  PRIMARY KEY,          -- BR01, BR02, BR03
    branch_name  VARCHAR(100) NOT NULL,
    address      VARCHAR(255),
    phone        VARCHAR(20),
    is_active    BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMP    NOT NULL DEFAULT NOW()
);

-- ---------- 2. users ----------
CREATE TABLE users (
    user_id       SERIAL       PRIMARY KEY,
    username      VARCHAR(50)  NOT NULL UNIQUE,
    email         VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name     VARCHAR(100) NOT NULL,
    role          VARCHAR(20)  NOT NULL CHECK (role IN ('cashier','admin')),
    branch_id          VARCHAR(10)  REFERENCES branches(branch_id),
    active_branch_id   VARCHAR(10)  REFERENCES branches(branch_id),
    is_active          BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMP    NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_users_branch ON users(branch_id);
CREATE INDEX idx_users_active_branch ON users(active_branch_id);

-- ---------- 3. categories ----------
CREATE TABLE categories (
    category_name               VARCHAR(50) PRIMARY KEY,
    standard_discount_min_pct   NUMERIC(5,2),
    standard_discount_max_pct   NUMERIC(5,2),
    discount_rule_source        VARCHAR(50),
    created_at                  TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------- 4. customers ----------
CREATE TABLE customers (
    customer_id          VARCHAR(10)  PRIMARY KEY,    -- CUS-0000 dst.
    customer_type        VARCHAR(20)  NOT NULL CHECK (customer_type IN ('umum','rekanan','keluarga','pemerintah')),
    customer_name        VARCHAR(100) NOT NULL,
    phone                VARCHAR(20),
    preferred_branch_id  VARCHAR(10)  REFERENCES branches(branch_id),
    partner_fee_pct      NUMERIC(5,4) DEFAULT 0,      -- 0.05 untuk rekanan ber-fee
    is_active            BOOLEAN      NOT NULL DEFAULT TRUE,
    data_source          VARCHAR(20),
    created_at           TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMP    NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_customers_type ON customers(customer_type);

-- ---------- 5. products ----------
CREATE TABLE products (
    product_id            VARCHAR(10)  PRIMARY KEY,   -- OLI-0001 dst.
    product_name          VARCHAR(150) NOT NULL,
    category_name         VARCHAR(50)  NOT NULL REFERENCES categories(category_name),
    subcategory           VARCHAR(50),
    brand                 VARCHAR(50),
    size_spec             VARCHAR(50),
    selling_price         INTEGER      NOT NULL CHECK (selling_price >= 0),
    discount_percentage   NUMERIC(5,2) NOT NULL DEFAULT 0,   -- default/rekomendasi, bukan batas mutlak
    minimum_stock         SMALLINT     NOT NULL DEFAULT 0,
    is_active             BOOLEAN      NOT NULL DEFAULT TRUE,
    is_synthetic          BOOLEAN      DEFAULT FALSE,
    selling_price_source  VARCHAR(50),
    discount_rule_source  VARCHAR(50),
    created_at            TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMP    NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_products_category ON products(category_name);
CREATE INDEX idx_products_name ON products(product_name);

-- ---------- 6. product_costs ----------
CREATE TABLE product_costs (
    product_id  VARCHAR(10) PRIMARY KEY REFERENCES products(product_id),
    cost_price  INTEGER     NOT NULL CHECK (cost_price >= 0),
    created_at  TIMESTAMP   NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMP   NOT NULL DEFAULT NOW()
);

-- ---------- 7. inventory (stok per cabang per produk) ----------
CREATE TABLE inventory (
    branch_id     VARCHAR(10) NOT NULL REFERENCES branches(branch_id),
    product_id    VARCHAR(10) NOT NULL REFERENCES products(product_id),
    stock_qty     INTEGER     NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
    minimum_stock SMALLINT    NOT NULL DEFAULT 0,
    as_of_date    DATE,
    updated_at    TIMESTAMP   NOT NULL DEFAULT NOW(),
    PRIMARY KEY (branch_id, product_id)
);
CREATE INDEX idx_inventory_product ON inventory(product_id);

-- ---------- 8. stock_movements ----------
CREATE TABLE stock_movements (
    movement_id     SERIAL        PRIMARY KEY,
    branch_id       VARCHAR(10)   NOT NULL REFERENCES branches(branch_id),
    product_id      VARCHAR(10)   NOT NULL REFERENCES products(product_id),
    qty_change      INTEGER       NOT NULL,           -- positif = masuk, negatif = keluar
    reason          VARCHAR(30)   NOT NULL,           -- sale, restock, adjustment, transfer, initial
    reference_type  VARCHAR(20),
    reference_id    VARCHAR(30),
    created_at      TIMESTAMP     NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_movements_branch_product ON stock_movements(branch_id, product_id);
CREATE INDEX idx_movements_created ON stock_movements(created_at);

-- ---------- 9. discount_rules ----------
CREATE TABLE discount_rules (
    customer_type       VARCHAR(20) PRIMARY KEY CHECK (customer_type IN ('umum','rekanan','keluarga','pemerintah')),
    mode                VARCHAR(20) NOT NULL CHECK (mode IN ('negosiasi','otomatis')),
    default_pct_of_limit SMALLINT   DEFAULT 100,       -- % dari batas kategori
    max_pct_of_limit    SMALLINT    DEFAULT 100,
    note                VARCHAR(255),
    rule_status         VARCHAR(20) DEFAULT 'active',
    created_at          TIMESTAMP   NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMP   NOT NULL DEFAULT NOW()
);

-- ---------- 10. transactions ----------
CREATE TABLE transactions (
    transaction_id          VARCHAR(30)  PRIMARY KEY,   -- TRX-BR01-20260102-001
    branch_id               VARCHAR(10)  NOT NULL REFERENCES branches(branch_id),
    customer_id             VARCHAR(10)  REFERENCES customers(customer_id),  -- NULL = anonim
    transaction_date        DATE         NOT NULL,
    transaction_type        VARCHAR(30)  NOT NULL CHECK (transaction_type IN ('retail','rekanan','pemerintah_inaproc')),
    customer_type_snapshot  VARCHAR(20),
    total_items             SMALLINT,                        -- nullable: ada data kotor kosong
    gross_amount            INTEGER      NOT NULL DEFAULT 0,
    discount_amount         INTEGER      NOT NULL DEFAULT 0,
    net_amount              INTEGER      NOT NULL DEFAULT 0,
    total_cost              INTEGER      NOT NULL DEFAULT 0,
    other_cost              INTEGER      NOT NULL DEFAULT 0, -- fee rekanan
    gross_profit            INTEGER      NOT NULL DEFAULT 0, -- bisa negatif, tanpa CHECK >= 0
    -- kolom pembayaran: tidak ada di seed history, nullable agar 8.569 baris bisa diimpor
    payment_method          VARCHAR(20)  CHECK (payment_method IN ('cash','qris','transfer')),
    payment_amount          INTEGER,
    change_amount           INTEGER,
    status                  VARCHAR(20)  DEFAULT 'completed',
    discount_reason         VARCHAR(100),                    -- untuk diskon di luar batas
    data_source             VARCHAR(20),
    created_by              INTEGER      REFERENCES users(user_id),
    created_at              TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMP    NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_transactions_date      ON transactions(transaction_date);
CREATE INDEX idx_transactions_branch    ON transactions(branch_id);
CREATE INDEX idx_transactions_customer  ON transactions(customer_id);
CREATE INDEX idx_transactions_type      ON transactions(transaction_type);

-- ---------- 11. transaction_details ----------
CREATE TABLE transaction_details (
    detail_id            VARCHAR(15)   PRIMARY KEY,      -- DTL-000001
    transaction_id       VARCHAR(30)   NOT NULL REFERENCES transactions(transaction_id) ON DELETE CASCADE,
    product_id           VARCHAR(10)   NOT NULL REFERENCES products(product_id),
    quantity             SMALLINT      NOT NULL CHECK (quantity > 0),
    unit_price           INTEGER       NOT NULL CHECK (unit_price >= 0),   -- snapshot harga jual
    discount             INTEGER       NOT NULL DEFAULT 0 CHECK (discount >= 0),
    discount_pct_applied NUMERIC(5,2)  NOT NULL DEFAULT 0 CHECK (discount_pct_applied >= 0),
    subtotal             INTEGER       NOT NULL CHECK (subtotal >= 0),
    cost_subtotal        INTEGER       NOT NULL CHECK (cost_subtotal >= 0), -- snapshot modal
    profit               INTEGER       NOT NULL,
    created_at           TIMESTAMP     NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_details_transaction ON transaction_details(transaction_id);
CREATE INDEX idx_details_product     ON transaction_details(product_id);

-- ---------- 12. ai_interaction_logs (untuk Tahap AI, skeleton) ----------
CREATE TABLE ai_interaction_logs (
    log_id        SERIAL       PRIMARY KEY,
    user_id       INTEGER      REFERENCES users(user_id),
    branch_id     VARCHAR(10)  REFERENCES branches(branch_id),
    intent        VARCHAR(50),
    question      TEXT,
    answer        TEXT,
    created_at    TIMESTAMP    NOT NULL DEFAULT NOW()
);

-- ---------- 13. restock_drafts (skeleton, dipakai Tahap restock) ----------
CREATE TABLE restock_drafts (
    draft_id     SERIAL      PRIMARY KEY,
    branch_id    VARCHAR(10) NOT NULL REFERENCES branches(branch_id),
    product_id   VARCHAR(10) NOT NULL REFERENCES products(product_id),
    proposed_qty INTEGER     NOT NULL CHECK (proposed_qty > 0),
    status       VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','rejected','ordered')),
    created_by   INTEGER     REFERENCES users(user_id),
    created_at   TIMESTAMP   NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMP   NOT NULL DEFAULT NOW()
);

COMMIT;
