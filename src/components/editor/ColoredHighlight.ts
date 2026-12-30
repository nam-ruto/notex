import Highlight from '@tiptap/extension-highlight';

export interface HighlightColorOption {
  name: string;
  /** Stored hex color; null means default Markdown `==highlight==` (yellow) */
  value: string | null;
  swatch: string;
}

export const HIGHLIGHT_COLORS: HighlightColorOption[] = [
  { name: 'Yellow', value: null, swatch: '#fef08a' },
  { name: 'Green', value: '#bbf7d0', swatch: '#bbf7d0' },
  { name: 'Blue', value: '#bfdbfe', swatch: '#bfdbfe' },
  { name: 'Purple', value: '#e9d5ff', swatch: '#e9d5ff' },
  { name: 'Pink', value: '#fbcfe8', swatch: '#fbcfe8' },
  { name: 'Orange', value: '#fed7aa', swatch: '#fed7aa' },
];

export const ColoredHighlight = Highlight.extend({
  renderMarkdown(node, h) {
    const color = node.attrs?.color as string | null | undefined;
    const inner = h.renderChildren(node);
    if (color) {
      return `<mark data-color="${color}">${inner}</mark>`;
    }
    return `==${inner}==`;
  },
  parseMarkdown(token, h) {
    const color = (token as { color?: string | null }).color;
    const attrs = color ? { color } : undefined;
    return h.applyMark('highlight', h.parseInline(token.tokens || []), attrs);
  },
  markdownTokenizer: {
    name: 'highlight',
    level: 'inline',
    start(src) {
      const i1 = src.indexOf('==');
      const i2 = src.indexOf('<mark');
      if (i1 === -1) return i2;
      if (i2 === -1) return i1;
      return Math.min(i1, i2);
    },
    tokenize(src, _, h) {
      const markMatch = /^<mark([^>]*)>([\s\S]*?)<\/mark>/i.exec(src);
      if (markMatch) {
        const attrStr = markMatch[1] || '';
        const colorMatch =
          /data-color=["']([^"']+)["']/i.exec(attrStr) ||
          /background-color:\s*([^;"']+)/i.exec(attrStr);
        const color = colorMatch ? colorMatch[1].trim() : null;
        const inner = markMatch[2];
        return {
          type: 'highlight',
          raw: markMatch[0],
          text: inner,
          color,
          tokens: h.inlineTokens(inner),
        };
      }
      const eqMatch = /^(==)(?!\s)([^=]*[^=\s])(==)/.exec(src);
      if (eqMatch) {
        const inner = eqMatch[2].trim();
        return {
          type: 'highlight',
          raw: eqMatch[0],
          text: inner,
          color: null,
          tokens: h.inlineTokens(inner),
        };
      }
      return undefined;
    },
  },
});
