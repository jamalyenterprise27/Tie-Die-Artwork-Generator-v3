export const PT_TO_MM = 25.4 / 72;
export const MM_TO_PT = 72 / 25.4;

// Helvetica character widths per 1000 em for ASCII 32..126
const HELVETICA_WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

export function measureTextMm(text: string, fontSizePt: number): number {
  let totalEm = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 32 && code <= 126) {
      totalEm += HELVETICA_WIDTHS[code - 32];
    } else {
      totalEm += 556;
    }
  }
  return (totalEm / 1000) * fontSizePt * PT_TO_MM;
}

export function fmt3(n: number): string {
  if (Math.abs(n) < 1e-9) return '0';
  const rounded = Number(n.toFixed(3));
  if (Object.is(rounded, -0) || Math.abs(rounded) < 1e-9) return '0';
  return String(rounded);
}

export function fmt1(n: number): string {
  if (Math.abs(n) < 1e-9) return '0.0';
  const s = n.toFixed(1);
  return s === '-0.0' ? '0.0' : s;
}

export function fmtCoord(n: number, decimals = 4): string {
  if (Math.abs(n) < 1e-9) return '0';
  const rounded = Number(n.toFixed(decimals));
  if (Object.is(rounded, -0) || Math.abs(rounded) < 1e-9) return '0';
  return String(rounded);
}

export function parseStrictNum(raw: string): number | null {
  const s = raw.trim();
  if (!s) return null;
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const val = Number(s);
  if (!Number.isFinite(val)) return null;
  return Object.is(val, -0) ? 0 : val;
}

export function cleanUserNum(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  if (s === '-0' || s === '-0.0') return '0';
  if (s.endsWith('.')) return s.slice(0, -1);
  if (s.startsWith('+')) return s.slice(1);
  return s;
}

export function parseCylindersList(text: string): number[] {
  return text
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => Number(s))
    .filter((n) => Number.isFinite(n) && Number.isInteger(n) && n > 0);
}
