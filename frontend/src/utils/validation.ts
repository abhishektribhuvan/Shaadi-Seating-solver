import type {
  DiningTable,
  ValidationWarning,
  VenueBoundary,
  VenueConfig,
  VenueObject,
} from '../types/domain';
import { circleInsidePolygon, circleIntersectsPolygon } from './polygonGeometry';

export function computeLayoutWarnings(
  venue: VenueConfig,
  tables: DiningTable[],
  objects: VenueObject[],
  boundaries: VenueBoundary[] = []
): ValidationWarning[] {
  const warnings: ValidationWarning[] = [];

  const usableBoundaries = boundaries.filter((b) => !b.isHidden && b.boundaryType === 'usable');
  const restrictedBoundaries = boundaries.filter(
    (b) => !b.isHidden && (b.boundaryType === 'restricted' || b.boundaryType === 'walkway')
  );

  for (const t of tables) {
    if (t.isHidden) continue;
    const halfW = t.widthCm / 2 + 35;
    const halfL = t.lengthCm / 2 + 35;
    const radius = Math.max(halfW, halfL);

    if (
      t.xCm - halfW < 0 ||
      t.yCm - halfL < 0 ||
      t.xCm + halfW > venue.widthCm ||
      t.yCm + halfL > venue.lengthCm
    ) {
      warnings.push({
        id: `oob_${t.id}`,
        severity: 'error',
        message: `${t.name} extends outside venue boundary`,
        objectIds: [t.id],
      });
    }

    // If usable seating areas are defined, table footprint must lie inside at least one usable area
    if (usableBoundaries.length > 0) {
      const insideAnyUsable = usableBoundaries.some((ub) =>
        circleInsidePolygon({ x: t.xCm, y: t.yCm }, radius * 0.85, ub.points)
      );
      if (!insideAnyUsable) {
        warnings.push({
          id: `usable_${t.id}`,
          severity: 'warning',
          message: `${t.name} is outside defined usable seating areas`,
          objectIds: [t.id],
        });
      }
    }

    // Restricted areas & walkways check
    for (const rb of restrictedBoundaries) {
      if (circleIntersectsPolygon({ x: t.xCm, y: t.yCm }, radius * 0.85, rb.points)) {
        warnings.push({
          id: `restr_${t.id}_${rb.id}`,
          severity: 'error',
          message: `${t.name} overlaps ${rb.boundaryType} "${rb.label}"`,
          objectIds: [t.id, rb.id],
        });
      }
    }
  }

  // Table-to-table clearance check
  for (let i = 0; i < tables.length; i++) {
    const a = tables[i];
    if (a.isHidden) continue;
    for (let j = i + 1; j < tables.length; j++) {
      const b = tables[j];
      if (b.isHidden) continue;
      const dx = a.xCm - b.xCm;
      const dy = a.yCm - b.yCm;
      const dist = Math.hypot(dx, dy);
      const minRequired =
        Math.max(a.widthCm, a.lengthCm) / 2 +
        Math.max(b.widthCm, b.lengthCm) / 2 +
        Math.min(a.minClearanceCm, b.minClearanceCm) * 0.5;
      if (dist < minRequired) {
        warnings.push({
          id: `overlap_${a.id}_${b.id}`,
          severity: 'warning',
          message: `${a.name} & ${b.name} are too close (< clearance)`,
          objectIds: [a.id, b.id],
        });
      }
    }
  }

  // Table-to-obstacle check
  for (const t of tables) {
    if (t.isHidden) continue;
    const tr = Math.max(t.widthCm, t.lengthCm) / 2 + 25;
    for (const obj of objects) {
      if (obj.isHidden || !obj.isObstacle) continue;
      const left = obj.xCm - obj.widthCm / 2;
      const right = obj.xCm + obj.widthCm / 2;
      const top = obj.yCm - obj.lengthCm / 2;
      const bottom = obj.yCm + obj.lengthCm / 2;
      const closestX = Math.max(left, Math.min(t.xCm, right));
      const closestY = Math.max(top, Math.min(t.yCm, bottom));
      const dist = Math.hypot(t.xCm - closestX, t.yCm - closestY);
      if (dist < tr) {
        warnings.push({
          id: `obs_${t.id}_${obj.id}`,
          severity: 'error',
          message: `${t.name} collides with obstacle "${obj.name}"`,
          objectIds: [t.id, obj.id],
        });
      }
    }
  }

  return warnings;
}
