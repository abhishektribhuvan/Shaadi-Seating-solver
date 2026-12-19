import type { UnitType } from '../types/domain';

const CM_PER_FOOT = 30.48;
const CM_PER_METER = 100.0;

export function cmToUnit(cm: number, unit: UnitType): number {
  switch (unit) {
    case 'ft':
      return cm / CM_PER_FOOT;
    case 'm':
      return cm / CM_PER_METER;
    case 'cm':
      return cm;
  }
}

export function unitToCm(value: number, unit: UnitType): number {
  switch (unit) {
    case 'ft':
      return value * CM_PER_FOOT;
    case 'm':
      return value * CM_PER_METER;
    case 'cm':
      return value;
  }
}

export function formatDimension(cm: number, unit: UnitType, decimals = 1): string {
  const val = cmToUnit(cm, unit);
  const rounded = Number(val.toFixed(decimals));
  return `${rounded} ${unit}`;
}

export function unitStepCm(unit: UnitType): number {
  switch (unit) {
    case 'ft':
      return CM_PER_FOOT; // 1 ft
    case 'm':
      return 50; // 0.5 m
    case 'cm':
      return 50; // 50 cm
  }
}
