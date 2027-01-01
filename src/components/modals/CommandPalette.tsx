import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  FileText,
  FilePlus2,
  CalendarDays,
  FolderOpen,
  Download,
  Code2,
  Eye,
  Sun,
  Moon,
  PanelLeft,
  PanelRight,
  Database,
  Keyboard,
  Mic,
} from 'lucide-react';
import { useNoteStore } from '../../store/useNoteStore';
import { getNoteTitle, stripMarkdownPreview } from '../../lib/markdown';
import { downloadVaultAsZip } from '../../lib/export';
import { isLocalFolderSupported } from '../../storage/localFolder';

interface PaletteItem {
  id: string;
  label: string;
  subtitle?: string;
  group: 'Notes' | 'Actions';
  icon: React.ReactNode;
  run: () => void | Promise<void>;
}

export function CommandPalette() {
  const open = useNoteStore((s) => s.commandPaletteOpen);
  const setOpen = useNoteStore((s) => s.setCommandPaletteOpen);
  const notes = useNoteStore((s) => s.notes);
  const vaultName = useNoteStore((s) => s.vaultName);
  const storageMode = useNoteStore((s) => s.storageMode);
  const editorMode = useNoteStore((s) => s.editorMode);
  const theme = useNoteStore((s) => s.theme);
  const sidebarOpen = useNoteStore((s) => s.sidebarOpen);
  const inspectorOpen = useNoteStore((s) => s.inspectorOpen);

  const selectNote = useNoteStore((s) => s.selectNote);
  const createNote = useNoteStore((s) => s.createNote);
  const openDailyNote = useNoteStore((s) => s.openDailyNote);
  const openLocalFolder = useNoteStore((s) => s.openLocalFolder);
  const switchToBrowserVault = useNoteStore((s) => s.switchToBrowserVault);
  const setEditorMode = useNoteStore((s) => s.setEditorMode);
  const setTheme = useNoteStore((s) => s.setTheme);
  const setSidebarOpen = useNoteStore((s) => s.setSidebarOpen);
  const setInspectorOpen = useNoteStore((s) => s.setInspectorOpen);
  const setShortcutsModalOpen = useNoteStore((s) => s.setShortcutsModalOpen);
  const addToast = useNoteStore((s) => s.addToast);

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const actions: PaletteItem[] = [
      {
        id: 'action-new',
        label: 'Create new note',
        subtitle: 'Start a blank Markdown note',
        group: 'Actions',
        icon: <FilePlus2 className="h-4 w-4 text-accent" />,
        run: () => createNote(),
      },
      {
        id: 'action-daily',
        label: "Open today's Daily Note",
        subtitle: 'Create or open Daily/YYYY-MM-DD.md',
        group: 'Actions',
        icon: <CalendarDays className="h-4 w-4 text-accent" />,
        run: () => openDailyNote(),
      },
      {
        id: 'action-mode',
        label: editorMode === 'rich' ? 'Switch to Markdown source mode' : 'Switch to Rich editor mode',
        subtitle: 'Shortcut: Cmd/Ctrl + E',
        group: 'Actions',
        icon:
          editorMode === 'rich' ? (
            <Code2 className="h-4 w-4 text-fg-muted" />
          ) : (
            <Eye className="h-4 w-4 text-fg-muted" />
          ),
        run: () => setEditorMode(editorMode === 'rich' ? 'source' : 'rich'),
      },
      {
        id: 'action-theme',
        label: theme === 'dark' ? 'Switch to Light theme' : 'Switch to Dark theme',
        group: 'Actions',
        icon:
          theme === 'dark' ? (
            <Sun className="h-4 w-4 text-fg-muted" />
          ) : (
            <Moon className="h-4 w-4 text-fg-muted" />
          ),
        run: () => setTheme(theme === 'dark' ? 'light' : 'dark'),
      },
      {
        id: 'action-sidebar',
        label: sidebarOpen ? 'Hide sidebar' : 'Show sidebar',
        subtitle: 'Shortcut: Cmd/Ctrl + \\',
        group: 'Actions',
        icon: <PanelLeft className="h-4 w-4 text-fg-muted" />,
        run: () => setSidebarOpen(!sidebarOpen),
      },
      {
        id: 'action-inspector',
        label: inspectorOpen ? 'Hide inspector' : 'Show inspector',
        group: 'Actions',
        icon: <PanelRight className="h-4 w-4 text-fg-muted" />,
        run: () => setInspectorOpen(!inspectorOpen),
      },
      {
        id: 'action-speech',
        label: 'Toggle voice-to-text dictation',
        subtitle: 'Shortcut: Option/Alt + M',
        group: 'Actions',
        icon: <Mic className="h-4 w-4 text-fg-muted" />,
        run: () => {
          window.dispatchEvent(new CustomEvent('notex:toggle-speech'));
        },
      },
      {
        id: 'action-shortcuts',
        label: 'Keyboard shortcuts',
        subtitle: 'Shortcut: Option/Alt + ?',
        group: 'Actions',
        icon: <Keyboard className="h-4 w-4 text-fg-muted" />,
        run: () => setShortcutsModalOpen(true),
      },
      {
        id: 'action-zip',
        label: 'Export vault as ZIP',
        subtitle: `Download all ${notes.length} notes`,
        group: 'Actions',
        icon: <Download className="h-4 w-4 text-fg-muted" />,
        run: () => {
          downloadVaultAsZip(notes, vaultName);
          addToast('Exported vault as ZIP', 'success');
        },
      },
    ];

    if (isLocalFolderSupported()) {
      actions.push({
        id: 'action-local',
        label: 'Open local folder…',
        subtitle: 'Read & write Markdown files directly on disk',
        group: 'Actions',
        icon: <FolderOpen className="h-4 w-4 text-fg-muted" />,
        run: () => openLocalFolder(),
      });
    }

    if (storageMode === 'local') {
      actions.push({
        id: 'action-browser',
        label: 'Switch to Browser Vault',
        subtitle: 'Use IndexedDB scratchpad vault',
        group: 'Actions',
        icon: <Database className="h-4 w-4 text-fg-muted" />,
        run: () => switchToBrowserVault(),
      });
    }

    const noteItems: PaletteItem[] = notes
      .slice()
      .sort((a, b) => b.lastModified - a.lastModified)
      .map((n) => ({
        id: `note-${n.path}`,
        label: getNoteTitle(n),
        subtitle: n.path !== `${n.name}.md` ? n.path : stripMarkdownPreview(n.body, 70),
        group: 'Notes',
        icon: <FileText className="h-4 w-4 text-fg-subtle" />,
        run: () => selectNote(n.path),
      }));

    const q = query.trim().toLowerCase();
    const all = [...noteItems, ...actions];
    if (!q) return [...actions.slice(0, 2), ...noteItems.slice(0, 8), ...actions.slice(2)];
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.subtitle?.toLowerCase().includes(q) ?? false),
    );
  }, [
    notes,
    query,
    editorMode,
    theme,
    sidebarOpen,
    inspectorOpen,
    storageMode,
    vaultName,
    selectNote,
    createNote,
    openDailyNote,
    openLocalFolder,
    switchToBrowserVault,
    setEditorMode,
    setTheme,
    setSidebarOpen,
    setInspectorOpen,
    setShortcutsModalOpen,
    addToast,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const execute = (item: PaletteItem) => {
    setOpen(false);
    void item.run();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (items[selectedIndex]) {
        execute(items[selectedIndex]);
      } else if (query.trim()) {
        setOpen(false);
        void createNote('', query.trim());
      }
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[14vh] backdrop-blur-[1px]"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-border bg-bg-elevated shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 text-fg-subtle shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes or run a command…"
            className="flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle"
          />
          <kbd className="rounded border border-border bg-bg-sidebar px-1.5 py-0.5 text-[10px] text-fg-subtle">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <button
              onClick={() => {
                setOpen(false);
                void createNote('', query.trim());
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm text-fg hover:bg-bg-hover cursor-pointer"
            >
              <FilePlus2 className="h-4 w-4 text-accent" />
              <span>
                Create note <strong>"{query.trim()}"</strong>
              </span>
            </button>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => execute(item)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition cursor-pointer ${
                  idx === selectedIndex ? 'bg-accent-soft text-fg' : 'text-fg-muted hover:bg-bg-hover'
                }`}
              >
                <span className="shrink-0">{item.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-fg">{item.label}</div>
                  {item.subtitle && (
                    <div className="truncate text-[11px] text-fg-subtle">{item.subtitle}</div>
                  )}
                </div>
                <span className="text-[10px] uppercase tracking-wider text-fg-subtle">
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
