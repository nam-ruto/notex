import { HardDrive, Database } from 'lucide-react';
import { useNoteStore } from '../../store/useNoteStore';
import { getReadingTimeMinutes, getWordCount } from '../../lib/markdown';

export function StatusBar() {
  const activePath = useNoteStore((s) => s.activePath);
  const notes = useNoteStore((s) => s.notes);
  const editorMode = useNoteStore((s) => s.editorMode);
  const storageMode = useNoteStore((s) => s.storageMode);
  const vaultName = useNoteStore((s) => s.vaultName);

  const note = notes.find((n) => n.path === activePath);
  const words = note ? getWordCount(note.body) : 0;
  const chars = note ? note.body.length : 0;
  const mins = getReadingTimeMinutes(words);

  return (
    <footer className="no-print flex h-7 shrink-0 items-center justify-between border-t border-border bg-bg-sidebar px-3 text-[11px] text-fg-subtle select-none">
      <div className="flex items-center gap-3 min-w-0">
        <span className="inline-flex items-center gap-1 truncate">
          {storageMode === 'local' ? (
            <HardDrive className="h-3 w-3 text-success shrink-0" />
          ) : (
            <Database className="h-3 w-3 text-accent shrink-0" />
          )}
          <span className="truncate">{vaultName}</span>
        </span>
        <span className="hidden sm:inline text-border-strong">•</span>
        <span className="hidden sm:inline">
          {notes.length} {notes.length === 1 ? 'note' : 'notes'}
        </span>
      </div>

      {note && (
        <div className="flex items-center gap-3 shrink-0">
          <span className="uppercase tracking-wider font-medium text-fg-muted">
            {editorMode === 'rich' ? 'Rich' : 'Markdown'}
          </span>
          <span>{words} words</span>
          <span className="hidden sm:inline">{chars} chars</span>
          {mins > 0 && <span className="hidden sm:inline">{mins} min read</span>}
        </div>
      )}
    </footer>
  );
}
