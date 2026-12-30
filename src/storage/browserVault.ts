import { get, set } from 'idb-keyval';
import type { StorageAdapter, VaultSnapshot } from '../types/note';
import { buildNoteFile, getSeedNotes } from '../lib/seed';
import { getParentPath, isChildPath, normalizePath } from '../lib/path';

const NOTES_KEY = 'notex-browser-notes-v1';
const FOLDERS_KEY = 'notex-browser-folders-v1';
const ASSETS_KEY = 'notex-browser-assets-v1';
const SEEDED_KEY = 'notex-browser-seeded-v1';

interface StoredNoteRecord {
  raw: string;
  lastModified: number;
}

export class BrowserVaultAdapter implements StorageAdapter {
  readonly mode = 'browser' as const;
  readonly name = 'Browser Vault';
  private assetUrlCache = new Map<string, string>();

  async loadAll(): Promise<VaultSnapshot> {
    const seeded = await get<boolean>(SEEDED_KEY);
    let records = (await get<Record<string, StoredNoteRecord>>(NOTES_KEY)) ?? {};
    let folders = (await get<string[]>(FOLDERS_KEY)) ?? [];

    if (!seeded && Object.keys(records).length === 0) {
      const seed = getSeedNotes();
      const now = Date.now();
      records = {};
      Object.entries(seed.notes).forEach(([path, raw], idx) => {
        records[normalizePath(path)] = { raw, lastModified: now - idx * 60_000 };
      });
      folders = seed.folders.map(normalizePath);
      await set(NOTES_KEY, records);
      await set(FOLDERS_KEY, folders);
      await set(SEEDED_KEY, true);
    }

    const folderSet = new Set<string>(folders.map(normalizePath).filter(Boolean));
    const notes = Object.entries(records).map(([path, rec]) => {
      let parent = getParentPath(path);
      while (parent) {
        folderSet.add(parent);
        parent = getParentPath(parent);
      }
      return buildNoteFile(normalizePath(path), rec.raw, rec.lastModified);
    });

    return {
      notes,
      folders: Array.from(folderSet).sort((a, b) => a.localeCompare(b)),
      vaultName: this.name,
    };
  }

  async saveNote(path: string, raw: string): Promise<number> {
    const norm = normalizePath(path);
    const records = (await get<Record<string, StoredNoteRecord>>(NOTES_KEY)) ?? {};
    const now = Date.now();
    records[norm] = { raw, lastModified: now };
    await set(NOTES_KEY, records);

    const parent = getParentPath(norm);
    if (parent) {
      await this.createFolder(parent);
    }
    return now;
  }

  async deleteNote(path: string): Promise<void> {
    const norm = normalizePath(path);
    const records = (await get<Record<string, StoredNoteRecord>>(NOTES_KEY)) ?? {};
    delete records[norm];
    await set(NOTES_KEY, records);
  }

  async renameNote(oldPath: string, newPath: string, raw: string): Promise<number> {
    const oldNorm = normalizePath(oldPath);
    const newNorm = normalizePath(newPath);
    const records = (await get<Record<string, StoredNoteRecord>>(NOTES_KEY)) ?? {};
    const now = Date.now();
    delete records[oldNorm];
    records[newNorm] = { raw, lastModified: now };
    await set(NOTES_KEY, records);

    const parent = getParentPath(newNorm);
    if (parent) {
      await this.createFolder(parent);
    }
    return now;
  }

  async createFolder(path: string): Promise<void> {
    const norm = normalizePath(path);
    if (!norm) return;
    const folders = new Set(((await get<string[]>(FOLDERS_KEY)) ?? []).map(normalizePath));
    let cur = norm;
    while (cur) {
      folders.add(cur);
      cur = getParentPath(cur);
    }
    await set(FOLDERS_KEY, Array.from(folders).sort((a, b) => a.localeCompare(b)));
  }

  async deleteFolder(path: string): Promise<void> {
    const norm = normalizePath(path);
    const records = (await get<Record<string, StoredNoteRecord>>(NOTES_KEY)) ?? {};
    for (const key of Object.keys(records)) {
      if (isChildPath(norm, key)) {
        delete records[key];
      }
    }
    await set(NOTES_KEY, records);

    const folders = ((await get<string[]>(FOLDERS_KEY)) ?? []).filter(
      (f) => !isChildPath(norm, f),
    );
    await set(FOLDERS_KEY, folders);
  }

  async renameFolder(oldPath: string, newPath: string): Promise<void> {
    const oldNorm = normalizePath(oldPath);
    const newNorm = normalizePath(newPath);
    const records = (await get<Record<string, StoredNoteRecord>>(NOTES_KEY)) ?? {};
    const nextRecords: Record<string, StoredNoteRecord> = {};

    for (const [key, val] of Object.entries(records)) {
      if (isChildPath(oldNorm, key)) {
        const suffix = key.slice(oldNorm.length);
        nextRecords[`${newNorm}${suffix}`] = val;
      } else {
        nextRecords[key] = val;
      }
    }
    await set(NOTES_KEY, nextRecords);

    const folders = new Set<string>();
    for (const f of (await get<string[]>(FOLDERS_KEY)) ?? []) {
      const nf = normalizePath(f);
      if (isChildPath(oldNorm, nf)) {
        folders.add(`${newNorm}${nf.slice(oldNorm.length)}`);
      } else {
        folders.add(nf);
      }
    }
    folders.add(newNorm);
    await set(FOLDERS_KEY, Array.from(folders).sort((a, b) => a.localeCompare(b)));
  }

  async saveAsset(filename: string, data: Blob): Promise<string> {
    const relPath = normalizePath(`assets/${filename}`);
    const assets = (await get<Record<string, Blob>>(ASSETS_KEY)) ?? {};
    assets[relPath] = data;
    await set(ASSETS_KEY, assets);
    const url = URL.createObjectURL(data);
    this.assetUrlCache.set(relPath, url);
    return `./${relPath}`;
  }

  async resolveAssetUrl(relativePath: string): Promise<string | null> {
    const norm = normalizePath(relativePath.replace(/^\.\//, ''));
    const cached = this.assetUrlCache.get(norm);
    if (cached) return cached;
    const assets = (await get<Record<string, Blob>>(ASSETS_KEY)) ?? {};
    const blob = assets[norm];
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    this.assetUrlCache.set(norm, url);
    return url;
  }

  async importFiles(entries: Array<{ path: string; raw: string; lastModified: number }>): Promise<void> {
    const records = (await get<Record<string, StoredNoteRecord>>(NOTES_KEY)) ?? {};
    const folders = new Set(((await get<string[]>(FOLDERS_KEY)) ?? []).map(normalizePath));

    for (const entry of entries) {
      const norm = normalizePath(entry.path);
      records[norm] = { raw: entry.raw, lastModified: entry.lastModified };
      let parent = getParentPath(norm);
      while (parent) {
        folders.add(parent);
        parent = getParentPath(parent);
      }
    }
    await set(NOTES_KEY, records);
    await set(FOLDERS_KEY, Array.from(folders).sort((a, b) => a.localeCompare(b)));
    await set(SEEDED_KEY, true);
  }
}
