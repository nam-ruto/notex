import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import { ColoredHighlight } from './ColoredHighlight';
import {
  applyTableWidthsToJson,
  extractTableWidths,
  getTableWidthsFromJson,
  injectTableWidthsIntoMarkdown,
} from '../../lib/tableWidths';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import { common, createLowlight } from 'lowlight';
import { useNoteStore } from '../../store/useNoteStore';
import { useSpeechToText } from '../../hooks/useSpeechToText';
import { EditorToolbar } from './EditorToolbar';
import { ConfirmModal } from '../modals/ConfirmModal';
import { EmptyState } from '../layout/EmptyState';

const lowlight = createLowlight(common);

interface EditorProps {
  jumpTarget: { index: number; nonce: number } | null;
}

export function Editor({ jumpTarget }: EditorProps) {
  const notes = useNoteStore((s) => s.notes);
  const activePath = useNoteStore((s) => s.activePath);
  const editorMode = useNoteStore((s) => s.editorMode);
  const updateActiveBody = useNoteStore((s) => s.updateActiveBody);
  const updateActiveRaw = useNoteStore((s) => s.updateActiveRaw);
  const saveAsset = useNoteStore((s) => s.saveAsset);
  const resolveAssetUrl = useNoteStore((s) => s.resolveAssetUrl);
  const selectOrCreateNoteByTitle = useNoteStore((s) => s.selectOrCreateNoteByTitle);
  const addToast = useNoteStore((s) => s.addToast);

  const note = notes.find((n) => n.path === activePath) ?? null;

  const isSettingContentRef = useRef(false);
  const lastLoadedPathRef = useRef<string | null>(null);
  const lastLoadedBodyRef = useRef<string>('');
  const wasSourceModeRef = useRef<boolean>(false);
  const editorScrollRef = useRef<HTMLDivElement>(null);
  const sourceTextareaRef = useRef<HTMLTextAreaElement>(null);
  const editorRef = useRef<ReturnType<typeof useEditor>>(null);

  const normalizeBodyCompare = (s: string) => s.replace(/^\r?\n+/, '').replace(/\r\n/g, '\n');

  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkInitial, setLinkInitial] = useState('');

  const handleImageFile = async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
    const filename = `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
    const relPath = await saveAsset(filename, file);
    if (!relPath) return;

    if (editorMode === 'rich' && editor) {
      editor.chain().focus().setImage({ src: relPath, alt: file.name }).run();
    } else if (note) {
      updateActiveRaw(`${note.raw}\n![${file.name}](${relPath})\n`);
    }
  };

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: {
            rel: 'noopener noreferrer nofollow',
          },
        },
        heading: {
          levels: [1, 2, 3, 4, 5, 6],
        },
      }),
      Markdown.configure({
        indentation: {
          style: 'space',
          size: 2,
        },
        markedOptions: {
          gfm: true,
          breaks: true,
        },
      }),
      CodeBlockLowlight.configure({
        lowlight,
      }),
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
      Table.configure({
        resizable: true,
        handleWidth: 6,
        cellMinWidth: 60,
        lastColumnResizable: true,
        renderWrapper: true,
      }),
      TableRow,
      TableHeader,
      TableCell,
      ColoredHighlight.configure({
        multicolor: true,
      }),
      Image.configure({
        allowBase64: true,
      }),
      Placeholder.configure({
        placeholder: 'Start writing in Markdown…',
      }),
    ],
    content: note?.body ? extractTableWidths(note.body).cleanMarkdown : '',
    contentType: 'markdown',
    editorProps: {
      attributes: {
        spellcheck: 'true',
      },
      handlePaste: (_view, event) => {
        const items = Array.from(event.clipboardData?.items ?? []);
        const imageItem = items.find((i) => i.type.startsWith('image/'));
        if (imageItem) {
          const file = imageItem.getAsFile();
          if (file) {
            event.preventDefault();
            void handleImageFile(file);
            return true;
          }
        }
        return false;
      },
      handleDrop: (_view, event) => {
        const files = Array.from(event.dataTransfer?.files ?? []);
        const imageFile = files.find((f) => f.type.startsWith('image/'));
        if (imageFile) {
          event.preventDefault();
          void handleImageFile(imageFile);
          return true;
        }
        return false;
      },
      handleClick: (_view, _pos, event) => {
        const target = event.target as HTMLElement | null;
        // Open regular links on Cmd/Ctrl + Click
        const anchor = target?.closest('a');
        if (anchor && (event.metaKey || event.ctrlKey)) {
          const href = anchor.getAttribute('href');
          if (href) {
            window.open(href, '_blank', 'noopener,noreferrer');
            return true;
          }
        }
        // Navigate [[wiki-link]] on Cmd/Ctrl + Click inside text
        if (event.metaKey || event.ctrlKey) {
          const sel = window.getSelection();
          const text = sel?.anchorNode?.textContent ?? '';
          const offset = sel?.anchorOffset ?? 0;
          const regex = /\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/g;
          let m: RegExpExecArray | null;
          while ((m = regex.exec(text)) !== null) {
            if (offset >= m.index && offset <= m.index + m[0].length) {
              event.preventDefault();
              void selectOrCreateNoteByTitle(m[1].trim());
              return true;
            }
          }
        }
        return false;
      },
    },
    onUpdate: ({ editor: ed }) => {
      if (isSettingContentRef.current) return;
      const baseMd = ed.getMarkdown();
      const widths = getTableWidthsFromJson(ed.getJSON());
      const md = injectTableWidthsIntoMarkdown(baseMd, widths);
      lastLoadedBodyRef.current = md;
      updateActiveBody(md);
    },
  });

  const handleFinalTranscript = useCallback(
    (transcript: string) => {
      const cleaned = transcript.trim();
      if (!cleaned) return;

      if (editorMode === 'rich' && editorRef.current) {
        const ed = editorRef.current;
        const { from } = ed.state.selection;
        const prevChar =
          from > 0 ? ed.state.doc.textBetween(Math.max(0, from - 1), from, '\n') : '';
        const needsSpace = prevChar.length > 0 && !/\s/.test(prevChar);
        const text = needsSpace ? ` ${cleaned}` : cleaned;
        ed.chain().focus().insertContent({ type: 'text', text }).run();
        return;
      }

      if (editorMode === 'source') {
        const activeNote = useNoteStore
          .getState()
          .notes.find((n) => n.path === useNoteStore.getState().activePath);
        if (!activeNote) return;

        const ta = sourceTextareaRef.current;
        const raw = activeNote.raw;
        const start = ta?.selectionStart ?? raw.length;
        const end = ta?.selectionEnd ?? raw.length;
        const prevChar = start > 0 ? raw[start - 1] : '';
        const needsSpace = prevChar.length > 0 && !/\s/.test(prevChar);
        const inserted = needsSpace ? ` ${cleaned}` : cleaned;
        const nextRaw = `${raw.slice(0, start)}${inserted}${raw.slice(end)}`;
        updateActiveRaw(nextRaw);

        requestAnimationFrame(() => {
          const el = sourceTextareaRef.current;
          if (el) {
            const caret = start + inserted.length;
            el.focus();
            el.setSelectionRange(caret, caret);
          }
        });
      }
    },
    [editorMode, updateActiveRaw],
  );

  const speech = useSpeechToText({
    onFinalTranscript: handleFinalTranscript,
    onError: (msg) => addToast(msg, 'warning'),
  });

  // Listen for global Option/Alt + M shortcut to toggle voice dictation
  useEffect(() => {
    const onToggle = () => {
      if (!note) return;
      if (!speech.isSupported) {
        addToast(
          'Voice dictation is not supported in this browser. Try Chrome, Edge, or Safari.',
          'warning',
        );
        return;
      }
      speech.toggle();
    };
    window.addEventListener('notex:toggle-speech', onToggle);
    return () => window.removeEventListener('notex:toggle-speech', onToggle);
  }, [note, speech.isSupported, speech.toggle, addToast]);

  // Stop listening when switching notes or toggling Rich/Source mode
  useEffect(() => {
    if (speech.isListening) {
      speech.stop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note?.path, editorMode]);

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  // Resolve local ./assets/... image URLs to object URLs inside editor DOM
  useEffect(() => {
    if (!editor || editorMode !== 'rich') return;
    const dom = editor.view.dom;
    const imgs = Array.from(dom.querySelectorAll('img'));
    for (const img of imgs) {
      const origSrc = img.getAttribute('src') ?? '';
      if (origSrc.startsWith('./assets/') || origSrc.startsWith('assets/')) {
        img.setAttribute('data-notex-asset', origSrc);
        void resolveAssetUrl(origSrc).then((url) => {
          if (url && img.getAttribute('data-notex-asset') === origSrc) {
            img.src = url;
          }
        });
      }
    }
  });

  // Sync editor content when switching notes, toggling back from source mode, or reloading from disk
  useEffect(() => {
    if (!editor || !note) return;

    if (editorMode !== 'rich') {
      wasSourceModeRef.current = true;
      return;
    }

    const switchedNote = lastLoadedPathRef.current !== note.path;
    const returnedFromSource = wasSourceModeRef.current;
    const externalUpdate =
      normalizeBodyCompare(lastLoadedBodyRef.current) !== normalizeBodyCompare(note.body);

    wasSourceModeRef.current = false;

    if (switchedNote || returnedFromSource || externalUpdate) {
      isSettingContentRef.current = true;
      lastLoadedPathRef.current = note.path;
      lastLoadedBodyRef.current = note.body;
      const { cleanMarkdown, widthsByTable } = extractTableWidths(note.body);
      if (widthsByTable.size > 0) {
        const manager = (editor.storage as { markdown?: { manager?: { parse: (s: string) => import('@tiptap/core').JSONContent } } }).markdown?.manager;
        if (manager) {
          const parsed = applyTableWidthsToJson(manager.parse(cleanMarkdown), widthsByTable);
          editor.commands.setContent(parsed, { emitUpdate: false });
        } else {
          editor.commands.setContent(cleanMarkdown, {
            emitUpdate: false,
            contentType: 'markdown',
          });
        }
      } else {
        editor.commands.setContent(cleanMarkdown, {
          emitUpdate: false,
          contentType: 'markdown',
        });
      }
      isSettingContentRef.current = false;
      if (switchedNote && editorScrollRef.current) {
        editorScrollRef.current.scrollTop = 0;
      }
    }
  }, [editor, note?.path, note?.body, editorMode]);

  // Handle heading jump from Inspector Outline
  useEffect(() => {
    if (!jumpTarget) return;
    if (editorMode === 'rich' && editor) {
      const headings = editor.view.dom.querySelectorAll('h1, h2, h3, h4, h5, h6');
      const target = headings[jumpTarget.index] as HTMLElement | undefined;
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [jumpTarget, editor, editorMode]);

  if (!note) {
    return <EmptyState />;
  }

  const openLinkPrompt = () => {
    if (!editor) return;
    const prev = editor.getAttributes('link').href as string | undefined;
    setLinkInitial(prev ?? '');
    setLinkModalOpen(true);
  };

  const applyLink = (url: string) => {
    setLinkModalOpen(false);
    if (!editor) return;
    const trimmed = url.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    const href = /^(https?:\/\/|mailto:|#)/i.test(trimmed) ? trimmed : `https://${trimmed}`;
    editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-bg">
      {editorMode === 'rich' && (
        <EditorToolbar
          editor={editor}
          onInsertImage={(file) => void handleImageFile(file)}
          onPromptLink={openLinkPrompt}
          speech={{
            isSupported: speech.isSupported,
            isListening: speech.isListening,
            language: speech.language,
            onToggle: speech.toggle,
            onChangeLanguage: speech.setLanguage,
          }}
        />
      )}

      <div ref={editorScrollRef} className="flex-1 overflow-y-auto">
        {editorMode === 'rich' ? (
          <div className="notex-editor mx-auto w-full max-w-[780px] px-6 sm:px-10 pt-6">
            <EditorContent editor={editor} />
          </div>
        ) : (
          <div className="mx-auto flex h-full w-full max-w-[820px] flex-col px-5 sm:px-10 py-6">
            <div className="mb-2 flex items-center justify-between gap-2 text-[11px] text-fg-subtle">
              <span>Raw Markdown (including YAML frontmatter)</span>
              <div className="flex items-center gap-2.5">
                {speech.isSupported && (
                  <button
                    type="button"
                    onClick={speech.toggle}
                    title="Toggle voice dictation (Option/Alt + M)"
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                      speech.isListening
                        ? 'border-danger/40 bg-danger/10 text-danger'
                        : 'border-border bg-bg-sidebar text-fg-muted hover:text-fg'
                    }`}
                  >
                    <Mic className="h-3 w-3" />
                    {speech.isListening ? 'Listening…' : 'Dictate'}
                  </button>
                )}
                <span className="hidden sm:inline">Cmd/Ctrl + E to switch back</span>
              </div>
            </div>
            <textarea
              ref={sourceTextareaRef}
              value={note.raw}
              onChange={(e) => updateActiveRaw(e.target.value)}
              spellCheck={false}
              className="w-full flex-1 resize-none bg-transparent font-mono text-[13.5px] leading-relaxed text-fg outline-none placeholder:text-fg-subtle min-h-[70vh]"
              placeholder="# Start writing raw Markdown..."
            />
          </div>
        )}
      </div>

      {/* Live voice dictation floating pill */}
      {speech.isListening && (
        <div className="no-print pointer-events-none fixed bottom-10 left-1/2 z-40 -translate-x-1/2 px-4 max-w-[min(560px,92vw)]">
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-danger/30 bg-bg-elevated px-3.5 py-2 text-xs shadow-xl backdrop-blur-sm">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-danger opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-danger" />
            </span>
            <span className="truncate text-fg-muted">
              {speech.interimText ? (
                <span className="text-fg">{speech.interimText}</span>
              ) : (
                'Listening… speak now'
              )}
            </span>
            <button
              type="button"
              onClick={speech.stop}
              className="ml-1 inline-flex shrink-0 items-center gap-1 rounded-full bg-danger/10 px-2 py-0.5 text-[11px] font-medium text-danger hover:bg-danger/20 cursor-pointer"
              aria-label="Stop dictation"
            >
              <Square className="h-2.5 w-2.5 fill-current" />
              Stop
            </button>
          </div>
        </div>
      )}

      <ConfirmModal
        open={linkModalOpen}
        title="Insert link"
        inputLabel="URL"
        initialValue={linkInitial}
        placeholder="https://example.com"
        confirmLabel="Apply"
        onCancel={() => setLinkModalOpen(false)}
        onConfirm={applyLink}
      />
    </div>
  );
}
