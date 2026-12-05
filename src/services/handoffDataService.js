'use strict';

const fs = require('fs');
const path = require('path');

const { parse } = require('csv-parse/sync');

const env = require('../config/env');

function assertDashboardDir() {
  const dir = env.DASHBOARD_DATA_DIR;

  if (!fs.existsSync(dir)) {
    const err = new Error(
      `Folder data/dashboard belum ada: ${dir}. Jalankan npm run handoff:sync`
    );
    err.code = 'HANDOFF_DATA_MISSING';
    err.status = 503;
    throw err;
  }

  return dir;
}

function readDashboardJson(filename) {
  const dir = assertDashboardDir();
  const file = path.join(dir, filename);

  if (!fs.existsSync(file)) {
    const err = new Error(`File dasbor tidak ditemukan: ${filename}`);
    err.code = 'HANDOFF_FILE_MISSING';
    err.status = 404;
    throw err;
  }

  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function readDashboardCsv(filename) {
  const dir = assertDashboardDir();
  const file = path.join(dir, filename);

  if (!fs.existsSync(file)) {
    const err = new Error(`File dasbor tidak ditemukan: ${filename}`);
    err.code = 'HANDOFF_FILE_MISSING';
    err.status = 404;
    throw err;
  }

  const raw = fs.readFileSync(file, 'utf8');

  return parse(raw, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });
}

function getDashboardSummary() {
  return readDashboardJson('dashboard_summary.json');
}

function getRestockRecommendations({ branchId } = {}) {
  const rows = readDashboardCsv('restock_recommendation.csv');

  if (!branchId) {
    return rows;
  }

  const normalized = String(branchId).trim().toUpperCase();

  return rows.filter(
    (row) =>
      String(row.branch_id || '').trim().toUpperCase() === normalized
  );
}

function getDemandForecast() {
  return readDashboardCsv('demand_forecast.csv');
}

module.exports = {
  getDashboardSummary,
  getRestockRecommendations,
  getDemandForecast,
};
