export function normalizePath(p: string): string {
  return p
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/\/+/g, '/')
    .replace(/\/$/, '');
}

export function getParentPath(p: string): string {
  const norm = normalizePath(p);
  const idx = norm.lastIndexOf('/');
  return idx === -1 ? '' : norm.slice(0, idx);
}

export function getBaseName(p: string): string {
  const norm = normalizePath(p);
  const idx = norm.lastIndexOf('/');
  return idx === -1 ? norm : norm.slice(idx + 1);
}

export function stripMdExtension(filename: string): string {
  return filename.replace(/\.(md|markdown|txt)$/i, '');
}

export function ensureMdExtension(name: string): string {
  const cleaned = sanitizeSegment(stripMdExtension(name.trim())) || 'Untitled';
  return `${cleaned}.md`;
}

export function sanitizeSegment(name: string): string {
  return name
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function joinPath(...parts: string[]): string {
  return normalizePath(parts.filter(Boolean).join('/'));
}

export function isMarkdownFile(name: string): boolean {
  return /\.(md|markdown)$/i.test(name);
}

export function getUniqueNotePath(
  folder: string,
  baseName: string,
  existingPaths: Set<string>,
): string {
  const clean = sanitizeSegment(stripMdExtension(baseName)) || 'Untitled';
  let candidate = joinPath(folder, `${clean}.md`);
  let counter = 2;
  while (existingPaths.has(candidate.toLowerCase())) {
    candidate = joinPath(folder, `${clean} ${counter}.md`);
    counter += 1;
  }
  return candidate;
}

export function getUniqueFolderPath(
  parent: string,
  baseName: string,
  existingFolders: Set<string>,
): string {
  const clean = sanitizeSegment(baseName) || 'New Folder';
  let candidate = joinPath(parent, clean);
  let counter = 2;
  while (existingFolders.has(candidate.toLowerCase())) {
    candidate = joinPath(parent, `${clean} ${counter}`);
    counter += 1;
  }
  return candidate;
}

export function isChildPath(parent: string, candidate: string): boolean {
  const p = normalizePath(parent);
  const c = normalizePath(candidate);
  if (!p) return true;
  return c === p || c.startsWith(`${p}/`);
}
