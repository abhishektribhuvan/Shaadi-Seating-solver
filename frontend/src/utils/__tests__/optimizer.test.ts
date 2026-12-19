import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { estimateTablesFromFamilies, runLocalAutoArrange } from '../autoArrangeEngine';
import { runLocalSeatingOptimizer } from '../seatingOptimizerEngine';
import { runUnifiedAutoArrangeAndSeat } from '../unifiedArrangeEngine';
import { generateChairsForTable } from '../chairGeometry';
import { useGuestStore } from '../../store/useGuestStore';
import type { DiningTable, Guest, GuestRelationship, VenueConfig } from '../../types/domain';

describe('Auto Arrange & Seating Optimizer Engines', () => {
  const venue: VenueConfig = {
    name: 'Test Hall',
    widthCm: 2400,
    lengthCm: 1800,
    unit: 'cm',
    gridSpacingCm: 50,
    snapToGrid: true,
  };

  it('generates scored table layout alternatives and preserves locked tables', () => {
    const locked: DiningTable = {
      id: 'locked_vip',
      kind: 'table',
      name: 'Locked VIP',
      shape: 'round',
      xCm: 350,
      yCm: 350,
      widthCm: 150,
      lengthCm: 150,
      rotationDeg: 0,
      capacity: 8,
      chairSpacingCm: 15,
      minClearanceCm: 90,
      color: '#fff',
      styleName: 'classic',
      isAccessible: true,
      zoneId: null,
      isLocked: true,
      isHidden: false,
    };

    const alts = runLocalAutoArrange(venue, [], [], [locked], {
      shape: 'round',
      tableWidthCm: 150,
      tableLengthCm: 150,
      capacityPerTable: 8,
      requestedTables: 6,
      targetGuestCapacity: 48,
      tableSpacingCm: 90,
      walkwayWidthCm: 150,
      zoneId: null,
    });

    expect(alts.length).toBeGreaterThanOrEqual(3);
    expect(alts[0].tables.some((t) => t.id === 'locked_vip')).toBe(true);
    expect(alts[0].tables.length).toBeGreaterThan(1);
  });

  it('detects impossible constraints with clear explanation', () => {
    const t: DiningTable = {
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
      isAccessible: true,
      zoneId: null,
      isLocked: false,
      isHidden: false,
    };
    const chairs = generateChairsForTable(t);
    const guests: Guest[] = [
      {
        id: 'g1',
        fullName: 'Aarav',
        ageCategory: 'adult',
        familyId: null,
        groupIds: [],
        rsvpStatus: 'confirmed',
        needsWheelchair: false,
        needsElderlyComfort: false,
        isVip: false,
        preferredZoneId: null,
        guardianGuestId: null,
        notes: '',
      },
      {
        id: 'g2',
        fullName: 'Rohan',
        ageCategory: 'adult',
        familyId: null,
        groupIds: [],
        rsvpStatus: 'confirmed',
        needsWheelchair: false,
        needsElderlyComfort: false,
        isVip: false,
        preferredZoneId: null,
        guardianGuestId: null,
        notes: '',
      },
    ];
    const rels: GuestRelationship[] = [
      {
        id: 'r1',
        sourceType: 'guest',
        sourceId: 'g1',
        targetType: 'guest',
        targetId: 'g2',
        relType: 'must_sit_together',
        isHardConstraint: true,
        weight: 10,
      },
      {
        id: 'r2',
        sourceType: 'guest',
        sourceId: 'g1',
        targetType: 'guest',
        targetId: 'g2',
        relType: 'must_not_share_table',
        isHardConstraint: true,
        weight: 10,
      },
    ];

    const res = runLocalSeatingOptimizer(guests, rels, [t], chairs);
    expect(res.summary.feasible).toBe(false);
    expect(res.summary.diagnostics[0]).toContain('Impossible constraint');
  });

  it('optimizes 40 guests and performs incremental reoptimization with minimal churn', () => {
    const tables: DiningTable[] = [];
    const chairs = [];
    for (let i = 0; i < 6; i++) {
      const t: DiningTable = {
        id: `t_${i}`,
        kind: 'table',
        name: `Table ${i + 1}`,
        shape: 'round',
        xCm: 300 + i * 300,
        yCm: 500,
        widthCm: 150,
        lengthCm: 150,
        rotationDeg: 0,
        capacity: 8,
        chairSpacingCm: 15,
        minClearanceCm: 90,
        color: '#fff',
        styleName: 'classic',
        isAccessible: i === 0,
        zoneId: null,
        isLocked: false,
        isHidden: false,
      };
      tables.push(t);
      chairs.push(...generateChairsForTable(t));
    }

    const guests: Guest[] = Array.from({ length: 40 }, (_, i) => ({
      id: `g_${i}`,
      fullName: `Guest ${i}`,
      ageCategory: 'adult',
      familyId: `fam_${Math.floor(i / 4)}`,
      groupIds: [],
      rsvpStatus: 'confirmed',
      needsWheelchair: i === 0,
      needsElderlyComfort: false,
      isVip: false,
      preferredZoneId: null,
      guardianGuestId: null,
      notes: '',
    }));

    const first = runLocalSeatingOptimizer(guests, [], tables, chairs, false);
    expect(first.summary.feasible).toBe(true);
    expect(first.summary.unassignedGuestIds).toHaveLength(0);

    // Add 3 new guests and run incremental
    const moreGuests: Guest[] = [
      ...guests,
      ...Array.from({ length: 3 }, (_, k) => ({
        id: `g_new_${k}`,
        fullName: `New Guest ${k}`,
        ageCategory: 'adult' as const,
        familyId: 'fam_new',
        groupIds: [],
        rsvpStatus: 'confirmed' as const,
        needsWheelchair: false,
        needsElderlyComfort: false,
        isVip: false,
        preferredZoneId: null,
        guardianGuestId: null,
        notes: '',
      })),
    ];

    const inc = runLocalSeatingOptimizer(moreGuests, [], tables, first.updatedChairs, true);
    expect(inc.summary.feasible).toBe(true);
    expect(inc.summary.changedAssignments).toBeLessThanOrEqual(4);
  });

  it('imports sample_150_guests.csv with families & conflicts and seats all 150 guests cleanly', () => {
    const csvPath = path.resolve(process.cwd(), '..', 'sample_150_guests.csv');
    const csvText = fs.readFileSync(csvPath, 'utf-8');

    const store = useGuestStore.getState();
    store.clearGuestData();
    const res = store.importGuestsCSV(csvText);
    expect(res.added).toBe(150);
    expect(res.duplicates).toBe(0);

    const state = useGuestStore.getState();
    expect(state.guests).toHaveLength(150);
    expect(state.relationships.some((r) => r.relType === 'must_not_share_table')).toBe(true);

    // Arrange 20 tables of 8 seats (160 seats) in a 3000x2400 cm hall
    const hall: VenueConfig = {
      name: 'Grand 150 Hall',
      widthCm: 3200,
      lengthCm: 2400,
      unit: 'cm',
      gridSpacingCm: 50,
      snapToGrid: true,
    };
    const alts = runLocalAutoArrange(hall, [], [], [], {
      shape: 'round',
      tableWidthCm: 152.4,
      tableLengthCm: 152.4,
      capacityPerTable: 8,
      requestedTables: 20,
      targetGuestCapacity: 160,
      tableSpacingCm: 90,
      walkwayWidthCm: 150,
      zoneId: null,
    });
    const bestTables = alts[0].tables.map((t, idx) => ({
      ...t,
      isAccessible: idx < 3,
      zoneId: idx < 5 ? 'zone_vip' : 'zone_general',
    }));
    const allChairs = bestTables.flatMap((t) => generateChairsForTable(t));

    const opt = runLocalSeatingOptimizer(
      state.guests,
      state.relationships,
      bestTables,
      allChairs,
      false
    );
    expect(opt.summary.feasible).toBe(true);
    expect(opt.summary.unassignedGuestIds).toHaveLength(0);
    expect(opt.summary.violations.filter((v) => v.severity === 'error')).toHaveLength(0);
  });

  it('positions stage-facing half chairs opposite the stage and packs small 2-member families', () => {
    // Stage at top center (1000, 100), table below at (1000, 600)
    const tbl: DiningTable = {
      id: 't_half',
      kind: 'table',
      name: 'Half Stage Table',
      shape: 'round',
      xCm: 1000,
      yCm: 600,
      widthCm: 150,
      lengthCm: 150,
      rotationDeg: 0,
      capacity: 4,
      chairSpacingCm: 15,
      minClearanceCm: 90,
      color: '#fff',
      styleName: 'classic',
      isAccessible: false,
      stageFacingOnly: true,
      zoneId: null,
      isLocked: false,
      isHidden: false,
    };
    const stage = { x: 1000, y: 100 };
    const chairsBelow = generateChairsForTable(tbl, [], 'standard', '#e2e8f0', stage);
    expect(chairsBelow).toHaveLength(4);
    // All chairs should have yCm > table.yCm (on the side away from stage, facing the stage)
    expect(chairsBelow.every((c) => c.yCm > tbl.yCm)).toBe(true);

    // Move table to the left of the stage (400, 100) -> chairs should move to x < 400
    const movedTbl = { ...tbl, xCm: 400, yCm: 100 };
    const chairsLeft = generateChairsForTable(movedTbl, [], 'standard', '#e2e8f0', stage);
    expect(chairsLeft.every((c) => c.xCm < movedTbl.xCm)).toBe(true);

    // Small 2-member families estimator: 4 families of 2 = 8 guests -> packed into 1 eight-seat table!
    const fams = [1, 2, 3, 4].map((i) => ({
      id: `f${i}`,
      name: `Fam ${i}`,
      parentFamilyId: null,
      side: 'shared' as const,
      priority: 5,
    }));
    const smallGuests: Guest[] = [1, 2, 3, 4].flatMap((f) => [
      {
        id: `g_${f}_a`,
        fullName: `G${f}A`,
        ageCategory: 'adult',
        familyId: `f${f}`,
        groupIds: [],
        rsvpStatus: 'confirmed',
        needsWheelchair: false,
        needsElderlyComfort: false,
        isVip: false,
        preferredZoneId: null,
        guardianGuestId: null,
        notes: '',
      },
      {
        id: `g_${f}_b`,
        fullName: `G${f}B`,
        ageCategory: 'adult',
        familyId: `f${f}`,
        groupIds: [],
        rsvpStatus: 'confirmed',
        needsWheelchair: false,
        needsElderlyComfort: false,
        isVip: false,
        preferredZoneId: null,
        guardianGuestId: null,
        notes: '',
      },
    ]);
    const est = estimateTablesFromFamilies(smallGuests, fams, [], [
      { shape: 'round', capacity: 8, widthCm: 152.4, lengthCm: 152.4 },
    ]);
    expect(est.recommendedTables).toBe(1);
    expect(est.smallFamiliesCount).toBe(4);
  });

  it('keeps family together with seat expansion, and places family elders on a nearby different table', () => {
    const t1: DiningTable = {
      id: 't_main',
      kind: 'table',
      name: 'Table 1',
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
    const t2: DiningTable = { ...t1, id: 't_near', name: 'Table 2 (Near)', xCm: 750, yCm: 500, isAccessible: true };
    const t3: DiningTable = { ...t1, id: 't_far', name: 'Table 3 (Far)', xCm: 1800, yCm: 1500, isAccessible: true };

    const tables = [t1, t2, t3];
    const chairs = tables.flatMap((t) => generateChairsForTable(t));

    // 10 non-elderly members + 2 elderly members in same family 'fam_x'
    const guests: Guest[] = [
      ...Array.from({ length: 10 }, (_, i) => ({
        id: `m_${i}`,
        fullName: `Member ${i}`,
        ageCategory: 'adult' as const,
        familyId: 'fam_x',
        groupIds: [],
        rsvpStatus: 'confirmed' as const,
        needsWheelchair: false,
        needsElderlyComfort: false,
        isVip: false,
        preferredZoneId: null,
        guardianGuestId: null,
        notes: '',
      })),
      {
        id: 'e_1',
        fullName: 'Elder 1',
        ageCategory: 'elderly' as const,
        familyId: 'fam_x',
        groupIds: [],
        rsvpStatus: 'confirmed' as const,
        needsWheelchair: false,
        needsElderlyComfort: true,
        isVip: false,
        preferredZoneId: null,
        guardianGuestId: null,
        notes: '',
      },
      {
        id: 'e_2',
        fullName: 'Elder 2',
        ageCategory: 'elderly' as const,
        familyId: 'fam_x',
        groupIds: [],
        rsvpStatus: 'confirmed' as const,
        needsWheelchair: false,
        needsElderlyComfort: true,
        isVip: false,
        preferredZoneId: null,
        guardianGuestId: null,
        notes: '',
      },
    ];

    const res = runLocalSeatingOptimizer(guests, [], tables, chairs, {
      autoExpandTableSeats: true,
      keepEldersNearbyNotSameTable: true,
    });
    expect(res.summary.feasible).toBe(true);

    // All 10 non-elderly members should be on the same expanded table (10 seats)
    const memberTables = new Set(
      guests.slice(0, 10).map((g) => res.updatedChairs.find((c) => c.assignedGuestId === g.id)?.tableId)
    );
    expect(memberTables.size).toBe(1);
    const mainTableId = Array.from(memberTables)[0]!;

    // Elders should be on the nearby table (t_near), NOT on mainTableId and NOT on t_far!
    const elder1Table = res.updatedChairs.find((c) => c.assignedGuestId === 'e_1')?.tableId;
    const elder2Table = res.updatedChairs.find((c) => c.assignedGuestId === 'e_2')?.tableId;
    expect(elder1Table).toBe(elder2Table);
    expect(elder1Table).not.toBe(mainTableId);
    expect(elder1Table).toBe('t_near');
  });

  it('unified Auto Arrange creates separate family tables, overflow small table nearby, and separates Bride/Groom friends', () => {
    const csvPath = path.resolve(process.cwd(), '..', 'sample_150_guests.csv');
    const csvText = fs.readFileSync(csvPath, 'utf-8');
    const store = useGuestStore.getState();
    store.clearGuestData();
    store.importGuestsCSV(csvText);
    const state = useGuestStore.getState();

    const hall: VenueConfig = {
      name: 'Grand Unified Hall',
      widthCm: 3600,
      lengthCm: 2800,
      unit: 'cm',
      gridSpacingCm: 50,
      snapToGrid: true,
    };

    const res = runUnifiedAutoArrangeAndSeat(
      hall,
      [],
      [],
      [],
      [],
      state.guests,
      state.families,
      state.relationships,
      { maxSeatsPerTable: 8, preferredShape: 'auto', keepEldersNearbyNotSameTable: true }
    );

    expect(res.summary.feasible).toBe(true);
    expect(res.summary.unassignedGuestIds).toHaveLength(0);
    // Overflow small table created for >8 member families (e.g. Kapoor/Patel/Bansal)
    expect(res.tables.some((t) => t.name.includes('Overflow'))).toBe(true);
    // Bride's Friends separated from Friends & Guests / Groom's Friends
    expect(res.tables.some((t) => t.name.includes("Bride's Friends"))).toBe(true);
  });
});
