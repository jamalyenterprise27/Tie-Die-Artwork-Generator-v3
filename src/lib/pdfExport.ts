import { DrawingSheet, SheetLine, SheetText, sheetTextBaselineY } from './drawingSheet';
import { PathCommand } from './geometry';
import { fmtCoord, measureTextMm, MM_TO_PT, PT_TO_MM } from './metrics';

// Encode string for PDF Type1 WinAnsiEncoding literal inside (...)
function encodePdfWinAnsi(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (text[i] === '\\') {
      out += '\\\\';
    } else if (text[i] === '(') {
      out += '\\(';
    } else if (text[i] === ')') {
      out += '\\)';
    } else if (code >= 32 && code <= 126) {
      out += text[i];
    } else if (code >= 160 && code <= 255) {
      // Latin-1 / WinAnsi direct byte in octal (e.g. Ø = 0xD8 = \330)
      out += '\\' + code.toString(8).padStart(3, '0');
    } else {
      out += '?';
    }
  }
  return out;
}

function px(xMm: number): string {
  return fmtCoord(xMm * MM_TO_PT, 4);
}

function py(yMm: number, pageHMm: number): string {
  return fmtCoord((pageHMm - yMm) * MM_TO_PT, 4);
}

function emitPdfPath(cmds: PathCommand[], pageHMm: number): string {
  const lines: string[] = [];
  for (const c of cmds) {
    if (c.type === 'M') {
      lines.push(`${px(c.x)} ${py(c.y, pageHMm)} m`);
    } else if (c.type === 'L') {
      lines.push(`${px(c.x)} ${py(c.y, pageHMm)} l`);
    } else if (c.type === 'C') {
      lines.push(
        `${px(c.cx1)} ${py(c.cy1, pageHMm)} ${px(c.cx2)} ${py(c.cy2, pageHMm)} ${px(c.x)} ${py(c.y, pageHMm)} c`
      );
    } else if (c.type === 'Z') {
      lines.push('h');
    }
  }
  return lines.join('\n');
}

function emitPdfLine(l: SheetLine, pageHMm: number): string {
  return `${fmtCoord(l.strokePt, 4)} w\n${px(l.x1)} ${py(l.y1, pageHMm)} m\n${px(l.x2)} ${py(l.y2, pageHMm)} l\nS`;
}

function emitPdfText(t: SheetText, pageHMm: number): string {
  const fsPt = fmtCoord(t.fontSizePt, 4);
  const textW = measureTextMm(t.text, t.fontSizePt);
  const fsMm = t.fontSizePt * PT_TO_MM;
  const encoded = encodePdfWinAnsi(t.text);

  if (t.rotated90) {
    // 90 deg CCW: local +x goes +y (up), local +y goes -x (left)
    const txMm = t.x + 0.35 * fsMm;
    const tyMm = t.y + textW / 2;
    return `BT\n/F1 ${fsPt} Tf\n0 1 -1 0 ${px(txMm)} ${py(tyMm, pageHMm)} Tm\n(${encoded}) Tj\nET`;
  }

  const startXMm = t.align === 'left' ? t.x : t.x - textW / 2;
  const baseYMm = sheetTextBaselineY(t);
  return `BT\n/F1 ${fsPt} Tf\n1 0 0 1 ${px(startXMm)} ${py(baseYMm, pageHMm)} Tm\n(${encoded}) Tj\nET`;
}

function buildPageStream(sheet: DrawingSheet, dieLinesOverprint: boolean): string {
  const ops: string[] = [];
  const H = sheet.pageH;

  // Layer 1: Table (100 K)
  ops.push('q');
  ops.push('0 0 0 1 K');
  ops.push('0 0 0 1 k');
  for (const l of sheet.tableLines) {
    ops.push(emitPdfLine(l, H));
  }
  for (const t of sheet.tableTexts) {
    ops.push(emitPdfText(t, H));
  }
  ops.push('Q');

  // Layer 2: Direction (100 K)
  ops.push('q');
  ops.push('0 0 0 1 K');
  ops.push('0 0 0 1 k');
  ops.push(`${fmtCoord(sheet.directionStrokePt, 4)} w`);
  ops.push(emitPdfPath(sheet.directionLine, H));
  ops.push('S');
  ops.push(emitPdfText(sheet.directionText, H));
  ops.push('Q');

  // Layer 3: Dimensions (100 K)
  ops.push('q');
  ops.push('0 0 0 1 K');
  ops.push('0 0 0 1 k');
  for (const l of sheet.dimLines) {
    ops.push(emitPdfLine(l, H));
  }
  for (const arrow of sheet.dimArrowPaths) {
    ops.push(emitPdfPath(arrow, H));
    ops.push('f');
  }
  for (const t of sheet.dimTexts) {
    ops.push(emitPdfText(t, H));
  }
  ops.push('Q');

  // Layer 4: Die Lines (100 K, overprint /GS1 gs when enabled)
  ops.push('q');
  if (dieLinesOverprint) {
    ops.push('/GS1 gs');
  }
  ops.push('0 0 0 1 K');
  ops.push(`${fmtCoord(sheet.dieStrokePt, 4)} w`);
  for (const path of sheet.diePaths) {
    ops.push(emitPdfPath(path, H));
    ops.push('S');
  }
  ops.push('Q');

  // Layer 5: Key Up (0/100/100/0, overprint /GS1 gs when enabled)
  ops.push('q');
  if (dieLinesOverprint) {
    ops.push('/GS1 gs');
  }
  ops.push('0 1 1 0 K');
  ops.push(`${fmtCoord(sheet.dieStrokePt, 4)} w`);
  ops.push(emitPdfPath(sheet.keyUpPath, H));
  ops.push('S');
  ops.push('Q');

  return ops.join('\n') + '\n';
}

export function buildCmykPdf(
  sheets: DrawingSheet[],
  title: string,
  dieLinesOverprint: boolean
): string {
  // Object IDs:
  // 1: Catalog
  // 2: Pages
  // 3: Font /F1 (Helvetica, WinAnsiEncoding)
  // 4: ExtGState /GS1 (/OP true /op true /OPM 1)
  // 5: Info
  // 6..: Page + Content pairs (Page i = 6 + 2*i, Content i = 7 + 2*i)

  const objects: string[] = [];
  const pageIds: number[] = [];

  for (let i = 0; i < sheets.length; i++) {
    pageIds.push(6 + i * 2);
  }

  // 1: Catalog
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  // 2: Pages
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${sheets.length} >>`;
  // 3: Font
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  // 4: ExtGState
  objects[4] = '<< /Type /ExtGState /OP true /op true /OPM 1 >>';
  // 5: Info
  objects[5] = `<< /Title (${encodePdfWinAnsi(title)}) /Creator (Tie Die Artwork Generator) >>`;

  for (let i = 0; i < sheets.length; i++) {
    const sheet = sheets[i];
    const pageId = 6 + i * 2;
    const contentId = 7 + i * 2;
    const wPt = fmtCoord(sheet.pageW * MM_TO_PT, 4);
    const hPt = fmtCoord(sheet.pageH * MM_TO_PT, 4);
    const stream = buildPageStream(sheet, dieLinesOverprint);

    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] ` +
      `/Resources << /Font << /F1 3 0 R >> /ExtGState << /GS1 4 0 R >> >> ` +
      `/Contents ${contentId} 0 R >>`;

    objects[contentId] = `<< /Length ${stream.length} >>\nstream\n${stream}endstream`;
  }

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (let id = 1; id < objects.length; id++) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length}\n`;
  pdf += '0000000000 65535 f \n';
  for (let id = 1; id < objects.length; id++) {
    pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R /Info 5 0 R >>\n`;
  pdf += `startxref\n${xrefOffset}\n%%EOF\n`;

  return pdf;
}
