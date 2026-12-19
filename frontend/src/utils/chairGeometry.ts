import type { Chair, ChairType, DiningTable } from '../types/domain';
import { samplePolygonPerimeter } from './polygonGeometry';

/**
 * Generates individually positioned chairs around a table's perimeter
 * based on its shape, dimensions, capacity, and rotation.
 */
export function generateChairsForTable(
  table: DiningTable,
  existingChairs: Chair[] = [],
  defaultChairType: ChairType = 'standard',
  defaultChairColor = '#e2e8f0'
): Chair[] {
  const count = Math.max(1, table.capacity);
  const chairW = 45;
  const chairL = 45;
  const offset = 28 + Math.max(0, (table.chairSpacingCm - 15) * 0.4);
  const rad = (table.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const rotatePoint = (lx: number, ly: number) => ({
    x: table.xCm + lx * cos - ly * sin,
    y: table.yCm + lx * sin + ly * cos,
  });

  const chairs: Chair[] = [];

  if (table.shape === 'polygon' && table.customPolygon && table.customPolygon.length >= 3) {
    const samples = samplePolygonPerimeter(table.customPolygon, count, offset);
    samples.forEach((s, i) => {
      const world = rotatePoint(s.x, s.y);
      const prev = existingChairs[i];
      chairs.push({
        id: prev?.id ?? `${table.id}_ch_${i + 1}`,
        kind: 'chair',
        tableId: table.id,
        label: prev?.label ?? `${table.name}-${i + 1}`,
        chairType: prev?.chairType ?? defaultChairType,
        xCm: world.x,
        yCm: world.y,
        widthCm: prev?.widthCm ?? chairW,
        lengthCm: prev?.lengthCm ?? chairL,
        rotationDeg: (s.rotDeg + table.rotationDeg) % 360,
        color: prev?.color ?? defaultChairColor,
        isAccessible: prev?.isAccessible ?? false,
        assignedGuestId: prev?.assignedGuestId ?? null,
        isLocked: prev?.isLocked ?? false,
        isHidden: table.isHidden,
        isManuallyAdjusted: false,
      });
    });
    return chairs;
  }

  if (table.shape === 'round' || table.shape === 'oval') {
    const rx = table.widthCm / 2 + offset;
    const ry = table.lengthCm / 2 + offset;
    for (let i = 0; i < count; i++) {
      const angle = (2 * Math.PI * i) / count - Math.PI / 2;
      const lx = rx * Math.cos(angle);
      const ly = ry * Math.sin(angle);
      const world = rotatePoint(lx, ly);
      const localAngleDeg = (angle * 180) / Math.PI + 90;
      const prev = existingChairs[i];

      chairs.push({
        id: prev?.id ?? `${table.id}_ch_${i + 1}`,
        kind: 'chair',
        tableId: table.id,
        label: prev?.label ?? `${table.name}-${i + 1}`,
        chairType: prev?.chairType ?? defaultChairType,
        xCm: world.x,
        yCm: world.y,
        widthCm: prev?.widthCm ?? chairW,
        lengthCm: prev?.lengthCm ?? chairL,
        rotationDeg: (localAngleDeg + table.rotationDeg) % 360,
        color: prev?.color ?? defaultChairColor,
        isAccessible: prev?.isAccessible ?? false,
        assignedGuestId: prev?.assignedGuestId ?? null,
        isLocked: prev?.isLocked ?? false,
        isHidden: table.isHidden,
        isManuallyAdjusted: false,
      });
    }
    return chairs;
  }

  // Square or Rectangle: distribute along 4 edges proportionally to edge lengths
  const hw = table.widthCm / 2;
  const hl = table.lengthCm / 2;
  const perimeter = 2 * (table.widthCm + table.lengthCm);

  const edges = [
    { len: table.widthCm, rot: 0 },
    { len: table.lengthCm, rot: 90 },
    { len: table.widthCm, rot: 180 },
    { len: table.lengthCm, rot: 270 },
  ];

  const rawAlloc = edges.map((e) => (e.len / perimeter) * count);
  const alloc = rawAlloc.map((v) => Math.floor(v));
  const remainder = count - alloc.reduce((a, b) => a + b, 0);

  const order = rawAlloc
    .map((v, idx) => ({ idx, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < remainder; i++) {
    alloc[order[i % 4].idx]++;
  }

  let chairIdx = 0;
  edges.forEach((edge, edgeIdx) => {
    const n = alloc[edgeIdx];
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n - 0.5;
      let lx = 0;
      let ly = 0;
      if (edgeIdx === 0) {
        lx = t * table.widthCm;
        ly = -(hl + offset);
      } else if (edgeIdx === 1) {
        lx = hw + offset;
        ly = t * table.lengthCm;
      } else if (edgeIdx === 2) {
        lx = -t * table.widthCm;
        ly = hl + offset;
      } else {
        lx = -(hw + offset);
        ly = -t * table.lengthCm;
      }

      const world = rotatePoint(lx, ly);
      const prev = existingChairs[chairIdx];
      chairs.push({
        id: prev?.id ?? `${table.id}_ch_${chairIdx + 1}`,
        kind: 'chair',
        tableId: table.id,
        label: prev?.label ?? `${table.name}-${chairIdx + 1}`,
        chairType: prev?.chairType ?? defaultChairType,
        xCm: world.x,
        yCm: world.y,
        widthCm: prev?.widthCm ?? chairW,
        lengthCm: prev?.lengthCm ?? chairL,
        rotationDeg: (edge.rot + table.rotationDeg) % 360,
        color: prev?.color ?? defaultChairColor,
        isAccessible: prev?.isAccessible ?? false,
        assignedGuestId: prev?.assignedGuestId ?? null,
        isLocked: prev?.isLocked ?? false,
        isHidden: table.isHidden,
        isManuallyAdjusted: false,
      });
      chairIdx++;
    }
  });

  return chairs;
}
