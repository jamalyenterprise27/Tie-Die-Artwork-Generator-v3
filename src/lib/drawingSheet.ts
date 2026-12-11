import { ComputedDie, DieItem, DieTab } from '../types/die';
import {
  buildRoundedRectCommands,
  buildShapeCommands,
  commandsToSvgD,
  deduplicateSegments,
  PathCommand,
} from './geometry';
import { fmt1, fmt3, fmtCoord, measureTextMm, PT_TO_MM } from './metrics';

export const GX = 37.291;
export const GY = 49.443;
export const RIGHT_MARGIN = 42.3;
export const BOTTOM_MARGIN = 20.688;

export const DIE_STROKE_PT = 0.5;
export const DIM_BIG_PT = 1.0;
export const DIM_MED_PT = 0.5;
export const DIM_SMALL_PT = 0.25;
export const TABLE_STROKE_PT = 1.0;

export const TABLE_Y_TOP = 7.322;
export const TABLE_Y_HEADER_SPLIT = 13.529;
export const TABLE_Y_SMALL_SPLIT = 20.287;
export const TABLE_Y_BOTTOM = 29.772;
export const TABLE_COL_W = 26.6435;
export const TABLE_COLS = 7;
export const TABLE_W = TABLE_COLS * TABLE_COL_W; // 186.5045

export const FS_TABLE = 12;
export const FS_DIM_SMALL = 8.84;
export const FS_GAP = 4.7;
export const FS_DIM_OVERALL = 14.67;
export const FS_DIRECTION_MAX = 32.14;

export interface SheetLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  strokePt: number;
}

export interface SheetText {
  text: string;
  x: number;
  y: number;
  fontSizePt: number;
  align: 'center' | 'left';
  rotated90: boolean;
}

export interface DrawingSheet {
  pageW: number;
  pageH: number;
  tableLines: SheetLine[];
  tableTexts: SheetText[];
  directionLine: PathCommand[];
  directionStrokePt: number;
  directionText: SheetText;
  dimLines: SheetLine[];
  dimArrowPaths: PathCommand[][];
  dimTexts: SheetText[];
  diePaths: PathCommand[][];
  keyUpPath: PathCommand[];
  dieStrokePt: number;
}

type ArrowSize = 'big' | 'medium' | 'small';

const ARROW_PRESETS: Record<ArrowSize, { scale: number; offset: number; strokePt: number }> = {
  big: { scale: 1.0, offset: 1.089, strokePt: DIM_BIG_PT },
  medium: { scale: 0.5, offset: 0.746, strokePt: DIM_MED_PT },
  small: { scale: 0.25, offset: 0.226, strokePt: DIM_SMALL_PT },
};

// Base arrowhead pointing along -x with tip at (0,0)
const BASE_ARROW: PathCommand[] = [
  { type: 'M', x: 0, y: 0 },
  { type: 'C', cx1: 1.002, cy1: 0.372, cx2: 2.245, cy2: 1.006, x: 3.015, y: 1.678 },
  { type: 'L', x: 2.408, y: 0 },
  { type: 'L', x: 3.015, y: -1.678 },
  { type: 'C', cx1: 2.245, cy1: -1.006, cx2: 1.002, cy2: -0.372, x: 0, y: 0 },
  { type: 'Z' },
];

function transformArrow(tx: number, ty: number, scale: number, deg: number): PathCommand[] {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const tr = (px: number, py: number) => ({
    x: tx + px * scale * cos - py * scale * sin,
    y: ty + px * scale * sin + py * scale * cos,
  });

  return BASE_ARROW.map((cmd) => {
    if (cmd.type === 'M') {
      const p = tr(cmd.x, cmd.y);
      return { type: 'M', x: p.x, y: p.y };
    }
    if (cmd.type === 'L') {
      const p = tr(cmd.x, cmd.y);
      return { type: 'L', x: p.x, y: p.y };
    }
    if (cmd.type === 'C') {
      const c1 = tr(cmd.cx1, cmd.cy1);
      const c2 = tr(cmd.cx2, cmd.cy2);
      const p = tr(cmd.x, cmd.y);
      return { type: 'C', cx1: c1.x, cy1: c1.y, cx2: c2.x, cy2: c2.y, x: p.x, y: p.y };
    }
    return { type: 'Z' };
  });
}

function addHorizontalDim(
  x1: number,
  x2: number,
  y: number,
  size: ArrowSize,
  dimLines: SheetLine[],
  dimArrowPaths: PathCommand[][]
) {
  const { scale, offset, strokePt } = ARROW_PRESETS[size];
  const span = x2 - x1;
  const minInside = 2 * (offset + 2.408 * scale) + 0.02;
  if (span >= minInside) {
    dimArrowPaths.push(transformArrow(x1 + offset, y, scale, 0));
    dimArrowPaths.push(transformArrow(x2 - offset, y, scale, 180));
    dimLines.push({
      x1: x1 + offset + 2.408 * scale,
      y1: y,
      x2: x2 - offset - 2.408 * scale,
      y2: y,
      strokePt,
    });
  } else {
    dimArrowPaths.push(transformArrow(x1 - offset, y, scale, 180));
    dimArrowPaths.push(transformArrow(x2 + offset, y, scale, 0));
  }
}

function addVerticalDim(
  y1: number,
  y2: number,
  x: number,
  size: ArrowSize,
  dimLines: SheetLine[],
  dimArrowPaths: PathCommand[][]
) {
  const { scale, offset, strokePt } = ARROW_PRESETS[size];
  const span = y2 - y1;
  const minInside = 2 * (offset + 2.408 * scale) + 0.02;
  if (span >= minInside) {
    dimArrowPaths.push(transformArrow(x, y1 + offset, scale, 90));
    dimArrowPaths.push(transformArrow(x, y2 - offset, scale, -90));
    dimLines.push({
      x1: x,
      y1: y1 + offset + 2.408 * scale,
      x2: x,
      y2: y2 - offset - 2.408 * scale,
      strokePt,
    });
  } else {
    dimArrowPaths.push(transformArrow(x, y1 - offset, scale, -90));
    dimArrowPaths.push(transformArrow(x, y2 + offset, scale, 90));
  }
}

function fitTableFontSize(text: string): number {
  const maxWidth = TABLE_COL_W - 2;
  const w = measureTextMm(text, FS_TABLE);
  if (w > maxWidth && w > 0) {
    return FS_TABLE * (maxWidth / w);
  }
  return FS_TABLE;
}

function shapeDisplayName(shape: string): string {
  return shape.charAt(0).toUpperCase() + shape.slice(1);
}

export function buildDrawingSheet(die: DieItem, comp: ComputedDie): DrawingSheet {
  const { W, H, Wg, Hg, across, down, totalUps, gapAcross, gapAround } = comp;

  const tableX = Math.max(6, GX + Wg / 2 - TABLE_W / 2);
  const dlen = Math.max(Math.min(55, Hg), Math.min(145.758, 0.544 * Hg));
  const dcy = GY + Math.max(Hg * 0.3698, dlen / 2);

  const pageW = Math.max(GX + Wg + RIGHT_MARGIN, tableX + TABLE_W + 8);
  const pageH = Math.max(GY + Hg + BOTTOM_MARGIN, dcy + dlen / 2 + 10);

  // 1. TABLE
  const tableLines: SheetLine[] = [];
  for (let c = 0; c <= TABLE_COLS; c++) {
    const x = tableX + c * TABLE_COL_W;
    tableLines.push({
      x1: x,
      y1: TABLE_Y_TOP,
      x2: x,
      y2: TABLE_Y_BOTTOM,
      strokePt: TABLE_STROKE_PT,
    });
  }
  tableLines.push(
    { x1: tableX, y1: TABLE_Y_TOP, x2: tableX + TABLE_W, y2: TABLE_Y_TOP, strokePt: TABLE_STROKE_PT },
    {
      x1: tableX,
      y1: TABLE_Y_HEADER_SPLIT,
      x2: tableX + TABLE_W,
      y2: TABLE_Y_HEADER_SPLIT,
      strokePt: TABLE_STROKE_PT,
    },
    {
      x1: tableX,
      y1: TABLE_Y_BOTTOM,
      x2: tableX + TABLE_W,
      y2: TABLE_Y_BOTTOM,
      strokePt: TABLE_STROKE_PT,
    },
    // Column 2 (index 1) split
    {
      x1: tableX + TABLE_COL_W,
      y1: TABLE_Y_SMALL_SPLIT,
      x2: tableX + 2 * TABLE_COL_W,
      y2: TABLE_Y_SMALL_SPLIT,
      strokePt: TABLE_STROKE_PT,
    }
  );

  const headers =
    die.tab === 'shape'
      ? ['Die Size', 'Shape', 'Down Ups', 'Across Ups', 'Total Ups', 'Gaps', 'Corner Size']
      : ['Die Size', 'Cylinder', 'Down Ups', 'Across Ups', 'Total Ups', 'Gaps', 'Corner Size'];

  const headerMidY = (TABLE_Y_TOP + TABLE_Y_HEADER_SPLIT) / 2;
  const valueMidY = (TABLE_Y_HEADER_SPLIT + TABLE_Y_BOTTOM) / 2;
  const col2TopMidY = (TABLE_Y_HEADER_SPLIT + TABLE_Y_SMALL_SPLIT) / 2;
  const col2BotMidY = (TABLE_Y_SMALL_SPLIT + TABLE_Y_BOTTOM) / 2;

  const dieSizeVal =
    die.tab === 'shape' && die.shape === 'circle'
      ? `Ø ${comp.WDisplay} mm`
      : `${comp.WDisplay} x ${comp.HDisplay} mm`;

  let col2Top = '';
  let col2Bot = '';
  if (die.tab === 'cylinder') {
    col2Top = `${comp.teeth}T`;
    col2Bot = `${fmt1(comp.repeat!)} mm`;
  } else if (die.tab === 'flat') {
    col2Top = 'No cylinder';
    col2Bot = 'Flat die';
  } else {
    col2Top = shapeDisplayName(die.shape);
    if (die.shape === 'triangle') {
      col2Bot = die.triangleOrientation === 'point_up' ? 'Point up' : 'Point down';
    } else if (die.shape === 'hexagon') {
      col2Bot = die.hexagonOrientation === 'points_across' ? 'Points across' : 'Points around';
    } else {
      col2Bot = 'Flat die';
    }
  }

  const gapsVal =
    die.tab === 'shape'
      ? `${comp.gapAcrossDisplay} / ${comp.gapAroundDisplay} mm`
      : `${comp.gapAroundDisplay} mm`;

  let cornerVal = '';
  if (die.tab === 'shape') {
    if (die.shape === 'circle') cornerVal = 'None';
    else if (die.cornerMode === 'sharp') cornerVal = 'Sharp';
    else if (die.cornerMode === 'cut') cornerVal = `Cut ${comp.cornerDisplay} mm`;
    else cornerVal = `${comp.cornerDisplay} mm`;
  } else {
    cornerVal = `${comp.cornerDisplay} mm`;
  }

  const tableTexts: SheetText[] = [];
  headers.forEach((h, c) => {
    const cx = tableX + (c + 0.5) * TABLE_COL_W;
    tableTexts.push({
      text: h,
      x: cx,
      y: headerMidY,
      fontSizePt: fitTableFontSize(h),
      align: 'center',
      rotated90: false,
    });
  });

  const addTableVal = (col: number, y: number, text: string) => {
    tableTexts.push({
      text,
      x: tableX + (col + 0.5) * TABLE_COL_W,
      y,
      fontSizePt: fitTableFontSize(text),
      align: 'center',
      rotated90: false,
    });
  };

  addTableVal(0, valueMidY, dieSizeVal);
  addTableVal(1, col2TopMidY, col2Top);
  addTableVal(1, col2BotMidY, col2Bot);
  addTableVal(2, valueMidY, `${down} ups`);
  addTableVal(3, valueMidY, `${across} ups`);
  addTableVal(4, valueMidY, `${totalUps} ups`);
  addTableVal(5, valueMidY, gapsVal);
  addTableVal(6, valueMidY, cornerVal);

  // 2. DIRECTION
  const ax = GX - 19.849;
  const dirStartY = dcy - dlen / 2;
  const dirEndY = dcy + dlen / 2;
  const kBarb = Math.max(dlen / 145.758, 0.6);
  const barbX = ax + -10.486 * kBarb;
  const barbY = dirEndY + -22.021 * kBarb;

  const directionLine: PathCommand[] = [
    { type: 'M', x: ax, y: dirStartY },
    { type: 'L', x: ax, y: dirEndY },
    { type: 'L', x: barbX, y: barbY },
  ];

  const dirWidthAtMax = measureTextMm('Direction', FS_DIRECTION_MAX);
  const dirSizePt = Math.max(
    FS_DIM_SMALL,
    Math.min(FS_DIRECTION_MAX, (FS_DIRECTION_MAX * dlen * 0.6) / dirWidthAtMax)
  );
  const dirTextX = ax - 6.661 * (dirSizePt / FS_DIRECTION_MAX);
  const directionText: SheetText = {
    text: 'Direction',
    x: dirTextX,
    y: dcy,
    fontSizePt: dirSizePt,
    align: 'center',
    rotated90: true,
  };

  // 3. DIMENSIONS
  const dimLines: SheetLine[] = [];
  const dimArrowPaths: PathCommand[][] = [];
  const dimTexts: SheetText[] = [];

  // Top (label width + gap across)
  const topTickY1 = GY - 5.549;
  const topTickY2 = GY - 2.053;
  const topDimY = GY - 3.801;
  dimLines.push(
    { x1: GX, y1: topTickY1, x2: GX, y2: topTickY2, strokePt: DIM_MED_PT },
    { x1: GX + W, y1: topTickY1, x2: GX + W, y2: topTickY2, strokePt: DIM_MED_PT }
  );
  addHorizontalDim(GX, GX + W, topDimY, 'medium', dimLines, dimArrowPaths);
  dimTexts.push({
    text: `${comp.WDisplay} mm`,
    x: GX + W / 2,
    y: GY - 5.82,
    fontSizePt: FS_DIM_SMALL,
    align: 'center',
    rotated90: false,
  });

  if (across > 1 && gapAcross > 0) {
    dimLines.push({
      x1: GX + W + gapAcross,
      y1: topTickY1,
      x2: GX + W + gapAcross,
      y2: topTickY2,
      strokePt: DIM_SMALL_PT,
    });
    addHorizontalDim(GX + W, GX + W + gapAcross, topDimY, 'small', dimLines, dimArrowPaths);
    dimTexts.push({
      text: `${comp.gapAcrossDisplay} mm`,
      x: GX + W + gapAcross / 2,
      y: GY - 8.76,
      fontSizePt: FS_GAP,
      align: 'center',
      rotated90: false,
    });
  }

  // Left (label height + gap around)
  const leftTickX1 = GX - 5.366;
  const leftTickX2 = GX - 1.87;
  const leftDimX = GX - 3.822;
  dimLines.push(
    { x1: leftTickX1, y1: GY, x2: leftTickX2, y2: GY, strokePt: DIM_MED_PT },
    { x1: leftTickX1, y1: GY + H, x2: leftTickX2, y2: GY + H, strokePt: DIM_MED_PT }
  );
  addVerticalDim(GY, GY + H, leftDimX, 'medium', dimLines, dimArrowPaths);
  dimTexts.push({
    text: `${comp.HDisplay} mm`,
    x: GX - 6.04,
    y: GY + H / 2,
    fontSizePt: FS_DIM_SMALL,
    align: 'center',
    rotated90: true,
  });

  if (down > 1 && gapAround > 0) {
    dimLines.push({
      x1: leftTickX1,
      y1: GY + H + gapAround,
      x2: leftTickX2,
      y2: GY + H + gapAround,
      strokePt: DIM_SMALL_PT,
    });
    addVerticalDim(GY + H, GY + H + gapAround, leftDimX, 'small', dimLines, dimArrowPaths);
    dimTexts.push({
      text: `${comp.gapAroundDisplay} mm`,
      x: GX - 7.07,
      y: GY + H + gapAround / 2,
      fontSizePt: FS_GAP,
      align: 'center',
      rotated90: true,
    });
  }

  // Bottom (overall Wg)
  const gB = GY + Hg;
  dimLines.push(
    { x1: GX, y1: gB + 4.074, x2: GX, y2: gB + 7.569, strokePt: DIM_BIG_PT },
    { x1: GX + Wg, y1: gB + 4.074, x2: GX + Wg, y2: gB + 7.569, strokePt: DIM_BIG_PT }
  );
  addHorizontalDim(GX, GX + Wg, gB + 5.822, 'big', dimLines, dimArrowPaths);
  dimTexts.push({
    text: `${fmt3(Wg)} mm`,
    x: GX + Wg / 2,
    y: gB + 12.82,
    fontSizePt: FS_DIM_OVERALL,
    align: 'center',
    rotated90: false,
  });

  // Right (overall Hg)
  const gRt = GX + Wg;
  dimLines.push(
    { x1: gRt + 2.103, y1: GY, x2: gRt + 5.598, y2: GY, strokePt: DIM_BIG_PT },
    { x1: gRt + 2.103, y1: GY + Hg, x2: gRt + 5.598, y2: GY + Hg, strokePt: DIM_BIG_PT }
  );
  addVerticalDim(GY, GY + Hg, gRt + 3.851, 'big', dimLines, dimArrowPaths);
  dimTexts.push({
    text: `${fmt3(Hg)} mm`,
    x: gRt + 10.607,
    y: GY + Hg / 2,
    fontSizePt: FS_DIM_OVERALL,
    align: 'left',
    rotated90: false,
  });

  // 4. DIE LINES & 5. KEY UP
  const rawPaths: PathCommand[][] = [];
  let keyUpPath: PathCommand[] = [];

  for (let r = 0; r < down; r++) {
    for (let c = 0; c < across; c++) {
      const ox = GX + c * (W + gapAcross);
      const oy = GY + r * (H + gapAround);
      const cmds =
        die.tab === 'shape'
          ? buildShapeCommands(ox, oy, die, W, H, comp.cornerRadius)
          : buildRoundedRectCommands(ox, oy, W, H, comp.cornerRadius);
      rawPaths.push(cmds);
      if (r === 0 && c === 0) {
        keyUpPath = cmds;
      }
    }
  }

  const diePaths =
    die.tab === 'shape' && (gapAcross === 0 || gapAround === 0)
      ? deduplicateSegments(rawPaths)
      : rawPaths;

  return {
    pageW,
    pageH,
    tableLines,
    tableTexts,
    directionLine,
    directionStrokePt: DIM_BIG_PT,
    directionText,
    dimLines,
    dimArrowPaths,
    dimTexts,
    diePaths,
    keyUpPath,
    dieStrokePt: DIE_STROKE_PT,
  };
}

export function getExportBaseName(tab: DieTab, dies: DieItem[], computedMap: Record<string, ComputedDie | null>, selectedId: string, isAllPdf: boolean): string {
  if (isAllPdf && dies.length > 1) {
    if (tab === 'cylinder') return 'All_Dies';
    if (tab === 'flat') return 'All_Flat_Dies';
    return 'All_Shape_Dies';
  }
  const target = dies.find((d) => d.id === selectedId) ?? dies[0];
  const comp = target ? computedMap[target.id] : null;
  if (!target || !comp) return 'Tie_Die_Artwork';

  if (target.tab === 'cylinder') {
    return `Magnet_Dies_${comp.WDisplay}_x_${comp.HDisplay}_mm_${comp.teeth}T_Cylinder`;
  }
  if (target.tab === 'flat') {
    return `Flat_Die_${comp.WDisplay}_x_${comp.HDisplay}_mm_${comp.across}x${comp.down}_ups`;
  }
  const shapeCap = shapeDisplayName(target.shape);
  return `Shape_Die_${shapeCap}_${comp.WDisplay}_x_${comp.HDisplay}_mm_${comp.across}x${comp.down}_ups`;
}

export function sheetTextBaselineY(text: SheetText): number {
  return text.y + 0.35 * text.fontSizePt * PT_TO_MM;
}

export function renderSvgTextAttr(t: SheetText, fill: string, fontFamily: string): string {
  const fsMm = t.fontSizePt * PT_TO_MM;
  const escaped = t.text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  if (t.rotated90) {
    const dy = 0.35 * fsMm;
    return `<text x="0" y="${fmtCoord(dy)}" transform="translate(${fmtCoord(t.x)} ${fmtCoord(t.y)}) rotate(-90)" text-anchor="middle" font-family="${fontFamily}" font-size="${fmtCoord(fsMm)}" fill="${fill}">${escaped}</text>`;
  }
  const by = sheetTextBaselineY(t);
  const anchor = t.align === 'left' ? 'start' : 'middle';
  return `<text x="${fmtCoord(t.x)}" y="${fmtCoord(by)}" text-anchor="${anchor}" font-family="${fontFamily}" font-size="${fmtCoord(fsMm)}" fill="${fill}">${escaped}</text>`;
}

export function buildStandaloneSvgString(sheet: DrawingSheet): string {
  const w = fmtCoord(sheet.pageW, 3);
  const h = fmtCoord(sheet.pageH, 3);
  const black = '#231f20';
  const red = '#ff0000';
  const font = 'Myriad Pro, Arial, Helvetica, sans-serif';

  const lineSvg = (l: SheetLine) =>
    `<line x1="${fmtCoord(l.x1)}" y1="${fmtCoord(l.y1)}" x2="${fmtCoord(l.x2)}" y2="${fmtCoord(l.y2)}" stroke="${black}" stroke-width="${fmtCoord(l.strokePt * PT_TO_MM)}" stroke-linecap="butt" />`;

  const tableLinesStr = sheet.tableLines.map(lineSvg).join('\n    ');
  const tableTextsStr = sheet.tableTexts.map((t) => renderSvgTextAttr(t, black, font)).join('\n    ');

  const dirPathStr = `<path d="${commandsToSvgD(sheet.directionLine)}" fill="none" stroke="${black}" stroke-width="${fmtCoord(sheet.directionStrokePt * PT_TO_MM)}" stroke-miterlimit="10" />`;
  const dirTextStr = renderSvgTextAttr(sheet.directionText, black, font);

  const dimLinesStr = sheet.dimLines.map(lineSvg).join('\n    ');
  const dimArrowsStr = sheet.dimArrowPaths
    .map((p) => `<path d="${commandsToSvgD(p)}" fill="${black}" stroke="none" />`)
    .join('\n    ');
  const dimTextsStr = sheet.dimTexts.map((t) => renderSvgTextAttr(t, black, font)).join('\n    ');

  const dieStrokeMm = fmtCoord(sheet.dieStrokePt * PT_TO_MM);
  const diePathsStr = sheet.diePaths
    .map((p) => `<path d="${commandsToSvgD(p)}" fill="none" stroke="${black}" stroke-width="${dieStrokeMm}" />`)
    .join('\n    ');

  const keyUpStr = `<path d="${commandsToSvgD(sheet.keyUpPath)}" fill="none" stroke="${red}" stroke-width="${dieStrokeMm}" />`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">
  <g id="Table">
    ${tableLinesStr}
    ${tableTextsStr}
  </g>
  <g id="Direction">
    ${dirPathStr}
    ${dirTextStr}
  </g>
  <g id="Dimensions">
    ${dimLinesStr}
    ${dimArrowsStr}
    ${dimTextsStr}
  </g>
  <g id="Die_Lines">
    ${diePathsStr}
  </g>
  <g id="Key_Up">
    ${keyUpStr}
  </g>
</svg>
`;
}
