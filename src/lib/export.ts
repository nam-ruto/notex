import { strToU8, zipSync } from 'fflate';
import type { NoteFile } from '../types/note';
import { getBaseName, sanitizeSegment } from './path';

export function downloadNoteAsMarkdown(note: NoteFile): void {
  const blob = new Blob([note.raw], { type: 'text/markdown;charset=utf-8' });
  const filename = getBaseName(note.path) || `${sanitizeSegment(note.name) || 'note'}.md`;
  triggerDownload(blob, filename);
}

export function downloadVaultAsZip(notes: NoteFile[], vaultName: string): void {
  const files: Record<string, Uint8Array> = {};
  for (const note of notes) {
    files[note.path] = strToU8(note.raw);
  }
  const zipped = zipSync(files, { level: 6 });
  const blob = new Blob([zipped], { type: 'application/zip' });
  const safeName = sanitizeSegment(vaultName) || 'notex-vault';
  const date = new Date().toISOString().slice(0, 10);
  triggerDownload(blob, `${safeName}-${date}.zip`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
