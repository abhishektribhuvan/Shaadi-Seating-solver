import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Stage, Layer, Rect, Circle, Ellipse, Group, Text, Line, Transformer } from 'react-konva';
import type Konva from 'konva';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Grid3X3,
  Magnet,
  Ruler,
  ShieldAlert,
} from 'lucide-react';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { useGuestStore } from '../../store/useGuestStore';
import { cmToUnit, formatDimension } from '../../utils/units';
import { registerKonvaStage } from '../../utils/exportPng';
import type {
  Chair,
  DiningTable,
  Point2D,
  VenueBoundary,
  VenueObject,
  VenueZone,
} from '../../types/domain';

const BASE_PX_PER_CM = 0.35;

export const VenueCanvas: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const transformerRef = useRef<Konva.Transformer>(null);

  const [stageSize, setStageSize] = useState({ width: 900, height: 650 });
  const [spaceDown, setSpaceDown] = useState(false);
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [measurePts, setMeasurePts] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [polyDraft, setPolyDraft] = useState<Point2D[]>([]);
  const [polyCursor, setPolyCursor] = useState<Point2D | null>(null);

  const {
    venue,
    boundaries,
    tables,
    chairs,
    objects,
    zones,
    toolMode,
    zoom,
    panX,
    panY,
    showGrid,
    showRulers,
    showClearance,
    selectedIds,
    setToolMode,
    setZoom,
    setPan,
    toggleGrid,
    toggleSnap,
    toggleRulers,
    toggleClearance,
    selectIds,
    toggleSelectId,
    clearSelection,
    addBoundary,
    updateBoundary,
    addCustomPolygonTable,
    updateTable,
    updateChair,
    updateVenueObject,
    updateZone,
  } = useWorkspaceStore();

  const guests = useGuestStore((s) => s.guests);
  const families = useGuestStore((s) => s.families);
  const guestMap = new Map(guests.map((g) => [g.id, g]));
  const familyMap = new Map(families.map((f) => [f.id, f.name]));

  const scale = BASE_PX_PER_CM * zoom;

  useEffect(() => {
    registerKonvaStage(stageRef.current);
    return () => registerKonvaStage(null);
  }, []);

  // ResizeObserver to keep Stage matched to container
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setStageSize({
          width: Math.max(200, Math.floor(entry.contentRect.width)),
          height: Math.max(200, Math.floor(entry.contentRect.height)),
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isPolyDrawing =
    toolMode === 'draw_usable' ||
    toolMode === 'draw_restricted' ||
    toolMode === 'draw_walkway' ||
    toolMode === 'draw_table_polygon';

  const commitPolygonDraft = useCallback(
    (pts: Point2D[]) => {
      if (pts.length < 3) return;
      if (toolMode === 'draw_usable') addBoundary('usable', 'Usable Seating Area', pts);
      else if (toolMode === 'draw_restricted') addBoundary('restricted', 'Restricted Area', pts);
      else if (toolMode === 'draw_walkway') addBoundary('walkway', 'Walkway Corridor', pts);
      else if (toolMode === 'draw_table_polygon') addCustomPolygonTable(pts, 8);
      setPolyDraft([]);
      setPolyCursor(null);
    },
    [toolMode, addBoundary, addCustomPolygonTable]
  );

  // Spacebar pan + Enter/Esc polygon drawing shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        setSpaceDown(true);
      }
      if (isPolyDrawing && e.key === 'Enter' && polyDraft.length >= 3) {
        e.preventDefault();
        commitPolygonDraft(polyDraft);
      }
      if (isPolyDrawing && e.key === 'Escape') {
        setPolyDraft([]);
        setPolyCursor(null);
        setToolMode('select');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceDown(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [isPolyDrawing, polyDraft, commitPolygonDraft, setToolMode]);

  // Sync Konva Transformer with selected nodes
  useEffect(() => {
    const tr = transformerRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;

    const nodes: Konva.Node[] = [];
    for (const id of selectedIds) {
      const n = stage.findOne(`#node_${id}`);
      if (n) nodes.push(n);
    }
    tr.nodes(nodes);
    tr.getLayer()?.batchDraw();
  }, [selectedIds, tables, objects, zones, chairs]);

  const snapCm = useCallback(
    (valCm: number) => {
      if (!venue.snapToGrid) return valCm;
      const step = venue.gridSpacingCm;
      return Math.round(valCm / step) * step;
    },
    [venue.snapToGrid, venue.gridSpacingCm]
  );

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const zoomBy = e.evt.deltaY < 0 ? 1.1 : 1 / 1.1;
    const newZoom = Math.min(3.5, Math.max(0.25, zoom * zoomBy));
    const newScale = BASE_PX_PER_CM * newZoom;

    const worldX = (pointer.x - panX) / scale;
    const worldY = (pointer.y - panY) / scale;

    setZoom(newZoom);
    setPan(pointer.x - worldX * newScale, pointer.y - worldY * newScale);
  };

  const isPanning = toolMode === 'pan' || spaceDown;

  const handleStageMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (isPanning) return;

    const stage = stageRef.current;
    if (!stage) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    const wx = (pointer.x - panX) / scale;
    const wy = (pointer.y - panY) / scale;

    if (toolMode === 'measure') {
      setMeasurePts({ x1: wx, y1: wy, x2: wx, y2: wy });
      return;
    }

    if (isPolyDrawing) {
      const pt = { x: snapCm(wx), y: snapCm(wy) };
      setPolyDraft((prev) => [...prev, pt]);
      return;
    }

    // Clicked empty background or venue floor
    const targetName = e.target.name();
    if (e.target === stage || targetName === 'venue_bg') {
      if (!e.evt.shiftKey) clearSelection();
      setMarquee({ x1: wx, y1: wy, x2: wx, y2: wy });
    }
  };

  const handleStageMouseMove = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    const wx = (pointer.x - panX) / scale;
    const wy = (pointer.y - panY) / scale;

    if (isPolyDrawing) {
      setPolyCursor({ x: snapCm(wx), y: snapCm(wy) });
      return;
    }
    if (toolMode === 'measure' && measurePts) {
      setMeasurePts((prev) => (prev ? { ...prev, x2: wx, y2: wy } : null));
      return;
    }
    if (marquee) {
      setMarquee((prev) => (prev ? { ...prev, x2: wx, y2: wy } : null));
    }
  };

  const handleStageMouseUp = () => {
    if (marquee) {
      const minX = Math.min(marquee.x1, marquee.x2);
      const maxX = Math.max(marquee.x1, marquee.x2);
      const minY = Math.min(marquee.y1, marquee.y2);
      const maxY = Math.max(marquee.y1, marquee.y2);

      if (maxX - minX > 10 && maxY - minY > 10) {
        const hits: string[] = [];
        tables.forEach((t) => {
          if (!t.isHidden && t.xCm >= minX && t.xCm <= maxX && t.yCm >= minY && t.yCm <= maxY) {
            hits.push(t.id);
          }
        });
        objects.forEach((o) => {
          if (!o.isHidden && o.xCm >= minX && o.xCm <= maxX && o.yCm >= minY && o.yCm <= maxY) {
            hits.push(o.id);
          }
        });
        if (hits.length > 0) selectIds(hits);
      }
      setMarquee(null);
    }
  };

  const handleSelectClick = (id: string, e: Konva.KonvaEventObject<MouseEvent>) => {
    if (toolMode !== 'select' || spaceDown) return;
    e.cancelBubble = true;
    if (e.evt.shiftKey) {
      toggleSelectId(id);
    } else {
      selectIds([id]);
    }
  };

  // Generate grid lines inside venue
  const gridLines: React.ReactNode[] = [];
  if (showGrid) {
    const step = venue.gridSpacingCm;
    for (let x = 0; x <= venue.widthCm; x += step) {
      const isMajor = Math.round(x / step) % 5 === 0;
      gridLines.push(
        <Line
          key={`gx_${x}`}
          points={[x, 0, x, venue.lengthCm]}
          stroke={isMajor ? '#cbd5e1' : '#e2e8f0'}
          strokeWidth={(isMajor ? 1 : 0.6) / scale}
          listening={false}
        />
      );
    }
    for (let y = 0; y <= venue.lengthCm; y += step) {
      const isMajor = Math.round(y / step) % 5 === 0;
      gridLines.push(
        <Line
          key={`gy_${y}`}
          points={[0, y, venue.widthCm, y]}
          stroke={isMajor ? '#cbd5e1' : '#e2e8f0'}
          strokeWidth={(isMajor ? 1 : 0.6) / scale}
          listening={false}
        />
      );
    }
  }

  // Ruler tick marks
  const rulerStepCm = venue.gridSpacingCm * 5;
  const xTicks: number[] = [];
  for (let x = 0; x <= venue.widthCm; x += rulerStepCm) xTicks.push(x);
  const yTicks: number[] = [];
  for (let y = 0; y <= venue.lengthCm; y += rulerStepCm) yTicks.push(y);

  const renderBoundary = (b: VenueBoundary) => {
    if (b.isHidden || b.points.length < 3) return null;
    const isSelected = selectedIds.includes(b.id);
    const flatPts = b.points.flatMap((p) => [p.x, p.y]);
    const styleMap = {
      outer: { fill: 'transparent', stroke: '#0f172a', dash: undefined },
      usable: { fill: 'rgba(16,185,129,0.06)', stroke: '#10b981', dash: [10, 6] },
      restricted: { fill: 'rgba(239,68,68,0.10)', stroke: '#ef4444', dash: [8, 5] },
      walkway: { fill: 'rgba(245,158,11,0.10)', stroke: '#d97706', dash: [12, 6] },
    }[b.boundaryType];

    return (
      <Group
        key={b.id}
        draggable={!b.isLocked && toolMode === 'select' && !spaceDown}
        onClick={(e) => handleSelectClick(b.id, e)}
        onDragEnd={(e) => {
          const dx = snapCm(e.target.x());
          const dy = snapCm(e.target.y());
          e.target.x(0);
          e.target.y(0);
          if (dx !== 0 || dy !== 0) {
            updateBoundary(b.id, {
              points: b.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
            });
          }
        }}
      >
        <Line
          points={flatPts}
          closed
          fill={styleMap.fill}
          stroke={isSelected ? '#4f46e5' : styleMap.stroke}
          strokeWidth={(isSelected ? 2.5 : 1.5) / scale}
          dash={styleMap.dash}
        />
        <Text
          x={b.points[0].x + 12}
          y={b.points[0].y + 10}
          text={b.label.toUpperCase()}
          fontSize={10 / scale}
          fontStyle="bold"
          fill={styleMap.stroke}
          listening={false}
        />
      </Group>
    );
  };

  const renderZone = (z: VenueZone) => {
    if (z.isHidden) return null;
    const isSelected = selectedIds.includes(z.id);
    return (
      <Group
        key={z.id}
        id={`node_${z.id}`}
        x={z.xCm}
        y={z.yCm}
        draggable={!z.isLocked && toolMode === 'select' && !spaceDown}
        onClick={(e) => handleSelectClick(z.id, e)}
        onDragEnd={(e) => {
          updateZone(z.id, { xCm: snapCm(e.target.x()), yCm: snapCm(e.target.y()) });
        }}
        onTransformEnd={(e) => {
          const node = e.target;
          const sx = node.scaleX();
          const sy = node.scaleY();
          node.scaleX(1);
          node.scaleY(1);
          updateZone(z.id, {
            xCm: snapCm(node.x()),
            yCm: snapCm(node.y()),
            widthCm: Math.max(100, z.widthCm * sx),
            lengthCm: Math.max(100, z.lengthCm * sy),
          });
        }}
      >
        <Rect
          x={-z.widthCm / 2}
          y={-z.lengthCm / 2}
          width={z.widthCm}
          height={z.lengthCm}
          fill={z.color}
          opacity={0.45}
          stroke={isSelected ? '#4f46e5' : '#94a3b8'}
          strokeWidth={(isSelected ? 2.5 : 1.2) / scale}
          dash={[12, 8]}
          cornerRadius={8}
        />
        <Text
          x={-z.widthCm / 2 + 16}
          y={-z.lengthCm / 2 + 14}
          text={z.name.toUpperCase()}
          fontSize={11 / scale}
          fontStyle="bold"
          fill="#475569"
          listening={false}
        />
      </Group>
    );
  };

  const renderVenueObject = (obj: VenueObject) => {
    if (obj.isHidden) return null;
    const isSelected = selectedIds.includes(obj.id);
    return (
      <Group
        key={obj.id}
        id={`node_${obj.id}`}
        x={obj.xCm}
        y={obj.yCm}
        rotation={obj.rotationDeg}
        draggable={!obj.isLocked && toolMode === 'select' && !spaceDown}
        onClick={(e) => handleSelectClick(obj.id, e)}
        onDragEnd={(e) => {
          updateVenueObject(obj.id, { xCm: snapCm(e.target.x()), yCm: snapCm(e.target.y()) });
        }}
        onTransformEnd={(e) => {
          const node = e.target;
          const sx = node.scaleX();
          const sy = node.scaleY();
          node.scaleX(1);
          node.scaleY(1);
          updateVenueObject(obj.id, {
            xCm: node.x(),
            yCm: node.y(),
            widthCm: Math.max(20, obj.widthCm * sx),
            lengthCm: Math.max(20, obj.lengthCm * sy),
            rotationDeg: Math.round(node.rotation()),
          });
        }}
      >
        {obj.shape === 'circle' ? (
          <Circle
            radius={obj.widthCm / 2}
            fill={obj.color}
            stroke={isSelected ? '#4f46e5' : obj.strokeColor}
            strokeWidth={(isSelected ? 2.5 : 1.5) / scale}
          />
        ) : (
          <Rect
            x={-obj.widthCm / 2}
            y={-obj.lengthCm / 2}
            width={obj.widthCm}
            height={obj.lengthCm}
            fill={obj.color}
            stroke={isSelected ? '#4f46e5' : obj.strokeColor}
            strokeWidth={(isSelected ? 2.5 : 1.5) / scale}
            cornerRadius={4}
          />
        )}
        <Text
          x={-obj.widthCm / 2}
          y={-6 / scale}
          width={obj.widthCm}
          align="center"
          text={obj.name}
          fontSize={11 / scale}
          fontStyle="bold"
          fill="#1e293b"
          listening={false}
        />
      </Group>
    );
  };

  const renderTable = (t: DiningTable) => {
    if (t.isHidden) return null;
    const isSelected = selectedIds.includes(t.id);
    const clearanceStroke = isSelected ? '#6366f1' : '#94a3b8';
    const tChairs = chairs.filter((c) => c.tableId === t.id);
    const assignedCount = tChairs.filter((c) => c.assignedGuestId).length;
    const famNames = Array.from(
      new Set(
        tChairs
          .map((c) => (c.assignedGuestId ? guestMap.get(c.assignedGuestId)?.familyId : null))
          .filter((fid): fid is string => Boolean(fid))
          .map((fid) => familyMap.get(fid) ?? '')
          .filter(Boolean)
      )
    );
    const famLabel =
      famNames.length > 0 ? famNames.slice(0, 2).join(', ') + (famNames.length > 2 ? '…' : '') : '';

    return (
      <Group
        key={t.id}
        id={`node_${t.id}`}
        x={t.xCm}
        y={t.yCm}
        rotation={t.rotationDeg}
        draggable={!t.isLocked && toolMode === 'select' && !spaceDown}
        onClick={(e) => handleSelectClick(t.id, e)}
        onDragEnd={(e) => {
          updateTable(t.id, { xCm: snapCm(e.target.x()), yCm: snapCm(e.target.y()) }, true);
        }}
        onTransformEnd={(e) => {
          const node = e.target;
          const sx = node.scaleX();
          const sy = node.scaleY();
          node.scaleX(1);
          node.scaleY(1);
          updateTable(
            t.id,
            {
              xCm: node.x(),
              yCm: node.y(),
              widthCm: Math.max(60, t.widthCm * sx),
              lengthCm: Math.max(60, t.lengthCm * sy),
              rotationDeg: Math.round(node.rotation()),
            },
            true
          );
        }}
      >
        {/* Clearance Ring */}
        {showClearance && (
          t.shape === 'round' ? (
            <Circle
              radius={t.widthCm / 2 + t.minClearanceCm * 0.5}
              stroke={clearanceStroke}
              strokeWidth={1 / scale}
              dash={[6, 6]}
              opacity={0.55}
              listening={false}
            />
          ) : (
            <Rect
              x={-(t.widthCm / 2 + t.minClearanceCm * 0.5)}
              y={-(t.lengthCm / 2 + t.minClearanceCm * 0.5)}
              width={t.widthCm + t.minClearanceCm}
              height={t.lengthCm + t.minClearanceCm}
              stroke={clearanceStroke}
              strokeWidth={1 / scale}
              dash={[6, 6]}
              opacity={0.55}
              cornerRadius={12}
              listening={false}
            />
          )
        )}

        {/* Table Body */}
        {t.shape === 'round' && (
          <Circle
            radius={t.widthCm / 2}
            fill={t.color}
            stroke={isSelected ? '#4f46e5' : '#334155'}
            strokeWidth={(isSelected ? 2.8 : 1.5) / scale}
            shadowColor="rgba(15,23,42,0.12)"
            shadowBlur={6}
            shadowOffsetY={2}
          />
        )}
        {t.shape === 'oval' && (
          <Ellipse
            radiusX={t.widthCm / 2}
            radiusY={t.lengthCm / 2}
            fill={t.color}
            stroke={isSelected ? '#4f46e5' : '#334155'}
            strokeWidth={(isSelected ? 2.8 : 1.5) / scale}
            shadowColor="rgba(15,23,42,0.12)"
            shadowBlur={6}
            shadowOffsetY={2}
          />
        )}
        {(t.shape === 'square' || t.shape === 'rectangle') && (
          <Rect
            x={-t.widthCm / 2}
            y={-t.lengthCm / 2}
            width={t.widthCm}
            height={t.lengthCm}
            fill={t.color}
            stroke={isSelected ? '#4f46e5' : '#334155'}
            strokeWidth={(isSelected ? 2.8 : 1.5) / scale}
            cornerRadius={6}
            shadowColor="rgba(15,23,42,0.12)"
            shadowBlur={6}
            shadowOffsetY={2}
          />
        )}
        {t.shape === 'polygon' && (
          <Line
            points={(t.customPolygon ?? [
              { x: -t.widthCm / 2, y: -t.lengthCm / 2 },
              { x: t.widthCm / 2, y: -t.lengthCm / 2 },
              { x: t.widthCm / 2, y: t.lengthCm / 2 },
              { x: -t.widthCm / 2, y: t.lengthCm / 2 },
            ]).flatMap((p) => [p.x, p.y])}
            closed
            fill={t.color}
            stroke={isSelected ? '#4f46e5' : '#334155'}
            strokeWidth={(isSelected ? 2.8 : 1.5) / scale}
            shadowColor="rgba(15,23,42,0.12)"
            shadowBlur={6}
            shadowOffsetY={2}
          />
        )}

        {/* Table Name, Capacity & Assigned Family Label */}
        <Text
          x={-t.widthCm / 2}
          y={famLabel ? -18 / scale : -12 / scale}
          width={t.widthCm}
          align="center"
          text={`${t.name}${t.isLocked ? ' 🔒' : ''}`}
          fontSize={10.5 / scale}
          fontStyle="bold"
          fill="#0f172a"
          listening={false}
        />
        <Text
          x={-t.widthCm / 2}
          y={famLabel ? -3 / scale : 3 / scale}
          width={t.widthCm}
          align="center"
          text={assignedCount > 0 ? `${assignedCount}/${t.capacity} seated` : `${t.capacity} seats`}
          fontSize={9 / scale}
          fill="#64748b"
          listening={false}
        />
        {famLabel && (
          <Text
            x={-t.widthCm / 2 + 6}
            y={11 / scale}
            width={t.widthCm - 12}
            align="center"
            text={famLabel}
            fontSize={8.5 / scale}
            fontStyle="bold"
            fill="#4338ca"
            listening={false}
          />
        )}
      </Group>
    );
  };

  const renderChair = (c: Chair) => {
    if (c.isHidden) return null;
    const isSelected = selectedIds.includes(c.id);
    const hasGuest = Boolean(c.assignedGuestId);
    return (
      <Group
        key={c.id}
        id={`node_${c.id}`}
        x={c.xCm}
        y={c.yCm}
        rotation={c.rotationDeg}
        draggable={!c.isLocked && toolMode === 'select' && !spaceDown}
        onClick={(e) => handleSelectClick(c.id, e)}
        onDragEnd={(e) => {
          updateChair(c.id, { xCm: snapCm(e.target.x()), yCm: snapCm(e.target.y()) });
        }}
      >
        <Rect
          x={-c.widthCm / 2}
          y={-c.lengthCm / 2}
          width={c.widthCm}
          height={c.lengthCm}
          fill={hasGuest ? '#a5b4fc' : c.isAccessible ? '#bae6fd' : c.color}
          stroke={isSelected ? '#4f46e5' : c.isManuallyAdjusted ? '#d97706' : '#475569'}
          strokeWidth={(isSelected ? 2.2 : 1) / scale}
          cornerRadius={c.chairType === 'wheelchair' ? 12 : c.chairType === 'sofa' ? 8 : 5}
        />
        {/* Chair backrest indicator */}
        <Rect
          x={-c.widthCm / 2 + 4}
          y={-c.lengthCm / 2}
          width={c.widthCm - 8}
          height={7}
          fill="#64748b"
          cornerRadius={2}
          listening={false}
        />
        {/* Armchair / Sofa side armrests */}
        {(c.chairType === 'armchair' || c.chairType === 'sofa') && (
          <>
            <Rect
              x={-c.widthCm / 2}
              y={-c.lengthCm / 2 + 5}
              width={5}
              height={c.lengthCm - 10}
              fill="#64748b"
              cornerRadius={2}
              listening={false}
            />
            <Rect
              x={c.widthCm / 2 - 5}
              y={-c.lengthCm / 2 + 5}
              width={5}
              height={c.lengthCm - 10}
              fill="#64748b"
              cornerRadius={2}
              listening={false}
            />
          </>
        )}
        {/* Wheelchair accessibility inner ring */}
        {c.chairType === 'wheelchair' && (
          <Circle
            radius={Math.min(c.widthCm, c.lengthCm) * 0.24}
            stroke="#0284c7"
            strokeWidth={1.6 / scale}
            listening={false}
          />
        )}
        {hasGuest && zoom >= 0.7 && (
          <Text
            x={-c.widthCm / 2 - 12}
            y={c.lengthCm / 2 + 2}
            width={c.widthCm + 24}
            align="center"
            text={guestMap.get(c.assignedGuestId!)?.fullName.split(' ')[0] ?? ''}
            fontSize={7.5 / scale}
            fill="#1e1b4b"
            listening={false}
          />
        )}
      </Group>
    );
  };

  return (
    <div
      ref={containerRef}
      className={`flex-1 relative bg-[#e9ecef] overflow-hidden ${
        isPanning
          ? 'cursor-grab active:cursor-grabbing'
          : toolMode === 'measure' || isPolyDrawing
            ? 'cursor-crosshair'
            : 'cursor-default'
      }`}
    >
      {isPolyDrawing && (
        <div className="absolute top-8 left-1/2 -translate-x-1/2 z-30 bg-indigo-700 text-white text-xs px-3.5 py-1.5 rounded-full shadow-md flex items-center gap-3">
          <span>
            Drawing {toolMode.replace('draw_', '').replace('_', ' ')} ({polyDraft.length} pts) — Click to add vertex • Double-click or Enter to finish • Esc to cancel
          </span>
          {polyDraft.length >= 3 && (
            <button
              onClick={() => commitPolygonDraft(polyDraft)}
              className="px-2 py-0.5 bg-white text-indigo-700 rounded font-semibold text-[11px]"
            >
              Finish
            </button>
          )}
        </div>
      )}
      {/* Top & Left Rulers */}
      {showRulers && (
        <>
          <div className="absolute top-0 left-6 right-0 h-6 bg-white/95 border-b border-slate-300 z-10 pointer-events-none overflow-hidden">
            {xTicks.map((x) => {
              const px = panX + x * scale - 24;
              return (
                <div
                  key={`rx_${x}`}
                  style={{ left: `${px}px` }}
                  className="absolute top-0 h-full border-l border-slate-300 pl-1 text-[9px] font-mono text-slate-500 flex items-center"
                >
                  {Number(cmToUnit(x, venue.unit).toFixed(1))}
                </div>
              );
            })}
          </div>
          <div className="absolute top-6 left-0 bottom-0 w-6 bg-white/95 border-r border-slate-300 z-10 pointer-events-none overflow-hidden">
            {yTicks.map((y) => {
              const py = panY + y * scale - 24;
              return (
                <div
                  key={`ry_${y}`}
                  style={{ top: `${py}px` }}
                  className="absolute left-0 w-full border-t border-slate-300 pt-0.5 text-[9px] font-mono text-slate-500 text-center"
                >
                  {Number(cmToUnit(y, venue.unit).toFixed(0))}
                </div>
              );
            })}
          </div>
          <div className="absolute top-0 left-0 w-6 h-6 bg-slate-100 border-r border-b border-slate-300 z-20 flex items-center justify-center text-[9px] font-mono text-slate-500">
            {venue.unit}
          </div>
        </>
      )}

      <Stage
        ref={stageRef}
        width={stageSize.width}
        height={stageSize.height}
        x={panX}
        y={panY}
        scaleX={scale}
        scaleY={scale}
        draggable={isPanning}
        onDragEnd={(e) => {
          if (e.target === stageRef.current) {
            setPan(e.target.x(), e.target.y());
          }
        }}
        onWheel={handleWheel}
        onMouseDown={handleStageMouseDown}
        onMouseMove={handleStageMouseMove}
        onMouseUp={handleStageMouseUp}
        onDblClick={() => {
          if (isPolyDrawing && polyDraft.length >= 3) {
            commitPolygonDraft(polyDraft);
          }
        }}
      >
        {/* Venue Boundary & Grid Layer */}
        <Layer>
          <Rect
            name="venue_bg"
            x={0}
            y={0}
            width={venue.widthCm}
            height={venue.lengthCm}
            fill="#ffffff"
            stroke="#334155"
            strokeWidth={2.5 / scale}
            shadowColor="rgba(15,23,42,0.12)"
            shadowBlur={18}
          />
          {gridLines}
          {boundaries.map(renderBoundary)}
          {zones.map(renderZone)}
        </Layer>

        {/* Venue Architectural Objects & Furniture Layer */}
        <Layer>{objects.map(renderVenueObject)}</Layer>

        {/* Tables & Individual Chairs Layer */}
        <Layer>
          {chairs.map(renderChair)}
          {tables.map(renderTable)}
        </Layer>

        {/* Interactive Overlay Layer (Transformer, Marquee, Measure) */}
        <Layer>
          <Transformer
            ref={transformerRef}
            rotateEnabled={true}
            borderStroke="#4f46e5"
            anchorStroke="#4f46e5"
            anchorFill="#ffffff"
            anchorSize={7}
          />

          {marquee && (
            <Rect
              x={Math.min(marquee.x1, marquee.x2)}
              y={Math.min(marquee.y1, marquee.y2)}
              width={Math.abs(marquee.x2 - marquee.x1)}
              height={Math.abs(marquee.y2 - marquee.y1)}
              fill="rgba(79,70,229,0.08)"
              stroke="#4f46e5"
              strokeWidth={1.2 / scale}
              dash={[6, 4]}
            />
          )}

          {measurePts && (
            <Group>
              <Line
                points={[measurePts.x1, measurePts.y1, measurePts.x2, measurePts.y2]}
                stroke="#dc2626"
                strokeWidth={2 / scale}
                dash={[6, 4]}
              />
              <Text
                x={(measurePts.x1 + measurePts.x2) / 2 + 8 / scale}
                y={(measurePts.y1 + measurePts.y2) / 2 - 14 / scale}
                text={formatDimension(
                  Math.hypot(measurePts.x2 - measurePts.x1, measurePts.y2 - measurePts.y1),
                  venue.unit,
                  2
                )}
                fontSize={12 / scale}
                fontStyle="bold"
                fill="#dc2626"
              />
            </Group>
          )}
          {polyDraft.length > 0 && (
            <Group>
              <Line
                points={[
                  ...polyDraft.flatMap((p) => [p.x, p.y]),
                  ...(polyCursor ? [polyCursor.x, polyCursor.y] : []),
                ]}
                closed={polyDraft.length >= 3 && !polyCursor}
                stroke="#4f46e5"
                strokeWidth={2 / scale}
                dash={[6, 4]}
                fill="rgba(79,70,229,0.12)"
              />
              {polyDraft.map((p, idx) => (
                <Circle
                  key={`pd_${idx}`}
                  x={p.x}
                  y={p.y}
                  radius={5 / scale}
                  fill="#4f46e5"
                  stroke="#ffffff"
                  strokeWidth={1.5 / scale}
                />
              ))}
            </Group>
          )}
        </Layer>
      </Stage>

      {/* Floating Canvas Controls HUD */}
      <div className="absolute bottom-3 left-8 z-20 bg-white/95 backdrop-blur-xs border border-slate-200 rounded-lg shadow-md px-1.5 py-1 flex items-center gap-1">
        <button
          onClick={() => setZoom(zoom - 0.15)}
          title="Zoom Out"
          className="p-1.5 rounded hover:bg-slate-100 text-slate-600"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="text-[11px] font-mono w-11 text-center text-slate-700 font-medium">
          {Math.round(zoom * 100)}%
        </span>
        <button
          onClick={() => setZoom(zoom + 0.15)}
          title="Zoom In"
          className="p-1.5 rounded hover:bg-slate-100 text-slate-600"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => {
            const fitScale = Math.min(
              (stageSize.width - 120) / (venue.widthCm * BASE_PX_PER_CM),
              (stageSize.height - 100) / (venue.lengthCm * BASE_PX_PER_CM)
            );
            const z = Math.min(1.5, Math.max(0.3, fitScale));
            setZoom(z);
            setPan(
              (stageSize.width - venue.widthCm * BASE_PX_PER_CM * z) / 2,
              (stageSize.height - venue.lengthCm * BASE_PX_PER_CM * z) / 2
            );
          }}
          title="Fit Venue to Screen"
          className="p-1.5 rounded hover:bg-slate-100 text-slate-600"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        <div className="h-4 w-px bg-slate-200 mx-0.5" />

        <button
          onClick={toggleGrid}
          title="Toggle Grid"
          className={`p-1.5 rounded ${showGrid ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-slate-100 text-slate-500'}`}
        >
          <Grid3X3 className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={toggleSnap}
          title="Snap to Grid"
          className={`p-1.5 rounded ${venue.snapToGrid ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-slate-100 text-slate-500'}`}
        >
          <Magnet className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={toggleRulers}
          title="Toggle Rulers"
          className={`p-1.5 rounded ${showRulers ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-slate-100 text-slate-500'}`}
        >
          <Ruler className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={toggleClearance}
          title="Toggle Clearance Rings"
          className={`p-1.5 rounded ${showClearance ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-slate-100 text-slate-500'}`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
