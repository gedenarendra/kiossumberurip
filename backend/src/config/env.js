'use strict';

const path = require('path');

require('dotenv').config();

const projectRoot = path.join(__dirname, '..', '..');

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '3000', 10),
  DATABASE_URL: process.env.DATABASE_URL,

  CORS_ORIGINS: (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '8h',

  /** Folder data/dashboard/ (hasil handoff:sync atau salinan manual). */
  DASHBOARD_DATA_DIR:
    process.env.DASHBOARD_DATA_DIR ||
    path.join(projectRoot, 'data', 'dashboard'),

  /** Opsional: path ke for_fullstack untuk npm run handoff:sync */
  HANDOFF_FOR_FULLSTACK: process.env.HANDOFF_FOR_FULLSTACK || null,

  /** Integrasi AI Service (FastAPI GenAI) & Internal AI API. */
  AI_SERVICE_URL: (process.env.AI_SERVICE_URL || '').replace(/\/+$/, ''),
  AI_SERVICE_API_KEY: process.env.AI_SERVICE_API_KEY || '',
  AI_SERVICE_TIMEOUT_MS: Math.max(
    1000,
    parseInt(process.env.AI_SERVICE_TIMEOUT_MS || '15000', 10) || 15000
  ),
  FS_INTERNAL_API_KEY: process.env.FS_INTERNAL_API_KEY || '',
};

if (!env.DATABASE_URL) {
  console.error('FATAL: DATABASE_URL tidak ada di .env');
  process.exit(1);
}

if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
  console.error(
    'FATAL: JWT_SECRET wajib diisi dengan minimal 32 karakter'
  );
  process.exit(1);
}

module.exports = env;
