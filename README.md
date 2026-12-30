# Notex

A lightweight, local-first Markdown note app built with **React**, **Vite**, **Tailwind CSS**, and **Tiptap v3** — designed to be hosted for free on **GitHub Pages**.

## Features

- **100% Local-First Markdown (`.md`)** — Notes are saved as plain Markdown files with optional YAML frontmatter (`title`, `tags`, `pinned`, `created`, `updated`).
- **Dual Storage Adapters**
  - **Local Folder Mode** *(Chrome / Edge / Arc / Brave)*: Uses the File System Access API to read and write directly to any local folder (works nicely alongside Obsidian, VS Code, iCloud Drive, or Dropbox). Detects external edits on window focus.
  - **Browser Vault Mode** *(All browsers, including Safari & Firefox)*: Stores notes and attachments in IndexedDB with zero setup.
- **Rich WYSIWYG + Raw Source Mode** — Edit with Tiptap v3 (`@tiptap/markdown`) or toggle raw Markdown source (`Cmd/Ctrl + E`).
- **Formatting & Blocks** — Headings, bold, italic, underline, strikethrough, highlight, inline code, syntax-highlighted code blocks, task lists, bullet/ordered lists, blockquotes, tables, horizontal rules, links, and pasted/uploaded images.
- **Organization & Discovery**
  - Nested folders with drag-and-drop note moving, rename, duplicate, and pin
  - Full-text offline search powered by MiniSearch
  - Tag filtering & YAML frontmatter tag editing
  - `[[Wiki-link]]` backlinks and clickable heading outline in the Inspector
  - Command Palette (`Cmd/Ctrl + K`) for instant note switching and actions
  - Daily Note button (`Daily/YYYY-MM-DD.md`)
- **Import & Export** — Import `.md` files, export a single note as `.md`, print/save as PDF, or export the entire vault as a `.zip`.
- **Light / Dark Theme** & **Offline PWA** support via `vite-plugin-pwa`.

## Keyboard Shortcuts

| Action | Shortcut |
| :--- | :--- |
| Command Palette / Quick Switch | `Cmd/Ctrl + K` |
| Toggle Rich / Source Mode | `Cmd/Ctrl + E` |
| Save Now | `Cmd/Ctrl + S` |
| Toggle Sidebar | `Cmd/Ctrl + \` |

## Local Development

```bash
npm install
npm run dev
```

## Deploy to GitHub Pages

This repo includes `.github/workflows/deploy.yml` and uses `base: './'` in `vite.config.ts`, so it works cleanly on both project URLs (`https://<user>.github.io/<repo>/`) and custom domains.

1. Push this repository to GitHub with branch `main`.
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. Push any commit to `main` (or run the workflow manually from the **Actions** tab).

## Browser Compatibility Note

Direct local folder read/write relies on the browser **File System Access API** (`showDirectoryPicker`), which is currently supported in Chromium-based browsers (Chrome, Edge, Brave, Arc, Opera). On Firefox and Safari, Notex automatically uses the built-in IndexedDB Browser Vault and lets you import `.md` files or export your vault as `.zip`.
