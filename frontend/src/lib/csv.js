/**
 * Escape a single CSV cell and neutralize spreadsheet formula injection.
 */
export function escapeCsvCell(value) {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

/**
 * Serialize rows to CSV and trigger browser download.
 */
export function exportRowsToCsv({ headers, keys, rows, filename }) {
  const csv = [headers, ...rows.map((row) => keys.map((key) => row[key]))]
    .map((line) => line.map(escapeCsvCell).join(','))
    .join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
