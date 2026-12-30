import { X, CheckCircle2, AlertTriangle, Info, AlertCircle } from 'lucide-react';
import { useNoteStore } from '../../store/useNoteStore';

export function ToastContainer() {
  const toasts = useNoteStore((s) => s.toasts);
  const dismissToast = useNoteStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="no-print fixed bottom-10 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'warning'
              ? AlertTriangle
              : toast.type === 'error'
                ? AlertCircle
                : Info;
        const iconColor =
          toast.type === 'success'
            ? 'text-success'
            : toast.type === 'warning'
              ? 'text-warning'
              : toast.type === 'error'
                ? 'text-danger'
                : 'text-accent';

        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center gap-2.5 rounded-lg border border-border bg-bg-elevated px-3.5 py-2.5 text-sm text-fg shadow-lg"
          >
            <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} />
            <span>{toast.text}</span>
            <button
              onClick={() => dismissToast(toast.id)}
              className="ml-1 rounded p-0.5 text-fg-subtle hover:bg-bg-hover hover:text-fg"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
