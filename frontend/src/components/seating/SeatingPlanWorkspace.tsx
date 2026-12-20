import React, { useState } from 'react';
import {
  Sparkles,
  Lock,
  Unlock,
  ArrowLeftRight,
  Download,
  Printer,
  AlertTriangle,
  CheckCircle2,
  Search,
  Map as MapIcon,
} from 'lucide-react';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { useGuestStore } from '../../store/useGuestStore';
import { validateSeatingPlan } from '../../utils/seatingOptimizerEngine';
import type { UnifiedArrangeOptions } from '../../utils/unifiedArrangeEngine';

interface SeatingPlanWorkspaceProps {
  onUnifiedAutoArrange: (opts: UnifiedArrangeOptions) => void;
  onSeatNewGuests: () => void;
  onStatusToast: (msg: string) => void;
}

export const SeatingPlanWorkspace: React.FC<SeatingPlanWorkspaceProps> = ({
  onUnifiedAutoArrange,
  onSeatNewGuests,
  onStatusToast,
}) => {
  const { tables, chairs, updateChair, swapChairGuests, assignGuestToChair, setActiveTab } =
    useWorkspaceStore();
  const { guests, families, relationships, lastSeatingSummary } = useGuestStore();

  const [viewBy, setViewBy] = useState<'tables' | 'families'>('tables');
  const [search, setSearch] = useState('');
  const [swapSourceChairId, setSwapSourceChairId] = useState<string | null>(null);
  const [maxSeatsPerTable, setMaxSeatsPerTable] = useState(8);
  const [preferredShape, setPreferredShape] = useState<'auto' | 'round' | 'rectangle'>('auto');
  const [eldersNearby, setEldersNearby] = useState(true);
  const [stageFacingOnly, setStageFacingOnly] = useState(false);

  const handleMoveGuestToTable = (guestId: string, targetTableId: string) => {
    const emptyChair = chairs.find((c) => c.tableId === targetTableId && !c.assignedGuestId && !c.isLocked);
    if (!emptyChair) {
      onStatusToast('No empty unlocked chair on that table — swap with a guest or increase seats.');
      return;
    }
    assignGuestToChair(emptyChair.id, guestId);
    const tbl = tables.find((t) => t.id === targetTableId);
    onStatusToast(`Moved guest to ${tbl?.name ?? 'table'}`);
  };

  const guestMap = new Map(guests.map((g) => [g.id, g]));
  const familyMap = new Map(families.map((f) => [f.id, f.name]));
  const liveViolations = validateSeatingPlan(guests, relationships, tables, chairs);

  const assignedGuestIds = new Set(
    chairs.map((c) => c.assignedGuestId).filter((id): id is string => Boolean(id))
  );
  const unassignedGuests = guests.filter(
    (g) => g.rsvpStatus !== 'declined' && !assignedGuestIds.has(g.id)
  );

  const handleChairClick = (chairId: string) => {
    if (!swapSourceChairId) {
      setSwapSourceChairId(chairId);
      return;
    }
    if (swapSourceChairId === chairId) {
      setSwapSourceChairId(null);
      return;
    }
    swapChairGuests(swapSourceChairId, chairId);
    setSwapSourceChairId(null);
    onStatusToast('Swapped seat assignments');
  };

  const handleExportCSV = () => {
    const rows = ['Table,Chair,Guest,Family,VIP,Wheelchair,Locked'];
    for (const t of tables) {
      const tChairs = chairs.filter((c) => c.tableId === t.id);
      for (const c of tChairs) {
        const g = c.assignedGuestId ? guestMap.get(c.assignedGuestId) : null;
        rows.push(
          `"${t.name}","${c.label}","${g?.fullName ?? 'Empty'}","${
            g?.familyId ? familyMap.get(g.familyId) ?? '' : ''
          }",${g?.isVip ? 'Yes' : 'No'},${g?.needsWheelchair ? 'Yes' : 'No'},${
            c.isLocked ? 'Yes' : 'No'
          }`
        );
      }
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'shaadi_seating_assignments.csv';
    a.click();
    URL.revokeObjectURL(url);
    onStatusToast('Exported CSV seating assignments');
  };

  const handlePrintCards = () => {
    window.print();
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 min-h-0 overflow-hidden">
      {/* Top Action Bar */}
      <div className="bg-white border-b border-slate-200 px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex bg-slate-100 p-0.5 rounded-lg">
            <button
              onClick={() => setViewBy('tables')}
              className={`px-3 py-1 rounded-md text-xs font-medium ${
                viewBy === 'tables' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-600'
              }`}
            >
              By Table ({tables.length})
            </button>
            <button
              onClick={() => setViewBy('families')}
              className={`px-3 py-1 rounded-md text-xs font-medium ${
                viewBy === 'families' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-600'
              }`}
            >
              By Family ({families.length})
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg w-52"
              placeholder="Find guest or table..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {swapSourceChairId && (
            <span className="px-2.5 py-1 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-full text-xs font-medium flex items-center gap-1.5">
              <ArrowLeftRight className="w-3 h-3" />
              Click another chair to swap
              <button
                onClick={() => setSwapSourceChairId(null)}
                className="ml-1 underline text-[11px]"
              >
                Cancel
              </button>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
            <span>Max Seats/Table:</span>
            <select
              className="px-2 py-1 border border-slate-300 rounded bg-white text-xs"
              value={maxSeatsPerTable}
              onChange={(e) => setMaxSeatsPerTable(parseInt(e.target.value, 10))}
            >
              <option value={6}>6</option>
              <option value={8}>8</option>
              <option value={10}>10</option>
              <option value={12}>12</option>
            </select>
          </div>
          <select
            className="px-2 py-1 border border-slate-300 rounded bg-white text-xs text-slate-700"
            value={preferredShape}
            onChange={(e) => setPreferredShape(e.target.value as 'auto' | 'round' | 'rectangle')}
          >
            <option value="auto">Smart Shape</option>
            <option value="round">Round Tables</option>
            <option value="rectangle">Rect Tables</option>
          </select>
          <label className="flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={eldersNearby}
              onChange={(e) => setEldersNearby(e.target.checked)}
            />
            Elders nearby
          </label>
          <label className="flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer mr-1">
            <input
              type="checkbox"
              checked={stageFacingOnly}
              onChange={(e) => setStageFacingOnly(e.target.checked)}
            />
            Half-chairs
          </label>
          <button
            onClick={() =>
              onUnifiedAutoArrange({
                maxSeatsPerTable,
                preferredShape,
                keepEldersNearbyNotSameTable: eldersNearby,
                stageFacingOnly,
              })
            }
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium flex items-center gap-1.5 shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Auto Arrange
          </button>
          <button
            onClick={onSeatNewGuests}
            title="Seat newly added or unassigned guests without moving existing tables"
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            Seat New Guests
          </button>
          <button
            onClick={() => setActiveTab('layout')}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1"
            title="View tables on 2D Venue Canvas"
          >
            <MapIcon className="w-3.5 h-3.5" />
            2D Map
          </button>
          <button
            onClick={handleExportCSV}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            onClick={handlePrintCards}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Diagnostics & Score Banner */}
      <div className="px-6 pt-4 shrink-0">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex items-center justify-between">
            <div>
              <div className="text-[11px] text-slate-500">Seating Score</div>
              <div className="text-lg font-bold text-indigo-700">
                {lastSeatingSummary ? `${lastSeatingSummary.satisfactionScore}%` : 'Not Run Yet'}
              </div>
            </div>
            {liveViolations.length === 0 ? (
              <span className="flex items-center gap-1 text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" /> All Constraints Valid
              </span>
            ) : (
              <span className="flex items-center gap-1 text-xs text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full font-medium">
                <AlertTriangle className="w-3.5 h-3.5" /> {liveViolations.length} Issue(s)
              </span>
            )}
          </div>

          <div className="bg-white p-3.5 rounded-xl border border-slate-200">
            <div className="text-[11px] text-slate-500">Seated vs Unassigned</div>
            <div className="text-sm font-semibold text-slate-800 mt-0.5">
              {assignedGuestIds.size} Seated •{' '}
              <span className={unassignedGuests.length > 0 ? 'text-amber-600' : 'text-emerald-600'}>
                {unassignedGuests.length} Unassigned
              </span>
            </div>
          </div>

          <div className="bg-white p-3.5 rounded-xl border border-slate-200">
            <div className="text-[11px] text-slate-500">Diagnostics</div>
            <div className="text-xs text-slate-700 mt-0.5 truncate">
              {lastSeatingSummary?.diagnostics[0] ??
                liveViolations[0]?.message ??
                'Click Optimize Seating to assign guests automatically.'}
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-6xl mx-auto">
          {viewBy === 'tables' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {tables
                .filter(
                  (t) =>
                    !t.isHidden &&
                    (t.name.toLowerCase().includes(search.toLowerCase()) ||
                      chairs.some(
                        (c) =>
                          c.tableId === t.id &&
                          c.assignedGuestId &&
                          guestMap
                            .get(c.assignedGuestId)
                            ?.fullName.toLowerCase()
                            .includes(search.toLowerCase())
                      ))
                )
                .map((t) => {
                  const tChairs = chairs.filter((c) => c.tableId === t.id);
                  const occ = tChairs.filter((c) => c.assignedGuestId).length;
                  const famCounts = new Map<string, number>();
                  tChairs.forEach((c) => {
                    const g = c.assignedGuestId ? guestMap.get(c.assignedGuestId) : null;
                    if (g?.familyId) {
                      const fn = familyMap.get(g.familyId) ?? 'Other';
                      famCounts.set(fn, (famCounts.get(fn) ?? 0) + 1);
                    }
                  });
                  return (
                    <div
                      key={t.id}
                      className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col"
                    >
                      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-800">{t.name}</span>
                          <span className="text-[11px] font-medium text-slate-500">
                            {occ}/{t.capacity} seats
                          </span>
                        </div>
                        {famCounts.size > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {Array.from(famCounts.entries()).map(([fn, cnt]) => (
                              <span
                                key={fn}
                                className="px-1.5 py-0.5 bg-indigo-50 text-indigo-700 rounded text-[10px] font-medium"
                              >
                                {fn} ({cnt})
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="divide-y divide-slate-100 p-2 space-y-0.5">
                        {tChairs.map((c) => {
                          const g = c.assignedGuestId ? guestMap.get(c.assignedGuestId) : null;
                          const isSwapSrc = swapSourceChairId === c.id;
                          return (
                            <div
                              key={c.id}
                              onClick={() => handleChairClick(c.id)}
                              className={`px-2.5 py-1.5 rounded-lg flex items-center justify-between text-xs cursor-pointer transition-colors ${
                                isSwapSrc
                                  ? 'bg-indigo-100 border border-indigo-400'
                                  : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="font-medium text-slate-800 truncate">
                                  {g ? g.fullName : <span className="text-slate-400 italic">Empty Seat</span>}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {c.label}
                                  {g?.familyId ? ` • ${familyMap.get(g.familyId) ?? ''}` : ''}
                                </div>
                              </div>
                              <div
                                className="flex items-center gap-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {g && !c.isLocked && (
                                  <select
                                    className="px-1 py-0.5 text-[10px] border border-slate-200 rounded bg-white text-slate-600 max-w-[95px]"
                                    value={t.id}
                                    title="Move guest to another table"
                                    onChange={(e) => handleMoveGuestToTable(g.id, e.target.value)}
                                  >
                                    {tables
                                      .filter((tb) => !tb.isHidden)
                                      .map((tb) => (
                                        <option key={tb.id} value={tb.id}>
                                          {tb.name}
                                        </option>
                                      ))}
                                  </select>
                                )}
                                <button
                                  onClick={() => updateChair(c.id, { isLocked: !c.isLocked })}
                                  title={c.isLocked ? 'Unlock seat' : 'Lock seat'}
                                  className="p-1 rounded hover:bg-slate-200 text-slate-500"
                                >
                                  {c.isLocked ? (
                                    <Lock className="w-3 h-3 text-amber-600" />
                                  ) : (
                                    <Unlock className="w-3 h-3" />
                                  )}
                                </button>
                                {g && !c.isLocked && (
                                  <button
                                    onClick={() => assignGuestToChair(c.id, null)}
                                    title="Unassign guest"
                                    className="px-1.5 py-0.5 text-[10px] text-slate-400 hover:text-red-600"
                                  >
                                    ×
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {families.map((f) => {
                const members = guests.filter((g) => g.familyId === f.id);
                const assignedTbls = Array.from(
                  new Set(
                    members
                      .map((m) => {
                        const ch = chairs.find((c) => c.assignedGuestId === m.id);
                        return ch?.tableId ? tables.find((t) => t.id === ch.tableId)?.name : null;
                      })
                      .filter((x): x is string => Boolean(x))
                  )
                );
                return (
                  <div
                    key={f.id}
                    className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <div>
                        <span className="text-xs font-semibold text-slate-800">{f.name}</span>
                        {assignedTbls.length > 0 && (
                          <div className="text-[10px] text-indigo-600 font-medium mt-0.5">
                            Tables: {assignedTbls.join(', ')}
                          </div>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400 capitalize">{f.side} side</span>
                    </div>
                    {members.map((m) => {
                      const ch = chairs.find((c) => c.assignedGuestId === m.id);
                      const tbl = ch?.tableId ? tables.find((t) => t.id === ch.tableId) : null;
                      return (
                        <div key={m.id} className="flex items-center justify-between text-xs py-1">
                          <span className="text-slate-800">
                            {m.fullName}
                            {m.ageCategory === 'elderly' && (
                              <span className="ml-1.5 px-1.5 py-0.5 bg-amber-50 text-amber-700 rounded text-[10px]">
                                Elder
                              </span>
                            )}
                          </span>
                          <span className="text-slate-500 font-medium">
                            {tbl ? `${tbl.name} (${ch?.label})` : 'Unassigned'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
