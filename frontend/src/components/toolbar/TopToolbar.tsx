import React, { useState, useRef, useEffect } from 'react';
import {
  Undo2,
  Redo2,
  Save,
  Sparkles,
  Download,
  Users,
  Map,
  ClipboardList,
  PanelRight,
  ArrowLeft,
} from 'lucide-react';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { downloadFloorPlanPNG } from '../../utils/exportPng';

interface TopToolbarProps {
  onStatusToast: (msg: string) => void;
  onAutoArrange: () => void;
  onSaveProject: () => void;
  onBackHome: () => void;
  onOpenExport?: () => void;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  onStatusToast,
  onAutoArrange,
  onSaveProject,
  onBackHome,
  onOpenExport,
}) => {
  const {
    venue,
    tables,
    chairs,
    objects,
    zones,
    activeTab,
    inspectorOpen,
    showGrid,
    showRulers,
    showClearance,
    selectedIds,
    past,
    future,
    setActiveTab,
    toggleInspector,
    undo,
    redo,
    resetVenue,
    resetEmptyTemplate,
    setZoom,
    setPan,
    toggleGrid,
    toggleSnap,
    toggleRulers,
    toggleClearance,
    copySelected,
    pasteClipboard,
    duplicateSelected,
    deleteSelected,
    toggleLockSelected,
    alignSelected,
    distributeSelected,
    setUnit,
  } = useWorkspaceStore();

  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', handler);
    return () => window.removeEventListener('mousedown', handler);
  }, []);

  const handleExportJSON = () => {
    const data = JSON.stringify({ venue, zones, objects, tables, chairs }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${venue.name.replace(/\s+/g, '_').toLowerCase()}_layout.json`;
    a.click();
    URL.revokeObjectURL(url);
    onStatusToast('Exported venue layout JSON');
    setOpenMenu(null);
  };

  const handleSave = () => {
    onSaveProject();
    onStatusToast('Project & preferences saved');
  };

  const handleExportPNG = () => {
    if (downloadFloorPlanPNG(`${venue.name.replace(/\s+/g, '_').toLowerCase()}.png`)) {
      onStatusToast('Downloaded Floor Plan PNG');
    } else {
      onStatusToast('Switch to 1. Venue & Layout to export Floor Plan PNG');
    }
    setOpenMenu(null);
  };

  const menus: Record<
    string,
    { label: string; action: () => void; shortcut?: string; disabled?: boolean }[]
  > = {
    File: [
      {
        label: 'Save Project',
        action: () => {
          handleSave();
          setOpenMenu(null);
        },
        shortcut: 'Ctrl+S',
      },
      { label: 'Export Floor Plan PNG', action: handleExportPNG },
      { label: 'Export Layout JSON', action: handleExportJSON },
      {
        label: 'New Empty Template (Usable + VIP)',
        action: () => {
          resetEmptyTemplate();
          onStatusToast('Loaded empty venue template with Usable & VIP areas');
          setOpenMenu(null);
        },
      },
      {
        label: 'Reset to Default Venue',
        action: () => {
          resetVenue();
          onStatusToast('Venue reset to default template');
          setOpenMenu(null);
        },
      },
    ],
    Edit: [
      {
        label: 'Undo',
        action: () => {
          undo();
          setOpenMenu(null);
        },
        shortcut: 'Ctrl+Z',
        disabled: past.length === 0,
      },
      {
        label: 'Redo',
        action: () => {
          redo();
          setOpenMenu(null);
        },
        shortcut: 'Ctrl+Y',
        disabled: future.length === 0,
      },
      {
        label: 'Copy',
        action: () => {
          copySelected();
          setOpenMenu(null);
        },
        shortcut: 'Ctrl+C',
        disabled: selectedIds.length === 0,
      },
      {
        label: 'Paste',
        action: () => {
          pasteClipboard();
          setOpenMenu(null);
        },
        shortcut: 'Ctrl+V',
      },
      {
        label: 'Duplicate',
        action: () => {
          duplicateSelected();
          setOpenMenu(null);
        },
        shortcut: 'Ctrl+D',
        disabled: selectedIds.length === 0,
      },
      {
        label: 'Delete Selected',
        action: () => {
          deleteSelected();
          setOpenMenu(null);
        },
        shortcut: 'Del',
        disabled: selectedIds.length === 0,
      },
    ],
    View: [
      {
        label: `${showGrid ? '✓ ' : ''}Show Grid`,
        action: () => {
          toggleGrid();
          setOpenMenu(null);
        },
      },
      {
        label: `${venue.snapToGrid ? '✓ ' : ''}Snap to Grid`,
        action: () => {
          toggleSnap();
          setOpenMenu(null);
        },
      },
      {
        label: `${showRulers ? '✓ ' : ''}Show Rulers`,
        action: () => {
          toggleRulers();
          setOpenMenu(null);
        },
      },
      {
        label: `${showClearance ? '✓ ' : ''}Show Clearance Rings`,
        action: () => {
          toggleClearance();
          setOpenMenu(null);
        },
      },
      {
        label: 'Reset Viewport (100%)',
        action: () => {
          setZoom(1);
          setPan(80, 60);
          setOpenMenu(null);
        },
      },
      {
        label: `Unit: Feet (${venue.unit === 'ft' ? 'Active' : 'Switch'})`,
        action: () => {
          setUnit('ft');
          setOpenMenu(null);
        },
      },
      {
        label: `Unit: Metres (${venue.unit === 'm' ? 'Active' : 'Switch'})`,
        action: () => {
          setUnit('m');
          setOpenMenu(null);
        },
      },
      {
        label: `Unit: Centimetres (${venue.unit === 'cm' ? 'Active' : 'Switch'})`,
        action: () => {
          setUnit('cm');
          setOpenMenu(null);
        },
      },
    ],
    Arrange: [
      {
        label: 'Align Left',
        action: () => {
          alignSelected('left');
          setOpenMenu(null);
        },
        disabled: selectedIds.length < 2,
      },
      {
        label: 'Align Center',
        action: () => {
          alignSelected('center');
          setOpenMenu(null);
        },
        disabled: selectedIds.length < 2,
      },
      {
        label: 'Align Right',
        action: () => {
          alignSelected('right');
          setOpenMenu(null);
        },
        disabled: selectedIds.length < 2,
      },
      {
        label: 'Distribute Horizontally',
        action: () => {
          distributeSelected('horizontal');
          setOpenMenu(null);
        },
        disabled: selectedIds.length < 3,
      },
      {
        label: 'Distribute Vertically',
        action: () => {
          distributeSelected('vertical');
          setOpenMenu(null);
        },
        disabled: selectedIds.length < 3,
      },
      {
        label: 'Toggle Lock Selected',
        action: () => {
          toggleLockSelected();
          setOpenMenu(null);
        },
        disabled: selectedIds.length === 0,
      },
    ],
  };

  return (
    <header className="h-12 bg-white border-b border-slate-200 px-3 flex items-center justify-between gap-3 shrink-0 z-30">
      {/* Left: Back to Projects + Brand + Compact Menus */}
      <div className="flex items-center gap-2.5" ref={menuRef}>
        <button
          onClick={onBackHome}
          title="Back to Projects Dashboard"
          className="px-2 py-1 rounded-md hover:bg-slate-100 text-slate-600 text-xs font-medium flex items-center gap-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Projects</span>
        </button>
        <div className="h-5 w-px bg-slate-200" />
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
            SS
          </div>
          <div className="hidden xl:block">
            <div className="text-xs font-semibold text-slate-800 leading-tight truncate max-w-[150px]">
              {venue.name}
            </div>
          </div>
        </div>

        <div className="h-5 w-px bg-slate-200" />

        <nav className="flex items-center gap-0.5">
          {Object.keys(menus).map((menuName) => (
            <div key={menuName} className="relative">
              <button
                onClick={() => setOpenMenu(openMenu === menuName ? null : menuName)}
                className={`px-2 py-1 text-xs rounded-md hover:bg-slate-100 transition-colors ${
                  openMenu === menuName
                    ? 'bg-slate-100 text-slate-900 font-medium'
                    : 'text-slate-600'
                }`}
              >
                {menuName}
              </button>
              {openMenu === menuName && (
                <div className="absolute left-0 top-full mt-1 w-56 bg-white border border-slate-200 rounded-lg shadow-xl py-1 z-50">
                  {menus[menuName].map((item) => (
                    <button
                      key={item.label}
                      disabled={item.disabled}
                      onClick={item.action}
                      className="w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-40 disabled:pointer-events-none text-slate-700"
                    >
                      <span>{item.label}</span>
                      {item.shortcut && (
                        <span className="text-[10px] text-slate-400 font-mono">{item.shortcut}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
      </div>

      {/* Center: 3-Step Friendly Workflow Tabs */}
      <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200/70">
        <button
          onClick={() => setActiveTab('layout')}
          className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all ${
            activeTab === 'layout'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Map className="w-3.5 h-3.5 text-indigo-600" />
          <span>1. Venue & Layout</span>
        </button>
        <button
          onClick={() => setActiveTab('guests')}
          className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all ${
            activeTab === 'guests'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="w-3.5 h-3.5 text-indigo-600" />
          <span>2. Guests & Rules</span>
        </button>
        <button
          onClick={() => setActiveTab('seating')}
          className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all ${
            activeTab === 'seating'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ClipboardList className="w-3.5 h-3.5 text-indigo-600" />
          <span>3. Auto Arrange & Seating</span>
        </button>
      </div>

      {/* Right: Quick Undo/Redo + Single Unified Auto Arrange CTA */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={undo}
          disabled={past.length === 0}
          title="Undo (Ctrl+Z)"
          className="p-1.5 rounded-md hover:bg-slate-100 disabled:opacity-35 text-slate-600"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          onClick={redo}
          disabled={future.length === 0}
          title="Redo (Ctrl+Y)"
          className="p-1.5 rounded-md hover:bg-slate-100 disabled:opacity-35 text-slate-600"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <div className="h-5 w-px bg-slate-200 mx-0.5" />

        <button
          onClick={onAutoArrange}
          className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium flex items-center gap-1.5 transition-colors shadow-xs"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Auto Arrange</span>
        </button>

        <button
          onClick={handleSave}
          title="Save (Ctrl+S)"
          className="p-1.5 rounded-md hover:bg-slate-100 text-slate-600"
        >
          <Save className="w-4 h-4" />
        </button>

        <button
          onClick={onOpenExport ?? handleExportJSON}
          title="Export"
          className="p-1.5 rounded-md hover:bg-slate-100 text-slate-600"
        >
          <Download className="w-4 h-4" />
        </button>

        {activeTab === 'layout' && (
          <button
            onClick={toggleInspector}
            title={inspectorOpen ? 'Hide Properties' : 'Show Properties'}
            className={`p-1.5 rounded-md transition-colors ${
              inspectorOpen
                ? 'bg-indigo-50 text-indigo-700'
                : 'hover:bg-slate-100 text-slate-600'
            }`}
          >
            <PanelRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </header>
  );
};
