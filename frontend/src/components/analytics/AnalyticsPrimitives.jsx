/* Komponen Kartu Standar Clean */
export function Card({ title, subtitle, right, footer, children, className = '' }) {
  return (
    <section
      className={`flex flex-col rounded-2xl border border-zinc-200/80 bg-white ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 px-6 py-4">
        <div className="min-w-0">
          <h2 className="font-headline text-sm font-semibold tracking-tight text-zinc-900 sm:text-base">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">{subtitle}</p>
          )}
        </div>
        {right && <div className="shrink-0">{right}</div>}
      </div>

      <div className="flex-1 px-6 py-5">{children}</div>

      {footer && (
        <div className="rounded-b-2xl border-t border-zinc-100 bg-zinc-50/70 px-6 py-3 text-xs leading-relaxed text-zinc-600">
          {footer}
        </div>
      )}
    </section>
  );
}

/* Kartu KPI Atas */
export function KpiCard({ icon: Icon, label, value, caption, accent = false }) {
  return (
    <div
      className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
        accent
          ? 'border-shell bg-shell text-on-shell'
          : 'border-zinc-200/80 bg-white text-zinc-900'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-xs font-medium ${
            accent ? 'text-shell-muted' : 'text-zinc-500'
          }`}
        >
          {label}
        </span>
        <span
          className={`flex h-8 w-8 items-center justify-center rounded-lg ${
            accent ? 'bg-white/10 text-accent' : 'bg-zinc-100 text-zinc-600'
          }`}
        >
          <Icon aria-hidden="true" className="h-4 w-4" />
        </span>
      </div>

      <div className="mt-4">
        <p
          className={`font-headline text-2xl font-bold tracking-tight tabular-nums ${
            accent ? 'text-accent' : 'text-zinc-900'
          }`}
        >
          {value}
        </p>
        <p
          className={`mt-1 text-xs ${
            accent ? 'text-shell-muted' : 'text-zinc-500'
          }`}
        >
          {caption}
        </p>
      </div>
    </div>
  );
}

/* Tooltip Bersih & Informatif */
export function CleanTooltip({ active, payload, label, formatter, showMargin = false }) {
  if (!active || !payload?.length) return null;
  const omzetItem = payload.find((p) => p.dataKey === 'omzet');
  const labaItem = payload.find((p) => p.dataKey === 'laba');
  const marginPct =
    showMargin && omzetItem?.value
      ? ((labaItem?.value / omzetItem.value) * 100).toFixed(1)
      : null;

  return (
    <div className="min-w-44 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-xs shadow-lg">
      {label && <p className="mb-2 border-b border-zinc-100 pb-1.5 font-semibold text-zinc-900">{label}</p>}
      <div className="space-y-1.5">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-zinc-500">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || entry.payload?.fill || entry.fill }}
              />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums text-zinc-900">
              {formatter ? formatter(entry.value) : entry.value}
            </span>
          </div>
        ))}
        {marginPct !== null && (
          <div className="flex items-center justify-between gap-4 border-t border-zinc-100 pt-1.5">
            <span className="text-zinc-500">Rasio Margin</span>
            <span className="font-semibold tabular-nums text-emerald-700">{marginPct}%</span>
          </div>
        )}
      </div>
    </div>
  );
}

export function MarginBadge({ value }) {
  if (value == null) return <span className="text-zinc-400">-</span>;
  const style =
    value >= 30
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
      : value >= 18
        ? 'bg-amber-50 text-amber-700 border-amber-200/70'
        : 'bg-zinc-100 text-zinc-600 border-zinc-200';
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${style}`}
    >
      {value.toFixed(1)}%
    </span>
  );
}

export function LoadingSkeleton() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 rounded-2xl bg-zinc-200/70" />
        ))}
      </div>
      <div className="h-80 rounded-2xl bg-zinc-200/70" />
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="h-80 rounded-2xl bg-zinc-200/60 lg:col-span-7" />
        <div className="h-80 rounded-2xl bg-zinc-200/60 lg:col-span-5" />
      </div>
    </div>
  );
}
