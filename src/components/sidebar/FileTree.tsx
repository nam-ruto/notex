import { useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  FileText,
  Pin,
  FilePlus2,
  FolderPlus,
  Pencil,
  Trash2,
  Copy,
} from 'lucide-react';
import type { NoteFile } from '../../types/note';
import { useNoteStore } from '../../store/useNoteStore';
import { getBaseName, getParentPath, isChildPath } from '../../lib/path';
import { getNoteTitle } from '../../lib/markdown';
import { ConfirmModal } from '../modals/ConfirmModal';

interface TreeNode {
  folders: Map<string, string>; // segment -> full path
  notes: NoteFile[];
}

export function FileTree() {
  const notes = useNoteStore((s) => s.notes);
  const folders = useNoteStore((s) => s.folders);
  const folderOrder = useNoteStore((s) => s.folderOrder);
  const activePath = useNoteStore((s) => s.activePath);
  const expandedFolders = useNoteStore((s) => s.expandedFolders);
  const selectNote = useNoteStore((s) => s.selectNote);
  const toggleFolderExpanded = useNoteStore((s) => s.toggleFolderExpanded);
  const createNote = useNoteStore((s) => s.createNote);
  const createFolder = useNoteStore((s) => s.createFolder);
  const renameNote = useNoteStore((s) => s.renameNote);
  const deleteNote = useNoteStore((s) => s.deleteNote);
  const duplicateNote = useNoteStore((s) => s.duplicateNote);
  const togglePinNote = useNoteStore((s) => s.togglePinNote);
  const renameFolder = useNoteStore((s) => s.renameFolder);
  const moveFolder = useNoteStore((s) => s.moveFolder);
  const deleteFolder = useNoteStore((s) => s.deleteFolder);
  const reorderFolder = useNoteStore((s) => s.reorderFolder);
  const moveNote = useNoteStore((s) => s.moveNote);

  const [dragOverFolder, setDragOverFolder] = useState<string | null>(null);
  const [folderDropIndicator, setFolderDropIndicator] = useState<{
    path: string;
    position: 'before' | 'inside' | 'after';
  } | null>(null);
  const draggedFolderRef = useRef<string | null>(null);
  const [modal, setModal] = useState<{
    type: 'rename-note' | 'delete-note' | 'rename-folder' | 'delete-folder' | 'new-folder';
    target: string;
    label: string;
  } | null>(null);

  const pinnedNotes = useMemo(
    () =>
      notes
        .filter((n) => Boolean(n.frontmatter.pinned))
        .sort((a, b) => getNoteTitle(a).localeCompare(getNoteTitle(b))),
    [notes],
  );

  const treeByFolder = useMemo(() => {
    const map = new Map<string, TreeNode>();
    const ensureNode = (path: string): TreeNode => {
      let node = map.get(path);
      if (!node) {
        node = { folders: new Map(), notes: [] };
        map.set(path, node);
      }
      return node;
    };

    ensureNode('');

    for (const folder of folders) {
      let cur = folder;
      while (cur) {
        ensureNode(cur);
        const parent = getParentPath(cur);
        const parentNode = ensureNode(parent);
        parentNode.folders.set(getBaseName(cur), cur);
        cur = parent;
      }
    }

    for (const note of notes) {
      const parent = getParentPath(note.path);
      let cur = parent;
      while (cur) {
        ensureNode(cur);
        const gp = getParentPath(cur);
        ensureNode(gp).folders.set(getBaseName(cur), cur);
        cur = gp;
      }
      ensureNode(parent).notes.push(note);
    }

    for (const node of map.values()) {
      node.notes.sort((a, b) => getNoteTitle(a).localeCompare(getNoteTitle(b)));
    }

    return map;
  }, [notes, folders]);

  const handleDropOnFolder = (
    e: React.DragEvent,
    targetFolder: string,
    parentFolder?: string,
    siblingPaths?: string[],
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverFolder(null);

    const draggedFolder =
      draggedFolderRef.current || e.dataTransfer.getData('text/notex-folder');
    if (draggedFolder) {
      const indicator = folderDropIndicator;
      setFolderDropIndicator(null);
      draggedFolderRef.current = null;

      // Dropped onto root area
      if (targetFolder === '') {
        if (getParentPath(draggedFolder) !== '') {
          void moveFolder(draggedFolder, '');
        }
        return;
      }

      if (draggedFolder === targetFolder || isChildPath(draggedFolder, targetFolder)) {
        return;
      }

      const isSameParent =
        parentFolder !== undefined && getParentPath(draggedFolder) === parentFolder;

      if (
        isSameParent &&
        siblingPaths &&
        indicator?.path === targetFolder &&
        (indicator.position === 'before' || indicator.position === 'after')
      ) {
        reorderFolder(
          parentFolder,
          draggedFolder,
          targetFolder,
          indicator.position,
          siblingPaths,
        );
      } else {
        void moveFolder(draggedFolder, targetFolder);
      }
      return;
    }

    setFolderDropIndicator(null);
    draggedFolderRef.current = null;
    const notePath = e.dataTransfer.getData('text/notex-path');
    if (notePath) {
      void moveNote(notePath, targetFolder);
    }
  };

  const renderFolderContents = (folderPath: string, depth: number): React.ReactNode => {
    const node = treeByFolder.get(folderPath);
    if (!node) return null;

    const savedOrder = folderOrder[folderPath] ?? [];
    const orderMap = new Map(savedOrder.map((p, i) => [p, i]));

    const childFolders = Array.from(node.folders.entries()).sort((a, b) => {
      const ai = orderMap.get(a[1]);
      const bi = orderMap.get(b[1]);
      if (ai !== undefined && bi !== undefined) return ai - bi;
      if (ai !== undefined) return -1;
      if (bi !== undefined) return 1;
      return a[0].localeCompare(b[0]);
    });

    const siblingPaths = childFolders.map(([, p]) => p);

    return (
      <>
        {childFolders.map(([name, fullPath]) => {
          const isOpen = expandedFolders[fullPath] ?? true;
          const isNoteDragOver = dragOverFolder === fullPath && !draggedFolderRef.current;
          const dropPos =
            folderDropIndicator?.path === fullPath ? folderDropIndicator.position : null;

          return (
            <div key={fullPath}>
              <div
                draggable
                onDragStart={(e) => {
                  e.stopPropagation();
                  draggedFolderRef.current = fullPath;
                  e.dataTransfer.setData('text/notex-folder', fullPath);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragEnd={() => {
                  draggedFolderRef.current = null;
                  setFolderDropIndicator(null);
                  setDragOverFolder(null);
                }}
                style={{ paddingLeft: `${depth * 14 + 8}px` }}
                onClick={() => toggleFolderExpanded(fullPath)}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const dragging = draggedFolderRef.current;
                  if (dragging) {
                    if (dragging === fullPath || isChildPath(dragging, fullPath)) {
                      setFolderDropIndicator(null);
                      return;
                    }
                    const isSameParent = getParentPath(dragging) === folderPath;
                    if (isSameParent) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const relY = (e.clientY - rect.top) / rect.height;
                      const pos: 'before' | 'inside' | 'after' =
                        relY < 0.25 ? 'before' : relY > 0.75 ? 'after' : 'inside';
                      setFolderDropIndicator({ path: fullPath, position: pos });
                    } else {
                      setFolderDropIndicator({ path: fullPath, position: 'inside' });
                    }
                    e.dataTransfer.dropEffect = 'move';
                  } else {
                    setDragOverFolder(fullPath);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverFolder === fullPath) setDragOverFolder(null);
                  if (folderDropIndicator?.path === fullPath) setFolderDropIndicator(null);
                }}
                onDrop={(e) => handleDropOnFolder(e, fullPath, folderPath, siblingPaths)}
                className={`group flex items-center gap-1.5 rounded-md py-1 pr-1.5 text-[13px] transition cursor-pointer select-none border-t-2 border-b-2 ${
                  dropPos === 'before'
                    ? 'border-t-accent border-b-transparent'
                    : dropPos === 'after'
                      ? 'border-b-accent border-t-transparent'
                      : 'border-t-transparent border-b-transparent'
                } ${
                  isNoteDragOver || dropPos === 'inside'
                    ? 'bg-accent-soft text-accent'
                    : 'text-fg-muted hover:bg-bg-hover hover:text-fg'
                }`}
              >
                {isOpen ? (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-fg-subtle" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-fg-subtle" />
                )}
                {isOpen ? (
                  <FolderOpen className="h-3.5 w-3.5 shrink-0 text-fg-subtle" />
                ) : (
                  <Folder className="h-3.5 w-3.5 shrink-0 text-fg-subtle" />
                )}
                <span className="flex-1 truncate font-medium">{name}</span>
                <div
                  className="hidden items-center gap-0.5 group-hover:flex"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    title="New note in folder"
                    onClick={() => void createNote(fullPath)}
                    className="rounded p-0.5 text-fg-subtle hover:bg-bg-active hover:text-fg cursor-pointer"
                  >
                    <FilePlus2 className="h-3 w-3" />
                  </button>
                  <button
                    title="New subfolder"
                    onClick={() =>
                      setModal({ type: 'new-folder', target: fullPath, label: 'New Folder' })
                    }
                    className="rounded p-0.5 text-fg-subtle hover:bg-bg-active hover:text-fg cursor-pointer"
                  >
                    <FolderPlus className="h-3 w-3" />
                  </button>
                  <button
                    title="Rename folder"
                    onClick={() => setModal({ type: 'rename-folder', target: fullPath, label: name })}
                    className="rounded p-0.5 text-fg-subtle hover:bg-bg-active hover:text-fg cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    title="Delete folder"
                    onClick={() => setModal({ type: 'delete-folder', target: fullPath, label: name })}
                    className="rounded p-0.5 text-fg-subtle hover:bg-bg-active hover:text-danger cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
              {isOpen && renderFolderContents(fullPath, depth + 1)}
            </div>
          );
        })}

        {node.notes.map((note) => {
          const isActive = note.path === activePath;
          return (
            <div
              key={note.path}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('text/notex-path', note.path);
                e.dataTransfer.effectAllowed = 'move';
              }}
              style={{ paddingLeft: `${depth * 14 + 22}px` }}
              onClick={() => void selectNote(note.path)}
              className={`group flex items-center gap-1.5 rounded-md py-1 pr-1.5 text-[13px] transition cursor-pointer select-none ${
                isActive
                  ? 'bg-accent-soft text-accent font-medium'
                  : 'text-fg-muted hover:bg-bg-hover hover:text-fg'
              }`}
            >
              <FileText
                className={`h-3.5 w-3.5 shrink-0 ${
                  isActive ? 'text-accent' : 'text-fg-subtle'
                }`}
              />
              <span className="flex-1 truncate">{getNoteTitle(note)}</span>
              {Boolean(note.frontmatter.pinned) && (
                <Pin className="h-3 w-3 shrink-0 text-accent/70 group-hover:hidden" />
              )}
              <div
                className="hidden items-center gap-0.5 group-hover:flex"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  title={note.frontmatter.pinned ? 'Unpin' : 'Pin'}
                  onClick={() => void togglePinNote(note.path)}
                  className="rounded p-0.5 text-fg-subtle hover:bg-bg-active hover:text-fg cursor-pointer"
                >
                  <Pin className="h-3 w-3" />
                </button>
                <button
                  title="Duplicate"
                  onClick={() => void duplicateNote(note.path)}
                  className="rounded p-0.5 text-fg-subtle hover:bg-bg-active hover:text-fg cursor-pointer"
                >
                  <Copy className="h-3 w-3" />
                </button>
                <button
                  title="Rename"
                  onClick={() =>
                    setModal({ type: 'rename-note', target: note.path, label: note.name })
                  }
                  className="rounded p-0.5 text-fg-subtle hover:bg-bg-active hover:text-fg cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  title="Delete"
                  onClick={() =>
                    setModal({
                      type: 'delete-note',
                      target: note.path,
                      label: getNoteTitle(note),
                    })
                  }
                  className="rounded p-0.5 text-fg-subtle hover:bg-bg-active hover:text-danger cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          );
        })}
      </>
    );
  };

  return (
    <div
      className="flex-1 overflow-y-auto px-2 py-2"
      onDragOver={(e) => {
        e.preventDefault();
        const dragging = draggedFolderRef.current;
        if (!dragging || getParentPath(dragging) !== '') {
          setDragOverFolder('');
        }
      }}
      onDragLeave={() => {
        setDragOverFolder(null);
      }}
      onDrop={(e) => handleDropOnFolder(e, '')}
    >
      {/* Pinned */}
      {pinnedNotes.length > 0 && (
        <div className="mb-3">
          <div className="mb-1 flex items-center gap-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
            <Pin className="h-3 w-3" />
            Pinned
          </div>
          {pinnedNotes.map((note) => {
            const isActive = note.path === activePath;
            return (
              <div
                key={`pin-${note.path}`}
                onClick={() => void selectNote(note.path)}
                className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] transition cursor-pointer ${
                  isActive
                    ? 'bg-accent-soft text-accent font-medium'
                    : 'text-fg-muted hover:bg-bg-hover hover:text-fg'
                }`}
              >
                <FileText className="h-3.5 w-3.5 shrink-0 opacity-75" />
                <span className="truncate">{getNoteTitle(note)}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* All Files */}
      <div className="mb-1 flex items-center justify-between px-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
          Notes
        </span>
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => void createNote('')}
            title="New note"
            className="rounded p-1 text-fg-subtle hover:bg-bg-hover hover:text-fg cursor-pointer"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setModal({ type: 'new-folder', target: '', label: 'New Folder' })}
            title="New folder"
            className="rounded p-1 text-fg-subtle hover:bg-bg-hover hover:text-fg cursor-pointer"
          >
            <FolderPlus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {notes.length === 0 && folders.length === 0 ? (
        <div className="px-3 py-6 text-center text-xs text-fg-subtle">
          No notes yet. Click <strong>+</strong> to create one.
        </div>
      ) : (
        <div
          className={`space-y-0.5 rounded-md transition ${
            dragOverFolder === '' ? 'bg-accent-soft/50' : ''
          }`}
        >
          {renderFolderContents('', 0)}
        </div>
      )}

      <ConfirmModal
        open={modal !== null}
        title={
          modal?.type === 'rename-note'
            ? 'Rename note'
            : modal?.type === 'delete-note'
              ? 'Delete note'
              : modal?.type === 'rename-folder'
                ? 'Rename folder'
                : modal?.type === 'delete-folder'
                  ? 'Delete folder'
                  : 'Create folder'
        }
        description={
          modal?.type === 'delete-note'
            ? `Permanently delete "${modal.label}"? This cannot be undone.`
            : modal?.type === 'delete-folder'
              ? `Permanently delete folder "${modal.label}" and all notes inside it?`
              : undefined
        }
        inputLabel={
          modal?.type === 'delete-note' || modal?.type === 'delete-folder'
            ? undefined
            : 'Name'
        }
        initialValue={modal?.label ?? ''}
        confirmLabel={
          modal?.type === 'delete-note' || modal?.type === 'delete-folder'
            ? 'Delete'
            : modal?.type === 'new-folder'
              ? 'Create'
              : 'Save'
        }
        danger={modal?.type === 'delete-note' || modal?.type === 'delete-folder'}
        onCancel={() => setModal(null)}
        onConfirm={(value) => {
          if (!modal) return;
          const m = modal;
          setModal(null);
          if (m.type === 'rename-note') void renameNote(m.target, value);
          else if (m.type === 'delete-note') void deleteNote(m.target);
          else if (m.type === 'rename-folder') void renameFolder(m.target, value);
          else if (m.type === 'delete-folder') void deleteFolder(m.target);
          else if (m.type === 'new-folder') void createFolder(m.target, value);
        }}
      />
    </div>
  );
}
