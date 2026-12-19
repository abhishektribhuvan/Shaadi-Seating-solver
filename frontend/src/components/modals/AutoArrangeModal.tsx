import React, { useState, useMemo } from 'react';
import { LayoutGrid, Check, X, Sparkles, Calculator } from 'lucide-react';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { useGuestStore } from '../../store/useGuestStore';
import {
  estimateTablesFromFamilies,
  runLocalAutoArrange,
  type ArrangeCandidate,
  type TableTypeSpec,
} from '../../utils/autoArrangeEngine';

interface AutoArrangeModalProps {
  onClose: () => void;
  onStatusToast: (msg: string) => void;
}

const TABLE_TYPE_OPTIONS: { id: string; label: string; spec: TableTypeSpec }[] = [
  { id: 'rnd_6', label: 'Round (6)', spec: { shape: 'round', capacity: 6, widthCm: 137.2, lengthCm: 137.2 } },
  { id: 'rnd_8', label: 'Round (8)', spec: { shape: 'round', capacity: 8, widthCm: 152.4, lengthCm: 152.4 } },
  { id: 'rnd_10', label: 'Round (10)', spec: { shape: 'round', capacity: 10, widthCm: 182.9, lengthCm: 182.9 } },
  { id: 'rect_8', label: 'Rect (8)', spec: { shape: 'rectangle', capacity: 8, widthCm: 243.8, lengthCm: 106.7 } },
  { id: 'rect_12', label: 'Rect (12)', spec: { shape: 'rectangle', capacity: 12, widthCm: 304.8, lengthCm: 106.7 } },
  { id: 'sq_4', label: 'Square (4)', spec: { shape: 'square', capacity: 4, widthCm: 106.7, lengthCm: 106.7 } },
  { id: 'oval_8', label: 'Oval (8)', spec: { shape: 'oval', capacity: 8, widthCm: 213.4, lengthCm: 121.9 } },
];

export const AutoArrangeModal: React.FC<AutoArrangeModalProps> = ({ onClose, onStatusToast }) => {
  const { venue, boundaries, objects, tables, zones, applyArrangedTables } = useWorkspaceStore();
  const { guests, families, relationships } = useGuestStore();

  const [selectedTypeIds, setSelectedTypeIds] = useState<string[]>(['rnd_8', 'rect_12']);
  const [requestedTables, setRequestedTables] = useState(0);
  const [targetGuests, setTargetGuests] = useState(Math.max(40, guests.length));
  const [spacingCm, setSpacingCm] = useState(91.4);
  const [walkwayCm, setWalkwayCm] = useState(152.4);
  const [zoneId, setZoneId] = useState<string>('');
  const [stageFacingOnly, setStageFacingOnly] = useState(false);
  const [autoAdjustSpacing, setAutoAdjustSpacing] = useState(true);
  const [prioritizeNearStage, setPrioritizeNearStage] = useState(true);
  const [candidates, setCandidates] = useState<ArrangeCandidate[] | null>(null);

  const selectedSpecs = useMemo(() => {
    const specs = TABLE_TYPE_OPTIONS.filter((o) => selectedTypeIds.includes(o.id)).map((o) => o.spec);
    return specs.length > 0 ? specs : [TABLE_TYPE_OPTIONS[1].spec];
  }, [selectedTypeIds]);

  const familyEstimate = useMemo(
    () => estimateTablesFromFamilies(guests, families, relationships, selectedSpecs),
    [guests, families, relationships, selectedSpecs]
  );

  const toggleType = (id: string) => {
    setSelectedTypeIds((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]
    );
  };

  const handleGenerate = () => {
    const primary = selectedSpecs[0];
    const results = runLocalAutoArrange(venue, boundaries, objects, tables, {
      shape: primary.shape,
      tableWidthCm: primary.widthCm,
      tableLengthCm: primary.lengthCm,
      capacityPerTable: primary.capacity,
      tableTypes: selectedSpecs,
      requestedTables,
      targetGuestCapacity: targetGuests,
      tableSpacingCm: spacingCm,
      walkwayWidthCm: walkwayCm,
      zoneId: zoneId || null,
      stageFacingOnly,
      autoAdjustSpacing,
      prioritizeNearStage,
    });
    setCandidates(results);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/45 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2">
            <LayoutGrid className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm font-semibold text-slate-800">
              Auto Arrange Tables (Stage-Priority & Multi-Type Engine)
            </h2>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-slate-200 text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Family Estimator Banner */}
          <div className="p-3 rounded-lg bg-indigo-50/80 border border-indigo-200 flex items-center justify-between gap-3">
            <div className="text-xs text-indigo-900">
              <div className="font-semibold flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 text-indigo-600" />
                Smart Family Estimate: {familyEstimate.recommendedTables} Tables Needed
              </div>
              <div className="text-[11px] text-indigo-700 mt-0.5">{familyEstimate.summary}</div>
            </div>
            <button
              onClick={() => {
                setRequestedTables(familyEstimate.recommendedTables);
                setTargetGuests(familyEstimate.totalActiveGuests);
              }}
              className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-medium shrink-0"
            >
              Use Estimate
            </button>
          </div>

          {/* Multi-Select Table Types */}
          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1.5">
              Select Table Types (pick one or mix multiple)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {TABLE_TYPE_OPTIONS.map((opt) => {
                const active = selectedTypeIds.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleType(opt.id)}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors ${
                      active
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] font-medium text-slate-600 block mb-1">Target Guests</label>
              <input
                type="number"
                min={0}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                value={targetGuests}
                onChange={(e) => setTargetGuests(Math.max(0, parseInt(e.target.value, 10) || 0))}
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-600 block mb-1">
                Exact Tables (0 = auto)
              </label>
              <input
                type="number"
                min={0}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                value={requestedTables}
                onChange={(e) => setRequestedTables(Math.max(0, parseInt(e.target.value, 10) || 0))}
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-600 block mb-1">Assign to Zone</label>
              <select
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                value={zoneId}
                onChange={(e) => setZoneId(e.target.value)}
              >
                <option value="">None</option>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-600 block mb-1">Table Spacing (cm)</label>
              <input
                type="number"
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                value={Math.round(spacingCm)}
                onChange={(e) => setSpacingCm(Math.max(40, parseFloat(e.target.value) || 90))}
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-600 block mb-1">Walkway Width (cm)</label>
              <input
                type="number"
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                value={Math.round(walkwayCm)}
                onChange={(e) => setWalkwayCm(Math.max(80, parseFloat(e.target.value) || 150))}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={prioritizeNearStage}
                onChange={(e) => setPrioritizeNearStage(e.target.checked)}
              />
              Prioritize tables near Main Stage
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={stageFacingOnly}
                onChange={(e) => setStageFacingOnly(e.target.checked)}
              />
              Stage-facing half chairs only
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={autoAdjustSpacing}
                onChange={(e) => setAutoAdjustSpacing(e.target.checked)}
              />
              Auto-adjust spacing & walkable area if tight
            </label>
          </div>

          <button
            onClick={handleGenerate}
            className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Generate & Compare Layout Alternatives
          </button>

          {candidates && (
            <div className="space-y-2 pt-2">
              <div className="text-xs font-semibold text-slate-700">
                Scored Alternatives ({candidates.length})
              </div>
              {candidates.map((c) => (
                <div
                  key={c.patternName}
                  className="p-3 rounded-lg border border-slate-200 hover:border-indigo-300 flex items-center justify-between gap-4 bg-slate-50/50"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-800">{c.patternName}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {c.tables.length} tables • {c.totalCapacity} seats • Score:{' '}
                      <span className="font-semibold text-indigo-700">
                        {Math.round(c.overallScore)}%
                      </span>{' '}
                      (Stage {Math.round(c.stageProximityScore)}%, Comfort {Math.round(c.comfortScore)}%, Spacing {Math.round(c.effectiveSpacingCm)}cm)
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      applyArrangedTables(c.tables);
                      onStatusToast(`Applied "${c.patternName}" (${c.tables.length} tables)`);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1 shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Apply
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
