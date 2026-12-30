import { useMemo, useState } from 'react';
import {
  X,
  Hash,
  ListTree,
  Link2,
  Plus,
  FileText,
  Clock,
  AlignLeft,
} from 'lucide-react';
import { useNoteStore } from '../../store/useNoteStore';
import {
  extractHeadings,
  extractWikiLinks,
  formatRelativeTime,
  getNoteTags,
  getNoteTitle,
  getReadingTimeMinutes,
  getWordCount,
} from '../../lib/markdown';

interface InspectorProps {
  onJumpToHeading: (index: number) => void;
}

export function Inspector({ onJumpToHeading }: InspectorProps) {
  const inspectorOpen = useNoteStore((s) => s.inspectorOpen);
  const setInspectorOpen = useNoteStore((s) => s.setInspectorOpen);
  const notes = useNoteStore((s) => s.notes);
  const activePath = useNoteStore((s) => s.activePath);
  const selectNote = useNoteStore((s) => s.selectNote);
  const addTagToNote = useNoteStore((s) => s.addTagToNote);
  const removeTagFromNote = useNoteStore((s) => s.removeTagFromNote);
  const setActiveTag = useNoteStore((s) => s.setActiveTag);
  const setSidebarTab = useNoteStore((s) => s.setSidebarTab);
  const setSidebarOpen = useNoteStore((s) => s.setSidebarOpen);

  const [tagInput, setTagInput] = useState('');

  const note = useMemo(
    () => notes.find((n) => n.path === activePath) ?? null,
    [notes, activePath],
  );

  const headings = useMemo(() => (note ? extractHeadings(note.body) : []), [note]);
  const tags = useMemo(() => (note ? getNoteTags(note) : []), [note]);
  const fmTags = useMemo(
    () =>
      note && Array.isArray(note.frontmatter.tags)
        ? note.frontmatter.tags.map((t) => String(t).toLowerCase())
        : [],
    [note],
  );

  const backlinks = useMemo(() => {
    if (!note) return [];
    const targetName = note.name.toLowerCase();
    const targetTitle = getNoteTitle(note).toLowerCase();
    const targetPath = note.path.replace(/\.md$/i, '').toLowerCase();

    return notes.filter((other) => {
      if (other.path === note.path) return false;
      const links = extractWikiLinks(other.body);
      return links.some((link) => {
        const l = link.toLowerCase();
        return l === targetName || l === targetTitle || l === targetPath;
      });
    });
  }, [notes, note]);

  if (!inspectorOpen || !note) return null;

  const words = getWordCount(note.body);
  const readTime = getReadingTimeMinutes(words);

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tagInput.trim().replace(/^#/, '');
    if (!cleaned) return;
    await addTagToNote(note.path, cleaned);
    setTagInput('');
  };

  return (
    <aside className="no-print flex h-full w-64 shrink-0 flex-col border-l border-border bg-bg-sidebar">
      <div className="flex h-12 items-center justify-between border-b border-border px-3.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
          Inspector
        </span>
        <button
          onClick={() => setInspectorOpen(false)}
          className="rounded-md p-1 text-fg-subtle hover:bg-bg-hover hover:text-fg cursor-pointer"
          aria-label="Close inspector"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-5">
        {/* Outline */}
        <section>
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
            <ListTree className="h-3.5 w-3.5" />
            Outline
          </div>
          {headings.length === 0 ? (
            <p className="text-xs text-fg-subtle">Add headings to build an outline.</p>
          ) : (
            <ul className="space-y-0.5">
              {headings.map((h) => (
                <li key={h.id}>
                  <button
                    onClick={() => onJumpToHeading(h.index)}
                    style={{ paddingLeft: `${Math.max(0, h.level - 1) * 10 + 8}px` }}
                    className="w-full truncate rounded-md py-1 pr-2 text-left text-xs text-fg-muted transition hover:bg-bg-hover hover:text-fg cursor-pointer"
                  >
                    {h.text}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Tags */}
        <section>
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
            <Hash className="h-3.5 w-3.5" />
            Tags
          </div>
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => {
              const removable = fmTags.includes(tag);
              return (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-bg-elevated px-2 py-0.5 text-[11px] text-fg-muted"
                >
                  <button
                    onClick={() => {
                      setActiveTag(tag);
                      setSidebarTab('tags');
                      setSidebarOpen(true);
                    }}
                    className="hover:text-accent cursor-pointer"
                  >
                    #{tag}
                  </button>
                  {removable && (
                    <button
                      onClick={() => void removeTagFromNote(note.path, tag)}
                      className="text-fg-subtle hover:text-danger cursor-pointer"
                      aria-label={`Remove tag ${tag}`}
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  )}
                </span>
              );
            })}
          </div>
          <form onSubmit={handleAddTag} className="mt-2 flex items-center gap-1">
            <input
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              placeholder="Add tag..."
              className="min-w-0 flex-1 rounded-md border border-border bg-bg px-2 py-1 text-xs text-fg outline-none focus:border-accent"
            />
            <button
              type="submit"
              className="rounded-md border border-border bg-bg-elevated p-1 text-fg-muted hover:bg-bg-hover hover:text-fg cursor-pointer"
              aria-label="Add tag"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </form>
        </section>

        {/* Backlinks */}
        <section>
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
            <Link2 className="h-3.5 w-3.5" />
            Backlinks ({backlinks.length})
          </div>
          {backlinks.length === 0 ? (
            <p className="text-xs text-fg-subtle">
              Link to this note using <code className="text-[11px]">[[{note.name}]]</code>.
            </p>
          ) : (
            <ul className="space-y-1">
              {backlinks.map((b) => (
                <li key={b.path}>
                  <button
                    onClick={() => void selectNote(b.path)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-fg-muted hover:bg-bg-hover hover:text-fg cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0 text-fg-subtle" />
                    <span className="truncate">{getNoteTitle(b)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Info */}
        <section className="border-t border-border pt-4">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
            <AlignLeft className="h-3.5 w-3.5" />
            Properties
          </div>
          <dl className="space-y-1.5 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-fg-subtle">Words</dt>
              <dd className="font-medium text-fg-muted">{words}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-fg-subtle">Characters</dt>
              <dd className="font-medium text-fg-muted">{note.body.length}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-fg-subtle">Reading time</dt>
              <dd className="font-medium text-fg-muted">{readTime} min</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="inline-flex items-center gap-1 text-fg-subtle">
                <Clock className="h-3 w-3" /> Modified
              </dt>
              <dd className="font-medium text-fg-muted">
                {formatRelativeTime(note.lastModified)}
              </dd>
            </div>
            <div className="pt-1">
              <dt className="text-fg-subtle mb-0.5">Path</dt>
              <dd className="break-all rounded bg-bg px-1.5 py-1 font-mono text-[10px] text-fg-muted border border-border">
                {note.path}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </aside>
  );
}
