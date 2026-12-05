-- Jalankan sekali pada DB yang sudah memakai 001_init.sql
-- psql %DATABASE_URL% -f sql/002_user_active_branch.sql

BEGIN;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS active_branch_id VARCHAR(10)
    REFERENCES branches(branch_id);

CREATE INDEX IF NOT EXISTS idx_users_active_branch
  ON users(active_branch_id);

COMMIT;
