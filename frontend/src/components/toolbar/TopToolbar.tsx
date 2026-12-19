import React, { useState, useRef, useEffect } from 'react';
import {
  Undo2,
  Redo2,
  Save,
  LayoutGrid,
  Sparkles,
  Download,
  ZoomIn,
  ZoomOut,
  Grid3X3,
  Magnet,
  Ruler,
  ShieldAlert,
  Copy,
  Trash2,
  Lock,
  ChevronDown,
} from 'lucide-react';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';

interface TopToolbarProps {
  onStatusToast: (msg: string) => void;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({ onStatusToast }) => {
  const {
    venue,
    tables,
    chairs,
    objects,
    zones,
    zoom,
    showGrid,
    showRulers,
    showClearance,
    selectedIds,
    past,
    future,
    undo,
    redo,
    saveToLocal,
    resetVenue,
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
    saveToLocal();
    onStatusToast('Workspace saved locally');
  };

  const menus: Record<string, { label: string; action: () => void; shortcut?: string; disabled?: boolean }[]> = {
    File: [
      {
        label: 'Reset to Default Venue',
        action: () => {
          resetVenue();
          onStatusToast('Venue reset to default template');
          setOpenMenu(null);
        },
      },
      { label: 'Save Workspace', action: () => { handleSave(); setOpenMenu(null); }, shortcut: 'Ctrl+S' },
      { label: 'Export Layout JSON', action: handleExportJSON },
    ],
    Edit: [
      { label: 'Undo', action: () => { undo(); setOpenMenu(null); }, shortcut: 'Ctrl+Z', disabled: past.length === 0 },
      { label: 'Redo', action: () => { redo(); setOpenMenu(null); }, shortcut: 'Ctrl+Y', disabled: future.length === 0 },
      { label: 'Copy', action: () => { copySelected(); setOpenMenu(null); }, shortcut: 'Ctrl+C', disabled: selectedIds.length === 0 },
      { label: 'Paste', action: () => { pasteClipboard(); setOpenMenu(null); }, shortcut: 'Ctrl+V' },
      { label: 'Duplicate', action: () => { duplicateSelected(); setOpenMenu(null); }, shortcut: 'Ctrl+D', disabled: selectedIds.length === 0 },
      { label: 'Delete Selected', action: () => { deleteSelected(); setOpenMenu(null); }, shortcut: 'Del', disabled: selectedIds.length === 0 },
    ],
    View: [
      { label: `${showGrid ? '✓ ' : ''}Show Grid`, action: () => { toggleGrid(); setOpenMenu(null); } },
      { label: `${venue.snapToGrid ? '✓ ' : ''}Snap to Grid`, action: () => { toggleSnap(); setOpenMenu(null); } },
      { label: `${showRulers ? '✓ ' : ''}Show Rulers`, action: () => { toggleRulers(); setOpenMenu(null); } },
      { label: `${showClearance ? '✓ ' : ''}Show Clearance Rings`, action: () => { toggleClearance(); setOpenMenu(null); } },
      { label: 'Reset Viewport (100%)', action: () => { setZoom(1); setPan(80, 60); setOpenMenu(null); } },
    ],
    Arrange: [
      { label: 'Align Left', action: () => { alignSelected('left'); setOpenMenu(null); }, disabled: selectedIds.length < 2 },
      { label: 'Align Center (Horizontal)', action: () => { alignSelected('center'); setOpenMenu(null); }, disabled: selectedIds.length < 2 },
      { label: 'Align Right', action: () => { alignSelected('right'); setOpenMenu(null); }, disabled: selectedIds.length < 2 },
      { label: 'Align Top', action: () => { alignSelected('top'); setOpenMenu(null); }, disabled: selectedIds.length < 2 },
      { label: 'Align Middle (Vertical)', action: () => { alignSelected('middle'); setOpenMenu(null); }, disabled: selectedIds.length < 2 },
      { label: 'Align Bottom', action: () => { alignSelected('bottom'); setOpenMenu(null); }, disabled: selectedIds.length < 2 },
      { label: 'Distribute Horizontally', action: () => { distributeSelected('horizontal'); setOpenMenu(null); }, disabled: selectedIds.length < 3 },
      { label: 'Distribute Vertically', action: () => { distributeSelected('vertical'); setOpenMenu(null); }, disabled: selectedIds.length < 3 },
    ],
    Tools: [
      { label: 'Toggle Lock Selected', action: () => { toggleLockSelected(); setOpenMenu(null); }, disabled: selectedIds.length === 0 },
      { label: 'Clear Selection', action: () => { useWorkspaceStore.getState().clearSelection(); setOpenMenu(null); } },
    ],
    Settings: [
      { label: `Unit: Feet (${venue.unit === 'ft' ? 'Active' : 'Switch'})`, action: () => { setUnit('ft'); setOpenMenu(null); } },
      { label: `Unit: Metres (${venue.unit === 'm' ? 'Active' : 'Switch'})`, action: () => { setUnit('m'); setOpenMenu(null); } },
      { label: `Unit: Centimetres (${venue.unit === 'cm' ? 'Active' : 'Switch'})`, action: () => { setUnit('cm'); setOpenMenu(null); } },
    ],
  };

  return (
    <header className="bg-white border-b border-slate-200 flex flex-col shrink-0 z-30">
      {/* Row 1: App Title + Menu Bar */}
      <div className="h-8 px-3 flex items-center justify-between border-b border-slate-100 bg-slate-50/70">
        <div className="flex items-center gap-4" ref={menuRef}>
          <div className="flex items-center gap-2 font-semibold text-slate-800 text-xs tracking-tight">
            <span className="w-2.5 h-2.5 rounded-sm bg-indigo-600 inline-block" />
            <span>Shaadi Seating Solver</span>
          </div>

          <nav className="flex items-center gap-0.5">
            {Object.keys(menus).map((menuName) => (
              <div key={menuName} className="relative">
                <button
                  onClick={() => setOpenMenu(openMenu === menuName ? null : menuName)}
                  className={`px-2 py-1 text-xs rounded hover:bg-slate-200/70 flex items-center gap-0.5 transition-colors ${
                    openMenu === menuName ? 'bg-slate-200 text-slate-900 font-medium' : 'text-slate-600'
                  }`}
                >
                  {menuName}
                </button>
                {openMenu === menuName && (
                  <div className="absolute left-0 top-full mt-0.5 w-56 bg-white border border-slate-200 rounded-md shadow-lg py-1 z-50">
                    {menus[menuName].map((item) => (
                      <button
                        key={item.label}
                        disabled={item.disabled}
                        onClick={item.action}
                        className="w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-40 disabled:pointer-events-none text-slate-700"
                      >
                        <span>{item.label}</span>
                        {item.shortcut && <span className="text-[10px] text-slate-400 font-mono">{item.shortcut}</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </nav>
        </div>

        <div className="text-xs text-slate-500 font-medium truncate max-w-xs">
          {venue.name}
        </div>
      </div>

      {/* Row 2: Compact CAD Action Toolbar */}
      <div className="h-10 px-3 flex items-center justify-between gap-2 bg-white">
        <div className="flex items-center gap-1">
          <button
            onClick={undo}
            disabled={past.length === 0}
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-35 text-slate-700"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={redo}
            disabled={future.length === 0}
            title="Redo (Ctrl+Y)"
            className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-35 text-slate-700"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="h-5 w-px bg-slate-200 mx-1" />

          <button
            onClick={handleSave}
            title="Save Workspace (Ctrl+S)"
            className="px-2.5 py-1 rounded hover:bg-slate-100 text-slate-700 text-xs font-medium flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5 text-slate-600" />
            <span>Save</span>
          </button>

          <div className="h-5 w-px bg-slate-200 mx-1" />

          <button
            onClick={toggleGrid}
            title="Toggle Grid"
            className={`p-1.5 rounded text-xs flex items-center gap-1 ${
              showGrid ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-slate-100 text-slate-600'
            }`}
          >
            <Grid3X3 className="w-4 h-4" />
          </button>
          <button
            onClick={toggleSnap}
            title="Snap to Grid"
            className={`p-1.5 rounded text-xs flex items-center gap-1 ${
              venue.snapToGrid ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-slate-100 text-slate-600'
            }`}
          >
            <Magnet className="w-4 h-4" />
          </button>
          <button
            onClick={toggleRulers}
            title="Toggle Rulers"
            className={`p-1.5 rounded text-xs flex items-center gap-1 ${
              showRulers ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-slate-100 text-slate-600'
            }`}
          >
            <Ruler className="w-4 h-4" />
          </button>
          <button
            onClick={toggleClearance}
            title="Toggle Clearance Rings"
            className={`p-1.5 rounded text-xs flex items-center gap-1 ${
              showClearance ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-slate-100 text-slate-600'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
          </button>

          <div className="h-5 w-px bg-slate-200 mx-1" />

          <button
            onClick={duplicateSelected}
            disabled={selectedIds.length === 0}
            title="Duplicate Selected (Ctrl+D)"
            className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-35 text-slate-700"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            onClick={toggleLockSelected}
            disabled={selectedIds.length === 0}
            title="Lock / Unlock Selected"
            className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-35 text-slate-700"
          >
            <Lock className="w-4 h-4" />
          </button>
          <button
            onClick={deleteSelected}
            disabled={selectedIds.length === 0}
            title="Delete Selected (Del)"
            className="p-1.5 rounded hover:bg-red-50 hover:text-red-600 disabled:opacity-35 text-slate-700"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Center/Right: Zoom & Primary Engine Triggers */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-100 rounded px-1 py-0.5 gap-1">
            <button
              onClick={() => setZoom(zoom - 0.15)}
              title="Zoom Out"
              className="p-1 rounded hover:bg-white text-slate-600"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono w-12 text-center text-slate-700">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom(zoom + 0.15)}
              title="Zoom In"
              className="p-1 rounded hover:bg-white text-slate-600"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-5 w-px bg-slate-200" />

          <button
            onClick={() =>
              onStatusToast('Auto Arrange Engine will connect in Milestone 5 (C++ Arranger)')
            }
            className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-900 text-white text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Auto Arrange</span>
          </button>

          <button
            onClick={() =>
              onStatusToast('Guest Seating Optimizer will connect in Milestone 6 (C++ Optimizer)')
            }
            className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium flex items-center gap-1.5 transition-colors shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Generate Seating</span>
          </button>

          <button
            onClick={handleExportJSON}
            className="px-2.5 py-1.5 rounded border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>
        </div>
      </div>
    </header>
  );
};
