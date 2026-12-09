
'use strict';

const path = require('path');
const dotenv = require('dotenv');
const bcrypt = require('bcrypt');

dotenv.config({
  path: path.join(__dirname, '..', '.env'),
});

const pool = require('../src/db/pool');

const users = [
  {
    username: 'admin',
    email: 'admin@kiossumberurip.com',
    password: 'Admin123!',
    fullName: 'Administrator Kios',
    role: 'admin',
    branchId: null,
    activeBranchId: null,
  },
  {
    username: 'kasir1',
    email: 'kasir1@kiossumberurip.com',
    password: 'Kasir123!',
    fullName: 'Kasir Padang Kerta',
    role: 'cashier',
    branchId: 'BR01',
    activeBranchId: 'BR01',
  },
  {
    username: 'kasir2',
    email: 'kasir2@kiossumberurip.com',
    password: 'Kasir123!',
    fullName: 'Kasir Jalan Nenas',
    role: 'cashier',
    branchId: 'BR02',
    activeBranchId: 'BR02',
  },
  {
    username: 'kasir3',
    email: 'kasir3@kiossumberurip.com',
    password: 'Kasir123!',
    fullName: 'Kasir Paye',
    role: 'cashier',
    branchId: 'BR03',
    activeBranchId: 'BR03',
  },
];

async function seedUsers() {
  try {
    for (const user of users) {
      const passwordHash = await bcrypt.hash(user.password, 10);

      await pool.query(
        `INSERT INTO users (
          username,
          email,
          password_hash,
          full_name,
          role,
          branch_id,
          active_branch_id,
          is_active
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
        ON CONFLICT (username) DO UPDATE SET
          email = EXCLUDED.email,
          full_name = EXCLUDED.full_name,
          role = EXCLUDED.role,
          branch_id = EXCLUDED.branch_id,
          active_branch_id = EXCLUDED.active_branch_id,
          is_active = TRUE`,
        [
          user.username,
          user.email,
          passwordHash,
          user.fullName,
          user.role,
          user.branchId,
          user.activeBranchId,
        ]
      );

      console.log(
        `Memproses akun: ${user.username}` +
          (user.branchId ? ` (cabang ${user.branchId})` : '')
      );
    }

    console.log('\nSeed users berhasil diproses.');
  } catch (error) {
    console.error('Seed gagal:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

seedUsers();
