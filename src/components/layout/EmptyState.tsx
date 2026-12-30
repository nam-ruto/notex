import { FilePlus2, FolderOpen, Command } from 'lucide-react';
import { useNoteStore } from '../../store/useNoteStore';
import { isLocalFolderSupported } from '../../storage/localFolder';

export function EmptyState() {
  const createNote = useNoteStore((s) => s.createNote);
  const openLocalFolder = useNoteStore((s) => s.openLocalFolder);
  const setCommandPaletteOpen = useNoteStore((s) => s.setCommandPaletteOpen);

  return (
    <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-bg-sidebar text-accent">
        <FilePlus2 className="h-6 w-6" />
      </div>
      <h2 className="text-lg font-semibold text-fg">No note selected</h2>
      <p className="mt-1.5 max-w-sm text-sm text-fg-muted">
        Create a new Markdown note, open a local folder from your computer, or search existing notes.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        <button
          onClick={() => void createNote()}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover cursor-pointer"
        >
          <FilePlus2 className="h-4 w-4" />
          New Note
        </button>
        {isLocalFolderSupported() && (
          <button
            onClick={() => void openLocalFolder()}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-bg-elevated px-4 py-2 text-sm font-medium text-fg transition hover:bg-bg-hover cursor-pointer"
          >
            <FolderOpen className="h-4 w-4" />
            Open Local Folder
          </button>
        )}
        <button
          onClick={() => setCommandPaletteOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-border bg-bg-elevated px-3.5 py-2 text-sm font-medium text-fg-muted transition hover:bg-bg-hover hover:text-fg cursor-pointer"
        >
          <Command className="h-3.5 w-3.5" />
          Quick Switch
        </button>
      </div>
    </div>
  );
}
