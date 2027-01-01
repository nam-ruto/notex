import { create } from 'zustand';
import type {
  EditorMode,
  NoteFile,
  SaveStatus,
  SidebarTab,
  StorageAdapter,
  StorageMode,
  ThemeMode,
  ToastMessage,
} from '../types/note';
import { BrowserVaultAdapter } from '../storage/browserVault';
import {
  LocalFolderAdapter,
  clearSavedFolderHandle,
  ensurePermission,
  getSavedFolderHandle,
  pickLocalFolder,
} from '../storage/localFolder';
import { NoteSearchIndex, type SearchResult } from '../lib/search';
import { buildNoteFile } from '../lib/seed';
import { mergeBodyWithFrontmatter, parseFrontmatter } from '../lib/frontmatter';
import {
  ensureMdExtension,
  getBaseName,
  getParentPath,
  getUniqueFolderPath,
  getUniqueNotePath,
  isChildPath,
  isMarkdownFile,
  joinPath,
  normalizePath,
  stripMdExtension,
} from '../lib/path';
import { getNoteTags, todayIsoDate } from '../lib/markdown';

const searchIndex = new NoteSearchIndex();
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const ACTIVE_NOTE_KEY = 'notex-active-note';
const THEME_KEY = 'notex-theme';
const FOLDER_ORDER_PREFIX = 'notex-folder-order:';

type FolderOrderMap = Record<string, string[]>;

function getFolderOrderKey(mode: StorageMode, vaultName: string): string {
  return `${FOLDER_ORDER_PREFIX}${mode}:${vaultName}`;
}

function loadFolderOrder(mode: StorageMode, vaultName: string): FolderOrderMap {
  try {
    const raw = localStorage.getItem(getFolderOrderKey(mode, vaultName));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as FolderOrderMap)
      : {};
  } catch {
    return {};
  }
}

function saveFolderOrder(mode: StorageMode, vaultName: string, order: FolderOrderMap): void {
  try {
    localStorage.setItem(getFolderOrderKey(mode, vaultName), JSON.stringify(order));
  } catch {
    // ignore storage quota errors
  }
}

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    // ignore
  }
  return 'system';
}

function applyTheme(mode: ThemeMode) {
  const isDark =
    mode === 'dark' ||
    (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', isDark);
}

interface PendingAction {
  raw: string;
  path: string;
}

interface NoteStoreState {
  adapter: StorageAdapter;
  storageMode: StorageMode;
  vaultName: string;
  pendingLocalHandle: FileSystemDirectoryHandle | null;

  notes: NoteFile[];
  folders: string[];
  folderOrder: FolderOrderMap;
  activePath: string | null;
  expandedFolders: Record<string, boolean>;

  isLoading: boolean;
  saveStatus: SaveStatus;
  externalConflict: boolean;

  editorMode: EditorMode;
  theme: ThemeMode;
  sidebarOpen: boolean;
  sidebarTab: SidebarTab;
  inspectorOpen: boolean;
  commandPaletteOpen: boolean;
  shortcutsModalOpen: boolean;
  searchQuery: string;
  searchResults: SearchResult[];
  activeTag: string | null;
  toasts: ToastMessage[];

  pendingSave: PendingAction | null;

  // Actions
  init: () => Promise<void>;
  switchToBrowserVault: () => Promise<void>;
  openLocalFolder: () => Promise<void>;
  reconnectLocalFolder: () => Promise<void>;
  importMarkdownFiles: (files: FileList) => Promise<void>;

  selectNote: (path: string) => Promise<void>;
  selectOrCreateNoteByTitle: (title: string) => Promise<void>;
  createNote: (folder?: string, title?: string, initialBody?: string) => Promise<NoteFile>;
  openDailyNote: () => Promise<void>;
  duplicateNote: (path: string) => Promise<void>;
  deleteNote: (path: string) => Promise<void>;
  renameNote: (oldPath: string, newName: string) => Promise<void>;
  moveNote: (oldPath: string, targetFolder: string) => Promise<void>;

  updateActiveRaw: (raw: string) => void;
  updateActiveBody: (body: string) => void;
  updateActiveTitle: (title: string) => Promise<void>;
  togglePinNote: (path: string) => Promise<void>;
  addTagToNote: (path: string, tag: string) => Promise<void>;
  removeTagFromNote: (path: string, tag: string) => Promise<void>;
  flushSave: () => Promise<void>;
  checkExternalChanges: () => Promise<void>;
  reloadActiveNote: () => Promise<void>;

  createFolder: (parent?: string, name?: string) => Promise<void>;
  renameFolder: (oldPath: string, newName: string) => Promise<void>;
  moveFolder: (oldPath: string, targetParent: string) => Promise<void>;
  deleteFolder: (path: string) => Promise<void>;
  reorderFolder: (
    parentPath: string,
    sourcePath: string,
    targetPath: string,
    position: 'before' | 'after',
    allSiblingPaths: string[],
  ) => void;
  toggleFolderExpanded: (path: string) => void;

  setEditorMode: (mode: EditorMode) => void;
  setTheme: (theme: ThemeMode) => void;
  setSidebarOpen: (open: boolean) => void;
  setSidebarTab: (tab: SidebarTab) => void;
  setInspectorOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setShortcutsModalOpen: (open: boolean) => void;
  setSearchQuery: (query: string) => void;
  setActiveTag: (tag: string | null) => void;

  addToast: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;

  saveAsset: (filename: string, data: Blob) => Promise<string | null>;
  resolveAssetUrl: (relativePath: string) => Promise<string | null>;
}

const browserAdapter = new BrowserVaultAdapter();

export const useNoteStore = create<NoteStoreState>((set, get) => ({
  adapter: browserAdapter,
  storageMode: 'browser',
  vaultName: 'Browser Vault',
  pendingLocalHandle: null,

  notes: [],
  folders: [],
  folderOrder: {},
  activePath: null,
  expandedFolders: { Ideas: true, Daily: true },

  isLoading: true,
  saveStatus: 'saved',
  externalConflict: false,

  editorMode: 'rich',
  theme: getInitialTheme(),
  sidebarOpen: typeof window !== 'undefined' ? window.innerWidth >= 900 : true,
  sidebarTab: 'files',
  inspectorOpen: false,
  commandPaletteOpen: false,
  shortcutsModalOpen: false,
  searchQuery: '',
  searchResults: [],
  activeTag: null,
  toasts: [],

  pendingSave: null,

  init: async () => {
    const theme = get().theme;
    applyTheme(theme);
    set({ isLoading: true });

    try {
      // Check if user previously connected a local folder
      const savedHandle = await getSavedFolderHandle();
      if (savedHandle) {
        const granted = await ensurePermission(savedHandle, false);
        if (granted) {
          const localAdapter = new LocalFolderAdapter(savedHandle);
          const snapshot = await localAdapter.loadAll();
          searchIndex.rebuild(snapshot.notes);
          const savedActive = localStorage.getItem(ACTIVE_NOTE_KEY);
          const active =
            snapshot.notes.find((n) => n.path === savedActive)?.path ??
            snapshot.notes[0]?.path ??
            null;
          set({
            adapter: localAdapter,
            storageMode: 'local',
            vaultName: snapshot.vaultName,
            pendingLocalHandle: null,
            notes: snapshot.notes,
            folders: snapshot.folders,
            folderOrder: loadFolderOrder('local', snapshot.vaultName),
            activePath: active,
            isLoading: false,
            saveStatus: 'saved',
          });
          return;
        }
        // Keep handle so UI can show a one-click "Reconnect" button
        set({ pendingLocalHandle: savedHandle });
      }

      const snapshot = await browserAdapter.loadAll();
      searchIndex.rebuild(snapshot.notes);
      const savedActive = localStorage.getItem(ACTIVE_NOTE_KEY);
      const active =
        snapshot.notes.find((n) => n.path === savedActive)?.path ??
        snapshot.notes.find((n) => n.path === 'Welcome to Notex.md')?.path ??
        snapshot.notes[0]?.path ??
        null;

      set({
        adapter: browserAdapter,
        storageMode: 'browser',
        vaultName: snapshot.vaultName,
        notes: snapshot.notes,
        folders: snapshot.folders,
        folderOrder: loadFolderOrder('browser', snapshot.vaultName),
        activePath: active,
        isLoading: false,
        saveStatus: 'saved',
      });
    } catch (err) {
      console.error('Failed to initialize vault:', err);
      set({ isLoading: false });
      get().addToast('Could not load notes vault.', 'error');
    }
  },

  switchToBrowserVault: async () => {
    await get().flushSave();
    await clearSavedFolderHandle();
    set({ isLoading: true, pendingLocalHandle: null });
    const snapshot = await browserAdapter.loadAll();
    searchIndex.rebuild(snapshot.notes);
    const active = snapshot.notes[0]?.path ?? null;
    set({
      adapter: browserAdapter,
      storageMode: 'browser',
      vaultName: snapshot.vaultName,
      notes: snapshot.notes,
      folders: snapshot.folders,
      folderOrder: loadFolderOrder('browser', snapshot.vaultName),
      activePath: active,
      isLoading: false,
      saveStatus: 'saved',
      externalConflict: false,
      activeTag: null,
      searchQuery: '',
      searchResults: [],
    });
    if (active) localStorage.setItem(ACTIVE_NOTE_KEY, active);
    get().addToast('Switched to Browser Vault', 'info');
  },

  openLocalFolder: async () => {
    try {
      await get().flushSave();
      const handle = await pickLocalFolder();
      const granted = await ensurePermission(handle, true);
      if (!granted) {
        get().addToast('Folder permission was denied.', 'warning');
        return;
      }
      set({ isLoading: true });
      const localAdapter = new LocalFolderAdapter(handle);
      const snapshot = await localAdapter.loadAll();
      searchIndex.rebuild(snapshot.notes);
      const active = snapshot.notes[0]?.path ?? null;
      set({
        adapter: localAdapter,
        storageMode: 'local',
        vaultName: snapshot.vaultName,
        pendingLocalHandle: null,
        notes: snapshot.notes,
        folders: snapshot.folders,
        folderOrder: loadFolderOrder('local', snapshot.vaultName),
        activePath: active,
        isLoading: false,
        saveStatus: 'saved',
        externalConflict: false,
        activeTag: null,
        searchQuery: '',
        searchResults: [],
      });
      if (active) localStorage.setItem(ACTIVE_NOTE_KEY, active);
      get().addToast(`Opened local folder "${snapshot.vaultName}"`, 'success');
    } catch (err) {
      set({ isLoading: false });
      // User cancelled picker
      if (err instanceof DOMException && err.name === 'AbortError') return;
      console.error(err);
      get().addToast('Could not open local folder.', 'error');
    }
  },

  reconnectLocalFolder: async () => {
    const handle = get().pendingLocalHandle;
    if (!handle) return;
    try {
      const granted = await ensurePermission(handle, true);
      if (!granted) {
        get().addToast('Permission denied for local folder.', 'warning');
        return;
      }
      await get().flushSave();
      set({ isLoading: true });
      const localAdapter = new LocalFolderAdapter(handle);
      const snapshot = await localAdapter.loadAll();
      searchIndex.rebuild(snapshot.notes);
      const active = snapshot.notes[0]?.path ?? null;
      set({
        adapter: localAdapter,
        storageMode: 'local',
        vaultName: snapshot.vaultName,
        pendingLocalHandle: null,
        notes: snapshot.notes,
        folders: snapshot.folders,
        folderOrder: loadFolderOrder('local', snapshot.vaultName),
        activePath: active,
        isLoading: false,
        saveStatus: 'saved',
        externalConflict: false,
      });
      get().addToast(`Reconnected "${snapshot.vaultName}"`, 'success');
    } catch {
      set({ isLoading: false });
      get().addToast('Failed to reconnect folder.', 'error');
    }
  },

  importMarkdownFiles: async (fileList: FileList) => {
    const entries: Array<{ path: string; raw: string; lastModified: number }> = [];
    for (const file of Array.from(fileList)) {
      if (!isMarkdownFile(file.name)) continue;
      const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
      const path = rel ? normalizePath(rel.split('/').slice(1).join('/') || file.name) : file.name;
      const raw = await file.text();
      entries.push({ path, raw, lastModified: file.lastModified || Date.now() });
    }
    if (entries.length === 0) {
      get().addToast('No Markdown (.md) files found.', 'warning');
      return;
    }

    const { adapter } = get();
    if (adapter instanceof BrowserVaultAdapter) {
      await adapter.importFiles(entries);
    } else {
      for (const entry of entries) {
        await adapter.saveNote(entry.path, entry.raw);
      }
    }

    const snapshot = await adapter.loadAll();
    searchIndex.rebuild(snapshot.notes);
    set({
      notes: snapshot.notes,
      folders: snapshot.folders,
      activePath: entries[0].path,
    });
    get().addToast(`Imported ${entries.length} note${entries.length === 1 ? '' : 's'}`, 'success');
  },

  selectNote: async (path: string) => {
    const current = get().activePath;
    if (current === path) return;
    await get().flushSave();
    localStorage.setItem(ACTIVE_NOTE_KEY, path);
    set({ activePath: path, externalConflict: false });
    if (window.innerWidth < 900) {
      set({ sidebarOpen: false });
    }
  },

  selectOrCreateNoteByTitle: async (title: string) => {
    const target = title.trim().toLowerCase();
    if (!target) return;
    const match = get().notes.find(
      (n) =>
        n.path.toLowerCase() === target ||
        n.path.toLowerCase() === `${target}.md` ||
        n.name.toLowerCase() === target ||
        (typeof n.frontmatter.title === 'string' && n.frontmatter.title.toLowerCase() === target),
    );
    if (match) {
      await get().selectNote(match.path);
    } else {
      const folder = target.includes('/') ? getParentPath(title) : '';
      const base = target.includes('/') ? getBaseName(title) : title;
      await get().createNote(folder, base);
      get().addToast(`Created "${title}"`, 'success');
    }
  },

  createNote: async (folder = '', title = 'Untitled', initialBody?: string) => {
    await get().flushSave();
    const { notes, folders, adapter } = get();
    const existingPaths = new Set(notes.map((n) => n.path.toLowerCase()));
    const normFolder = normalizePath(folder);
    const path = getUniqueNotePath(normFolder, title, existingPaths);
    const name = stripMdExtension(getBaseName(path));
    const today = todayIsoDate();
    const body = initialBody ?? `# ${name}\n\n`;
    const raw = `---\ntitle: ${name}\ncreated: ${today}\nupdated: ${today}\n---\n\n${body}`;
    const lastModified = await adapter.saveNote(path, raw);
    const note = buildNoteFile(path, raw, lastModified);

    const nextFolders = new Set(folders);
    let p = getParentPath(path);
    while (p) {
      nextFolders.add(p);
      p = getParentPath(p);
    }

    searchIndex.upsert(note);
    localStorage.setItem(ACTIVE_NOTE_KEY, path);

    set((state) => ({
      notes: [note, ...state.notes],
      folders: Array.from(nextFolders).sort((a, b) => a.localeCompare(b)),
      activePath: path,
      saveStatus: 'saved',
      externalConflict: false,
      expandedFolders: normFolder
        ? { ...state.expandedFolders, [normFolder]: true }
        : state.expandedFolders,
    }));

    return note;
  },

  openDailyNote: async () => {
    const today = todayIsoDate();
    const targetPath = `Daily/${today}.md`;
    const existing = get().notes.find((n) => n.path.toLowerCase() === targetPath.toLowerCase());
    if (existing) {
      await get().selectNote(existing.path);
      return;
    }
    const label = new Date().toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
    const body = `# ${label}\n\n## Focus\n\n- [ ] \n\n## Notes\n\n`;
    await get().createNote('Daily', today, body);
    get().addToast(`Opened Daily Note (${today})`, 'info');
  },

  duplicateNote: async (path: string) => {
    const orig = get().notes.find((n) => n.path === path);
    if (!orig) return;
    await get().flushSave();
    const parent = getParentPath(path);
    const existingPaths = new Set(get().notes.map((n) => n.path.toLowerCase()));
    const newPath = getUniqueNotePath(parent, `${orig.name} copy`, existingPaths);
    const lastModified = await get().adapter.saveNote(newPath, orig.raw);
    const copy = buildNoteFile(newPath, orig.raw, lastModified);
    searchIndex.upsert(copy);
    set((state) => ({
      notes: [copy, ...state.notes],
      activePath: newPath,
    }));
    get().addToast(`Duplicated as "${copy.name}"`, 'success');
  },

  deleteNote: async (path: string) => {
    if (get().pendingSave?.path === path) {
      if (saveTimer) clearTimeout(saveTimer);
      set({ pendingSave: null });
    }
    await get().adapter.deleteNote(path);
    searchIndex.remove(path);

    set((state) => {
      const nextNotes = state.notes.filter((n) => n.path !== path);
      let nextActive = state.activePath;
      if (state.activePath === path) {
        nextActive = nextNotes[0]?.path ?? null;
        if (nextActive) localStorage.setItem(ACTIVE_NOTE_KEY, nextActive);
        else localStorage.removeItem(ACTIVE_NOTE_KEY);
      }
      return {
        notes: nextNotes,
        activePath: nextActive,
        searchResults: state.searchQuery ? searchIndex.search(state.searchQuery) : [],
      };
    });
    get().addToast('Note deleted', 'info');
  },

  renameNote: async (oldPath: string, newName: string) => {
    const note = get().notes.find((n) => n.path === oldPath);
    if (!note) return;
    const parent = getParentPath(oldPath);
    const newFilename = ensureMdExtension(newName);
    const newPath = joinPath(parent, newFilename);
    if (normalizePath(oldPath) === normalizePath(newPath)) return;

    const existing = get().notes.find(
      (n) => n.path.toLowerCase() === newPath.toLowerCase() && n.path !== oldPath,
    );
    if (existing) {
      get().addToast(`A note named "${stripMdExtension(newFilename)}" already exists.`, 'warning');
      return;
    }

    await get().flushSave();
    const updatedRaw = mergeBodyWithFrontmatter(note.raw, note.body, {
      title: stripMdExtension(newFilename),
      updated: todayIsoDate(),
    });
    const lastModified = await get().adapter.renameNote(oldPath, newPath, updatedRaw);
    const updatedNote = buildNoteFile(newPath, updatedRaw, lastModified);
    searchIndex.remove(oldPath);
    searchIndex.upsert(updatedNote);

    set((state) => ({
      notes: state.notes.map((n) => (n.path === oldPath ? updatedNote : n)),
      activePath: state.activePath === oldPath ? newPath : state.activePath,
      searchResults: state.searchQuery ? searchIndex.search(state.searchQuery) : [],
    }));
    if (get().activePath === newPath) {
      localStorage.setItem(ACTIVE_NOTE_KEY, newPath);
    }
  },

  moveNote: async (oldPath: string, targetFolder: string) => {
    const note = get().notes.find((n) => n.path === oldPath);
    if (!note) return;
    const normTarget = normalizePath(targetFolder);
    if (getParentPath(oldPath) === normTarget) return;

    const existingPaths = new Set(
      get()
        .notes.filter((n) => n.path !== oldPath)
        .map((n) => n.path.toLowerCase()),
    );
    const newPath = getUniqueNotePath(normTarget, note.name, existingPaths);

    await get().flushSave();
    const lastModified = await get().adapter.renameNote(oldPath, newPath, note.raw);
    const moved = buildNoteFile(newPath, note.raw, lastModified);
    searchIndex.remove(oldPath);
    searchIndex.upsert(moved);

    set((state) => ({
      notes: state.notes.map((n) => (n.path === oldPath ? moved : n)),
      activePath: state.activePath === oldPath ? newPath : state.activePath,
      expandedFolders: normTarget
        ? { ...state.expandedFolders, [normTarget]: true }
        : state.expandedFolders,
    }));
    if (get().activePath === newPath) {
      localStorage.setItem(ACTIVE_NOTE_KEY, newPath);
    }
    get().addToast(`Moved to ${normTarget || 'root'}`, 'info');
  },

  updateActiveRaw: (raw: string) => {
    const path = get().activePath;
    if (!path) return;
    const existing = get().notes.find((n) => n.path === path);
    if (!existing || existing.raw === raw) return;

    const updated = buildNoteFile(path, raw, existing.lastModified);
    searchIndex.upsert(updated);

    set((state) => ({
      notes: state.notes.map((n) => (n.path === path ? updated : n)),
      saveStatus: 'unsaved',
      pendingSave: { path, raw },
      searchResults: state.searchQuery ? searchIndex.search(state.searchQuery) : [],
    }));

    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      void get().flushSave();
    }, 450);
  },

  updateActiveBody: (body: string) => {
    const path = get().activePath;
    if (!path) return;
    const existing = get().notes.find((n) => n.path === path);
    if (!existing) return;
    const parsed = parseFrontmatter(existing.raw);
    const nextRaw = mergeBodyWithFrontmatter(
      existing.raw,
      body,
      parsed.hasFrontmatter ? { updated: todayIsoDate() } : undefined,
    );
    get().updateActiveRaw(nextRaw);
  },

  updateActiveTitle: async (title: string) => {
    const path = get().activePath;
    if (!path) return;
    const existing = get().notes.find((n) => n.path === path);
    if (!existing) return;
    const trimmed = title.trim();
    if (!trimmed) return;
    const nextRaw = mergeBodyWithFrontmatter(existing.raw, existing.body, {
      title: trimmed,
      updated: todayIsoDate(),
    });
    get().updateActiveRaw(nextRaw);
    // Sync filename if user renamed an untitled note or matches cleanly
    if (trimmed !== existing.name) {
      await get().renameNote(path, trimmed);
    }
  },

  togglePinNote: async (path: string) => {
    const note = get().notes.find((n) => n.path === path);
    if (!note) return;
    const nextPinned = !note.frontmatter.pinned;
    const nextRaw = mergeBodyWithFrontmatter(note.raw, note.body, {
      pinned: nextPinned ? true : undefined,
      updated: todayIsoDate(),
    });
    const lastModified = await get().adapter.saveNote(path, nextRaw);
    const updated = buildNoteFile(path, nextRaw, lastModified);
    searchIndex.upsert(updated);
    set((state) => ({
      notes: state.notes.map((n) => (n.path === path ? updated : n)),
    }));
  },

  addTagToNote: async (path: string, tag: string) => {
    const clean = tag.trim().replace(/^#/, '').toLowerCase();
    if (!clean) return;
    const note = get().notes.find((n) => n.path === path);
    if (!note) return;
    const currentTags = Array.isArray(note.frontmatter.tags)
      ? note.frontmatter.tags.map((t) => String(t).toLowerCase())
      : [];
    if (currentTags.includes(clean)) return;
    const nextRaw = mergeBodyWithFrontmatter(note.raw, note.body, {
      tags: [...currentTags, clean],
      updated: todayIsoDate(),
    });
    const lastModified = await get().adapter.saveNote(path, nextRaw);
    const updated = buildNoteFile(path, nextRaw, lastModified);
    searchIndex.upsert(updated);
    set((state) => ({
      notes: state.notes.map((n) => (n.path === path ? updated : n)),
    }));
  },

  removeTagFromNote: async (path: string, tag: string) => {
    const clean = tag.trim().replace(/^#/, '').toLowerCase();
    const note = get().notes.find((n) => n.path === path);
    if (!note) return;
    const currentTags = Array.isArray(note.frontmatter.tags)
      ? note.frontmatter.tags.map((t) => String(t).toLowerCase())
      : [];
    const nextTags = currentTags.filter((t) => t !== clean);
    const nextRaw = mergeBodyWithFrontmatter(note.raw, note.body, {
      tags: nextTags.length > 0 ? nextTags : undefined,
      updated: todayIsoDate(),
    });
    const lastModified = await get().adapter.saveNote(path, nextRaw);
    const updated = buildNoteFile(path, nextRaw, lastModified);
    searchIndex.upsert(updated);
    set((state) => ({
      notes: state.notes.map((n) => (n.path === path ? updated : n)),
    }));
  },

  flushSave: async () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    const pending = get().pendingSave;
    if (!pending) return;

    set({ saveStatus: 'saving', pendingSave: null });
    try {
      const lastModified = await get().adapter.saveNote(pending.path, pending.raw);
      set((state) => ({
        saveStatus: 'saved',
        notes: state.notes.map((n) =>
          n.path === pending.path ? { ...n, lastModified } : n,
        ),
      }));
    } catch (err) {
      console.error('Save failed:', err);
      set({ saveStatus: 'error', pendingSave: pending });
      get().addToast('Failed to save note.', 'error');
    }
  },

  checkExternalChanges: async () => {
    const { adapter, activePath, notes, pendingSave } = get();
    if (!adapter.getNoteLastModified || !activePath) return;
    if (pendingSave) return;
    const note = notes.find((n) => n.path === activePath);
    if (!note) return;
    const diskMod = await adapter.getNoteLastModified(activePath);
    if (diskMod && diskMod > note.lastModified + 500) {
      set({ externalConflict: true, saveStatus: 'conflict' });
    }
  },

  reloadActiveNote: async () => {
    const { adapter, activePath } = get();
    if (!activePath) return;
    const snapshot = await adapter.loadAll();
    searchIndex.rebuild(snapshot.notes);
    set({
      notes: snapshot.notes,
      folders: snapshot.folders,
      externalConflict: false,
      saveStatus: 'saved',
      pendingSave: null,
    });
    get().addToast('Reloaded from disk', 'success');
  },

  createFolder: async (parent = '', name = 'New Folder') => {
    const { folders, adapter } = get();
    const existing = new Set(folders.map((f) => f.toLowerCase()));
    const path = getUniqueFolderPath(parent, name, existing);
    await adapter.createFolder(path);
    set((state) => ({
      folders: [...state.folders, path].sort((a, b) => a.localeCompare(b)),
      expandedFolders: {
        ...state.expandedFolders,
        ...(parent ? { [parent]: true } : {}),
        [path]: true,
      },
    }));
  },

  renameFolder: async (oldPath: string, newName: string) => {
    const oldNorm = normalizePath(oldPath);
    const parent = getParentPath(oldNorm);
    const newPath = joinPath(parent, newName.trim());
    if (!newName.trim() || oldNorm === newPath) return;

    await get().flushSave();
    await get().adapter.renameFolder(oldNorm, newPath);

    const nextNotes = get().notes.map((n) => {
      if (isChildPath(oldNorm, n.path)) {
        const updatedPath = `${newPath}${n.path.slice(oldNorm.length)}`;
        return buildNoteFile(updatedPath, n.raw, n.lastModified);
      }
      return n;
    });
    const nextFolders = get()
      .folders.map((f) =>
        isChildPath(oldNorm, f) ? `${newPath}${f.slice(oldNorm.length)}` : f,
      )
      .sort((a, b) => a.localeCompare(b));

    searchIndex.rebuild(nextNotes);
    const active = get().activePath;
    const nextActive =
      active && isChildPath(oldNorm, active)
        ? `${newPath}${active.slice(oldNorm.length)}`
        : active;

    const nextOrder: FolderOrderMap = {};
    for (const [key, list] of Object.entries(get().folderOrder)) {
      const nextKey = isChildPath(oldNorm, key) ? `${newPath}${key.slice(oldNorm.length)}` : key;
      nextOrder[nextKey] = list.map((item) =>
        isChildPath(oldNorm, item) ? `${newPath}${item.slice(oldNorm.length)}` : item,
      );
    }
    saveFolderOrder(get().storageMode, get().vaultName, nextOrder);

    set({
      notes: nextNotes,
      folders: nextFolders,
      folderOrder: nextOrder,
      activePath: nextActive,
    });
    if (nextActive && nextActive !== active) {
      localStorage.setItem(ACTIVE_NOTE_KEY, nextActive);
    }
  },

  moveFolder: async (oldPath: string, targetParent: string) => {
    const oldNorm = normalizePath(oldPath);
    const targetNorm = normalizePath(targetParent);
    if (!oldNorm) return;

    // Prevent moving into itself or its own descendant
    if (targetNorm && isChildPath(oldNorm, targetNorm)) {
      get().addToast('Cannot move a folder into itself or its subfolder.', 'warning');
      return;
    }

    const oldParent = getParentPath(oldNorm);
    if (oldParent === targetNorm) return;

    const folderName = getBaseName(oldNorm);
    const newPath = joinPath(targetNorm, folderName);

    const conflict = get().folders.some(
      (f) => f.toLowerCase() === newPath.toLowerCase() && f !== oldNorm,
    );
    if (conflict) {
      get().addToast(
        `A folder named "${folderName}" already exists in ${targetNorm || 'root'}.`,
        'warning',
      );
      return;
    }

    await get().flushSave();
    try {
      await get().adapter.renameFolder(oldNorm, newPath);
    } catch (err) {
      console.error('Failed to move folder:', err);
      get().addToast('Could not move folder.', 'error');
      return;
    }

    const nextNotes = get().notes.map((n) => {
      if (isChildPath(oldNorm, n.path)) {
        const updatedPath = `${newPath}${n.path.slice(oldNorm.length)}`;
        return buildNoteFile(updatedPath, n.raw, n.lastModified);
      }
      return n;
    });

    const folderSet = new Set<string>();
    for (const f of get().folders) {
      if (isChildPath(oldNorm, f)) {
        folderSet.add(`${newPath}${f.slice(oldNorm.length)}`);
      } else {
        folderSet.add(f);
      }
    }
    folderSet.add(newPath);
    if (targetNorm) {
      let cur = targetNorm;
      while (cur) {
        folderSet.add(cur);
        cur = getParentPath(cur);
      }
    }
    const nextFolders = Array.from(folderSet).sort((a, b) => a.localeCompare(b));

    searchIndex.rebuild(nextNotes);
    const active = get().activePath;
    const nextActive =
      active && isChildPath(oldNorm, active)
        ? `${newPath}${active.slice(oldNorm.length)}`
        : active;
    if (nextActive && nextActive !== active) {
      localStorage.setItem(ACTIVE_NOTE_KEY, nextActive);
    }

    const nextOrder: FolderOrderMap = {};
    for (const [key, list] of Object.entries(get().folderOrder)) {
      const nextKey = key && isChildPath(oldNorm, key)
        ? `${newPath}${key.slice(oldNorm.length)}`
        : key;
      nextOrder[nextKey] = list
        .filter((item) => item !== oldNorm)
        .map((item) =>
          isChildPath(oldNorm, item) ? `${newPath}${item.slice(oldNorm.length)}` : item,
        );
    }
    saveFolderOrder(get().storageMode, get().vaultName, nextOrder);

    const nextExpanded: Record<string, boolean> = {};
    for (const [key, val] of Object.entries(get().expandedFolders)) {
      const nextKey = isChildPath(oldNorm, key)
        ? `${newPath}${key.slice(oldNorm.length)}`
        : key;
      nextExpanded[nextKey] = val;
    }
    if (targetNorm) {
      nextExpanded[targetNorm] = true;
    }

    set({
      notes: nextNotes,
      folders: nextFolders,
      folderOrder: nextOrder,
      expandedFolders: nextExpanded,
      activePath: nextActive,
    });
    get().addToast(`Moved "${folderName}" to ${targetNorm || 'root'}`, 'info');
  },

  deleteFolder: async (path: string) => {
    const norm = normalizePath(path);
    await get().adapter.deleteFolder(norm);
    const nextNotes = get().notes.filter((n) => !isChildPath(norm, n.path));
    const nextFolders = get().folders.filter((f) => !isChildPath(norm, f));
    const nextOrder: FolderOrderMap = {};
    for (const [key, list] of Object.entries(get().folderOrder)) {
      if (isChildPath(norm, key)) continue;
      nextOrder[key] = list.filter((item) => !isChildPath(norm, item));
    }
    saveFolderOrder(get().storageMode, get().vaultName, nextOrder);

    searchIndex.rebuild(nextNotes);
    const active = get().activePath;
    const nextActive =
      active && isChildPath(norm, active) ? (nextNotes[0]?.path ?? null) : active;
    set({
      notes: nextNotes,
      folders: nextFolders,
      folderOrder: nextOrder,
      activePath: nextActive,
    });
    get().addToast(`Deleted folder "${getBaseName(norm)}"`, 'info');
  },

  reorderFolder: (parentPath, sourcePath, targetPath, position, allSiblingPaths) => {
    if (sourcePath === targetPath) return;
    const siblings = allSiblingPaths.filter((p) => p !== sourcePath);
    const targetIdx = siblings.indexOf(targetPath);
    if (targetIdx === -1) return;
    const insertIdx = position === 'before' ? targetIdx : targetIdx + 1;
    siblings.splice(insertIdx, 0, sourcePath);

    const nextOrder: FolderOrderMap = {
      ...get().folderOrder,
      [parentPath]: siblings,
    };
    saveFolderOrder(get().storageMode, get().vaultName, nextOrder);
    set({ folderOrder: nextOrder });
  },

  toggleFolderExpanded: (path: string) => {
    set((state) => ({
      expandedFolders: {
        ...state.expandedFolders,
        [path]: !(state.expandedFolders[path] ?? true),
      },
    }));
  },

  setEditorMode: (editorMode) => set({ editorMode }),
  setTheme: (theme) => {
    localStorage.setItem(THEME_KEY, theme);
    applyTheme(theme);
    set({ theme });
  },
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  setSidebarTab: (sidebarTab) => set({ sidebarTab }),
  setInspectorOpen: (inspectorOpen) => set({ inspectorOpen }),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setShortcutsModalOpen: (shortcutsModalOpen) => set({ shortcutsModalOpen }),
  setSearchQuery: (searchQuery) => {
    set({
      searchQuery,
      searchResults: searchQuery.trim() ? searchIndex.search(searchQuery) : [],
    });
  },
  setActiveTag: (activeTag) => set({ activeTag }),

  addToast: (text, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({ toasts: [...state.toasts, { id, text, type }] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 3200);
  },

  dismissToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
  },

  saveAsset: async (filename: string, data: Blob) => {
    const adapter = get().adapter;
    if (!adapter.saveAsset) return null;
    try {
      return await adapter.saveAsset(filename, data);
    } catch (err) {
      console.error('Failed to save asset:', err);
      get().addToast('Could not save image attachment.', 'error');
      return null;
    }
  },

  resolveAssetUrl: async (relativePath: string) => {
    const adapter = get().adapter;
    if (!adapter.resolveAssetUrl) return null;
    return adapter.resolveAssetUrl(relativePath);
  },
}));

export function selectAllTags(notes: NoteFile[]): Array<{ tag: string; count: number }> {
  const counts = new Map<string, number>();
  for (const note of notes) {
    for (const tag of getNoteTags(note)) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
