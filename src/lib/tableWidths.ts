import type { JSONContent } from '@tiptap/core';

const COLWIDTH_COMMENT_RE = /^\s*<!--\s*colwidths:\s*([\d,\s]+)\s*-->\s*$/i;
const TABLE_SEP_RE = /^\s*\|?(?:\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?\s*$/;

function isTableHeaderLine(line: string, nextLine: string | undefined): boolean {
  if (!nextLine) return false;
  if (!line.includes('|')) return false;
  return TABLE_SEP_RE.test(nextLine);
}

/**
 * Strip `<!-- colwidths: ... -->` comments from Markdown before passing it to Tiptap,
 * returning a map of table index -> column widths (px).
 */
export function extractTableWidths(markdown: string): {
  cleanMarkdown: string;
  widthsByTable: Map<number, number[]>;
} {
  const lines = markdown.split(/\r?\n/);
  const out: string[] = [];
  const widthsByTable = new Map<number, number[]>();

  let inCodeBlock = false;
  let tableIndex = 0;
  let pendingWidths: number[] | null = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    if (/^\s*(```|~~~)/.test(line)) {
      inCodeBlock = !inCodeBlock;
      out.push(line);
      continue;
    }

    if (!inCodeBlock) {
      const commentMatch = line.match(COLWIDTH_COMMENT_RE);
      if (commentMatch) {
        const parsed = commentMatch[1]
          .split(',')
          .map((n) => Math.max(0, Math.round(Number(n.trim()))))
          .filter((n) => Number.isFinite(n));
        if (parsed.some((n) => n > 0)) {
          pendingWidths = parsed;
        }
        continue;
      }

      if (isTableHeaderLine(line, lines[i + 1])) {
        if (pendingWidths) {
          widthsByTable.set(tableIndex, pendingWidths);
          pendingWidths = null;
        }
        tableIndex += 1;
        out.push(line);
        continue;
      }

      if (pendingWidths && line.trim() !== '') {
        // Non-blank content appeared before a table; discard stale comment
        pendingWidths = null;
      }
    }

    out.push(line);
  }

  return {
    cleanMarkdown: out.join('\n'),
    widthsByTable,
  };
}

/**
 * Collect explicit column widths from each table node in a Tiptap JSON document.
 */
export function getTableWidthsFromJson(doc: JSONContent): Array<number[] | null> {
  const result: Array<number[] | null> = [];

  const visit = (node: JSONContent | undefined) => {
    if (!node) return;
    if (node.type === 'table') {
      const firstRow = node.content?.[0];
      const cells = firstRow?.content ?? [];
      const widths = cells.map((cell) => {
        const cw = cell.attrs?.colwidth;
        if (Array.isArray(cw) && typeof cw[0] === 'number' && cw[0] > 0) {
          return Math.round(cw[0]);
        }
        return 0;
      });
      result.push(widths.some((w) => w > 0) ? widths : null);
      return;
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) {
        visit(child);
      }
    }
  };

  visit(doc);
  return result;
}

/**
 * Inject `<!-- colwidths: ... -->` comments right above GFM tables that have
 * custom column widths. Untouched tables remain pure vanilla GFM Markdown.
 */
export function injectTableWidthsIntoMarkdown(
  markdown: string,
  widthsList: Array<number[] | null>,
): string {
  if (!widthsList.some((w) => w !== null)) return markdown;

  const lines = markdown.split(/\r?\n/);
  const out: string[] = [];
  let inCodeBlock = false;
  let tableIndex = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    if (/^\s*(```|~~~)/.test(line)) {
      inCodeBlock = !inCodeBlock;
      out.push(line);
      continue;
    }

    if (!inCodeBlock && isTableHeaderLine(line, lines[i + 1])) {
      const widths = widthsList[tableIndex];
      if (widths && widths.some((w) => w > 0)) {
        out.push(`<!-- colwidths: ${widths.join(',')} -->`);
      }
      tableIndex += 1;
    }

    out.push(line);
  }

  return out.join('\n');
}

/**
 * Apply saved column widths onto parsed Tiptap table JSON nodes prior to `setContent`.
 */
export function applyTableWidthsToJson(
  doc: JSONContent,
  widthsByTable: Map<number, number[]>,
): JSONContent {
  if (widthsByTable.size === 0) return doc;
  let tableIndex = 0;

  const visit = (node: JSONContent): JSONContent => {
    if (node.type === 'table') {
      const widths = widthsByTable.get(tableIndex);
      tableIndex += 1;
      if (!widths || !Array.isArray(node.content)) return node;

      return {
        ...node,
        content: node.content.map((row) => {
          if (!Array.isArray(row.content)) return row;
          return {
            ...row,
            content: row.content.map((cell, colIdx) => {
              const w = widths[colIdx];
              if (!w || w <= 0) return cell;
              return {
                ...cell,
                attrs: {
                  ...(cell.attrs ?? {}),
                  colwidth: [w],
                },
              };
            }),
          };
        }),
      };
    }

    if (Array.isArray(node.content)) {
      return {
        ...node,
        content: node.content.map(visit),
      };
    }

    return node;
  };

  return visit(doc);
}
