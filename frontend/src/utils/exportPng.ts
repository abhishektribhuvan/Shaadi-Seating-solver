import type Konva from 'konva';

let activeStage: Konva.Stage | null = null;

export function registerKonvaStage(stage: Konva.Stage | null) {
  activeStage = stage;
}

export function downloadFloorPlanPNG(filename = 'shaadi_venue_floor_plan.png'): boolean {
  if (!activeStage) return false;
  const dataUrl = activeStage.toDataURL({ pixelRatio: 2 });
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
  return true;
}
