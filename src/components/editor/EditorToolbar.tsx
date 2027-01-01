import { useEditorState, type Editor } from '@tiptap/react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
  Highlighter,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  ListTodo,
  Quote,
  Code2,
  Minus,
  Table,
  Link,
  ImagePlus,
  Undo2,
  Redo2,
  ArrowUpToLine,
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  Rows3,
  Columns3,
  PanelTop,
  Trash2,
  Mic,
  MicOff,
  Check,
} from 'lucide-react';
import { SPEECH_LANGUAGES } from '../../hooks/useSpeechToText';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Eraser } from 'lucide-react';
import { HIGHLIGHT_COLORS } from './ColoredHighlight';

interface EditorToolbarProps {
  editor: Editor | null;
  onInsertImage: (file: File) => void;
  onPromptLink: () => void;
  speech: {
    isSupported: boolean;
    isListening: boolean;
    language: string;
    onToggle: () => void;
    onChangeLanguage: (code: string) => void;
  };
}

export function EditorToolbar({
  editor,
  onInsertImage,
  onPromptLink,
  speech,
}: EditorToolbarProps) {
  const imageInputRef = useRef<HTMLInputElement>(null);
  const highlightBtnRef = useRef<HTMLDivElement>(null);
  const highlightMenuRef = useRef<HTMLDivElement>(null);
  const tableBtnRef = useRef<HTMLButtonElement>(null);
  const tableMenuRef = useRef<HTMLDivElement>(null);
  const micBtnRef = useRef<HTMLDivElement>(null);
  const micMenuRef = useRef<HTMLDivElement>(null);

  const [highlightMenuPos, setHighlightMenuPos] = useState<{ top: number; left: number } | null>(
    null,
  );
  const [tableMenuPos, setTableMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [micMenuPos, setMicMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [tableHover, setTableHover] = useState<{ rows: number; cols: number }>({
    rows: 3,
    cols: 3,
  });
  const [lastHighlightColor, setLastHighlightColor] = useState<string | null>(null);

  useEffect(() => {
    if (!highlightMenuPos && !tableMenuPos && !micMenuPos) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        highlightMenuPos &&
        !highlightMenuRef.current?.contains(target) &&
        !highlightBtnRef.current?.contains(target)
      ) {
        setHighlightMenuPos(null);
      }
      if (
        tableMenuPos &&
        !tableMenuRef.current?.contains(target) &&
        !tableBtnRef.current?.contains(target)
      ) {
        setTableMenuPos(null);
      }
      if (
        micMenuPos &&
        !micMenuRef.current?.contains(target) &&
        !micBtnRef.current?.contains(target)
      ) {
        setMicMenuPos(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHighlightMenuPos(null);
        setTableMenuPos(null);
        setMicMenuPos(null);
      }
    };
    const onResize = () => {
      setHighlightMenuPos(null);
      setTableMenuPos(null);
      setMicMenuPos(null);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [highlightMenuPos, tableMenuPos, micMenuPos]);

  const editorState = useEditorState({
    editor,
    selector: (ctx) => {
      const ed = ctx.editor;
      if (!ed) return null;
      return {
        canUndo: ed.can().undo(),
        canRedo: ed.can().redo(),
        h1: ed.isActive('heading', { level: 1 }),
        h2: ed.isActive('heading', { level: 2 }),
        h3: ed.isActive('heading', { level: 3 }),
        bold: ed.isActive('bold'),
        italic: ed.isActive('italic'),
        underline: ed.isActive('underline'),
        strike: ed.isActive('strike'),
        highlight: ed.isActive('highlight'),
        highlightColor: (ed.getAttributes('highlight').color as string | null | undefined) ?? null,
        code: ed.isActive('code'),
        bulletList: ed.isActive('bulletList'),
        orderedList: ed.isActive('orderedList'),
        taskList: ed.isActive('taskList'),
        blockquote: ed.isActive('blockquote'),
        codeBlock: ed.isActive('codeBlock'),
        table: ed.isActive('table'),
        link: ed.isActive('link'),
      };
    },
  });

  if (!editor || !editorState) return null;

  const keepFocus = (e: React.MouseEvent) => {
    e.preventDefault();
  };

  const applyHighlightColor = (color: string | null) => {
    setLastHighlightColor(color);
    setHighlightMenuPos(null);
    if (color) {
      editor.chain().focus().setHighlight({ color }).run();
    } else {
      editor.chain().focus().setHighlight().run();
    }
  };

  const toggleHighlightMenu = () => {
    setTableMenuPos(null);
    setMicMenuPos(null);
    if (highlightMenuPos) {
      setHighlightMenuPos(null);
      return;
    }
    const rect = highlightBtnRef.current?.getBoundingClientRect();
    if (!rect) return;
    const left = Math.min(rect.left, window.innerWidth - 216);
    setHighlightMenuPos({ top: rect.bottom + 6, left: Math.max(8, left) });
  };

  const toggleTableMenu = () => {
    setHighlightMenuPos(null);
    setMicMenuPos(null);
    if (tableMenuPos) {
      setTableMenuPos(null);
      return;
    }
    const rect = tableBtnRef.current?.getBoundingClientRect();
    if (!rect) return;
    const left = Math.min(rect.left, window.innerWidth - 196);
    setTableHover({ rows: 3, cols: 3 });
    setTableMenuPos({ top: rect.bottom + 6, left: Math.max(8, left) });
  };

  const toggleMicMenu = () => {
    setHighlightMenuPos(null);
    setTableMenuPos(null);
    if (micMenuPos) {
      setMicMenuPos(null);
      return;
    }
    const rect = micBtnRef.current?.getBoundingClientRect();
    if (!rect) return;
    const left = Math.min(rect.left, window.innerWidth - 210);
    setMicMenuPos({ top: rect.bottom + 6, left: Math.max(8, left) });
  };

  const insertSizedTable = (rows: number, cols: number) => {
    setTableMenuPos(null);
    editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run();
  };

  const tableBtn = (danger = false) =>
    `inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] font-medium transition cursor-pointer shrink-0 ${
      danger
        ? 'text-danger hover:bg-danger/10'
        : 'text-fg-muted hover:bg-bg-hover hover:text-fg'
    }`;

  const activeSwatch =
    (editorState.highlight ? editorState.highlightColor : lastHighlightColor) ?? '#fef08a';

  const btn = (active: boolean, disabled = false) =>
    `inline-flex h-7 w-7 items-center justify-center rounded-md transition cursor-pointer shrink-0 ${
      active
        ? 'bg-accent-soft text-accent'
        : 'text-fg-muted hover:bg-bg-hover hover:text-fg'
    } ${disabled ? 'opacity-35 pointer-events-none' : ''}`;

  const Divider = () => <span className="mx-1 h-4 w-px bg-border shrink-0" />;

  return (
    <div className="no-print shrink-0">
      <div className="flex items-center gap-0.5 overflow-x-auto border-b border-border bg-bg px-3 py-1.5">
      <button
        type="button"
        title="Undo (Cmd/Ctrl + Z)"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().undo().run()}
        disabled={!editorState.canUndo}
        className={btn(false, !editorState.canUndo)}
      >
        <Undo2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Redo (Cmd/Ctrl + Shift + Z)"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().redo().run()}
        disabled={!editorState.canRedo}
        className={btn(false, !editorState.canRedo)}
      >
        <Redo2 className="h-3.5 w-3.5" />
      </button>

      <Divider />

      <button
        type="button"
        title="Heading 1"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        className={btn(editorState.h1)}
      >
        <Heading1 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Heading 2"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        className={btn(editorState.h2)}
      >
        <Heading2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Heading 3"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        className={btn(editorState.h3)}
      >
        <Heading3 className="h-3.5 w-3.5" />
      </button>

      <Divider />

      <button
        type="button"
        title="Bold (Cmd/Ctrl + B)"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={btn(editorState.bold)}
      >
        <Bold className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Italic (Cmd/Ctrl + I)"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={btn(editorState.italic)}
      >
        <Italic className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Underline (Cmd/Ctrl + U)"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        className={btn(editorState.underline)}
      >
        <Underline className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Strikethrough"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleStrike().run()}
        className={btn(editorState.strike)}
      >
        <Strikethrough className="h-3.5 w-3.5" />
      </button>
      <div ref={highlightBtnRef} className="flex items-center shrink-0">
        <button
          type="button"
          title="Highlight (click arrow for colors)"
          onMouseDown={keepFocus}
          onClick={() => {
            if (editorState.highlight) {
              editor.chain().focus().unsetHighlight().run();
            } else if (lastHighlightColor) {
              editor.chain().focus().setHighlight({ color: lastHighlightColor }).run();
            } else {
              editor.chain().focus().toggleHighlight().run();
            }
          }}
          className={`inline-flex h-7 w-7 flex-col items-center justify-center rounded-l-md transition cursor-pointer shrink-0 ${
            editorState.highlight
              ? 'bg-accent-soft text-accent'
              : 'text-fg-muted hover:bg-bg-hover hover:text-fg'
          }`}
        >
          <Highlighter className="h-3.5 w-3.5" />
          <span
            className="mt-0.5 h-[3px] w-3.5 rounded-full border border-black/10"
            style={{ backgroundColor: activeSwatch }}
          />
        </button>
        <button
          type="button"
          title="Choose highlight color"
          onMouseDown={keepFocus}
          onClick={toggleHighlightMenu}
          className={`inline-flex h-7 w-4 items-center justify-center rounded-r-md transition cursor-pointer shrink-0 ${
            highlightMenuPos || editorState.highlight
              ? 'bg-accent-soft text-accent'
              : 'text-fg-subtle hover:bg-bg-hover hover:text-fg'
          }`}
          aria-label="Choose highlight color"
        >
          <ChevronDown className="h-3 w-3" />
        </button>
      </div>

      {highlightMenuPos && (
        <div
          ref={highlightMenuRef}
          style={{ top: highlightMenuPos.top, left: highlightMenuPos.left }}
          className="fixed z-50 rounded-lg border border-border bg-bg-elevated p-2 shadow-xl"
        >
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-fg-subtle px-0.5">
            Highlight color
          </div>
          <div className="flex items-center gap-1.5">
            {HIGHLIGHT_COLORS.map((c) => {
              const isSelected =
                editorState.highlight &&
                (editorState.highlightColor ?? null) === c.value;
              return (
                <button
                  key={c.name}
                  type="button"
                  title={c.name}
                  onMouseDown={keepFocus}
                  onClick={() => applyHighlightColor(c.value)}
                  className={`h-6 w-6 rounded-full border transition hover:scale-110 cursor-pointer ${
                    isSelected
                      ? 'border-accent ring-2 ring-accent/40'
                      : 'border-black/15 dark:border-white/20'
                  }`}
                  style={{ backgroundColor: c.swatch }}
                  aria-label={`Highlight ${c.name}`}
                />
              );
            })}
          </div>
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => {
              setHighlightMenuPos(null);
              editor.chain().focus().unsetHighlight().run();
            }}
            className="mt-2 flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-[11px] text-fg-muted hover:bg-bg-hover hover:text-fg cursor-pointer"
          >
            <Eraser className="h-3 w-3" />
            Remove highlight
          </button>
        </div>
      )}
      <button
        type="button"
        title="Inline code"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleCode().run()}
        className={btn(editorState.code)}
      >
        <Code className="h-3.5 w-3.5" />
      </button>

      <Divider />

      <button
        type="button"
        title="Bullet list"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        className={btn(editorState.bulletList)}
      >
        <List className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Numbered list"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        className={btn(editorState.orderedList)}
      >
        <ListOrdered className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Task list"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleTaskList().run()}
        className={btn(editorState.taskList)}
      >
        <ListTodo className="h-3.5 w-3.5" />
      </button>

      <Divider />

      <button
        type="button"
        title="Blockquote"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        className={btn(editorState.blockquote)}
      >
        <Quote className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Code block"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        className={btn(editorState.codeBlock)}
      >
        <Code2 className="h-3.5 w-3.5" />
      </button>
      <button
        ref={tableBtnRef}
        type="button"
        title="Insert table"
        onMouseDown={keepFocus}
        onClick={toggleTableMenu}
        className={btn(editorState.table || Boolean(tableMenuPos))}
      >
        <Table className="h-3.5 w-3.5" />
      </button>

      {tableMenuPos && (
        <div
          ref={tableMenuRef}
          style={{ top: tableMenuPos.top, left: tableMenuPos.left }}
          className="fixed z-50 rounded-lg border border-border bg-bg-elevated p-2.5 shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between text-[11px]">
            <span className="font-semibold text-fg">Insert table</span>
            <span className="font-mono text-fg-subtle">
              {tableHover.rows} × {tableHover.cols}
            </span>
          </div>
          <div className="grid grid-cols-6 gap-1">
            {Array.from({ length: 6 }, (_, r) =>
              Array.from({ length: 6 }, (_, c) => {
                const row = r + 1;
                const col = c + 1;
                const active = row <= tableHover.rows && col <= tableHover.cols;
                return (
                  <button
                    key={`${row}-${col}`}
                    type="button"
                    onMouseDown={keepFocus}
                    onMouseEnter={() => setTableHover({ rows: row, cols: col })}
                    onClick={() => insertSizedTable(row, col)}
                    className={`h-5 w-5 rounded-[4px] border transition cursor-pointer ${
                      active
                        ? 'border-accent bg-accent-soft'
                        : 'border-border bg-bg-sidebar hover:border-border-strong'
                    }`}
                    aria-label={`Insert ${row} by ${col} table`}
                  />
                );
              }),
            )}
          </div>
          <p className="mt-2 text-[10px] text-fg-subtle">
            Includes header row (GFM Markdown)
          </p>
        </div>
      )}
      <button
        type="button"
        title="Horizontal rule"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
        className={btn(false)}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>

      <Divider />

      <button
        type="button"
        title="Insert link"
        onMouseDown={keepFocus}
        onClick={onPromptLink}
        className={btn(editorState.link)}
      >
        <Link className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Insert image"
        onMouseDown={keepFocus}
        onClick={() => imageInputRef.current?.click()}
        className={btn(false)}
      >
        <ImagePlus className="h-3.5 w-3.5" />
      </button>

      <Divider />

      <div ref={micBtnRef} className="flex items-center shrink-0">
        <button
          type="button"
          title={
            !speech.isSupported
              ? 'Voice dictation is not supported in this browser (try Chrome, Edge, or Safari)'
              : speech.isListening
                ? 'Stop voice dictation (Option/Alt + M)'
                : 'Start voice dictation (Option/Alt + M)'
          }
          onMouseDown={keepFocus}
          onClick={speech.onToggle}
          disabled={!speech.isSupported}
          className={`inline-flex h-7 w-7 items-center justify-center rounded-l-md transition shrink-0 ${
            !speech.isSupported
              ? 'opacity-35 cursor-not-allowed text-fg-subtle'
              : speech.isListening
                ? 'bg-danger/15 text-danger cursor-pointer animate-pulse'
                : 'text-fg-muted hover:bg-bg-hover hover:text-fg cursor-pointer'
          }`}
          aria-label={speech.isListening ? 'Stop voice dictation' : 'Start voice dictation'}
        >
          {speech.isListening ? (
            <MicOff className="h-3.5 w-3.5" />
          ) : (
            <Mic className="h-3.5 w-3.5" />
          )}
        </button>
        {speech.isSupported && (
          <button
            type="button"
            title="Dictation language"
            onMouseDown={keepFocus}
            onClick={toggleMicMenu}
            className={`inline-flex h-7 w-4 items-center justify-center rounded-r-md transition cursor-pointer shrink-0 ${
              micMenuPos || speech.isListening
                ? speech.isListening
                  ? 'bg-danger/15 text-danger'
                  : 'bg-accent-soft text-accent'
                : 'text-fg-subtle hover:bg-bg-hover hover:text-fg'
            }`}
            aria-label="Dictation language"
          >
            <ChevronDown className="h-3 w-3" />
          </button>
        )}
      </div>

      {micMenuPos && (
        <div
          ref={micMenuRef}
          style={{ top: micMenuPos.top, left: micMenuPos.left }}
          className="fixed z-50 w-52 overflow-hidden rounded-lg border border-border bg-bg-elevated p-1 shadow-xl"
        >
          <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
            Dictation language
          </div>
          <div className="max-h-60 overflow-y-auto">
            {SPEECH_LANGUAGES.map((lang) => {
              const selected = speech.language === lang.code;
              return (
                <button
                  key={lang.code || 'default'}
                  type="button"
                  onMouseDown={keepFocus}
                  onClick={() => {
                    setMicMenuPos(null);
                    speech.onChangeLanguage(lang.code);
                  }}
                  className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition cursor-pointer ${
                    selected
                      ? 'bg-accent-soft text-accent font-medium'
                      : 'text-fg-muted hover:bg-bg-hover hover:text-fg'
                  }`}
                >
                  <span className="truncate">{lang.label}</span>
                  {selected && <Check className="h-3 w-3 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onInsertImage(file);
            e.target.value = '';
          }
        }}
      />
      </div>

      {/* Contextual Table Controls Bar */}
      {editorState.table && (
        <div className="flex items-center justify-between gap-2 overflow-x-auto border-b border-border bg-bg-sidebar px-3 py-1">
          <div className="flex items-center gap-0.5 shrink-0">
            <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
              Row
            </span>
            <button
              type="button"
              title="Insert row above"
              onMouseDown={keepFocus}
              onClick={() => editor.chain().focus().addRowBefore().run()}
              className={tableBtn()}
            >
              <ArrowUpToLine className="h-3 w-3" />
              <span className="hidden sm:inline">Above</span>
            </button>
            <button
              type="button"
              title="Insert row below"
              onMouseDown={keepFocus}
              onClick={() => editor.chain().focus().addRowAfter().run()}
              className={tableBtn()}
            >
              <ArrowDownToLine className="h-3 w-3" />
              <span className="hidden sm:inline">Below</span>
            </button>
            <button
              type="button"
              title="Delete row"
              onMouseDown={keepFocus}
              onClick={() => editor.chain().focus().deleteRow().run()}
              className={tableBtn(true)}
            >
              <Rows3 className="h-3 w-3" />
              <span className="hidden md:inline">Del row</span>
            </button>

            <Divider />

            <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
              Col
            </span>
            <button
              type="button"
              title="Insert column left"
              onMouseDown={keepFocus}
              onClick={() => editor.chain().focus().addColumnBefore().run()}
              className={tableBtn()}
            >
              <ArrowLeftToLine className="h-3 w-3" />
              <span className="hidden sm:inline">Left</span>
            </button>
            <button
              type="button"
              title="Insert column right"
              onMouseDown={keepFocus}
              onClick={() => editor.chain().focus().addColumnAfter().run()}
              className={tableBtn()}
            >
              <ArrowRightToLine className="h-3 w-3" />
              <span className="hidden sm:inline">Right</span>
            </button>
            <button
              type="button"
              title="Delete column"
              onMouseDown={keepFocus}
              onClick={() => editor.chain().focus().deleteColumn().run()}
              className={tableBtn(true)}
            >
              <Columns3 className="h-3 w-3" />
              <span className="hidden md:inline">Del col</span>
            </button>

            <Divider />

            <button
              type="button"
              title="Toggle header row"
              onMouseDown={keepFocus}
              onClick={() => editor.chain().focus().toggleHeaderRow().run()}
              className={tableBtn()}
            >
              <PanelTop className="h-3 w-3" />
              <span className="hidden sm:inline">Header</span>
            </button>
            <button
              type="button"
              title="Delete table"
              onMouseDown={keepFocus}
              onClick={() => editor.chain().focus().deleteTable().run()}
              className={tableBtn(true)}
            >
              <Trash2 className="h-3 w-3" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          </div>

          <span className="hidden lg:inline text-[10px] text-fg-subtle shrink-0">
            Drag border to resize · Tab: next cell
          </span>
        </div>
      )}
    </div>
  );
}
