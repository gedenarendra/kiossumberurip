/**
 * Shared page header with optional top badge/context, title, description, and right actions.
 */
export function PageHeader({ title, description, topContent, actions }) {
  return (
    <div className="flex flex-col justify-between gap-3 border-b border-light-outline-variant pb-4 sm:flex-row sm:items-end">
      <div>
        {topContent}
        <h1 className="font-headline text-2xl font-bold tracking-tight text-light-on-surface">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-sm text-light-on-surface-variant">{description}</p>
        )}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
}
