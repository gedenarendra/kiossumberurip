import { DISCOUNT_CUSTOMER_TYPES } from '@/data/appConfig';

/**
 * Validate and normalize discount rule settings per customer type (parts & service).
 */
export function normalizeDiscountRule({ isActive, ratesByType }) {
  const normalizedRates = {};

  for (const type of DISCOUNT_CUSTOMER_TYPES) {
    const rawCustomerRates = ratesByType?.[type.id] || {};
    const maxPercent = type.maxDiscountPercent ?? 100;
    const parts = Number(rawCustomerRates.partsPercent ?? 0);
    const service = Number(rawCustomerRates.servicePercent ?? 0);

    if (!Number.isFinite(parts) || parts < 0 || parts > maxPercent) {
      throw new Error(
        `Persentase diskon Suku Cadang untuk ${type.label} harus antara 0% hingga ${maxPercent}%.`
      );
    }
    if (!Number.isFinite(service) || service < 0 || service > maxPercent) {
      throw new Error(
        `Persentase diskon Jasa untuk ${type.label} harus antara 0% hingga ${maxPercent}%.`
      );
    }

    normalizedRates[type.id] = {
      partsPercent: Math.round(parts),
      servicePercent: Math.round(service),
    };
  }

  return {
    isActive: Boolean(isActive),
    ratesByType: normalizedRates,
  };
}
