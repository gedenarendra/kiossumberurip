import { useState } from 'react';
import { useStore } from '@/context/store/StoreContext';
import { useToast } from '@/context/toast/ToastContext';
import { CUSTOMER_TYPES, CUSTOMER_TYPE_DESCRIPTIONS } from '@/data/appConfig';
import {
  buildCategoryLimitsState,
  buildDiscountRatesState,
  serializeDiscountRates,
  validateCategoryDiscountLimits,
} from '@/services/catalog/discountService';
import { cn } from '@/lib/utils';

export function MasterDiscountTab() {
  const { discountRule, updateDiscountRule, categories, updateCategory } = useStore();
  const toast = useToast();

  const [prevRule, setPrevRule] = useState(discountRule);
  const [prevCategories, setPrevCategories] = useState(categories);
  const [isActive, setIsActive] = useState(discountRule?.isActive !== false);
  const [rates, setRates] = useState(() => buildDiscountRatesState(discountRule));
  const [categoryLimits, setCategoryLimits] = useState(() => buildCategoryLimitsState(categories));
  const [isSaving, setIsSaving] = useState(false);
  const [savingCategoryId, setSavingCategoryId] = useState(null);

  // Sinkronkan form lokal jika aturan diskon global berubah dari luar (mis. Reset Data Simulasi)
  // tanpa perlu useEffect tambahan; React langsung me-render ulang dengan nilai terbaru.
  if (discountRule !== prevRule) {
    setPrevRule(discountRule);
    setIsActive(discountRule?.isActive !== false);
    setRates(buildDiscountRatesState(discountRule));
  }
  if (categories !== prevCategories) {
    setPrevCategories(categories);
    setCategoryLimits(buildCategoryLimitsState(categories));
  }

  const handleRateChange = (typeId, field, value) => {
    setRates((prev) => ({
      ...prev,
      [typeId]: {
        ...prev[typeId],
        [field]: value,
      },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const saved = await updateDiscountRule({
        isActive,
        ratesByType: serializeDiscountRates(rates),
      });
      toast.success(
        saved.isActive
          ? 'Aturan diskon pelanggan disimpan.'
          : 'Aturan diskon pelanggan dinonaktifkan.'
      );
    } catch (err) {
      toast.error(err?.message || 'Gagal menyimpan aturan diskon.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCategoryLimitChange = (catId, field, value) => {
    setCategoryLimits((prev) => ({
      ...prev,
      [catId]: {
        ...prev[catId],
        [field]: value,
      },
    }));
  };

  const handleSaveCategoryLimit = async (cat) => {
    const entry = categoryLimits[cat.id] || {};
    const minPct = Number(entry.minPct ?? 0);
    const maxPct = Number(entry.maxPct ?? 0);
    const limitError = validateCategoryDiscountLimits(minPct, maxPct);
    if (limitError) {
      toast.error(limitError);
      return;
    }

    setSavingCategoryId(cat.id);
    try {
      await updateCategory(cat.id, {
        standardDiscountMinPct: minPct,
        standardDiscountMaxPct: maxPct,
      });
      toast.success(`Batas diskon kategori "${cat.name}" diperbarui.`);
    } catch (err) {
      toast.error(err?.message || 'Gagal memperbarui batas diskon kategori.');
    } finally {
      setSavingCategoryId(null);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* Header & Global Toggle Card */}
        <div className="flex flex-col gap-4 rounded-2xl border border-light-outline-variant bg-light-surface p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-headline text-base font-bold text-light-on-surface">
                Aturan Diskon Berdasarkan Tipe Pelanggan
              </h2>
              <span
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                  isActive
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-light-surface-container text-light-on-surface-variant'
                )}
              >
                {isActive ? 'Aktif' : 'Nonaktif'}
              </span>
            </div>
            <p className="mt-1 text-xs text-light-on-surface-variant">
              Atur persentase diskon Suku Cadang dan Jasa secara terpisah untuk tiap tipe pelanggan
              (Umum selalu 0%).
            </p>
          </div>

          <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-light-outline-variant bg-light-surface-container px-3.5 py-2 text-xs font-semibold text-light-on-surface">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-light-primary"
            />
            <span>Aktifkan potongan otomatis</span>
          </label>
        </div>

        {/* Unified 4-Column Card Divided by Lines */}
        <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface shadow-sm sm:grid-cols-2 xl:grid-cols-4">
          {CUSTOMER_TYPES.map((type, index) => {
            const isUmum = type.id === 'umum';
            const partsVal = isUmum ? 0 : Number(rates[type.id]?.partsPercent ?? 0);
            const serviceVal = isUmum ? 0 : Number(rates[type.id]?.servicePercent ?? 0);

            return (
              <section
                key={type.id}
                aria-label={`Aturan diskon ${type.label}`}
                className={cn(
                  'flex min-w-0 flex-col justify-between border-light-outline-variant p-5 transition-opacity',
                  index < 3 && 'border-b',
                  index < 2 ? 'sm:border-b' : 'sm:border-b-0',
                  index % 2 === 0 ? 'sm:border-r' : 'sm:border-r-0',
                  'xl:border-b-0',
                  index < 3 && 'xl:border-r',
                  isUmum && 'bg-light-surface-container-low',
                  !isUmum && !isActive && 'opacity-70'
                )}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-headline text-sm font-bold text-light-on-surface">
                      {type.label}
                    </h3>
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums',
                        isUmum
                          ? 'bg-light-surface-container text-light-on-surface-variant'
                          : isActive
                            ? 'bg-light-secondary-container text-light-on-secondary-container'
                            : 'bg-light-surface-container text-light-on-surface-variant'
                      )}
                    >
                      {isUmum
                        ? 'Tetap 0%'
                        : isActive
                          ? `SC ${partsVal}% · Jasa ${serviceVal}%`
                          : 'Nonaktif'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-light-on-surface-variant">
                    {CUSTOMER_TYPE_DESCRIPTIONS[type.id]}
                  </p>
                </div>

                {isUmum ? (
                  <div className="mt-4 space-y-3 border-t border-light-outline-variant pt-4">
                    <div>
                      <span className="block text-xs font-semibold text-light-on-surface-variant">
                        Diskon Suku Cadang (%)
                      </span>
                      <div className="mt-1 flex min-h-10 items-center rounded-lg border border-light-outline-variant bg-light-surface-container px-3 py-1.5 text-sm font-medium text-light-on-surface-variant tabular-nums">
                        0% (Harga Normal)
                      </div>
                    </div>
                    <div>
                      <span className="block text-xs font-semibold text-light-on-surface-variant">
                        Diskon Jasa (%)
                      </span>
                      <div className="mt-1 flex min-h-10 items-center rounded-lg border border-light-outline-variant bg-light-surface-container px-3 py-1.5 text-sm font-medium text-light-on-surface-variant tabular-nums">
                        0% (Harga Normal)
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3 border-t border-light-outline-variant pt-4">
                    {[
                      {
                        field: 'partsPercent',
                        label: 'Diskon Suku Cadang (%)',
                        suffix: 'parts',
                      },
                      {
                        field: 'servicePercent',
                        label: 'Diskon Jasa (%)',
                        suffix: 'service',
                      },
                    ].map(({ field, label, suffix }) => {
                      const maxPercent = type.maxDiscountPercent ?? 100;
                      const rawVal = rates[type.id]?.[field] ?? '0';
                      // Nilai slider di-clamp ke rentang valid agar slider tetap stabil meski user mengetik angka di luar batas.
                      const sliderVal = Math.min(maxPercent, Math.max(0, Number(rawVal) || 0));
                      return (
                        <div key={field}>
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor={`discount-${type.id}-${suffix}`}
                              className="block text-xs font-semibold text-light-on-surface"
                            >
                              {label}
                            </label>
                            <span className="text-[11px] font-medium text-light-on-surface-variant tabular-nums">
                              0%-{maxPercent}%
                            </span>
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <input
                              type="range"
                              min="0"
                              max={maxPercent}
                              step="1"
                              aria-label={`Geser ${label} ${type.label}`}
                              value={sliderVal}
                              onChange={(e) => handleRateChange(type.id, field, e.target.value)}
                              className="h-2 min-w-20 flex-1 cursor-pointer accent-light-primary"
                            />
                            <input
                              id={`discount-${type.id}-${suffix}`}
                              type="number"
                              min="0"
                              max={maxPercent}
                              value={rawVal}
                              onChange={(e) => handleRateChange(type.id, field, e.target.value)}
                              className="min-h-10 w-16 shrink-0 rounded-lg border border-light-outline-variant bg-light-surface px-2 py-1.5 text-center text-sm tabular-nums focus:border-light-primary focus:outline-none"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {/* Save Action Bar */}
        <div className="flex flex-col gap-3 rounded-2xl border border-light-outline-variant bg-light-surface p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-light-on-surface-variant">
            Perubahan aturan diskon langsung diterapkan pada perhitungan POS, Nota, dan jawaban
            Asisten.
          </p>
          <button
            type="submit"
            disabled={isSaving}
            className="min-h-11 shrink-0 rounded-lg bg-light-primary px-5 py-2 text-sm font-semibold text-light-on-primary hover:bg-light-primary-container disabled:opacity-50"
          >
            {isSaving ? 'Menyimpan...' : 'Simpan Aturan Diskon'}
          </button>
        </div>
      </form>

      {categories.length > 0 && (
        <section className="rounded-2xl border border-light-outline-variant bg-light-surface p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="font-headline text-base font-bold text-light-on-surface">
              Batas Diskon Standar per Kategori
            </h2>
            <p className="mt-0.5 text-xs text-light-on-surface-variant">
              Atur batas minimum dan maksimum persentase diskon standar untuk setiap kategori produk
              atau jasa.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-light-outline-variant bg-light-surface-container-low text-xs font-semibold text-light-on-surface-variant">
                <tr>
                  <th className="px-4 py-2.5">Kategori</th>
                  <th className="px-4 py-2.5 text-center">Diskon Min (%)</th>
                  <th className="px-4 py-2.5 text-center">Diskon Maks (%)</th>
                  <th className="px-4 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {categories.map((cat) => {
                  const entry = categoryLimits[cat.id] || { minPct: '0', maxPct: '15' };
                  const isCatSaving = savingCategoryId === cat.id;
                  return (
                    <tr key={cat.id} className="hover:bg-light-surface-container-low">
                      <td className="px-4 py-2.5 font-semibold text-light-on-surface">
                        {cat.name}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          aria-label={`Diskon Min ${cat.name}`}
                          value={entry.minPct}
                          onChange={(e) =>
                            handleCategoryLimitChange(cat.id, 'minPct', e.target.value)
                          }
                          className="min-h-9 w-20 rounded-lg border border-light-outline-variant bg-light-surface px-2 py-1 text-center text-xs tabular-nums focus:border-light-primary focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          aria-label={`Diskon Maks ${cat.name}`}
                          value={entry.maxPct}
                          onChange={(e) =>
                            handleCategoryLimitChange(cat.id, 'maxPct', e.target.value)
                          }
                          className="min-h-9 w-20 rounded-lg border border-light-outline-variant bg-light-surface px-2 py-1 text-center text-xs tabular-nums focus:border-light-primary focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={isCatSaving}
                          onClick={() => handleSaveCategoryLimit(cat)}
                          className="min-h-9 rounded-lg bg-light-primary px-3 py-1.5 text-xs font-semibold text-light-on-primary hover:bg-light-primary-container disabled:opacity-50"
                        >
                          {isCatSaving ? 'Menyimpan...' : 'Simpan'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
