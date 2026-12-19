import type {
  Chair,
  DiningTable,
  Guest,
  GuestRelationship,
  Point2D,
  SeatingDiagnostic,
  SeatingPlanSummary,
} from '../types/domain';
import { generateChairsForTable } from './chairGeometry';

export interface OptimizeOptions {
  incrementalMode?: boolean;
  keepEldersNearbyNotSameTable?: boolean;
  autoExpandTableSeats?: boolean;
  maxExtraSeatsPerTable?: number;
  stagePos?: Point2D | null;
}

class DSU {
  private parent: number[];
  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i);
  }
  find(x: number): number {
    while (this.parent[x] != x) {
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
  if (type === 'family') {
    return guests.flatMap((g, i) => (g.familyId === id ? [i] : []));
  }
  return guests.flatMap((g, i) => (g.groupIds.includes(id) ? [i] : []));
}

export function validateSeatingPlan(
  guests: Guest[],
  relationships: GuestRelationship[],
  tables: DiningTable[],
  chairs: Chair[]
): SeatingDiagnostic[] {
  const violations: SeatingDiagnostic[] = [];
  const guestMap = new Map(guests.map((g) => [g.id, g]));
  const tableMap = new Map(tables.map((t) => [t.id, t]));
  const guestTable = new Map<string, string>();
  const tableCounts = new Map<string, number>();

  for (const ch of chairs) {
    if (!ch.assignedGuestId) continue;
    const g = guestMap.get(ch.assignedGuestId);
    if (!g) continue;
    if (ch.tableId) {
      guestTable.set(g.id, ch.tableId);
      tableCounts.set(ch.tableId, (tableCounts.get(ch.tableId) ?? 0) + 1);
      const tbl = tableMap.get(ch.tableId);
      if (g.needsWheelchair && !ch.isAccessible && !tbl?.isAccessible) {
        violations.push({
          rule: 'accessibility',
          severity: 'error',
          message: `${g.fullName} requires a wheelchair-accessible seat`,
        });
      }
      if (g.preferredZoneId && tbl?.zoneId && tbl.zoneId !== g.preferredZoneId) {
        violations.push({
          rule: 'zone_preference',
          severity: 'warning',
          message: `${g.fullName} is seated outside preferred zone`,
        });
      }
    }
  }

  for (const [tid, cnt] of tableCounts.entries()) {
    const tbl = tableMap.get(tid);
    if (tbl && cnt > tbl.capacity) {
      violations.push({
        rule: 'capacity',
        severity: 'error',
        message: `${tbl.name} exceeds capacity (${cnt}/${tbl.capacity})`,
      });
    }
  }

  const guestIdx = new Map(guests.map((g, i) => [g.id, i]));
  for (const rel of relationships) {
    const srcs = expandEntity(rel.sourceType, rel.sourceId, guests, guestIdx);
    const dsts = expandEntity(rel.targetType, rel.targetId, guests, guestIdx);
    for (const si of srcs) {
      for (const di of dsts) {
        if (si === di) continue;
        const g1 = guests[si];
        const g2 = guests[di];
        const t1 = guestTable.get(g1.id);
        const t2 = guestTable.get(g2.id);
        if (!t1 || !t2) continue;

        if (rel.relType === 'must_sit_together' && t1 !== t2) {
          violations.push({
            rule: 'must_sit_together',
            severity: 'error',
            message: `${g1.fullName} and ${g2.fullName} must sit together`,
          });
        } else if (
          (rel.relType === 'must_not_share_table' || rel.relType === 'must_separate') &&
          t1 === t2
        ) {
          violations.push({
            rule: 'conflict',
            severity: 'error',
            message: `${g1.fullName} and ${g2.fullName} must not share a table`,
          });
        } else if (rel.relType === 'must_nearby_tables' && t1 !== t2) {
          const tb1 = tableMap.get(t1);
          const tb2 = tableMap.get(t2);
          if (tb1 && tb2 && Math.hypot(tb1.xCm - tb2.xCm, tb1.yCm - tb2.yCm) > 450) {
            violations.push({
              rule: 'must_nearby_tables',
              severity: 'error',
              message: `${g1.fullName} and ${g2.fullName} must sit at nearby tables`,
            });
          }
        }
      }
    }
  }

  for (const g of guests) {
    if ((g.ageCategory === 'child' || g.ageCategory === 'infant') && g.guardianGuestId) {
      const t1 = guestTable.get(g.id);
      const t2 = guestTable.get(g.guardianGuestId);
      if (t1 && t2 && t1 !== t2) {
        violations.push({
          rule: 'child_guardian',
          severity: 'error',
          message: `${g.fullName} must sit with guardian`,
        });
      }
    }
  }

  return violations;
}

export function runLocalSeatingOptimizer(
  guests: Guest[],
  relationships: GuestRelationship[],
  tables: DiningTable[],
  chairs: Chair[],
  optionsOrIncremental: boolean | OptimizeOptions = false
): {
  updatedTables: DiningTable[];
  updatedChairs: Chair[];
  summary: SeatingPlanSummary;
} {
  const opts: OptimizeOptions =
    typeof optionsOrIncremental === 'boolean'
      ? { incrementalMode: optionsOrIncremental }
      : optionsOrIncremental;

  const incrementalMode = Boolean(opts.incrementalMode);
  const keepEldersNearby = opts.keepEldersNearbyNotSameTable ?? true;
  const autoExpandSeats = opts.autoExpandTableSeats ?? true;
  const maxExtraSeats = opts.maxExtraSeatsPerTable ?? 4;

  const workingTables = tables.map((t) => ({ ...t }));
  let workingChairs = chairs.map((c) => ({ ...c }));

  const activeGuests = guests.filter((g) => g.rsvpStatus !== 'declined');
  const G = activeGuests.length;
  const T = workingTables.length;

  const guestIdx = new Map(activeGuests.map((g, i) => [g.id, i]));
  const tableIdx = new Map(workingTables.map((t, i) => [t.id, i]));

  const rebuildTableChairs = () => {
    const map: number[][] = Array.from({ length: T }, () => []);
    workingChairs.forEach((c, ci) => {
      if (c.tableId && tableIdx.has(c.tableId)) {
        map[tableIdx.get(c.tableId)!].push(ci);
      }
    });
    return map;
  };
  let tableChairs = rebuildTableChairs();

  const diagnostics: string[] = [];

  // Build DSU for mandatory-together & child-guardian
  const dsu = new DSU(G);
  const conflict: boolean[][] = Array.from({ length: G }, () => Array(G).fill(false));
  const affinity: number[][] = Array.from({ length: G }, () => Array(G).fill(0));

  for (let i = 0; i < G; i++) {
    const gi = activeGuests[i];
    if ((gi.ageCategory === 'child' || gi.ageCategory === 'infant') && gi.guardianGuestId) {
      const gIdx = guestIdx.get(gi.guardianGuestId);
      if (gIdx !== undefined) dsu.unite(i, gIdx);
    }
    for (let j = i + 1; j < G; j++) {
      const gj = activeGuests[j];
      if (gi.familyId && gi.familyId === gj.familyId) {
        affinity[i][j] = affinity[j][i] += 10;
      }
      if (gi.groupIds.some((id) => gj.groupIds.includes(id))) {
        affinity[i][j] = affinity[j][i] += 4;
      }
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
        } else if (rel.relType === 'prefer_together') {
          affinity[si][di] = affinity[di][si] += 6 * rel.weight;
        }
      }
    }
  }

  // Group atomic DSU units
  const atomicMap = new Map<number, number[]>();
  for (let i = 0; i < G; i++) {
    const r = dsu.find(i);
    if (!atomicMap.has(r)) atomicMap.set(r, []);
    atomicMap.get(r)!.push(i);
  }

  const maxCapWithExpand =
    workingTables.reduce((m, t) => Math.max(m, t.capacity), 0) +
    (autoExpandSeats ? maxExtraSeats : 0);

  const atomicNodes = Array.from(atomicMap.values()).map((members) => ({
    members,
    needsWheelchair: members.some((m) => activeGuests[m].needsWheelchair),
    isElderlyUnit:
      keepEldersNearby &&
      members.every((m) => activeGuests[m].ageCategory === 'elderly' || activeGuests[m].needsElderlyComfort),
    familyId: activeGuests[members[0]].familyId,
    lockedTable: -1,
  }));

  // Impossibility check on atomic units
  for (const an of atomicNodes) {
    for (let a = 0; a < an.members.length; a++) {
      for (let b = a + 1; b < an.members.length; b++) {
        if (conflict[an.members[a]][an.members[b]]) {
          diagnostics.push(
            `Impossible constraint: ${activeGuests[an.members[a]].fullName} and ${activeGuests[an.members[b]].fullName} must both sit together and not share a table.`
          );
          return {
            updatedTables: workingTables,
            updatedChairs: workingChairs,
            summary: {
              feasible: false,
              satisfactionScore: 0,
              diagnostics,
              violations: [],
              unassignedGuestIds: activeGuests.map((g) => g.id),
              changedAssignments: 0,
              lastRunAt: new Date().toLocaleTimeString(),
            },
          };
        }
      }
    }
    if (an.members.length > maxCapWithExpand && T > 0) {
      diagnostics.push(
        `Impossible constraint: Mandatory group of ${an.members.length} exceeds max table capacity (${maxCapWithExpand}).`
      );
      return {
        updatedTables: workingTables,
        updatedChairs: workingChairs,
        summary: {
          feasible: false,
          satisfactionScore: 0,
          diagnostics,
          violations: [],
          unassignedGuestIds: activeGuests.map((g) => g.id),
          changedAssignments: 0,
          lastRunAt: new Date().toLocaleTimeString(),
        },
      };
    }
  }

  // Track locked & previous assignments
  const prevTable = Array(G).fill(-1);
  const lockedChair = Array(G).fill(-1);
  workingChairs.forEach((c, ci) => {
    if (c.assignedGuestId && guestIdx.has(c.assignedGuestId) && c.tableId && tableIdx.has(c.tableId)) {
      const gi = guestIdx.get(c.assignedGuestId)!;
      const ti = tableIdx.get(c.tableId)!;
      prevTable[gi] = ti;
      if (c.isLocked) lockedChair[gi] = ci;
    }
  });

  for (const an of atomicNodes) {
    for (const m of an.members) {
      if (lockedChair[m] >= 0) an.lockedTable = prevTable[m];
    }
  }

  const tableUsed = Array(T).fill(0);
  const tableGuests: number[][] = Array.from({ length: T }, () => []);
  const placedAtomics = new Set<number>();

  const hasConflictAtTable = (members: number[], t: number) =>
    members.some((m) => tableGuests[t].some((og) => conflict[m][og]));

  const expandTableIfAllowed = (t: number, neededTotal: number): boolean => {
    if (!autoExpandSeats || workingTables[t].isLocked) return false;
    const currentCap = workingTables[t].capacity;
    if (neededTotal <= currentCap) return true;
    if (neededTotal - currentCap > maxExtraSeats) return false;

    const oldTableChairs = workingChairs.filter((c) => c.tableId === workingTables[t].id);
    const otherChairs = workingChairs.filter((c) => c.tableId !== workingTables[t].id);
    workingTables[t] = { ...workingTables[t], capacity: neededTotal };
    const regen = generateChairsForTable(
      workingTables[t],
      oldTableChairs,
      'standard',
      '#e2e8f0',
      opts.stagePos
    );
    workingChairs = [...otherChairs, ...regen];
    tableChairs = rebuildTableChairs();
    diagnostics.push(
      `Expanded ${workingTables[t].name} from ${currentCap} to ${neededTotal} seats to keep family together.`
    );
    return true;
  };

  const placeAtomicAt = (ai: number, t: number) => {
    const an = atomicNodes[ai];
    placedAtomics.add(ai);
    tableUsed[t] += an.members.length;
    tableGuests[t].push(...an.members);
  };

  // 1. Place locked atomic units first
  atomicNodes.forEach((an, ai) => {
    if (an.lockedTable >= 0) {
      const t = an.lockedTable;
      const cap = workingTables[t].capacity;
      if (tableUsed[t] + an.members.length <= cap || expandTableIfAllowed(t, tableUsed[t] + an.members.length)) {
        placeAtomicAt(ai, t);
      }
    }
  });

  // 2. Group non-elderly atomic units by familyId so entire families sit together!
  const familyMainUnits = new Map<string, number[]>();
  const familyElderUnits = new Map<string, number[]>();
  const nonFamilyUnits: number[] = [];

  atomicNodes.forEach((an, ai) => {
    if (placedAtomics.has(ai)) return;
    if (an.familyId) {
      if (an.isElderlyUnit) {
        if (!familyElderUnits.has(an.familyId)) familyElderUnits.set(an.familyId, []);
        familyElderUnits.get(an.familyId)!.push(ai);
      } else {
        if (!familyMainUnits.has(an.familyId)) familyMainUnits.set(an.familyId, []);
        familyMainUnits.get(an.familyId)!.push(ai);
      }
    } else {
      nonFamilyUnits.push(ai);
    }
  });

  const familyMainTable = new Map<string, number>();

  // Sort families largest-first so large families claim full tables cleanly
  const sortedFamilyEntries = Array.from(familyMainUnits.entries()).sort((a, b) => {
    const szA = a[1].reduce((s, ai) => s + atomicNodes[ai].members.length, 0);
    const szB = b[1].reduce((s, ai) => s + atomicNodes[ai].members.length, 0);
    return szB - szA;
  });

  for (const [famId, unitIds] of sortedFamilyEntries) {
    const allFamMembers = unitIds.flatMap((ai) => atomicNodes[ai].members);
    const totalFamSize = allFamMembers.length;

    // Try placing the ENTIRE family on a single table (expanding up to maxExtraSeats if needed)
    let bestSingleT = -1;
    let bestSingleScore = -Infinity;
    for (let t = 0; t < T; t++) {
      if (hasConflictAtTable(allFamMembers, t)) continue;
      const cap = workingTables[t].capacity;
      const needed = tableUsed[t] + totalFamSize;
      const canFit =
        needed <= cap || (autoExpandSeats && !workingTables[t].isLocked && needed - cap <= maxExtraSeats);
      if (!canFit) continue;

      let sc = 0;
      if (tableUsed[t] === 0) sc += 20; // prefer dedicated clean table for whole family
      if (needed <= cap) sc += 10; // prefer without needing expansion
      const famZone = activeGuests[allFamMembers[0]].preferredZoneId;
      if (famZone && workingTables[t].zoneId === famZone) sc += 8;
      if (incrementalMode && prevTable[allFamMembers[0]] === t) sc += 15;
      if (sc > bestSingleScore) {
        bestSingleScore = sc;
        bestSingleT = t;
      }
    }

    if (bestSingleT >= 0) {
      expandTableIfAllowed(bestSingleT, tableUsed[bestSingleT] + totalFamSize);
      unitIds.forEach((ai) => placeAtomicAt(ai, bestSingleT));
      familyMainTable.set(famId, bestSingleT);
      continue;
    }

    // Family is larger than any single table: place chunks on nearest adjacent tables!
    let anchorT = -1;
    const remainingUnits = [...unitIds];
    while (remainingUnits.length > 0) {
      // Pick table with most space (or nearest to anchorT)
      let chosenT = -1;
      let bestScore = -Infinity;
      for (let t = 0; t < T; t++) {
        const free = workingTables[t].capacity - tableUsed[t];
        if (free <= 0) continue;
        // Check if at least the next unit fits
        const nextUnit = atomicNodes[remainingUnits[0]];
        if (nextUnit.members.length > free || hasConflictAtTable(nextUnit.members, t)) continue;

        let sc = free * 2;
        if (anchorT >= 0) {
          const dist = Math.hypot(
            workingTables[t].xCm - workingTables[anchorT].xCm,
            workingTables[t].yCm - workingTables[anchorT].yCm
          );
          sc -= dist * 0.05; // strongly prefer nearest table!
        } else if (tableUsed[t] === 0) {
          sc += 15;
        }
        if (sc > bestScore) {
          bestScore = sc;
          chosenT = t;
        }
      }

      if (chosenT < 0) break;
      if (anchorT < 0) {
        anchorT = chosenT;
        familyMainTable.set(famId, anchorT);
      }

      // Pack as many units of this family as fit into chosenT
      for (let k = 0; k < remainingUnits.length; ) {
        const ai = remainingUnits[k];
        const an = atomicNodes[ai];
        if (
          tableUsed[chosenT] + an.members.length <= workingTables[chosenT].capacity &&
          !hasConflictAtTable(an.members, chosenT)
        ) {
          placeAtomicAt(ai, chosenT);
          remainingUnits.splice(k, 1);
        } else {
          k++;
        }
      }
    }
  }

  // 3. Place Family Elders on a NEARBY table (NOT on the same table as their main family!)
  for (const [famId, elderUnitIds] of familyElderUnits.entries()) {
    const mainT = familyMainTable.get(famId) ?? -1;
    const elderMembers = elderUnitIds.flatMap((ai) => atomicNodes[ai].members);
    const needWc = elderMembers.some((m) => activeGuests[m].needsWheelchair);

    let bestNearbyT = -1;
    let bestScore = -Infinity;

    for (let t = 0; t < T; t++) {
      if (mainT >= 0 && t === mainT) continue; // Keep elders on a nearby table, not the same table!
      if (hasConflictAtTable(elderMembers, t)) continue;
      const needed = tableUsed[t] + elderMembers.length;
      const canFit =
        needed <= workingTables[t].capacity ||
        (autoExpandSeats && !workingTables[t].isLocked && needed - workingTables[t].capacity <= maxExtraSeats);
      if (!canFit) continue;

      let sc = 0;
      if (needWc && (workingTables[t].isAccessible || tableChairs[t].some((ci) => workingChairs[ci].isAccessible))) {
        sc += 25;
      }
      if (mainT >= 0) {
        const dist = Math.hypot(
          workingTables[t].xCm - workingTables[mainT].xCm,
          workingTables[t].yCm - workingTables[mainT].yCm
        );
        sc -= dist * 0.04; // closest table to their family!
      }
      // Prefer tables that already have elders from another family rather than splitting
      if (tableUsed[t] > 0 && tableGuests[t].every((g) => activeGuests[g].ageCategory === 'elderly')) {
        sc += 6;
      }
      if (sc > bestScore) {
        bestScore = sc;
        bestNearbyT = t;
      }
    }

    if (bestNearbyT >= 0) {
      expandTableIfAllowed(bestNearbyT, tableUsed[bestNearbyT] + elderMembers.length);
      elderUnitIds.forEach((ai) => placeAtomicAt(ai, bestNearbyT));
    } else {
      // Fallback: put elders in remaining units so they are still seated
      nonFamilyUnits.push(...elderUnitIds);
    }
  }

  // 4. Place remaining non-family / group units + fallback into partially filled tables
  const remainingAll = [...nonFamilyUnits];
  atomicNodes.forEach((_, ai) => {
    if (!placedAtomics.has(ai) && !remainingAll.includes(ai)) remainingAll.push(ai);
  });

  // Sort by wheelchair & size
  remainingAll.sort((a, b) => {
    if (atomicNodes[a].needsWheelchair !== atomicNodes[b].needsWheelchair) {
      return atomicNodes[a].needsWheelchair ? -1 : 1;
    }
    return atomicNodes[b].members.length - atomicNodes[a].members.length;
  });

  for (const ai of remainingAll) {
    if (placedAtomics.has(ai)) continue;
    const an = atomicNodes[ai];
    let bestT = -1;
    let bestSc = -Infinity;

    for (let t = 0; t < T; t++) {
      const cap = workingTables[t].capacity;
      if (tableUsed[t] + an.members.length > cap) continue;
      if (hasConflictAtTable(an.members, t)) continue;

      let sc = 0;
      if (
        an.needsWheelchair &&
        (workingTables[t].isAccessible || tableChairs[t].some((ci) => workingChairs[ci].isAccessible))
      ) {
        sc += 20;
      }
      for (const m of an.members) {
        for (const og of tableGuests[t]) sc += affinity[m][og];
        if (activeGuests[m].preferredZoneId && activeGuests[m].preferredZoneId === workingTables[t].zoneId) {
          sc += 5;
        }
        if (incrementalMode && prevTable[m] === t) sc += 12;
      }
      if (an.familyId && familyMainTable.has(an.familyId)) {
        const mt = familyMainTable.get(an.familyId)!;
        const dist = Math.hypot(
          workingTables[t].xCm - workingTables[mt].xCm,
          workingTables[t].yCm - workingTables[mt].yCm
        );
        sc -= dist * 0.03;
      }
      if (sc > bestSc) {
        bestSc = sc;
        bestT = t;
      }
    }

    if (bestT >= 0) {
      placeAtomicAt(ai, bestT);
    }
  }

  // 5. Assign individual chairs at each table
  const nextChairs: Chair[] = workingChairs.map((c) =>
    c.isLocked ? c : { ...c, assignedGuestId: null }
  );
  const usedChairSet = new Set<number>();
  nextChairs.forEach((c, ci) => {
    if (c.isLocked && c.assignedGuestId) usedChairSet.add(ci);
  });

  let changedAssignments = 0;
  const unassignedGuestIds: string[] = [];

  for (let t = 0; t < T; t++) {
    for (const g of tableGuests[t]) {
      if (lockedChair[g] >= 0) continue;
      let chosen = -1;
      if (activeGuests[g].needsWheelchair) {
        chosen = tableChairs[t].find((ci) => !usedChairSet.has(ci) && nextChairs[ci].isAccessible) ?? -1;
      }
      if (chosen < 0) {
        chosen = tableChairs[t].find((ci) => !usedChairSet.has(ci)) ?? -1;
      }
      if (chosen >= 0) {
        usedChairSet.add(chosen);
        nextChairs[chosen] = { ...nextChairs[chosen], assignedGuestId: activeGuests[g].id };
        if (prevTable[g] >= 0 && prevTable[g] != t) changedAssignments++;
      } else {
        unassignedGuestIds.push(activeGuests[g].id);
      }
    }
  }

  atomicNodes.forEach((an, ai) => {
    if (!placedAtomics.has(ai)) {
      an.members.forEach((m) => unassignedGuestIds.push(activeGuests[m].id));
    }
  });

  const violations = validateSeatingPlan(activeGuests, relationships, workingTables, nextChairs);
  const hasError = violations.some((v) => v.severity === 'error');
  const assignedCount = G - unassignedGuestIds.length;
  const score = G > 0 ? Math.round((assignedCount / G) * 100) : 100;

  return {
    updatedTables: workingTables,
    updatedChairs: nextChairs,
    summary: {
      feasible: unassignedGuestIds.length === 0 && !hasError,
      satisfactionScore: score,
      diagnostics,
      violations,
      unassignedGuestIds,
      changedAssignments,
      lastRunAt: new Date().toLocaleTimeString(),
    },
  };
}
