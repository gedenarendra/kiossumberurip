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

export function buildDiscountRatesState(discountRule) {
  const initial = {};
  for (const type of DISCOUNT_CUSTOMER_TYPES) {
    const existing = discountRule?.ratesByType?.[type.id];
    initial[type.id] = {
      partsPercent: String(existing?.partsPercent ?? 0),
      servicePercent: String(existing?.servicePercent ?? 0),
    };
  }
  return initial;
}

export function serializeDiscountRates(rates) {
  const ratesByType = {};
  for (const type of DISCOUNT_CUSTOMER_TYPES) {
    ratesByType[type.id] = {
      partsPercent: Number(rates[type.id]?.partsPercent ?? 0),
      servicePercent: Number(rates[type.id]?.servicePercent ?? 0),
    };
  }
  return ratesByType;
}

export function buildCategoryLimitsState(categories = []) {
  const initial = {};
  for (const cat of categories) {
    initial[cat.id] = {
      minPct: String(cat.minDiscountPct ?? 0),
      maxPct: String(cat.maxDiscountPct ?? 15),
    };
  }
  return initial;
}

export function validateCategoryDiscountLimits(minPct, maxPct) {
  if (
    !Number.isFinite(minPct) ||
    !Number.isFinite(maxPct) ||
    minPct < 0 ||
    maxPct > 100 ||
    minPct > maxPct
  ) {
    return 'Batas diskon harus antara 0%–100% dan Min tidak boleh lebih besar dari Maks.';
  }
  return null;
}
