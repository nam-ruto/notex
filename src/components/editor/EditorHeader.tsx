import { useEffect, useRef, useState } from 'react';
import {
  PanelLeft,
  PanelRight,
  Code2,
  Eye,
  Pin,
  MoreHorizontal,
  Download,
  Printer,
  Copy,
  Trash2,
  Sun,
  Moon,
  Check,
  Loader2,
  AlertTriangle,
  RefreshCw,
  Keyboard,
} from 'lucide-react';
import { useNoteStore } from '../../store/useNoteStore';
import { getParentPath } from '../../lib/path';
import { getNoteTitle } from '../../lib/markdown';
import { downloadNoteAsMarkdown } from '../../lib/export';
import { ConfirmModal } from '../modals/ConfirmModal';

export function EditorHeader() {
  const sidebarOpen = useNoteStore((s) => s.sidebarOpen);
  const setSidebarOpen = useNoteStore((s) => s.setSidebarOpen);
  const inspectorOpen = useNoteStore((s) => s.inspectorOpen);
  const setInspectorOpen = useNoteStore((s) => s.setInspectorOpen);
  const editorMode = useNoteStore((s) => s.editorMode);
  const setEditorMode = useNoteStore((s) => s.setEditorMode);
  const theme = useNoteStore((s) => s.theme);
  const setTheme = useNoteStore((s) => s.setTheme);
  const saveStatus = useNoteStore((s) => s.saveStatus);
  const externalConflict = useNoteStore((s) => s.externalConflict);
  const reloadActiveNote = useNoteStore((s) => s.reloadActiveNote);
  const setShortcutsModalOpen = useNoteStore((s) => s.setShortcutsModalOpen);

  const notes = useNoteStore((s) => s.notes);
  const activePath = useNoteStore((s) => s.activePath);
  const togglePinNote = useNoteStore((s) => s.togglePinNote);
  const duplicateNote = useNoteStore((s) => s.duplicateNote);
  const deleteNote = useNoteStore((s) => s.deleteNote);
  const updateActiveTitle = useNoteStore((s) => s.updateActiveTitle);
  const addToast = useNoteStore((s) => s.addToast);

  const note = notes.find((n) => n.path === activePath) ?? null;

  const [menuOpen, setMenuOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [editingTitle, setEditingTitle] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenuOpen(false);
    setEditingTitle(false);
    setTitleDraft(note ? getNoteTitle(note) : '');
  }, [note?.path]);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, [menuOpen]);

  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const folder = note ? getParentPath(note.path) : '';

  const commitTitle = async () => {
    setEditingTitle(false);
    if (!note) return;
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === getNoteTitle(note)) {
      setTitleDraft(getNoteTitle(note));
      return;
    }
    await updateActiveTitle(trimmed);
  };

  return (
    <header className="no-print flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border bg-bg px-2.5 sm:px-3.5">
      {/* Left */}
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          title="Toggle sidebar (Cmd/Ctrl + \)"
          className="rounded-md p-1.5 text-fg-muted hover:bg-bg-hover hover:text-fg cursor-pointer shrink-0"
          aria-label="Toggle sidebar"
        >
          <PanelLeft className="h-4 w-4" />
        </button>

        {note && (
          <div className="flex min-w-0 items-center gap-1.5 text-sm">
            {folder && (
              <>
                <span className="hidden sm:inline truncate max-w-[160px] text-xs text-fg-subtle">
                  {folder}
                </span>
                <span className="hidden sm:inline text-border-strong">/</span>
              </>
            )}
            {editingTitle ? (
              <input
                type="text"
                autoFocus
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={() => void commitTitle()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void commitTitle();
                  if (e.key === 'Escape') {
                    setTitleDraft(getNoteTitle(note));
                    setEditingTitle(false);
                  }
                }}
                className="min-w-[120px] max-w-[280px] rounded border border-accent bg-bg px-1.5 py-0.5 text-sm font-medium text-fg outline-none"
              />
            ) : (
              <button
                onClick={() => {
                  setTitleDraft(getNoteTitle(note));
                  setEditingTitle(true);
                }}
                title="Click to rename"
                className="truncate max-w-[200px] sm:max-w-[320px] rounded px-1 py-0.5 font-medium text-fg hover:bg-bg-hover cursor-text"
              >
                {getNoteTitle(note)}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Right */}
      <div className="flex shrink-0 items-center gap-1">
        {note && externalConflict && (
          <button
            onClick={() => void reloadActiveNote()}
            className="inline-flex items-center gap-1 rounded-md border border-warning/40 bg-warning/10 px-2 py-1 text-[11px] font-medium text-warning hover:opacity-85 cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            <span className="hidden sm:inline">Changed on disk — Reload</span>
          </button>
        )}

        {note && !externalConflict && (
          <span
            className="hidden md:inline-flex items-center gap-1 px-2 text-[11px] text-fg-subtle select-none"
            title="Auto-save status"
          >
            {saveStatus === 'saving' && (
              <>
                <Loader2 className="h-3 w-3 animate-spin" /> Saving…
              </>
            )}
            {saveStatus === 'unsaved' && <span className="text-fg-muted">Unsaved</span>}
            {saveStatus === 'saved' && (
              <>
                <Check className="h-3 w-3 text-success" /> Saved
              </>
            )}
            {saveStatus === 'error' && (
              <span className="inline-flex items-center gap-1 text-danger">
                <AlertTriangle className="h-3 w-3" /> Error
              </span>
            )}
          </span>
        )}

        {note && (
          <div className="mx-1 flex items-center rounded-lg border border-border bg-bg-sidebar p-0.5">
            <button
              onClick={() => setEditorMode('rich')}
              title="Rich editor (Cmd/Ctrl + E)"
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition cursor-pointer ${
                editorMode === 'rich'
                  ? 'bg-bg-elevated text-fg shadow-xs'
                  : 'text-fg-subtle hover:text-fg'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Rich</span>
            </button>
            <button
              onClick={() => setEditorMode('source')}
              title="Markdown source (Cmd/Ctrl + E)"
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition cursor-pointer ${
                editorMode === 'source'
                  ? 'bg-bg-elevated text-fg shadow-xs'
                  : 'text-fg-subtle hover:text-fg'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Source</span>
            </button>
          </div>
        )}

        <button
          onClick={() => setShortcutsModalOpen(true)}
          title="Keyboard shortcuts (Option/Alt + ?)"
          className="hidden sm:inline-flex rounded-md p-1.5 text-fg-muted hover:bg-bg-hover hover:text-fg cursor-pointer"
          aria-label="Keyboard shortcuts"
        >
          <Keyboard className="h-4 w-4" />
        </button>

        <button
          onClick={() => setTheme(isDark ? 'light' : 'dark')}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="rounded-md p-1.5 text-fg-muted hover:bg-bg-hover hover:text-fg cursor-pointer"
          aria-label="Toggle theme"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {note && (
          <>
            <button
              onClick={() => void togglePinNote(note.path)}
              title={note.frontmatter.pinned ? 'Unpin note' : 'Pin note'}
              className={`rounded-md p-1.5 transition cursor-pointer ${
                note.frontmatter.pinned
                  ? 'text-accent bg-accent-soft'
                  : 'text-fg-muted hover:bg-bg-hover hover:text-fg'
              }`}
              aria-label="Toggle pin"
            >
              <Pin className="h-4 w-4" />
            </button>

            <button
              onClick={() => setInspectorOpen(!inspectorOpen)}
              title="Toggle inspector"
              className={`rounded-md p-1.5 transition cursor-pointer ${
                inspectorOpen
                  ? 'bg-accent-soft text-accent'
                  : 'text-fg-muted hover:bg-bg-hover hover:text-fg'
              }`}
              aria-label="Toggle inspector"
            >
              <PanelRight className="h-4 w-4" />
            </button>

            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((o) => !o)}
                className="rounded-md p-1.5 text-fg-muted hover:bg-bg-hover hover:text-fg cursor-pointer"
                aria-label="More actions"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-9 z-40 w-44 overflow-hidden rounded-lg border border-border bg-bg-elevated p-1 shadow-xl">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      downloadNoteAsMarkdown(note);
                      addToast('Downloaded .md file', 'success');
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-fg hover:bg-bg-hover cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-fg-subtle" />
                    Export as .md
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      window.print();
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-fg hover:bg-bg-hover cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5 text-fg-subtle" />
                    Print / Save PDF
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      void duplicateNote(note.path);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-fg hover:bg-bg-hover cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5 text-fg-subtle" />
                    Duplicate note
                  </button>
                  <div className="my-1 border-t border-border" />
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      setDeleteConfirm(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-danger hover:bg-bg-hover cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete note
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <ConfirmModal
        open={deleteConfirm}
        title="Delete note"
        description={
          note
            ? `Permanently delete "${getNoteTitle(note)}"? This cannot be undone.`
            : undefined
        }
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteConfirm(false)}
        onConfirm={() => {
          setDeleteConfirm(false);
          if (note) void deleteNote(note.path);
        }}
      />
    </header>
  );
}
