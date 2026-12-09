// Act I dental instruments: mouth mirror, straight explorer, UNC-15 periodontal probe.
// Drawn in the same enamel-and-navy line style as the dental arches.
// Each instrument is drawn in local coordinates along +x: the working tip at x = 0, the handle end at x = L.

export interface InstrumentSetPlacement {
  /** Position of the first instrument's working tip. */
  x: number;
  y: number;
  /** Instrument length in px. */
  length: number;
  /** Rotation of every instrument (radians). 0 = handle to the right; PI/2 = handle down. */
  angle: number;
  /** Offset from one instrument to the next, in px. */
  stepX: number;
  stepY: number;
  /** Small extra rotation per instrument, so the set does not look ruled. */
  fan: number;
  insideLens: boolean;
  isMobile: boolean;
  label: string;
  /** Label anchor, in screen px. */
  labelX: number;
  labelY: number;
  labelAlign: CanvasTextAlign;
}

const NAVY = '0, 32, 91';

type WorkingEnd = 'mirror' | 'explorer' | 'probe';

function drawHandle(ctx: CanvasRenderingContext2D, L: number, insideLens: boolean): void {
  const hx0 = L * 0.3;
  const hx1 = L;
  const hw = Math.max(6, L * 0.034);
  const ink = insideLens ? 0.86 : 0.6;

  // Tapered cone from the handle into the shank.
  ctx.beginPath();
  ctx.moveTo(L * 0.24, -1.1);
  ctx.lineTo(hx0, -hw * 0.38);
  ctx.lineTo(hx0, hw * 0.38);
  ctx.lineTo(L * 0.24, 1.1);
  ctx.closePath();
  ctx.fillStyle = insideLens ? '#FFFFFF' : 'rgba(255, 254, 250, 0.9)';
  ctx.fill();
  ctx.strokeStyle = `rgba(${NAVY}, ${ink})`;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Handle body.
  const r = hw * 0.5;
  ctx.beginPath();
  ctx.roundRect(hx0, -hw / 2, hx1 - hx0, hw, r);
  ctx.fillStyle = insideLens ? '#FFFFFF' : 'rgba(255, 254, 250, 0.9)';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Knurled grip: cross-hatch clipped to the middle of the handle.
  ctx.save();
  ctx.beginPath();
  ctx.rect(L * 0.46, -hw / 2 + 1, L * 0.36, hw - 2);
  ctx.clip();
  ctx.strokeStyle = `rgba(${NAVY}, ${insideLens ? 0.42 : 0.26})`;
  ctx.lineWidth = 0.7;
  const pitch = Math.max(3, hw * 0.55);
  for (let x = L * 0.46 - hw; x < L * 0.82 + hw; x += pitch) {
    ctx.beginPath();
    ctx.moveTo(x, -hw / 2);
    ctx.lineTo(x + hw, hw / 2);
    ctx.moveTo(x + hw, -hw / 2);
    ctx.lineTo(x, hw / 2);
    ctx.stroke();
  }
  ctx.restore();

  // Collar rings at both ends of the grip.
  ctx.strokeStyle = `rgba(${NAVY}, ${ink})`;
  ctx.lineWidth = 0.9;
  for (const x of [L * 0.34, L * 0.44, L * 0.84, L * 0.95]) {
    ctx.beginPath();
    ctx.moveTo(x, -hw / 2);
    ctx.lineTo(x, hw / 2);
    ctx.stroke();
  }
}

function drawWorkingEnd(
  ctx: CanvasRenderingContext2D,
  kind: WorkingEnd,
  L: number,
  insideLens: boolean
): void {
  const ink = `rgba(${NAVY}, ${insideLens ? 0.9 : 0.66})`;
  ctx.strokeStyle = ink;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'mirror') {
    // Straight shank with a contra-angle bend, round mirror head.
    const headR = Math.max(6.5, L * 0.045);
    const bendX = L * 0.13;
    const headX = headR * 0.9;
    const headY = -L * 0.03;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(L * 0.24, 0);
    ctx.lineTo(bendX, 0);
    ctx.lineTo(headX + headR * 0.7, headY * 0.6);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(headX, headY, headR, headR * 0.92, -0.35, 0, Math.PI * 2);
    ctx.fillStyle = insideLens ? '#FFFFFF' : 'rgba(255, 254, 250, 0.92)';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Reflective face: inner rim and a highlight arc.
    ctx.strokeStyle = `rgba(${NAVY}, ${insideLens ? 0.4 : 0.24})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(headX, headY, headR * 0.74, headR * 0.68, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(headX - headR * 0.12, headY - headR * 0.1, headR * 0.45, Math.PI * 1.05, Math.PI * 1.55);
    ctx.stroke();
    return;
  }

  if (kind === 'explorer') {
    // Explorer, as the owner sketched it:  ----/\
    //                                             \
    // straight shank, a smooth rise to a rounded peak, then a longer tip that drops past the shank line.
    const c1x = L * 0.1;
    const c1y = 0;
    const c2x = L * 0.075;
    const c2y = -L * 0.028;
    const tx = L * 0.035;
    const ty = L * 0.03;
    const unit = (dx: number, dy: number) => {
      const len = Math.hypot(dx, dy) || 1;
      return [dx / len, dy / len];
    };
    const [u1x, u1y] = unit(c2x - c1x, c2y - c1y);
    const [u2x, u2y] = unit(tx - c2x, ty - c2y);
    const r1 = L * 0.016;
    const r2 = L * 0.014;
    const ex = c2x + u2x * r2;
    const ey = c2y + u2y * r2;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(L * 0.24, 0);
    ctx.lineTo(c1x + r1, c1y);
    ctx.quadraticCurveTo(c1x, c1y, c1x + u1x * r1, c1y + u1y * r1);
    ctx.lineTo(c2x - u1x * r2, c2y - u1y * r2);
    ctx.quadraticCurveTo(c2x, c2y, ex, ey);
    ctx.stroke();
    // Tapered tip: thinner toward the point.
    const mx = (ex + tx) / 2;
    const my = (ey + ty) / 2;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(mx, my);
    ctx.stroke();
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    return;
  }

  // UNC-15 periodontal probe: plain tapered steel rod with dark bands at 4-5, 9-10, 14-15 mm.
  const tipLen = L * 0.13;
  const bend = 0.22;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(L * 0.24, 0);
  ctx.lineTo(tipLen, 0);
  ctx.stroke();

  ctx.save();
  ctx.translate(tipLen, 0);
  ctx.rotate(bend);
  const mm = tipLen / 15;
  // Plain steel rod that tapers to a small rounded end, like the other shanks.
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-tipLen * 0.5, 0);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-tipLen * 0.5, 0);
  ctx.lineTo(-tipLen, 0);
  ctx.stroke();
  // Dark bands at 4-5, 9-10 and 14-15 mm (counted from the tip).
  ctx.strokeStyle = insideLens ? 'rgba(0, 32, 91, 0.95)' : 'rgba(0, 32, 91, 0.85)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'butt';
  for (const [a, b] of [
    [4, 5],
    [9, 10],
    [14, 15],
  ]) {
    ctx.beginPath();
    ctx.moveTo(-tipLen + a * mm, 0);
    ctx.lineTo(-tipLen + b * mm, 0);
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  ctx.restore();
}

export function drawDentalInstruments(ctx: CanvasRenderingContext2D, p: InstrumentSetPlacement): void {
  const kinds: WorkingEnd[] = ['mirror', 'explorer', 'probe'];
  ctx.save();
  kinds.forEach((kind, i) => {
    ctx.save();
    ctx.translate(p.x + p.stepX * i, p.y + p.stepY * i);
    ctx.rotate(p.angle + p.fan * (i - 1));
    drawHandle(ctx, p.length, p.insideLens);
    drawWorkingEnd(ctx, kind, p.length, p.insideLens);
    ctx.restore();
  });

  ctx.fillStyle = `rgba(${NAVY}, ${p.insideLens ? 0.85 : 0.74})`;
  ctx.font = `500 ${p.isMobile ? '8px' : '9.5px'} "Atkinson Hyperlegible Mono", monospace`;
  ctx.textAlign = p.labelAlign;
  ctx.textBaseline = 'middle';
  ctx.fillText(p.label, p.labelX, p.labelY);
  ctx.restore();
}
