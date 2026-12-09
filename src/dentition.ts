// Dental arches at 1:1 scale in millimetres: 32 teeth on a facial arch curve, each with an occlusal crown
// drawing and six periodontal probing sites (MB, B, DB, MP/ML, P/L, DP/DL) with depths in mm.

export type ArchKind = 'maxillary' | 'mandibular';
export type ToothClass = 'incisor' | 'canine' | 'premolar' | 'molar';

export interface ProbingSiteMm {
  /** World-mm coordinates on this arch's cast */
  xMm: number;
  yMm: number;
  /** Outward radial unit vector */
  nx: number;
  ny: number;
  depthMm: number;
}

export interface AnatomicalToothMm {
  fdi: string;
  arch: ArchKind;
  num: number; // 1..8
  side: -1 | 1; // -1 viewer left (patient right), +1 viewer right (patient left)
  toothClass: ToothClass;
  /** Center of crown in cast mm coordinates */
  cxMm: number;
  cyMm: number;
  /** Mesial -> Distal unit tangent vector */
  tx: number;
  ty: number;
  /** Outward facial (labial/buccal) unit normal vector */
  nx: number;
  ny: number;
  /** Crown half-dimensions in mm */
  halfMd: number;
  halfBl: number;
  sampledOutside: boolean;
  landmark: boolean;
  sites: ProbingSiteMm[];
}

export interface DentalCastModel {
  arch: ArchKind;
  teeth: AnatomicalToothMm[];
  /** Palatal / lingual mucosal vault contour in mm */
  palatalVaultMm: Array<{ x: number; y: number }>;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Evaluates the outer facial (labial/buccal) arch curve in millimeters from the incisal midline (0, 0).
 * - For Maxillary: incisal midline is at (0, -24.5), posterior 3rd molars reach y = +24.5 (∩ U-arch opening downward).
 * - For Mandibular: incisal midline is at (0, +23.5), posterior 3rd molars reach y = -23.5 (∪ U-arch opening upward).
 * Depth = A*x^2 + B*u^k (rounded anterior, straight diverging buccal corridor), with slight 3rd-molar convergence.
 */
function evalFacialArchMm(arch: ArchKind, side: -1 | 1, u: number): { x: number; y: number } {
  if (arch === 'maxillary') {
    // Maxillary outer facial half-width up to 31.2mm, depth 49.2mm
    // Parameter u in [0, 1]: u=0 at midline, u=1 at distal of 3rd molar
    const xRaw = 31.2 * Math.sin(u * Math.PI * 0.535);
    const xNorm = xRaw / 31.2;
    // Rounded anterior (x^2) + straight diverging buccal corridor (u^1.85)
    const depth =
      49.2 * (0.34 * xNorm * xNorm + 0.66 * Math.pow(u, 1.85));
    // Subtle maxillary tuberosity convergence past 2nd molar (u > 0.84)
    const tuberosityIn = u > 0.82 ? Math.pow((u - 0.82) / 0.18, 2) * 1.6 : 0;
    return {
      x: side * (xRaw - tuberosityIn),
      y: -24.6 + depth,
    };
  } else {
    // Mandibular outer facial curve: slightly narrower arch (half-width up to 29.4mm, depth 47.2mm)
    // Oriented in standard clinical odontogram view: incisors at bottom (+23.6), molars at top (-23.6)
    const xRaw = 29.4 * Math.sin(u * Math.PI * 0.515);
    const xNorm = xRaw / 29.4;
    const depth =
      47.2 * (0.38 * xNorm * xNorm + 0.62 * Math.pow(u, 1.82));
    const retromolarIn = u > 0.84 ? Math.pow((u - 0.84) / 0.16, 2) * 1.1 : 0;
    return {
      x: side * (xRaw - retromolarIn),
      y: 23.6 - depth,
    };
  }
}

function buildSingleArchCast(arch: ArchKind): DentalCastModel {
  // Wheeler's Dental Anatomy human crown dimensions (mm):
  // Notice mesiodistal (md) & buccolingual (bl) real proportions!
  const specs: Array<{ num: number; md: number; bl: number; toothClass: ToothClass; prominence: number }> =
    arch === 'maxillary'
      ? [
          { num: 1, md: 8.6, bl: 7.0, toothClass: 'incisor', prominence: 0.15 },
          { num: 2, md: 6.6, bl: 6.1, toothClass: 'incisor', prominence: -0.20 }, // Lateral tucked 0.2mm smoothly
          { num: 3, md: 7.6, bl: 8.1, toothClass: 'canine', prominence: 0.35 },   // Canine eminence!
          { num: 4, md: 7.0, bl: 9.1, toothClass: 'premolar', prominence: 0.0 },
          { num: 5, md: 6.8, bl: 9.0, toothClass: 'premolar', prominence: 0.0 },
          { num: 6, md: 10.4, bl: 11.3, toothClass: 'molar', prominence: 0.30 },  // 1st molar MB prominence
          { num: 7, md: 9.4, bl: 10.8, toothClass: 'molar', prominence: 0.0 },
          { num: 8, md: 8.5, bl: 9.8, toothClass: 'molar', prominence: -0.25 },
        ]
      : [
          { num: 1, md: 5.4, bl: 5.9, toothClass: 'incisor', prominence: 0.0 },
          { num: 2, md: 5.9, bl: 6.3, toothClass: 'incisor', prominence: 0.05 },
          { num: 3, md: 6.8, bl: 7.5, toothClass: 'canine', prominence: 0.30 },
          { num: 4, md: 7.0, bl: 7.8, toothClass: 'premolar', prominence: 0.05 },
          { num: 5, md: 7.2, bl: 8.3, toothClass: 'premolar', prominence: 0.0 },
          { num: 6, md: 11.1, bl: 10.5, toothClass: 'molar', prominence: 0.25 },
          { num: 7, md: 10.2, bl: 10.0, toothClass: 'molar', prominence: 0.0 },
          { num: 8, md: 9.2, bl: 9.4, toothClass: 'molar', prominence: -0.20 },
        ];

  // Build dense arc-length LUT along the contact line (inset ~3.2mm palatal/lingual from facial curve)
  // so adjacent teeth touch with 0.0mm interproximal gaps!
  const samples = 360;
  const contactInset = 3.3;

  function evalContactCurve(side: -1 | 1, u: number): {
    fx: number;
    fy: number;
    cx: number;
    cy: number;
    tx: number;
    ty: number;
    nx: number;
    ny: number;
  } {
    const eps = 0.0025;
    const p = evalFacialArchMm(arch, side, u);
    const p0 = evalFacialArchMm(arch, side, Math.max(0, u - eps));
    const p1 = evalFacialArchMm(arch, side, Math.min(1, u + eps));
    let tx = p1.x - p0.x;
    let ty = p1.y - p0.y;
    const tLen = Math.max(1e-6, Math.hypot(tx, ty));
    tx /= tLen;
    ty /= tLen;

    // Outward facial normal: points away from the palatal/lingual vault center (0, vaultCenterY)
    const vaultCenterY = arch === 'maxillary' ? 4.0 : -4.0;
    let nx = -ty;
    let ny = tx;
    if (nx * p.x + ny * (p.y - vaultCenterY) < 0) {
      nx = -nx;
      ny = -ny;
    }

    return {
      fx: p.x,
      fy: p.y,
      cx: p.x - nx * contactInset,
      cy: p.y - ny * contactInset,
      tx,
      ty,
      nx,
      ny,
    };
  }

  const lut: Array<{ u: number; arc: number }> = [];
  let acc = 0;
  let prev = evalContactCurve(1, 0);
  lut.push({ u: 0, arc: 0 });
  for (let i = 1; i <= samples; i++) {
    const u = i / samples;
    const cur = evalContactCurve(1, u);
    acc += Math.hypot(cur.cx - prev.cx, cur.cy - prev.cy);
    lut.push({ u, arc: acc });
    prev = cur;
  }
  const totalContactArc = acc;
  const sumToothMd = specs.reduce((s, sp) => s + sp.md, 0);
  // Scale crown dimensions subtly (~0.98..1.02) so all 8 teeth pack tightly end-to-end along the exact arch perimeter!
  const fitFactor = (totalContactArc * 0.975) / sumToothMd;

  const teeth: AnatomicalToothMm[] = [];
  const rightLingualPts: Array<{ x: number; y: number }> = [];
  const leftLingualPts: Array<{ x: number; y: number }> = [];

  for (const side of [-1, 1] as const) {
    const quad = arch === 'maxillary' ? (side === -1 ? 1 : 2) : side === -1 ? 4 : 3;
    let cursorArc = 0.0;

    for (let idx = 0; idx < specs.length; idx++) {
      const sp = specs[idx];
      const md = sp.md * fitFactor;
      const bl = sp.bl * fitFactor;
      const centerArc = cursorArc + md * 0.5;
      // 0.0mm gap: next tooth starts immediately where this tooth's distal contact ends!
      cursorArc += md * 0.985;

      let k = 0;
      while (k < lut.length - 2 && lut[k + 1].arc < centerArc) k++;
      const seg = Math.max(1e-6, lut[k + 1].arc - lut[k].arc);
      const frac = clamp((centerArc - lut[k].arc) / seg, 0, 1);
      const u = lerp(lut[k].u, lut[k + 1].u, frac);

      const frame = evalContactCurve(side, u);
      const halfMd = md * 0.5;
      const halfBl = bl * 0.5;

      // Align the facial/labial/buccal surface (+halfBl) flush to the continuous facial arch curve (+ natural prominence)!
      const cxMm = frame.fx + frame.nx * (sp.prominence - halfBl);
      const cyMm = frame.fy + frame.ny * (sp.prominence - halfBl);

      const lingPt = {
        x: cxMm - frame.nx * (halfBl + 1.2),
        y: cyMm - frame.ny * (halfBl + 1.2),
      };
      if (side === -1) rightLingualPts.push(lingPt);
      else leftLingualPts.push(lingPt);

      const fdi = `${quad}${sp.num}`;

      // 6 Clinical Periodontal Probing Sites along the cervical gingival margin:
      // 3 facial (MB, B, DB) + 3 palatal/lingual (MP/ML, P/L, DP/DL)
      const siteSpecs = [
        { tFrac: -0.74, nFrac: 0.86, interprox: true },  // MB
        { tFrac: 0.0, nFrac: 1.06, interprox: false },   // B
        { tFrac: 0.74, nFrac: 0.86, interprox: true },   // DB
        { tFrac: -0.70, nFrac: -0.86, interprox: true }, // MP / ML
        { tFrac: 0.0, nFrac: -1.06, interprox: false },  // P / L
        { tFrac: 0.70, nFrac: -0.86, interprox: true },  // DP / DL
      ];

      const sites: ProbingSiteMm[] = siteSpecs.map((ss, sIdx) => {
        const dx = frame.tx * (ss.tFrac * halfMd) + frame.nx * (ss.nFrac * halfBl);
        const dy = frame.ty * (ss.tFrac * halfMd) + frame.ny * (ss.nFrac * halfBl);
        const dLen = Math.max(1e-5, Math.hypot(dx, dy));

        let depthMm: number;
        if (sp.num >= 6 && ss.interprox && (sp.num + quad + sIdx) % 2 === 0) {
          depthMm = sp.num === 6 || sp.num === 7 ? 5 : 4;
        } else if (sp.num === 4 && ss.interprox && quad >= 3 && sIdx === 2) {
          depthMm = 4;
        } else if (!ss.interprox) {
          depthMm = 2;
        } else {
          depthMm = 3;
        }

        return {
          xMm: cxMm + dx,
          yMm: cyMm + dy,
          nx: dx / dLen,
          ny: dy / dLen,
          depthMm,
        };
      });

      const sampledOutside =
        fdi === '16' ||
        fdi === '11' ||
        fdi === '24' ||
        fdi === '26' ||
        fdi === '46' ||
        fdi === '31' ||
        fdi === '36';

      const landmark = sp.num === 1 || sp.num === 3 || sp.num === 6 || sp.num === 8;

      teeth.push({
        fdi,
        arch,
        num: sp.num,
        side,
        toothClass: sp.toothClass,
        cxMm,
        cyMm,
        tx: frame.tx,
        ty: frame.ty,
        nx: frame.nx,
        ny: frame.ny,
        halfMd,
        halfBl,
        sampledOutside,
        landmark,
        sites,
      });
    }
  }

  const palatalVaultMm = [
    ...rightLingualPts.reverse(),
    ...leftLingualPts,
  ];

  return {
    arch,
    teeth,
    palatalVaultMm,
  };
}

export function buildPairedDentalCasts(): {
  maxillary: DentalCastModel;
  mandibular: DentalCastModel;
} {
  return {
    maxillary: buildSingleArchCast('maxillary'),
    mandibular: buildSingleArchCast('mandibular'),
  };
}

/**
 * Draws an individual anatomically sculpted occlusal crown in local coordinates:
 *   -X = Mesial (toward midline), +X = Distal (away from midline)
 *   +Y = Facial (Labial/Buccal outward), -Y = Lingual/Palatal (inward)
 */
function renderSculptedOcclusalCrown(
  ctx: CanvasRenderingContext2D,
  tooth: AnatomicalToothMm,
  rx: number,
  ry: number,
  insideLens: boolean
): void {
  const enamelFill = insideLens
    ? '#FFFFFF'
    : tooth.sampledOutside
      ? 'rgba(255, 254, 250, 0.90)'
      : 'rgba(255, 253, 244, 0.68)';
  const fossaShade = insideLens
    ? 'rgba(0, 32, 91, 0.095)'
    : 'rgba(0, 32, 91, 0.06)';
  const outlineStroke = insideLens
    ? 'rgba(0, 32, 91, 0.86)'
    : tooth.sampledOutside
      ? 'rgba(0, 32, 91, 0.52)'
      : 'rgba(0, 32, 91, 0.34)';
  const grooveStroke = insideLens
    ? 'rgba(0, 32, 91, 0.54)'
    : 'rgba(0, 32, 91, 0.22)';
  const ridgeStroke = insideLens
    ? 'rgba(0, 32, 91, 0.28)'
    : 'rgba(0, 32, 91, 0.13)';

  // 1. Outer Anatomical Crown Contour
  ctx.beginPath();
  if (tooth.toothClass === 'incisor') {
    // Broad continuous convex labial arc (+ry), tight mesial/distal contact shoulders at y=+0.32*ry,
    // tapering smoothly via marginal ridges to a rounded palatal/lingual cingulum dome (-ry)
    const cingHalfW = tooth.arch === 'maxillary' ? rx * 0.64 : rx * 0.58;
    ctx.moveTo(-rx, ry * 0.38); // Sharp mesio-incisal contact corner
    ctx.bezierCurveTo(-rx * 0.62, ry * 1.02, rx * 0.58, ry * 1.00, rx, ry * 0.26); // Rounder disto-incisal corner
    ctx.bezierCurveTo(rx * 1.00, -ry * 0.28, cingHalfW * 1.08, -ry * 0.96, 0, -ry * 0.98); // Rounded cingulum
    ctx.bezierCurveTo(-cingHalfW * 1.08, -ry * 0.96, -rx * 1.00, -ry * 0.24, -rx, ry * 0.38);
    ctx.closePath();
  } else if (tooth.toothClass === 'canine') {
    // Robust ovoid-pentagonal cuspid cornerstone: labial ridge rising to cusp eminence (+1.03*ry),
    // firm mesial/distal contacts, and prominent rounded cingulum (-0.98*ry)
    ctx.moveTo(-rx, ry * 0.22); // Mesial contact
    ctx.quadraticCurveTo(-rx * 0.62, ry * 0.98, -rx * 0.04, ry * 1.04); // Labial cusp tip
    ctx.quadraticCurveTo(rx * 0.64, ry * 0.94, rx, ry * 0.10); // Distal contact
    ctx.bezierCurveTo(rx * 0.95, -ry * 0.55, rx * 0.56, -ry * 0.98, 0, -ry * 0.98); // Cingulum
    ctx.bezierCurveTo(-rx * 0.58, -ry * 0.98, -rx * 0.96, -ry * 0.48, -rx, ry * 0.22);
    ctx.closePath();
  } else if (tooth.toothClass === 'premolar') {
    // Radially-elongated bicuspid oval-hexagon (ry > rx!): wide convex buccal cusp lobe (+ry),
    // slightly narrower mesially-offset lingual cusp lobe (-ry), tight mesial/distal contacts
    const lingW = tooth.arch === 'maxillary' ? 0.80 : tooth.num === 4 ? 0.74 : 0.86;
    ctx.moveTo(-rx, ry * 0.14);
    ctx.bezierCurveTo(-rx * 0.94, ry * 0.82, -rx * 0.42, ry * 1.02, 0, ry * 1.02); // Buccal ridge
    ctx.bezierCurveTo(rx * 0.44, ry * 1.02, rx * 0.94, ry * 0.80, rx, ry * 0.10);
    ctx.bezierCurveTo(rx * 0.96, -ry * 0.52, rx * lingW * 0.68, -ry * 0.98, -rx * 0.06, -ry * 0.98); // Lingual lobe
    ctx.bezierCurveTo(-rx * lingW * 0.76, -ry * 0.98, -rx * 0.96, -ry * 0.48, -rx, ry * 0.14);
    ctx.closePath();
  } else if (tooth.arch === 'maxillary') {
    // MAXILLARY MOLAR (16, 17, 18 / 26, 27, 28):
    // Multi-lobed 4-cusp rhomboidal crown: acute MB (-X,+Y) & DP (+X,-Y), obtuse DB & MP,
    // with realistic scalloped buccal groove & lingual groove indentations!
    const skew = rx * 0.17;
    const dpScale = tooth.num === 6 ? 0.94 : tooth.num === 7 ? 0.82 : 0.66;
    ctx.moveTo(-skew * 0.4, ry * 0.88); // Buccal developmental groove notch
    // Distobuccal (DB) cusp lobe
    ctx.bezierCurveTo(rx * 0.36, ry * 1.02, rx * 0.92, ry * 0.88, rx * 0.96, ry * 0.24);
    // Distal marginal contact -> Distopalatal (DP) cusp lobe
    ctx.bezierCurveTo(rx * 1.02, -ry * 0.34, rx * 0.78 * dpScale + skew, -ry * 0.95, rx * 0.16 + skew * 0.4, -ry * 0.86);
    // Large Mesiopalatal (MP) functional cusp lobe
    ctx.bezierCurveTo(-rx * 0.36 + skew, -ry * 1.03, -rx * 0.94, -ry * 0.86, -rx * 0.98, -ry * 0.18);
    // Prominent Mesiobuccal (MB) cusp lobe
    ctx.bezierCurveTo(-rx * 1.02, ry * 0.48, -rx * 0.68 - skew, ry * 1.04, -skew * 0.4, ry * 0.88);
    ctx.closePath();
  } else if (tooth.num === 6) {
    // MANDIBULAR 1ST MOLAR (46, 36):
    // Authentic 5-lobe pentagonal crown (3 buccal lobes: MB, DB, Distal + 2 lingual lobes: ML, DL)!
    ctx.moveTo(-rx * 0.22, ry * 0.88); // Mesiobuccal groove notch
    ctx.bezierCurveTo(rx * 0.04, ry * 1.01, rx * 0.32, ry * 0.98, rx * 0.46, ry * 0.84); // DB lobe -> DB notch
    ctx.bezierCurveTo(rx * 0.76, ry * 0.86, rx * 1.00, ry * 0.56, rx * 1.00, ry * 0.10); // 5th Distal cusp lobe!
    ctx.bezierCurveTo(rx * 0.98, -ry * 0.54, rx * 0.64, -ry * 0.98, rx * 0.02, -ry * 0.87); // DL lobe -> lingual notch
    ctx.bezierCurveTo(-rx * 0.58, -ry * 0.99, -rx * 0.98, -ry * 0.60, -rx * 0.98, ry * 0.04); // ML lobe
    ctx.bezierCurveTo(-rx * 1.00, ry * 0.66, -rx * 0.64, ry * 1.04, -rx * 0.22, ry * 0.88); // MB lobe
    ctx.closePath();
  } else {
    // MANDIBULAR 2ND & 3RD MOLARS (47, 48 / 37, 38):
    // 4-lobe rounded rectangular crown with buccal & lingual groove indentations
    ctx.moveTo(0, ry * 0.88); // Buccal groove notch
    ctx.bezierCurveTo(rx * 0.48, ry * 1.02, rx * 0.96, ry * 0.82, rx * 0.98, 0);
    ctx.bezierCurveTo(rx * 0.96, -ry * 0.80, rx * 0.48, -ry * 0.98, 0, -ry * 0.88); // Lingual groove notch
    ctx.bezierCurveTo(-rx * 0.48, -ry * 0.98, -rx * 0.96, -ry * 0.80, -rx * 0.98, 0);
    ctx.bezierCurveTo(-rx * 0.96, ry * 0.82, -rx * 0.48, ry * 1.02, 0, ry * 0.88);
    ctx.closePath();
  }

  ctx.fillStyle = enamelFill;
  ctx.fill();
  ctx.strokeStyle = outlineStroke;
  ctx.lineWidth = insideLens ? 1.05 : 0.85;
  ctx.stroke();

  // 2. Soft 3D Enamel Fossa Shading (makes incisal ridges, marginal ridges & cusps pop in 3D relief!)
  ctx.fillStyle = fossaShade;
  ctx.beginPath();
  if (tooth.toothClass === 'incisor' || tooth.toothClass === 'canine') {
    // Concave lingual fossa nestled between the incisal ridge, marginal ridges, and cingulum
    ctx.moveTo(-rx * 0.62, ry * 0.22);
    ctx.quadraticCurveTo(0, ry * 0.34, rx * 0.60, ry * 0.18);
    ctx.quadraticCurveTo(rx * 0.42, -ry * 0.46, 0, -ry * 0.52);
    ctx.quadraticCurveTo(-rx * 0.42, -ry * 0.46, -rx * 0.62, ry * 0.22);
    ctx.closePath();
  } else if (tooth.toothClass === 'premolar') {
    // Central occlusal table valley inside buccal/lingual cusp ridges & marginal ridges
    ctx.ellipse(0, 0, rx * 0.64, ry * 0.44, 0, 0, Math.PI * 2);
  } else if (tooth.arch === 'maxillary') {
    // Central trigone fossa (mesial to oblique ridge) + distal oblique fossa (leaves oblique ridge bright white!)
    ctx.ellipse(-rx * 0.18, ry * 0.08, rx * 0.44, ry * 0.42, -0.45, 0, Math.PI * 2);
  } else {
    // Mandibular molar central occlusal basin
    ctx.ellipse(0, 0, rx * 0.66, ry * 0.50, 0, 0, Math.PI * 2);
  }
  ctx.fill();

  // 3. Anatomical Ridges & Developmental Fissures
  // Subtle cusp-crest / incisal-edge contour lines
  ctx.strokeStyle = ridgeStroke;
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  if (tooth.toothClass === 'incisor') {
    // Distinct incisal edge crest + palatal marginal ridges
    ctx.moveTo(-rx * 0.80, ry * 0.34);
    ctx.quadraticCurveTo(0, ry * 0.52, rx * 0.78, ry * 0.26);
    ctx.moveTo(-rx * 0.70, ry * 0.18);
    ctx.quadraticCurveTo(-rx * 0.40, -ry * 0.52, 0, -ry * 0.58);
    ctx.quadraticCurveTo(rx * 0.40, -ry * 0.52, rx * 0.68, ry * 0.12);
  } else if (tooth.toothClass === 'canine') {
    // Mesial & distal cusp slopes + lingual ridge from cusp tip to cingulum
    ctx.moveTo(-rx * 0.76, ry * 0.18);
    ctx.quadraticCurveTo(-rx * 0.04, ry * 0.56, rx * 0.74, ry * 0.10);
    ctx.moveTo(-rx * 0.03, ry * 0.46);
    ctx.lineTo(0, -ry * 0.56);
  } else if (tooth.arch === 'maxillary' && tooth.toothClass === 'molar') {
    // Elevated diagonal OBLIQUE RIDGE connecting MP cusp (-X,-Y) to DB cusp (+X,+Y)
    ctx.moveTo(-rx * 0.32, -ry * 0.52);
    ctx.quadraticCurveTo(rx * 0.04, -ry * 0.06, rx * 0.40, ry * 0.50);
  }
  ctx.stroke();

  // Primary occlusal developmental grooves (posterior teeth)
  if (tooth.toothClass === 'premolar' || tooth.toothClass === 'molar') {
    ctx.strokeStyle = grooveStroke;
    ctx.lineWidth = insideLens ? 0.82 : 0.62;
    ctx.beginPath();
    if (tooth.toothClass === 'premolar') {
      if (tooth.arch === 'mandibular' && tooth.num === 5) {
        // Mandibular 2nd premolar 3-cusp Y-fissure
        ctx.moveTo(-rx * 0.48, ry * 0.08);
        ctx.lineTo(0, -ry * 0.04);
        ctx.lineTo(rx * 0.48, ry * 0.08);
        ctx.moveTo(0, -ry * 0.04);
        ctx.lineTo(rx * 0.06, -ry * 0.58);
      } else {
        // Bicuspid central developmental groove + mesial & distal triangular fossa V-ticks
        ctx.moveTo(-rx * 0.46, 0);
        ctx.lineTo(rx * 0.46, 0);
        ctx.moveTo(-rx * 0.62, ry * 0.18);
        ctx.lineTo(-rx * 0.46, 0);
        ctx.lineTo(-rx * 0.60, -ry * 0.18);
        ctx.moveTo(rx * 0.62, ry * 0.18);
        ctx.lineTo(rx * 0.46, 0);
        ctx.lineTo(rx * 0.60, -ry * 0.18);
      }
    } else if (tooth.arch === 'maxillary') {
      // Maxillary molar: Mesial pit -> central pit -> buccal groove (interrupted by oblique ridge!),
      // plus distal oblique groove -> lingual groove!
      ctx.moveTo(-rx * 0.58, -ry * 0.04);
      ctx.quadraticCurveTo(-rx * 0.22, ry * 0.02, -rx * 0.08, ry * 0.08);
      ctx.lineTo(-rx * 0.06, ry * 0.82);
      // Distolingual developmental groove behind the oblique ridge
      ctx.moveTo(rx * 0.20, -ry * 0.80);
      ctx.quadraticCurveTo(rx * 0.32, -ry * 0.24, rx * 0.58, ry * 0.04);
      // Cusp of Carabelli supplemental groove on 16 & 26
      if (tooth.num === 6) {
        ctx.moveTo(-rx * 0.72, -ry * 0.50);
        ctx.quadraticCurveTo(-rx * 0.44, -ry * 0.60, -rx * 0.28, -ry * 0.88);
      }
    } else if (tooth.num === 6) {
      // Mandibular 1st molar 5-cusp zigzag central groove + MB, DB & Lingual branches
      ctx.moveTo(-rx * 0.64, ry * 0.03);
      ctx.lineTo(-rx * 0.22, -ry * 0.06);
      ctx.lineTo(rx * 0.04, ry * 0.05);
      ctx.lineTo(rx * 0.34, -ry * 0.03);
      ctx.lineTo(rx * 0.66, ry * 0.04);
      // MB groove
      ctx.moveTo(-rx * 0.22, -ry * 0.06);
      ctx.lineTo(-rx * 0.22, ry * 0.82);
      // DB groove separating DB and 5th Distal cusp
      ctx.moveTo(rx * 0.34, -ry * 0.03);
      ctx.lineTo(rx * 0.45, ry * 0.78);
      // Lingual groove
      ctx.moveTo(rx * 0.04, ry * 0.05);
      ctx.lineTo(rx * 0.02, -ry * 0.80);
    } else {
      // Mandibular 2nd/3rd molar wavy cruciform (+) fissure
      ctx.moveTo(-rx * 0.60, ry * 0.02);
      ctx.quadraticCurveTo(0, -ry * 0.05, rx * 0.60, ry * 0.02);
      ctx.moveTo(0, -ry * 0.80);
      ctx.quadraticCurveTo(rx * 0.04, 0, 0, ry * 0.80);
    }
    ctx.stroke();
  }
}

/**
 * Renders a single DentalCastModel at STRICT 1:1 isotropic millimeter scale (pxPerMm)
 * centered at (originX, originY).
 */
export function renderDentalCast(
  ctx: CanvasRenderingContext2D,
  cast: DentalCastModel,
  originX: number,
  originY: number,
  pxPerMm: number,
  insideLens: boolean,
  isMobile: boolean,
  labelText: string,
  labelYOffsetMm: number,
  loupeClip?: { x: number; y: number; r: number }
): void {
  ctx.save();

  // 1. Whisper-subtle palatal / lingual vault contour line inside the arch
  if (cast.palatalVaultMm.length > 2) {
    ctx.strokeStyle = insideLens ? 'rgba(0, 32, 91, 0.13)' : 'rgba(0, 32, 91, 0.06)';
    ctx.lineWidth = 0.75;
    ctx.setLineDash([2.5, 3.5]);
    ctx.beginPath();
    for (let i = 0; i < cast.palatalVaultMm.length; i++) {
      const p = cast.palatalVaultMm[i];
      const sx = originX + p.x * pxPerMm;
      const sy = originY + p.y * pxPerMm;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Sagittal midline hairline
  ctx.strokeStyle = insideLens ? 'rgba(0, 32, 91, 0.14)' : 'rgba(0, 32, 91, 0.07)';
  ctx.lineWidth = 0.7;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(originX, originY - 28 * pxPerMm);
  ctx.lineTo(originX, originY + 28 * pxPerMm);
  ctx.stroke();
  ctx.setLineDash([]);

  // Architectural Arch Caption
  ctx.font = `500 ${isMobile ? '8px' : '9.5px'} "Atkinson Hyperlegible Mono", monospace`;
  ctx.fillStyle = insideLens ? 'rgba(0, 32, 91, 0.85)' : 'rgba(0, 32, 91, 0.74)';
  ctx.textAlign = 'center';
  ctx.fillText(labelText, originX, originY + labelYOffsetMm * pxPerMm);

  // 2. Render All 16 Tightly-Contacting Anatomical Tooth Crowns + 6 Periodontal Probing Sites
  for (const tooth of cast.teeth) {
    const cx = originX + tooth.cxMm * pxPerMm;
    const cy = originY + tooth.cyMm * pxPerMm;
    const rx = tooth.halfMd * pxPerMm;
    const ry = tooth.halfBl * pxPerMm;

    // Exact orthonormal local-to-screen basis matrix:
    //   Local +X = Distal tangent (tooth.tx, tooth.ty)
    //   Local +Y = Outward Facial normal (tooth.nx, tooth.ny)
    // Using ctx.transform(tx, ty, nx, ny, cx, cy) guarantees chiral symmetry on BOTH left & right quadrants!
    ctx.save();
    ctx.transform(tooth.tx, tooth.ty, tooth.nx, tooth.ny, cx, cy);
    renderSculptedOcclusalCrown(ctx, tooth, rx, ry, insideLens);
    ctx.restore();

    // 6 Periodontal Probing Sites (3 facial + 3 palatal/lingual)
    if (insideLens) {
      for (const site of tooth.sites) {
        const sx = originX + site.xMm * pxPerMm;
        const sy = originY + site.yMm * pxPerMm;
        const isDeepPocket = site.depthMm >= 4;

        if (isDeepPocket) {
          const tickLen = (site.depthMm - 2.1) * (isMobile ? 1.4 : 2.2);
          ctx.strokeStyle = 'rgba(186, 12, 47, 0.82)';
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + site.nx * tickLen, sy + site.ny * tickLen);
          ctx.stroke();
        }

        ctx.fillStyle = isDeepPocket ? '#BA0C2F' : '#00205B';
        ctx.beginPath();
        ctx.arc(
          sx,
          sy,
          isDeepPocket ? (isMobile ? 1.65 : 2.15) : isMobile ? 1.2 : 1.55,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // Crisp FDI 2-digit notation tucked cleanly palatal/lingual of the crown (never sliced in half by Loupe rim!)
      if (!isMobile || tooth.landmark) {
        const labelDist = ry + (isMobile ? 7.5 : 10.5);
        const midlineNudge = isMobile && tooth.num === 1 ? tooth.side * 2.0 : 0;
        const lx = cx - tooth.nx * labelDist + midlineNudge;
        const ly = cy - tooth.ny * labelDist;
        const insideBezel =
          !loupeClip || Math.hypot(lx - loupeClip.x, ly - loupeClip.y) <= loupeClip.r - 11;
        if (insideBezel) {
          ctx.font = `600 ${isMobile ? '7.2px' : '8.2px'} "Atkinson Hyperlegible Mono", monospace`;
          ctx.fillStyle = 'rgba(0, 32, 91, 0.68)';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tooth.fdi, lx, ly);
          ctx.textBaseline = 'alphabetic';
        }
      }
    } else if (tooth.sampledOutside) {
      ctx.fillStyle = 'rgba(0, 32, 91, 0.44)';
      for (const site of tooth.sites) {
        const sx = originX + site.xMm * pxPerMm;
        const sy = originY + site.yMm * pxPerMm;
        ctx.beginPath();
        ctx.arc(sx, sy, isMobile ? 0.95 : 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}
