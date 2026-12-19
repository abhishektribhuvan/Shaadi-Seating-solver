import type {
  DiningTable,
  Family,
  Guest,
  GuestRelationship,
  Point2D,
  TableShape,
  VenueBoundary,
  VenueConfig,
  VenueObject,
} from '../types/domain';
import { circleInsidePolygon, circleIntersectsPolygon } from './polygonGeometry';

export interface TableTypeSpec {
  shape: TableShape;
  capacity: number;
  widthCm: number;
  lengthCm: number;
}

export interface AutoArrangeOptions {
  shape: TableShape;
  tableWidthCm: number;
  tableLengthCm: number;
  capacityPerTable: number;
  tableTypes?: TableTypeSpec[]; // optional multi-type selection
  requestedTables: number;
  targetGuestCapacity: number;
  tableSpacingCm: number;
  walkwayWidthCm: number;
  zoneId: string | null;
  stageFacingOnly?: boolean;
  autoAdjustSpacing?: boolean;
  prioritizeNearStage?: boolean;
}

export interface ArrangeCandidate {
  patternName: string;
  tables: DiningTable[];
  totalCapacity: number;
  comfortScore: number;
  symmetryScore: number;
  utilizationScore: number;
  stageProximityScore: number;
  overallScore: number;
  effectiveSpacingCm: number;
}

export interface FamilyTableEstimate {
  recommendedTables: number;
  totalActiveGuests: number;
  smallFamiliesCount: number;
  largeFamiliesCount: number;
  summary: string;
}

/**
 * Automatically estimates how many tables are needed based on total families,
 * packing multiple small 2-member families together (respecting conflicts)
 * and matching larger families to larger/rectangular tables when available.
 */
export function estimateTablesFromFamilies(
  guests: Guest[],
  families: Family[],
  relationships: GuestRelationship[],
  tableTypes: TableTypeSpec[]
): FamilyTableEstimate {
  const active = guests.filter((g) => g.rsvpStatus !== 'declined');
  const maxCap = Math.max(4, ...tableTypes.map((t) => t.capacity));
  const avgCap =
    tableTypes.length > 0
      ? Math.round(tableTypes.reduce((s, t) => s + t.capacity, 0) / tableTypes.length)
      : 8;

  const famSizes = new Map<string, number>();
  let ungrouped = 0;
  for (const g of active) {
    if (g.familyId) famSizes.set(g.familyId, (famSizes.get(g.familyId) ?? 0) + 1);
    else ungrouped++;
  }

  let smallFamiliesCount = 0;
  let largeFamiliesCount = 0;
  const smallBlocks: { famId: string; size: number }[] = [];
  let dedicatedTables = 0;

  for (const [fid, sz] of famSizes.entries()) {
    if (sz <= 3) {
      smallFamiliesCount++;
      smallBlocks.push({ famId: fid, size: sz });
    } else if (sz >= avgCap - 1) {
      largeFamiliesCount++;
      dedicatedTables += Math.ceil(sz / maxCap);
    } else {
      smallBlocks.push({ famId: fid, size: sz });
    }
  }

  // First-fit bin packing for small families (checking family-to-family conflicts)
  const conflictSet = new Set<string>();
  for (const r of relationships) {
    if (
      r.sourceType === 'family' &&
      r.targetType === 'family' &&
      (r.relType === 'must_not_share_table' || r.relType === 'must_separate')
    ) {
      conflictSet.add(`${r.sourceId}|${r.targetId}`);
      conflictSet.add(`${r.targetId}|${r.sourceId}`);
    }
  }

  const bins: { used: number; fams: string[] }[] = [];
  for (const blk of smallBlocks.sort((a, b) => b.size - a.size)) {
    let placed = false;
    for (const bin of bins) {
      if (bin.used + blk.size <= avgCap) {
        const hasConflict = bin.fams.some((f) => conflictSet.has(`${f}|${blk.famId}`));
        if (!hasConflict) {
          bin.used += blk.size;
          bin.fams.push(blk.famId);
          placed = true;
          break;
        }
      }
    }
    if (!placed) bins.push({ used: blk.size, fams: [blk.famId] });
  }

  // Pack ungrouped guests into remaining bin space or new tables
  let remUngrouped = ungrouped;
  for (const bin of bins) {
    const free = avgCap - bin.used;
    if (free > 0 && remUngrouped > 0) {
      const take = Math.min(free, remUngrouped);
      bin.used += take;
      remUngrouped -= take;
    }
  }
  const extraTables = Math.ceil(remUngrouped / avgCap);
  const recommendedTables = Math.max(1, dedicatedTables + bins.length + extraTables);

  return {
    recommendedTables,
    totalActiveGuests: active.length,
    smallFamiliesCount,
    largeFamiliesCount,
    summary: `${recommendedTables} tables recommended for ${active.length} guests across ${families.length} families (${smallFamiliesCount} small families packed together).`,
  };
}

function getStagePoint(venue: VenueConfig, objects: VenueObject[]): Point2D {
  const stage = objects.find((o) => !o.isHidden && o.objectType === 'stage');
  return stage ? { x: stage.xCm, y: stage.yCm } : { x: venue.widthCm * 0.5, y: 120 };
}

function isPositionValid(
  venue: VenueConfig,
  area: Point2D[],
  cand: DiningTable,
  placed: DiningTable[],
  boundaries: VenueBoundary[],
  objects: VenueObject[]
): boolean {
  const footR = Math.max(cand.widthCm, cand.lengthCm) * 0.5 + 30;
  const fullR = footR + 20;

  if (
    cand.xCm - fullR < 0 ||
    cand.yCm - fullR < 0 ||
    cand.xCm + fullR > venue.widthCm ||
    cand.yCm + fullR > venue.lengthCm
  ) {
    return false;
  }

  if (area.length >= 3 && !circleInsidePolygon({ x: cand.xCm, y: cand.yCm }, footR, area)) {
    return false;
  }

  for (const b of boundaries) {
    if (b.isHidden) continue;
    if (
      (b.boundaryType === 'restricted' || b.boundaryType === 'walkway') &&
      circleIntersectsPolygon({ x: cand.xCm, y: cand.yCm }, footR, b.points)
    ) {
      return false;
    }
  }

  for (const obj of objects) {
    if (obj.isHidden || !obj.isObstacle) continue;
    const left = obj.xCm - obj.widthCm / 2;
    const right = obj.xCm + obj.widthCm / 2;
    const top = obj.yCm - obj.lengthCm / 2;
    const bottom = obj.yCm + obj.lengthCm / 2;
    const cx = Math.max(left, Math.min(cand.xCm, right));
    const cy = Math.max(top, Math.min(cand.yCm, bottom));
    if (Math.hypot(cand.xCm - cx, cand.yCm - cy) < footR) {
      return false;
    }
  }

  for (const other of placed) {
    const otherR = Math.max(other.widthCm, other.lengthCm) * 0.5 + 30;
    const minDist =
      footR + otherR + Math.min(cand.minClearanceCm, other.minClearanceCm) * 0.5;
    if (Math.hypot(cand.xCm - other.xCm, cand.yCm - other.yCm) < minDist) {
      return false;
    }
  }

  return true;
}

function makeTable(
  idx: number,
  lockedCount: number,
  xCm: number,
  yCm: number,
  spec: TableTypeSpec,
  spacingCm: number,
  opts: AutoArrangeOptions
): DiningTable {
  return {
    id: `tbl_arr_${Date.now()}_${idx}`,
    kind: 'table',
    name: `Table ${lockedCount + idx}`,
    shape: spec.shape,
    xCm,
    yCm,
    widthCm: spec.widthCm,
    lengthCm: spec.lengthCm,
    rotationDeg: 0,
    capacity: spec.capacity,
    chairSpacingCm: 15,
    minClearanceCm: spacingCm,
    color: '#ffffff',
    styleName: 'classic',
    isAccessible: idx === 1,
    stageFacingOnly: Boolean(opts.stageFacingOnly),
    zoneId: opts.zoneId,
    isLocked: false,
    isHidden: false,
    hasCustomConfig: false,
  };
}

function scoreCandidate(
  patternName: string,
  venue: VenueConfig,
  stagePos: Point2D,
  locked: DiningTable[],
  newlyPlaced: DiningTable[],
  desiredTables: number,
  effectiveSpacingCm: number
): ArrangeCandidate {
  const tables = [...locked, ...newlyPlaced];
  const totalCapacity = tables.reduce((acc, t) => acc + t.capacity, 0);

  let nnSum = 0;
  let nnCount = 0;
  for (const t of newlyPlaced) {
    let best = Infinity;
    for (const o of tables) {
      if (o.id === t.id) continue;
      best = Math.min(best, Math.hypot(t.xCm - o.xCm, t.yCm - o.yCm));
    }
    if (best < Infinity) {
      nnSum += Math.min(1, best / (t.widthCm + t.minClearanceCm + 90));
      nnCount++;
    }
  }
  const comfortScore = nnCount > 0 ? (nnSum / nnCount) * 100 : 85;

  const midX = venue.widthCm * 0.5;
  let symAcc = 0;
  for (const t of newlyPlaced) {
    const mx = 2 * midX - t.xCm;
    let best = Infinity;
    for (const o of newlyPlaced) {
      best = Math.min(best, Math.hypot(mx - o.xCm, t.yCm - o.yCm));
    }
    symAcc += Math.max(0, 1 - best / 300);
  }
  const symmetryScore = newlyPlaced.length > 0 ? (symAcc / newlyPlaced.length) * 100 : 0;

  const maxDiag = Math.hypot(venue.widthCm, venue.lengthCm) || 1;
  const avgStageDist =
    newlyPlaced.length > 0
      ? newlyPlaced.reduce(
          (s, t) => s + Math.hypot(t.xCm - stagePos.x, t.yCm - stagePos.y),
          0
        ) / newlyPlaced.length
      : maxDiag;
  const stageProximityScore = Math.max(0, (1 - avgStageDist / maxDiag) * 100);

  const utilizationScore =
    desiredTables > 0
      ? Math.min(1, newlyPlaced.length / desiredTables) * 100
      : newlyPlaced.length > 0
        ? 100
        : 0;

  const overallScore =
    0.4 * utilizationScore +
    0.25 * stageProximityScore +
    0.2 * comfortScore +
    0.15 * symmetryScore;

  return {
    patternName,
    tables,
    totalCapacity,
    comfortScore,
    symmetryScore,
    utilizationScore,
    stageProximityScore,
    overallScore,
    effectiveSpacingCm,
  };
}

export function runLocalAutoArrange(
  venue: VenueConfig,
  boundaries: VenueBoundary[],
  objects: VenueObject[],
  existingTables: DiningTable[],
  opts: AutoArrangeOptions
): ArrangeCandidate[] {
  const locked = existingTables.filter((t) => t.isLocked);
  const stagePos = getStagePoint(venue, objects);
  const usable = boundaries.find((b) => !b.isHidden && b.boundaryType === 'usable');
  const area: Point2D[] = usable?.points ?? [
    { x: 0, y: 0 },
    { x: venue.widthCm, y: 0 },
    { x: venue.widthCm, y: venue.lengthCm },
    { x: 0, y: venue.lengthCm },
  ];

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of area) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }

  const types: TableTypeSpec[] =
    opts.tableTypes && opts.tableTypes.length > 0
      ? opts.tableTypes
      : [
          {
            shape: opts.shape,
            capacity: opts.capacityPerTable,
            widthCm: opts.tableWidthCm,
            lengthCm: opts.tableLengthCm,
          },
        ];

  let desired = opts.requestedTables;
  if (desired <= 0 && opts.targetGuestCapacity > 0) {
    const avgCap = types.reduce((s, t) => s + t.capacity, 0) / types.length;
    desired = Math.ceil(opts.targetGuestCapacity / Math.max(1, avgCap));
  }
  if (desired <= 0) desired = 12;

  const maxW = Math.max(...types.map((t) => t.widthCm));
  const maxL = Math.max(...types.map((t) => t.lengthCm));

  const tryWithSpacing = (spacingCm: number, walkwayCm: number) => {
    const stepX = maxW + 65 + spacingCm * 0.6;
    const stepY = maxL + 65 + spacingCm * 0.6;
    const pad = Math.max(maxW, maxL) * 0.5 + 40;

    // Generate candidate grid points and sort by distance to Main Stage if prioritized!
    const gridSlots: Point2D[] = [];
    for (let y = minY + pad; y <= maxY - pad; y += stepY) {
      for (let x = minX + pad; x <= maxX - pad; x += stepX) {
        gridSlots.push({ x, y });
      }
    }
    if (opts.prioritizeNearStage !== false) {
      gridSlots.sort(
        (a, b) =>
          Math.hypot(a.x - stagePos.x, a.y - stagePos.y) -
          Math.hypot(b.x - stagePos.x, b.y - stagePos.y)
      );
    }

    const buildStagePriorityGrid = () => {
      const placed: DiningTable[] = [];
      const all = [...locked];
      for (const pt of gridSlots) {
        if (placed.length >= desired) break;
        const spec = types[placed.length % types.length];
        const t = makeTable(placed.length + 1, locked.length, pt.x, pt.y, spec, spacingCm, opts);
        if (isPositionValid(venue, area, t, all, boundaries, objects)) {
          placed.push(t);
          all.push(t);
        }
      }
      return placed;
    };

    const buildSymmetrical = () => {
      const placed: DiningTable[] = [];
      const all = [...locked];
      const midX = (minX + maxX) * 0.5;
      const ys: number[] = [];
      for (let y = minY + pad; y <= maxY - pad; y += stepY) ys.push(y);
      if (opts.prioritizeNearStage !== false) {
        ys.sort((a, b) => Math.abs(a - stagePos.y) - Math.abs(b - stagePos.y));
      }
      for (const y of ys) {
        for (
          let dx = walkwayCm * 0.5 + pad;
          midX + dx <= maxX - pad && placed.length < desired;
          dx += stepX
        ) {
          for (const side of [-1, 1]) {
            if (placed.length >= desired) break;
            const spec = types[placed.length % types.length];
            const t = makeTable(
              placed.length + 1,
              locked.length,
              midX + side * dx,
              y,
              spec,
              spacingCm,
              opts
            );
            if (isPositionValid(venue, area, t, all, boundaries, objects)) {
              placed.push(t);
              all.push(t);
            }
          }
        }
      }
      return placed;
    };

    const buildCircular = () => {
      const placed: DiningTable[] = [];
      const all = [...locked];
      const cx = stagePos.x;
      const cy = Math.min(maxY - pad, Math.max(minY + pad, stagePos.y + 300));
      const maxR = Math.hypot(maxX - minX, maxY - minY);
      const ringStep = Math.max(maxW, maxL) + 70 + spacingCm * 0.55;
      for (let r = ringStep * 0.9; r <= maxR && placed.length < desired; r += ringStep) {
        const slots = Math.max(5, Math.floor((2 * Math.PI * r) / ringStep));
        for (let k = 0; k < slots && placed.length < desired; k++) {
          const ang = (Math.PI * k) / Math.max(1, slots - 1); // arc facing stage!
          const spec = types[placed.length % types.length];
          const t = makeTable(
            placed.length + 1,
            locked.length,
            cx + r * Math.cos(ang),
            cy + r * Math.sin(ang),
            spec,
            spacingCm,
            opts
          );
          if (isPositionValid(venue, area, t, all, boundaries, objects)) {
            placed.push(t);
            all.push(t);
          }
        }
      }
      return placed;
    };

    return [
      scoreCandidate('Stage-Priority Grid', venue, stagePos, locked, buildStagePriorityGrid(), desired, spacingCm),
      scoreCandidate('Symmetrical Aisle', venue, stagePos, locked, buildSymmetrical(), desired, spacingCm),
      scoreCandidate('Stage-Arc Banquet', venue, stagePos, locked, buildCircular(), desired, spacingCm),
    ];
  };

  let bestCandidates = tryWithSpacing(opts.tableSpacingCm, opts.walkwayWidthCm);

  // Automatic spacing & walkable area adjustment if desired tables didn't fit
  if (opts.autoAdjustSpacing !== false) {
    const bestCount = Math.max(...bestCandidates.map((c) => c.tables.length - locked.length));
    if (bestCount < desired) {
      for (const factor of [0.8, 0.65]) {
        const adjSpacing = Math.max(55, opts.tableSpacingCm * factor);
        const adjWalkway = Math.max(100, opts.walkwayWidthCm * factor);
        const retry = tryWithSpacing(adjSpacing, adjWalkway);
        const retryCount = Math.max(...retry.map((c) => c.tables.length - locked.length));
        if (retryCount > bestCount) {
          bestCandidates = retry;
          if (retryCount >= desired) break;
        }
      }
    }
  }

  return bestCandidates.sort((a, b) => b.overallScore - a.overallScore);
}
