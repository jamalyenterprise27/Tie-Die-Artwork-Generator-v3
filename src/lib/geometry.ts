import {
  CornerMode,
  HexagonOrientation,
  ShapeDie,
  ShapeKind,
  TriangleOrientation,
} from '../types/die';
import { fmtCoord } from './metrics';

export interface Point2D {
  x: number;
  y: number;
}

export type PathCommand =
  | { type: 'M'; x: number; y: number }
  | { type: 'L'; x: number; y: number }
  | { type: 'C'; cx1: number; cy1: number; cx2: number; cy2: number; x: number; y: number }
  | { type: 'Z' };

export type PathSegment =
  | { type: 'L'; x0: number; y0: number; x1: number; y1: number }
  | {
      type: 'C';
      x0: number;
      y0: number;
      cx1: number;
      cy1: number;
      cx2: number;
      cy2: number;
      x1: number;
      y1: number;
    };

const KAPPA = 0.5523;

export function getShapeVertices(
  shape: Exclude<ShapeKind, 'circle'>,
  W: number,
  H: number,
  triangleOrientation: TriangleOrientation,
  hexagonOrientation: HexagonOrientation
): Point2D[] {
  if (shape === 'rectangle') {
    return [
      { x: 0, y: 0 },
      { x: W, y: 0 },
      { x: W, y: H },
      { x: 0, y: H },
    ];
  }
  if (shape === 'triangle') {
    if (triangleOrientation === 'point_up') {
      return [
        { x: W / 2, y: 0 },
        { x: W, y: H },
        { x: 0, y: H },
      ];
    }
    return [
      { x: 0, y: 0 },
      { x: W, y: 0 },
      { x: W / 2, y: H },
    ];
  }
  // Hexagon
  if (hexagonOrientation === 'points_across') {
    const k = H / (2 * Math.sqrt(3));
    return [
      { x: k, y: 0 },
      { x: W - k, y: 0 },
      { x: W, y: H / 2 },
      { x: W - k, y: H },
      { x: k, y: H },
      { x: 0, y: H / 2 },
    ];
  }
  const k = W / (2 * Math.sqrt(3));
  return [
    { x: W / 2, y: 0 },
    { x: W, y: k },
    { x: W, y: H - k },
    { x: W / 2, y: H },
    { x: 0, y: H - k },
    { x: 0, y: k },
  ];
}

function unitVec(from: Point2D, to: Point2D): { vx: number; vy: number; len: number } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-12) return { vx: 0, vy: 0, len: 0 };
  return { vx: dx / len, vy: dy / len, len };
}

export function computeMaxCorner(
  shape: ShapeKind,
  W: number,
  H: number,
  cornerMode: CornerMode,
  triangleOrientation: TriangleOrientation,
  hexagonOrientation: HexagonOrientation
): number {
  if (shape === 'circle' || cornerMode === '' || cornerMode === 'sharp') {
    return 0;
  }
  const pts = getShapeVertices(shape, W, H, triangleOrientation, hexagonOrientation);
  const n = pts.length;
  const fVals: number[] = [];

  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const u = unitVec(curr, prev);
    const v = unitVec(curr, next);
    if (u.len < 1e-12 || v.len < 1e-12) {
      return 0;
    }
    if (cornerMode === 'cut') {
      fVals.push(1);
    } else {
      const dot = Math.max(-1, Math.min(1, u.vx * v.vx + u.vy * v.vy));
      const theta = Math.acos(dot);
      const tanHalf = Math.tan(theta / 2);
      if (tanHalf < 1e-12) return 0;
      fVals.push(1 / tanHalf);
    }
  }

  let minMax = Infinity;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const edgeLen = Math.hypot(b.x - a.x, b.y - a.y);
    const denom = fVals[i] + fVals[(i + 1) % n];
    if (denom < 1e-12) return 0;
    const candidate = edgeLen / denom;
    if (candidate < minMax) minMax = candidate;
  }

  return Number.isFinite(minMax) ? Math.max(0, minMax) : 0;
}

export function buildRoundedRectCommands(
  ox: number,
  oy: number,
  W: number,
  H: number,
  r: number
): PathCommand[] {
  if (r <= 1e-9) {
    return [
      { type: 'M', x: ox, y: oy },
      { type: 'L', x: ox + W, y: oy },
      { type: 'L', x: ox + W, y: oy + H },
      { type: 'L', x: ox, y: oy + H },
      { type: 'Z' },
    ];
  }
  const c = KAPPA * r;
  return [
    { type: 'M', x: ox, y: oy + r },
    {
      type: 'C',
      cx1: ox,
      cy1: oy + r - c,
      cx2: ox + r - c,
      cy2: oy,
      x: ox + r,
      y: oy,
    },
    { type: 'L', x: ox + W - r, y: oy },
    {
      type: 'C',
      cx1: ox + W - r + c,
      cy1: oy,
      cx2: ox + W,
      cy2: oy + r - c,
      x: ox + W,
      y: oy + r,
    },
    { type: 'L', x: ox + W, y: oy + H - r },
    {
      type: 'C',
      cx1: ox + W,
      cy1: oy + H - r + c,
      cx2: ox + W - r + c,
      cy2: oy + H,
      x: ox + W - r,
      y: oy + H,
    },
    { type: 'L', x: ox + r, y: oy + H },
    {
      type: 'C',
      cx1: ox + r - c,
      cy1: oy + H,
      cx2: ox,
      cy2: oy + H - r + c,
      x: ox,
      y: oy + H - r,
    },
    { type: 'Z' },
  ];
}

export function buildCircleCommands(ox: number, oy: number, diameter: number): PathCommand[] {
  const r = diameter / 2;
  const c = KAPPA * r;
  const cx = ox + r;
  const cy = oy + r;
  return [
    { type: 'M', x: cx, y: oy },
    {
      type: 'C',
      cx1: cx + c,
      cy1: oy,
      cx2: ox + diameter,
      cy2: cy - c,
      x: ox + diameter,
      y: cy,
    },
    {
      type: 'C',
      cx1: ox + diameter,
      cy1: cy + c,
      cx2: cx + c,
      cy2: oy + diameter,
      x: cx,
      y: oy + diameter,
    },
    {
      type: 'C',
      cx1: cx - c,
      cy1: oy + diameter,
      cx2: ox,
      cy2: cy + c,
      x: ox,
      y: cy,
    },
    {
      type: 'C',
      cx1: ox,
      cy1: cy - c,
      cx2: cx - c,
      cy2: oy,
      x: cx,
      y: oy,
    },
    { type: 'Z' },
  ];
}

export function buildShapeCommands(
  ox: number,
  oy: number,
  die: ShapeDie,
  W: number,
  H: number,
  cornerVal: number
): PathCommand[] {
  if (die.shape === 'circle') {
    return buildCircleCommands(ox, oy, W);
  }
  const pts = getShapeVertices(
    die.shape,
    W,
    H,
    die.triangleOrientation,
    die.hexagonOrientation
  ).map((p) => ({ x: ox + p.x, y: oy + p.y }));

  if (die.cornerMode === 'sharp' || die.cornerMode === '' || cornerVal <= 1e-9) {
    const cmds: PathCommand[] = [{ type: 'M', x: pts[0].x, y: pts[0].y }];
    for (let i = 1; i < pts.length; i++) {
      cmds.push({ type: 'L', x: pts[i].x, y: pts[i].y });
    }
    cmds.push({ type: 'Z' });
    return cmds;
  }

  const n = pts.length;
  const corners = pts.map((P, i) => {
    const prev = pts[(i - 1 + n) % n];
    const next = pts[(i + 1) % n];
    const u = unitVec(P, prev);
    const v = unitVec(P, next);
    const dot = Math.max(-1, Math.min(1, u.vx * v.vx + u.vy * v.vy));
    const theta = Math.acos(dot);

    if (die.cornerMode === 'cut') {
      const d = cornerVal;
      const A = { x: P.x + u.vx * d, y: P.y + u.vy * d };
      const B = { x: P.x + v.vx * d, y: P.y + v.vy * d };
      return { mode: 'cut' as const, A, B };
    }
    // Round
    const r = cornerVal;
    const d = r / Math.tan(theta / 2);
    const A = { x: P.x + u.vx * d, y: P.y + u.vy * d };
    const B = { x: P.x + v.vx * d, y: P.y + v.vy * d };
    const k = (4 / 3) * Math.tan((Math.PI - theta) / 4) * r;
    const C1 = { x: A.x - u.vx * k, y: A.y - u.vy * k };
    const C2 = { x: B.x - v.vx * k, y: B.y - v.vy * k };
    return { mode: 'round' as const, A, B, C1, C2 };
  });

  const cmds: PathCommand[] = [{ type: 'M', x: corners[0].A.x, y: corners[0].A.y }];
  for (let i = 0; i < n; i++) {
    const c = corners[i];
    if (i > 0) {
      if (Math.hypot(c.A.x - corners[i - 1].B.x, c.A.y - corners[i - 1].B.y) > 1e-6) {
        cmds.push({ type: 'L', x: c.A.x, y: c.A.y });
      }
    }
    if (c.mode === 'cut') {
      cmds.push({ type: 'L', x: c.B.x, y: c.B.y });
    } else {
      cmds.push({
        type: 'C',
        cx1: c.C1.x,
        cy1: c.C1.y,
        cx2: c.C2.x,
        cy2: c.C2.y,
        x: c.B.x,
        y: c.B.y,
      });
    }
  }
  cmds.push({ type: 'Z' });
  return cmds;
}

export function commandsToSegments(cmds: PathCommand[]): PathSegment[] {
  const segs: PathSegment[] = [];
  let startX = 0;
  let startY = 0;
  let curX = 0;
  let curY = 0;

  for (const cmd of cmds) {
    if (cmd.type === 'M') {
      startX = cmd.x;
      startY = cmd.y;
      curX = cmd.x;
      curY = cmd.y;
    } else if (cmd.type === 'L') {
      if (Math.hypot(cmd.x - curX, cmd.y - curY) > 1e-6) {
        segs.push({ type: 'L', x0: curX, y0: curY, x1: cmd.x, y1: cmd.y });
      }
      curX = cmd.x;
      curY = cmd.y;
    } else if (cmd.type === 'C') {
      segs.push({
        type: 'C',
        x0: curX,
        y0: curY,
        cx1: cmd.cx1,
        cy1: cmd.cy1,
        cx2: cmd.cx2,
        cy2: cmd.cy2,
        x1: cmd.x,
        y1: cmd.y,
      });
      curX = cmd.x;
      curY = cmd.y;
    } else if (cmd.type === 'Z') {
      if (Math.hypot(startX - curX, startY - curY) > 1e-6) {
        segs.push({ type: 'L', x0: curX, y0: curY, x1: startX, y1: startY });
      }
      curX = startX;
      curY = startY;
    }
  }
  return segs;
}

function quant(v: number): number {
  const r = Math.round(v * 100);
  return Object.is(r, -0) ? 0 : r;
}

export function deduplicateSegments(allPathCommands: PathCommand[][]): PathCommand[][] {
  const seen = new Set<string>();
  const uniquePaths: PathCommand[][] = [];

  for (const cmds of allPathCommands) {
    const segs = commandsToSegments(cmds);
    for (const seg of segs) {
      let fwd: string;
      let rev: string;
      if (seg.type === 'L') {
        const x0 = quant(seg.x0);
        const y0 = quant(seg.y0);
        const x1 = quant(seg.x1);
        const y1 = quant(seg.y1);
        fwd = `L:${x0},${y0}->${x1},${y1}`;
        rev = `L:${x1},${y1}->${x0},${y0}`;
      } else {
        const x0 = quant(seg.x0);
        const y0 = quant(seg.y0);
        const cx1 = quant(seg.cx1);
        const cy1 = quant(seg.cy1);
        const cx2 = quant(seg.cx2);
        const cy2 = quant(seg.cy2);
        const x1 = quant(seg.x1);
        const y1 = quant(seg.y1);
        fwd = `C:${x0},${y0},${cx1},${cy1},${cx2},${cy2},${x1},${y1}`;
        rev = `C:${x1},${y1},${cx2},${cy2},${cx1},${cy1},${x0},${y0}`;
      }

      if (seen.has(fwd) || seen.has(rev)) continue;
      seen.add(fwd);
      seen.add(rev);

      if (seg.type === 'L') {
        uniquePaths.push([
          { type: 'M', x: seg.x0, y: seg.y0 },
          { type: 'L', x: seg.x1, y: seg.y1 },
        ]);
      } else {
        uniquePaths.push([
          { type: 'M', x: seg.x0, y: seg.y0 },
          {
            type: 'C',
            cx1: seg.cx1,
            cy1: seg.cy1,
            cx2: seg.cx2,
            cy2: seg.cy2,
            x: seg.x1,
            y: seg.y1,
          },
        ]);
      }
    }
  }

  return uniquePaths;
}

export function commandsToSvgD(cmds: PathCommand[]): string {
  return cmds
    .map((c) => {
      if (c.type === 'M') return `M ${fmtCoord(c.x)} ${fmtCoord(c.y)}`;
      if (c.type === 'L') return `L ${fmtCoord(c.x)} ${fmtCoord(c.y)}`;
      if (c.type === 'C') {
        return `C ${fmtCoord(c.cx1)} ${fmtCoord(c.cy1)} ${fmtCoord(c.cx2)} ${fmtCoord(c.cy2)} ${fmtCoord(c.x)} ${fmtCoord(c.y)}`;
      }
      return 'Z';
    })
    .join(' ');
}
