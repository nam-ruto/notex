import MiniSearch from 'minisearch';
import type { NoteFile } from '../types/note';
import { getNoteTags, getNoteTitle, stripMarkdownPreview } from './markdown';

export interface SearchResult {
  path: string;
  title: string;
  snippet: string;
  score: number;
  tags: string[];
}

export class NoteSearchIndex {
  private miniSearch: MiniSearch<{
    id: string;
    title: string;
    body: string;
    tags: string;
  }>;
  private notesMap = new Map<string, NoteFile>();

  constructor() {
    this.miniSearch = new MiniSearch({
      fields: ['title', 'body', 'tags'],
      storeFields: ['id'],
      searchOptions: {
        boost: { title: 3, tags: 2, body: 1 },
        fuzzy: 0.2,
        prefix: true,
      },
    });
  }

  rebuild(notes: NoteFile[]): void {
    this.miniSearch.removeAll();
    this.notesMap.clear();
    const docs = notes.map((note) => {
      this.notesMap.set(note.path, note);
      return {
        id: note.path,
        title: `${getNoteTitle(note)} ${note.name}`,
        body: note.body,
        tags: getNoteTags(note).join(' '),
      };
    });
    if (docs.length > 0) {
      this.miniSearch.addAll(docs);
    }
  }

  upsert(note: NoteFile): void {
    if (this.notesMap.has(note.path)) {
      this.miniSearch.discard(note.path);
    }
    this.notesMap.set(note.path, note);
    this.miniSearch.add({
      id: note.path,
      title: `${getNoteTitle(note)} ${note.name}`,
      body: note.body,
      tags: getNoteTags(note).join(' '),
    });
  }

  remove(path: string): void {
    if (this.notesMap.has(path)) {
      this.miniSearch.discard(path);
      this.notesMap.delete(path);
    }
  }

  search(query: string): SearchResult[] {
    const q = query.trim();
    if (!q) return [];
    const results = this.miniSearch.search(q);
    return results
      .map((r) => {
        const note = this.notesMap.get(r.id);
        if (!note) return null;
        return {
          path: note.path,
          title: getNoteTitle(note),
          snippet: buildSnippet(note.body, q),
          score: r.score,
          tags: getNoteTags(note),
        };
      })
      .filter((x): x is SearchResult => x !== null);
  }
}

function buildSnippet(body: string, query: string): string {
  const lower = body.toLowerCase();
  const term = query.trim().toLowerCase().split(/\s+/)[0] ?? '';
  const idx = term ? lower.indexOf(term) : -1;
  if (idx === -1) {
    return stripMarkdownPreview(body, 110);
  }
  const start = Math.max(0, idx - 35);
  const end = Math.min(body.length, idx + 85);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < body.length ? '…' : '';
  return `${prefix}${stripMarkdownPreview(body.slice(start, end), 120)}${suffix}`;
}
