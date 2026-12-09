// The 3D rubber duck: a parametric mesh rebuilt each frame from the pose (bob, wings, sweater),
// a smooth shaded render outside the lens and a construction-line "blueprint" render inside it.

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type MaterialTag =
  | 'gold'
  | 'beak'
  | 'eye'
  | 'eyeHighlight'
  | 'sweaterNavy'
  | 'sweaterPattern';

export interface Tri3D {
  a: Vec3;
  b: Vec3;
  c: Vec3;
  mat: MaterialTag;
  depthBias: number;
  decal?: boolean;
}

export interface DuckMesh {
  tris: Tri3D[];
  /** Parametric NURBS-style cross-section & longitudinal lofting curves for X-Ray CAD blueprint */
  cadCurves: Array<{ pts: Vec3[]; normals: Vec3[] }>;
}

export interface Camera3D {
  azimuth: number;
  elevation: number;
  scale: number;
  cx: number;
  cy: number;
}

export interface DuckPose {
  u: number;
  time: number;
  hopOffset: number;
  bankAngle: number;
  wingSpread: number;
  legTuck: number;
  sweaterAlpha: number;
  waterlineZ: number | null;
  /** 1.0 on #FFDC00 Metro Yellow ground (House-Style Navy Duck), 0.0 on dark navy grounds (Yellow Duck) */
  yellowGroundMix: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function norm3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

// projectPoint runs ~13k times per frame with the same camera angles: reuse the trig while they are unchanged.
let pjAz = NaN;
let pjEl = NaN;
let cosA = 1;
let sinA = 0;
let cosE = 1;
let sinE = 0;

export function projectPoint(p: Vec3, cam: Camera3D): { sx: number; sy: number; depth: number } {
  if (cam.azimuth !== pjAz) {
    pjAz = cam.azimuth;
    cosA = Math.cos(pjAz);
    sinA = Math.sin(pjAz);
  }
  if (cam.elevation !== pjEl) {
    pjEl = cam.elevation;
    cosE = Math.cos(pjEl);
    sinE = Math.sin(pjEl);
  }

  const rx = p.x * cosA - p.y * sinA;
  const ry = p.x * sinA + p.y * cosA;
  const rz = p.z;

  const depth = rx * cosE + rz * sinE;
  const screenX = ry;
  const screenY = rz * cosE - rx * sinE;

  const persp = 1 / (1 - depth * 0.085);
  return {
    sx: cam.cx + screenX * cam.scale * persp,
    sy: cam.cy - screenY * cam.scale * persp,
    depth,
  };
}

function rotY(p: Vec3, pivot: Vec3, c: number, s: number): Vec3 {
  const dx = p.x - pivot.x;
  const dz = p.z - pivot.z;
  return {
    x: pivot.x + dx * c + dz * s,
    y: p.y,
    z: pivot.z - dx * s + dz * c,
  };
}

function rotX(p: Vec3, pivot: Vec3, c: number, s: number): Vec3 {
  const dy = p.y - pivot.y;
  const dz = p.z - pivot.z;
  return {
    x: p.x,
    y: pivot.y + dy * c - dz * s,
    z: pivot.z + dy * s + dz * c,
  };
}

function emitOutwardTri(
  tris: Tri3D[],
  a: Vec3,
  b: Vec3,
  c: Vec3,
  insideRef: Vec3,
  mat: MaterialTag,
  depthBias: number,
  decal = false
): void {
  const areaVec = cross3(sub3(b, a), sub3(c, a));
  const areaLen = Math.hypot(areaVec.x, areaVec.y, areaVec.z);
  if (areaLen < 1e-7) return;
  const mid: Vec3 = {
    x: (a.x + b.x + c.x) / 3 - insideRef.x,
    y: (a.y + b.y + c.y) / 3 - insideRef.y,
    z: (a.z + b.z + c.z) / 3 - insideRef.z,
  };
  if (dot3(areaVec, mid) >= 0) {
    tris.push({ a, b, c, mat, depthBias, decal });
  } else {
    tris.push({ a, b: c, c: b, mat, depthBias, decal });
  }
}

/**
 * Tessellates a parametric 3D surface grid[iu][iv] with guaranteed outward normals
 * and records clean NURBS-like rib & meridian curves for the X-Ray CAD blueprint pass.
 */
function tessellateGrid(
  tris: Tri3D[],
  cadCurves: Array<{ pts: Vec3[]; normals: Vec3[] }>,
  grid: Vec3[][],
  insideGrid: Vec3[],
  matFn: (iu: number, iv: number, nu: number) => MaterialTag,
  depthBias: number,
  uRibStride: number,
  vSplineStride: number
): void {
  const nu = grid.length - 1;
  const nv = grid[0].length; // the v direction always wraps around

  for (let iu = 0; iu < nu; iu++) {
    const insideRef: Vec3 = {
      x: (insideGrid[iu].x + insideGrid[iu + 1].x) * 0.5,
      y: (insideGrid[iu].y + insideGrid[iu + 1].y) * 0.5,
      z: (insideGrid[iu].z + insideGrid[iu + 1].z) * 0.5,
    };
    for (let iv = 0; iv < nv; iv++) {
      const ivNext = (iv + 1) % nv;
      const p00 = grid[iu][iv];
      const p01 = grid[iu][ivNext];
      const p11 = grid[iu + 1][ivNext];
      const p10 = grid[iu + 1][iv];
      const mat = matFn(iu, iv, nu);
      emitOutwardTri(tris, p00, p01, p11, insideRef, mat, depthBias);
      emitOutwardTri(tris, p00, p11, p10, insideRef, mat, depthBias);
    }
  }

  // Extract clean cross-section u-ribs
  for (let iu = uRibStride; iu < nu; iu += uRibStride) {
    const pts: Vec3[] = [];
    const normals: Vec3[] = [];
    const ref = insideGrid[iu];
    for (let k = 0; k < nv + 1; k++) {
      const iv = k % nv;
      const pt = grid[iu][iv];
      pts.push(pt);
      normals.push(norm3(sub3(pt, ref)));
    }
    cadCurves.push({ pts, normals });
  }

  // Extract clean longitudinal v-splines
  for (let iv = 0; iv < nv; iv += vSplineStride) {
    const pts: Vec3[] = [];
    const normals: Vec3[] = [];
    for (let iu = 0; iu <= nu; iu++) {
      const pt = grid[iu][iv];
      pts.push(pt);
      normals.push(norm3(sub3(pt, insideGrid[iu])));
    }
    cadCurves.push({ pts, normals });
  }
}

const BODY_PIVOT: Vec3 = { x: 0.05, y: 0, z: 0.65 };

export function buildDuckMesh(pose: DuckPose): DuckMesh {
  const tris: Tri3D[] = [];
  const cadCurves: Array<{ pts: Vec3[]; normals: Vec3[] }> = [];

  const pitch = -0.10 * pose.wingSpread;
  const roll = pose.bankAngle;
  const zLift = pose.hopOffset + pose.wingSpread * 0.24;

  // Pitch and roll are constant for the whole mesh: compute their trig once, not per vertex.
  const cPitch = Math.cos(pitch);
  const sPitch = Math.sin(pitch);
  const cRoll = Math.cos(roll);
  const sRoll = Math.sin(roll);
  const globalXf = (v: Vec3): Vec3 => {
    let p = rotY(v, BODY_PIVOT, cPitch, sPitch);
    p = rotX(p, BODY_PIVOT, cRoll, sRoll);
    return { x: p.x, y: p.y, z: p.z + zLift };
  };

  // =========================================================================
  // 1. Classic Buoyant Rubber-Duck Body Hull (rounded upturned tail -> plump flanks -> spherical breast)
  // =========================================================================
  const bodyNu = 28;
  const bodyNv = 28;
  const bodyGrid: Vec3[][] = [];
  const bodyInside: Vec3[] = [];

  for (let iu = 0; iu <= bodyNu; iu++) {
    const u = iu / bodyNu; // 0 = rounded tail cap, 1 = rounded front breast cap
    // True cosine parameterization near both poles (u->0 and u->1) so nose & tail caps are smooth domes, never cones!
    const phi = u * Math.PI; // 0 .. π
    const sinPhi = Math.sin(phi);
    const cosPhi = -Math.cos(phi); // -1 at tail (u=0) .. +1 at breast (u=1)

    const cx = lerp(-1.18, 1.02, (cosPhi + 1) * 0.5);
    const tailFactor = Math.pow(Math.max(0, (0.35 - (cosPhi + 1) * 0.5) / 0.35), 1.75);
    const breastFactor = Math.pow(Math.max(0, ((cosPhi + 1) * 0.5 - 0.58) / 0.42), 1.6);
    const cz = 0.48 + tailFactor * 0.58 + breastFactor * 0.13;
    const backDipExp = Math.exp(-Math.pow((cosPhi + 0.05) / 0.42, 2));

    // Wide buoyant beam peaking smoothly mid-hull, with true sin(phi) spherical rounding at both ends
    const fullness = 0.84 + 0.20 * smoothstep(-0.55, 0.30, cosPhi);
    const tailTaper = 0.58 + 0.42 * smoothstep(-1.0, -0.30, cosPhi);
    const ry = 0.85 * sinPhi * fullness * tailTaper;
    const rzTop = 0.53 * sinPhi * fullness * tailTaper;
    const rzBot = 0.47 * sinPhi * tailTaper;

    bodyInside.push(globalXf({ x: cx, y: 0, z: cz }));

    const ring: Vec3[] = [];
    for (let iv = 0; iv < bodyNv; iv++) {
      const v = (iv / bodyNv) * Math.PI * 2;
      const cosV = Math.cos(v);
      const sinV = Math.sin(v);

      const py = cosV * ry;
      let pz: number;
      if (sinV >= 0) {
        const backDip = sinV * 0.05 * backDipExp;
        pz = cz + sinV * rzTop - backDip;
      } else {
        const flatBelly = Math.pow(-sinV, 0.76);
        pz = Math.max(0.015, cz - flatBelly * rzBot);
      }

      ring.push(globalXf({ x: cx, y: py, z: pz }));
    }
    bodyGrid.push(ring);
  }

  const useSweater = pose.sweaterAlpha > 0.18;
  tessellateGrid(
    tris,
    cadCurves,
    bodyGrid,
    bodyInside,
    (iu, iv, nu) => {
      if (!useSweater) return 'gold';
      const u = iu / nu;
      if (u >= 0.34 && u <= 0.84) {
        // Traditional Norwegian lusekofte knit snowflake motif wrapped smoothly around curved hull
        const midBand = u >= 0.48 && u <= 0.70;
        if (midBand && iv % 3 === 1 && (iu + iv) % 2 === 0) {
          return 'sweaterPattern';
        }
        return 'sweaterNavy';
      }
      return 'gold';
    },
    0.0,
    4,
    4
  );

  // =========================================================================
  // 2. Smooth Filleted Neck & True Spherical-Dome Rubber-Duck Head
  // =========================================================================
  const headNu = 22;
  const headNv = 28;
  const headGrid: Vec3[][] = [];
  const headInside: Vec3[] = [];

  for (let iu = 0; iu <= headNu; iu++) {
    const u = iu / headNu; // 0 = neck root inside upper chest, 1 = spherical top pole (dz/dr = 0!)
    // Polar angle theta from 0.18π (neck base) to 1.00π (round north pole):
    // True -cos(theta) vertical coordinate ensures dz/dr -> 0 at the crown so the head is a luscious round sphere!
    const theta = lerp(0.18 * Math.PI, Math.PI, u);
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    const pzBase = 1.47 - 0.55 * cosT - 0.14 * Math.pow(Math.max(0, 1 - u * 2.5), 1.6);
    const neckPinch = 1 - 0.24 * Math.exp(-Math.pow((u - 0.13) / 0.13, 2));
    const cheekPuff = 1 + 0.07 * Math.exp(-Math.pow((u - 0.36) / 0.18, 2));

    const cx = 0.44 + 0.025 * sinT;
    const rx = 0.57 * sinT * neckPinch * cheekPuff;
    const ry = 0.55 * sinT * neckPinch * cheekPuff;

    headInside.push(globalXf({ x: cx, y: 0, z: clamp(pzBase, 0.88, 1.98) }));

    const ring: Vec3[] = [];
    for (let iv = 0; iv < headNv; iv++) {
      const v = (iv / headNv) * Math.PI * 2;
      const cosV = Math.cos(v);
      const sinV = Math.sin(v);
      const brow = cosV > 0 ? 0.025 * cosV * sinT : 0;
      ring.push(
        globalXf({
          x: cx + (rx + brow) * cosV,
          y: ry * sinV,
          z: pzBase,
        })
      );
    }
    headGrid.push(ring);
  }

  tessellateGrid(
    tris,
    cadCurves,
    headGrid,
    headInside,
    () => 'gold',
    0.08,
    4,
    4
  );

  // =========================================================================
  // 3. Sculpted Upturned Smiling Rubber-Duck Bill
  // =========================================================================
  const billNu = 12;
  const billNv = 20;
  const billGrid: Vec3[][] = [];
  const billInside: Vec3[] = [];

  for (let iu = 0; iu <= billNu; iu++) {
    const u = iu / billNu; // 0 = root inside front face, 1 = rounded spatulate bill tip
    const px = lerp(0.86, 1.48, Math.pow(u, 0.88));
    // Rounded duck-bill planform: widens gently mid-bill then closes cleanly in a smooth arc
    const tipCap = Math.sqrt(Math.max(0, 1 - Math.pow(u, 2.4)));
    const ry = 0.38 * tipCap * (0.92 + 0.16 * Math.sin(u * Math.PI));
    const rz = (0.145 * (1 - 0.45 * u) + 0.02) * tipCap;
    // Upturned classic smiling bill profile
    const cz = 1.34 - 0.025 * Math.sin(u * Math.PI) + 0.065 * Math.pow(u, 2.1);

    billInside.push(globalXf({ x: px - 0.02, y: 0, z: cz }));

    const ring: Vec3[] = [];
    for (let iv = 0; iv < billNv; iv++) {
      const v = (iv / billNv) * Math.PI * 2;
      const cosV = Math.cos(v); // lateral Y
      const sinV = Math.sin(v); // vertical Z
      // Subtle upward smile curl at the lateral bill commissures + central culmen ridge
      const smileCurl = 0.038 * cosV * cosV * (1 - u * 0.5);
      const culmen = sinV > 0 ? 0.025 * (1 - cosV * cosV) * (1 - u * 0.4) : 0;
      ring.push(
        globalXf({
          x: px,
          y: cosV * ry,
          z: cz + sinV * rz + smileCurl + culmen,
        })
      );
    }
    billGrid.push(ring);
  }

  tessellateGrid(
    tris,
    cadCurves,
    billGrid,
    billInside,
    () => 'beak',
    0.20,
    3,
    5
  );

  // =========================================================================
  // 4. Glossy Convex Obsidian Eyes + Crisp Studio Specular Catchlight
  // =========================================================================
  for (const side of [-1, 1] as const) {
    const eyeAz = side * 0.56; // ~32 degrees off +X nose bridge
    const headCx = 0.45;
    const eyeCenterLocal: Vec3 = {
      x: headCx + 0.575 * Math.cos(eyeAz),
      y: 0.555 * Math.sin(eyeAz),
      z: 1.54,
    };
    const nOut = norm3({ x: Math.cos(eyeAz), y: Math.sin(eyeAz), z: 0.12 });
    const tHoriz = norm3({ x: -Math.sin(eyeAz), y: Math.cos(eyeAz), z: 0 });
    const tVert = norm3(cross3(nOut, tHoriz));

    const eyeSegs = 12;
    const eyeRHoriz = 0.092;
    const eyeRVert = 0.105;
    const apex = globalXf({
      x: eyeCenterLocal.x + nOut.x * 0.028,
      y: eyeCenterLocal.y + nOut.y * 0.028,
      z: eyeCenterLocal.z + nOut.z * 0.028,
    });
    const insideEye = globalXf({ x: headCx, y: 0, z: 1.54 });

    const rim: Vec3[] = [];
    for (let k = 0; k < eyeSegs; k++) {
      const a = (k / eyeSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      rim.push(
        globalXf({
          x: eyeCenterLocal.x + tHoriz.x * ca * eyeRHoriz + tVert.x * sa * eyeRVert + nOut.x * 0.008,
          y: eyeCenterLocal.y + tHoriz.y * ca * eyeRHoriz + tVert.y * sa * eyeRVert + nOut.y * 0.008,
          z: eyeCenterLocal.z + tHoriz.z * ca * eyeRHoriz + tVert.z * sa * eyeRVert + nOut.z * 0.008,
        })
      );
    }
    for (let k = 0; k < eyeSegs; k++) {
      const kNext = (k + 1) % eyeSegs;
      emitOutwardTri(tris, apex, rim[k], rim[kNext], insideEye, 'eye', 0.28, true);
    }
    cadCurves.push({
      pts: [...rim, rim[0]],
      normals: new Array(eyeSegs + 1).fill(nOut),
    });

    // Tiny studio specular catchlight dot in upper-front quadrant of each eye
    const hlSegs = 6;
    const hlR = 0.026;
    const hlBase: Vec3 = {
      x: eyeCenterLocal.x + tHoriz.x * (-side * 0.026) + tVert.x * 0.034 + nOut.x * 0.031,
      y: eyeCenterLocal.y + tHoriz.y * (-side * 0.026) + tVert.y * 0.034 + nOut.y * 0.031,
      z: eyeCenterLocal.z + tHoriz.z * (-side * 0.026) + tVert.z * 0.034 + nOut.z * 0.031,
    };
    const hlCenter = globalXf(hlBase);
    const hlRim: Vec3[] = [];
    for (let k = 0; k < hlSegs; k++) {
      const a = (k / hlSegs) * Math.PI * 2;
      hlRim.push(
        globalXf({
          x: hlBase.x + (tHoriz.x * Math.cos(a) + tVert.x * Math.sin(a)) * hlR,
          y: hlBase.y + (tHoriz.y * Math.cos(a) + tVert.y * Math.sin(a)) * hlR,
          z: hlBase.z + (tHoriz.z * Math.cos(a) + tVert.z * Math.sin(a)) * hlR,
        })
      );
    }
    for (let k = 0; k < hlSegs; k++) {
      emitOutwardTri(
        tris,
        hlCenter,
        hlRim[k],
        hlRim[(k + 1) % hlSegs],
        insideEye,
        'eyeHighlight',
        0.34,
        true
      );
    }
  }

  // =========================================================================
  // 5. Molded Teardrop Rubber-Duck Wings (Flank Relief at Rest <-> Soaring Wings in Act III!)
  // =========================================================================
  const spread = pose.wingSpread;
  const flapBeat = spread * Math.sin(pose.time * 2.2) * 0.11;
  for (const side of [-1, 1] as const) {
    const wNu = 10;
    const wNv = 14;
    const wGrid: Vec3[][] = [];
    const wInside: Vec3[] = [];
    const pivot: Vec3 = { x: 0.24, y: side * 0.78, z: 0.74 };
    const openAngle = side * (spread * 1.18 + flapBeat);
    const cWingOpen = Math.cos(openAngle * 0.32);
    const sWingOpen = Math.sin(openAngle * 0.32);

    for (let iu = 0; iu <= wNu; iu++) {
      const u = iu / wNu; // 0 = rounded shoulder leading root, 1 = upturned wingtip
      const env = Math.sin(Math.PI * Math.pow(u, 0.76));

      // At spread=0: classic teardrop flank wing hugging side of body;
      // At spread=1: sweeps outward + aft into a graceful curved gull-wing airfoil!
      const spanOut = spread * u * 1.38;
      const cxLocal = lerp(0.42, -0.68 - spread * 0.28, u);
      const cyLocal = side * (0.76 + 0.11 * env * (1 - spread * 0.4) + spanOut);
      const czLocal = 0.60 + 0.14 * Math.pow(u, 1.7) * (1 - spread * 0.5) + spread * 0.16;

      const halfThickness = (0.085 * (1 - spread * 0.35) + 0.025) * env;
      const halfHeight = lerp(0.24, 0.11, u * spread) * env;

      const xfWing = (p: Vec3): Vec3 => {
        if (spread < 0.01) return globalXf(p);
        const r = rotX(p, pivot, cWingOpen, sWingOpen);
        return globalXf(r);
      };

      wInside.push(xfWing({ x: cxLocal, y: cyLocal - side * 0.01, z: czLocal }));

      const ring: Vec3[] = [];
      for (let iv = 0; iv < wNv; iv++) {
        const v = (iv / wNv) * Math.PI * 2;
        const cosV = Math.cos(v);
        const sinV = Math.sin(v);
        // Subtle 3-feather scalloped contour along outer trailing edge
        const scallop =
          0.018 * Math.cos(u * Math.PI * 5) * Math.max(0, side * cosV) * env;
        ring.push(
          xfWing({
            x: cxLocal + (spread > 0.2 ? sinV * halfHeight * 0.55 : 0),
            y: cyLocal + cosV * (halfThickness + scallop),
            z: czLocal + sinV * halfHeight,
          })
        );
      }
      wGrid.push(ring);
    }

    tessellateGrid(
      tris,
      cadCurves,
      wGrid,
      wInside,
      () => 'gold',
      0.10,
      3,
      4
    );
  }

  // =========================================================================
  // 6. Smooth Rounded Webbed Feet (Visible on Yangon Land, Tucked Smoothly in Water/Flight)
  // =========================================================================
  if (pose.legTuck < 0.85) {
    const walkAmt = Math.max(0, 1 - pose.u * 1.25);
    const stride = walkAmt * Math.sin(pose.time * 2.6) * 0.16;
    const tuckZ = pose.legTuck * 0.34;

    for (const side of [-1, 1] as const) {
      const fNu = 8;
      const fNv = 12;
      const fGrid: Vec3[][] = [];
      const fInside: Vec3[] = [];
      const stepX = side * stride;

      for (let iu = 0; iu <= fNu; iu++) {
        const u = iu / fNu; // 0 = ankle under belly, 1 = rounded 3-toe webbed paddle front
        const env = Math.sin(Math.PI * Math.pow(u, 0.75));
        const px = lerp(-0.08, 0.44, u) + stepX;
        const py = side * (0.38 + u * 0.04);
        const pz = lerp(0.06, -0.14, smoothstep(0, 0.45, u)) + tuckZ;
        const ry = lerp(0.11, 0.21, u) * env;
        const rz = 0.065 * env;

        fInside.push(globalXf({ x: px, y: py, z: pz }));
        const ring: Vec3[] = [];
        for (let iv = 0; iv < fNv; iv++) {
          const v = (iv / fNv) * Math.PI * 2;
          const toeScallop =
            u > 0.55 ? 0.025 * Math.cos(Math.cos(v) * Math.PI * 2.5) * u : 0;
          ring.push(
            globalXf({
              x: px + toeScallop,
              y: py + Math.cos(v) * ry,
              z: pz + Math.sin(v) * rz,
            })
          );
        }
        fGrid.push(ring);
      }

      tessellateGrid(
        tris,
        cadCurves,
        fGrid,
        fInside,
        () => 'beak',
        -0.16,
        3,
        4
      );
    }
  }

  return { tris, cadCurves };
}

function mixHex(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number
): string {
  const k = clamp(t, 0, 1);
  const r = Math.round(c1[0] + (c2[0] - c1[0]) * k);
  const g = Math.round(c1[1] + (c2[1] - c1[1]) * k);
  const b = Math.round(c1[2] + (c2[2] - c1[2]) * k);
  return `rgb(${r},${g},${b})`;
}

function lerpRgb3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const k = clamp(t, 0, 1);
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

/** Smooth studio matte-vinyl shading ramp:
 *  Follows Htun's official house-style duck rule (ducks.ts: yellow ground -> navy duck; dark ground -> yellow duck),
 *  morphing continuously across the rising/descending horizon! */
type Rgb = [number, number, number];
const Y_SHADOW_DARK: Rgb = [208, 118, 0];
const Y_SHADOW_LIGHT: Rgb = [224, 128, 4];
const Y_MID: Rgb = [255, 188, 0];
const Y_LIT: Rgb = [255, 224, 36];
const Y_SHEEN: Rgb = [255, 241, 122];
const N_SHADOW: Rgb = [8, 24, 66];
const N_MID: Rgb = [22, 56, 124];
const N_LIT: Rgb = [44, 88, 172];
const N_SHEEN: Rgb = [94, 140, 218];
let vinylDark: boolean | null = null;
let vinylMix = NaN;
let shadowRgb: Rgb = Y_MID;
let midRgb: Rgb = Y_MID;
let litRgb: Rgb = Y_MID;
let sheenRgb: Rgb = Y_MID;

function shadeSmoothVinyl(
  mat: MaterialTag,
  ndl: number,
  spec: number,
  darkScene: boolean,
  navyMix: number
): string {
  if (mat === 'eyeHighlight') return '#FFFFFF';
  if (mat === 'eye') {
    const darkEye: [number, number, number] = ndl > 0.68 ? [30, 37, 51] : [11, 14, 20];
    const lightEye: [number, number, number] = ndl > 0.55 ? [255, 255, 255] : [214, 224, 244];
    const rgb = lerpRgb3(darkEye, lightEye, navyMix);
    return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
  }
  if (mat === 'sweaterPattern') {
    return mixHex([200, 214, 236], [248, 250, 255], smoothstep(0.2, 0.85, ndl));
  }
  if (mat === 'sweaterNavy') {
    return mixHex([8, 32, 88], [34, 82, 168], smoothstep(0.10, 0.88, ndl));
  }
  if (mat === 'beak') {
    const base =
      ndl < 0.45
        ? mixHex([184, 48, 2], [236, 86, 10], ndl / 0.45)
        : mixHex([236, 86, 10], [255, 134, 30], (ndl - 0.45) / 0.55);
    return spec > 0.55 ? '#FF9838' : base;
  }

  // Classic yellow vinyl (dark grounds) blended toward house-style navy vinyl (yellow ground).
  // The four blends depend only on darkScene and navyMix, so they are reused across triangles.
  if (vinylDark !== darkScene || vinylMix !== navyMix) {
    vinylDark = darkScene;
    vinylMix = navyMix;
    shadowRgb = lerpRgb3(darkScene ? Y_SHADOW_DARK : Y_SHADOW_LIGHT, N_SHADOW, navyMix);
    midRgb = lerpRgb3(Y_MID, N_MID, navyMix);
    litRgb = lerpRgb3(Y_LIT, N_LIT, navyMix);
    sheenRgb = lerpRgb3(Y_SHEEN, N_SHEEN, navyMix);
  }

  if (spec > 0.62) {
    return mixHex(litRgb, sheenRgb, (spec - 0.62) / 0.38);
  }
  if (ndl < 0.42) {
    return mixHex(shadowRgb, midRgb, ndl / 0.42);
  }
  return mixHex(midRgb, litRgb, (ndl - 0.42) / 0.58);
}

function cameraViewDir(cam: Camera3D): Vec3 {
  return norm3({
    x: Math.cos(cam.azimuth) * Math.cos(cam.elevation),
    y: Math.sin(cam.azimuth) * Math.cos(cam.elevation),
    z: Math.sin(cam.elevation),
  });
}

export function renderDuckSolid(
  ctx: CanvasRenderingContext2D,
  mesh: DuckMesh,
  cam: Camera3D,
  pose: DuckPose,
  darkScene: boolean,
  horizonY = 10000
): { screenCenterX: number; screenCenterY: number; hitRadius: number } {
  const { tris } = mesh;
  const lightDir = norm3({ x: 0.54, y: -0.46, z: 0.70 });
  const viewDir = cameraViewDir(cam);
  const halfVec = norm3({
    x: lightDir.x + viewDir.x,
    y: lightDir.y + viewDir.y,
    z: lightDir.z + viewDir.z,
  });

  // Soft elliptical studio contact shadow on Metro Yellow ground (Act I)
  if (pose.waterlineZ === null && pose.u < 0.85) {
    const shadowAlpha = (1 - pose.u) * 0.17;
    if (shadowAlpha > 0.01) {
      const groundCenter = projectPoint({ x: -0.10, y: 0.08, z: -0.12 }, cam);
      ctx.save();
      const rx = cam.scale * 1.18;
      const ry = cam.scale * 0.52;
      const grad = ctx.createRadialGradient(
        groundCenter.sx,
        groundCenter.sy,
        rx * 0.12,
        groundCenter.sx,
        groundCenter.sy,
        rx
      );
      grad.addColorStop(0, `rgba(0, 32, 91, ${(shadowAlpha * 1.25).toFixed(3)})`);
      grad.addColorStop(0.65, `rgba(0, 32, 91, ${(shadowAlpha * 0.65).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(0, 32, 91, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(groundCenter.sx, groundCenter.sy, rx, ry, -0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  interface DrawTri {
    ax: number;
    ay: number;
    bx: number;
    by: number;
    cx: number;
    cy: number;
    sortKey: number;
    color: string;
    submerged: boolean;
  }

  const drawList: DrawTri[] = [];

  for (const t of tris) {
    const pa = projectPoint(t.a, cam);
    const pb = projectPoint(t.b, cam);
    const pc = projectPoint(t.c, cam);

    const cross2D = (pb.sx - pa.sx) * (pc.sy - pa.sy) - (pb.sy - pa.sy) * (pc.sx - pa.sx);
    if (cross2D >= 0) continue;

    const n = norm3(cross3(sub3(t.b, t.a), sub3(t.c, t.a)));
    const dot = dot3(n, lightDir);
    const ndl = dot * 0.5 + 0.5;
    const spec = Math.pow(Math.max(0, dot3(n, halfVec)), 14) * 0.85;

    const avgZ = (t.a.z + t.b.z + t.c.z) / 3;
    const submerged = pose.waterlineZ !== null && avgZ < pose.waterlineZ + pose.hopOffset;
    const triScreenY = (pa.sy + pb.sy + pc.sy) / 3;
    // Screenprint horizon registration: triangles on #FFDC00 yellow render in House-Style Matte Navy,
    // triangles on dark navy render in Classic Golden Yellow (zero muddy intermediate grey during wipes!),
    // locking cleanly to Matte Navy once settled on the Act IV horizon.
    const act4NavyLock = smoothstep(2.55, 2.85, pose.u);
    const triOnYellow = smoothstep(triScreenY - 3.5, triScreenY + 3.5, horizonY);
    const triNavyMix = Math.max(triOnYellow, act4NavyLock);
    const triDarkScene = triNavyMix < 0.5 ? true : darkScene;

    drawList.push({
      ax: pa.sx,
      ay: pa.sy,
      bx: pb.sx,
      by: pb.sy,
      cx: pc.sx,
      cy: pc.sy,
      sortKey: (pa.depth + pb.depth + pc.depth) / 3 + t.depthBias,
      color: shadeSmoothVinyl(t.mat, ndl, spec, triDarkScene, triNavyMix),
      submerged,
    });
  }

  drawList.sort((p, q) => p.sortKey - q.sortKey);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.65;

  // Submerged refracted lower hull
  for (const d of drawList) {
    if (!d.submerged) continue;
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#1E4C9A';
    ctx.strokeStyle = '#1E4C9A';
    ctx.beginPath();
    ctx.moveTo(d.ax, d.ay);
    ctx.lineTo(d.bx, d.by);
    ctx.lineTo(d.cx, d.cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Smooth above-water matte-vinyl surface
  ctx.globalAlpha = 1;
  for (const d of drawList) {
    if (d.submerged) continue;
    ctx.fillStyle = d.color;
    ctx.strokeStyle = d.color;
    ctx.beginPath();
    ctx.moveTo(d.ax, d.ay);
    ctx.lineTo(d.bx, d.by);
    ctx.lineTo(d.cx, d.cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  const center = projectPoint({ x: 0.12, y: 0, z: 0.84 + pose.hopOffset }, cam);
  return {
    screenCenterX: center.sx,
    screenCenterY: center.sy,
    hitRadius: cam.scale * 1.45,
  };
}

/**
 * Clean Parametric NURBS CAD Contour Blueprint rendered inside the X-Ray Observation Loupe:
 * Draws curved cross-sectional ribs and lofting splines instead of noisy triangle diagonals.
 */
export function renderDuckBlueprint(
  ctx: CanvasRenderingContext2D,
  mesh: DuckMesh,
  cam: Camera3D,
  darkScene: boolean
): void {
  const wireFront = darkScene ? 'rgba(138, 216, 255, 0.86)' : 'rgba(0, 32, 91, 0.86)';
  const wireBack = darkScene ? 'rgba(138, 216, 255, 0.18)' : 'rgba(0, 32, 91, 0.18)';
  const glassWash = darkScene ? 'rgba(12, 34, 72, 0.18)' : 'rgba(255, 252, 224, 0.36)';

  const viewDir = cameraViewDir(cam);

  ctx.save();

  // 1. Subtle translucent glass volume silhouette wash
  ctx.fillStyle = glassWash;
  for (const t of mesh.tris) {
    if (t.decal) continue;
    const pa = projectPoint(t.a, cam);
    const pb = projectPoint(t.b, cam);
    const pc = projectPoint(t.c, cam);
    const cross2D = (pb.sx - pa.sx) * (pc.sy - pa.sy) - (pb.sy - pa.sy) * (pc.sx - pa.sx);
    if (cross2D >= 0) continue;
    ctx.beginPath();
    ctx.moveTo(pa.sx, pa.sy);
    ctx.lineTo(pb.sx, pb.sy);
    ctx.lineTo(pc.sx, pc.sy);
    ctx.closePath();
    ctx.fill();
  }

  // Project every construction-curve point once; both passes below reuse it.
  const projected = mesh.cadCurves.map((curve) => curve.pts.map((pt) => projectPoint(pt, cam)));
  const facingDot = mesh.cadCurves.map((curve) => curve.normals.map((n) => dot3(n, viewDir)));

  // 2. Back-facing hidden NURBS construction splines (fine dashed)
  ctx.strokeStyle = wireBack;
  ctx.lineWidth = 0.65;
  ctx.setLineDash([2.5, 3]);
  for (let ci = 0; ci < mesh.cadCurves.length; ci++) {
    ctx.beginPath();
    let penDown = false;
    for (let i = 0; i < projected[ci].length; i++) {
      const facing = facingDot[ci][i] < 0;
      const p = projected[ci][i];
      if (facing) {
        if (!penDown) {
          ctx.moveTo(p.sx, p.sy);
          penDown = true;
        } else {
          ctx.lineTo(p.sx, p.sy);
        }
      } else {
        penDown = false;
      }
    }
    ctx.stroke();
  }

  // 3. Front-facing NURBS cross-section ribs & lofting splines (crisp solid technical ink)
  ctx.setLineDash([]);
  ctx.strokeStyle = wireFront;
  ctx.lineWidth = 1.05;
  for (let ci = 0; ci < mesh.cadCurves.length; ci++) {
    ctx.beginPath();
    let penDown = false;
    for (let i = 0; i < projected[ci].length; i++) {
      const facing = facingDot[ci][i] >= -0.05;
      const p = projected[ci][i];
      if (facing) {
        if (!penDown) {
          ctx.moveTo(p.sx, p.sy);
          penDown = true;
        } else {
          ctx.lineTo(p.sx, p.sy);
        }
      } else {
        penDown = false;
      }
    }
    ctx.stroke();
  }

  // 4. Architectural CAD datum axes (+X longitudinal keel, +Z vertical mast)
  const origin = projectPoint({ x: 0, y: 0, z: 0.14 }, cam);
  const axisX = projectPoint({ x: 2.05, y: 0, z: 0.14 }, cam);
  const axisZ = projectPoint({ x: 0.43, y: 0, z: 2.32 }, cam);

  ctx.strokeStyle = darkScene ? 'rgba(255, 118, 138, 0.80)' : 'rgba(186, 12, 47, 0.76)';
  ctx.lineWidth = 0.85;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(origin.sx, origin.sy);
  ctx.lineTo(axisX.sx, axisX.sy);
  ctx.moveTo(projectPoint({ x: 0.43, y: 0, z: 0.14 }, cam).sx, projectPoint({ x: 0.43, y: 0, z: 0.14 }, cam).sy);
  ctx.lineTo(axisZ.sx, axisZ.sy);
  ctx.stroke();

  ctx.restore();
}
