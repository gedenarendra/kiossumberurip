-- DB lama dari init dengan kolom "category" → selaraskan ke category_name
BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'products'
      AND column_name = 'category'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'products'
      AND column_name = 'category_name'
  ) THEN
    ALTER TABLE products RENAME COLUMN category TO category_name;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_products_category ON products (category_name);

COMMIT;
