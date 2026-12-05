-- Jalankan sekali jika GET /products atau /services mengembalikan DB_ERROR
-- (mis. kolom is_active belum ada di tabel products dari init lama).
-- psql %DATABASE_URL% -f sql/003_products_list_columns.sql

BEGIN;

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS is_synthetic BOOLEAN DEFAULT FALSE;

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS selling_price_source VARCHAR(255);

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS discount_rule_source VARCHAR(50);

COMMIT;
