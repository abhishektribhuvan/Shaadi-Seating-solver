import React, { useState } from 'react';
import {
  MousePointer2,
  Building2,
  CircleDot,
  Armchair,
  Layers,
  Flower2,
  Ruler,
  X,
  Hand,
  Sparkles,
} from 'lucide-react';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';

type RailCategory = 'venue' | 'tables' | 'chairs' | 'zones' | 'decor' | 'measure' | null;

interface LeftSidebarProps {
  onOpenAutoArrange?: () => void;
}

const CardBtn: React.FC<{
  title: string;
  subtitle?: string;
  active?: boolean;
  badge?: React.ReactNode;
  onClick: () => void;
}> = ({ title, subtitle, active, badge, onClick }) => (
  <button
    onClick={onClick}
    className={`p-2.5 rounded-lg border text-left transition-all flex items-center gap-2.5 ${
      active
        ? 'bg-indigo-50 border-indigo-400 text-indigo-800 shadow-xs'
        : 'bg-white border-slate-200 hover:border-indigo-300 hover:bg-slate-50/80 text-slate-700'
    }`}
  >
    {badge && <div className="shrink-0">{badge}</div>}
    <div className="min-w-0">
      <div className="text-xs font-medium truncate">{title}</div>
      {subtitle && <div className="text-[10px] text-slate-400 truncate">{subtitle}</div>}
    </div>
  </button>
);

export const LeftSidebar: React.FC<LeftSidebarProps> = ({ onOpenAutoArrange }) => {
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

  const [activeDrawer, setActiveDrawer] = useState<RailCategory>('tables');

  const railItems: {
    id: Exclude<RailCategory, null>;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { id: 'venue', label: 'Venue', icon: <Building2 className="w-5 h-5" /> },
    { id: 'tables', label: 'Tables', icon: <CircleDot className="w-5 h-5" /> },
    { id: 'chairs', label: 'Chairs', icon: <Armchair className="w-5 h-5" /> },
    { id: 'zones', label: 'Zones', icon: <Layers className="w-5 h-5" /> },
    { id: 'decor', label: 'Decor', icon: <Flower2 className="w-5 h-5" /> },
    { id: 'measure', label: 'Tools', icon: <Ruler className="w-5 h-5" /> },
  ];

  return (
    <div className="flex shrink-0 z-20 h-full">
      {/* Sleek 64px Icon Rail */}
      <nav className="w-16 bg-white border-r border-slate-200 flex flex-col items-center py-2.5 gap-1.5">
        <button
          onClick={() => {
            setToolMode('select');
          }}
          className={`w-12 py-2 rounded-lg flex flex-col items-center gap-1 transition-colors ${
            toolMode === 'select' && activeDrawer === null
              ? 'bg-indigo-50 text-indigo-700'
              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
          }`}
          title="Select & Move"
        >
          <MousePointer2 className="w-5 h-5" />
          <span className="text-[10px] font-medium">Select</span>
        </button>

        <div className="w-8 h-px bg-slate-200 my-0.5" />

        {railItems.map((item) => {
          const isOpen = activeDrawer === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveDrawer(isOpen ? null : item.id)}
              className={`w-12 py-2 rounded-lg flex flex-col items-center gap-1 transition-colors ${
                isOpen
                  ? 'bg-indigo-50 text-indigo-700 font-semibold'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
              }`}
            >
              {item.icon}
              <span className="text-[10px] font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Airy Flyout Drawer */}
      {activeDrawer && (
        <aside className="w-64 bg-slate-50/70 border-r border-slate-200 flex flex-col h-full overflow-y-auto">
          <div className="px-3.5 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between sticky top-0 z-10">
            <span className="text-xs font-semibold text-slate-800 capitalize">
              {activeDrawer === 'measure' ? 'Measure & View' : `${activeDrawer} Library`}
            </span>
            <button
              onClick={() => setActiveDrawer(null)}
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              title="Collapse panel"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-3 space-y-4">
            {activeDrawer === 'venue' && (
              <>
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Areas & Boundaries
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    <CardBtn
                      title="Draw Usable Area"
                      subtitle="Where tables can be placed"
                      active={toolMode === 'draw_usable'}
                      onClick={() =>
                        setToolMode(toolMode === 'draw_usable' ? 'select' : 'draw_usable')
                      }
                    />
                    <CardBtn
                      title="Draw Walkway / Aisle"
                      subtitle="Keep clear for guests & staff"
                      active={toolMode === 'draw_walkway'}
                      onClick={() =>
                        setToolMode(toolMode === 'draw_walkway' ? 'select' : 'draw_walkway')
                      }
                    />
                    <CardBtn
                      title="Draw Restricted Area"
                      subtitle="No seating permitted"
                      active={toolMode === 'draw_restricted'}
                      onClick={() =>
                        setToolMode(toolMode === 'draw_restricted' ? 'select' : 'draw_restricted')
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Architecture & Catering
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <CardBtn title="Stage" onClick={() => addVenueObject('stage', 'Stage')} />
                    <CardBtn title="Dance Floor" onClick={() => addVenueObject('dance_floor', 'Dance Floor')} />
                    <CardBtn title="Wall" onClick={() => addVenueObject('wall', 'Internal Wall')} />
                    <CardBtn title="Pillar" onClick={() => addVenueObject('pillar', 'Pillar')} />
                    <CardBtn title="Entrance" onClick={() => addVenueObject('entrance', 'Entrance')} />
                    <CardBtn title="Exit" onClick={() => addVenueObject('exit', 'Exit')} />
                    <CardBtn title="Buffet" onClick={() => addVenueObject('buffet', 'Buffet Area')} />
                    <CardBtn title="Food Stall" onClick={() => addVenueObject('food_counter', 'Food Counter')} />
                    <CardBtn title="Emergency" onClick={() => addVenueObject('emergency_path', 'Emergency Path')} />
                    <CardBtn title="Washroom" onClick={() => addVenueObject('washroom', 'Washroom')} />
                  </div>
                </div>
              </>
            )}

            {activeDrawer === 'tables' && (
              <>
                {onOpenAutoArrange && (
                  <button
                    onClick={onOpenAutoArrange}
                    className="w-full p-2.5 rounded-lg bg-indigo-50 border border-indigo-200 hover:bg-indigo-100/80 text-indigo-800 text-xs font-medium flex items-center gap-2 transition-colors"
                  >
                    <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
                    <div className="text-left">
                      <div>Auto Arrange Tables & Guests</div>
                      <div className="text-[10px] text-indigo-600/80 font-normal">
                        Creates family & friend tables in 1 click
                      </div>
                    </div>
                  </button>
                )}

                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Round Tables
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[4, 6, 8, 10, 12].map((cap) => (
                      <CardBtn
                        key={`rnd_${cap}`}
                        title={`${cap} Seats`}
                        subtitle="Round"
                        badge={<span className="w-4 h-4 rounded-full border-2 border-slate-500 block" />}
                        onClick={() => addTablePreset('round', cap)}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Rectangular, Square & Oval
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <CardBtn
                      title="4 Seats"
                      subtitle="Square"
                      badge={<span className="w-3.5 h-3.5 rounded-xs border-2 border-slate-500 block" />}
                      onClick={() => addTablePreset('square', 4)}
                    />
                    <CardBtn
                      title="6 Seats"
                      subtitle="Rect"
                      badge={<span className="w-4 h-3 rounded-xs border-2 border-slate-500 block" />}
                      onClick={() => addTablePreset('rectangle', 6)}
                    />
                    <CardBtn
                      title="8 Seats"
                      subtitle="Rect"
                      badge={<span className="w-4 h-3 rounded-xs border-2 border-slate-500 block" />}
                      onClick={() => addTablePreset('rectangle', 8)}
                    />
                    <CardBtn
                      title="10 Seats"
                      subtitle="Rect"
                      badge={<span className="w-4 h-3 rounded-xs border-2 border-slate-500 block" />}
                      onClick={() => addTablePreset('rectangle', 10)}
                    />
                    <CardBtn
                      title="8 Seats"
                      subtitle="Oval"
                      badge={<span className="w-4 h-3 rounded-full border-2 border-slate-500 block" />}
                      onClick={() => addTablePreset('oval', 8)}
                    />
                    <CardBtn
                      title="Custom"
                      subtitle="Draw Poly"
                      active={toolMode === 'draw_table_polygon'}
                      onClick={() =>
                        setToolMode(
                          toolMode === 'draw_table_polygon' ? 'select' : 'draw_table_polygon'
                        )
                      }
                    />
                  </div>
                </div>

                {customPresets.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Saved Presets
                    </div>
                    <div className="space-y-1">
                      {customPresets.map((p) => (
                        <div key={p.id} className="flex items-center gap-1">
                          <button
                            onClick={() => addTableFromPreset(p.id)}
                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-indigo-300 text-xs text-left truncate text-slate-700"
                          >
                            + {p.name}
                          </button>
                          <button
                            onClick={() => deletePreset(p.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 text-xs"
                            title="Delete preset"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {activeDrawer === 'chairs' && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Individual Seating
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  <CardBtn title="Standard Chair" subtitle="45 × 45 cm" onClick={() => addStandaloneChair('standard')} />
                  <CardBtn title="Armchair" subtitle="VIP / Head Table" onClick={() => addStandaloneChair('armchair')} />
                  <CardBtn title="Wheelchair Space" subtitle="Accessible slot" onClick={() => addStandaloneChair('wheelchair')} />
                  <CardBtn title="Banquet Bench" subtitle="Multi-seat bench" onClick={() => addStandaloneChair('bench')} />
                  <CardBtn title="Lounge Sofa" subtitle="Lounge seating" onClick={() => addStandaloneChair('sofa')} />
                </div>
              </div>
            )}

            {activeDrawer === 'zones' && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Seating Zones
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  <CardBtn title="VIP Zone" subtitle="Close to stage/mandap" onClick={() => addZone('vip', 'VIP Zone')} />
                  <CardBtn title="Family Zone" subtitle="Bride & Groom families" onClick={() => addZone('family', 'Family Zone')} />
                  <CardBtn title="Friends Zone" subtitle="Social & college groups" onClick={() => addZone('friends', 'Friends Zone')} />
                  <CardBtn title="Elderly Comfort" subtitle="Quiet & easy access" onClick={() => addZone('elderly', 'Elderly Comfort')} />
                </div>
              </div>
            )}

            {activeDrawer === 'decor' && (
              <>
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Event Furniture
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <CardBtn title="Gift Table" onClick={() => addVenueObject('furniture', 'Gift Table')} />
                    <CardBtn title="Cake Table" onClick={() => addVenueObject('furniture', 'Cake Table')} />
                    <CardBtn title="DJ Booth" onClick={() => addVenueObject('furniture', 'DJ Booth')} />
                    <CardBtn title="Lounge Pod" onClick={() => addVenueObject('furniture', 'Lounge Pod')} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Decorations
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <CardBtn title="Floral Arch" onClick={() => addVenueObject('decoration', 'Floral Arch')} />
                    <CardBtn title="Photo Booth" onClick={() => addVenueObject('decoration', 'Photo Booth')} />
                    <CardBtn title="Rangoli" onClick={() => addVenueObject('decoration', 'Rangoli')} />
                    <CardBtn title="Welcome" onClick={() => addVenueObject('decoration', 'Welcome Stand')} />
                  </div>
                </div>
              </>
            )}

            {activeDrawer === 'measure' && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Canvas & Measurement
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  <CardBtn
                    title="Pan Canvas"
                    subtitle="Or hold Space + Drag"
                    badge={<Hand className="w-4 h-4 text-slate-500" />}
                    active={toolMode === 'pan'}
                    onClick={() => setToolMode(toolMode === 'pan' ? 'select' : 'pan')}
                  />
                  <CardBtn
                    title="Measure Distance"
                    subtitle="Click & drag between two points"
                    badge={<Ruler className="w-4 h-4 text-slate-500" />}
                    active={toolMode === 'measure'}
                    onClick={() => setToolMode(toolMode === 'measure' ? 'select' : 'measure')}
                  />
                  <CardBtn
                    title={showClearance ? 'Hide Clearance Rings' : 'Show Clearance Rings'}
                    subtitle="Visualizes chair & walkway buffer"
                    active={showClearance}
                    onClick={toggleClearance}
                  />
                </div>
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
};
