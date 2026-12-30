import { del, get, set } from 'idb-keyval';
import type { NoteFile, StorageAdapter, VaultSnapshot } from '../types/note';
import { buildNoteFile } from '../lib/seed';
import {
  getBaseName,
  getParentPath,
  isMarkdownFile,
  joinPath,
  normalizePath,
} from '../lib/path';

const HANDLE_KEY = 'notex-local-folder-handle-v1';
const IGNORED_DIRS = new Set(['.git', 'node_modules', '.obsidian', '.trash', '.vscode']);

export function isLocalFolderSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

export async function getSavedFolderHandle(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const handle = await get<FileSystemDirectoryHandle>(HANDLE_KEY);
    return handle ?? null;
  } catch {
    return null;
  }
}

export async function clearSavedFolderHandle(): Promise<void> {
  await del(HANDLE_KEY);
}

export async function pickLocalFolder(): Promise<FileSystemDirectoryHandle> {
  if (!window.showDirectoryPicker) {
    throw new Error('Your browser does not support direct local folder access.');
  }
  const handle = await window.showDirectoryPicker({
    id: 'notex-vault',
    mode: 'readwrite',
  });
  await set(HANDLE_KEY, handle);
  return handle;
}

export async function ensurePermission(
  handle: FileSystemDirectoryHandle,
  requestIfNeeded = true,
): Promise<boolean> {
  const opts: FileSystemPermissionDescriptor = { mode: 'readwrite' };
  const current = await handle.queryPermission(opts);
  if (current === 'granted') return true;
  if (!requestIfNeeded) return false;
  const requested = await handle.requestPermission(opts);
  return requested === 'granted';
}

export class LocalFolderAdapter implements StorageAdapter {
  readonly mode = 'local' as const;
  readonly name: string;
  private root: FileSystemDirectoryHandle;
  private assetUrlCache = new Map<string, string>();

  constructor(handle: FileSystemDirectoryHandle) {
    this.root = handle;
    this.name = handle.name || 'Local Folder';
  }

  getHandle(): FileSystemDirectoryHandle {
    return this.root;
  }

  async loadAll(): Promise<VaultSnapshot> {
    const notes: NoteFile[] = [];
    const folders: string[] = [];

    const walk = async (dir: FileSystemDirectoryHandle, prefix: string) => {
      for await (const entry of dir.values()) {
        if (entry.name.startsWith('.') && entry.kind === 'directory') continue;
        if (entry.kind === 'directory') {
          if (IGNORED_DIRS.has(entry.name)) continue;
          const folderPath = joinPath(prefix, entry.name);
          if (entry.name !== 'assets') {
            folders.push(folderPath);
          }
          await walk(entry as FileSystemDirectoryHandle, folderPath);
        } else if (entry.kind === 'file' && isMarkdownFile(entry.name)) {
          const fileHandle = entry as FileSystemFileHandle;
          const file = await fileHandle.getFile();
          const raw = await file.text();
          const notePath = joinPath(prefix, entry.name);
          notes.push(buildNoteFile(notePath, raw, file.lastModified));
        }
      }
    };

    await walk(this.root, '');

    return {
      notes,
      folders: folders.sort((a, b) => a.localeCompare(b)),
      vaultName: this.name,
    };
  }

  private async getDirHandle(path: string, create = false): Promise<FileSystemDirectoryHandle> {
    const norm = normalizePath(path);
    if (!norm) return this.root;
    const parts = norm.split('/').filter(Boolean);
    let current = this.root;
    for (const part of parts) {
      current = await current.getDirectoryHandle(part, { create });
    }
    return current;
  }

  async saveNote(path: string, raw: string): Promise<number> {
    const norm = normalizePath(path);
    const parentPath = getParentPath(norm);
    const filename = getBaseName(norm);
    const dir = await this.getDirHandle(parentPath, true);
    const fileHandle = await dir.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(raw);
    await writable.close();
    const file = await fileHandle.getFile();
    return file.lastModified;
  }

  async deleteNote(path: string): Promise<void> {
    const norm = normalizePath(path);
    const parentPath = getParentPath(norm);
    const filename = getBaseName(norm);
    const dir = await this.getDirHandle(parentPath, false);
    await dir.removeEntry(filename);
  }

  async renameNote(oldPath: string, newPath: string, raw: string): Promise<number> {
    const lastModified = await this.saveNote(newPath, raw);
    if (normalizePath(oldPath) !== normalizePath(newPath)) {
      try {
        await this.deleteNote(oldPath);
      } catch {
        // Ignore if old file was already removed externally
      }
    }
    return lastModified;
  }

  async createFolder(path: string): Promise<void> {
    await this.getDirHandle(path, true);
  }

  async deleteFolder(path: string): Promise<void> {
    const norm = normalizePath(path);
    const parentPath = getParentPath(norm);
    const name = getBaseName(norm);
    const dir = await this.getDirHandle(parentPath, false);
    await dir.removeEntry(name, { recursive: true });
  }

  async renameFolder(oldPath: string, newPath: string): Promise<void> {
    const oldNorm = normalizePath(oldPath);
    const newNorm = normalizePath(newPath);
    if (oldNorm === newNorm) return;

    const srcDir = await this.getDirHandle(oldNorm, false);
    const dstDir = await this.getDirHandle(newNorm, true);

    const copyRecursive = async (
      src: FileSystemDirectoryHandle,
      dst: FileSystemDirectoryHandle,
    ) => {
      for await (const entry of src.values()) {
        if (entry.kind === 'directory') {
          const nextDst = await dst.getDirectoryHandle(entry.name, { create: true });
          await copyRecursive(entry as FileSystemDirectoryHandle, nextDst);
        } else {
          const file = await (entry as FileSystemFileHandle).getFile();
          const newFile = await dst.getFileHandle(entry.name, { create: true });
          const writable = await newFile.createWritable();
          await writable.write(await file.arrayBuffer());
          await writable.close();
        }
      }
    };

    await copyRecursive(srcDir, dstDir);
    await this.deleteFolder(oldNorm);
  }

  async getNoteLastModified(path: string): Promise<number | null> {
    try {
      const norm = normalizePath(path);
      const dir = await this.getDirHandle(getParentPath(norm), false);
      const fileHandle = await dir.getFileHandle(getBaseName(norm), { create: false });
      const file = await fileHandle.getFile();
      return file.lastModified;
    } catch {
      return null;
    }
  }

  async saveAsset(filename: string, data: Blob): Promise<string> {
    const assetsDir = await this.getDirHandle('assets', true);
    const fileHandle = await assetsDir.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(data);
    await writable.close();
    const relPath = `assets/${filename}`;
    const url = URL.createObjectURL(data);
    this.assetUrlCache.set(relPath, url);
    return `./${relPath}`;
  }

  async resolveAssetUrl(relativePath: string): Promise<string | null> {
    const norm = normalizePath(relativePath.replace(/^\.\//, ''));
    const cached = this.assetUrlCache.get(norm);
    if (cached) return cached;
    try {
      const dir = await this.getDirHandle(getParentPath(norm), false);
      const fileHandle = await dir.getFileHandle(getBaseName(norm), { create: false });
      const file = await fileHandle.getFile();
      const url = URL.createObjectURL(file);
      this.assetUrlCache.set(norm, url);
      return url;
    } catch {
      return null;
    }
  }
}
