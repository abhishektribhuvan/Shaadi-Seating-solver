import { useCallback, useEffect, useState } from 'react';
import { TopToolbar } from './components/toolbar/TopToolbar';
import { LeftSidebar } from './components/sidebar/LeftSidebar';
import { VenueCanvas } from './components/canvas/VenueCanvas';
import { RightInspector } from './components/inspector/RightInspector';
import { BottomStatusBar } from './components/statusbar/BottomStatusBar';
import { GuestsWorkspace } from './components/guests/GuestsWorkspace';
import { SeatingPlanWorkspace } from './components/seating/SeatingPlanWorkspace';
import { HomeDashboard } from './components/home/HomeDashboard';
import { useWorkspaceStore } from './store/useWorkspaceStore';
import { useGuestStore } from './store/useGuestStore';
import { projectDataKey, useAuthStore } from './store/useAuthStore';
import { runLocalSeatingOptimizer } from './utils/seatingOptimizerEngine';
import {
  runUnifiedAutoArrangeAndSeat,
  type UnifiedArrangeOptions,
} from './utils/unifiedArrangeEngine';
import { apiClient, isCloudConfigured } from './api/client';

export function App() {
  const [toast, setToast] = useState<string | null>(null);

  const { user, activeProjectId, closeProject, touchProjectMeta } = useAuthStore();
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

  const saveCurrentProject = useCallback(() => {
    if (!user || !activeProjectId) return;
    const ws = useWorkspaceStore.getState();
    const gs = useGuestStore.getState();
    const payload = {
      workspace: {
        venue: ws.venue,
        boundaries: ws.boundaries,
        tables: ws.tables,
        chairs: ws.chairs,
        objects: ws.objects,
        zones: ws.zones,
        globalSettings: ws.globalSettings,
      },
      guestData: {
        families: gs.families,
        groups: gs.groups,
        guests: gs.guests,
        relationships: gs.relationships,
        lastSeatingSummary: gs.lastSeatingSummary,
      },
    };
    localStorage.setItem(projectDataKey(user.id, activeProjectId), JSON.stringify(payload));
    touchProjectMeta(activeProjectId, ws.venue.name);
    if (user.storageMode === 'cloud' && isCloudConfigured()) {
      apiClient.saveProjectSnapshot(activeProjectId, payload).catch(() => {});
    }
  }, [user, activeProjectId, touchProjectMeta]);

  const handleOpenProject = (projectId: string, template: 'default' | 'empty', name: string) => {
    if (!user) return;
    const ws = useWorkspaceStore.getState();
    const gs = useGuestStore.getState();

    const raw = localStorage.getItem(projectDataKey(user.id, projectId));
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed?.workspace?.venue) {
          ws.updateVenueConfig(parsed.workspace.venue);
          useWorkspaceStore.setState({
            venue: parsed.workspace.venue,
            boundaries: parsed.workspace.boundaries ?? [],
            tables: parsed.workspace.tables ?? [],
            chairs: parsed.workspace.chairs ?? [],
            objects: parsed.workspace.objects ?? [],
            zones: parsed.workspace.zones ?? [],
            globalSettings: parsed.workspace.globalSettings ?? ws.globalSettings,
            selectedIds: [],
            activeTab: 'layout',
          });
        }
        gs.loadGuestSnapshot(parsed?.guestData);
        return;
      } catch {
        // fallback to fresh template below
      }
    }

    if (template === 'empty') {
      ws.resetEmptyTemplate();
      ws.updateVenueConfig({ name });
      gs.loadGuestSnapshot();
    } else {
      ws.resetVenue();
      ws.updateVenueConfig({ name });
      gs.loadGuestSnapshot();
    }
    setActiveTab('layout');
  };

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
    saveCurrentProject();
    showToast(
      summary.feasible
        ? `Auto Arranged ${tables.length} tables & seated all guests (${summary.satisfactionScore}%)`
        : summary.diagnostics[0] || 'Check Seating Plan diagnostics'
    );
  };

  const handleSeatNewGuests = () => {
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
        incrementalMode: true,
        autoExpandTableSeats: true,
        keepEldersNearbyNotSameTable: true,
        stagePos,
      }
    );
    ws.applyOptimizedLayout(updatedTables, updatedChairs);
    gs.setLastSeatingSummary(summary);
    saveCurrentProject();
    showToast(`Seated remaining guests (${summary.changedAssignments} moved)`);
  };

  // Global keyboard shortcuts (when inside editor)
  useEffect(() => {
    if (!user || !activeProjectId) return;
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
        saveCurrentProject();
        showToast('Project & preferences saved');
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
  }, [user, activeProjectId, saveCurrentProject]);

  // Show Home / Login Dashboard when no project is open
  if (!user || !activeProjectId) {
    return <HomeDashboard onOpenProject={handleOpenProject} />;
  }

  return (
    <div className="w-screen h-screen flex flex-col overflow-hidden bg-slate-100 text-slate-900">
      <TopToolbar
        onStatusToast={showToast}
        onAutoArrange={() => handleUnifiedAutoArrange()}
        onSaveProject={saveCurrentProject}
        onBackHome={() => {
          saveCurrentProject();
          closeProject();
        }}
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
            onSeatNewGuests={handleSeatNewGuests}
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
