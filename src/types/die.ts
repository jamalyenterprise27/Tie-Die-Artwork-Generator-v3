export type DieTab = 'cylinder' | 'flat' | 'box' | 'shape';

export type ShapeKind = 'rectangle' | 'circle' | 'triangle' | 'hexagon';
export type CornerMode = '' | 'sharp' | 'round' | 'cut';
export type TriangleOrientation = 'point_up' | 'point_down';
export type HexagonOrientation = 'points_across' | 'points_around';

export interface BaseDie {
  id: string;
  name: string;
  across: string;
  down: string;
  gapAcross: string;
  qty: string;
}

export interface CylinderDie extends BaseDie {
  tab: 'cylinder';
  width: string;
  height: string;
  corner: string;
  teeth: string;
}

export interface FlatDie extends BaseDie {
  tab: 'flat';
  width: string;
  height: string;
  corner: string;
  gapAround: string;
}

export interface ShapeDie extends BaseDie {
  tab: 'shape';
  shape: ShapeKind;
  width: string;
  height: string;
  diameter: string;
  cornerMode: CornerMode;
  cornerValue: string;
  triangleOrientation: TriangleOrientation;
  hexagonOrientation: HexagonOrientation;
  gapAround: string;
}

export type DieItem = CylinderDie | FlatDie | ShapeDie;

export interface ShopSettings {
  toothPitch: string;
  maxWeb: string;
  sideTrim: string;
  cylindersText: string;
  dieLinesOverprint: boolean;
}

export interface ComputedDie {
  W: number;
  H: number;
  WDisplay: string;
  HDisplay: string;
  across: number;
  down: number;
  totalUps: number;
  gapAcross: number;
  gapAcrossDisplay: string;
  gapAround: number;
  gapAroundDisplay: string;
  Wg: number;
  Hg: number;
  repeat: number | null;
  teeth: number | null;
  cornerRadius: number; // for tabs 1-2 or shape round/cut value
  cornerDisplay: string;
  web: number;
  qty: number | null;
  maxAround: number | null;
}

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning' | 'ok';
  dieId?: string;
  message: string;
}

export interface ReferenceOverlay {
  fileName: string;
  kind: 'pdf' | 'svg' | 'image';
  dataUrl: string;
  widthMm: number;
  heightMm: number;
  showUnderPreview: boolean;
  opacity: number;
  detected: {
    width?: string;
    height?: string;
    teeth?: string;
    across?: string;
    down?: string;
  } | null;
}
