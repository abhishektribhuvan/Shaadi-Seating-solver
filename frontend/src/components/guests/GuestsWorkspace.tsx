import React, { useState } from 'react';
import {
  Search,
  UserPlus,
  Upload,
  Trash2,
  Users,
  HeartHandshake,
  Sparkles,
  Accessibility,
  Crown,
} from 'lucide-react';
import { useGuestStore, RELATIONSHIP_LABELS } from '../../store/useGuestStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import type { AgeCategory, RSVPStatus, RelationshipType } from '../../types/domain';

interface GuestsWorkspaceProps {
  onStatusToast: (msg: string) => void;
  onGenerateSeating: () => void;
}

export const GuestsWorkspace: React.FC<GuestsWorkspaceProps> = ({
  onStatusToast,
  onGenerateSeating,
}) => {
  const {
    guests,
    families,
    groups,
    relationships,
    addGuest,
    updateGuest,
    bulkUpdateGuests,
    deleteGuests,
    clearGuestData,
    importGuestsCSV,
    addFamily,
    deleteFamily,
    addGroup,
    deleteGroup,
    addRelationship,
    deleteRelationship,
    loadSampleWedding40,
  } = useGuestStore();

  const zones = useWorkspaceStore((s) => s.zones);

  const [subTab, setSubTab] = useState<'guests' | 'families' | 'rules'>('guests');
  const [search, setSearch] = useState('');
  const [filterFamily, setFilterFamily] = useState('all');
  const [filterRsvp, setFilterRsvp] = useState('all');
  const [selectedGuestIds, setSelectedGuestIds] = useState<string[]>([]);

  // Add Guest form
  const [newName, setNewName] = useState('');
  const [newFamilyId, setNewFamilyId] = useState('');
  const [newAge, setNewAge] = useState<AgeCategory>('adult');
  const [newWheelchair, setNewWheelchair] = useState(false);
  const [newVip, setNewVip] = useState(false);

  // CSV Import modal
  const [showImport, setShowImport] = useState(false);
  const [replaceBeforeImport, setReplaceBeforeImport] = useState(true);
  const [csvText, setCsvText] = useState(
    'Full Name,Family,Main Family,Side,Age,RSVP,Wheelchair,VIP,Group,Guardian,Constraint,Notes\nAnanya Gupta,Gupta Family,Sharma Main Family,bride,adult,confirmed,no,vip,College Friends,,prefer_together:College Friends,Bride friend'
  );

  // Family & Group forms
  const [famName, setFamName] = useState('');
  const [famParent, setFamParent] = useState('');
  const [famSide, setFamSide] = useState<'bride' | 'groom' | 'shared'>('shared');
  const [grpName, setGrpName] = useState('');

  // Rule form
  const [srcType, setSrcType] = useState<'guest' | 'family' | 'group'>('guest');
  const [srcId, setSrcId] = useState(guests[0]?.id ?? '');
  const [tgtType, setTgtType] = useState<'guest' | 'family' | 'group'>('guest');
  const [tgtId, setTgtId] = useState(guests[1]?.id ?? '');
  const [relType, setRelType] = useState<RelationshipType>('must_sit_together');

  const filteredGuests = guests.filter((g) => {
    const matchSearch =
      g.fullName.toLowerCase().includes(search.toLowerCase()) ||
      g.notes.toLowerCase().includes(search.toLowerCase());
    const matchFam = filterFamily === 'all' || g.familyId === filterFamily;
    const matchRsvp = filterRsvp === 'all' || g.rsvpStatus === filterRsvp;
    return matchSearch && matchFam && matchRsvp;
  });

  const handleAddGuest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const dup = guests.some((g) => g.fullName.trim().toLowerCase() === newName.trim().toLowerCase());
    if (dup) {
      onStatusToast('Duplicate guest name detected');
      return;
    }
    addGuest({
      fullName: newName.trim(),
      ageCategory: newAge,
      familyId: newFamilyId || null,
      groupIds: [],
      rsvpStatus: 'confirmed',
      needsWheelchair: newWheelchair,
      needsElderlyComfort: newAge === 'elderly',
      isVip: newVip,
      preferredZoneId: null,
      guardianGuestId: null,
      notes: '',
    });
    setNewName('');
    setNewWheelchair(false);
    setNewVip(false);
    onStatusToast('Guest added');
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      if (replaceBeforeImport) clearGuestData();
      const res = importGuestsCSV(text);
      onStatusToast(`Imported ${res.added} guests (${res.duplicates} duplicates skipped)`);
      setShowImport(false);
    };
    reader.readAsText(file);
  };

  const entityOptions = (type: 'guest' | 'family' | 'group') => {
    if (type === 'guest') return guests.map((g) => ({ id: g.id, label: g.fullName }));
    if (type === 'family') return families.map((f) => ({ id: f.id, label: f.name }));
    return groups.map((gr) => ({ id: gr.id, label: gr.name }));
  };

  const resolveEntityName = (type: 'guest' | 'family' | 'group', id: string) => {
    if (type === 'guest') return guests.find((g) => g.id === id)?.fullName ?? id;
    if (type === 'family') return families.find((f) => f.id === id)?.name ?? id;
    return groups.find((gr) => gr.id === id)?.name ?? id;
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 min-h-0 overflow-hidden">
      {/* Clean Header Bar */}
      <div className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSubTab('guests')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
              subTab === 'guests'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Guests ({guests.length})
          </button>
          <button
            onClick={() => setSubTab('families')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
              subTab === 'families'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Families & Groups ({families.length + groups.length})
          </button>
          <button
            onClick={() => setSubTab('rules')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
              subTab === 'rules'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <HeartHandshake className="w-3.5 h-3.5" />
            Seating Rules ({relationships.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              loadSampleWedding40();
              onStatusToast('Loaded 40-guest sample wedding dataset');
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            Load 40-Guest Sample
          </button>
          <button
            onClick={() => setShowImport(true)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV / Excel
          </button>
          <button
            onClick={onGenerateSeating}
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Auto Arrange Tables & Guests
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {subTab === 'guests' && (
          <div className="max-w-6xl mx-auto space-y-4">
            {/* Quick Add Bar */}
            <form
              onSubmit={handleAddGuest}
              className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-2.5"
            >
              <input
                className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                placeholder="Guest full name..."
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
              <select
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                value={newFamilyId}
                onChange={(e) => setNewFamilyId(e.target.value)}
              >
                <option value="">No Family</option>
                {families.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              <select
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                value={newAge}
                onChange={(e) => setNewAge(e.target.value as AgeCategory)}
              >
                <option value="adult">Adult</option>
                <option value="elderly">Elderly</option>
                <option value="teen">Teen</option>
                <option value="child">Child</option>
                <option value="infant">Infant</option>
              </select>
              <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer px-2">
                <input
                  type="checkbox"
                  checked={newWheelchair}
                  onChange={(e) => setNewWheelchair(e.target.checked)}
                />
                Wheelchair
              </label>
              <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer px-2">
                <input
                  type="checkbox"
                  checked={newVip}
                  onChange={(e) => setNewVip(e.target.checked)}
                />
                VIP
              </label>
              <button
                type="submit"
                className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-medium flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add Guest
              </button>
            </form>

            {/* Filter & Bulk Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                  <input
                    className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg w-56"
                    placeholder="Search guests..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <select
                  className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                  value={filterFamily}
                  onChange={(e) => setFilterFamily(e.target.value)}
                >
                  <option value="all">All Families</option>
                  {families.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
                <select
                  className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                  value={filterRsvp}
                  onChange={(e) => setFilterRsvp(e.target.value)}
                >
                  <option value="all">All RSVP</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="pending">Pending</option>
                  <option value="declined">Declined</option>
                </select>
              </div>

              {selectedGuestIds.length > 0 && (
                <div className="flex items-center gap-2 bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-lg">
                  <span className="text-xs font-medium text-indigo-800">
                    {selectedGuestIds.length} selected
                  </span>
                  <button
                    onClick={() => bulkUpdateGuests(selectedGuestIds, { rsvpStatus: 'confirmed' })}
                    className="text-xs px-2 py-0.5 bg-white border rounded hover:bg-slate-50"
                  >
                    Mark Confirmed
                  </button>
                  <button
                    onClick={() => {
                      deleteGuests(selectedGuestIds);
                      setSelectedGuestIds([]);
                    }}
                    className="text-xs px-2 py-0.5 bg-red-600 text-white rounded hover:bg-red-700"
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>

            {/* Guest Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
                    <th className="p-3 w-8">
                      <input
                        type="checkbox"
                        checked={
                          filteredGuests.length > 0 &&
                          selectedGuestIds.length === filteredGuests.length
                        }
                        onChange={(e) =>
                          setSelectedGuestIds(
                            e.target.checked ? filteredGuests.map((g) => g.id) : []
                          )
                        }
                      />
                    </th>
                    <th className="p-3">Name</th>
                    <th className="p-3">Family</th>
                    <th className="p-3">Age</th>
                    <th className="p-3">RSVP</th>
                    <th className="p-3">Preferred Zone</th>
                    <th className="p-3">Flags</th>
                    <th className="p-3 w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredGuests.map((g) => (
                    <tr key={g.id} className="hover:bg-slate-50/70">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selectedGuestIds.includes(g.id)}
                          onChange={() =>
                            setSelectedGuestIds((prev) =>
                              prev.includes(g.id)
                                ? prev.filter((x) => x !== g.id)
                                : [...prev, g.id]
                            )
                          }
                        />
                      </td>
                      <td className="p-3 font-medium text-slate-800">{g.fullName}</td>
                      <td className="p-3">
                        <select
                          className="px-2 py-1 border border-slate-200 rounded bg-white text-xs"
                          value={g.familyId ?? ''}
                          onChange={(e) =>
                            updateGuest(g.id, { familyId: e.target.value || null })
                          }
                        >
                          <option value="">—</option>
                          {families.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3 capitalize text-slate-600">{g.ageCategory}</td>
                      <td className="p-3">
                        <select
                          className="px-2 py-1 border border-slate-200 rounded bg-white text-xs"
                          value={g.rsvpStatus}
                          onChange={(e) =>
                            updateGuest(g.id, { rsvpStatus: e.target.value as RSVPStatus })
                          }
                        >
                          <option value="confirmed">Confirmed</option>
                          <option value="pending">Pending</option>
                          <option value="declined">Declined</option>
                        </select>
                      </td>
                      <td className="p-3">
                        <select
                          className="px-2 py-1 border border-slate-200 rounded bg-white text-xs"
                          value={g.preferredZoneId ?? ''}
                          onChange={(e) =>
                            updateGuest(g.id, { preferredZoneId: e.target.value || null })
                          }
                        >
                          <option value="">Any Zone</option>
                          {zones.map((z) => (
                            <option key={z.id} value={z.id}>
                              {z.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-1.5">
                          {g.isVip && (
                            <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded text-[10px] font-semibold flex items-center gap-0.5">
                              <Crown className="w-2.5 h-2.5" /> VIP
                            </span>
                          )}
                          {g.needsWheelchair && (
                            <span className="px-1.5 py-0.5 bg-sky-100 text-sky-800 rounded text-[10px] font-semibold flex items-center gap-0.5">
                              <Accessibility className="w-2.5 h-2.5" /> Access
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => deleteGuests([g.id])}
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {subTab === 'families' && (
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Families Card */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="text-sm font-semibold text-slate-800">Families & Subfamilies</h3>
              <div className="flex flex-wrap gap-2">
                <input
                  className="flex-1 min-w-[140px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                  placeholder="Family name..."
                  value={famName}
                  onChange={(e) => setFamName(e.target.value)}
                />
                <select
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  value={famParent}
                  onChange={(e) => setFamParent(e.target.value)}
                >
                  <option value="">Top-level Family</option>
                  {families.map((f) => (
                    <option key={f.id} value={f.id}>
                      Subfamily of: {f.name}
                    </option>
                  ))}
                </select>
                <select
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  value={famSide}
                  onChange={(e) => setFamSide(e.target.value as 'bride' | 'groom' | 'shared')}
                >
                  <option value="bride">Bride Side</option>
                  <option value="groom">Groom Side</option>
                  <option value="shared">Shared</option>
                </select>
                <button
                  onClick={() => {
                    if (!famName.trim()) return;
                    addFamily({
                      name: famName.trim(),
                      parentFamilyId: famParent || null,
                      side: famSide,
                      priority: 5,
                    });
                    setFamName('');
                  }}
                  className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-medium"
                >
                  Add
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {families.map((f) => {
                  const count = guests.filter((g) => g.familyId === f.id).length;
                  const parent = families.find((p) => p.id === f.parentFamilyId);
                  return (
                    <div key={f.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-medium text-slate-800">{f.name}</span>
                        {parent && (
                          <span className="ml-2 text-[10px] text-slate-400">
                            ↳ under {parent.name}
                          </span>
                        )}
                        <span className="ml-2 px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] capitalize">
                          {f.side}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-slate-500">{count} guests</span>
                        <button
                          onClick={() => deleteFamily(f.id)}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Social Groups Card */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="text-sm font-semibold text-slate-800">Social Groups</h3>
              <div className="flex gap-2">
                <input
                  className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                  placeholder="Group name (e.g., College Friends)..."
                  value={grpName}
                  onChange={(e) => setGrpName(e.target.value)}
                />
                <button
                  onClick={() => {
                    if (!grpName.trim()) return;
                    addGroup(grpName.trim());
                    setGrpName('');
                  }}
                  className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-medium"
                >
                  Add
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {groups.map((gr) => {
                  const count = guests.filter((g) => g.groupIds.includes(gr.id)).length;
                  return (
                    <div key={gr.id} className="py-2.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">{gr.name}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-slate-500">{count} members</span>
                        <button
                          onClick={() => deleteGroup(gr.id)}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {subTab === 'rules' && (
          <div className="max-w-4xl mx-auto space-y-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
              <h3 className="text-sm font-semibold text-slate-800">
                Add Seating Constraint or Preference
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                <select
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  value={srcType}
                  onChange={(e) => {
                    const t = e.target.value as 'guest' | 'family' | 'group';
                    setSrcType(t);
                    setSrcId(entityOptions(t)[0]?.id ?? '');
                  }}
                >
                  <option value="guest">Guest</option>
                  <option value="family">Family</option>
                  <option value="group">Group</option>
                </select>
                <select
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  value={srcId}
                  onChange={(e) => setSrcId(e.target.value)}
                >
                  {entityOptions(srcType).map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <select
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  value={relType}
                  onChange={(e) => setRelType(e.target.value as RelationshipType)}
                >
                  {Object.entries(RELATIONSHIP_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
                <select
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  value={tgtType}
                  onChange={(e) => {
                    const t = e.target.value as 'guest' | 'family' | 'group';
                    setTgtType(t);
                    setTgtId(entityOptions(t)[0]?.id ?? '');
                  }}
                >
                  <option value="guest">Guest</option>
                  <option value="family">Family</option>
                  <option value="group">Group</option>
                </select>
                <select
                  className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  value={tgtId}
                  onChange={(e) => setTgtId(e.target.value)}
                >
                  {entityOptions(tgtType).map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                onClick={() => {
                  if (!srcId || !tgtId || (srcType === tgtType && srcId === tgtId)) return;
                  const isHard =
                    relType === 'must_sit_together' ||
                    relType === 'must_nearby_tables' ||
                    relType === 'must_separate' ||
                    relType === 'must_not_share_table';
                  addRelationship({
                    sourceType: srcType,
                    sourceId: srcId,
                    targetType: tgtType,
                    targetId: tgtId,
                    relType,
                    isHardConstraint: isHard,
                    weight: isHard ? 10 : 5,
                  });
                }}
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium"
              >
                Add Rule
              </button>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-xs divide-y divide-slate-100">
              {relationships.map((r) => (
                <div key={r.id} className="p-3.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-slate-800">
                      {resolveEntityName(r.sourceType, r.sourceId)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                        r.isHardConstraint
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {RELATIONSHIP_LABELS[r.relType]}
                    </span>
                    <span className="font-semibold text-slate-800">
                      {resolveEntityName(r.targetType, r.targetId)}
                    </span>
                  </div>
                  <button
                    onClick={() => deleteRelationship(r.id)}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* CSV / Excel Paste Import Modal */}
      {showImport && (
        <div className="fixed inset-0 bg-slate-900/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800">Import Guests (CSV / Excel TSV)</h3>
              <button
                onClick={() => setShowImport(false)}
                className="text-xs text-slate-400 hover:text-slate-700"
              >
                Close
              </button>
            </div>
            <input
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={handleFileImport}
              className="text-xs text-slate-600"
            />
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={replaceBeforeImport}
                onChange={(e) => setReplaceBeforeImport(e.target.checked)}
              />
              Replace existing guests/rules before importing
            </label>
            <textarea
              rows={6}
              className="w-full p-2.5 text-xs font-mono border border-slate-300 rounded-lg"
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowImport(false)}
                className="px-3 py-1.5 text-xs border rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (replaceBeforeImport) clearGuestData();
                  const res = importGuestsCSV(csvText);
                  onStatusToast(
                    `Imported ${res.added} guests (${res.duplicates} duplicates skipped)`
                  );
                  setShowImport(false);
                }}
                className="px-4 py-1.5 text-xs bg-indigo-600 text-white rounded-lg font-medium"
              >
                Import Guests
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
