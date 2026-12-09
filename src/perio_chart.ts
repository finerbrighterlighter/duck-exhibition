// Act I full-mouth periodontal chart: 32 teeth × 6 sites = 192 boxes, laid out like a clinic chart
// (viewer's view: upper 18→11 | 21→28 above the scene, lower 48→41 | 31→38 below it).
// Outside the lens the chart is a faint sheet of empty boxes (the sheer effort of charting);
// inside the lens it turns crisp and shows the depths. Deep pockets in red; a slash = not recorded.

export interface PerioSheetPlacement {
  left: number;
  width: number;
  /** Top of the upper block (tooth numbers included). */
  upperTop: number;
  /** Bottom of the lower block (tooth numbers included). */
  lowerBottom: number;
  insideLens: boolean;
}

const NAVY = '0, 32, 91';
const RED_RGB = '186, 12, 47';
const DEEP_MM = 4;

/** Back-molar distal sites left unrecorded: the hardest sites to reach. */
const MISSING = new Set(['18:2', '18:5', '28:2', '28:5', '38:5', '48:2']);

const UPPER = ['18', '17', '16', '15', '14', '13', '12', '11', '21', '22', '23', '24', '25', '26', '27', '28'];
const LOWER = ['48', '47', '46', '45', '44', '43', '42', '41', '31', '32', '33', '34', '35', '36', '37', '38'];

/** Box size for a given sheet width: 48 boxes across plus a midline gap. */
export function perioBox(width: number): { bw: number; bh: number; labelH: number } {
  const bw = Math.max(5, Math.min(22, (width - 8) / 48));
  return { bw, bh: Math.max(5, Math.round(bw * 0.78)), labelH: bw >= 12 ? 12 : 9 };
}

/** Viewer-left to viewer-right site order: outer = buccal (sites 0..2: M, mid, D), inner = palatal/lingual (3..5).
 *  On the viewer-left side (quadrants 1 and 4) the mesial site faces the midline, i.e. the right. */
const SITE_ORDER = {
  outer: { left: [2, 1, 0], right: [0, 1, 2] },
  inner: { left: [5, 4, 3], right: [3, 4, 5] },
} as const;
function rowSites(fdi: string, row: 'outer' | 'inner'): readonly number[] {
  return SITE_ORDER[row][fdi[0] === '1' || fdi[0] === '4' ? 'left' : 'right'];
}

export function drawPerioSheet(
  ctx: CanvasRenderingContext2D,
  teeth: Map<string, number[]>,
  p: PerioSheetPlacement
): void {
  const { bw, bh, labelH } = perioBox(p.width);
  const gap = 6;
  const sheetW = bw * 48 + gap;
  const x0 = p.left + (p.width - sheetW) / 2;
  const showDigits = p.insideLens && bw >= 11;
  const lineA = p.insideLens ? 0.42 : 0.1;
  const labelA = p.insideLens ? 0.78 : 0.22;
  const labelFont = `500 ${labelH >= 12 ? 8.5 : 7}px "Atkinson Hyperlegible Mono", monospace`;
  const digitPx = Math.min(10, bh - 3);
  const digitFont = `500 ${digitPx}px "Atkinson Hyperlegible Mono", monospace`;
  const deepDigitFont = `600 ${digitPx}px "Atkinson Hyperlegible Mono", monospace`;
  const labelInk = `rgba(${NAVY}, ${labelA})`;
  const gridInk = `rgba(${NAVY}, ${lineA})`;
  const missingInk = `rgba(${RED_RGB}, ${p.insideLens ? 0.6 : 0.18})`;

  const drawBlock = (order: string[], rows: Array<'outer' | 'inner'>, gridTop: number, labelY: number) => {
    order.forEach((fdi, ti) => {
      const tx = x0 + ti * bw * 3 + (ti >= 8 ? gap : 0);
      ctx.font = labelFont;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = labelInk;
      ctx.fillText(fdi, tx + bw * 1.5, labelY);
      const depths = teeth.get(fdi) ?? [];
      rows.forEach((row, ri) => {
        const y = gridTop + ri * bh;
        rowSites(fdi, row).forEach((si, ci) => {
          const x = tx + ci * bw;
          const missing = MISSING.has(`${fdi}:${si}`);
          const d = depths[si];
          const deep = !missing && d !== undefined && d >= DEEP_MM;
          // Deep pockets: red fill in the lens; outside, a thin red frame (a red tint on yellow turns orange).
          if (deep && p.insideLens) {
            ctx.fillStyle = `rgba(${RED_RGB}, 0.14)`;
            ctx.fillRect(x, y, bw, bh);
          }
          if (missing) {
            ctx.strokeStyle = missingInk;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(x + 2, y + bh - 2);
            ctx.lineTo(x + bw - 2, y + 2);
            ctx.stroke();
          }
          ctx.strokeStyle = gridInk;
          ctx.lineWidth = 0.6;
          ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);
          if (deep && !p.insideLens) {
            ctx.strokeStyle = `rgba(${RED_RGB}, 0.34)`;
            ctx.lineWidth = 0.9;
            ctx.strokeRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
          }
          if (showDigits && !missing && d !== undefined) {
            ctx.fillStyle = deep ? '#BA0C2F' : `rgba(${NAVY}, 0.86)`;
            ctx.font = deep ? deepDigitFont : digitFont;
            ctx.fillText(String(d), x + bw / 2, y + bh / 2 + 0.5);
          }
        });
      });
    });
  };

  ctx.save();
  drawBlock(UPPER, ['outer', 'inner'], p.upperTop + labelH, p.upperTop + labelH / 2);
  const lowerGridTop = p.lowerBottom - labelH - bh * 2;
  drawBlock(LOWER, ['inner', 'outer'], lowerGridTop, p.lowerBottom - labelH / 2);
  ctx.restore();
}
