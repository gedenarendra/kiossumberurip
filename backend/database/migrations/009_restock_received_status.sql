-- Idempotent: izinkan status 'received' pada restock_drafts.status.
DO $$
DECLARE
  v_constraint TEXT;
BEGIN
  SELECT c.conname INTO v_constraint
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  WHERE t.relname = 'restock_drafts'
    AND c.contype = 'c'
    AND pg_get_constraintdef(c.oid) ILIKE '%status%';

  IF v_constraint IS NOT NULL THEN
    EXECUTE format('ALTER TABLE restock_drafts DROP CONSTRAINT %I', v_constraint);
  END IF;

  ALTER TABLE restock_drafts
    ADD CONSTRAINT restock_drafts_status_check
    CHECK (status IN ('draft', 'approved', 'rejected', 'ordered', 'received'));
END $$;
