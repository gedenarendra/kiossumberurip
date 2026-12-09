-- Migrasi: kunci lokasi kerja karyawan non-admin berdasarkan branch_id (tanpa kolom redundan)

BEGIN;

-- Bersihkan kolom/constraint sementara jika sebelumnya sempat dibuat
ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_cashier_location_lock;
ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_employee_type;
DROP INDEX IF EXISTS idx_users_employee_type;
ALTER TABLE users DROP COLUMN IF EXISTS employee_type;

-- Pastikan active_branch_id karyawan non-admin selalu terkunci ke branch_id miliknya
UPDATE users
SET
  active_branch_id = branch_id,
  updated_at = NOW()
WHERE role <> 'admin'
  AND branch_id IS NOT NULL
  AND active_branch_id IS DISTINCT FROM branch_id;

ALTER TABLE users
  DROP CONSTRAINT IF EXISTS chk_users_non_admin_branch_lock;

ALTER TABLE users
  ADD CONSTRAINT chk_users_non_admin_branch_lock
  CHECK (
    role = 'admin'
    OR (
      branch_id IS NOT NULL
      AND (active_branch_id IS NULL OR active_branch_id = branch_id)
    )
  );

COMMIT;
