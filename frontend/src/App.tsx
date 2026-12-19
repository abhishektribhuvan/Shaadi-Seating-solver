import { useEffect, useState } from 'react';
import { TopToolbar } from './components/toolbar/TopToolbar';
import { LeftSidebar } from './components/sidebar/LeftSidebar';
import { VenueCanvas } from './components/canvas/VenueCanvas';
import { RightInspector } from './components/inspector/RightInspector';
import { BottomStatusBar } from './components/statusbar/BottomStatusBar';
import { GuestsWorkspace } from './components/guests/GuestsWorkspace';
import { SeatingPlanWorkspace } from './components/seating/SeatingPlanWorkspace';
import { AutoArrangeModal } from './components/modals/AutoArrangeModal';
import { useWorkspaceStore } from './store/useWorkspaceStore';
import { useGuestStore } from './store/useGuestStore';
import { runLocalSeatingOptimizer } from './utils/seatingOptimizerEngine';

export function App() {
  const [toast, setToast] = useState<string | null>(null);
  const [showAutoArrange, setShowAutoArrange] = useState(false);

  const activeTab = useWorkspaceStore((s) => s.activeTab);
  const setActiveTab = useWorkspaceStore((s) => s.setActiveTab);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const handleGenerateSeating = (
    incremental = false,
    opts?: { autoExpandTableSeats?: boolean; keepEldersNearbyNotSameTable?: boolean }
  ) => {
    const ws = useWorkspaceStore.getState();
    const gs = useGuestStore.getState();
    const stage = ws.objects.find((o) => !o.isHidden && o.objectType === 'stage');
    const stagePos = stage ? { x: stage.xCm, y: stage.yCm } : { x: ws.venue.widthCm / 2, y: 120 };

    const { updatedTables, updatedChairs, summary } = runLocalSeatingOptimizer(
      gs.guests,
      gs.relationships,
      ws.tables,
      ws.chairs,
      {
        incrementalMode: incremental,
        autoExpandTableSeats: opts?.autoExpandTableSeats ?? true,
        keepEldersNearbyNotSameTable: opts?.keepEldersNearbyNotSameTable ?? true,
        stagePos,
      }
    );
    ws.applyOptimizedLayout(updatedTables, updatedChairs);
    gs.setLastSeatingSummary(summary);
    setActiveTab('seating');
    if (summary.feasible) {
      showToast(`Seating optimized! Score: ${summary.satisfactionScore}%`);
    } else {
      showToast(summary.diagnostics[0] || 'Constraint conflict detected — check Seating Plan');
    }
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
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
      <TopToolbar
        onStatusToast={showToast}
        onOpenAutoArrange={() => setShowAutoArrange(true)}
        onGenerateSeating={() => handleGenerateSeating(false)}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {activeTab === 'layout' && (
          <>
            <LeftSidebar onOpenAutoArrange={() => setShowAutoArrange(true)} />
            <VenueCanvas />
            <RightInspector />
          </>
        )}
        {activeTab === 'guests' && (
          <GuestsWorkspace
            onStatusToast={showToast}
            onGenerateSeating={() => handleGenerateSeating(false)}
          />
        )}
        {activeTab === 'seating' && (
          <SeatingPlanWorkspace
            onRunOptimize={(inc, opts) => handleGenerateSeating(inc, opts)}
            onStatusToast={showToast}
          />
        )}

        {toast && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-xs px-4 py-2 rounded-lg shadow-lg z-50 pointer-events-none">
            {toast}
          </div>
        )}
      </div>

      {showAutoArrange && (
        <AutoArrangeModal
          onClose={() => setShowAutoArrange(false)}
          onStatusToast={showToast}
        />
      )}

      <BottomStatusBar />
    </div>
  );
}

export default App;
