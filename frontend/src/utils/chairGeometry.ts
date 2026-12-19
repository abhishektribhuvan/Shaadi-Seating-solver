import type { Chair, ChairType, DiningTable, Point2D } from '../types/domain';
import { samplePolygonPerimeter } from './polygonGeometry';

/**
 * Generates individually positioned chairs around a table's perimeter
 * based on its shape, dimensions, capacity, rotation, and optional stage-facing half mode.
 */
export function generateChairsForTable(
  table: DiningTable,
  existingChairs: Chair[] = [],
  defaultChairType: ChairType = 'standard',
  defaultChairColor = '#e2e8f0',
  stagePos?: Point2D | null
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

  const stageTarget = stagePos ?? { x: table.xCm, y: 0 };
  const dirToStageX = stageTarget.x - table.xCm;
  const dirToStageY = stageTarget.y - table.yCm;
  const dirLen = Math.hypot(dirToStageX, dirToStageY) || 1;
  const ux = dirToStageX / dirLen;
  const uy = dirToStageY / dirLen;
  // Angle in world space pointing from table center toward stage
  const worldStageAngle = Math.atan2(uy, ux);

  const chairs: Chair[] = [];

  if (table.shape === 'polygon' && table.customPolygon && table.customPolygon.length >= 3) {
    const sampleCount = table.stageFacingOnly ? count * 2 : count;
    const samples = samplePolygonPerimeter(table.customPolygon, sampleCount, offset);
    const filtered = table.stageFacingOnly
      ? samples
          .map((s) => {
            const world = rotatePoint(s.x, s.y);
            const dot = (world.x - table.xCm) * ux + (world.y - table.yCm) * uy;
            return { s, world, dot };
          })
          .filter((item) => item.dot >= 0)
          .slice(0, count)
      : samples.map((s) => ({ s, world: rotatePoint(s.x, s.y), dot: 1 }));

    filtered.forEach((item, i) => {
      const prev = existingChairs[i];
      chairs.push({
        id: prev?.id ?? `${table.id}_ch_${i + 1}`,
        kind: 'chair',
        tableId: table.id,
        label: prev?.label ?? `${table.name}-${i + 1}`,
        chairType: prev?.chairType ?? defaultChairType,
        xCm: item.world.x,
        yCm: item.world.y,
        widthCm: prev?.widthCm ?? chairW,
        lengthCm: prev?.lengthCm ?? chairL,
        rotationDeg: (item.s.rotDeg + table.rotationDeg) % 360,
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

    if (table.stageFacingOnly) {
      // Place chairs along the half-arc facing the stage (so opposite side is completely clear)
      // Wait: if a guest sits on the side *opposite* the stage, they face the table AND the stage!
      // If a guest sits on the *stage* side, their back is to the stage!
      // Wait: let's re-read user's exact words:
      // "in tables the chairs should be arrange in half part only which is opposite to the main stage
      //  those chair should be get removed and only the stage facing chair should be remains,
      //  and when tables move somewhere other locations according to its locations the chairs should
      //  move so that half chairs should face towards stage"
      // YES! A chair positioned on the far side (away from stage, facing TOWARD the stage) faces the stage;
      // OR chairs on the half-arc whose facing direction points toward the stage!
      // Let's check: a chair at angle `a` around the table faces INWARD toward the table center (-cos a, -sin a).
      // So if the chair is on the side *away* from the stage (`a = worldStageAngle + Math.PI`),
      // it faces `worldStageAngle` — directly toward the stage!
      // And the chairs on the stage-side (`a = worldStageAngle`) have their backs to the stage, so they are removed!
      const centerAngleWorld = worldStageAngle + Math.PI;
      const span = Math.PI * 0.92; // ~165 deg arc on the side facing the stage
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0 : i / (count - 1) - 0.5;
        const worldAngle = centerAngleWorld + t * span;
        const localAngle = worldAngle - rad;
        const lx = rx * Math.cos(localAngle);
        const ly = ry * Math.sin(localAngle);
        const world = rotatePoint(lx, ly);
        // Chair backrest is at top (-y) in local space, so rot = worldAngleDeg - 90 faces inward/toward stage
        const faceDeg = ((worldAngle * 180) / Math.PI - 90 + 360) % 360;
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
          rotationDeg: faceDeg,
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

  // Square or Rectangle
  const hw = table.widthCm / 2;
  const hl = table.lengthCm / 2;

  if (table.stageFacingOnly) {
    // Pick the 1 or 2 edges whose inward-facing normal (facing toward table center & stage) aligns with dirToStage
    const edgeDefs = [
      { idx: 0, len: table.widthCm, rot: 0, inx: 0, iny: 1 },    // top edge: guest faces +y (down)
      { idx: 1, len: table.lengthCm, rot: 90, inx: -1, iny: 0 }, // right edge: guest faces -x (left)
      { idx: 2, len: table.widthCm, rot: 180, inx: 0, iny: -1 }, // bottom edge: guest faces -y (up)
      { idx: 3, len: table.lengthCm, rot: 270, inx: 1, iny: 0 }, // left edge: guest faces +x (right)
    ];

    // Rotate inward normal to world space and dot with dirToStage
    const scoredEdges = edgeDefs.map((e) => {
      const wnx = e.inx * cos - e.iny * sin;
      const wny = e.inx * sin + e.iny * cos;
      return { ...e, dot: wnx * ux + wny * uy };
    });

    // Keep edges with positive alignment (stage-facing half), fallback to best single edge
    let activeEdges = scoredEdges.filter((e) => e.dot > 0.15);
    if (activeEdges.length === 0) {
      activeEdges = [scoredEdges.sort((a, b) => b.dot - a.dot)[0]];
    }

    const totalLen = activeEdges.reduce((s, e) => s + e.len, 0);
    const alloc = activeEdges.map((e) => Math.floor((e.len / totalLen) * count));
    let rem = count - alloc.reduce((a, b) => a + b, 0);
    let k = 0;
    while (rem > 0) {
      alloc[k % activeEdges.length]++;
      rem--;
      k++;
    }

    let chairIdx = 0;
    activeEdges.forEach((edge, ai) => {
      const n = alloc[ai];
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n - 0.5;
        let lx = 0;
        let ly = 0;
        if (edge.idx === 0) {
          lx = t * table.widthCm;
          ly = -(hl + offset);
        } else if (edge.idx === 1) {
          lx = hw + offset;
          ly = t * table.lengthCm;
        } else if (edge.idx === 2) {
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

  // Standard 4-edge distribution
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
