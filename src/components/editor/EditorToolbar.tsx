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
} from 'lucide-react';
import { useRef } from 'react';

interface EditorToolbarProps {
  editor: Editor | null;
  onInsertImage: (file: File) => void;
  onPromptLink: () => void;
}

export function EditorToolbar({
  editor,
  onInsertImage,
  onPromptLink,
}: EditorToolbarProps) {
  const imageInputRef = useRef<HTMLInputElement>(null);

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

  const btn = (active: boolean, disabled = false) =>
    `inline-flex h-7 w-7 items-center justify-center rounded-md transition cursor-pointer shrink-0 ${
      active
        ? 'bg-accent-soft text-accent'
        : 'text-fg-muted hover:bg-bg-hover hover:text-fg'
    } ${disabled ? 'opacity-35 pointer-events-none' : ''}`;

  const Divider = () => <span className="mx-1 h-4 w-px bg-border shrink-0" />;

  return (
    <div className="no-print flex items-center gap-0.5 overflow-x-auto border-b border-border bg-bg px-3 py-1.5">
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
      <button
        type="button"
        title="Highlight"
        onMouseDown={keepFocus}
        onClick={() => editor.chain().focus().toggleHighlight().run()}
        className={btn(editorState.highlight)}
      >
        <Highlighter className="h-3.5 w-3.5" />
      </button>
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
        type="button"
        title="Insert table"
        onMouseDown={keepFocus}
        onClick={() =>
          editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
        }
        className={btn(editorState.table)}
      >
        <Table className="h-3.5 w-3.5" />
      </button>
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
  );
}
