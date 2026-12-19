import { useEffect, useState } from 'react';
import { TopToolbar } from './components/toolbar/TopToolbar';
import { LeftSidebar } from './components/sidebar/LeftSidebar';
import { VenueCanvas } from './components/canvas/VenueCanvas';
import { RightInspector } from './components/inspector/RightInspector';
import { BottomStatusBar } from './components/statusbar/BottomStatusBar';
import { GuestsWorkspace } from './components/guests/GuestsWorkspace';
import { SeatingPlanWorkspace } from './components/seating/SeatingPlanWorkspace';
import { useWorkspaceStore } from './store/useWorkspaceStore';
import { useGuestStore } from './store/useGuestStore';
import {
  runUnifiedAutoArrangeAndSeat,
  type UnifiedArrangeOptions,
} from './utils/unifiedArrangeEngine';

export function App() {
  const [toast, setToast] = useState<string | null>(null);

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

  const handleUnifiedAutoArrange = (opts?: Partial<UnifiedArrangeOptions>) => {
    const ws = useWorkspaceStore.getState();
    const gs = useGuestStore.getState();
    const { tables, chairs, summary } = runUnifiedAutoArrangeAndSeat(
      ws.venue,
      ws.boundaries,
      ws.objects,
      ws.zones,
      ws.tables,
      gs.guests,
      gs.families,
      gs.relationships,
      {
        maxSeatsPerTable: opts?.maxSeatsPerTable ?? 8,
        preferredShape: opts?.preferredShape ?? 'auto',
        keepEldersNearbyNotSameTable: opts?.keepEldersNearbyNotSameTable ?? true,
        stageFacingOnly: opts?.stageFacingOnly ?? false,
      }
    );
    ws.applyOptimizedLayout(tables, chairs);
    gs.setLastSeatingSummary(summary);
    setActiveTab('seating');
    showToast(
      summary.feasible
        ? `Auto Arranged ${tables.length} tables & seated all guests (${summary.satisfactionScore}%)`
        : summary.diagnostics[0] || 'Check Seating Plan diagnostics'
    );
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
        onAutoArrange={() => handleUnifiedAutoArrange()}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {activeTab === 'layout' && (
          <>
            <LeftSidebar onOpenAutoArrange={() => handleUnifiedAutoArrange()} />
            <VenueCanvas />
            <RightInspector />
          </>
        )}
        {activeTab === 'guests' && (
          <GuestsWorkspace
            onStatusToast={showToast}
            onGenerateSeating={() => handleUnifiedAutoArrange()}
          />
        )}
        {activeTab === 'seating' && (
          <SeatingPlanWorkspace
            onUnifiedAutoArrange={(opts) => handleUnifiedAutoArrange(opts)}
            onStatusToast={showToast}
          />
        )}

        {toast && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-xs px-4 py-2 rounded-lg shadow-lg z-50 pointer-events-none">
            {toast}
          </div>
        )}
      </div>

      <BottomStatusBar />
    </div>
  );
}

export default App;
