import { create } from 'zustand';
import type {
  BoundaryType,
  Chair,
  ChairType,
  DiningTable,
  GlobalSettings,
  Point2D,
  TablePreset,
  TableShape,
  ToolMode,
  UnitType,
  VenueBoundary,
  VenueConfig,
  VenueObject,
  VenueObjectType,
  VenueZone,
  ZoneType,
} from '../types/domain';
import { generateChairsForTable } from '../utils/chairGeometry';
import { polygonBounds } from '../utils/polygonGeometry';
import { unitStepCm } from '../utils/units';

interface SceneSnapshot {
  venue: VenueConfig;
  boundaries: VenueBoundary[];
  tables: DiningTable[];
  chairs: Chair[];
  objects: VenueObject[];
  zones: VenueZone[];
}

interface WorkspaceState {
  // Core Scene
  venue: VenueConfig;
  boundaries: VenueBoundary[];
  tables: DiningTable[];
  chairs: Chair[];
  objects: VenueObject[];
  zones: VenueZone[];
  customPresets: TablePreset[];
  globalSettings: GlobalSettings;

  // Tool & Viewport
  activeTab: 'layout' | 'guests' | 'seating';
  inspectorOpen: boolean;
  toolMode: ToolMode;
  zoom: number;
  panX: number;
  panY: number;
  showGrid: boolean;
  showRulers: boolean;
  showClearance: boolean;
  selectedIds: string[];
  clipboard: {
    tables: DiningTable[];
    objects: VenueObject[];
  } | null;

  // History
  past: SceneSnapshot[];
  future: SceneSnapshot[];
  lastSavedAt: string | null;

  // Actions
  setActiveTab: (tab: 'layout' | 'guests' | 'seating') => void;
  toggleInspector: () => void;
  setToolMode: (mode: ToolMode) => void;
  setZoom: (zoom: number) => void;
  setPan: (x: number, y: number) => void;
  toggleGrid: () => void;
  toggleSnap: () => void;
  toggleRulers: () => void;
  toggleClearance: () => void;
  setUnit: (unit: UnitType) => void;
  updateVenueConfig: (patch: Partial<VenueConfig>) => void;
  updateGlobalSettings: (patch: Partial<GlobalSettings>) => void;

  // Selection
  selectIds: (ids: string[]) => void;
  toggleSelectId: (id: string) => void;
  clearSelection: () => void;

  // Boundaries
  addBoundary: (boundaryType: BoundaryType, label: string, points: Point2D[]) => void;
  updateBoundary: (id: string, patch: Partial<VenueBoundary>) => void;

  // Tables & Presets
  addTablePreset: (shape: TableShape, capacity: number, xCm?: number, yCm?: number) => void;
  addCustomPolygonTable: (points: Point2D[], capacity?: number) => void;
  addTableFromPreset: (presetId: string) => void;
  saveTableAsPreset: (tableId: string, presetName: string) => void;
  deletePreset: (presetId: string) => void;
  updateTable: (
    id: string,
    patch: Partial<DiningTable>,
    regenerateChairs?: boolean,
    markCustom?: boolean
  ) => void;
  updateSelectedTables: (
    patch: Partial<DiningTable>,
    applyAll?: boolean,
    overwriteCustom?: boolean
  ) => void;
  resetTableChairs: (tableId: string) => void;

  // Chairs, Objects, Zones
  updateChair: (id: string, patch: Partial<Chair>) => void;
  applyArrangedTables: (tables: DiningTable[]) => void;
  applyChairAssignments: (chairs: Chair[]) => void;
  applyOptimizedLayout: (tables: DiningTable[], chairs: Chair[]) => void;
  swapChairGuests: (chairAId: string, chairBId: string) => void;
  assignGuestToChair: (chairId: string, guestId: string | null) => void;
  addStandaloneChair: (chairType: ChairType, xCm?: number, yCm?: number) => void;
  addVenueObject: (objectType: VenueObjectType, name: string, xCm?: number, yCm?: number) => void;
  updateVenueObject: (id: string, patch: Partial<VenueObject>) => void;
  addZone: (zoneType: ZoneType, name: string) => void;
  updateZone: (id: string, patch: Partial<VenueZone>) => void;

  // Arrange & Bulk
  deleteSelected: () => void;
  duplicateSelected: () => void;
  copySelected: () => void;
  pasteClipboard: () => void;
  toggleLockSelected: () => void;
  toggleHideSelected: () => void;
  alignSelected: (mode: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  distributeSelected: (axis: 'horizontal' | 'vertical') => void;

  // Persistence & History
  undo: () => void;
  redo: () => void;
  saveToLocal: () => void;
  resetVenue: () => void;
  resetEmptyTemplate: () => void;
}

const uid = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 9)}`;

function getStagePos(objects: VenueObject[], venue: VenueConfig): Point2D {
  const stage = objects.find((o) => !o.isHidden && o.objectType === 'stage');
  return stage ? { x: stage.xCm, y: stage.yCm } : { x: venue.widthCm / 2, y: 120 };
}

function loadSavedPresets(): TablePreset[] {
  try {
    const raw = localStorage.getItem('shaadi_table_presets_v1');
    if (raw) return JSON.parse(raw) as TablePreset[];
  } catch {
    // ignore storage errors
  }
  return [
    {
      id: 'preset_royal_round_10',
      name: 'Royal Banquet Round (10)',
      shape: 'round',
      capacity: 10,
      widthCm: 182.9,
      lengthCm: 182.9,
      chairSpacingCm: 18,
      minClearanceCm: 106.7,
      color: '#fefce8',
      styleName: 'royal',
      isAccessible: true,
    },
  ];
}

function createInitialScene(): SceneSnapshot {
  const venue: VenueConfig = {
    name: 'Grand Ballroom — Sharma & Verma Wedding',
    widthCm: 2438.4,
    lengthCm: 1828.8,
    unit: 'ft',
    gridSpacingCm: 30.48,
    snapToGrid: true,
  };

  const boundaries: VenueBoundary[] = [
    {
      id: 'bnd_usable_main',
      kind: 'boundary',
      boundaryType: 'usable',
      label: 'Main Seating Area',
      points: [
        { x: 120, y: 310 },
        { x: 2318.4, y: 310 },
        { x: 2318.4, y: 1710 },
        { x: 120, y: 1710 },
      ],
      isLocked: true,
      isHidden: false,
    },
    {
      id: 'bnd_walkway_center',
      kind: 'boundary',
      boundaryType: 'walkway',
      label: 'Central Procession Aisle',
      points: [
        { x: 1130, y: 1720 },
        { x: 1308, y: 1720 },
        { x: 1308, y: 740 },
        { x: 1130, y: 740 },
      ],
      isLocked: true,
      isHidden: false,
    },
  ];

  const zones: VenueZone[] = [
    {
      id: 'zone_vip',
      kind: 'zone',
      name: 'VIP & Immediate Family',
      zoneType: 'vip',
      xCm: 1219.2,
      yCm: 560,
      widthCm: 1600,
      lengthCm: 420,
      color: '#fef3c7',
      isLocked: false,
      isHidden: false,
    },
    {
      id: 'zone_general',
      kind: 'zone',
      name: 'Main Guest Seating',
      zoneType: 'general',
      xCm: 1219.2,
      yCm: 1260,
      widthCm: 2000,
      lengthCm: 760,
      color: '#eff6ff',
      isLocked: false,
      isHidden: false,
    },
  ];

  const objects: VenueObject[] = [
    {
      id: 'obj_stage',
      kind: 'venue_object',
      objectType: 'stage',
      name: 'Mandap & Main Stage',
      xCm: 1219.2,
      yCm: 160,
      widthCm: 731.5,
      lengthCm: 243.8,
      rotationDeg: 0,
      shape: 'rectangle',
      color: '#fde68a',
      strokeColor: '#d97706',
      isObstacle: true,
      isLocked: true,
      isHidden: false,
    },
    {
      id: 'obj_dance',
      kind: 'venue_object',
      objectType: 'dance_floor',
      name: 'Sangeet Dance Floor',
      xCm: 1219.2,
      yCm: 540,
      widthCm: 487.7,
      lengthCm: 365.8,
      rotationDeg: 0,
      shape: 'rectangle',
      color: '#e0e7ff',
      strokeColor: '#4f46e5',
      isObstacle: true,
      isLocked: false,
      isHidden: false,
    },
    {
      id: 'obj_entrance',
      kind: 'venue_object',
      objectType: 'entrance',
      name: 'Grand Entrance',
      xCm: 1219.2,
      yCm: 1798.8,
      widthCm: 304.8,
      lengthCm: 60,
      rotationDeg: 0,
      shape: 'rectangle',
      color: '#dcfce7',
      strokeColor: '#16a34a',
      isObstacle: false,
      isLocked: true,
      isHidden: false,
    },
    {
      id: 'obj_pillar_1',
      kind: 'venue_object',
      objectType: 'pillar',
      name: 'Pillar West',
      xCm: 350,
      yCm: 900,
      widthCm: 70,
      lengthCm: 70,
      rotationDeg: 0,
      shape: 'circle',
      color: '#cbd5e1',
      strokeColor: '#475569',
      isObstacle: true,
      isLocked: true,
      isHidden: false,
    },
    {
      id: 'obj_pillar_2',
      kind: 'venue_object',
      objectType: 'pillar',
      name: 'Pillar East',
      xCm: 2088.4,
      yCm: 900,
      widthCm: 70,
      lengthCm: 70,
      rotationDeg: 0,
      shape: 'circle',
      color: '#cbd5e1',
      strokeColor: '#475569',
      isObstacle: true,
      isLocked: true,
      isHidden: false,
    },
  ];

  const sampleCoords = [
    { name: 'Table 1 (VIP)', x: 640, y: 540, cap: 8, shape: 'round' as TableShape, zoneId: 'zone_vip' },
    { name: 'Table 2 (VIP)', x: 1798, y: 540, cap: 8, shape: 'round' as TableShape, zoneId: 'zone_vip' },
    { name: 'Table 3', x: 640, y: 1050, cap: 8, shape: 'round' as TableShape, zoneId: 'zone_general' },
    { name: 'Table 4', x: 920, y: 1050, cap: 8, shape: 'round' as TableShape, zoneId: 'zone_general' },
    { name: 'Table 5', x: 1798, y: 1050, cap: 8, shape: 'round' as TableShape, zoneId: 'zone_general' },
    { name: 'Head Family Table', x: 750, y: 1450, cap: 10, shape: 'rectangle' as TableShape, zoneId: 'zone_general' },
  ];

  const tables: DiningTable[] = [];
  const chairs: Chair[] = [];

  sampleCoords.forEach((sc, idx) => {
    const isRect = sc.shape === 'rectangle';
    const t: DiningTable = {
      id: `tbl_${idx + 1}`,
      kind: 'table',
      name: sc.name,
      shape: sc.shape,
      xCm: sc.x,
      yCm: sc.y,
      widthCm: isRect ? 243.8 : 152.4,
      lengthCm: isRect ? 106.7 : 152.4,
      rotationDeg: 0,
      capacity: sc.cap,
      chairSpacingCm: 15,
      minClearanceCm: 91.4,
      color: '#ffffff',
      styleName: 'classic',
      isAccessible: idx === 0,
      zoneId: sc.zoneId,
      isLocked: false,
      isHidden: false,
      hasCustomConfig: false,
    };
    tables.push(t);
    chairs.push(...generateChairsForTable(t));
  });

  return { venue, boundaries, tables, chairs, objects, zones };
}

function getDimensionsForPreset(shape: TableShape, capacity: number): { w: number; l: number } {
  if (shape === 'round') {
    const diaMap: Record<number, number> = { 4: 106.7, 6: 137.2, 8: 152.4, 10: 182.9, 12: 213.4 };
    const d = diaMap[capacity] ?? Math.max(110, capacity * 18);
    return { w: d, l: d };
  }
  if (shape === 'square') {
    const side = capacity <= 4 ? 106.7 : 152.4;
    return { w: side, l: side };
  }
  if (shape === 'oval') {
    return { w: Math.max(180, capacity * 24), l: 121.9 };
  }
  return { w: Math.max(182.9, capacity * 24), l: 106.7 };
}

function objectDefaults(type: VenueObjectType): {
  w: number;
  l: number;
  shape: 'rectangle' | 'circle';
  color: string;
  stroke: string;
  isObstacle: boolean;
} {
  switch (type) {
    case 'stage':
      return { w: 600, l: 240, shape: 'rectangle', color: '#fde68a', stroke: '#d97706', isObstacle: true };
    case 'dance_floor':
      return { w: 450, l: 360, shape: 'rectangle', color: '#e0e7ff', stroke: '#4f46e5', isObstacle: true };
    case 'wall':
      return { w: 400, l: 25, shape: 'rectangle', color: '#64748b', stroke: '#334155', isObstacle: true };
    case 'pillar':
      return { w: 70, l: 70, shape: 'circle', color: '#cbd5e1', stroke: '#475569', isObstacle: true };
    case 'entrance':
    case 'exit':
      return { w: 240, l: 50, shape: 'rectangle', color: '#dcfce7', stroke: '#16a34a', isObstacle: false };
    case 'emergency_path':
      return { w: 180, l: 400, shape: 'rectangle', color: '#fee2e2', stroke: '#dc2626', isObstacle: true };
    case 'food_counter':
    case 'buffet':
      return { w: 360, l: 100, shape: 'rectangle', color: '#ffedd5', stroke: '#ea580c', isObstacle: true };
    case 'washroom':
      return { w: 240, l: 180, shape: 'rectangle', color: '#f1f5f9', stroke: '#64748b', isObstacle: true };
    case 'decoration':
      return { w: 120, l: 120, shape: 'circle', color: '#fce7f3', stroke: '#db2777', isObstacle: true };
    case 'furniture':
      return { w: 180, l: 80, shape: 'rectangle', color: '#f3e8ff', stroke: '#9333ea', isObstacle: true };
  }
}

function loadInitialOrSavedScene(): SceneSnapshot {
  try {
    const raw = localStorage.getItem('shaadi_seating_workspace_v1');
    if (raw) {
      const parsed = JSON.parse(raw) as SceneSnapshot;
      if (parsed && parsed.venue && Array.isArray(parsed.tables)) {
        return {
          venue: parsed.venue,
          boundaries: parsed.boundaries ?? [],
          tables: parsed.tables,
          chairs: parsed.chairs ?? [],
          objects: parsed.objects ?? [],
          zones: parsed.zones ?? [],
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return createInitialScene();
}

const initial = loadInitialOrSavedScene();

const snapshotOf = (s: WorkspaceState): SceneSnapshot => ({
  venue: structuredClone(s.venue),
  boundaries: structuredClone(s.boundaries),
  tables: structuredClone(s.tables),
  chairs: structuredClone(s.chairs),
  objects: structuredClone(s.objects),
  zones: structuredClone(s.zones),
});

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  venue: initial.venue,
  boundaries: initial.boundaries,
  tables: initial.tables,
  chairs: initial.chairs,
  objects: initial.objects,
  zones: initial.zones,
  customPresets: loadSavedPresets(),
  globalSettings: {
    defaultTableShape: 'round',
    defaultTableCapacity: 8,
    defaultChairWidthCm: 45,
    defaultChairLengthCm: 45,
    defaultChairSpacingCm: 15,
    defaultTableSpacingCm: 91.4,
    defaultWalkwayWidthCm: 152.4,
    defaultTableColor: '#ffffff',
    defaultChairColor: '#e2e8f0',
  },

  activeTab: 'layout',
  inspectorOpen: true,
  toolMode: 'select',
  zoom: 1,
  panX: 80,
  panY: 60,
  showGrid: true,
  showRulers: true,
  showClearance: true,
  selectedIds: [],
  clipboard: null,
  past: [],
  future: [],
  lastSavedAt: null,

  setActiveTab: (activeTab) => set({ activeTab }),
  toggleInspector: () => set((s) => ({ inspectorOpen: !s.inspectorOpen })),
  setToolMode: (toolMode) => set({ toolMode }),
  setZoom: (zoom) => set({ zoom: Math.min(3.5, Math.max(0.25, zoom)) }),
  setPan: (panX, panY) => set({ panX, panY }),
  toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),
  toggleSnap: () => set((s) => ({ venue: { ...s.venue, snapToGrid: !s.venue.snapToGrid } })),
  toggleRulers: () => set((s) => ({ showRulers: !s.showRulers })),
  toggleClearance: () => set((s) => ({ showClearance: !s.showClearance })),

  setUnit: (unit) =>
    set((s) => ({
      venue: { ...s.venue, unit, gridSpacingCm: unitStepCm(unit) },
    })),

  updateVenueConfig: (patch) =>
    set((s) => ({
      past: [...s.past.slice(-29), snapshotOf(s)],
      future: [],
      venue: { ...s.venue, ...patch },
    })),

  updateGlobalSettings: (patch) =>
    set((s) => ({
      globalSettings: { ...s.globalSettings, ...patch },
    })),

  selectIds: (selectedIds) => set({ selectedIds }),
  toggleSelectId: (id) =>
    set((s) => ({
      selectedIds: s.selectedIds.includes(id)
        ? s.selectedIds.filter((x) => x !== id)
        : [...s.selectedIds, id],
    })),
  clearSelection: () => set({ selectedIds: [] }),

  addBoundary: (boundaryType, label, points) =>
    set((s) => {
      if (points.length < 3) return s;
      const id = uid('bnd');
      const b: VenueBoundary = {
        id,
        kind: 'boundary',
        boundaryType,
        label,
        points,
        isLocked: false,
        isHidden: false,
      };
      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        boundaries: [...s.boundaries, b],
        selectedIds: [id],
        toolMode: 'select',
      };
    }),

  updateBoundary: (id, patch) =>
    set((s) => ({
      past: [...s.past.slice(-29), snapshotOf(s)],
      future: [],
      boundaries: s.boundaries.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    })),

  addTablePreset: (shape, capacity, xCm, yCm) =>
    set((s) => {
      const dims = getDimensionsForPreset(shape, capacity);
      const id = uid('tbl');
      const num = s.tables.length + 1;
      const newTable: DiningTable = {
        id,
        kind: 'table',
        name: `Table ${num}`,
        shape,
        xCm: xCm ?? s.venue.widthCm / 2,
        yCm: yCm ?? s.venue.lengthCm / 2,
        widthCm: dims.w,
        lengthCm: dims.l,
        rotationDeg: 0,
        capacity,
        chairSpacingCm: s.globalSettings.defaultChairSpacingCm,
        minClearanceCm: s.globalSettings.defaultTableSpacingCm,
        color: s.globalSettings.defaultTableColor,
        styleName: 'classic',
        isAccessible: false,
        zoneId: null,
        isLocked: false,
        isHidden: false,
        hasCustomConfig: false,
      };
      const newChairs = generateChairsForTable(
        newTable,
        [],
        'standard',
        s.globalSettings.defaultChairColor,
        getStagePos(s.objects, s.venue)
      );
      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        tables: [...s.tables, newTable],
        chairs: [...s.chairs, ...newChairs],
        selectedIds: [id],
      };
    }),

  addCustomPolygonTable: (points, capacity = 8) =>
    set((s) => {
      if (points.length < 3) return s;
      const bounds = polygonBounds(points);
      const id = uid('tbl');
      const newTable: DiningTable = {
        id,
        kind: 'table',
        name: `Custom Table ${s.tables.length + 1}`,
        shape: 'polygon',
        xCm: bounds.cx,
        yCm: bounds.cy,
        widthCm: bounds.width,
        lengthCm: bounds.length,
        rotationDeg: 0,
        capacity,
        chairSpacingCm: s.globalSettings.defaultChairSpacingCm,
        minClearanceCm: s.globalSettings.defaultTableSpacingCm,
        color: s.globalSettings.defaultTableColor,
        styleName: 'modern',
        isAccessible: false,
        zoneId: null,
        isLocked: false,
        isHidden: false,
        hasCustomConfig: true,
        customPolygon: bounds.localPoints,
      };
      const newChairs = generateChairsForTable(
        newTable,
        [],
        'standard',
        s.globalSettings.defaultChairColor,
        getStagePos(s.objects, s.venue)
      );
      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        tables: [...s.tables, newTable],
        chairs: [...s.chairs, ...newChairs],
        selectedIds: [id],
        toolMode: 'select',
      };
    }),

  addTableFromPreset: (presetId) =>
    set((s) => {
      const preset = s.customPresets.find((p) => p.id === presetId);
      if (!preset) return s;
      const id = uid('tbl');
      const newTable: DiningTable = {
        id,
        kind: 'table',
        name: `${preset.name} ${s.tables.length + 1}`,
        shape: preset.shape,
        xCm: s.venue.widthCm / 2,
        yCm: s.venue.lengthCm / 2,
        widthCm: preset.widthCm,
        lengthCm: preset.lengthCm,
        rotationDeg: 0,
        capacity: preset.capacity,
        chairSpacingCm: preset.chairSpacingCm,
        minClearanceCm: preset.minClearanceCm,
        color: preset.color,
        styleName: preset.styleName,
        isAccessible: preset.isAccessible,
        zoneId: null,
        isLocked: false,
        isHidden: false,
        hasCustomConfig: false,
        customPolygon: preset.customPolygon,
      };
      const newChairs = generateChairsForTable(
        newTable,
        [],
        'standard',
        s.globalSettings.defaultChairColor,
        getStagePos(s.objects, s.venue)
      );
      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        tables: [...s.tables, newTable],
        chairs: [...s.chairs, ...newChairs],
        selectedIds: [id],
      };
    }),

  saveTableAsPreset: (tableId, presetName) =>
    set((s) => {
      const t = s.tables.find((x) => x.id === tableId);
      if (!t) return s;
      const preset: TablePreset = {
        id: uid('preset'),
        name: presetName.trim() || `${t.name} Preset`,
        shape: t.shape,
        capacity: t.capacity,
        widthCm: t.widthCm,
        lengthCm: t.lengthCm,
        chairSpacingCm: t.chairSpacingCm,
        minClearanceCm: t.minClearanceCm,
        color: t.color,
        styleName: t.styleName,
        isAccessible: t.isAccessible,
        customPolygon: t.customPolygon,
      };
      const nextPresets = [...s.customPresets, preset];
      localStorage.setItem('shaadi_table_presets_v1', JSON.stringify(nextPresets));
      return { customPresets: nextPresets };
    }),

  deletePreset: (presetId) =>
    set((s) => {
      const nextPresets = s.customPresets.filter((p) => p.id !== presetId);
      localStorage.setItem('shaadi_table_presets_v1', JSON.stringify(nextPresets));
      return { customPresets: nextPresets };
    }),

  updateTable: (id, patch, regenerateChairs = true, markCustom = true) =>
    set((s) => {
      const nextTables = s.tables.map((t) =>
        t.id === id
          ? {
              ...t,
              ...patch,
              hasCustomConfig: markCustom ? true : t.hasCustomConfig,
            }
          : t
      );
      const updatedTable = nextTables.find((t) => t.id === id);
      let nextChairs = s.chairs;

      if (updatedTable && regenerateChairs) {
        const oldChairs = s.chairs.filter((c) => c.tableId === id);
        const otherChairs = s.chairs.filter((c) => c.tableId !== id);
        const regenerated = generateChairsForTable(
          updatedTable,
          oldChairs,
          'standard',
          s.globalSettings.defaultChairColor,
          getStagePos(s.objects, s.venue)
        );
        // Preserve manually adjusted chairs if only position/rotation changed and count matches
        const isOnlyMove =
          (patch.xCm !== undefined || patch.yCm !== undefined) &&
          patch.capacity === undefined &&
          patch.shape === undefined &&
          patch.widthCm === undefined &&
          patch.lengthCm === undefined;
        const oldTable = s.tables.find((t) => t.id === id);
        if (isOnlyMove && oldTable && oldChairs.length === regenerated.length) {
          const dx = (patch.xCm ?? oldTable.xCm) - oldTable.xCm;
          const dy = (patch.yCm ?? oldTable.yCm) - oldTable.yCm;
          const preserved = oldChairs.map((oc, idx) =>
            oc.isManuallyAdjusted
              ? { ...oc, xCm: oc.xCm + dx, yCm: oc.yCm + dy }
              : regenerated[idx]
          );
          nextChairs = [...otherChairs, ...preserved];
        } else {
          nextChairs = [...otherChairs, ...regenerated];
        }
      }

      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        tables: nextTables,
        chairs: nextChairs,
      };
    }),

  updateSelectedTables: (patch, applyAll = false, overwriteCustom = true) =>
    set((s) => {
      const targetIds = applyAll
        ? new Set(
            s.tables
              .filter((t) => overwriteCustom || !t.hasCustomConfig)
              .map((t) => t.id)
          )
        : new Set(s.selectedIds);

      const nextTables = s.tables.map((t) => (targetIds.has(t.id) ? { ...t, ...patch } : t));
      let nextChairs = [...s.chairs];

      const stagePos = getStagePos(s.objects, s.venue);
      for (const t of nextTables) {
        if (targetIds.has(t.id)) {
          const oldChairs = nextChairs.filter((c) => c.tableId === t.id);
          const otherChairs = nextChairs.filter((c) => c.tableId !== t.id);
          nextChairs = [
            ...otherChairs,
            ...generateChairsForTable(t, oldChairs, 'standard', s.globalSettings.defaultChairColor, stagePos),
          ];
        }
      }

      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        tables: nextTables,
        chairs: nextChairs,
      };
    }),

  resetTableChairs: (tableId) =>
    set((s) => {
      const t = s.tables.find((x) => x.id === tableId);
      if (!t) return s;
      const oldChairs = s.chairs.filter((c) => c.tableId === tableId);
      const otherChairs = s.chairs.filter((c) => c.tableId !== tableId);
      const regenerated = generateChairsForTable(
        t,
        oldChairs,
        'standard',
        s.globalSettings.defaultChairColor,
        getStagePos(s.objects, s.venue)
      );
      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        chairs: [...otherChairs, ...regenerated],
      };
    }),

  updateChair: (id, patch) =>
    set((s) => ({
      past: [...s.past.slice(-29), snapshotOf(s)],
      future: [],
      chairs: s.chairs.map((c) =>
        c.id === id
          ? {
              ...c,
              ...patch,
              isManuallyAdjusted:
                patch.xCm !== undefined || patch.yCm !== undefined
                  ? true
                  : c.isManuallyAdjusted,
            }
          : c
      ),
    })),

  applyArrangedTables: (arrangedTables) =>
    set((s) => {
      const nextChairs: Chair[] = [];
      const stagePos = getStagePos(s.objects, s.venue);
      for (const t of arrangedTables) {
        const oldChairs = s.chairs.filter((c) => c.tableId === t.id);
        nextChairs.push(
          ...generateChairsForTable(t, oldChairs, 'standard', s.globalSettings.defaultChairColor, stagePos)
        );
      }
      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        tables: arrangedTables,
        chairs: nextChairs,
        selectedIds: [],
      };
    }),

  applyChairAssignments: (updatedChairs) =>
    set((s) => ({
      past: [...s.past.slice(-29), snapshotOf(s)],
      future: [],
      chairs: updatedChairs,
    })),

  applyOptimizedLayout: (updatedTables, updatedChairs) =>
    set((s) => ({
      past: [...s.past.slice(-29), snapshotOf(s)],
      future: [],
      tables: updatedTables,
      chairs: updatedChairs,
    })),

  swapChairGuests: (chairAId, chairBId) =>
    set((s) => {
      const ca = s.chairs.find((c) => c.id === chairAId);
      const cb = s.chairs.find((c) => c.id === chairBId);
      if (!ca || !cb || ca.isLocked || cb.isLocked) return s;
      const gA = ca.assignedGuestId;
      const gB = cb.assignedGuestId;
      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        chairs: s.chairs.map((c) => {
          if (c.id === chairAId) return { ...c, assignedGuestId: gB };
          if (c.id === chairBId) return { ...c, assignedGuestId: gA };
          return c;
        }),
      };
    }),

  assignGuestToChair: (chairId, guestId) =>
    set((s) => ({
      past: [...s.past.slice(-29), snapshotOf(s)],
      future: [],
      chairs: s.chairs.map((c) => {
        if (c.id === chairId) return { ...c, assignedGuestId: guestId };
        if (guestId && c.assignedGuestId === guestId) return { ...c, assignedGuestId: null };
        return c;
      }),
    })),

  addStandaloneChair: (chairType, xCm, yCm) =>
    set((s) => {
      const id = uid('chr');
      const isBench = chairType === 'bench' || chairType === 'sofa';
      const newChair: Chair = {
        id,
        kind: 'chair',
        tableId: null,
        label: `Seat ${s.chairs.length + 1}`,
        chairType,
        xCm: xCm ?? s.venue.widthCm / 2,
        yCm: yCm ?? s.venue.lengthCm / 2,
        widthCm: isBench ? 140 : 48,
        lengthCm: chairType === 'sofa' ? 75 : 48,
        rotationDeg: 0,
        color: chairType === 'wheelchair' ? '#bae6fd' : s.globalSettings.defaultChairColor,
        isAccessible: chairType === 'wheelchair',
        assignedGuestId: null,
        isLocked: false,
        isHidden: false,
      };
      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        chairs: [...s.chairs, newChair],
        selectedIds: [id],
      };
    }),

  addVenueObject: (objectType, name, xCm, yCm) =>
    set((s) => {
      const id = uid('obj');
      const def = objectDefaults(objectType);
      const obj: VenueObject = {
        id,
        kind: 'venue_object',
        objectType,
        name,
        xCm: xCm ?? s.venue.widthCm / 2,
        yCm: yCm ?? s.venue.lengthCm / 2,
        widthCm: def.w,
        lengthCm: def.l,
        rotationDeg: 0,
        shape: def.shape,
        color: def.color,
        strokeColor: def.stroke,
        isObstacle: def.isObstacle,
        isLocked: false,
        isHidden: false,
      };
      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        objects: [...s.objects, obj],
        selectedIds: [id],
      };
    }),

  updateVenueObject: (id, patch) =>
    set((s) => {
      const nextObjects = s.objects.map((o) => (o.id === id ? { ...o, ...patch } : o));
      const movedObj = nextObjects.find((o) => o.id === id);
      let nextChairs = s.chairs;
      if (movedObj?.objectType === 'stage') {
        const stagePos = getStagePos(nextObjects, s.venue);
        for (const t of s.tables) {
          if (t.stageFacingOnly) {
            const oldChairs = nextChairs.filter((c) => c.tableId === t.id);
            const otherChairs = nextChairs.filter((c) => c.tableId !== t.id);
            nextChairs = [
              ...otherChairs,
              ...generateChairsForTable(t, oldChairs, 'standard', s.globalSettings.defaultChairColor, stagePos),
            ];
          }
        }
      }
      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        objects: nextObjects,
        chairs: nextChairs,
      };
    }),

  addZone: (zoneType, name) =>
    set((s) => {
      const id = uid('zn');
      const colorMap: Record<ZoneType, string> = {
        vip: '#fef3c7',
        family: '#dcfce7',
        friends: '#ede9fe',
        elderly: '#ffe4e6',
        general: '#eff6ff',
      };
      const z: VenueZone = {
        id,
        kind: 'zone',
        name,
        zoneType,
        xCm: s.venue.widthCm / 2,
        yCm: s.venue.lengthCm / 2,
        widthCm: 800,
        lengthCm: 500,
        color: colorMap[zoneType],
        isLocked: false,
        isHidden: false,
      };
      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        zones: [...s.zones, z],
        selectedIds: [id],
      };
    }),

  updateZone: (id, patch) =>
    set((s) => ({
      past: [...s.past.slice(-29), snapshotOf(s)],
      future: [],
      zones: s.zones.map((z) => (z.id === id ? { ...z, ...patch } : z)),
    })),

  deleteSelected: () =>
    set((s) => {
      if (s.selectedIds.length === 0) return s;
      const sel = new Set(s.selectedIds);
      const removedTableIds = new Set(s.tables.filter((t) => sel.has(t.id)).map((t) => t.id));
      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        boundaries: s.boundaries.filter((b) => !sel.has(b.id)),
        tables: s.tables.filter((t) => !sel.has(t.id)),
        chairs: s.chairs.filter((c) => !sel.has(c.id) && (!c.tableId || !removedTableIds.has(c.tableId))),
        objects: s.objects.filter((o) => !sel.has(o.id)),
        zones: s.zones.filter((z) => !sel.has(z.id)),
        selectedIds: [],
      };
    }),

  duplicateSelected: () => {
    const s = get();
    s.copySelected();
    s.pasteClipboard();
  },

  copySelected: () =>
    set((s) => {
      const sel = new Set(s.selectedIds);
      const tables = structuredClone(s.tables.filter((t) => sel.has(t.id)));
      const objects = structuredClone(s.objects.filter((o) => sel.has(o.id)));
      if (tables.length === 0 && objects.length === 0) return s;
      return { clipboard: { tables, objects } };
    }),

  pasteClipboard: () =>
    set((s) => {
      if (!s.clipboard) return s;
      const offset = 80;
      const newIds: string[] = [];
      const newTables: DiningTable[] = [];
      const newChairs: Chair[] = [];
      const newObjects: VenueObject[] = [];

      for (const t of s.clipboard.tables) {
        const id = uid('tbl');
        newIds.push(id);
        const copy: DiningTable = {
          ...t,
          id,
          name: `${t.name} (Copy)`,
          xCm: t.xCm + offset,
          yCm: t.yCm + offset,
          isLocked: false,
        };
        newTables.push(copy);
        newChairs.push(...generateChairsForTable(copy));
      }

      for (const o of s.clipboard.objects) {
        const id = uid('obj');
        newIds.push(id);
        newObjects.push({
          ...o,
          id,
          name: `${o.name} (Copy)`,
          xCm: o.xCm + offset,
          yCm: o.yCm + offset,
          isLocked: false,
        });
      }

      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        tables: [...s.tables, ...newTables],
        chairs: [...s.chairs, ...newChairs],
        objects: [...s.objects, ...newObjects],
        selectedIds: newIds,
      };
    }),

  toggleLockSelected: () =>
    set((s) => {
      const sel = new Set(s.selectedIds);
      if (sel.size === 0) return s;
      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        boundaries: s.boundaries.map((b) => (sel.has(b.id) ? { ...b, isLocked: !b.isLocked } : b)),
        tables: s.tables.map((t) => (sel.has(t.id) ? { ...t, isLocked: !t.isLocked } : t)),
        chairs: s.chairs.map((c) => (sel.has(c.id) ? { ...c, isLocked: !c.isLocked } : c)),
        objects: s.objects.map((o) => (sel.has(o.id) ? { ...o, isLocked: !o.isLocked } : o)),
        zones: s.zones.map((z) => (sel.has(z.id) ? { ...z, isLocked: !z.isLocked } : z)),
      };
    }),

  toggleHideSelected: () =>
    set((s) => {
      const sel = new Set(s.selectedIds);
      if (sel.size === 0) return s;
      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        boundaries: s.boundaries.map((b) => (sel.has(b.id) ? { ...b, isHidden: !b.isHidden } : b)),
        tables: s.tables.map((t) => (sel.has(t.id) ? { ...t, isHidden: !t.isHidden } : t)),
        objects: s.objects.map((o) => (sel.has(o.id) ? { ...o, isHidden: !o.isHidden } : o)),
        zones: s.zones.map((z) => (sel.has(z.id) ? { ...z, isHidden: !z.isHidden } : z)),
      };
    }),

  alignSelected: (mode) =>
    set((s) => {
      const sel = new Set(s.selectedIds);
      const selectedTables = s.tables.filter((t) => sel.has(t.id) && !t.isLocked);
      if (selectedTables.length < 2) return s;

      const xs = selectedTables.map((t) => t.xCm);
      const ys = selectedTables.map((t) => t.yCm);
      const targetX =
        mode === 'left'
          ? Math.min(...xs)
          : mode === 'right'
            ? Math.max(...xs)
            : (Math.min(...xs) + Math.max(...xs)) / 2;
      const targetY =
        mode === 'top'
          ? Math.min(...ys)
          : mode === 'bottom'
            ? Math.max(...ys)
            : (Math.min(...ys) + Math.max(...ys)) / 2;

      const isHoriz = mode === 'left' || mode === 'center' || mode === 'right';
      const nextTables = s.tables.map((t) => {
        if (!sel.has(t.id) || t.isLocked) return t;
        return {
          ...t,
          xCm: isHoriz ? targetX : t.xCm,
          yCm: !isHoriz ? targetY : t.yCm,
        };
      });

      let nextChairs = [...s.chairs];
      for (const t of nextTables) {
        if (sel.has(t.id) && !t.isLocked) {
          const oldChairs = nextChairs.filter((c) => c.tableId === t.id);
          const otherChairs = nextChairs.filter((c) => c.tableId !== t.id);
          nextChairs = [...otherChairs, ...generateChairsForTable(t, oldChairs)];
        }
      }

      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        tables: nextTables,
        chairs: nextChairs,
      };
    }),

  distributeSelected: (axis) =>
    set((s) => {
      const sel = new Set(s.selectedIds);
      const selectedTables = s.tables
        .filter((t) => sel.has(t.id) && !t.isLocked)
        .sort((a, b) => (axis === 'horizontal' ? a.xCm - b.xCm : a.yCm - b.yCm));
      if (selectedTables.length < 3) return s;

      const first = selectedTables[0];
      const last = selectedTables[selectedTables.length - 1];
      const span = axis === 'horizontal' ? last.xCm - first.xCm : last.yCm - first.yCm;
      const step = span / (selectedTables.length - 1);

      const posMap = new Map<string, number>();
      selectedTables.forEach((t, idx) => {
        const base = axis === 'horizontal' ? first.xCm : first.yCm;
        posMap.set(t.id, base + idx * step);
      });

      const nextTables = s.tables.map((t) => {
        const v = posMap.get(t.id);
        if (v === undefined) return t;
        return axis === 'horizontal' ? { ...t, xCm: v } : { ...t, yCm: v };
      });

      let nextChairs = [...s.chairs];
      for (const t of nextTables) {
        if (posMap.has(t.id)) {
          const oldChairs = nextChairs.filter((c) => c.tableId === t.id);
          const otherChairs = nextChairs.filter((c) => c.tableId !== t.id);
          nextChairs = [...otherChairs, ...generateChairsForTable(t, oldChairs)];
        }
      }

      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        tables: nextTables,
        chairs: nextChairs,
      };
    }),

  undo: () =>
    set((s) => {
      if (s.past.length === 0) return s;
      const prev = s.past[s.past.length - 1];
      return {
        ...prev,
        past: s.past.slice(0, -1),
        future: [snapshotOf(s), ...s.future],
        selectedIds: [],
      };
    }),

  redo: () =>
    set((s) => {
      if (s.future.length === 0) return s;
      const next = s.future[0];
      return {
        ...next,
        past: [...s.past, snapshotOf(s)],
        future: s.future.slice(1),
        selectedIds: [],
      };
    }),

  saveToLocal: () => {
    const s = get();
    const payload = snapshotOf(s);
    localStorage.setItem('shaadi_seating_workspace_v1', JSON.stringify(payload));
    set({ lastSavedAt: new Date().toLocaleTimeString() });
  },

  resetVenue: () =>
    set((s) => {
      const fresh = createInitialScene();
      return {
        ...fresh,
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        selectedIds: [],
      };
    }),

  resetEmptyTemplate: () =>
    set((s) => {
      const venue: VenueConfig = {
        name: 'New Empty Venue',
        widthCm: 2438.4,
        lengthCm: 1828.8,
        unit: s.venue.unit,
        gridSpacingCm: s.venue.gridSpacingCm,
        snapToGrid: true,
      };
      const boundaries: VenueBoundary[] = [
        {
          id: 'bnd_usable_empty',
          kind: 'boundary',
          boundaryType: 'usable',
          label: 'Usable Seating Area',
          points: [
            { x: 120, y: 320 },
            { x: 2318.4, y: 320 },
            { x: 2318.4, y: 1700 },
            { x: 120, y: 1700 },
          ],
          isLocked: false,
          isHidden: false,
        },
      ];
      const zones: VenueZone[] = [
        {
          id: 'zone_vip',
          kind: 'zone',
          name: 'VIP Area',
          zoneType: 'vip',
          xCm: 1219.2,
          yCm: 540,
          widthCm: 1600,
          lengthCm: 380,
          color: '#fef3c7',
          isLocked: false,
          isHidden: false,
        },
      ];
      const objects: VenueObject[] = [
        {
          id: 'obj_stage',
          kind: 'venue_object',
          objectType: 'stage',
          name: 'Main Stage',
          xCm: 1219.2,
          yCm: 160,
          widthCm: 731.5,
          lengthCm: 220,
          rotationDeg: 0,
          shape: 'rectangle',
          color: '#fde68a',
          strokeColor: '#d97706',
          isObstacle: true,
          isLocked: false,
          isHidden: false,
        },
      ];
      return {
        past: [...s.past.slice(-29), snapshotOf(s)],
        future: [],
        venue,
        boundaries,
        zones,
        objects,
        tables: [],
        chairs: [],
        selectedIds: [],
      };
    }),
}));
