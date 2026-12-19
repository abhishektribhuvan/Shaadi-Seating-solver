import type {
  Chair,
  DiningTable,
  Family,
  Guest,
  GuestRelationship,
  Point2D,
  TableShape,
  VenueBoundary,
  VenueConfig,
  VenueObject,
  VenueZone,
} from '../types/domain';
import { generateChairsForTable } from './chairGeometry';
import { circleInsidePolygon, circleIntersectsPolygon } from './polygonGeometry';
import { validateSeatingPlan } from './seatingOptimizerEngine';
import type { SeatingPlanSummary } from '../types/domain';

export interface UnifiedArrangeOptions {
  maxSeatsPerTable: number; // Hard cap per table (e.g. 8 or 10)
  preferredShape: 'auto' | 'round' | 'rectangle';
  stageFacingOnly?: boolean;
  keepEldersNearbyNotSameTable?: boolean;
  tableSpacingCm?: number;
  walkwayWidthCm?: number;
}

class DSU {
  private parent: number[];
  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i);
  }
  find(x: number): number {
    while (this.parent[x] !== x) {
      this.parent[x] = this.parent[this.parent[x]];
      x = this.parent[x];
    }
    return x;
  }
  unite(a: number, b: number) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent[rb] = ra;
  }
}

function tableDimsForCapacity(
  cap: number,
  pref: 'auto' | 'round' | 'rectangle'
): { shape: TableShape; w: number; l: number } {
  // Smart shape selection by seat count:
  // <= 4: Round, 5-6: Big Round, >= 7 (8+): Rectangle
  const shape: TableShape =
    pref === 'auto' ? (cap >= 7 ? 'rectangle' : 'round') : pref;
  if (shape === 'rectangle') {
    const w = cap <= 6 ? 190 : cap <= 8 ? 235 : cap <= 10 ? 265 : 300;
    return { shape, w, l: 106.7 };
  }
  const d = cap <= 4 ? 115 : cap <= 6 ? 148 : cap <= 8 ? 162 : 180;
  return { shape, w: d, l: d };
}

function isSlotValid(
  venue: VenueConfig,
  area: Point2D[],
  x: number,
  y: number,
  w: number,
  l: number,
  spacingCm: number,
  placed: DiningTable[],
  boundaries: VenueBoundary[],
  objects: VenueObject[]
): boolean {
  const footR = Math.max(w, l) * 0.5 + 28;
  const fullR = footR + 15;

  if (x - fullR < 0 || y - fullR < 0 || x + fullR > venue.widthCm || y + fullR > venue.lengthCm) {
    return false;
  }
  if (area.length >= 3 && !circleInsidePolygon({ x, y }, footR, area)) {
    return false;
  }
  for (const b of boundaries) {
    if (b.isHidden) continue;
    if (
      (b.boundaryType === 'restricted' || b.boundaryType === 'walkway') &&
      circleIntersectsPolygon({ x, y }, footR, b.points)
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
    const cx = Math.max(left, Math.min(x, right));
    const cy = Math.max(top, Math.min(y, bottom));
    if (Math.hypot(x - cx, y - cy) < footR) return false;
  }
  for (const o of placed) {
    const oR = Math.max(o.widthCm, o.lengthCm) * 0.5 + 28;
    const minDist = footR + oR + spacingCm * 0.45;
    if (Math.hypot(x - o.xCm, y - o.yCm) < minDist) return false;
  }
  return true;
}

function expandEntity(
  type: 'guest' | 'family' | 'group',
  id: string,
  guests: Guest[],
  guestIdx: Map<string, number>
): number[] {
  if (type === 'guest') {
    const idx = guestIdx.get(id);
    return idx !== undefined ? [idx] : [];
  }
  if (type === 'family') return guests.flatMap((g, i) => (g.familyId === id ? [i] : []));
  return guests.flatMap((g, i) => (g.groupIds.includes(id) ? [i] : []));
}

export function runUnifiedAutoArrangeAndSeat(
  venue: VenueConfig,
  boundaries: VenueBoundary[],
  objects: VenueObject[],
  zones: VenueZone[],
  existingTables: DiningTable[],
  guests: Guest[],
  families: Family[],
  relationships: GuestRelationship[],
  opts: UnifiedArrangeOptions
): {
  tables: DiningTable[];
  chairs: Chair[];
  summary: SeatingPlanSummary;
} {
  const maxSeats = Math.max(4, Math.min(14, opts.maxSeatsPerTable || 8));
  const keepEldersNearby = opts.keepEldersNearbyNotSameTable ?? true;
  const stage = objects.find((o) => !o.isHidden && o.objectType === 'stage');
  const stagePos: Point2D = stage ? { x: stage.xCm, y: stage.yCm } : { x: venue.widthCm * 0.5, y: 120 };
  const vipZone = zones.find((z) => !z.isHidden && z.zoneType === 'vip');

  const activeGuests = guests.filter((g) => g.rsvpStatus !== 'declined');
  const G = activeGuests.length;
  const guestIdx = new Map(activeGuests.map((g, i) => [g.id, i]));
  const familyMap = new Map(families.map((f) => [f.id, f]));

  // 1. DSU for must_sit_together & child-guardian + conflict matrix
  const dsu = new DSU(G);
  const conflict: boolean[][] = Array.from({ length: G }, () => Array(G).fill(false));

  for (let i = 0; i < G; i++) {
    const gi = activeGuests[i];
    if ((gi.ageCategory === 'child' || gi.ageCategory === 'infant') && gi.guardianGuestId) {
      const gIdx = guestIdx.get(gi.guardianGuestId);
      if (gIdx !== undefined) dsu.unite(i, gIdx);
    }
  }
  for (const rel of relationships) {
    const srcs = expandEntity(rel.sourceType, rel.sourceId, activeGuests, guestIdx);
    const dsts = expandEntity(rel.targetType, rel.targetId, activeGuests, guestIdx);
    for (const si of srcs) {
      for (const di of dsts) {
        if (si === di) continue;
        if (rel.relType === 'must_sit_together') dsu.unite(si, di);
        else if (rel.relType === 'must_not_share_table' || rel.relType === 'must_separate') {
          conflict[si][di] = conflict[di][si] = true;
        }
      }
    }
  }

  // 2. Build Table Buckets (each family gets its own table(s); Bride's friends separate from Groom's friends)
  interface TableBucket {
    id: string;
    label: string;
    memberIndices: number[];
    isVip: boolean;
    isAccessible: boolean;
    nearBucketId?: string; // for overflow small table or elders table!
    isOverflow?: boolean;
  }

  const buckets: TableBucket[] = [];
  const assignedToBucket = new Set<number>();

  // Helper to split a list of guest indices into conflict-free chunks of <= maxSeats, creating overflow buckets
  const createBucketsForGroup = (
    baseId: string,
    baseLabel: string,
    indices: number[],
    isVip: boolean,
    anchorId?: string
  ) => {
    if (indices.length === 0) return;

    // Partition into conflict-free sub-lists while keeping DSU atomic units together!
    const unitMap = new Map<number, number[]>();
    for (const gi of indices) {
      const root = dsu.find(gi);
      if (!unitMap.has(root)) unitMap.set(root, []);
      unitMap.get(root)!.push(gi);
    }
    const subLists: number[][] = [];
    for (const unit of unitMap.values()) {
      let placed = false;
      for (const sl of subLists) {
        if (
          sl.length + unit.length <= maxSeats &&
          !unit.some((gi) => sl.some((other) => conflict[gi][other]))
        ) {
          sl.push(...unit);
          placed = true;
          break;
        }
      }
      if (!placed) subLists.push([...unit]);
    }

    let primaryBucketId = anchorId;
    subLists.forEach((chunk, idx) => {
      const bId = `${baseId}_${idx}`;
      const isOverflow = idx > 0 || Boolean(anchorId);
      const suffix = idx === 0 ? '' : ` (Overflow ${idx})`;
      buckets.push({
        id: bId,
        label: `${baseLabel}${suffix}`,
        memberIndices: chunk,
        isVip,
        isAccessible: chunk.some((m) => activeGuests[m].needsWheelchair),
        nearBucketId: idx === 0 ? anchorId : primaryBucketId,
        isOverflow,
      });
      if (idx === 0 && !primaryBucketId) primaryBucketId = bId;
    });
    return primaryBucketId;
  };

  // Group by Family first (each family gets dedicated table(s))
  const famGroups = new Map<string, { main: number[]; elders: number[] }>();
  for (let i = 0; i < G; i++) {
    const g = activeGuests[i];
    if (!g.familyId) continue;
    assignedToBucket.add(i);
    if (!famGroups.has(g.familyId)) famGroups.set(g.familyId, { main: [], elders: [] });
    const entry = famGroups.get(g.familyId)!;
    // Keep elder together with spouse if must_sit_together with non-elder, otherwise elders nearby
    const hasNonElderBound = activeGuests.some(
      (other, oi) => dsu.find(oi) === dsu.find(i) && other.ageCategory !== 'elderly'
    );
    if (keepEldersNearby && g.ageCategory === 'elderly' && !hasNonElderBound) {
      entry.elders.push(i);
    } else {
      entry.main.push(i);
    }
  }

  // Sort families VIP/largest first
  const sortedFams = Array.from(famGroups.entries()).sort((a, b) => {
    const vipA = a[1].main.some((m) => activeGuests[m].isVip) ? 1 : 0;
    const vipB = b[1].main.some((m) => activeGuests[m].isVip) ? 1 : 0;
    if (vipA !== vipB) return vipB - vipA;
    return b[1].main.length - a[1].main.length;
  });

  for (const [fid, { main, elders }] of sortedFams) {
    const fam = familyMap.get(fid);
    const famName = fam?.name ?? 'Family';
    const isVip = main.some((m) => activeGuests[m].isVip) || elders.some((m) => activeGuests[m].isVip);

    // Case A: If main has exactly maxSeats + 1 members (just 1 extra guest),
    // absorb that 1 extra guest by increasing that table's seats by +1 instead of spawning a new table.
    if (main.length === maxSeats + 1) {
      const canAllSitTogether = !main.some((a, i) =>
        main.slice(i + 1).some((b) => conflict[a][b])
      );
      if (canAllSitTogether) {
        const bId = `fam_${fid}_0`;
        buckets.push({
          id: bId,
          label: famName,
          memberIndices: [...main],
          isVip,
          isAccessible: main.some((m) => activeGuests[m].needsWheelchair),
          isOverflow: false,
        });
        if (elders.length > 0) {
          createBucketsForGroup(`fam_eld_${fid}`, `${famName} (Elders)`, elders, isVip, bId);
        }
        continue;
      }
    }

    // Case B: Split main into chunks of <= maxSeats
    const mainAnchor = createBucketsForGroup(`fam_${fid}`, famName, main, isVip);

    // If main produced an overflow bucket and this family also has an Elders group with room,
    // try placing those overflow members into the same family's Elders table (without violating conflicts).
    const remainingElders = [...elders];
    if (remainingElders.length > 0) {
      const overflowBuckets = buckets.filter(
        (b) => b.id.startsWith(`fam_${fid}_`) && b.id !== `fam_${fid}_0`
      );
      for (const ob of overflowBuckets) {
        if (remainingElders.length + ob.memberIndices.length <= maxSeats) {
          const canMerge = ob.memberIndices.every(
            (om) => !remainingElders.some((em) => conflict[om][em])
          );
          if (canMerge) {
            ob.memberIndices.push(...remainingElders);
            ob.label = `${famName} (Elders & Family)`;
            ob.isAccessible = ob.memberIndices.some((m) => activeGuests[m].needsWheelchair);
            remainingElders.length = 0;
            break;
          }
        }
      }
    }

    // If an overflow bucket has just 1 extra member and main table has no conflict, absorb +1 into main table!
    const lastOverflowIdx = buckets.findIndex(
      (b) => b.id.startsWith(`fam_${fid}_`) && b.id !== `fam_${fid}_0` && b.memberIndices.length === 1
    );
    if (lastOverflowIdx >= 0) {
      const mainB = buckets.find((b) => b.id === `fam_${fid}_0`);
      const singleMem = buckets[lastOverflowIdx].memberIndices[0];
      if (mainB && !mainB.memberIndices.some((m) => conflict[m][singleMem])) {
        mainB.memberIndices.push(singleMem);
        buckets.splice(lastOverflowIdx, 1);
      }
    }

    if (remainingElders.length > 0) {
      createBucketsForGroup(
        `fam_eld_${fid}`,
        `${famName} (Elders)`,
        remainingElders,
        isVip,
        mainAnchor
      );
    }
  }

  // Remaining Guests (Friends / Social Groups): separate Bride's Friends vs Groom's Friends vs Shared!
  const brideFriends: number[] = [];
  const groomFriends: number[] = [];
  const sharedFriends: number[] = [];

  for (let i = 0; i < G; i++) {
    if (assignedToBucket.has(i)) continue;
    const g = activeGuests[i];
    const txt = `${g.fullName} ${g.notes}`.toLowerCase();
    if (txt.includes('bride')) brideFriends.push(i);
    else if (txt.includes('groom')) groomFriends.push(i);
    else sharedFriends.push(i);
  }

  createBucketsForGroup('fr_bride', "Bride's Friends", brideFriends, false);
  createBucketsForGroup('fr_groom', "Groom's Friends", groomFriends, false);
  createBucketsForGroup('fr_shared', 'Friends & Guests', sharedFriends, false);

  // 3. Geometric Placement inside Usable Area (respecting locked tables, stage proximity, VIP zone, auto spacing)
  const lockedTables = existingTables.filter((t) => t.isLocked);
  const usable = boundaries.find((b) => !b.isHidden && b.boundaryType === 'usable');
  const area: Point2D[] = usable?.points ?? [
    { x: 0, y: 0 },
    { x: venue.widthCm, y: 0 },
    { x: venue.widthCm, y: venue.lengthCm },
    { x: 0, y: venue.lengthCm },
  ];

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of area) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }

  const placedTables: DiningTable[] = [...lockedTables];
  const bucketTablePos = new Map<string, Point2D>();
  const diagnostics: string[] = [];

  // Adaptive spacing based on remaining usable hall area and number of tables (neither too close nor too far)
  const areaW = Math.max(400, maxX - minX);
  const areaH = Math.max(400, maxY - minY);
  const areaPerTable = (areaW * areaH) / Math.max(1, buckets.length);
  const adaptiveSpacing = Math.max(
    70,
    Math.min(165, Math.sqrt(areaPerTable) - 210)
  );
  const baseSpacing = opts.tableSpacingCm ?? adaptiveSpacing;
  const midX = (minX + maxX) * 0.5;

  const placeBucket = (b: TableBucket, spacingCm: number): boolean => {
    // Allow +1 seat when a single extra member was absorbed
    const rawNeed = b.memberIndices.length;
    const cap = b.isOverflow
      ? Math.max(4, Math.min(maxSeats + 1, rawNeed <= 4 ? 4 : rawNeed <= 6 ? 6 : rawNeed))
      : Math.max(4, Math.min(maxSeats + 1, rawNeed <= 4 ? 4 : rawNeed <= 6 ? 6 : Math.max(rawNeed, 8)));
    const dims = tableDimsForCapacity(cap, opts.preferredShape);

    const stepX = Math.max(65, Math.round((dims.w + spacingCm * 0.85) / 2));
    const stepY = Math.max(65, Math.round((dims.l + spacingCm * 0.85) / 2));
    const pad = Math.max(dims.w, dims.l) * 0.5 + 32;
    const candidates: { x: number; y: number; score: number }[] = [];

    const anchorPos = b.nearBucketId ? bucketTablePos.get(b.nearBucketId) : null;

    // Generate symmetrical X offsets around midX so layout stays balanced left-to-right
    const xOffsets: number[] = [midX];
    for (let dx = stepX; midX + dx <= maxX - pad || midX - dx >= minX + pad; dx += stepX) {
      if (midX - dx >= minX + pad) xOffsets.push(midX - dx);
      if (midX + dx <= maxX - pad) xOffsets.push(midX + dx);
    }

    for (let y = minY + pad; y <= maxY - pad; y += stepY) {
      for (const x of xOffsets) {
        let sc = -Math.hypot(x - stagePos.x, y - stagePos.y) - Math.abs(x - midX) * 0.15;
        const footHalfW = dims.w * 0.5 + 25;
        const footHalfL = dims.l * 0.5 + 25;
        const inVip =
          vipZone &&
          Math.abs(x - vipZone.xCm) + footHalfW <= vipZone.widthCm * 0.5 &&
          Math.abs(y - vipZone.yCm) + footHalfL <= vipZone.lengthCm * 0.5;

        if (anchorPos) {
          sc = -Math.hypot(x - anchorPos.x, y - anchorPos.y) * 3.5;
          if (b.isVip && inVip) sc += 50000;
        } else if (b.isVip && vipZone) {
          if (inVip) sc += 100000; // Strictly prioritize placing VIP tables inside the changed VIP zone!
        } else if (!b.isVip && vipZone && inVip) {
          sc -= 50000; // Keep non-VIP tables out of VIP zone if space exists elsewhere
        }
        candidates.push({ x, y, score: sc });
      }
    }

    candidates.sort((a, b2) => b2.score - a.score);

    // If VIP zone was moved outside the usable boundary, still allow VIP tables inside VIP zone
    const effectiveArea: Point2D[] =
      b.isVip && vipZone
        ? [
            { x: vipZone.xCm - vipZone.widthCm * 0.5, y: vipZone.yCm - vipZone.lengthCm * 0.5 },
            { x: vipZone.xCm + vipZone.widthCm * 0.5, y: vipZone.yCm - vipZone.lengthCm * 0.5 },
            { x: vipZone.xCm + vipZone.widthCm * 0.5, y: vipZone.yCm + vipZone.lengthCm * 0.5 },
            { x: vipZone.xCm - vipZone.widthCm * 0.5, y: vipZone.yCm + vipZone.lengthCm * 0.5 },
          ]
        : area;

    for (const c of candidates) {
      const targetArea =
        b.isVip &&
        vipZone &&
        Math.abs(c.x - vipZone.xCm) + dims.w * 0.5 <= vipZone.widthCm * 0.5 &&
        Math.abs(c.y - vipZone.yCm) + dims.l * 0.5 <= vipZone.lengthCm * 0.5
          ? effectiveArea
          : area;
      if (
        isSlotValid(
          venue,
          targetArea,
          c.x,
          c.y,
          dims.w,
          dims.l,
          spacingCm,
          placedTables,
          boundaries,
          objects
        )
      ) {
        const tbl: DiningTable = {
          id: `tbl_auto_${b.id}`,
          kind: 'table',
          name: b.label,
          shape: dims.shape,
          xCm: c.x,
          yCm: c.y,
          widthCm: dims.w,
          lengthCm: dims.l,
          rotationDeg: 0,
          capacity: cap,
          chairSpacingCm: 15,
          minClearanceCm: spacingCm,
          color: b.isVip ? '#fefce8' : '#ffffff',
          styleName: b.isVip ? 'royal' : 'classic',
          isAccessible: b.isAccessible,
          stageFacingOnly: Boolean(opts.stageFacingOnly),
          zoneId: b.isVip && vipZone ? vipZone.id : null,
          isLocked: false,
          isHidden: false,
          hasCustomConfig: false,
        };
        placedTables.push(tbl);
        bucketTablePos.set(b.id, { x: c.x, y: c.y });
        return true;
      }
    }
    return false;
  };

  let currentSpacing = baseSpacing;
  const unplacedBuckets: TableBucket[] = [];

  for (const b of buckets) {
    let ok = placeBucket(b, currentSpacing);
    if (!ok) {
      // Auto-adjust spacing if tight
      ok = placeBucket(b, 55);
      if (ok) currentSpacing = 55;
    }
    if (!ok) unplacedBuckets.push(b);
  }

  if (unplacedBuckets.length > 0) {
    diagnostics.push(
      `${unplacedBuckets.length} table(s) could not fit in the current usable area — increase venue size or reduce spacing.`
    );
  }

  // 4. Generate chairs & assign guests to individual chairs
  const allChairs: Chair[] = [];
  const unassignedGuestIds: string[] = [];

  for (const tbl of placedTables) {
    const tChairs = generateChairsForTable(tbl, [], 'standard', '#e2e8f0', stagePos);
    const matchingBucket = buckets.find((b) => `tbl_auto_${b.id}` === tbl.id);
    if (matchingBucket) {
      const usedC = new Set<number>();
      for (const gi of matchingBucket.memberIndices) {
        const g = activeGuests[gi];
        let ci = -1;
        if (g.needsWheelchair) {
          ci = tChairs.findIndex((c, idx) => !usedC.has(idx) && c.isAccessible);
        }
        if (ci < 0) ci = tChairs.findIndex((_, idx) => !usedC.has(idx));
        if (ci >= 0) {
          usedC.add(ci);
          tChairs[ci] = { ...tChairs[ci], assignedGuestId: g.id };
        } else {
          unassignedGuestIds.push(g.id);
        }
      }
    }
    allChairs.push(...tChairs);
  }

  for (const ub of unplacedBuckets) {
    ub.memberIndices.forEach((gi) => unassignedGuestIds.push(activeGuests[gi].id));
  }

  const violations = validateSeatingPlan(activeGuests, relationships, placedTables, allChairs);
  const hasError = violations.some((v) => v.severity === 'error');
  const assignedCount = G - unassignedGuestIds.length;
  const score = G > 0 ? Math.round((assignedCount / G) * 100) : 100;

  return {
    tables: placedTables,
    chairs: allChairs,
    summary: {
      feasible: unassignedGuestIds.length === 0 && !hasError,
      satisfactionScore: score,
      diagnostics:
        diagnostics.length > 0
          ? diagnostics
          : [
              `Created ${placedTables.length} tables (separate family tables, Bride/Groom friend tables, and nearby elder/overflow tables).`,
            ],
      violations,
      unassignedGuestIds,
      changedAssignments: assignedCount,
      lastRunAt: new Date().toLocaleTimeString(),
    },
  };
}
