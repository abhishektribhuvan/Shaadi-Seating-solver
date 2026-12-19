import { useEffect, useState } from 'react';
import { TopToolbar } from './components/toolbar/TopToolbar';
import { LeftSidebar } from './components/sidebar/LeftSidebar';
import { VenueCanvas } from './components/canvas/VenueCanvas';
import { RightInspector } from './components/inspector/RightInspector';
import { BottomStatusBar } from './components/statusbar/BottomStatusBar';
import { useWorkspaceStore } from './store/useWorkspaceStore';

export function App() {
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      const store = useWorkspaceStore.getState();

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        store.redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        store.saveToLocal();
        showToast('Workspace saved locally');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        store.copySelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        store.pasteClipboard();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        store.duplicateSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        store.deleteSelected();
      } else if (e.key === 'Escape') {
        store.clearSelection();
        store.setToolMode('select');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="w-screen h-screen flex flex-col overflow-hidden bg-slate-100 text-slate-900">
      <TopToolbar onStatusToast={showToast} />

      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        <LeftSidebar onStatusToast={showToast} />
        <VenueCanvas />
        <RightInspector />

        {toast && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-xs px-3.5 py-2 rounded-md shadow-lg z-50 pointer-events-none">
            {toast}
          </div>
        )}
      </div>

      <BottomStatusBar />
    </div>
  );
}

export default App;
