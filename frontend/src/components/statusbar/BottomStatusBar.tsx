import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { formatDimension } from '../../utils/units';
import { computeLayoutWarnings } from '../../utils/validation';

export const BottomStatusBar: React.FC = () => {
  const { venue, boundaries, tables, chairs, objects, zones, zoom, selectedIds } = useWorkspaceStore();

  const totalTables = tables.filter((t) => !t.isHidden).length;
  const totalChairs = chairs.filter((c) => !c.isHidden).length;
  const occupiedSeats = chairs.filter((c) => !c.isHidden && c.assignedGuestId !== null).length;
  const availableSeats = totalChairs - occupiedSeats;
  const warnings = computeLayoutWarnings(venue, tables, objects, boundaries);

  let selectedLabel = 'None';
  if (selectedIds.length === 1) {
    const id = selectedIds[0];
    const t = tables.find((x) => x.id === id);
    const c = chairs.find((x) => x.id === id);
    const o = objects.find((x) => x.id === id);
    const z = zones.find((x) => x.id === id);
    selectedLabel = t?.name ?? c?.label ?? o?.name ?? z?.name ?? id;
  } else if (selectedIds.length > 1) {
    selectedLabel = `${selectedIds.length} objects`;
  }

  return (
    <footer className="h-7 bg-slate-900 text-slate-300 px-3 flex items-center justify-between text-[11px] shrink-0 z-30">
      <div className="flex items-center gap-4">
        <span className="font-mono">Zoom: {Math.round(zoom * 100)}%</span>
        <span className="text-slate-600">|</span>
        <span>
          Venue: {formatDimension(venue.widthCm, venue.unit)} ×{' '}
          {formatDimension(venue.lengthCm, venue.unit)}
        </span>
        <span className="text-slate-600">|</span>
        <span className="truncate max-w-[180px]">Selected: {selectedLabel}</span>
      </div>

      <div className="flex items-center gap-4">
        <span>Tables: {totalTables}</span>
        <span>Chairs: {totalChairs}</span>
        <span>Guests: {occupiedSeats}</span>
        <span>Occupied: {occupiedSeats}</span>
        <span className="text-emerald-400 font-medium">Available: {availableSeats}</span>
        <span className="text-slate-600">|</span>
        {warnings.length > 0 ? (
          <span
            title={warnings.map((w) => w.message).join('\n')}
            className="flex items-center gap-1 text-amber-400 font-medium cursor-help"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            {warnings.length} warning{warnings.length > 1 ? 's' : ''}
          </span>
        ) : (
          <span className="flex items-center gap-1 text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Valid Layout
          </span>
        )}
      </div>
    </footer>
  );
};
