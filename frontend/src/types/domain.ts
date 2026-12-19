export type UnitType = 'ft' | 'm' | 'cm';

export type ToolMode =
  | 'select'
  | 'pan'
  | 'measure'
  | 'draw_usable'
  | 'draw_restricted'
  | 'draw_walkway'
  | 'draw_table_polygon';

export type BoundaryType = 'outer' | 'usable' | 'restricted' | 'walkway';

export type TableShape = 'round' | 'square' | 'rectangle' | 'oval' | 'polygon';

export type ChairType =
  | 'standard'
  | 'armchair'
  | 'wheelchair'
  | 'bench'
  | 'sofa'
  | 'custom';

export type VenueObjectType =
  | 'wall'
  | 'pillar'
  | 'entrance'
  | 'exit'
  | 'emergency_path'
  | 'stage'
  | 'dance_floor'
  | 'food_counter'
  | 'buffet'
  | 'washroom'
  | 'decoration'
  | 'furniture';

export type ZoneType = 'vip' | 'family' | 'friends' | 'elderly' | 'general';

export interface Point2D {
  x: number;
  y: number;
}

export interface VenueBoundary {
  id: string;
  kind: 'boundary';
  boundaryType: BoundaryType;
  label: string;
  points: Point2D[]; // in cm, relative to venue origin (0,0)
  isLocked: boolean;
  isHidden: boolean;
}

export interface TablePreset {
  id: string;
  name: string;
  shape: TableShape;
  capacity: number;
  widthCm: number;
  lengthCm: number;
  chairSpacingCm: number;
  minClearanceCm: number;
  color: string;
  styleName: 'classic' | 'modern' | 'rustic' | 'royal';
  isAccessible: boolean;
  stageFacingOnly?: boolean;
  customPolygon?: Point2D[];
}

export interface DiningTable {
  id: string;
  kind: 'table';
  name: string;
  shape: TableShape;
  xCm: number;
  yCm: number;
  widthCm: number;
  lengthCm: number;
  rotationDeg: number;
  capacity: number;
  chairSpacingCm: number;
  minClearanceCm: number;
  color: string;
  styleName: 'classic' | 'modern' | 'rustic' | 'royal';
  isAccessible: boolean;
  stageFacingOnly?: boolean;
  zoneId: string | null;
  isLocked: boolean;
  isHidden: boolean;
  hasCustomConfig?: boolean;
  customPolygon?: Point2D[]; // local coords centered at (0,0)
  groupId?: string | null;
}

export interface Chair {
  id: string;
  kind: 'chair';
  tableId: string | null;
  label: string;
  chairType: ChairType;
  xCm: number;
  yCm: number;
  widthCm: number;
  lengthCm: number;
  rotationDeg: number;
  color: string;
  isAccessible: boolean;
  assignedGuestId: string | null;
  isLocked: boolean;
  isHidden: boolean;
  isManuallyAdjusted?: boolean;
}

export interface VenueObject {
  id: string;
  kind: 'venue_object';
  objectType: VenueObjectType;
  name: string;
  xCm: number;
  yCm: number;
  widthCm: number;
  lengthCm: number;
  rotationDeg: number;
  shape: 'rectangle' | 'circle';
  color: string;
  strokeColor: string;
  isObstacle: boolean;
  isLocked: boolean;
  isHidden: boolean;
  groupId?: string | null;
}

export interface VenueZone {
  id: string;
  kind: 'zone';
  name: string;
  zoneType: ZoneType;
  xCm: number;
  yCm: number;
  widthCm: number;
  lengthCm: number;
  color: string;
  isLocked: boolean;
  isHidden: boolean;
}

export interface VenueConfig {
  name: string;
  widthCm: number;
  lengthCm: number;
  unit: UnitType;
  gridSpacingCm: number;
  snapToGrid: boolean;
}

export interface GlobalSettings {
  defaultTableShape: TableShape;
  defaultTableCapacity: number;
  defaultChairWidthCm: number;
  defaultChairLengthCm: number;
  defaultChairSpacingCm: number;
  defaultTableSpacingCm: number;
  defaultWalkwayWidthCm: number;
  defaultTableColor: string;
  defaultChairColor: string;
}

export interface ValidationWarning {
  id: string;
  severity: 'error' | 'warning';
  message: string;
  objectIds: string[];
}

export type AgeCategory = 'infant' | 'child' | 'teen' | 'adult' | 'elderly';
export type RSVPStatus = 'confirmed' | 'pending' | 'declined';

export interface Family {
  id: string;
  name: string;
  parentFamilyId: string | null;
  side: 'bride' | 'groom' | 'shared';
  priority: number;
}

export interface GuestGroup {
  id: string;
  name: string;
  groupType: string;
}

export interface Guest {
  id: string;
  fullName: string;
  ageCategory: AgeCategory;
  familyId: string | null;
  subfamily?: string;
  groupIds: string[];
  rsvpStatus: RSVPStatus;
  needsWheelchair: boolean;
  needsElderlyComfort: boolean;
  isVip: boolean;
  preferredZoneId: string | null;
  guardianGuestId: string | null;
  notes: string;
}

export type RelationshipType =
  | 'must_sit_together'
  | 'prefer_together'
  | 'must_nearby_tables'
  | 'prefer_nearby_tables'
  | 'must_separate'
  | 'must_not_share_table'
  | 'none';

export interface GuestRelationship {
  id: string;
  sourceType: 'guest' | 'family' | 'group';
  sourceId: string;
  targetType: 'guest' | 'family' | 'group';
  targetId: string;
  relType: RelationshipType;
  isHardConstraint: boolean;
  weight: number;
}

export interface SeatingDiagnostic {
  rule: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface SeatingPlanSummary {
  feasible: boolean;
  satisfactionScore: number;
  diagnostics: string[];
  violations: SeatingDiagnostic[];
  unassignedGuestIds: string[];
  changedAssignments: number;
  lastRunAt: string;
}

export type SelectableEntity = DiningTable | Chair | VenueObject | VenueZone | VenueBoundary;
