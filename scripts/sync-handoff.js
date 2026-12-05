'use strict';

/**
 * Menyalin seed/ dan dashboard_data/ dari paket for_fullstack (tim DS)
 * ke dalam repo backend. Jalankan setelah ada pembaruan handoff.
 *
 *   HANDOFF_FOR_FULLSTACK=".../handoff/for_fullstack" node scripts/sync-handoff.js
 */

const fs = require('fs');
const path = require('path');

const dotenv = require('dotenv');
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const projectRoot = path.join(__dirname, '..');

const handoffRoot =
  process.env.HANDOFF_FOR_FULLSTACK ||
  process.env.HANDOFF_DIR;

if (!handoffRoot) {
  console.error(
    'FATAL: set HANDOFF_FOR_FULLSTACK ke folder for_fullstack (berisi seed/ dan dashboard_data/)'
  );
  process.exit(1);
}

const sources = [
  {
    label: 'seed',
    from: path.join(handoffRoot, 'seed'),
    to: path.join(projectRoot, 'seed', 'data'),
  },
  {
    label: 'dashboard_data',
    from: path.join(handoffRoot, 'dashboard_data'),
    to: path.join(projectRoot, 'data', 'dashboard_data'),
  },
];

function copyDir(from, to) {
  if (!fs.existsSync(from)) {
    throw new Error(`Folder sumber tidak ada: ${from}`);
  }

  fs.mkdirSync(to, { recursive: true });

  const entries = fs.readdirSync(from, { withFileTypes: true });
  let copied = 0;

  for (const entry of entries) {
    if (!entry.isFile()) {
      continue;
    }

    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    fs.copyFileSync(src, dest);
    copied += 1;
  }

  return copied;
}

(async () => {
  console.log(`Handoff: ${handoffRoot}`);

  for (const { label, from, to } of sources) {
    const n = copyDir(from, to);
    console.log(`[OK] ${label}: ${n} file -> ${to}`);
  }

  console.log('\nSelesai. Lanjut: node seed/import.js && node seed/validate.js');
})().catch((err) => {
  console.error('FATAL:', err.message);
  process.exitCode = 1;
});
