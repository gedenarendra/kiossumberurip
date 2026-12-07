import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export function ToastList({ toasts, onDismiss }) {
  return (
    <div
      aria-live="polite"
      className="no-print fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          role="status"
          className={cn(
            'flex items-start gap-3 rounded-xl border bg-white p-4 shadow-lg transition-all',
            item.type === 'success' && 'border-emerald-200',
            item.type === 'error' && 'border-red-200',
            item.type === 'info' && 'border-slate-200'
          )}
        >
          {item.type === 'success' && (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          )}
          {item.type === 'error' && (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          )}
          {item.type === 'info' && <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />}
          <div className="flex-1 text-sm">
            <p className="font-semibold text-slate-900">{item.title}</p>
            <p className="mt-0.5 text-slate-600">{item.message}</p>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(item.id)}
            aria-label="Tutup notifikasi"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
