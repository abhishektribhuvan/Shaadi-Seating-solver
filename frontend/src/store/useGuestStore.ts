import { create } from 'zustand';
import type {
  Family,
  Guest,
  GuestGroup,
  GuestRelationship,
  RelationshipType,
  SeatingPlanSummary,
} from '../types/domain';

const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}`;

interface GuestState {
  families: Family[];
  groups: GuestGroup[];
  guests: Guest[];
  relationships: GuestRelationship[];
  lastSeatingSummary: SeatingPlanSummary | null;

  addGuest: (g: Omit<Guest, 'id'>) => string;
  updateGuest: (id: string, patch: Partial<Guest>) => void;
  bulkUpdateGuests: (ids: string[], patch: Partial<Guest>) => void;
  deleteGuests: (ids: string[]) => void;
  clearGuestData: () => void;
  importGuestsCSV: (csvText: string) => { added: number; duplicates: number };

  addFamily: (f: Omit<Family, 'id'>) => string;
  deleteFamily: (id: string) => void;

  addGroup: (name: string, groupType?: string) => string;
  deleteGroup: (id: string) => void;

  addRelationship: (r: Omit<GuestRelationship, 'id'>) => void;
  deleteRelationship: (id: string) => void;

  setLastSeatingSummary: (summary: SeatingPlanSummary | null) => void;
  loadSampleWedding40: () => void;
  loadGuestSnapshot: (snap?: {
    families: Family[];
    groups: GuestGroup[];
    guests: Guest[];
    relationships: GuestRelationship[];
    lastSeatingSummary?: SeatingPlanSummary | null;
  }) => void;
}

const initialFamilies: Family[] = [
  { id: 'fam_sharma', name: 'Sharma Family', parentFamilyId: null, side: 'bride', priority: 10 },
  { id: 'fam_sharma_sr', name: 'Sharma Elders', parentFamilyId: 'fam_sharma', side: 'bride', priority: 10 },
  { id: 'fam_verma', name: 'Verma Family', parentFamilyId: null, side: 'groom', priority: 10 },
  { id: 'fam_kapoor', name: 'Kapoor Family', parentFamilyId: null, side: 'shared', priority: 5 },
];

const initialGroups: GuestGroup[] = [
  { id: 'grp_college', name: 'IIT College Friends', groupType: 'social' },
  { id: 'grp_vip', name: 'VIP & Close Relatives', groupType: 'vip' },
];

const initialGuests: Guest[] = [
  {
    id: 'g_1',
    fullName: 'Ramesh Sharma (Grandfather)',
    ageCategory: 'elderly',
    familyId: 'fam_sharma_sr',
    groupIds: ['grp_vip'],
    rsvpStatus: 'confirmed',
    needsWheelchair: true,
    needsElderlyComfort: true,
    isVip: true,
    preferredZoneId: 'zone_vip',
    guardianGuestId: null,
    notes: 'Needs wheelchair-accessible seat near stage',
  },
  {
    id: 'g_2',
    fullName: 'Kamla Sharma (Grandmother)',
    ageCategory: 'elderly',
    familyId: 'fam_sharma_sr',
    groupIds: ['grp_vip'],
    rsvpStatus: 'confirmed',
    needsWheelchair: false,
    needsElderlyComfort: true,
    isVip: true,
    preferredZoneId: 'zone_vip',
    guardianGuestId: null,
    notes: 'Sit next to Ramesh Sharma',
  },
  {
    id: 'g_3',
    fullName: 'Vikram Sharma (Son)',
    ageCategory: 'adult',
    familyId: 'fam_sharma',
    groupIds: ['grp_vip'],
    rsvpStatus: 'confirmed',
    needsWheelchair: false,
    needsElderlyComfort: false,
    isVip: true,
    preferredZoneId: 'zone_vip',
    guardianGuestId: null,
    notes: '',
  },
  {
    id: 'g_4',
    fullName: 'Neha Sharma (Daughter-in-law)',
    ageCategory: 'adult',
    familyId: 'fam_sharma',
    groupIds: ['grp_vip'],
    rsvpStatus: 'confirmed',
    needsWheelchair: false,
    needsElderlyComfort: false,
    isVip: true,
    preferredZoneId: 'zone_vip',
    guardianGuestId: null,
    notes: '',
  },
  {
    id: 'g_5',
    fullName: 'Aarav Sharma (Child)',
    ageCategory: 'child',
    familyId: 'fam_sharma',
    groupIds: [],
    rsvpStatus: 'confirmed',
    needsWheelchair: false,
    needsElderlyComfort: false,
    isVip: false,
    preferredZoneId: 'zone_vip',
    guardianGuestId: 'g_4',
    notes: 'Child — sit with Neha Sharma',
  },
  {
    id: 'g_6',
    fullName: 'Suresh Verma',
    ageCategory: 'adult',
    familyId: 'fam_verma',
    groupIds: ['grp_vip'],
    rsvpStatus: 'confirmed',
    needsWheelchair: false,
    needsElderlyComfort: false,
    isVip: true,
    preferredZoneId: 'zone_vip',
    guardianGuestId: null,
    notes: '',
  },
  {
    id: 'g_7',
    fullName: 'Anita Verma',
    ageCategory: 'adult',
    familyId: 'fam_verma',
    groupIds: ['grp_vip'],
    rsvpStatus: 'confirmed',
    needsWheelchair: false,
    needsElderlyComfort: false,
    isVip: true,
    preferredZoneId: 'zone_vip',
    guardianGuestId: null,
    notes: '',
  },
  {
    id: 'g_8',
    fullName: 'Rohan Mehta',
    ageCategory: 'adult',
    familyId: null,
    groupIds: ['grp_college'],
    rsvpStatus: 'confirmed',
    needsWheelchair: false,
    needsElderlyComfort: false,
    isVip: false,
    preferredZoneId: 'zone_general',
    guardianGuestId: null,
    notes: '',
  },
  {
    id: 'g_9',
    fullName: 'Kabir Malhotra',
    ageCategory: 'adult',
    familyId: null,
    groupIds: ['grp_college'],
    rsvpStatus: 'confirmed',
    needsWheelchair: false,
    needsElderlyComfort: false,
    isVip: false,
    preferredZoneId: 'zone_general',
    guardianGuestId: null,
    notes: '',
  },
  {
    id: 'g_10',
    fullName: 'Priya Kapoor',
    ageCategory: 'adult',
    familyId: 'fam_kapoor',
    groupIds: [],
    rsvpStatus: 'confirmed',
    needsWheelchair: false,
    needsElderlyComfort: false,
    isVip: false,
    preferredZoneId: 'zone_general',
    guardianGuestId: null,
    notes: '',
  },
];

const initialRelationships: GuestRelationship[] = [
  {
    id: 'rel_1',
    sourceType: 'guest',
    sourceId: 'g_1',
    targetType: 'guest',
    targetId: 'g_2',
    relType: 'must_sit_together',
    isHardConstraint: true,
    weight: 10,
  },
  {
    id: 'rel_2',
    sourceType: 'guest',
    sourceId: 'g_3',
    targetType: 'guest',
    targetId: 'g_4',
    relType: 'must_sit_together',
    isHardConstraint: true,
    weight: 10,
  },
  {
    id: 'rel_3',
    sourceType: 'guest',
    sourceId: 'g_8',
    targetType: 'guest',
    targetId: 'g_9',
    relType: 'prefer_together',
    isHardConstraint: false,
    weight: 5,
  },
  {
    id: 'rel_4',
    sourceType: 'guest',
    sourceId: 'g_8',
    targetType: 'guest',
    targetId: 'g_10',
    relType: 'must_not_share_table',
    isHardConstraint: true,
    weight: 10,
  },
];

export const useGuestStore = create<GuestState>((set, get) => ({
  families: initialFamilies,
  groups: initialGroups,
  guests: initialGuests,
  relationships: initialRelationships,
  lastSeatingSummary: null,

  addGuest: (g) => {
    const id = uid('g');
    set((s) => ({ guests: [...s.guests, { ...g, id }] }));
    return id;
  },

  updateGuest: (id, patch) =>
    set((s) => ({
      guests: s.guests.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    })),

  bulkUpdateGuests: (ids, patch) =>
    set((s) => {
      const sel = new Set(ids);
      return {
        guests: s.guests.map((g) => (sel.has(g.id) ? { ...g, ...patch } : g)),
      };
    }),

  deleteGuests: (ids) =>
    set((s) => {
      const sel = new Set(ids);
      return {
        guests: s.guests.filter((g) => !sel.has(g.id)),
        relationships: s.relationships.filter(
          (r) =>
            !(r.sourceType === 'guest' && sel.has(r.sourceId)) &&
            !(r.targetType === 'guest' && sel.has(r.targetId))
        ),
      };
    }),

  clearGuestData: () =>
    set({
      families: [],
      groups: [],
      guests: [],
      relationships: [],
      lastSeatingSummary: null,
    }),

  importGuestsCSV: (csvText) => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return { added: 0, duplicates: 0 };

    const existingNames = new Set(get().guests.map((g) => g.fullName.trim().toLowerCase()));
    const families = [...get().families];
    const groups = [...get().groups];
    const relationships = [...get().relationships];
    const newGuests: Guest[] = [];
    let duplicates = 0;

    const headerCols = lines[0].split(/[,\t]/).map((c) => c.trim().toLowerCase());
    const hasHeader = headerCols.some((h) => h.includes('name'));
    const isRichFormat =
      hasHeader &&
      (headerCols.includes('side') ||
        headerCols.includes('constraint') ||
        headerCols.includes('main family') ||
        headerCols.length >= 10);

    const startIdx = hasHeader ? 1 : 0;

    const ensureFamily = (
      name: string,
      parentId: string | null = null,
      side: 'bride' | 'groom' | 'shared' = 'shared'
    ): string | null => {
      if (!name) return null;
      const found = families.find((f) => f.name.toLowerCase() === name.toLowerCase());
      if (found) return found.id;
      const id = uid('fam');
      families.push({ id, name, parentFamilyId: parentId, side, priority: side === 'shared' ? 5 : 9 });
      return id;
    };

    const ensureGroup = (name: string): string | null => {
      if (!name) return null;
      const found = groups.find((g) => g.name.toLowerCase() === name.toLowerCase());
      if (found) return found.id;
      const id = uid('grp');
      groups.push({ id, name, groupType: 'social' });
      return id;
    };

    const pendingGuardians: { guestId: string; guardianName: string }[] = [];
    const pendingConstraints: { guestId: string; familyId: string | null; raw: string }[] = [];

    for (let i = startIdx; i < lines.length; i++) {
      const cols = lines[i].split(/[,\t]/).map((c) => c.trim());
      const fullName = cols[0];
      if (!fullName) continue;
      if (existingNames.has(fullName.toLowerCase())) {
        duplicates++;
        continue;
      }
      existingNames.add(fullName.toLowerCase());

      let famName = '';
      let mainFamName = '';
      let side: 'bride' | 'groom' | 'shared' = 'shared';
      let ageRaw = 'adult';
      let rsvpRaw = 'confirmed';
      let wcRaw = '';
      let vipRaw = '';
      let grpRaw = '';
      let guardianRaw = '';
      let constraintRaw = '';
      let notes = '';

      if (isRichFormat || cols.length >= 10) {
        // Full Name,Family,Main Family,Side,Age,RSVP,Wheelchair,VIP,Group,Guardian,Constraint,Notes
        famName = cols[1] || '';
        mainFamName = cols[2] || '';
        const s = (cols[3] || 'shared').toLowerCase();
        side = s === 'bride' || s === 'groom' ? s : 'shared';
        ageRaw = (cols[4] || 'adult').toLowerCase();
        rsvpRaw = (cols[5] || 'confirmed').toLowerCase();
        wcRaw = (cols[6] || '').toLowerCase();
        vipRaw = (cols[7] || '').toLowerCase();
        grpRaw = cols[8] || '';
        guardianRaw = cols[9] || '';
        constraintRaw = cols[10] || '';
        notes = cols[11] || '';
      } else {
        // Legacy 7-col: Full Name,Family,Age,RSVP,Wheelchair,VIP,Notes
        famName = cols[1] || '';
        ageRaw = (cols[2] || 'adult').toLowerCase();
        rsvpRaw = (cols[3] || 'confirmed').toLowerCase();
        wcRaw = (cols[4] || '').toLowerCase();
        vipRaw = (cols[5] || '').toLowerCase();
        notes = cols[6] || '';
      }

      const mainFamId = mainFamName ? ensureFamily(mainFamName, null, side) : null;
      const familyId = famName ? ensureFamily(famName, mainFamId, side) : mainFamId;

      const groupIds: string[] = [];
      if (grpRaw) {
        for (const gn of grpRaw.split(';').map((x) => x.trim()).filter(Boolean)) {
          const gid = ensureGroup(gn);
          if (gid) groupIds.push(gid);
        }
      }

      const ageCategory = (['infant', 'child', 'teen', 'adult', 'elderly'].includes(ageRaw)
        ? ageRaw
        : 'adult') as Guest['ageCategory'];

      const rsvpStatus = (['confirmed', 'pending', 'declined'].includes(rsvpRaw)
        ? rsvpRaw
        : 'confirmed') as Guest['rsvpStatus'];

      const isVip = vipRaw === 'vip' || vipRaw === 'yes' || vipRaw === 'true';
      const id = uid('g');

      newGuests.push({
        id,
        fullName,
        ageCategory,
        familyId,
        groupIds,
        rsvpStatus,
        needsWheelchair: wcRaw === 'yes' || wcRaw === 'true',
        needsElderlyComfort: ageCategory === 'elderly',
        isVip,
        preferredZoneId: isVip ? 'zone_vip' : 'zone_general',
        guardianGuestId: null,
        notes,
      });

      if (guardianRaw) pendingGuardians.push({ guestId: id, guardianName: guardianRaw });
      if (constraintRaw) pendingConstraints.push({ guestId: id, familyId, raw: constraintRaw });
    }

    const allGuests = [...get().guests, ...newGuests];

    // Resolve guardians
    for (const pg of pendingGuardians) {
      const gFound = allGuests.find(
        (x) => x.fullName.toLowerCase() === pg.guardianName.toLowerCase()
      );
      if (gFound) {
        const target = newGuests.find((x) => x.id === pg.guestId);
        if (target) target.guardianGuestId = gFound.id;
      }
    }

    // Resolve constraints (format: "rel_type:Target Name" or "family_conflict:Family A|Family B")
    const seenRelKeys = new Set(
      relationships.map((r) => `${r.sourceType}:${r.sourceId}:${r.relType}:${r.targetType}:${r.targetId}`)
    );

    for (const pc of pendingConstraints) {
      for (const item of pc.raw.split(';').map((x) => x.trim()).filter(Boolean)) {
        const [relStr, targetName] = item.split(':').map((x) => x.trim());
        if (!relStr || !targetName) continue;

        let sourceType: 'guest' | 'family' | 'group' = 'guest';
        let sourceId = pc.guestId;
        let relType = relStr as RelationshipType;

        if (relStr.startsWith('family_')) {
          if (!pc.familyId) continue;
          sourceType = 'family';
          sourceId = pc.familyId;
          relType = relStr.replace('family_', '') as RelationshipType;
        }

        let targetType: 'guest' | 'family' | 'group' = 'guest';
        let targetId = '';

        const famMatch = families.find((f) => f.name.toLowerCase() === targetName.toLowerCase());
        const grpMatch = groups.find((gr) => gr.name.toLowerCase() === targetName.toLowerCase());
        const gstMatch = allGuests.find((g) => g.fullName.toLowerCase() === targetName.toLowerCase());

        if (famMatch) {
          targetType = 'family';
          targetId = famMatch.id;
        } else if (grpMatch) {
          targetType = 'group';
          targetId = grpMatch.id;
        } else if (gstMatch) {
          targetType = 'guest';
          targetId = gstMatch.id;
        } else {
          continue;
        }

        const key = `${sourceType}:${sourceId}:${relType}:${targetType}:${targetId}`;
        if (seenRelKeys.has(key)) continue;
        seenRelKeys.add(key);

        const isHard =
          relType === 'must_sit_together' ||
          relType === 'must_nearby_tables' ||
          relType === 'must_separate' ||
          relType === 'must_not_share_table';

        relationships.push({
          id: uid('rel'),
          sourceType,
          sourceId,
          targetType,
          targetId,
          relType,
          isHardConstraint: isHard,
          weight: isHard ? 10 : 5,
        });
      }
    }

    set({
      families,
      groups,
      guests: allGuests,
      relationships,
    });
    return { added: newGuests.length, duplicates };
  },

  addFamily: (f) => {
    const id = uid('fam');
    set((s) => ({ families: [...s.families, { ...f, id }] }));
    return id;
  },

  deleteFamily: (id) =>
    set((s) => ({
      families: s.families.filter((f) => f.id !== id),
      guests: s.guests.map((g) => (g.familyId === id ? { ...g, familyId: null } : g)),
    })),

  addGroup: (name, groupType = 'social') => {
    const id = uid('grp');
    set((s) => ({ groups: [...s.groups, { id, name, groupType }] }));
    return id;
  },

  deleteGroup: (id) =>
    set((s) => ({
      groups: s.groups.filter((g) => g.id !== id),
      guests: s.guests.map((gu) => ({ ...gu, groupIds: gu.groupIds.filter((x) => x !== id) })),
    })),

  addRelationship: (r) =>
    set((s) => ({
      relationships: [...s.relationships, { ...r, id: uid('rel') }],
    })),

  deleteRelationship: (id) =>
    set((s) => ({
      relationships: s.relationships.filter((r) => r.id !== id),
    })),

  setLastSeatingSummary: (lastSeatingSummary) => set({ lastSeatingSummary }),

  loadSampleWedding40: () => {
    const fams: Family[] = [
      ...initialFamilies,
      { id: 'fam_patel', name: 'Patel Family', parentFamilyId: null, side: 'bride', priority: 6 },
      { id: 'fam_singh', name: 'Singh Family', parentFamilyId: null, side: 'groom', priority: 6 },
    ];
    const generated: Guest[] = [...initialGuests];
    const famIds = ['fam_sharma', 'fam_verma', 'fam_kapoor', 'fam_patel', 'fam_singh'];
    for (let i = 11; i <= 40; i++) {
      const fId = famIds[i % famIds.length];
      generated.push({
        id: `g_${i}`,
        fullName: `Guest ${i} (${fId.replace('fam_', '')})`,
        ageCategory: i % 9 === 0 ? 'elderly' : 'adult',
        familyId: fId,
        groupIds: i % 5 === 0 ? ['grp_college'] : [],
        rsvpStatus: 'confirmed',
        needsWheelchair: false,
        needsElderlyComfort: i % 9 === 0,
        isVip: i <= 14,
        preferredZoneId: i <= 14 ? 'zone_vip' : 'zone_general',
        guardianGuestId: null,
        notes: '',
      });
    }
    set({ families: fams, guests: generated });
  },

  loadGuestSnapshot: (snap) => {
    if (!snap) {
      set({
        families: initialFamilies,
        groups: initialGroups,
        guests: initialGuests,
        relationships: initialRelationships,
        lastSeatingSummary: null,
      });
      return;
    }
    set({
      families: snap.families ?? [],
      groups: snap.groups ?? [],
      guests: snap.guests ?? [],
      relationships: snap.relationships ?? [],
      lastSeatingSummary: snap.lastSeatingSummary ?? null,
    });
  },
}));

export const RELATIONSHIP_LABELS: Record<RelationshipType, string> = {
  must_sit_together: 'Must Sit Together (Hard)',
  prefer_together: 'Prefer Together (Soft)',
  must_nearby_tables: 'Must Sit at Nearby Tables (Hard)',
  prefer_nearby_tables: 'Prefer Nearby Tables (Soft)',
  must_not_share_table: 'Must Not Share Table (Hard)',
  must_separate: 'Must Sit Separately (Hard)',
  none: 'No Restriction',
};
