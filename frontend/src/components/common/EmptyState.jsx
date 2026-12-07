import { cn } from '@/lib/utils';

/**
 * Shared empty state block explaining why no data is shown and offering an optional next action.
 */
export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div
      className={cn(
        'rounded-xl border border-dashed border-light-outline-variant bg-light-surface p-8 text-center shadow-xs',
        className
      )}
    >
      {Icon && (
        <Icon className="mx-auto mb-2 h-8 w-8 text-light-outline/60" aria-hidden="true" />
      )}
      <p className="text-sm font-semibold text-light-on-surface">{title}</p>
      {description && (
        <p className="mt-1 text-xs text-light-on-surface-variant">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
