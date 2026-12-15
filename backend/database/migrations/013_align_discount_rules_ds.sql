BEGIN;

INSERT INTO discount_rules (
  customer_type,
  mode,
  default_pct_of_limit,
  max_pct_of_limit,
  rule_status,
  updated_at
) VALUES
  ('umum', 'negosiasi', 0, 100, 'active', NOW()),
  ('rekanan', 'otomatis', 100, 100, 'active', NOW()),
  ('keluarga', 'otomatis', 100, 100, 'active', NOW()),
  ('pemerintah', 'negosiasi', 75, 100, 'active', NOW())
ON CONFLICT (customer_type) DO UPDATE
SET
  mode = EXCLUDED.mode,
  default_pct_of_limit = EXCLUDED.default_pct_of_limit,
  max_pct_of_limit = EXCLUDED.max_pct_of_limit,
  rule_status = CASE
    WHEN LOWER(COALESCE(discount_rules.rule_status, '')) IN ('inactive', 'nonaktif')
      THEN discount_rules.rule_status
    ELSE 'active'
  END,
  updated_at = NOW();

COMMIT;
