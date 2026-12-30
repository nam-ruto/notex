import type { Editor } from '@tiptap/react';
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

  if (!editor) return null;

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
        onClick={() => editor.chain().focus().undo().run()}
        disabled={!editor.can().undo()}
        className={btn(false, !editor.can().undo())}
      >
        <Undo2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Redo (Cmd/Ctrl + Shift + Z)"
        onClick={() => editor.chain().focus().redo().run()}
        disabled={!editor.can().redo()}
        className={btn(false, !editor.can().redo())}
      >
        <Redo2 className="h-3.5 w-3.5" />
      </button>

      <Divider />

      <button
        type="button"
        title="Heading 1"
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        className={btn(editor.isActive('heading', { level: 1 }))}
      >
        <Heading1 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Heading 2"
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        className={btn(editor.isActive('heading', { level: 2 }))}
      >
        <Heading2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Heading 3"
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        className={btn(editor.isActive('heading', { level: 3 }))}
      >
        <Heading3 className="h-3.5 w-3.5" />
      </button>

      <Divider />

      <button
        type="button"
        title="Bold (Cmd/Ctrl + B)"
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={btn(editor.isActive('bold'))}
      >
        <Bold className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Italic (Cmd/Ctrl + I)"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={btn(editor.isActive('italic'))}
      >
        <Italic className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Underline (Cmd/Ctrl + U)"
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        className={btn(editor.isActive('underline'))}
      >
        <Underline className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Strikethrough"
        onClick={() => editor.chain().focus().toggleStrike().run()}
        className={btn(editor.isActive('strike'))}
      >
        <Strikethrough className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Highlight"
        onClick={() => editor.chain().focus().toggleHighlight().run()}
        className={btn(editor.isActive('highlight'))}
      >
        <Highlighter className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Inline code"
        onClick={() => editor.chain().focus().toggleCode().run()}
        className={btn(editor.isActive('code'))}
      >
        <Code className="h-3.5 w-3.5" />
      </button>

      <Divider />

      <button
        type="button"
        title="Bullet list"
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        className={btn(editor.isActive('bulletList'))}
      >
        <List className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Numbered list"
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        className={btn(editor.isActive('orderedList'))}
      >
        <ListOrdered className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Task list"
        onClick={() => editor.chain().focus().toggleTaskList().run()}
        className={btn(editor.isActive('taskList'))}
      >
        <ListTodo className="h-3.5 w-3.5" />
      </button>

      <Divider />

      <button
        type="button"
        title="Blockquote"
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        className={btn(editor.isActive('blockquote'))}
      >
        <Quote className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Code block"
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        className={btn(editor.isActive('codeBlock'))}
      >
        <Code2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Insert table"
        onClick={() =>
          editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
        }
        className={btn(editor.isActive('table'))}
      >
        <Table className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Horizontal rule"
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
        className={btn(false)}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>

      <Divider />

      <button
        type="button"
        title="Insert link"
        onClick={onPromptLink}
        className={btn(editor.isActive('link'))}
      >
        <Link className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Insert image"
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
