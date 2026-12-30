import type { HeadingItem, NoteFile } from '../types/note';

export function extractHeadings(markdown: string): HeadingItem[] {
  const lines = markdown.split(/\r?\n/);
  const headings: HeadingItem[] = [];
  let inCodeBlock = false;
  let index = 0;

  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    const match = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (match) {
      const level = match[1].length;
      const text = match[2].replace(/[*_`~]/g, '').trim();
      const id = `${text
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')}-${index}`;
      headings.push({ id, level, text, index });
      index += 1;
    }
  }
  return headings;
}

export function extractWikiLinks(markdown: string): string[] {
  const stripped = markdown.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '');
  const regex = /\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/g;
  const links = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = regex.exec(stripped)) !== null) {
    const target = match[1].trim();
    if (target) links.add(target);
  }
  return Array.from(links);
}

export function extractInlineTags(markdown: string): string[] {
  const stripped = markdown
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`]*`/g, '')
    .replace(/https?:\/\/\S+/g, '');
  const regex = /(?:^|\s)#([a-zA-Z][\w/-]*)/g;
  const tags = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = regex.exec(stripped)) !== null) {
    tags.add(match[1].toLowerCase());
  }
  return Array.from(tags);
}

export function getNoteTags(note: NoteFile): string[] {
  const set = new Set<string>();
  if (Array.isArray(note.frontmatter.tags)) {
    for (const t of note.frontmatter.tags) {
      const clean = String(t).trim().replace(/^#/, '').toLowerCase();
      if (clean) set.add(clean);
    }
  }
  for (const t of extractInlineTags(note.body)) {
    set.add(t);
  }
  return Array.from(set).sort();
}

export function getNoteTitle(note: NoteFile): string {
  if (typeof note.frontmatter.title === 'string' && note.frontmatter.title.trim()) {
    return note.frontmatter.title.trim();
  }
  return note.name;
}

export function getWordCount(text: string): number {
  const cleaned = text
    .replace(/```[\s\S]*?```/g, (m) => m.replace(/```/g, ' '))
    .replace(/[#>*_`~[\]()!|-]/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function getReadingTimeMinutes(wordCount: number): number {
  if (wordCount === 0) return 0;
  return Math.max(1, Math.ceil(wordCount / 220));
}

export function stripMarkdownPreview(markdown: string, maxLen = 110): string {
  const text = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => b || a)
    .replace(/^[>#\-*+]+\s+/gm, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen).trimEnd()}…`;
}

export function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const sec = Math.floor(diff / 1000);
  if (sec < 10) return 'just now';
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: new Date(timestamp).getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
