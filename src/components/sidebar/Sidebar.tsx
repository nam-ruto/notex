import { useMemo, useRef } from 'react';
import {
  FilePlus2,
  FolderOpen,
  CalendarDays,
  Search,
  Hash,
  Files,
  Download,
  Upload,
  Database,
  HardDrive,
  RefreshCw,
  FileText,
  X,
} from 'lucide-react';
import { selectAllTags, useNoteStore } from '../../store/useNoteStore';
import { FileTree } from './FileTree';
import { isLocalFolderSupported } from '../../storage/localFolder';
import { downloadVaultAsZip } from '../../lib/export';
import { getNoteTags, getNoteTitle } from '../../lib/markdown';

export function Sidebar() {
  const sidebarOpen = useNoteStore((s) => s.sidebarOpen);
  const setSidebarOpen = useNoteStore((s) => s.setSidebarOpen);
  const sidebarTab = useNoteStore((s) => s.sidebarTab);
  const setSidebarTab = useNoteStore((s) => s.setSidebarTab);
  const storageMode = useNoteStore((s) => s.storageMode);
  const vaultName = useNoteStore((s) => s.vaultName);
  const pendingLocalHandle = useNoteStore((s) => s.pendingLocalHandle);
  const notes = useNoteStore((s) => s.notes);
  const activePath = useNoteStore((s) => s.activePath);
  const searchQuery = useNoteStore((s) => s.searchQuery);
  const searchResults = useNoteStore((s) => s.searchResults);
  const activeTag = useNoteStore((s) => s.activeTag);

  const createNote = useNoteStore((s) => s.createNote);
  const openDailyNote = useNoteStore((s) => s.openDailyNote);
  const openLocalFolder = useNoteStore((s) => s.openLocalFolder);
  const reconnectLocalFolder = useNoteStore((s) => s.reconnectLocalFolder);
  const switchToBrowserVault = useNoteStore((s) => s.switchToBrowserVault);
  const importMarkdownFiles = useNoteStore((s) => s.importMarkdownFiles);
  const setSearchQuery = useNoteStore((s) => s.setSearchQuery);
  const setActiveTag = useNoteStore((s) => s.setActiveTag);
  const selectNote = useNoteStore((s) => s.selectNote);
  const setCommandPaletteOpen = useNoteStore((s) => s.setCommandPaletteOpen);
  const addToast = useNoteStore((s) => s.addToast);

  const importInputRef = useRef<HTMLInputElement>(null);

  const allTags = useMemo(() => selectAllTags(notes), [notes]);
  const taggedNotes = useMemo(() => {
    if (!activeTag) return [];
    return notes.filter((n) => getNoteTags(n).includes(activeTag));
  }, [notes, activeTag]);

  if (!sidebarOpen) return null;

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className="fixed inset-0 z-30 bg-black/30 md:hidden"
        onClick={() => setSidebarOpen(false)}
      />

      <aside className="no-print fixed inset-y-0 left-0 z-40 flex h-full w-68 shrink-0 flex-col border-r border-border bg-bg-sidebar md:static md:w-64">
        {/* Brand & Vault header */}
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-3">
          <div className="flex items-center gap-2 min-w-0">
            <img src="./favicon.svg" alt="Notex" className="h-5 w-5 rounded shrink-0" />
            <span className="truncate text-sm font-semibold tracking-tight text-fg">
              Notex
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => void createNote()}
              title="New note"
              className="rounded-md p-1.5 text-fg-muted hover:bg-bg-hover hover:text-fg cursor-pointer"
            >
              <FilePlus2 className="h-4 w-4" />
            </button>
            <button
              onClick={() => void openDailyNote()}
              title="Daily note"
              className="rounded-md p-1.5 text-fg-muted hover:bg-bg-hover hover:text-fg cursor-pointer"
            >
              <CalendarDays className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Quick Search / Command Palette Trigger */}
        <div className="px-2.5 pt-2.5 pb-1.5">
          <button
            onClick={() => setCommandPaletteOpen(true)}
            className="flex w-full items-center gap-2 rounded-lg border border-border bg-bg px-2.5 py-1.5 text-xs text-fg-subtle transition hover:border-border-strong hover:text-fg-muted cursor-pointer"
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="flex-1 text-left">Quick switch…</span>
            <kbd className="rounded border border-border bg-bg-sidebar px-1 py-0.5 text-[10px]">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Pending local folder reconnect banner */}
        {pendingLocalHandle && storageMode === 'browser' && (
          <div className="mx-2.5 mb-2 flex items-center justify-between gap-2 rounded-lg border border-border bg-bg-elevated px-2.5 py-2 text-[11px]">
            <span className="truncate text-fg-muted">
              Reconnect <strong>{pendingLocalHandle.name}</strong>
            </span>
            <button
              onClick={() => void reconnectLocalFolder()}
              className="inline-flex shrink-0 items-center gap-1 rounded bg-accent px-2 py-1 text-[10px] font-medium text-white hover:bg-accent-hover cursor-pointer"
            >
              <RefreshCw className="h-2.5 w-2.5" />
              Open
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-border px-2">
          {(
            [
              { id: 'files', label: 'Files', icon: Files },
              { id: 'search', label: 'Search', icon: Search },
              { id: 'tags', label: 'Tags', icon: Hash },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setSidebarTab(id)}
              className={`flex flex-1 items-center justify-center gap-1 border-b-2 py-2 text-[11px] font-medium transition cursor-pointer ${
                sidebarTab === id
                  ? 'border-accent text-accent'
                  : 'border-transparent text-fg-subtle hover:text-fg'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Tab body */}
        {sidebarTab === 'files' && <FileTree />}

        {sidebarTab === 'search' && (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="p-2.5">
              <div className="flex items-center gap-1.5 rounded-lg border border-border bg-bg px-2.5 py-1.5 focus-within:border-accent">
                <Search className="h-3.5 w-3.5 text-fg-subtle shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Full-text search…"
                  className="min-w-0 flex-1 bg-transparent text-xs text-fg outline-none placeholder:text-fg-subtle"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="text-fg-subtle hover:text-fg cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-1">
              {!searchQuery.trim() ? (
                <p className="px-2 py-4 text-center text-xs text-fg-subtle">
                  Type to search note titles, content, and tags.
                </p>
              ) : searchResults.length === 0 ? (
                <p className="px-2 py-4 text-center text-xs text-fg-subtle">
                  No matches for "{searchQuery}".
                </p>
              ) : (
                searchResults.map((res) => (
                  <button
                    key={res.path}
                    onClick={() => void selectNote(res.path)}
                    className={`w-full rounded-lg px-2.5 py-2 text-left transition cursor-pointer ${
                      res.path === activePath
                        ? 'bg-accent-soft'
                        : 'hover:bg-bg-hover'
                    }`}
                  >
                    <div className="truncate text-xs font-medium text-fg">{res.title}</div>
                    {res.snippet && (
                      <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-fg-subtle">
                        {res.snippet}
                      </div>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {sidebarTab === 'tags' && (
          <div className="flex flex-1 flex-col overflow-hidden p-2.5">
            {allTags.length === 0 ? (
              <p className="py-6 text-center text-xs text-fg-subtle">
                Add <code className="text-[11px]">#tags</code> in your notes or Inspector.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5 pb-3 border-b border-border">
                  {allTags.map(({ tag, count }) => (
                    <button
                      key={tag}
                      onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition cursor-pointer ${
                        activeTag === tag
                          ? 'border-accent bg-accent-soft text-accent font-medium'
                          : 'border-border bg-bg text-fg-muted hover:border-border-strong hover:text-fg'
                      }`}
                    >
                      #{tag}
                      <span className="text-[10px] opacity-65">{count}</span>
                    </button>
                  ))}
                </div>
                <div className="mt-2.5 flex-1 overflow-y-auto space-y-0.5">
                  {activeTag ? (
                    taggedNotes.map((n) => (
                      <button
                        key={n.path}
                        onClick={() => void selectNote(n.path)}
                        className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition cursor-pointer ${
                          n.path === activePath
                            ? 'bg-accent-soft text-accent font-medium'
                            : 'text-fg-muted hover:bg-bg-hover hover:text-fg'
                        }`}
                      >
                        <FileText className="h-3.5 w-3.5 shrink-0 opacity-70" />
                        <span className="truncate">{getNoteTitle(n)}</span>
                      </button>
                    ))
                  ) : (
                    <p className="py-4 text-center text-xs text-fg-subtle">
                      Select a tag to filter notes.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* Storage Footer */}
        <div className="shrink-0 border-t border-border p-2.5 space-y-1.5">
          <div className="flex items-center gap-1.5 px-1 text-[11px] text-fg-muted">
            {storageMode === 'local' ? (
              <HardDrive className="h-3.5 w-3.5 shrink-0 text-success" />
            ) : (
              <Database className="h-3.5 w-3.5 shrink-0 text-accent" />
            )}
            <span className="truncate font-medium">{vaultName}</span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {isLocalFolderSupported() ? (
              <button
                onClick={() => void openLocalFolder()}
                className="inline-flex items-center justify-center gap-1 rounded-md border border-border bg-bg px-2 py-1.5 text-[11px] font-medium text-fg-muted transition hover:bg-bg-hover hover:text-fg cursor-pointer"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Open Folder
              </button>
            ) : (
              <button
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1 rounded-md border border-border bg-bg px-2 py-1.5 text-[11px] font-medium text-fg-muted transition hover:bg-bg-hover hover:text-fg cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Import .md
              </button>
            )}

            <button
              onClick={() => {
                downloadVaultAsZip(notes, vaultName);
                addToast('Exported vault as ZIP', 'success');
              }}
              className="inline-flex items-center justify-center gap-1 rounded-md border border-border bg-bg px-2 py-1.5 text-[11px] font-medium text-fg-muted transition hover:bg-bg-hover hover:text-fg cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export ZIP
            </button>
          </div>

          {storageMode === 'local' ? (
            <button
              onClick={() => void switchToBrowserVault()}
              className="w-full rounded-md px-2 py-1 text-[10px] text-fg-subtle hover:bg-bg-hover hover:text-fg-muted cursor-pointer"
            >
              Switch back to Browser Vault
            </button>
          ) : (
            <button
              onClick={() => importInputRef.current?.click()}
              className="w-full rounded-md px-2 py-1 text-[10px] text-fg-subtle hover:bg-bg-hover hover:text-fg-muted cursor-pointer"
            >
              {isLocalFolderSupported() ? 'Import .md files…' : 'Local folder picker requires Chrome/Edge'}
            </button>
          )}

          <input
            ref={importInputRef}
            type="file"
            accept=".md,.markdown,text/markdown"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                void importMarkdownFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
        </div>
      </aside>
    </>
  );
}
