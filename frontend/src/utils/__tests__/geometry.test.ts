import { describe, it, expect } from 'vitest';
import {
  pointInPolygon,
  circleInsidePolygon,
  circleIntersectsPolygon,
  samplePolygonPerimeter,
} from '../polygonGeometry';
import { generateChairsForTable } from '../chairGeometry';
import { computeLayoutWarnings } from '../validation';
import type { DiningTable, VenueBoundary, VenueConfig } from '../../types/domain';

describe('Polygon Geometry & Chair Placement', () => {
  const square = [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
    { x: 1000, y: 1000 },
    { x: 0, y: 1000 },
  ];

  it('detects point in polygon accurately', () => {
    expect(pointInPolygon({ x: 500, y: 500 }, square)).toBe(true);
    expect(pointInPolygon({ x: 1200, y: 500 }, square)).toBe(false);
  });

  it('detects full circle containment inside polygon', () => {
    expect(circleInsidePolygon({ x: 500, y: 500 }, 100, square)).toBe(true);
    // Center is inside, but radius extends past edge x=0
    expect(circleInsidePolygon({ x: 50, y: 500 }, 100, square)).toBe(false);
  });

  it('detects circle intersection with restricted polygon', () => {
    expect(circleIntersectsPolygon({ x: 1050, y: 500 }, 80, square)).toBe(true);
    expect(circleIntersectsPolygon({ x: 1200, y: 500 }, 80, square)).toBe(false);
  });

  it('samples chairs evenly around custom polygon table', () => {
    const poly = [
      { x: -100, y: -60 },
      { x: 100, y: -60 },
      { x: 120, y: 60 },
      { x: -120, y: 60 },
    ];
    const pts = samplePolygonPerimeter(poly, 6, 30);
    expect(pts).toHaveLength(6);
  });

  it('generates correct chair count for round & rectangular tables', () => {
    const table: DiningTable = {
      id: 't1',
      kind: 'table',
      name: 'T1',
      shape: 'round',
      xCm: 500,
      yCm: 500,
      widthCm: 150,
      lengthCm: 150,
      rotationDeg: 0,
      capacity: 8,
      chairSpacingCm: 15,
      minClearanceCm: 90,
      color: '#fff',
      styleName: 'classic',
      isAccessible: false,
      zoneId: null,
      isLocked: false,
      isHidden: false,
    };
    const chairs = generateChairsForTable(table);
    expect(chairs).toHaveLength(8);
  });

  it('flags table overlapping walkway or outside usable area', () => {
    const venue: VenueConfig = {
      name: 'Test',
      widthCm: 2000,
      lengthCm: 2000,
      unit: 'cm',
      gridSpacingCm: 50,
      snapToGrid: true,
    };
    const boundaries: VenueBoundary[] = [
      {
        id: 'b_use',
        kind: 'boundary',
        boundaryType: 'usable',
        label: 'Main',
        points: square,
        isLocked: true,
        isHidden: false,
      },
      {
        id: 'b_walk',
        kind: 'boundary',
        boundaryType: 'walkway',
        label: 'Aisle',
        points: [
          { x: 400, y: 400 },
          { x: 600, y: 400 },
          { x: 600, y: 600 },
          { x: 400, y: 600 },
        ],
        isLocked: true,
        isHidden: false,
      },
    ];
    const tableInWalkway: DiningTable = {
      id: 't_bad',
      kind: 'table',
      name: 'T_Bad',
      shape: 'round',
      xCm: 500,
      yCm: 500,
      widthCm: 150,
      lengthCm: 150,
      rotationDeg: 0,
      capacity: 8,
      chairSpacingCm: 15,
      minClearanceCm: 90,
      color: '#fff',
      styleName: 'classic',
      isAccessible: false,
      zoneId: null,
      isLocked: false,
      isHidden: false,
    };
    const warnings = computeLayoutWarnings(venue, [tableInWalkway], [], boundaries);
    expect(warnings.some((w) => w.id.startsWith('restr_'))).toBe(true);
  });
});
