import type { Point2D } from '../types/domain';

/**
 * Ray-casting point-in-polygon test.
 */
export function pointInPolygon(pt: Point2D, poly: Point2D[]): boolean {
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Shortest distance from a point to a line segment AB.
 */
export function pointToSegmentDist(p: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-9) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * Checks if a circle (center, radius) is completely contained inside a polygon.
 */
export function circleInsidePolygon(center: Point2D, radius: number, poly: Point2D[]): boolean {
  if (!pointInPolygon(center, poly)) return false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    if (pointToSegmentDist(center, poly[j], poly[i]) < radius) {
      return false;
    }
  }
  return true;
}

/**
 * Checks if a circle (center, radius) overlaps with a polygon.
 */
export function circleIntersectsPolygon(center: Point2D, radius: number, poly: Point2D[]): boolean {
  if (pointInPolygon(center, poly)) return true;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    if (pointToSegmentDist(center, poly[j], poly[i]) < radius) {
      return true;
    }
  }
  return false;
}

/**
 * Computes centroid and bounding box of a polygon.
 */
export function polygonBounds(poly: Point2D[]): {
  cx: number;
  cy: number;
  width: number;
  length: number;
  localPoints: Point2D[];
} {
  if (poly.length === 0) {
    return { cx: 0, cy: 0, width: 100, length: 100, localPoints: [] };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return {
    cx,
    cy,
    width: Math.max(40, maxX - minX),
    length: Math.max(40, maxY - minY),
    localPoints: poly.map((p) => ({ x: p.x - cx, y: p.y - cy })),
  };
}

/**
 * Samples points along a polygon's perimeter for chair placement.
 */
export function samplePolygonPerimeter(
  localPoly: Point2D[],
  count: number,
  outwardOffset: number
): { x: number; y: number; rotDeg: number }[] {
  if (localPoly.length < 3 || count <= 0) return [];

  // Compute total perimeter
  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < localPoly.length; i++) {
    const a = localPoly[i];
    const b = localPoly[(i + 1) % localPoly.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    segLens.push(len);
    totalLen += len;
  }
  if (totalLen < 1e-6) return [];

  // Determine winding order (signed area) so outward normal points outside
  let signedArea = 0;
  for (let i = 0; i < localPoly.length; i++) {
    const a = localPoly[i];
    const b = localPoly[(i + 1) % localPoly.length];
    signedArea += a.x * b.y - b.x * a.y;
  }
  const normalSign = signedArea >= 0 ? 1 : -1;

  const result: { x: number; y: number; rotDeg: number }[] = [];
  const step = totalLen / count;

  for (let k = 0; k < count; k++) {
    let targetDist = (k + 0.5) * step;
    let segIdx = 0;
    while (segIdx < segLens.length - 1 && targetDist > segLens[segIdx]) {
      targetDist -= segLens[segIdx];
      segIdx++;
    }
    const a = localPoly[segIdx];
    const b = localPoly[(segIdx + 1) % localPoly.length];
    const len = Math.max(1e-6, segLens[segIdx]);
    const t = targetDist / len;
    const px = a.x + (b.x - a.x) * t;
    const py = a.y + (b.y - a.y) * t;

    const tx = (b.x - a.x) / len;
    const ty = (b.y - a.y) / len;
    // Outward normal
    const nx = ty * normalSign;
    const ny = -tx * normalSign;

    const cx = px + nx * outwardOffset;
    const cy = py + ny * outwardOffset;
    const rotDeg = ((Math.atan2(ny, nx) * 180) / Math.PI + 90 + 360) % 360;

    result.push({ x: cx, y: cy, rotDeg });
  }
  return result;
}
