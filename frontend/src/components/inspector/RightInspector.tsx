import React, { useState } from 'react';
import {
  AlignLeft,
  AlignCenterHorizontal,
  AlignRight,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Trash2,
  Copy,
} from 'lucide-react';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { useGuestStore } from '../../store/useGuestStore';
import { cmToUnit, unitToCm } from '../../utils/units';
import type { BoundaryType, ChairType, TableShape, UnitType } from '../../types/domain';

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex flex-col gap-1">
    <label className="text-[11px] font-medium text-slate-500">{label}</label>
    {children}
  </div>
);

export const RightInspector: React.FC = () => {
  const {
    venue,
    boundaries,
    tables,
    chairs,
    objects,
    zones,
    selectedIds,
    inspectorOpen,
    globalSettings,
    setUnit,
    updateVenueConfig,
    updateGlobalSettings,
    updateBoundary,
    updateTable,
    updateSelectedTables,
    saveTableAsPreset,
    resetTableChairs,
    updateChair,
    assignGuestToChair,
    updateVenueObject,
    updateZone,
    toggleLockSelected,
    toggleHideSelected,
    deleteSelected,
    duplicateSelected,
    alignSelected,
    distributeSelected,
  } = useWorkspaceStore();

  const [presetName, setPresetName] = useState('');
  const [overwriteCustom, setOverwriteCustom] = useState(false);

  const unit = venue.unit;
  const toDisp = (cm: number) => Number(cmToUnit(cm, unit).toFixed(2));
  const fromDisp = (val: number) => unitToCm(Number.isFinite(val) ? val : 0, unit);

  const selectedBoundaries = boundaries.filter((b) => selectedIds.includes(b.id));
  const selectedTables = tables.filter((t) => selectedIds.includes(t.id));
  const selectedChairs = chairs.filter((c) => selectedIds.includes(c.id));
  const selectedObjects = objects.filter((o) => selectedIds.includes(o.id));
  const selectedZones = zones.filter((z) => selectedIds.includes(z.id));

  const inputCls =
    'w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-indigo-500 text-slate-800';

  if (!inspectorOpen) return null;

  // 1. No selection -> Venue & Global Settings
  if (selectedIds.length === 0) {
    return (
      <aside className="w-72 bg-white border-l border-slate-200 flex flex-col shrink-0 overflow-y-auto z-20">
        <div className="px-3 py-2 border-b border-slate-200 bg-slate-50/60">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Venue & Global Properties
          </span>
        </div>

        <div className="p-3 space-y-4">
          <Field label="Event / Venue Name">
            <input
              className={inputCls}
              value={venue.name}
              onChange={(e) => updateVenueConfig({ name: e.target.value })}
            />
          </Field>

          <Field label="Measurement Unit">
            <select
              className={inputCls}
              value={venue.unit}
              onChange={(e) => setUnit(e.target.value as UnitType)}
            >
              <option value="ft">Feet (ft)</option>
              <option value="m">Metres (m)</option>
              <option value="cm">Centimetres (cm)</option>
            </select>
          </Field>

          <div className="grid grid-cols-2 gap-2">
            <Field label={`Width (${unit})`}>
              <input
                type="number"
                step="0.5"
                className={inputCls}
                value={toDisp(venue.widthCm)}
                onChange={(e) =>
                  updateVenueConfig({ widthCm: Math.max(200, fromDisp(parseFloat(e.target.value))) })
                }
              />
            </Field>
            <Field label={`Length (${unit})`}>
              <input
                type="number"
                step="0.5"
                className={inputCls}
                value={toDisp(venue.lengthCm)}
                onChange={(e) =>
                  updateVenueConfig({ lengthCm: Math.max(200, fromDisp(parseFloat(e.target.value))) })
                }
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-2 items-end">
            <Field label={`Grid Step (${unit})`}>
              <input
                type="number"
                step="0.5"
                className={inputCls}
                value={toDisp(venue.gridSpacingCm)}
                onChange={(e) =>
                  updateVenueConfig({
                    gridSpacingCm: Math.max(10, fromDisp(parseFloat(e.target.value))),
                  })
                }
              />
            </Field>
            <label className="flex items-center gap-2 text-xs text-slate-700 pb-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={venue.snapToGrid}
                onChange={(e) => updateVenueConfig({ snapToGrid: e.target.checked })}
              />
              Snap to Grid
            </label>
          </div>

          <div className="border-t border-slate-200 pt-3 space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Global Defaults
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label={`Table Clearance (${unit})`}>
                <input
                  type="number"
                  step="0.5"
                  className={inputCls}
                  value={toDisp(globalSettings.defaultTableSpacingCm)}
                  onChange={(e) =>
                    updateGlobalSettings({
                      defaultTableSpacingCm: Math.max(30, fromDisp(parseFloat(e.target.value))),
                    })
                  }
                />
              </Field>
              <Field label={`Walkway (${unit})`}>
                <input
                  type="number"
                  step="0.5"
                  className={inputCls}
                  value={toDisp(globalSettings.defaultWalkwayWidthCm)}
                  onChange={(e) =>
                    updateGlobalSettings({
                      defaultWalkwayWidthCm: Math.max(60, fromDisp(parseFloat(e.target.value))),
                    })
                  }
                />
              </Field>
            </div>
          </div>
        </div>
      </aside>
    );
  }

  // 2. Multi-selection
  if (selectedIds.length > 1) {
    return (
      <aside className="w-72 bg-white border-l border-slate-200 flex flex-col shrink-0 overflow-y-auto z-20">
        <div className="px-3 py-2 border-b border-slate-200 bg-slate-50/60 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Multi-Selection ({selectedIds.length})
          </span>
        </div>

        <div className="p-3 space-y-4">
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-slate-500">Align</div>
            <div className="grid grid-cols-6 gap-1">
              <button onClick={() => alignSelected('left')} title="Align Left" className="p-1.5 border rounded hover:bg-slate-50 flex justify-center"><AlignLeft className="w-3.5 h-3.5" /></button>
              <button onClick={() => alignSelected('center')} title="Align Center" className="p-1.5 border rounded hover:bg-slate-50 flex justify-center"><AlignCenterHorizontal className="w-3.5 h-3.5" /></button>
              <button onClick={() => alignSelected('right')} title="Align Right" className="p-1.5 border rounded hover:bg-slate-50 flex justify-center"><AlignRight className="w-3.5 h-3.5" /></button>
              <button onClick={() => alignSelected('top')} title="Align Top" className="p-1.5 border rounded hover:bg-slate-50 flex justify-center"><AlignStartVertical className="w-3.5 h-3.5" /></button>
              <button onClick={() => alignSelected('middle')} title="Align Middle" className="p-1.5 border rounded hover:bg-slate-50 flex justify-center"><AlignCenterVertical className="w-3.5 h-3.5" /></button>
              <button onClick={() => alignSelected('bottom')} title="Align Bottom" className="p-1.5 border rounded hover:bg-slate-50 flex justify-center"><AlignEndVertical className="w-3.5 h-3.5" /></button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => distributeSelected('horizontal')}
              disabled={selectedTables.length < 3}
              className="px-2 py-1.5 border rounded text-xs hover:bg-slate-50 disabled:opacity-40"
            >
              Distribute Horiz.
            </button>
            <button
              onClick={() => distributeSelected('vertical')}
              disabled={selectedTables.length < 3}
              className="px-2 py-1.5 border rounded text-xs hover:bg-slate-50 disabled:opacity-40"
            >
              Distribute Vert.
            </button>
          </div>

          {selectedTables.length > 0 && (
            <div className="border-t border-slate-200 pt-3 space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Shared Table Settings ({selectedTables.length})
              </div>
              <Field label="Set Capacity (all selected)">
                <input
                  type="number"
                  min={2}
                  max={24}
                  className={inputCls}
                  defaultValue={selectedTables[0].capacity}
                  onBlur={(e) =>
                    updateSelectedTables({ capacity: Math.max(1, parseInt(e.target.value, 10) || 8) })
                  }
                />
              </Field>
              <Field label="Table Colour">
                <input
                  type="color"
                  className="w-full h-7 p-0.5 border border-slate-300 rounded cursor-pointer"
                  value={selectedTables[0].color}
                  onChange={(e) => updateSelectedTables({ color: e.target.value })}
                />
              </Field>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(selectedTables[0].stageFacingOnly)}
                  onChange={(e) => updateSelectedTables({ stageFacingOnly: e.target.checked })}
                />
                Stage-Facing Half Chairs Only
              </label>
            </div>
          )}

          <div className="border-t border-slate-200 pt-3 grid grid-cols-2 gap-1.5">
            <button onClick={toggleLockSelected} className="px-2 py-1.5 border rounded text-xs hover:bg-slate-50 flex items-center justify-center gap-1">
              <Lock className="w-3.5 h-3.5" /> Lock/Unlock
            </button>
            <button onClick={duplicateSelected} className="px-2 py-1.5 border rounded text-xs hover:bg-slate-50 flex items-center justify-center gap-1">
              <Copy className="w-3.5 h-3.5" /> Duplicate
            </button>
            <button onClick={deleteSelected} className="col-span-2 px-2 py-1.5 border border-red-200 text-red-600 rounded text-xs hover:bg-red-50 flex items-center justify-center gap-1">
              <Trash2 className="w-3.5 h-3.5" /> Delete Selected
            </button>
          </div>
        </div>
      </aside>
    );
  }

  // 3. Single Table
  if (selectedTables.length === 1) {
    const t = selectedTables[0];
    return (
      <aside className="w-72 bg-white border-l border-slate-200 flex flex-col shrink-0 overflow-y-auto z-20">
        <div className="px-3 py-2 border-b border-slate-200 bg-slate-50/60 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Table Properties
          </span>
          <div className="flex items-center gap-1">
            <button onClick={toggleLockSelected} title="Toggle Lock" className="p-1 rounded hover:bg-slate-200">
              {t.isLocked ? <Lock className="w-3.5 h-3.5 text-amber-600" /> : <Unlock className="w-3.5 h-3.5 text-slate-500" />}
            </button>
            <button onClick={toggleHideSelected} title="Toggle Hide" className="p-1 rounded hover:bg-slate-200">
              {t.isHidden ? <EyeOff className="w-3.5 h-3.5 text-slate-400" /> : <Eye className="w-3.5 h-3.5 text-slate-500" />}
            </button>
          </div>
        </div>

        <div className="p-3 space-y-3">
          <Field label="Table Name">
            <input
              className={inputCls}
              value={t.name}
              onChange={(e) => updateTable(t.id, { name: e.target.value }, false)}
            />
          </Field>

          <div className="grid grid-cols-2 gap-2">
            <Field label="Shape">
              <select
                className={inputCls}
                value={t.shape}
                onChange={(e) => updateTable(t.id, { shape: e.target.value as TableShape })}
              >
                <option value="round">Round</option>
                <option value="square">Square</option>
                <option value="rectangle">Rectangle</option>
                <option value="oval">Oval</option>
              </select>
            </Field>
            <Field label="Seats (Capacity)">
              <input
                type="number"
                min={1}
                max={24}
                className={inputCls}
                value={t.capacity}
                onChange={(e) =>
                  updateTable(t.id, { capacity: Math.max(1, parseInt(e.target.value, 10) || 1) })
                }
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Field label={`${t.shape === 'round' ? 'Diameter' : 'Width'} (${unit})`}>
              <input
                type="number"
                step="0.25"
                className={inputCls}
                value={toDisp(t.widthCm)}
                onChange={(e) => {
                  const v = Math.max(50, fromDisp(parseFloat(e.target.value)));
                  updateTable(t.id, t.shape === 'round' ? { widthCm: v, lengthCm: v } : { widthCm: v });
                }}
              />
            </Field>
            {t.shape !== 'round' && (
              <Field label={`Length (${unit})`}>
                <input
                  type="number"
                  step="0.25"
                  className={inputCls}
                  value={toDisp(t.lengthCm)}
                  onChange={(e) =>
                    updateTable(t.id, { lengthCm: Math.max(50, fromDisp(parseFloat(e.target.value))) })
                  }
                />
              </Field>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Field label={`X (${unit})`}>
              <input
                type="number"
                step="0.5"
                className={inputCls}
                value={toDisp(t.xCm)}
                onChange={(e) => updateTable(t.id, { xCm: fromDisp(parseFloat(e.target.value)) })}
              />
            </Field>
            <Field label={`Y (${unit})`}>
              <input
                type="number"
                step="0.5"
                className={inputCls}
                value={toDisp(t.yCm)}
                onChange={(e) => updateTable(t.id, { yCm: fromDisp(parseFloat(e.target.value)) })}
              />
            </Field>
            <Field label="Rot (°)">
              <input
                type="number"
                step="15"
                className={inputCls}
                value={t.rotationDeg}
                onChange={(e) =>
                  updateTable(t.id, { rotationDeg: parseFloat(e.target.value) || 0 })
                }
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Field label={`Chair Spacing (${unit})`}>
              <input
                type="number"
                step="0.2"
                className={inputCls}
                value={toDisp(t.chairSpacingCm)}
                onChange={(e) =>
                  updateTable(t.id, { chairSpacingCm: Math.max(5, fromDisp(parseFloat(e.target.value))) }, true)
                }
              />
            </Field>
            <Field label={`Clearance (${unit})`}>
              <input
                type="number"
                step="0.5"
                className={inputCls}
                value={toDisp(t.minClearanceCm)}
                onChange={(e) =>
                  updateTable(t.id, { minClearanceCm: Math.max(0, fromDisp(parseFloat(e.target.value))) }, false)
                }
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Field label="Style">
              <select
                className={inputCls}
                value={t.styleName}
                onChange={(e) =>
                  updateTable(t.id, { styleName: e.target.value as 'classic' | 'modern' | 'rustic' | 'royal' }, false)
                }
              >
                <option value="classic">Classic</option>
                <option value="modern">Modern</option>
                <option value="rustic">Rustic</option>
                <option value="royal">Royal</option>
              </select>
            </Field>
            <Field label="Colour">
              <input
                type="color"
                className="w-full h-7 p-0.5 border border-slate-300 rounded cursor-pointer"
                value={t.color}
                onChange={(e) => updateTable(t.id, { color: e.target.value }, false)}
              />
            </Field>
          </div>

          <Field label="Seating Zone">
            <select
              className={inputCls}
              value={t.zoneId ?? ''}
              onChange={(e) =>
                updateTable(t.id, { zoneId: e.target.value || null }, false)
              }
            >
              <option value="">Unassigned</option>
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>
          </Field>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={t.isAccessible}
              onChange={(e) => updateTable(t.id, { isAccessible: e.target.checked }, false)}
            />
            Wheelchair / Elderly Accessible
          </label>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(t.stageFacingOnly)}
              onChange={(e) => updateTable(t.id, { stageFacingOnly: e.target.checked }, true)}
            />
            Stage-Facing Half Chairs Only
          </label>

          <button
            onClick={() => resetTableChairs(t.id)}
            className="w-full py-1.5 px-2 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded text-xs font-medium"
          >
            Reset Chairs to Table Perimeter
          </button>

          {/* Assigned Families & Guests */}
          {(() => {
            const gs = useGuestStore.getState();
            const gMap = new Map(gs.guests.map((g) => [g.id, g]));
            const fMap = new Map(gs.families.map((f) => [f.id, f.name]));
            const tChairs = chairs.filter((c) => c.tableId === t.id);
            const seated = tChairs
              .map((c) => (c.assignedGuestId ? { chair: c, guest: gMap.get(c.assignedGuestId) } : null))
              .filter((x): x is { chair: typeof tChairs[number]; guest: NonNullable<ReturnType<typeof gMap.get>> } => Boolean(x?.guest));
            const famNames = Array.from(
              new Set(seated.map((s) => (s.guest.familyId ? fMap.get(s.guest.familyId) : null)).filter(Boolean))
            );
            return (
              <div className="pt-2 border-t border-slate-200 space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-600">
                  Assigned Guests ({seated.length}/{t.capacity})
                </div>
                {famNames.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {famNames.map((fn) => (
                      <span key={fn} className="px-1.5 py-0.5 bg-indigo-50 text-indigo-700 rounded text-[10px] font-medium">
                        {fn}
                      </span>
                    ))}
                  </div>
                )}
                {seated.length === 0 ? (
                  <div className="text-[11px] text-slate-400 italic">No guests assigned yet</div>
                ) : (
                  <div className="max-h-32 overflow-y-auto space-y-1 text-[11px]">
                    {seated.map(({ chair, guest }) => (
                      <div key={chair.id} className="flex justify-between text-slate-700 bg-slate-50 px-2 py-1 rounded">
                        <span className="truncate">{guest.fullName}</span>
                        <span className="text-slate-400 ml-2 shrink-0">{chair.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Save as Custom Preset */}
          <div className="pt-2 border-t border-slate-200 space-y-1.5">
            <div className="text-[11px] font-medium text-slate-500">Save as Table Preset</div>
            <div className="flex gap-1">
              <input
                className={inputCls}
                placeholder="Preset name..."
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
              />
              <button
                onClick={() => {
                  saveTableAsPreset(t.id, presetName || `${t.name} Preset`);
                  setPresetName('');
                }}
                className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-medium shrink-0"
              >
                Save
              </button>
            </div>
          </div>

          {/* Shared settings apply with overwrite choice */}
          <div className="pt-2 border-t border-slate-200 space-y-1.5">
            <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={overwriteCustom}
                onChange={(e) => setOverwriteCustom(e.target.checked)}
              />
              Overwrite customized tables
            </label>
            <button
              onClick={() =>
                updateSelectedTables(
                  { minClearanceCm: t.minClearanceCm, color: t.color, styleName: t.styleName },
                  true,
                  overwriteCustom
                )
              }
              className="w-full py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-medium transition-colors"
            >
              Apply Style & Clearance to All Tables
            </button>
          </div>

          <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-1.5">
            <button onClick={duplicateSelected} className="py-1.5 border rounded text-xs hover:bg-slate-50">
              Duplicate
            </button>
            <button onClick={deleteSelected} className="py-1.5 border border-red-200 text-red-600 rounded text-xs hover:bg-red-50">
              Delete
            </button>
          </div>
        </div>
      </aside>
    );
  }

  // 4. Single Chair
  if (selectedChairs.length === 1) {
    const c = selectedChairs[0];
    return (
      <aside className="w-72 bg-white border-l border-slate-200 flex flex-col shrink-0 overflow-y-auto z-20">
        <div className="px-3 py-2 border-b border-slate-200 bg-slate-50/60">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Chair Properties
          </span>
        </div>
        <div className="p-3 space-y-3">
          <Field label="Chair Label">
            <input
              className={inputCls}
              value={c.label}
              onChange={(e) => updateChair(c.id, { label: e.target.value })}
            />
          </Field>
          <Field label="Chair Type">
            <select
              className={inputCls}
              value={c.chairType}
              onChange={(e) => updateChair(c.id, { chairType: e.target.value as ChairType })}
            >
              <option value="standard">Standard Chair</option>
              <option value="armchair">Armchair</option>
              <option value="wheelchair">Wheelchair Space</option>
              <option value="bench">Bench</option>
              <option value="sofa">Sofa Seating</option>
              <option value="custom">Custom</option>
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label={`Width (${unit})`}>
              <input
                type="number"
                step="0.1"
                className={inputCls}
                value={toDisp(c.widthCm)}
                onChange={(e) => updateChair(c.id, { widthCm: Math.max(25, fromDisp(parseFloat(e.target.value))) })}
              />
            </Field>
            <Field label="Rotation (°)">
              <input
                type="number"
                step="15"
                className={inputCls}
                value={Math.round(c.rotationDeg)}
                onChange={(e) => updateChair(c.id, { rotationDeg: parseFloat(e.target.value) || 0 })}
              />
            </Field>
          </div>
          <Field label="Colour">
            <input
              type="color"
              className="w-full h-7 p-0.5 border border-slate-300 rounded cursor-pointer"
              value={c.color}
              onChange={(e) => updateChair(c.id, { color: e.target.value })}
            />
          </Field>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={c.isAccessible}
              onChange={(e) => updateChair(c.id, { isAccessible: e.target.checked })}
            />
            Accessible Seat
          </label>
          <Field label="Assigned Guest">
            <select
              className={inputCls}
              value={c.assignedGuestId ?? ''}
              onChange={(e) => assignGuestToChair(c.id, e.target.value || null)}
            >
              <option value="">Unassigned</option>
              {useGuestStore.getState().guests.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.fullName}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </aside>
    );
  }

  // 5. Venue Boundary, Object or Zone
  const bnd = selectedBoundaries[0];
  if (bnd) {
    return (
      <aside className="w-72 bg-white border-l border-slate-200 flex flex-col shrink-0 overflow-y-auto z-20">
        <div className="px-3 py-2 border-b border-slate-200 bg-slate-50/60 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Venue Boundary
          </span>
          <div className="flex items-center gap-1">
            <button onClick={toggleLockSelected} className="p-1 rounded hover:bg-slate-200">
              {bnd.isLocked ? <Lock className="w-3.5 h-3.5 text-amber-600" /> : <Unlock className="w-3.5 h-3.5 text-slate-500" />}
            </button>
            <button onClick={toggleHideSelected} className="p-1 rounded hover:bg-slate-200">
              {bnd.isHidden ? <EyeOff className="w-3.5 h-3.5 text-slate-400" /> : <Eye className="w-3.5 h-3.5 text-slate-500" />}
            </button>
          </div>
        </div>
        <div className="p-3 space-y-3">
          <Field label="Label">
            <input
              className={inputCls}
              value={bnd.label}
              onChange={(e) => updateBoundary(bnd.id, { label: e.target.value })}
            />
          </Field>
          <Field label="Boundary Role">
            <select
              className={inputCls}
              value={bnd.boundaryType}
              onChange={(e) => updateBoundary(bnd.id, { boundaryType: e.target.value as BoundaryType })}
            >
              <option value="usable">Usable Seating Area</option>
              <option value="restricted">Restricted Area</option>
              <option value="walkway">Walkway / Aisle</option>
            </select>
          </Field>
          <div className="text-xs text-slate-500">
            Vertices: {bnd.points.length}
          </div>
          <button onClick={deleteSelected} className="w-full py-1.5 border border-red-200 text-red-600 rounded text-xs hover:bg-red-50">
            Delete Boundary
          </button>
        </div>
      </aside>
    );
  }

  const obj = selectedObjects[0];
  const zone = selectedZones[0];
  if (obj) {
    return (
      <aside className="w-72 bg-white border-l border-slate-200 flex flex-col shrink-0 overflow-y-auto z-20">
        <div className="px-3 py-2 border-b border-slate-200 bg-slate-50/60 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Venue Object
          </span>
          <button onClick={toggleLockSelected} className="p-1 rounded hover:bg-slate-200">
            {obj.isLocked ? <Lock className="w-3.5 h-3.5 text-amber-600" /> : <Unlock className="w-3.5 h-3.5 text-slate-500" />}
          </button>
        </div>
        <div className="p-3 space-y-3">
          <Field label="Name">
            <input
              className={inputCls}
              value={obj.name}
              onChange={(e) => updateVenueObject(obj.id, { name: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label={`Width (${unit})`}>
              <input
                type="number"
                step="0.5"
                className={inputCls}
                value={toDisp(obj.widthCm)}
                onChange={(e) => updateVenueObject(obj.id, { widthCm: Math.max(20, fromDisp(parseFloat(e.target.value))) })}
              />
            </Field>
            <Field label={`Length (${unit})`}>
              <input
                type="number"
                step="0.5"
                className={inputCls}
                value={toDisp(obj.lengthCm)}
                onChange={(e) => updateVenueObject(obj.id, { lengthCm: Math.max(20, fromDisp(parseFloat(e.target.value))) })}
              />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={obj.isObstacle}
              onChange={(e) => updateVenueObject(obj.id, { isObstacle: e.target.checked })}
            />
            Treat as Permanent Obstacle
          </label>
          <button onClick={deleteSelected} className="w-full py-1.5 border border-red-200 text-red-600 rounded text-xs hover:bg-red-50">
            Delete Object
          </button>
        </div>
      </aside>
    );
  }

  if (zone) {
    return (
      <aside className="w-72 bg-white border-l border-slate-200 flex flex-col shrink-0 overflow-y-auto z-20">
        <div className="px-3 py-2 border-b border-slate-200 bg-slate-50/60">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Seating Zone
          </span>
        </div>
        <div className="p-3 space-y-3">
          <Field label="Zone Name">
            <input
              className={inputCls}
              value={zone.name}
              onChange={(e) => updateZone(zone.id, { name: e.target.value })}
            />
          </Field>
          <Field label="Zone Type">
            <select
              className={inputCls}
              value={zone.zoneType}
              onChange={(e) =>
                updateZone(zone.id, {
                  zoneType: e.target.value as 'vip' | 'family' | 'friends' | 'elderly' | 'general',
                })
              }
            >
              <option value="vip">VIP Zone</option>
              <option value="family">Family Zone</option>
              <option value="friends">Friends Zone</option>
              <option value="elderly">Elderly Comfort</option>
              <option value="general">General</option>
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label={`Center X (${unit})`}>
              <input
                type="number"
                step="1"
                className={inputCls}
                value={toDisp(zone.xCm)}
                onChange={(e) => updateZone(zone.id, { xCm: fromDisp(parseFloat(e.target.value)) })}
              />
            </Field>
            <Field label={`Center Y (${unit})`}>
              <input
                type="number"
                step="1"
                className={inputCls}
                value={toDisp(zone.yCm)}
                onChange={(e) => updateZone(zone.id, { yCm: fromDisp(parseFloat(e.target.value)) })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label={`Width (${unit})`}>
              <input
                type="number"
                step="1"
                className={inputCls}
                value={toDisp(zone.widthCm)}
                onChange={(e) => updateZone(zone.id, { widthCm: Math.max(100, fromDisp(parseFloat(e.target.value))) })}
              />
            </Field>
            <Field label={`Length (${unit})`}>
              <input
                type="number"
                step="1"
                className={inputCls}
                value={toDisp(zone.lengthCm)}
                onChange={(e) => updateZone(zone.id, { lengthCm: Math.max(100, fromDisp(parseFloat(e.target.value))) })}
              />
            </Field>
          </div>
          <Field label="Zone Tint">
            <input
              type="color"
              className="w-full h-7 p-0.5 border border-slate-300 rounded cursor-pointer"
              value={zone.color}
              onChange={(e) => updateZone(zone.id, { color: e.target.value })}
            />
          </Field>
          <button onClick={deleteSelected} className="w-full py-1.5 border border-red-200 text-red-600 rounded text-xs hover:bg-red-50">
            Delete Zone
          </button>
        </div>
      </aside>
    );
  }

  return null;
};
