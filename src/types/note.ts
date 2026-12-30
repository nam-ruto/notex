export type StorageMode = 'browser' | 'local';
export type EditorMode = 'rich' | 'source';
export type ThemeMode = 'light' | 'dark' | 'system';
export type SidebarTab = 'files' | 'search' | 'tags';
export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'conflict' | 'error';

export interface NoteFrontmatter {
  title?: string;
  tags?: string[];
  pinned?: boolean;
  created?: string;
  updated?: string;
  [key: string]: unknown;
}

export interface NoteFile {
  /** Normalized relative path using forward slashes, e.g. "Daily/2026-12-30.md" */
  path: string;
  /** Filename without extension */
  name: string;
  /** Raw file contents including optional YAML frontmatter */
  raw: string;
  /** Parsed frontmatter metadata */
  frontmatter: NoteFrontmatter;
  /** Markdown body without frontmatter */
  body: string;
  /** Last modified timestamp in ms */
  lastModified: number;
}

export interface FolderEntry {
  /** Normalized relative path without trailing slash, e.g. "Projects/Web" */
  path: string;
  name: string;
}

export interface HeadingItem {
  id: string;
  level: number;
  text: string;
  index: number;
}

export interface VaultSnapshot {
  notes: NoteFile[];
  folders: string[];
  vaultName: string;
}

export interface StorageAdapter {
  readonly mode: StorageMode;
  readonly name: string;
  loadAll(): Promise<VaultSnapshot>;
  saveNote(path: string, raw: string): Promise<number>;
  deleteNote(path: string): Promise<void>;
  renameNote(oldPath: string, newPath: string, raw: string): Promise<number>;
  createFolder(path: string): Promise<void>;
  deleteFolder(path: string): Promise<void>;
  renameFolder(oldPath: string, newPath: string): Promise<void>;
  getNoteLastModified?(path: string): Promise<number | null>;
  saveAsset?(filename: string, data: Blob): Promise<string>;
  resolveAssetUrl?(relativePath: string): Promise<string | null>;
}

export interface ToastMessage {
  id: string;
  text: string;
  type: 'info' | 'success' | 'warning' | 'error';
}
