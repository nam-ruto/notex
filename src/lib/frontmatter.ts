import { parse, stringify } from 'yaml';
import type { NoteFrontmatter } from '../types/note';

const FRONTMATTER_REGEX = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n\r?\n|\r?\n|$)/;

export interface ParsedNoteContent {
  frontmatter: NoteFrontmatter;
  body: string;
  hasFrontmatter: boolean;
}

export function parseFrontmatter(raw: string): ParsedNoteContent {
  const match = raw.match(FRONTMATTER_REGEX);
  if (!match) {
    return { frontmatter: {}, body: raw, hasFrontmatter: false };
  }

  try {
    const data = parse(match[1]);
    const fm: NoteFrontmatter =
      data && typeof data === 'object' && !Array.isArray(data) ? data : {};

    const rawTags: unknown = fm.tags;
    if (typeof rawTags === 'string') {
      fm.tags = rawTags
        .split(',')
        .map((t: string) => t.trim().replace(/^#/, ''))
        .filter(Boolean);
    } else if (Array.isArray(rawTags)) {
      fm.tags = rawTags
        .map((t) => String(t).trim().replace(/^#/, ''))
        .filter(Boolean);
    }

    const body = raw.slice(match[0].length);
    return { frontmatter: fm, body, hasFrontmatter: true };
  } catch {
    return { frontmatter: {}, body: raw, hasFrontmatter: false };
  }
}

export function serializeFrontmatter(
  frontmatter: NoteFrontmatter,
  body: string,
): string {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(frontmatter)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value) && value.length === 0) continue;
    cleaned[key] = value;
  }

  if (Object.keys(cleaned).length === 0) {
    return body;
  }

  const yamlStr = stringify(cleaned, { lineWidth: 0 }).trimEnd();
  const normalizedBody = body.startsWith('\n') ? body : body.length > 0 ? `\n${body}` : '';
  return `---\n${yamlStr}\n---\n${normalizedBody}`;
}

export function mergeBodyWithFrontmatter(
  raw: string,
  newBody: string,
  updates?: Partial<NoteFrontmatter>,
): string {
  const parsed = parseFrontmatter(raw);
  const nextFm: NoteFrontmatter = {
    ...parsed.frontmatter,
    ...(updates ?? {}),
  };

  const shouldEmitFm =
    parsed.hasFrontmatter ||
    Object.values(nextFm).some((v) =>
      Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && v !== '',
    );

  if (!shouldEmitFm) {
    return newBody;
  }

  return serializeFrontmatter(nextFm, newBody);
}
