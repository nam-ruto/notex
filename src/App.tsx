import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useNoteStore } from './store/useNoteStore';
import { Sidebar } from './components/sidebar/Sidebar';
import { EditorHeader } from './components/editor/EditorHeader';
import { Editor } from './components/editor/Editor';
import { Inspector } from './components/inspector/Inspector';
import { CommandPalette } from './components/modals/CommandPalette';
import { ShortcutsModal } from './components/modals/ShortcutsModal';
import { StatusBar } from './components/layout/StatusBar';
import { ToastContainer } from './components/layout/ToastContainer';

export function App() {
  const init = useNoteStore((s) => s.init);
  const isLoading = useNoteStore((s) => s.isLoading);
  const flushSave = useNoteStore((s) => s.flushSave);
  const checkExternalChanges = useNoteStore((s) => s.checkExternalChanges);
  const setCommandPaletteOpen = useNoteStore((s) => s.setCommandPaletteOpen);
  const commandPaletteOpen = useNoteStore((s) => s.commandPaletteOpen);
  const setShortcutsModalOpen = useNoteStore((s) => s.setShortcutsModalOpen);
  const shortcutsModalOpen = useNoteStore((s) => s.shortcutsModalOpen);
  const setEditorMode = useNoteStore((s) => s.setEditorMode);
  const editorMode = useNoteStore((s) => s.editorMode);
  const setSidebarOpen = useNoteStore((s) => s.setSidebarOpen);
  const sidebarOpen = useNoteStore((s) => s.sidebarOpen);
  const addToast = useNoteStore((s) => s.addToast);

  const [jumpTarget, setJumpTarget] = useState<{ index: number; nonce: number } | null>(null);

  useEffect(() => {
    void init();
  }, [init]);

  // Flush pending saves before closing tab & detect external file changes on focus
  useEffect(() => {
    const onFocus = () => {
      void checkExternalChanges();
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      const pending = useNoteStore.getState().pendingSave;
      if (pending) {
        void flushSave();
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('focus', onFocus);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [checkExternalChanges, flushSave]);

  // Listen to OS color scheme changes when theme is set to 'system'
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      const theme = useNoteStore.getState().theme;
      if (theme === 'system') {
        document.documentElement.classList.toggle('dark', mq.matches);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Option/Alt + ? (or Option/Alt + /) opens Keyboard Shortcuts modal
      // (Check e.code === 'Slash' because macOS Option+Shift+/ produces '¿')
      if (
        e.altKey &&
        !e.metaKey &&
        !e.ctrlKey &&
        (e.key === '?' || e.code === 'Slash')
      ) {
        e.preventDefault();
        setShortcutsModalOpen(!shortcutsModalOpen);
        return;
      }

      // Option/Alt + M toggles voice-to-text dictation
      // (Check e.code === 'KeyM' because macOS Option+M produces 'µ')
      if (e.altKey && !e.metaKey && !e.ctrlKey && e.code === 'KeyM') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('notex:toggle-speech'));
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      const key = e.key.toLowerCase();
      if (key === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if (key === 's') {
        e.preventDefault();
        void flushSave().then(() => addToast('Saved', 'success'));
      } else if (key === 'e') {
        e.preventDefault();
        setEditorMode(editorMode === 'rich' ? 'source' : 'rich');
      } else if (key === '\\') {
        e.preventDefault();
        setSidebarOpen(!sidebarOpen);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    commandPaletteOpen,
    shortcutsModalOpen,
    editorMode,
    sidebarOpen,
    setCommandPaletteOpen,
    setShortcutsModalOpen,
    setEditorMode,
    setSidebarOpen,
    flushSave,
    addToast,
  ]);

  if (isLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-bg text-fg-muted">
        <div className="flex items-center gap-2.5 text-sm">
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
          Loading Notex…
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full overflow-hidden bg-bg text-fg">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <EditorHeader />
        <main className="flex min-h-0 flex-1 overflow-hidden">
          <Editor jumpTarget={jumpTarget} />
          <Inspector
            onJumpToHeading={(index) => setJumpTarget({ index, nonce: Date.now() })}
          />
        </main>
        <StatusBar />
      </div>

      <CommandPalette />
      <ShortcutsModal />
      <ToastContainer />
    </div>
  );
}
