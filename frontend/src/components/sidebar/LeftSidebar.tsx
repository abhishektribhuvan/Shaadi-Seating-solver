import React, { useState } from 'react';
import {
  MousePointer2,
  Hand,
  Building2,
  CircleDot,
  Armchair,
  Sofa,
  Layers,
  Users,
  HeartHandshake,
  Flower2,
  Ruler,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';

interface LeftSidebarProps {
  onStatusToast: (msg: string) => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({ onStatusToast }) => {
  const {
    toolMode,
    setToolMode,
    customPresets,
    addTablePreset,
    addTableFromPreset,
    deletePreset,
    addStandaloneChair,
    addVenueObject,
    addZone,
    toggleClearance,
    showClearance,
  } = useWorkspaceStore();

  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    selection: true,
    venue: true,
    tables: true,
    chairs: false,
    furniture: false,
    zones: false,
    guests: false,
    families: false,
    decorations: false,
    measurement: false,
  });

  const toggle = (key: string) =>
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));

  const Section: React.FC<{
    id: string;
    title: string;
    icon: React.ReactNode;
    children: React.ReactNode;
  }> = ({ id, title, icon, children }) => (
    <div className="border-b border-slate-200/80">
      <button
        onClick={() => toggle(id)}
        className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
      >
        <span className="flex items-center gap-2">
          <span className="text-slate-500">{icon}</span>
          {title}
        </span>
        {expanded[id] ? (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        )}
      </button>
      {expanded[id] && <div className="px-2.5 pb-2.5 pt-1 grid grid-cols-2 gap-1.5">{children}</div>}
    </div>
  );

  const ToolBtn: React.FC<{
    label: string;
    active?: boolean;
    onClick: () => void;
    fullWidth?: boolean;
  }> = ({ label, active, onClick, fullWidth }) => (
    <button
      onClick={onClick}
      className={`${fullWidth ? 'col-span-2' : ''} px-2 py-1.5 rounded border text-[11px] font-medium text-left truncate transition-all ${
        active
          ? 'bg-indigo-50 border-indigo-400 text-indigo-700'
          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
      }`}
    >
      {label}
    </button>
  );

  return (
    <aside className="w-60 bg-white border-r border-slate-200 flex flex-col shrink-0 overflow-y-auto z-20">
      <div className="px-3 py-2 border-b border-slate-200 bg-slate-50/60">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Design Palette
        </span>
      </div>

      {/* 1. Selection tools */}
      <Section id="selection" title="1. Selection Tools" icon={<MousePointer2 className="w-3.5 h-3.5" />}>
        <ToolBtn
          label="Select / Move"
          active={toolMode === 'select'}
          onClick={() => setToolMode('select')}
        />
        <ToolBtn
          label="Pan Canvas"
          active={toolMode === 'pan'}
          onClick={() => setToolMode('pan')}
        />
      </Section>

      {/* 2. Venue tools */}
      <Section id="venue" title="2. Venue Tools" icon={<Building2 className="w-3.5 h-3.5" />}>
        <ToolBtn
          label="Draw Usable Area"
          active={toolMode === 'draw_usable'}
          onClick={() => setToolMode(toolMode === 'draw_usable' ? 'select' : 'draw_usable')}
        />
        <ToolBtn
          label="Draw Restricted"
          active={toolMode === 'draw_restricted'}
          onClick={() => setToolMode(toolMode === 'draw_restricted' ? 'select' : 'draw_restricted')}
        />
        <ToolBtn
          label="Draw Walkway"
          active={toolMode === 'draw_walkway'}
          onClick={() => setToolMode(toolMode === 'draw_walkway' ? 'select' : 'draw_walkway')}
        />
        <ToolBtn label="+ Stage / Mandap" onClick={() => addVenueObject('stage', 'Stage')} />
        <ToolBtn label="+ Dance Floor" onClick={() => addVenueObject('dance_floor', 'Dance Floor')} />
        <ToolBtn label="+ Internal Wall" onClick={() => addVenueObject('wall', 'Internal Wall')} />
        <ToolBtn label="+ Pillar" onClick={() => addVenueObject('pillar', 'Pillar')} />
        <ToolBtn label="+ Entrance" onClick={() => addVenueObject('entrance', 'Entrance')} />
        <ToolBtn label="+ Exit" onClick={() => addVenueObject('exit', 'Exit')} />
        <ToolBtn label="+ Emergency Path" onClick={() => addVenueObject('emergency_path', 'Emergency Path')} />
        <ToolBtn label="+ Food Counter" onClick={() => addVenueObject('food_counter', 'Food Counter')} />
        <ToolBtn label="+ Buffet Area" onClick={() => addVenueObject('buffet', 'Buffet Area')} />
        <ToolBtn label="+ Washroom" onClick={() => addVenueObject('washroom', 'Washroom')} />
      </Section>

      {/* 3. Tables */}
      <Section id="tables" title="3. Tables" icon={<CircleDot className="w-3.5 h-3.5" />}>
        <ToolBtn label="Round (4 seats)" onClick={() => addTablePreset('round', 4)} />
        <ToolBtn label="Round (6 seats)" onClick={() => addTablePreset('round', 6)} />
        <ToolBtn label="Round (8 seats)" onClick={() => addTablePreset('round', 8)} />
        <ToolBtn label="Round (10 seats)" onClick={() => addTablePreset('round', 10)} />
        <ToolBtn label="Round (12 seats)" onClick={() => addTablePreset('round', 12)} />
        <ToolBtn label="Square (4 seats)" onClick={() => addTablePreset('square', 4)} />
        <ToolBtn label="Rect (6 seats)" onClick={() => addTablePreset('rectangle', 6)} />
        <ToolBtn label="Rect (8 seats)" onClick={() => addTablePreset('rectangle', 8)} />
        <ToolBtn label="Rect (10 seats)" onClick={() => addTablePreset('rectangle', 10)} />
        <ToolBtn label="Oval (8 seats)" onClick={() => addTablePreset('oval', 8)} />
        <ToolBtn
          fullWidth
          label="Draw Custom Polygon Table"
          active={toolMode === 'draw_table_polygon'}
          onClick={() =>
            setToolMode(toolMode === 'draw_table_polygon' ? 'select' : 'draw_table_polygon')
          }
        />
        {customPresets.length > 0 && (
          <div className="col-span-2 pt-1.5 mt-1 border-t border-slate-100 space-y-1">
            <div className="text-[10px] font-semibold uppercase text-slate-400">Saved Presets</div>
            {customPresets.map((p) => (
              <div key={p.id} className="flex items-center gap-1">
                <button
                  onClick={() => addTableFromPreset(p.id)}
                  className="flex-1 px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-300 text-[11px] text-left truncate text-slate-700"
                >
                  + {p.name}
                </button>
                <button
                  onClick={() => deletePreset(p.id)}
                  title="Remove preset"
                  className="px-1.5 py-1 text-[10px] text-slate-400 hover:text-red-600"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* 4. Chairs */}
      <Section id="chairs" title="4. Chairs" icon={<Armchair className="w-3.5 h-3.5" />}>
        <ToolBtn label="+ Standard Chair" onClick={() => addStandaloneChair('standard')} />
        <ToolBtn label="+ Armchair" onClick={() => addStandaloneChair('armchair')} />
        <ToolBtn label="+ Wheelchair Space" onClick={() => addStandaloneChair('wheelchair')} />
        <ToolBtn label="+ Bench" onClick={() => addStandaloneChair('bench')} />
        <ToolBtn label="+ Sofa Seating" onClick={() => addStandaloneChair('sofa')} />
      </Section>

      {/* 5. Furniture */}
      <Section id="furniture" title="5. Furniture" icon={<Sofa className="w-3.5 h-3.5" />}>
        <ToolBtn label="+ Gift Table" onClick={() => addVenueObject('furniture', 'Gift Table')} />
        <ToolBtn label="+ Cake / Sweets" onClick={() => addVenueObject('furniture', 'Cake Table')} />
        <ToolBtn label="+ DJ Booth" onClick={() => addVenueObject('furniture', 'DJ Booth')} />
        <ToolBtn label="+ Lounge Pod" onClick={() => addVenueObject('furniture', 'Lounge Pod')} />
      </Section>

      {/* 6. Seating zones */}
      <Section id="zones" title="6. Seating Zones" icon={<Layers className="w-3.5 h-3.5" />}>
        <ToolBtn label="+ VIP Zone" onClick={() => addZone('vip', 'VIP Zone')} />
        <ToolBtn label="+ Family Zone" onClick={() => addZone('family', 'Family Zone')} />
        <ToolBtn label="+ Friends Zone" onClick={() => addZone('friends', 'Friends Zone')} />
        <ToolBtn label="+ Elderly Zone" onClick={() => addZone('elderly', 'Elderly Comfort')} />
      </Section>

      {/* 7. Guest management */}
      <Section id="guests" title="7. Guest Management" icon={<Users className="w-3.5 h-3.5" />}>
        <ToolBtn
          fullWidth
          label="Open Guest Directory (Milestone 4)"
          onClick={() => onStatusToast('Guest Management Drawer scheduled for Milestone 4')}
        />
      </Section>

      {/* 8. Families & groups */}
      <Section id="families" title="8. Families & Groups" icon={<HeartHandshake className="w-3.5 h-3.5" />}>
        <ToolBtn
          fullWidth
          label="Manage Families & Rules (Milestone 4)"
          onClick={() => onStatusToast('Families & Relationship Graph scheduled for Milestone 4')}
        />
      </Section>

      {/* 9. Decorations */}
      <Section id="decorations" title="9. Decorations" icon={<Flower2 className="w-3.5 h-3.5" />}>
        <ToolBtn label="+ Floral Arch" onClick={() => addVenueObject('decoration', 'Floral Arch')} />
        <ToolBtn label="+ Photo Booth" onClick={() => addVenueObject('decoration', 'Photo Booth')} />
        <ToolBtn label="+ Rangoli / Center" onClick={() => addVenueObject('decoration', 'Rangoli')} />
        <ToolBtn label="+ Welcome Stand" onClick={() => addVenueObject('decoration', 'Welcome Stand')} />
      </Section>

      {/* 10. Measurement tools */}
      <Section id="measurement" title="10. Measurement Tools" icon={<Ruler className="w-3.5 h-3.5" />}>
        <ToolBtn
          label="Measure Distance"
          active={toolMode === 'measure'}
          onClick={() => setToolMode(toolMode === 'measure' ? 'select' : 'measure')}
        />
        <ToolBtn
          label={showClearance ? 'Hide Clearances' : 'Show Clearances'}
          active={showClearance}
          onClick={toggleClearance}
        />
      </Section>

      {/* Quick Tip Footer */}
      <div className="mt-auto p-3 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 space-y-1">
        <div className="flex items-center gap-1.5 font-medium text-slate-600">
          <Hand className="w-3 h-3" />
          <span>Shortcuts</span>
        </div>
        <p>Scroll: Zoom • Space+Drag: Pan</p>
        <p>Shift+Click: Multi-select • Del: Remove</p>
      </div>
    </aside>
  );
};
