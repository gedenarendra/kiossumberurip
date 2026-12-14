import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Merge Tailwind CSS classes safely.
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

/**
 * Format integer Rupiah amount into Indonesian currency string.
 * Guards against non-numeric or negative inputs.
 */
export function formatRupiah(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 'Rp0';
  const rounded = Math.round(num);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}Rp${Math.abs(rounded).toLocaleString('id-ID')}`;
}

/**
 * Map stock risk status to consistent Tailwind badge classes.
 */
export function getStockRiskBadgeClass(riskStatus) {
  switch (String(riskStatus || '').toLowerCase()) {
    case 'kritis':
    case 'danger':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'waspada':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'aman':
    default:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
}

/**
 * Format ISO date string or Date into Indonesian medium date + short time.
 */
export function formatDateTimeId(value) {
  return new Date(value).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

/**
 * Resolve display label for a customer type ID.
 */
export function getCustomerTypeLabel(customerType, customerTypes = []) {
  return customerTypes.find((c) => c.id === customerType)?.label || 'Umum';
}

/**
 * Generate a UUID v4 (or safe fallback) for idempotency keys and client IDs.
 */
export function makeUuid() {
  const webCrypto = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (webCrypto && typeof webCrypto.randomUUID === 'function') {
    return webCrypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
}

/**
 * Trigger a browser download for a Blob and clean up the object URL.
 */
export function downloadBlob(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
