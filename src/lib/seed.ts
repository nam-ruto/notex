import type { NoteFile } from '../types/note';
import { parseFrontmatter } from './frontmatter';
import { getBaseName, stripMdExtension } from './path';

export function buildNoteFile(path: string, raw: string, lastModified = Date.now()): NoteFile {
  const { frontmatter, body } = parseFrontmatter(raw);
  return {
    path,
    name: stripMdExtension(getBaseName(path)),
    raw,
    frontmatter,
    body,
    lastModified,
  };
}

export function getSeedNotes(): { notes: Record<string, string>; folders: string[] } {
  const today = new Date().toISOString().slice(0, 10);
  const notes: Record<string, string> = {
    'Welcome to Notex.md': `---
title: Welcome to Notex
tags:
  - guide
  - getting-started
pinned: true
created: ${today}
updated: ${today}
---

# Welcome to Notex

**Notex** is a lightweight, local-first Markdown note app that runs completely in your browser and stores everything as plain \`.md\` files.

> **Your notes belong to you.** Connect a local folder on Chrome/Edge/Arc/Brave, or use the built-in browser vault on any browser (including Safari & Firefox) and export as \`.zip\` anytime.

## Quick Highlights

- **Rich WYSIWYG & Source Mode** — Switch seamlessly using the toolbar toggle or \`Cmd/Ctrl + E\`.
- **Command Palette** — Press \`Cmd/Ctrl + K\` to jump to any note or run an action.
- **Instant Full-Text Search** — Search titles, content, and tags offline.
- **Folders, Tags & Backlinks** — Link notes with \`[[Markdown Cheat Sheet]]\` and inspect backlinks in the right drawer.
- **Local Folder Sync** — Works directly with Obsidian, VS Code, iCloud, or Dropbox folders.

## Starter Tasks

- [x] Open Notex and explore the welcome note
- [ ] Try switching between Rich Editor and Raw Markdown Source
- [ ] Open a local folder from the sidebar (optional)
- [ ] Create your first note with \`Cmd/Ctrl + Alt + N\` or the **+** button

Check out [[Markdown Cheat Sheet]] for formatting examples, or see [[Ideas/Project Scratchpad]] for a nested folder note.
`,
    'Markdown Cheat Sheet.md': `---
title: Markdown Cheat Sheet
tags:
  - reference
  - markdown
created: ${today}
updated: ${today}
---

# Markdown Cheat Sheet

Here is a quick reference of supported formatting inside Notex.

## Text Formatting

You can write **bold**, *italic*, ~~strikethrough~~, ==highlighted==, and \`inline code\`.

## Lists & Checklists

1. First ordered item
2. Second ordered item
3. Third ordered item

- [x] Task completed
- [ ] Task still to do

## Code Block

\`\`\`typescript
function greet(name: string): string {
  return \`Hello, \${name}! Welcome to Notex.\`;
}
\`\`\`

## Table

| Feature | Shortcut | Mode |
| :--- | :--- | :--- |
| Command Palette | \`Cmd/Ctrl + K\` | Global |
| Save Now | \`Cmd/Ctrl + S\` | Editor |
| Toggle Rich / Source | \`Cmd/Ctrl + E\` | Editor |
| Toggle Sidebar | \`Cmd/Ctrl + \\\` | Global |

## Blockquote

> Simplicity is about subtracting the obvious and adding the meaningful.

Back to [[Welcome to Notex]].
`,
    'Ideas/Project Scratchpad.md': `---
title: Project Scratchpad
tags:
  - ideas
  - projects
created: ${today}
updated: ${today}
---

# Project Scratchpad

Use nested folders like \`Ideas/\` to keep your thoughts organized.

## Next Things to Explore

- Keyboard-first workflows
- Linking notes together with \`[[Welcome to Notex]]\`
- Daily journaling in a \`Daily/\` folder

## Quick Note

Click the **Daily Note** button in the sidebar to automatically create or open today's note.
`,
  };

  return {
    notes,
    folders: ['Ideas'],
  };
}
