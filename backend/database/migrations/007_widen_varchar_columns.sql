-- 007_widen_varchar_columns.sql
-- Perbaikan: beberapa kolom VARCHAR di 001_init.sql terlalu pendek sehingga
-- impor seed Data Science gagal (44 produk, 4 aturan diskon, 685 detail).
--
-- Gejala tanpa migrasi ini (DB baru, mis. Neon):
--   products        : 410/446  -> "value too long for type character varying(50)"
--   discount_rules  :   0/4    -> rule_status = "ASUMSI SIMULASI - perlu konfirmasi pemilik" (42 karakter)
--   transaction_details / inventory / product_costs gagal karena FK produk di atas.
--
-- Lebar di bawah disamakan dengan database lokal yang sudah tervalidasi
-- (npm run db:validate = SEMUA VALIDASI LULUS).
--
-- Jalankan setelah 006.

BEGIN;

-- products: nama bahan/pemasok dan ukuran sering > 50 karakter.
ALTER TABLE products
  ALTER COLUMN subcategory          TYPE VARCHAR(100),
  ALTER COLUMN brand                TYPE VARCHAR(100),
  ALTER COLUMN size_spec            TYPE VARCHAR(100),
  ALTER COLUMN selling_price_source TYPE VARCHAR(100),
  ALTER COLUMN discount_rule_source TYPE VARCHAR(100);

-- discount_rules: status_aturan dari DS berisi kalimat panjang.
ALTER TABLE discount_rules
  ALTER COLUMN customer_type TYPE VARCHAR(50),
  ALTER COLUMN mode          TYPE VARCHAR(50),
  ALTER COLUMN rule_status   TYPE VARCHAR(50);

-- branches: selaraskan dengan DB lokal.
ALTER TABLE branches
  ALTER COLUMN location TYPE VARCHAR(100);

COMMIT;
