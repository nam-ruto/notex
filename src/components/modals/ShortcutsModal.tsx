import { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';
import { useNoteStore } from '../../store/useNoteStore';

const isMac =
  typeof navigator !== 'undefined' &&
  /Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);

const MOD = isMac ? '⌘' : 'Ctrl';
const ALT = isMac ? '⌥' : 'Alt';
const SHIFT = isMac ? '⇧' : 'Shift';

interface ShortcutGroup {
  title: string;
  items: Array<{ label: string; keys: string[] }>;
}

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'General',
    items: [
      { label: 'Command palette / Quick switch', keys: [MOD, 'K'] },
      { label: 'Show keyboard shortcuts', keys: [ALT, '?'] },
      { label: 'Save note immediately', keys: [MOD, 'S'] },
      { label: 'Toggle sidebar', keys: [MOD, '\\'] },
      { label: 'Toggle Rich / Markdown source', keys: [MOD, 'E'] },
      { label: 'Toggle voice-to-text dictation', keys: [ALT, 'M'] },
    ],
  },
  {
    title: 'Formatting',
    items: [
      { label: 'Bold', keys: [MOD, 'B'] },
      { label: 'Italic', keys: [MOD, 'I'] },
      { label: 'Underline', keys: [MOD, 'U'] },
      { label: 'Highlight', keys: [MOD, SHIFT, 'H'] },
      { label: 'Undo', keys: [MOD, 'Z'] },
      { label: 'Redo', keys: [MOD, SHIFT, 'Z'] },
    ],
  },
  {
    title: 'Lists, Tables & Links',
    items: [
      { label: 'Indent list / task item', keys: ['Tab'] },
      { label: 'Outdent list / task item', keys: [SHIFT, 'Tab'] },
      { label: 'Next table cell', keys: ['Tab'] },
      { label: 'Previous table cell', keys: [SHIFT, 'Tab'] },
      { label: 'Open link or [[wiki-link]]', keys: [MOD, 'Click'] },
    ],
  },
];

export function ShortcutsModal() {
  const open = useNoteStore((s) => s.shortcutsModalOpen);
  const setOpen = useNoteStore((s) => s.setShortcutsModalOpen);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-xl border border-border bg-bg-elevated shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-fg">
            <Keyboard className="h-4 w-4 text-accent" />
            Keyboard Shortcuts
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-md p-1 text-fg-subtle hover:bg-bg-hover hover:text-fg cursor-pointer"
            aria-label="Close shortcuts"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto p-4 space-y-5">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title}>
              <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
                {group.title}
              </h3>
              <ul className="space-y-1.5">
                {group.items.map((item) => (
                  <li
                    key={item.label}
                    className="flex items-center justify-between gap-4 rounded-md px-1 py-1 text-xs"
                  >
                    <span className="text-fg-muted">{item.label}</span>
                    <span className="flex shrink-0 items-center gap-1">
                      {item.keys.map((k, idx) => (
                        <kbd
                          key={`${item.label}-${idx}`}
                          className="inline-flex min-w-[22px] items-center justify-center rounded border border-border bg-bg-sidebar px-1.5 py-0.5 font-mono text-[10px] font-medium text-fg shadow-[0_1px_0_0_var(--border)]"
                        >
                          {k}
                        </kbd>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-bg-sidebar px-4 py-2 text-[11px] text-fg-subtle">
          <span>
            Press <kbd className="rounded border border-border bg-bg px-1 font-mono text-[10px]">{ALT}</kbd> +{' '}
            <kbd className="rounded border border-border bg-bg px-1 font-mono text-[10px]">?</kbd> anytime
          </span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
}
