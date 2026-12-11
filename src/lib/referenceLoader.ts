import { PT_TO_MM } from './metrics';
import { ReferenceOverlay } from '../types/die';

interface PdfJsLib {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (params: { data: ArrayBuffer }) => {
    promise: Promise<{
      getPage: (num: number) => Promise<{
        getViewport: (opts: { scale: number }) => { width: number; height: number };
        render: (opts: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }) => {
          promise: Promise<void>;
        };
        getTextContent: () => Promise<{
          items: Array<{ str?: string; transform?: number[] }>;
        }>;
      }>;
    }>;
  };
}

let pdfJsPromise: Promise<PdfJsLib> | null = null;

function loadPdfJs(): Promise<PdfJsLib> {
  if (pdfJsPromise) return pdfJsPromise;
  const win = window as unknown as { pdfjsLib?: PdfJsLib };
  if (win.pdfjsLib) {
    win.pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    pdfJsPromise = Promise.resolve(win.pdfjsLib);
    return pdfJsPromise;
  }

  pdfJsPromise = new Promise<PdfJsLib>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    script.async = true;
    script.onload = () => {
      const lib = (window as unknown as { pdfjsLib?: PdfJsLib }).pdfjsLib;
      if (!lib) {
        reject(new Error('pdf.js loaded but pdfjsLib is unavailable.'));
        return;
      }
      lib.GlobalWorkerOptions.workerSrc =
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      resolve(lib);
    };
    script.onerror = () => {
      pdfJsPromise = null;
      reject(new Error('Could not load pdf.js from cdnjs.'));
    };
    document.head.appendChild(script);
  });

  return pdfJsPromise;
}

interface PositionedText {
  text: string;
  x: number;
  y: number;
}

function detectFromText(
  fullText: string,
  positioned: PositionedText[]
): ReferenceOverlay['detected'] {
  const sizeMatch = fullText.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*mm/i);
  const teethMatch = fullText.match(/(\d+)\s*T\b/i);

  let across: string | undefined;
  let down: string | undefined;

  // Check explicit "6 x 9 ups" pattern
  const gridUpsMatch = fullText.match(/(\d+)\s*[x×]\s*(\d+)\s*ups\b/i);
  if (gridUpsMatch) {
    across = gridUpsMatch[1];
    down = gridUpsMatch[2];
  } else if (positioned.length > 0) {
    // Try matching "Down Ups" and "Across Ups" table columns by horizontal proximity
    const downHeader = positioned.find((p) => /down\s*ups/i.test(p.text));
    const acrossHeader = positioned.find((p) => /across\s*ups/i.test(p.text));
    const upsItems = positioned
      .map((p) => ({ ...p, m: p.text.trim().match(/^(\d+)\s*ups$/i) }))
      .filter((p) => p.m !== null);

    if (downHeader && acrossHeader && upsItems.length >= 2) {
      let bestDown: { dist: number; val: string } | null = null;
      let bestAcross: { dist: number; val: string } | null = null;
      for (const item of upsItems) {
        const val = item.m![1];
        const dDown = Math.abs(item.x - downHeader.x);
        const dAcross = Math.abs(item.x - acrossHeader.x);
        if (!bestDown || dDown < bestDown.dist) bestDown = { dist: dDown, val };
        if (!bestAcross || dAcross < bestAcross.dist) bestAcross = { dist: dAcross, val };
      }
      if (bestDown && bestAcross && bestDown.dist < 60 && bestAcross.dist < 60) {
        down = bestDown.val;
        across = bestAcross.val;
      }
    }
  }

  // Fallback: inspect all "<n> ups" matches for a * b = c
  if (!across || !down) {
    const allUps: number[] = [];
    const re = /(\d+)\s*ups\b/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(fullText)) !== null) {
      allUps.push(Number(m[1]));
    }
    if (allUps.length >= 3) {
      for (let i = 0; i <= allUps.length - 3; i++) {
        const a = allUps[i];
        const b = allUps[i + 1];
        const c = allUps[i + 2];
        if (a > 0 && b > 0 && a * b === c) {
          // Master table puts Down Ups first, Across Ups second
          down = String(a);
          across = String(b);
          break;
        }
      }
    } else if (allUps.length === 2) {
      across = String(allUps[0]);
      down = String(allUps[1]);
    }
  }

  if (!sizeMatch && !teethMatch && !across && !down) {
    return null;
  }

  return {
    width: sizeMatch ? sizeMatch[1] : undefined,
    height: sizeMatch ? sizeMatch[2] : undefined,
    teeth: teethMatch ? teethMatch[1] : undefined,
    across,
    down,
  };
}

function parseSvgLengthToMm(raw: string | null): number | null {
  if (!raw) return null;
  const m = raw.trim().match(/^([+-]?(?:\d+\.?\d*|\.\d+))\s*([a-z%]*)$/i);
  if (!m) return null;
  const val = Number(m[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  const unit = m[2].toLowerCase();
  if (unit === 'mm') return val;
  if (unit === 'cm') return val * 10;
  if (unit === 'in') return val * 25.4;
  if (unit === 'pt') return val * PT_TO_MM;
  if (unit === 'pc') return val * 12 * PT_TO_MM;
  if (unit === 'px' || unit === '') return (val * 25.4) / 96;
  return null;
}

export async function loadReferenceFile(file: File): Promise<ReferenceOverlay> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.pdf') || lower.endsWith('.ai') || file.type === 'application/pdf') {
    const pdfjs = await loadPdfJs();
    const buffer = await file.arrayBuffer();
    const doc = await pdfjs.getDocument({ data: buffer }).promise;
    const page = await doc.getPage(1);
    const vp1 = page.getViewport({ scale: 1 });
    const widthMm = vp1.width * PT_TO_MM;
    const heightMm = vp1.height * PT_TO_MM;

    const renderScale = 2.5;
    const vpRender = page.getViewport({ scale: renderScale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vpRender.width));
    canvas.height = Math.max(1, Math.round(vpRender.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable.');
    }
    await page.render({ canvasContext: ctx, viewport: vpRender }).promise;
    const dataUrl = canvas.toDataURL('image/png');

    const textContent = await page.getTextContent();
    const positioned: PositionedText[] = [];
    const chunks: string[] = [];
    for (const item of textContent.items) {
      const str = (item.str ?? '').trim();
      if (!str) continue;
      chunks.push(str);
      const t = item.transform;
      positioned.push({
        text: str,
        x: t ? t[4] : 0,
        y: t ? t[5] : 0,
      });
    }
    const detected = detectFromText(chunks.join(' '), positioned);

    return {
      fileName: file.name,
      kind: 'pdf',
      dataUrl,
      widthMm,
      heightMm,
      showUnderPreview: true,
      opacity: 0.4,
      detected,
    };
  }

  if (lower.endsWith('.svg') || file.type === 'image/svg+xml') {
    const svgText = await file.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    if (!svgEl) {
      throw new Error('Invalid SVG file.');
    }

    let widthMm = parseSvgLengthToMm(svgEl.getAttribute('width'));
    let heightMm = parseSvgLengthToMm(svgEl.getAttribute('height'));

    if (widthMm === null || heightMm === null) {
      const vb = (svgEl.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
      if (vb.length === 4 && Number.isFinite(vb[2]) && Number.isFinite(vb[3]) && vb[2] > 0 && vb[3] > 0) {
        widthMm = widthMm ?? (vb[2] * 25.4) / 96;
        heightMm = heightMm ?? (vb[3] * 25.4) / 96;
      } else {
        widthMm = widthMm ?? 210;
        heightMm = heightMm ?? 297;
      }
    }

    const textNodes = Array.from(doc.querySelectorAll('text'));
    const positioned: PositionedText[] = textNodes.map((el) => ({
      text: (el.textContent ?? '').trim(),
      x: parseFloat(el.getAttribute('x') ?? '0') || 0,
      y: parseFloat(el.getAttribute('y') ?? '0') || 0,
    }));
    const fullText = positioned.map((p) => p.text).join(' ');
    const detected = detectFromText(fullText, positioned);

    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;

    return {
      fileName: file.name,
      kind: 'svg',
      dataUrl,
      widthMm,
      heightMm,
      showUnderPreview: true,
      opacity: 0.4,
      detected,
    };
  }

  // PNG / JPG image fallback
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });

  const dims = await new Promise<{ w: number; h: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => reject(new Error('Could not decode image.'));
    img.src = dataUrl;
  });

  return {
    fileName: file.name,
    kind: 'image',
    dataUrl,
    widthMm: (dims.w * 25.4) / 96,
    heightMm: (dims.h * 25.4) / 96,
    showUnderPreview: true,
    opacity: 0.4,
    detected: null,
  };
}
