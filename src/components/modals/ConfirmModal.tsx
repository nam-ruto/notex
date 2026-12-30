import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  danger?: boolean;
  inputLabel?: string;
  initialValue?: string;
  placeholder?: string;
  onConfirm: (value: string) => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  danger = false,
  inputLabel,
  initialValue = '',
  placeholder,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    if (open) setValue(initialValue);
  }, [open, initialValue]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-xl border border-border bg-bg-elevated p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-fg">{title}</h3>
          <button
            onClick={onCancel}
            className="rounded p-0.5 text-fg-subtle hover:bg-bg-hover hover:text-fg"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {description && <p className="mt-2 text-xs leading-relaxed text-fg-muted">{description}</p>}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onConfirm(value);
          }}
        >
          {inputLabel && (
            <div className="mt-3">
              <label className="mb-1.5 block text-xs font-medium text-fg-muted">
                {inputLabel}
              </label>
              <input
                type="text"
                autoFocus
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={placeholder}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-fg outline-none focus:border-accent"
              />
            </div>
          )}

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-border bg-bg px-3 py-1.5 text-xs font-medium text-fg-muted hover:bg-bg-hover hover:text-fg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium text-white cursor-pointer ${
                danger
                  ? 'bg-danger hover:opacity-90'
                  : 'bg-accent hover:bg-accent-hover'
              }`}
            >
              {confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
