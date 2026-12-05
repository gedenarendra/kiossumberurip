BEGIN;

-- 1. Waktu terakhir diskon produk diperbarui.
ALTER TABLE products
ADD COLUMN IF NOT EXISTS discount_updated_at TIMESTAMPTZ;

-- 2. Sumber diskon produk.
-- seed        : impor data awal
-- ds_ai       : pembaruan melalui DS/AI
-- owner_manual: perubahan manual oleh pemilik
ALTER TABLE products
ADD COLUMN IF NOT EXISTS discount_source TEXT;

-- 3. Isi sumber diskon awal untuk data existing.
-- Hanya baris yang masih NULL yang diperbarui.
UPDATE products
SET discount_source = 'seed'
WHERE discount_source IS NULL;

-- 4. Index kategori (opsional).
-- Dibuat hanya jika category_name tersedia.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'products'
          AND column_name = 'category_name'
    ) THEN
        EXECUTE '
            CREATE INDEX IF NOT EXISTS idx_products_category
            ON products (category_name)
        ';
    ELSE
        RAISE NOTICE
            'Index kategori dilewati: kolom category_name tidak ditemukan';
    END IF;
END
$$;

COMMIT;

-- ============================================================
-- VERIFIKASI MANUAL
-- ============================================================

-- SELECT discount_source, COUNT(*)
-- FROM products
-- GROUP BY discount_source;
